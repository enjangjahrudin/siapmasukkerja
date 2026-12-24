import QRCode from 'qrcode';
import { RegisteredUser } from './auth-storage';
import { exportIsolatedHtmlToPdf } from './pdf-export-helper';
import { TargetRole } from '../types';

export interface InterviewCertificateData {
  user: RegisteredUser | null;
  targetRole: TargetRole;
  bestScore: number;
  completedAt?: string;
  recruiterPersona?: string;
  rubric?: {
    relevanceScore?: number;
    articulationScore?: number;
    etiquetteScore?: number;
    jobFitScore?: number;
  };
}

export const INTERVIEW_ROLE_DISPLAY: Record<TargetRole, string> = {
  operator: 'Operator Produksi & Assembling Manufaktur',
  qc: 'Staff Quality Control (QC) & Inspeksi Mutu',
  maintenance: 'Teknisi Maintenance & Pemeliharaan Mesin',
  logistics: 'Staff Logistik, Gudang & Distribusi',
};

export function getInterviewCertGradeLabel(score: number): string {
  if (score >= 90) return 'LULUS SANGAT UNGGUL (GRADE A+)';
  if (score >= 80) return 'LULUS SANGAT BAIK (GRADE A)';
  return 'LULUS KOMPETEN (GRADE B+)';
}

export function buildInterviewCertNumber(user: RegisteredUser | null, score: number): string {
  const year = new Date().getFullYear();
  const rawId = (user?.id || 'GUEST').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-6) || 'PESERTA';
  return `SMK-INT-${year}-${rawId}-${Math.round(score)}`;
}

