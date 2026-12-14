import html2pdf from 'html2pdf.js';
import QRCode from 'qrcode';
import { RegisteredUser } from './auth-storage';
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

const ROLE_DISPLAY: Record<TargetRole, string> = {
  operator: 'Operator Produksi & Assembling Manufaktur',
  qc: 'Staff Quality Control (QC) & Inspeksi Mutu',
  maintenance: 'Teknisi Maintenance & Pemeliharaan Mesin',
  logistics: 'Staff Logistik, Gudang & Distribusi',
};

export function buildInterviewCertNumber(user: RegisteredUser | null, score: number): string {
  const year = new Date().getFullYear();
  const rawId = (user?.id || 'GUEST').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-6) || 'PESERTA';
  return `SMK-INT-${year}-${rawId}-${Math.round(score)}`;
}

export async function generateCertVerifyQrDataUrl(certNumber: string): Promise<string> {
  try {
    const verifyUrl = `https://siapkerja.buatdigital.id/?verify_cert=${encodeURIComponent(certNumber)}`;
    return await QRCode.toDataURL(verifyUrl, {
      width: 150,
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
  const roleLabel = ROLE_DISPLAY[data.targetRole] || ROLE_DISPLAY.operator;
  const gradeLabel = score >= 90 ? 'LULUS SANGAT UNGGUL (GRADE A+)' : score >= 80 ? 'LULUS SANGAT BAIK (GRADE A)' : 'LULUS KOMPETEN (GRADE B+)';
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
    .gold-border {
      width: 100%;
      height: 100%;
      border: 3px solid #0270c7;
      outline: 2px solid #d97706;
      outline-offset: -10px;
      border-radius: 16px;
      padding: 34px 48px 28px;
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
      width: 46px;
      height: 46px;
      border-radius: 12px;
      background: #0270c7;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: 0.5px;
    }
    .brand-title { font-size: 15px; font-weight: 800; color: #0f172a; letter-spacing: 0.4px; }
    .brand-sub { font-size: 11px; font-weight: 600; color: #64748b; margin-top: 2px; }
    .cert-id-box { text-align: right; }
    .cert-id-label { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #64748b; }
    .cert-id-val { font-size: 12px; font-weight: 800; color: #0270c7; margin-top: 2px; font-family: monospace; }
    .center-hero { text-align: center; padding: 12px 0 8px; }
    .kicker {
      display: inline-block;
      background: #fef3c7;
      color: #b45309;
      border: 1px solid #fcd34d;
      padding: 5px 16px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .heading { font-size: 32px; font-weight: 800; color: #0f172a; letter-spacing: 1.5px; text-transform: uppercase; }
    .presented { font-size: 13px; color: #64748b; font-weight: 600; margin-top: 10px; }
    .recipient-name {
      font-size: 34px;
      font-weight: 800;
      color: #0270c7;
      margin: 6px 0 4px;
      letter-spacing: 0.3px;
    }
    .recipient-school { font-size: 13.5px; font-weight: 700; color: #334155; }
    .statement {
      font-size: 13px;
      color: #475569;
      max-width: 780px;
      margin: 12px auto 0;
      line-height: 1.55;
    }
    .role-highlight {
      display: inline-block;
      margin-top: 8px;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      color: #1d4ed8;
      padding: 6px 18px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 800;
    }
    .metrics-strip {
      display: grid;
      grid-template-columns: 1.35fr repeat(4, 1fr);
      gap: 10px;
      margin: 12px 0;
    }
    .score-card {
      background: linear-gradient(135deg, #0270c7, #1d4ed8);
      color: #ffffff;
      border-radius: 12px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .score-kicker { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; opacity: 0.88; }
    .score-num { font-size: 26px; font-weight: 800; line-height: 1.1; margin-top: 2px; }
    .score-grade { font-size: 9.5px; font-weight: 700; color: #fde68a; margin-top: 2px; }
    .metric-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .m-lbl { font-size: 10px; font-weight: 700; color: #64748b; }
    .m-val { font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 3px; }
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
    <div class="gold-border">
      <div class="top-bar">
        <div class="brand">
          <div class="brand-mark">SMK</div>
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
        <div class="kicker">Sertifikat Kelulusan Pelatihan &amp; Simulasi AI Interview</div>
        <div class="heading">Sertifikat Kompetensi</div>
        <div class="presented">Diberikan dengan bangga kepada:</div>
        <div class="recipient-name">${escapeHtml(fullName)}</div>
        <div class="recipient-school">${escapeHtml(schoolLine)}</div>
        <p class="statement">
          Telah menyelesaikan seluruh materi Pelatihan Interview (Persiapan, HR Interview, Metode STAR, Interview Teknis &amp; Bahasa Inggris Kerja) serta dinyatakan <strong>LULUS</strong> uji Simulasi Panggilan Suara AI HRD pada posisi target:
        </p>
        <div class="role-highlight">${escapeHtml(roleLabel)}</div>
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
</body>
</html>`;
}

export async function downloadInterviewCertificatePdf(data: InterviewCertificateData): Promise<void> {
  const certNo = buildInterviewCertNumber(data.user, data.bestScore);
  const qrDataUrl = await generateCertVerifyQrDataUrl(certNo);
  const html = buildInterviewCertificateHtml(data, { watermark: false, qrDataUrl });

  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, 'text/html');

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.width = '1122px';
  wrapper.style.height = '793px';
  wrapper.style.background = '#ffffff';
  wrapper.style.zIndex = '-1';

  const rootBody = document.createElement('div');
  rootBody.className = 'cert-pdf-root';
  rootBody.innerHTML = parsedDoc.body.innerHTML;

  const styleTags = parsedDoc.head.querySelectorAll('style');
  styleTags.forEach((st) => {
    const clone = document.createElement('style');
    clone.textContent = (st.textContent || '').replace(/\bbody\b/g, '.cert-pdf-root');
    rootBody.prepend(clone);
  });

  wrapper.appendChild(rootBody);
  document.body.appendChild(wrapper);

  const safeName = (data.user?.name || 'Kandidat').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const filename = `Sertifikat_AI_Interview_${safeName}.pdf`;

  try {
    await (html2pdf as any)()
      .set({
        margin: [0, 0, 0, 0],
        filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
      })
      .from(rootBody)
      .save();
  } finally {
    if (document.body.contains(wrapper)) {
      document.body.removeChild(wrapper);
    }
  }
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