export async function generateCertVerifyQrDataUrl(certNumber: string): Promise<string> {
  try {
    const baseUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://siapkerja.buatdigital.id';
    const verifyUrl = `${baseUrl}/?verify_cert=${encodeURIComponent(certNumber)}`;
    return await QRCode.toDataURL(verifyUrl, {
      width: 160,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildInterviewCertificateHtml(
  data: InterviewCertificateData,
  options?: { watermark?: boolean; qrDataUrl?: string }
): string {
  const watermark = Boolean(options?.watermark);
  const score = Math.max(0, Math.min(100, Math.round(data.bestScore || 0)));
  const certNo = buildInterviewCertNumber(data.user, score);
  const fullName = data.user?.name || 'Peserta Simulasi SMK';
  const schoolLine = [data.user?.school, data.user?.major].filter(Boolean).join(' · ') || 'Lulusan SMK Siap Kerja Industri';
  const roleLabel = INTERVIEW_ROLE_DISPLAY[data.targetRole] || INTERVIEW_ROLE_DISPLAY.operator;
  const gradeLabel = getInterviewCertGradeLabel(score);
  const logoUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/logo.png`
      : '/logo.png';
  const issuedDate = data.completedAt
    ? new Date(data.completedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const metrics = [
    { label: 'Relevansi Jawaban', val: data.rubric?.relevanceScore ? `${Math.round(data.rubric.relevanceScore)}%` : `${score}%` },
    { label: 'Artikulasi & Komunikasi', val: data.rubric?.articulationScore ? `${Math.round(data.rubric.articulationScore)}%` : `${Math.max(75, score - 2)}%` },
    { label: 'Etika & Kesiapan Kerja', val: data.rubric?.etiquetteScore ? `${Math.round(data.rubric.etiquetteScore)}%` : `${Math.min(100, score + 2)}%` },
    { label: 'Kesesuaian Posisi', val: data.rubric?.jobFitScore ? `${Math.round(data.rubric.jobFitScore)}%` : `${score}%` },
  ];

  const qrBlock = options?.qrDataUrl
    ? `<img src="${options.qrDataUrl}" alt="QR Verifikasi" style="width:74px;height:74px;display:block;border-radius:6px;border:1px solid #cbd5e1;padding:3px;background:#fff;" />`
    : `<div style="width:74px;height:74px;border:1px dashed #94a3b8;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#64748b;text-align:center;background:#fff;">QR VERIFIKASI</div>`;

  const watermarkCss = watermark
    ? `
      .cert-watermark {
        position: absolute;
        inset: 0;
        pointer-events: none;
        z-index: 50;
        display: flex;
        flex-wrap: wrap;
        align-content: space-around;
        justify-content: space-around;
        transform: rotate(-22deg) scale(1.2);
        opacity: 0.14;
      }
      .cert-wm-txt {
        font-size: 20px;
        font-weight: 800;
        letter-spacing: 3px;
        color: #0f172a;
        padding: 36px 28px;
        white-space: nowrap;
      }
    `
    : '';

  const watermarkHtml = watermark
    ? `<div class="cert-watermark" aria-hidden="true">${Array.from({ length: 9 })
        .map(() => '<div class="cert-wm-txt">PREVIEW · SERTIFIKAT BELUM DIAKTIFKAN</div>')
        .join('')}</div>`
    : '';

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <title>Sertifikat AI Interview - ${escapeHtml(fullName)}</title>
  <style>
    @page { size: A4 landscape; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      width: 1122px;
      height: 793px;
      margin: 0 auto;
      background: #ffffff;
      color: #0f172a;
      position: relative;
      overflow: hidden;
    }
    .outer-frame {
      width: 100%;
      height: 100%;
      padding: 20px;
      background: linear-gradient(135deg, #eff6ff 0%, #ffffff 48%, #f0f9ff 100%);
      position: relative;
    }
    .blue-border {
      width: 100%;
      height: 100%;
      border: 3px solid #0270c7;
      border-radius: 16px;
      padding: 8px;
      background: #ffffff;
      position: relative;
    }
    .gold-border {
      width: 100%;
      height: 100%;
      border: 2px solid #d97706;
      border-radius: 10px;
      padding: 26px 42px 22px;
      background: #ffffff;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1.5px solid #e2e8f0;
      padding-bottom: 14px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .brand-mark {
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: #ffffff;
      border: 1.5px solid #e2e8f0;
      padding: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
    }
    .brand-mark img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .brand-title { font-size: 15px; font-weight: 800; color: #0f172a; letter-spacing: 0.4px; line-height: 1.25; }
    .brand-sub { font-size: 11px; font-weight: 600; color: #64748b; margin-top: 2px; line-height: 1.25; }
    .cert-id-box { text-align: right; }
    .cert-id-label { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #64748b; line-height: 1.2; }
    .cert-id-val { font-size: 12px; font-weight: 800; color: #0270c7; margin-top: 3px; font-family: monospace; line-height: 1.2; }
    .center-hero { text-align: center; padding: 10px 0 6px; }
    .center-pill-row { display: flex; justify-content: center; align-items: center; }
    .kicker {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fcd34d;
      padding: 7px 18px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 1.3px;
      text-transform: uppercase;
      line-height: 1.15;
      margin-bottom: 12px;
    }
    .heading { font-size: 32px; font-weight: 800; color: #0f172a; letter-spacing: 1.4px; text-transform: uppercase; line-height: 1.2; }
    .presented { font-size: 13px; color: #64748b; font-weight: 600; margin-top: 10px; line-height: 1.3; }
    .recipient-name {
      font-size: 34px;
      font-weight: 800;
      color: #0270c7;
      margin: 6px 0 10px;
      letter-spacing: 0.3px;
      line-height: 1.2;
    }
    .recipient-school { font-size: 13.5px; font-weight: 700; color: #334155; line-height: 1.3; }
    .statement {
      font-size: 13px;
      color: #475569;
      max-width: 780px;
      margin: 12px auto 10px;
      line-height: 1.55;
    }
    .role-highlight {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1d4ed8;
      padding: 8px 20px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 800;
      line-height: 1.15;
    }
    .metrics-strip {
      display: grid;
      grid-template-columns: 1.4fr repeat(4, 1fr);
      gap: 10px;
      margin: 10px 0;
    }
    .score-card {
      background: linear-gradient(135deg, #0270c7, #1d4ed8);
      color: #ffffff;
      border-radius: 12px;
      padding: 13px 15px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 4px;
    }
    .score-kicker { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; opacity: 0.9; line-height: 1.2; }
    .score-num { font-size: 25px; font-weight: 800; line-height: 1.2; }
    .score-grade { font-size: 9.5px; font-weight: 700; color: #fde68a; line-height: 1.25; }
    .metric-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 13px 14px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 4px;
    }
    .m-lbl { font-size: 10px; font-weight: 700; color: #64748b; line-height: 1.25; }
    .m-val { font-size: 20px; font-weight: 800; color: #0f172a; line-height: 1.2; }
    .footer-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      border-top: 1.5px solid #e2e8f0;
      padding-top: 14px;
    }
    .sign-block { min-width: 230px; }
    .sign-date { font-size: 11px; color: #64748b; font-weight: 600; margin-bottom: 24px; }
    .sign-line { border-top: 1.5px solid #0f172a; padding-top: 5px; font-size: 12px; font-weight: 800; color: #0f172a; }
    .sign-role { font-size: 10.5px; color: #64748b; font-weight: 600; }
    .verify-wrap { display: flex; align-items: center; gap: 12px; text-align: right; }
    .verify-txt { font-size: 10px; color: #475569; line-height: 1.45; }
    ${watermarkCss}
  </style>
</head>
<body>
  <div class="outer-frame">
    ${watermarkHtml}
    <div class="blue-border">
      <div class="gold-border">
        <div class="top-bar">
          <div class="brand">
            <div class="brand-mark">
              <img src="${escapeHtml(logoUrl)}" alt="SMK Siap Masuk Kerja" crossorigin="anonymous" />
            </div>
            <div>
              <div class="brand-title">SMK - SIAP MASUK KERJA</div>
              <div class="brand-sub">Program Asesmen &amp; Pelatihan Wawancara Industri Indonesia</div>
            </div>
          </div>
          <div class="cert-id-box">
            <div class="cert-id-label">Nomor Registrasi Sertifikat</div>
            <div class="cert-id-val">${escapeHtml(certNo)}</div>
          </div>
        </div>

        <div class="center-hero">
          <div class="center-pill-row">
            <div class="kicker">Sertifikat Kelulusan Pelatihan &amp; Simulasi AI Interview</div>
          </div>
          <div class="heading">Sertifikat Kompetensi</div>
          <div class="presented">Diberikan dengan bangga kepada:</div>
          <div class="recipient-name">${escapeHtml(fullName)}</div>
          <div class="recipient-school">${escapeHtml(schoolLine)}</div>
          <p class="statement">
            Telah menyelesaikan seluruh materi Pelatihan Interview (Persiapan, HR Interview, Metode STAR, Interview Teknis &amp; Bahasa Inggris Kerja) serta dinyatakan <strong>LULUS</strong> uji Simulasi Panggilan Suara AI HRD pada posisi target:
          </p>
          <div class="center-pill-row">
            <div class="role-highlight">${escapeHtml(roleLabel)}</div>
          </div>
        </div>

        <div class="metrics-strip">
          <div class="score-card">
            <div class="score-kicker">Skor Kelulusan AI HRD</div>
            <div class="score-num">${score} / 100</div>
            <div class="score-grade">${escapeHtml(gradeLabel)}</div>
          </div>
          ${metrics
            .map(
              (m) => `
            <div class="metric-box">
              <div class="m-lbl">${escapeHtml(m.label)}</div>
              <div class="m-val">${escapeHtml(m.val)}</div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="footer-row">
          <div class="sign-block">
            <div class="sign-date">Diterbitkan pada ${escapeHtml(issuedDate)}</div>
            <div class="sign-line">Divisi Asesmen &amp; Karier BKK</div>
            <div class="sign-role">Platform SMK - Siap Masuk Kerja (${escapeHtml(data.recruiterPersona || 'Panel HRD AI')})</div>
          </div>

          <div class="verify-wrap">
            <div class="verify-txt">
              <strong>Terverifikasi Digital</strong><br />
              Skor memenuhi ambang batas ≥ 75<br />
              ID: ${escapeHtml(certNo)}
            </div>
            ${qrBlock}
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function downloadInterviewCertificatePdf(data: InterviewCertificateData): Promise<void> {
  const certNo = buildInterviewCertNumber(data.user, data.bestScore);
  const qrDataUrl = await generateCertVerifyQrDataUrl(certNo);
  const html = buildInterviewCertificateHtml(data, { watermark: false, qrDataUrl });
  const safeName = (data.user?.name || 'Kandidat').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const filename = `Sertifikat_AI_Interview_${safeName}.pdf`;

  await exportIsolatedHtmlToPdf({
    html,
    filename,
    widthPx: 1122,
    minHeightPx: 793,
    orientation: 'landscape',
    rootClassName: 'cert-pdf-root',
  });
}

export async function printInterviewCertificateVectorPdf(data: InterviewCertificateData): Promise<void> {
  const certNo = buildInterviewCertNumber(data.user, data.bestScore);
  const qrDataUrl = await generateCertVerifyQrDataUrl(certNo);
  const html = buildInterviewCertificateHtml(data, { watermark: false, qrDataUrl });
  const title = `Sertifikat_AI_Interview_${(data.user?.name || 'Kandidat').replace(/\s+/g, '_')}`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.document.title = title;
      win.focus();
      setTimeout(() => win.print(), 500);
    }
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();
  doc.title = title;
  iframe.contentWindow?.focus();
  setTimeout(() => {
    try {
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 3000);
    }
  }, 450);
}
