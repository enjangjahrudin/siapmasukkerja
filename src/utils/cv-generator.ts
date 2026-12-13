import html2pdf from 'html2pdf.js';
import { RegisteredUser } from './auth-storage';
import { calculateCompositeScore, calculateOverallStatus } from './pdf-report-generator';
import { TargetRole } from '../types';

export type CvTemplateId =
  | 'ats_industri'
  | 'modern_pro'
  | 'clean_nordic'
  | 'eksekutif_bumn'
  | 'teknik_timeline'
  | 'korporat_split'
  | 'klasik_formal'
  | 'kreatif_studio'
  | 'kreatif_diagonal'
  | 'kreatif_bento'
  | 'kreatif_magazine'
  | 'kreatif_ribbon'
  | 'kreatif_duotone'
  | 'kreatif_minimal_pop';

export interface CvTemplateMeta {
  id: CvTemplateId;
  name: string;
  category: 'ats' | 'modern' | 'kreatif' | 'formal';
  tag: string;
  desc: string;
}

export const CV_TEMPLATE_CATALOG: CvTemplateMeta[] = [
  {
    id: 'ats_industri',
    name: 'ATS Pabrik',
    category: 'ats',
    tag: 'Paling Aman ATS',
    desc: '1 kolom bersih sesuai standar screening HRD Astra, Toyota, Honda & Epson.',
  },
  {
    id: 'kreatif_diagonal',
    name: 'Diagonal Dinamis',
    category: 'kreatif',
    tag: 'Kreatif · Header Miring',
    desc: 'Header gelap potongan diagonal modern dengan foto membulat & aksen tajam.',
  },
  {
    id: 'kreatif_bento',
    name: 'Bento Grid Modern',
    category: 'kreatif',
    tag: 'Kreatif · Kartu Bento',
    desc: 'Susunan blok kartu modular rapi dan modern, sangat mudah dipindai HRD.',
  },
  {
    id: 'kreatif_duotone',
    name: 'Duotone Berwarna',
    category: 'kreatif',
    tag: 'Kreatif · Penuh Warna',
    desc: 'Sidebar penuh warna aksen pilihanmu berpadu halaman utama putih bersih.',
  },
  {
    id: 'kreatif_magazine',
    name: 'Editorial Majalah',
    category: 'kreatif',
    tag: 'Kreatif · Tipografi Bold',
    desc: 'Gaya majalah profesional dengan nomor seksi 01–04 dan badge peran mencolok.',
  },
  {
    id: 'kreatif_ribbon',
    name: 'Pita Aksen & Bulat',
    category: 'kreatif',
    tag: 'Kreatif · Foto Bulat',
    desc: 'Garis pita vertikal di sisi kiri kertas dengan pas foto bulat yang segar.',
  },
  {
    id: 'kreatif_minimal_pop',
    name: 'Minimalis Pop',
    category: 'kreatif',
    tag: 'Kreatif · Cerah & Segar',
    desc: 'Header sentral lembut dengan kapsul kontak rapi untuk pelamar muda.',
  },
  {
    id: 'kreatif_studio',
    name: 'Studio Modern',
    category: 'kreatif',
    tag: 'Kreatif · Fresh Grad',
    desc: 'Garis aksen tebal di kartu header & pill kategori modern untuk fresh graduate.',
  },
  {
    id: 'modern_pro',
    name: 'Modern Sidebar Gelap',
    category: 'modern',
    tag: 'Visual Tegas',
    desc: '2 kolom elegan dengan sidebar navy gelap, pas foto & chip skill.',
  },
  {
    id: 'clean_nordic',
    name: 'Minimalis Hemat Tinta',
    category: 'modern',
    tag: 'Cetak Bersih',
    desc: 'Sidebar kiri abu lembut — rapi diprint tanpa boros tinta hitam.',
  },
  {
    id: 'korporat_split',
    name: 'Korporat Split Kanan',
    category: 'modern',
    tag: 'Modern Kanan',
    desc: 'Header penuh di atas dengan panel ringkasan & skill di sisi kanan.',
  },
  {
    id: 'teknik_timeline',
    name: 'Teknik & Timeline',
    category: 'ats',
    tag: 'Favorit Maintenance',
    desc: 'Garis alur vertikal kronologis dengan penanda tahun — favorit teknik/engineering.',
  },
  {
    id: 'eksekutif_bumn',
    name: 'Eksekutif BUMN',
    category: 'formal',
    tag: 'Resmi & Berwibawa',
    desc: 'Banner navy di atas dengan grid 3 kolom kompetensi inti.',
  },
  {
    id: 'klasik_formal',
    name: 'Klasik Formal',
    category: 'formal',
    tag: 'Serif Resmi',
    desc: 'Tipografi serif klasik berwibawa untuk instansi, BUMN & administrasi.',
  },
];

export const CV_ACCENT_COLORS = [
  { hex: '#0270c7', name: 'Biru Industri' },
  { hex: '#047857', name: 'Hijau Emerald' },
  { hex: '#7c3aed', name: 'Ungu Kreatif' },
  { hex: '#0d9488', name: 'Toska Modern' },
  { hex: '#1d4ed8', name: 'Biru Korporat' },
  { hex: '#334155', name: 'Slate Netral' },
  { hex: '#be123c', name: 'Merah Marun' },
  { hex: '#b45309', name: 'Amber Teknik' },
] as const;

export interface CvExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  bullets: string[];
}

export interface CvEducationItem {
  id: string;
  schoolName: string;
  major: string;
  graduationYear: string;
  gpaOrRank: string;
}

export interface CvCertificationItem {
  id: string;
  title: string;
  issuer: string;
  year: string;
}

export interface CvProfileData {
  templateId: CvTemplateId;
  accentColor: string;
  fullName: string;
  targetPosition: string;
  phone: string;
  email: string;
  address: string;
  birthPlaceDate: string;
  gender: 'Laki-laki' | 'Perempuan';
  heightCm: string;
  weightKg: string;
  photoUrl: string;
  linkedinOrPortfolio: string;
  showPhysicalSpecs: boolean;
  showSiapKerjaBadge: boolean;
  summary: string;
  experiences: CvExperienceItem[];
  educations: CvEducationItem[];
  hardSkills: string[];
  softSkills: string[];
  certifications: CvCertificationItem[];
  organizations: string[];
  languages: string[];
}

export interface CvReadinessItem {
  id: string;
  label: string;
  passed: boolean;
  points: number;
  maxPoints: number;
  tip: string;
}

export interface CvReadinessReport {
  score: number;
  gradeLabel: string;
  items: CvReadinessItem[];
}

const ROLE_DEFAULT_POSITION: Record<TargetRole, string> = {
  operator: 'Operator Produksi / Assembling Manufaktur',
  qc: 'Staff Quality Control (QC) & Inspeksi Mutu',
  maintenance: 'Teknisi Maintenance / Pemeliharaan Mesin',
  logistics: 'Staff Logistik, Gudang & Distribusi',
};

const ROLE_DEFAULT_SKILLS: Record<TargetRole, string[]> = {
  operator: ['Pengoperasian Mesin Produksi', 'Standar SOP & 5R / 5S', 'Keselamatan Kerja (K3)', 'Alat Ukur Dasar (Jangka Sorong)'],
  qc: ['Inspeksi Visual & Dimensi (OK/NG)', 'Jangka Sorong & Mikrometer', 'Standar Kualitas ISO & 5R', 'Pencatatan Log QC Excel'],
  maintenance: ['Preventive & Corrective Maintenance', 'Membaca Wiring / Gambar Teknik', 'Multimeter & Alat Ukur Mekanik', 'Troubleshooting Sistem Mesin'],
  logistics: ['Manajemen Stok FIFO / FEFO', 'Input Data Warehouse (Excel)', 'Packing & Checking Surat Jalan', 'Keselamatan Area Gudang (K3)'],
};

export function createDefaultCvData(user: RegisteredUser | null): CvProfileData {
  const role: TargetRole = user?.targetRole || 'operator';
  const defaultPos = ROLE_DEFAULT_POSITION[role] || ROLE_DEFAULT_POSITION.operator;
  const schoolName = user?.school || 'SMK Negeri / Swasta';
  const majorName = user?.major || 'Teknik Mesin / Industri';
  const currentYear = String(new Date().getFullYear());

  return {
    templateId: 'ats_industri',
    accentColor: '#0270c7',
    fullName: user?.name || 'Nama Lengkap Anda',
    targetPosition: defaultPos,
    phone: user?.phone || '0812-xxxx-xxxx',
    email: user?.email || 'email@contoh.com',
    address: user?.address || 'Karawang / Jawa Barat',
    birthPlaceDate: '',
    gender: user?.gender || 'Laki-laki',
    heightCm: user?.height ? String(user.height) : '',
    weightKg: user?.weight ? String(user.weight) : '',
    photoUrl: user?.avatarUrl || '',
    linkedinOrPortfolio: '',
    showPhysicalSpecs: true,
    showSiapKerjaBadge: true,
    summary: `Lulusan ${schoolName} jurusan ${majorName} yang disiplin, cekatan, dan terbiasa bekerja mengikuti prosedur operasional (SOP), budaya 5R, serta standar keselamatan kerja (K3). Siap berkontribusi sebagai ${defaultPos}, bekerja dalam sistem shift, serta menjaga ketelitian dan target mutu perusahaan.`,
    experiences: [
      {
        id: 'exp-1',
        role: 'Peserta Praktik Kerja Lapangan (PKL)',
        company: 'Bengkel / Perusahaan Mitra Industri',
        location: user?.address ? user.address.split(',')[0].trim() : 'Kawasan Industri',
        period: '3 Bulan (Sem. Genap)',
        bullets: [
          'Mendukung proses operasional dan pemeliharaan area kerja sesuai SOP dan standar 5R.',
          'Membantu pemeriksaan kelayakan alat serta menjaga kerapian dan keselamatan kerja (K3).',
          'Bekerja sama dengan tim teknisi dalam menyelesaikan target pekerjaan harian tepat waktu.',
        ],
      },
    ],
    educations: [
      {
        id: 'edu-1',
        schoolName,
        major: majorName,
        graduationYear: currentYear,
        gpaOrRank: 'Lulus Baik · Aktif Praktik Bengkel',
      },
    ],
    hardSkills: [...(ROLE_DEFAULT_SKILLS[role] || ROLE_DEFAULT_SKILLS.operator)],
    softSkills: ['Disiplin & Tepat Waktu', 'Ketelitian Tinggi', 'Siap Kerja Shift', 'Kerja Sama Tim'],
    certifications: [
      {
        id: 'cert-1',
        title: `Uji Kompetensi Keahlian (UKK) — ${majorName}`,
        issuer: 'LSP / Sekolah Mitra Industri',
        year: currentYear,
      },
    ],
    organizations: ['Anggota Ekstrakurikuler / OSIS / BKK Sekolah'],
    languages: ['Bahasa Indonesia (Aktif)', 'Bahasa Inggris (Dasar Kerja)'],
  };
}

export function evaluateCvReadiness(cv: CvProfileData, user: RegisteredUser | null): CvReadinessReport {
  const hasContact = Boolean(
    cv.fullName.trim().length >= 3 &&
      cv.phone.trim().length >= 8 &&
      cv.email.includes('@') &&
      cv.address.trim().length >= 4 &&
      cv.targetPosition.trim().length >= 3
  );
  const contactPoints =
    (cv.fullName.trim().length >= 3 ? 4 : 0) +
    (cv.phone.trim().length >= 8 ? 4 : 0) +
    (cv.email.includes('@') ? 4 : 0) +
    (cv.address.trim().length >= 4 ? 4 : 0) +
    (cv.targetPosition.trim().length >= 3 ? 4 : 0);

  const summaryLen = cv.summary.trim().length;
  const summaryPoints = summaryLen >= 130 ? 20 : summaryLen >= 60 ? 12 : summaryLen > 15 ? 6 : 0;

  const validExps = cv.experiences.filter((e) => e.role.trim() && e.company.trim());
  const hasRichBullets = validExps.some((e) => e.bullets.filter((b) => b.trim().length > 12).length >= 2);
  const expPoints = validExps.length > 0 ? (hasRichBullets ? 25 : 15) : 0;

  const totalSkills = cv.hardSkills.filter(Boolean).length + cv.softSkills.filter(Boolean).length;
  const validCerts = cv.certifications.filter((c) => c.title.trim()).length;
  const skillCertPoints =
    (totalSkills >= 6 ? 12 : totalSkills >= 3 ? 7 : 2) +
    (validCerts >= 1 ? 8 : 0);

  const validEdu = cv.educations.some((e) => e.schoolName.trim() && e.major.trim());
  const compositeScore = user ? calculateCompositeScore(user) : 0;
  const eduBadgePoints =
    (validEdu ? 10 : 0) +
    (cv.showSiapKerjaBadge && compositeScore > 0 ? 5 : validEdu && cv.showSiapKerjaBadge ? 3 : 0);

  const items: CvReadinessItem[] = [
    {
      id: 'contact',
      label: 'Identitas, Kontak & Posisi Target',
      passed: hasContact,
      points: contactPoints,
      maxPoints: 20,
      tip: 'Pastikan nomor WA, email aktif, domisili, dan posisi yang dilamar terisi jelas.',
    },
    {
      id: 'summary',
      label: 'Ringkasan Profil HRD-Ready',
      passed: summaryPoints >= 18,
      points: summaryPoints,
      maxPoints: 20,
      tip: 'Tulis 2-4 kalimat padat soal kompetensi jurusan, kesiapan shift, dan etos kerja.',
    },
    {
      id: 'experience',
      label: 'Pengalaman PKL / Kerja & Poin Hasil',
      passed: expPoints === 25,
      points: expPoints,
      maxPoints: 25,
      tip: 'Cantumkan minimal 1 pengalaman PKL/kerja beserta minimal 2 poin tugas aktif.',
    },
    {
      id: 'skills',
      label: 'Keahlian ATS & Sertifikat Pendukung',
      passed: skillCertPoints >= 16,
      points: skillCertPoints,
      maxPoints: 20,
      tip: 'Isi minimal 6 skill (hard + soft) dan 1 sertifikat pelatihan/UKK.',
    },
    {
      id: 'edu',
      label: 'Pendidikan & Daya Dukung Skor Tes',
      passed: eduBadgePoints >= 13,
      points: eduBadgePoints,
      maxPoints: 15,
      tip: 'Lengkapi data SMK serta aktifkan Lencana Skor Tes SiapKerja.',
    },
  ];

  const score = Math.min(100, items.reduce((acc, it) => acc + it.points, 0));
  const gradeLabel =
    score >= 85
      ? 'Sangat Siap Dilamar (Standar HRD)'
      : score >= 65
      ? 'Cukup Siap — Bisa Dipertajam'
      : 'Perlu Dilengkapi Sebelum Dikirim';

  return { score, gradeLabel, items };
}

function escapeHtml(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPhysicalSpecsLine(cv: CvProfileData): string {
  if (!cv.showPhysicalSpecs) return '';
  const parts: string[] = [];
  if (cv.birthPlaceDate.trim()) parts.push(`TTL: ${escapeHtml(cv.birthPlaceDate.trim())}`);
  if (cv.gender) parts.push(`Gender: ${escapeHtml(cv.gender)}`);
  if (cv.heightCm.trim() || cv.weightKg.trim()) {
    const tb = cv.heightCm.trim() ? `${escapeHtml(cv.heightCm.trim())} cm` : '-';
    const bb = cv.weightKg.trim() ? `${escapeHtml(cv.weightKg.trim())} kg` : '-';
    parts.push(`TB / BB: ${tb} / ${bb}`);
  }
  return parts.join('  •  ');
}

function renderSiapKerjaVerificationBox(cv: CvProfileData, user: RegisteredUser | null): string {
  if (!cv.showSiapKerjaBadge || !user) return '';
  const composite = calculateCompositeScore(user);
  const status = calculateOverallStatus(user);

  const metrics: { label: string; value: string }[] = [];
  if (user.kraepelinScore?.panker !== undefined && ((user.kraepelinScore.janker ?? 0) >= 75 || user.kraepelinScore.panker >= 10)) {
    metrics.push({
      label: 'Kraepelin (Panker / Janker)',
      value: `${user.kraepelinScore.panker} / ${user.kraepelinScore.janker ?? 0}%`,
    });
  }
  if (user.qcAccuracy !== undefined && user.qcAccuracy !== null && Number(user.qcAccuracy) >= 60) {
    metrics.push({ label: 'Ketelitian Kode QC', value: `${Math.round(user.qcAccuracy)}%` });
  }
  if (user.mechanicalScore !== undefined && user.mechanicalScore !== null && Number(user.mechanicalScore) >= 60) {
    metrics.push({ label: 'Mekanika Bennett', value: `${Math.round(user.mechanicalScore)}%` });
  }
  if (user.psychotestScore !== undefined && user.psychotestScore !== null && Number(user.psychotestScore) >= 60) {
    metrics.push({ label: 'Psikotes Penalaran', value: `${Math.round(user.psychotestScore)}%` });
  }
  if (user.interviewScore !== undefined && user.interviewScore !== null && Number(user.interviewScore) >= 60) {
    metrics.push({ label: 'AI Interview HRD', value: `${Math.round(user.interviewScore)}%` });
  }

  const pillText =
    status === 'Lolos Unggul' || status === 'Lolos Standar'
      ? `${status.toUpperCase()} · SKOR ${composite}`
      : 'TERVERIFIKASI LATIHAN · BKK';

  if (metrics.length === 0) {
    return `
      <div class="sk-badge-box">
        <div class="sk-badge-head">
          <span>DAYA DUKUNG VERIFIKASI SIAPKERJA</span>
          <span class="sk-pill">${escapeHtml(pillText)}</span>
        </div>
        <div class="sk-badge-sub">Kandidat aktif berlatih asesmen kesiapan kerja industri pada platform SMK - Siap Masuk Kerja (ID: ${escapeHtml(user.id)}).</div>
      </div>
    `;
  }

  return `
    <div class="sk-badge-box">
      <div class="sk-badge-head">
        <span>VERIFIKASI KESIAPAN TES · SMK SIAP MASUK KERJA</span>
        <span class="sk-pill">${escapeHtml(pillText)}</span>
      </div>
      <div class="sk-metrics-grid">
        ${metrics
          .slice(0, 4)
          .map(
            (m) => `
          <div class="sk-metric">
            <div class="sk-m-label">${escapeHtml(m.label)}</div>
            <div class="sk-m-val">${escapeHtml(m.value)}</div>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function getWatermarkCssAndOverlay(enabled: boolean): { css: string; html: string } {
  if (!enabled) return { css: '', html: '' };
  return {
    css: `
      .cv-watermark-layer {
        position: fixed;
        inset: 0;
        pointer-events: none;
        z-index: 9999;
        overflow: hidden;
        display: flex;
        flex-wrap: wrap;
        align-content: space-around;
        justify-content: space-around;
        transform: rotate(-28deg) scale(1.25);
        opacity: 0.14;
      }
      .cv-watermark-item {
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 2.5px;
        color: #0f172a;
        padding: 36px 28px;
        white-space: nowrap;
        text-transform: uppercase;
      }
    `,
    html: `
      <div class="cv-watermark-layer" aria-hidden="true">
        ${Array.from({ length: 12 })
          .map(() => '<div class="cv-watermark-item">PREVIEW · AKTIFKAN CV PRO</div>')
          .join('')}
      </div>
    `,
  };
}

export function buildCvDocumentHtml(
  cv: CvProfileData,
  user: RegisteredUser | null,
  options?: { watermark?: boolean }
): string {
  const watermark = Boolean(options?.watermark);
  const wm = getWatermarkCssAndOverlay(watermark);
  const accent = /^#[0-9A-Fa-f]{6}$/.test(cv.accentColor || '') ? cv.accentColor : '#0270c7';
  const physicalLine = renderPhysicalSpecsLine(cv);
  const verificationHtml = renderSiapKerjaVerificationBox(cv, user);

  const validExperiences = cv.experiences.filter((e) => e.role.trim() || e.company.trim());
  const validEducations = cv.educations.filter((e) => e.schoolName.trim() || e.major.trim());
  const validCerts = cv.certifications.filter((c) => c.title.trim());
  const validOrgs = cv.organizations.filter((o) => o.trim());
  const validLangs = cv.languages.filter((l) => l.trim());
  const validHard = cv.hardSkills.filter((s) => s.trim());
  const validSoft = cv.softSkills.filter((s) => s.trim());

  const commonHead = `
    <meta charset="UTF-8" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    <title>CV - ${escapeHtml(cv.fullName)}</title>
  `;

  // --------------------------------------------------------------------------
  // TEMPLATE 1: ATS INDUSTRI / PABRIK (CLEAN SINGLE COLUMN)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'ats_industri') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 10.2pt;
    line-height: 1.46;
    padding: 26px 32px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .header {
    border-bottom: 2.5px solid #0f172a;
    padding-bottom: 11px;
    margin-bottom: 13px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  .name { font-size: 20pt; font-weight: 800; letter-spacing: -0.4px; color: #0f172a; text-transform: uppercase; line-height: 1.1; }
  .role { font-size: 11pt; font-weight: 700; color: ${accent}; margin-top: 4px; }
  .contact-line { font-size: 9.2pt; color: #334155; margin-top: 6px; font-weight: 500; }
  .phys-line { font-size: 8.8pt; color: #475569; margin-top: 3px; font-weight: 600; }
  .photo-box {
    width: 78px;
    height: 98px;
    border-radius: 6px;
    overflow: hidden;
    border: 1.5px solid #cbd5e1;
    flex-shrink: 0;
  }
  .photo-box img { width: 100%; height: 100%; object-fit: cover; }
  .section { margin-bottom: 12px; page-break-inside: avoid; }
  .sec-title {
    font-size: 9.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.9px;
    color: #0f172a;
    border-bottom: 1.5px solid ${accent};
    padding-bottom: 3px;
    margin-bottom: 7px;
  }
  .summary-text { font-size: 9.8pt; color: #1e293b; text-align: justify; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 10.2pt; color: #0f172a; }
  .item-period { font-size: 9pt; font-weight: 600; color: #475569; white-space: nowrap; }
  .item-sub { font-size: 9.4pt; font-weight: 600; color: ${accent}; margin-top: 1px; }
  .bullets { margin-top: 4px; padding-left: 16px; }
  .bullets li { font-size: 9.5pt; color: #1e293b; margin-bottom: 2.5px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .skill-list { font-size: 9.4pt; color: #1e293b; }
  .skill-list strong { color: #0f172a; }
  .sk-badge-box {
    margin-top: 10px;
    border: 1.5px solid #bae6fd;
    background: #f8fafc;
    border-radius: 8px;
    padding: 9px 12px;
    page-break-inside: avoid;
  }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8.4pt; font-weight: 800; color: #0369a1; letter-spacing: 0.5px; margin-bottom: 6px; }
  .sk-pill { background: #0f172a; color: #ffffff; padding: 2px 7px; border-radius: 99px; font-size: 7.8pt; }
  .sk-badge-sub { font-size: 8.8pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .sk-metric { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.4pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9.4pt; color: #0f172a; font-weight: 800; margin-top: 1px; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="header">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact-line">
        ${[cv.phone, cv.email, cv.address, cv.linkedinOrPortfolio].filter(Boolean).map(escapeHtml).join('  |  ')}
      </div>
      ${physicalLine ? `<div class="phys-line">${physicalLine}</div>` : ''}
    </div>
    ${cv.photoUrl ? `<div class="photo-box"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto Kandidat" /></div>` : ''}
  </header>

  ${cv.summary.trim() ? `
  <section class="section">
    <div class="sec-title">Ringkasan Profil</div>
    <p class="summary-text">${escapeHtml(cv.summary)}</p>
  </section>` : ''}

  ${validExperiences.length > 0 ? `
  <section class="section">
    <div class="sec-title">Pengalaman Kerja & Praktik Industri (PKL)</div>
    ${validExperiences.map((exp) => `
      <div class="item">
        <div class="item-head">
          <div class="item-title">${escapeHtml(exp.role)}</div>
          <div class="item-period">${escapeHtml(exp.period)}</div>
        </div>
        <div class="item-sub">${escapeHtml(exp.company)}${exp.location ? ` — ${escapeHtml(exp.location)}` : ''}</div>
        ${exp.bullets.filter((b) => b.trim()).length > 0 ? `
          <ul class="bullets">
            ${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
          </ul>
        ` : ''}
      </div>
    `).join('')}
  </section>` : ''}

  ${validEducations.length > 0 ? `
  <section class="section">
    <div class="sec-title">Pendidikan</div>
    ${validEducations.map((edu) => `
      <div class="item">
        <div class="item-head">
          <div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div>
          <div class="item-period">${escapeHtml(edu.graduationYear)}</div>
        </div>
        ${edu.gpaOrRank ? `<div class="item-sub" style="color:#475569;font-weight:500;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
      </div>
    `).join('')}
  </section>` : ''}

  ${(validHard.length > 0 || validSoft.length > 0) ? `
  <section class="section">
    <div class="sec-title">Keahlian & Kompetensi</div>
    <div class="two-col">
      ${validHard.length > 0 ? `<div class="skill-list"><strong>Teknis / Hard Skills:</strong><br/>${validHard.map(escapeHtml).join(' • ')}</div>` : ''}
      ${validSoft.length > 0 ? `<div class="skill-list"><strong>Sikap Kerja / Soft Skills:</strong><br/>${validSoft.map(escapeHtml).join(' • ')}</div>` : ''}
    </div>
  </section>` : ''}

  ${(validCerts.length > 0 || validOrgs.length > 0 || validLangs.length > 0) ? `
  <section class="section">
    <div class="sec-title">Sertifikasi & Informasi Tambahan</div>
    ${validCerts.map((c) => `
      <div class="item-head" style="margin-bottom:3px;">
        <span style="font-size:9.5pt;font-weight:600;">• ${escapeHtml(c.title)} <span style="color:#475569;font-weight:500;">(${escapeHtml(c.issuer)})</span></span>
        <span class="item-period">${escapeHtml(c.year)}</span>
      </div>
    `).join('')}
    ${validOrgs.length > 0 ? `<div style="font-size:9.3pt;margin-top:4px;"><strong>Organisasi:</strong> ${validOrgs.map(escapeHtml).join(', ')}</div>` : ''}
    ${validLangs.length > 0 ? `<div style="font-size:9.3pt;margin-top:2px;"><strong>Bahasa:</strong> ${validLangs.map(escapeHtml).join(', ')}</div>` : ''}
  </section>` : ''}

  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 2: MODERN PROFESIONAL BERFOTO (2-COLUMN SIDEBAR)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'modern_pro') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .layout { display: grid; grid-template-columns: 245px 1fr; min-height: 1122px; }
  .sidebar {
    background: #0f172a;
    color: #e2e8f0;
    padding: 26px 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .avatar-wrap {
    width: 118px;
    height: 142px;
    margin: 0 auto;
    border-radius: 10px;
    overflow: hidden;
    border: 3px solid ${accent};
    background: #1e293b;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28pt;
    font-weight: 800;
    color: #94a3b8;
  }
  .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .sb-block-title {
    font-size: 8.6pt;
    font-weight: 800;
    letter-spacing: 1px;
    text-transform: uppercase;
    color: #38bdf8;
    border-bottom: 1px solid #334155;
    padding-bottom: 4px;
    margin-bottom: 7px;
  }
  .sb-item { font-size: 8.8pt; margin-bottom: 5px; word-break: break-word; color: #cbd5e1; }
  .sb-label { font-size: 7.6pt; text-transform: uppercase; color: #94a3b8; display: block; font-weight: 700; }
  .chip-wrap { display: flex; flex-wrap: wrap; gap: 5px; }
  .chip {
    font-size: 8.2pt;
    background: #1e293b;
    border: 1px solid #334155;
    color: #f8fafc;
    padding: 3px 7px;
    border-radius: 5px;
    font-weight: 600;
  }
  .main { padding: 28px 28px 24px 26px; display: flex; flex-direction: column; gap: 13px; }
  .main-name { font-size: 21pt; font-weight: 800; color: #0f172a; line-height: 1.1; letter-spacing: -0.5px; }
  .main-role { font-size: 11pt; font-weight: 700; color: ${accent}; margin-top: 4px; }
  .main-rule { height: 3px; width: 52px; background: ${accent}; margin-top: 8px; border-radius: 3px; }
  .sec-title {
    font-size: 10pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: #0f172a;
    border-bottom: 1.5px solid #e2e8f0;
    padding-bottom: 3px;
    margin-bottom: 7px;
  }
  .item { margin-bottom: 9px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 10pt; color: #0f172a; }
  .item-period { font-size: 8.6pt; font-weight: 700; color: #64748b; white-space: nowrap; }
  .item-sub { font-size: 9.2pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 4px; padding-left: 15px; }
  .bullets li { font-size: 9.2pt; color: #334155; margin-bottom: 2.5px; }
  .sk-badge-box {
    margin-top: 4px;
    border: 1.5px solid #bae6fd;
    background: #f0f9ff;
    border-radius: 8px;
    padding: 9px 11px;
  }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0369a1; margin-bottom: 6px; }
  .sk-pill { background: #0f172a; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="layout">
    <aside class="sidebar">
      <div class="avatar-wrap">
        ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
      </div>

      <div>
        <div class="sb-block-title">Kontak</div>
        ${cv.phone ? `<div class="sb-item"><span class="sb-label">WhatsApp / HP</span>${escapeHtml(cv.phone)}</div>` : ''}
        ${cv.email ? `<div class="sb-item"><span class="sb-label">Email</span>${escapeHtml(cv.email)}</div>` : ''}
        ${cv.address ? `<div class="sb-item"><span class="sb-label">Domisili</span>${escapeHtml(cv.address)}</div>` : ''}
        ${cv.linkedinOrPortfolio ? `<div class="sb-item"><span class="sb-label">Portofolio</span>${escapeHtml(cv.linkedinOrPortfolio)}</div>` : ''}
      </div>

      ${cv.showPhysicalSpecs && (cv.birthPlaceDate || cv.heightCm || cv.weightKg || cv.gender) ? `
      <div>
        <div class="sb-block-title">Data Pribadi</div>
        ${cv.birthPlaceDate ? `<div class="sb-item"><span class="sb-label">TTL</span>${escapeHtml(cv.birthPlaceDate)}</div>` : ''}
        <div class="sb-item"><span class="sb-label">Jenis Kelamin</span>${escapeHtml(cv.gender)}</div>
        ${(cv.heightCm || cv.weightKg) ? `<div class="sb-item"><span class="sb-label">Tinggi / Berat</span>${escapeHtml(cv.heightCm || '-')} cm / ${escapeHtml(cv.weightKg || '-')} kg</div>` : ''}
      </div>` : ''}

      ${validHard.length > 0 ? `
      <div>
        <div class="sb-block-title">Keahlian Teknis</div>
        <div class="chip-wrap">${validHard.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>
      </div>` : ''}

      ${validSoft.length > 0 ? `
      <div>
        <div class="sb-block-title">Karakter Kerja</div>
        <div class="chip-wrap">${validSoft.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>
      </div>` : ''}

      ${validLangs.length > 0 ? `
      <div>
        <div class="sb-block-title">Bahasa</div>
        ${validLangs.map((l) => `<div class="sb-item">• ${escapeHtml(l)}</div>`).join('')}
      </div>` : ''}
    </aside>

    <main class="main">
      <div>
        <div class="main-name">${escapeHtml(cv.fullName)}</div>
        <div class="main-role">${escapeHtml(cv.targetPosition)}</div>
        <div class="main-rule"></div>
      </div>

      ${cv.summary.trim() ? `
      <section>
        <div class="sec-title">Profil Singkat</div>
        <p style="font-size:9.5pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p>
      </section>` : ''}

      ${validExperiences.length > 0 ? `
      <section>
        <div class="sec-title">Pengalaman & PKL</div>
        ${validExperiences.map((exp) => `
          <div class="item">
            <div class="item-head">
              <div class="item-title">${escapeHtml(exp.role)}</div>
              <div class="item-period">${escapeHtml(exp.period)}</div>
            </div>
            <div class="item-sub">${escapeHtml(exp.company)}${exp.location ? ` · ${escapeHtml(exp.location)}` : ''}</div>
            ${exp.bullets.filter((b) => b.trim()).length > 0 ? `
              <ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
            ` : ''}
          </div>
        `).join('')}
      </section>` : ''}

      ${validEducations.length > 0 ? `
      <section>
        <div class="sec-title">Pendidikan</div>
        ${validEducations.map((edu) => `
          <div class="item">
            <div class="item-head">
              <div class="item-title">${escapeHtml(edu.schoolName)}</div>
              <div class="item-period">${escapeHtml(edu.graduationYear)}</div>
            </div>
            <div class="item-sub">${escapeHtml(edu.major)}</div>
            ${edu.gpaOrRank ? `<div style="font-size:8.8pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
          </div>
        `).join('')}
      </section>` : ''}

      ${(validCerts.length > 0 || validOrgs.length > 0) ? `
      <section>
        <div class="sec-title">Sertifikasi & Organisasi</div>
        ${validCerts.map((c) => `
          <div class="item-head" style="margin-bottom:3px;">
            <span style="font-size:9.2pt;font-weight:600;">• ${escapeHtml(c.title)} (${escapeHtml(c.issuer)})</span>
            <span class="item-period">${escapeHtml(c.year)}</span>
          </div>
        `).join('')}
        ${validOrgs.length > 0 ? `<div style="font-size:9pt;color:#334155;margin-top:4px;"><strong>Organisasi:</strong> ${validOrgs.map(escapeHtml).join(', ')}</div>` : ''}
      </section>` : ''}

      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 3: CLEAN NORDIC / MINIMALIS HEMAT TINTA (LIGHT SIDEBAR)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'clean_nordic') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.45;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .layout { display: grid; grid-template-columns: 235px 1fr; min-height: 1122px; }
  .sidebar {
    background: #f1f5f9;
    border-right: 1px solid #e2e8f0;
    padding: 26px 20px;
    display: flex;
    flex-direction: column;
    gap: 15px;
  }
  .avatar-wrap {
    width: 110px;
    height: 132px;
    margin: 0 auto;
    border-radius: 12px;
    overflow: hidden;
    border: 2.5px solid ${accent};
    background: #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28pt;
    font-weight: 800;
    color: #475569;
  }
  .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .sb-title {
    font-size: 8.4pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.9px;
    color: ${accent};
    border-bottom: 1.5px solid #cbd5e1;
    padding-bottom: 3px;
    margin-bottom: 7px;
  }
  .sb-item { font-size: 8.8pt; color: #334155; margin-bottom: 5px; word-break: break-word; }
  .sb-label { font-size: 7.4pt; font-weight: 700; text-transform: uppercase; color: #64748b; display: block; }
  .tag-wrap { display: flex; flex-wrap: wrap; gap: 4px; }
  .tag {
    font-size: 8pt;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #0f172a;
    padding: 3px 7px;
    border-radius: 5px;
    font-weight: 600;
  }
  .main { padding: 28px 28px 24px 26px; display: flex; flex-direction: column; gap: 13px; }
  .main-name { font-size: 20.5pt; font-weight: 800; color: #0f172a; line-height: 1.1; }
  .main-role { font-size: 10.8pt; font-weight: 700; color: ${accent}; margin-top: 4px; }
  .sec-title {
    font-size: 9.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 7px;
  }
  .sec-dot { width: 7px; height: 7px; border-radius: 99px; background: ${accent}; display: inline-block; }
  .item { margin-bottom: 9px; padding-left: 10px; border-left: 2px solid #e2e8f0; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 9.9pt; color: #0f172a; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: #64748b; white-space: nowrap; }
  .item-sub { font-size: 9pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 14px; }
  .bullets li { font-size: 9.1pt; color: #334155; margin-bottom: 2px; }
  .sk-badge-box { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 8px; padding: 9px 11px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="layout">
    <aside class="sidebar">
      <div class="avatar-wrap">
        ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
      </div>
      <div>
        <div class="sb-title">Kontak</div>
        ${cv.phone ? `<div class="sb-item"><span class="sb-label">WhatsApp</span>${escapeHtml(cv.phone)}</div>` : ''}
        ${cv.email ? `<div class="sb-item"><span class="sb-label">Email</span>${escapeHtml(cv.email)}</div>` : ''}
        ${cv.address ? `<div class="sb-item"><span class="sb-label">Domisili</span>${escapeHtml(cv.address)}</div>` : ''}
      </div>
      ${cv.showPhysicalSpecs && (cv.birthPlaceDate || cv.heightCm || cv.weightKg || cv.gender) ? `
      <div>
        <div class="sb-title">Biodata Fisik</div>
        ${cv.birthPlaceDate ? `<div class="sb-item"><span class="sb-label">TTL</span>${escapeHtml(cv.birthPlaceDate)}</div>` : ''}
        <div class="sb-item"><span class="sb-label">Gender</span>${escapeHtml(cv.gender)}</div>
        ${(cv.heightCm || cv.weightKg) ? `<div class="sb-item"><span class="sb-label">TB / BB</span>${escapeHtml(cv.heightCm || '-')} cm / ${escapeHtml(cv.weightKg || '-')} kg</div>` : ''}
      </div>` : ''}
      ${validHard.length > 0 ? `
      <div>
        <div class="sb-title">Skill Teknis</div>
        <div class="tag-wrap">${validHard.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join('')}</div>
      </div>` : ''}
      ${validSoft.length > 0 ? `
      <div>
        <div class="sb-title">Sikap Kerja</div>
        <div class="tag-wrap">${validSoft.map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join('')}</div>
      </div>` : ''}
      ${validLangs.length > 0 ? `
      <div>
        <div class="sb-title">Bahasa</div>
        ${validLangs.map((l) => `<div class="sb-item">• ${escapeHtml(l)}</div>`).join('')}
      </div>` : ''}
    </aside>

    <main class="main">
      <div style="border-bottom:2px solid #e2e8f0;padding-bottom:10px;">
        <div class="main-name">${escapeHtml(cv.fullName)}</div>
        <div class="main-role">${escapeHtml(cv.targetPosition)}</div>
      </div>
      ${cv.summary.trim() ? `
      <section>
        <div class="sec-title"><span class="sec-dot"></span>Tentang Saya</div>
        <p style="font-size:9.4pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p>
      </section>` : ''}
      ${validExperiences.length > 0 ? `
      <section>
        <div class="sec-title"><span class="sec-dot"></span>Pengalaman & PKL</div>
        ${validExperiences.map((exp) => `
          <div class="item">
            <div class="item-head">
              <div class="item-title">${escapeHtml(exp.role)}</div>
              <div class="item-period">${escapeHtml(exp.period)}</div>
            </div>
            <div class="item-sub">${escapeHtml(exp.company)}${exp.location ? ` · ${escapeHtml(exp.location)}` : ''}</div>
            ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
          </div>
        `).join('')}
      </section>` : ''}
      ${validEducations.length > 0 ? `
      <section>
        <div class="sec-title"><span class="sec-dot"></span>Pendidikan</div>
        ${validEducations.map((edu) => `
          <div class="item">
            <div class="item-head">
              <div class="item-title">${escapeHtml(edu.schoolName)}</div>
              <div class="item-period">${escapeHtml(edu.graduationYear)}</div>
            </div>
            <div class="item-sub">${escapeHtml(edu.major)}</div>
            ${edu.gpaOrRank ? `<div style="font-size:8.8pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
          </div>
        `).join('')}
      </section>` : ''}
      ${(validCerts.length > 0 || validOrgs.length > 0) ? `
      <section>
        <div class="sec-title"><span class="sec-dot"></span>Sertifikasi & Organisasi</div>
        ${validCerts.map((c) => `<div class="item-head" style="margin-bottom:3px;"><span style="font-size:9.2pt;font-weight:600;">• ${escapeHtml(c.title)} (${escapeHtml(c.issuer)})</span><span class="item-period">${escapeHtml(c.year)}</span></div>`).join('')}
        ${validOrgs.length > 0 ? `<div style="font-size:9pt;color:#334155;margin-top:4px;"><strong>Organisasi:</strong> ${validOrgs.map(escapeHtml).join(', ')}</div>` : ''}
      </section>` : ''}
      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 4: EKSEKUTIF BUMN / KORPORAT (NAVY HEADER BAND)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'eksekutif_bumn') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 10pt;
    line-height: 1.46;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .hero-band {
    background: #0f172a;
    color: #ffffff;
    padding: 24px 32px;
    border-bottom: 4px solid ${accent};
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 18px;
  }
  .hero-name { font-size: 21pt; font-weight: 800; letter-spacing: -0.4px; }
  .hero-role { font-size: 11pt; font-weight: 700; color: #38bdf8; margin-top: 3px; }
  .hero-contact { font-size: 8.9pt; color: #cbd5e1; margin-top: 7px; }
  .hero-phys { font-size: 8.5pt; color: #94a3b8; margin-top: 3px; }
  .hero-photo {
    width: 80px;
    height: 98px;
    border-radius: 8px;
    overflow: hidden;
    border: 2px solid rgba(255,255,255,0.28);
    flex-shrink: 0;
  }
  .hero-photo img { width: 100%; height: 100%; object-fit: cover; }
  .content { padding: 22px 32px 26px; display: flex; flex-direction: column; gap: 13px; }
  .sec-title {
    font-size: 9.6pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.9px;
    color: #0f172a;
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 7px;
  }
  .sec-title::after { content: ''; flex: 1; height: 1px; background: #cbd5e1; }
  .comp-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .comp-pill {
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-left: 3px solid ${accent};
    padding: 5px 8px;
    font-size: 8.8pt;
    font-weight: 600;
    border-radius: 4px;
  }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 10pt; color: #0f172a; }
  .item-period { font-size: 8.8pt; font-weight: 600; color: #475569; }
  .item-sub { font-size: 9.2pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 16px; }
  .bullets li { font-size: 9.4pt; color: #1e293b; margin-bottom: 2px; }
  .sk-badge-box {
    border: 1.5px solid #cbd5e1;
    border-left: 4px solid ${accent};
    background: #f8fafc;
    border-radius: 6px;
    padding: 9px 12px;
  }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8.2pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 7.6pt; }
  .sk-badge-sub { font-size: 8.6pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 5px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9.2pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="hero-band">
    <div>
      <div class="hero-name">${escapeHtml(cv.fullName)}</div>
      <div class="hero-role">${escapeHtml(cv.targetPosition)}</div>
      <div class="hero-contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
      ${physicalLine ? `<div class="hero-phys">${physicalLine}</div>` : ''}
    </div>
    ${cv.photoUrl ? `<div class="hero-photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>

  <div class="content">
    ${cv.summary.trim() ? `
    <section>
      <div class="sec-title">Ringkasan Eksekutif</div>
      <p style="font-size:9.6pt;color:#1e293b;text-align:justify;">${escapeHtml(cv.summary)}</p>
    </section>` : ''}

    ${(validHard.length > 0 || validSoft.length > 0) ? `
    <section>
      <div class="sec-title">Kompetensi Inti</div>
      <div class="comp-grid">
        ${[...validHard, ...validSoft].slice(0, 9).map((s) => `<div class="comp-pill">${escapeHtml(s)}</div>`).join('')}
      </div>
    </section>` : ''}

    ${validExperiences.length > 0 ? `
    <section>
      <div class="sec-title">Pengalaman Kerja & PKL</div>
      ${validExperiences.map((exp) => `
        <div class="item">
          <div class="item-head">
            <div class="item-title">${escapeHtml(exp.role)}</div>
            <div class="item-period">${escapeHtml(exp.period)}</div>
          </div>
          <div class="item-sub">${escapeHtml(exp.company)}${exp.location ? ` — ${escapeHtml(exp.location)}` : ''}</div>
          ${exp.bullets.filter((b) => b.trim()).length > 0 ? `
            <ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>
          ` : ''}
        </div>
      `).join('')}
    </section>` : ''}

    ${validEducations.length > 0 ? `
    <section>
      <div class="sec-title">Riwayat Pendidikan</div>
      ${validEducations.map((edu) => `
        <div class="item">
          <div class="item-head">
            <div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div>
            <div class="item-period">${escapeHtml(edu.graduationYear)}</div>
          </div>
          ${edu.gpaOrRank ? `<div style="font-size:9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
        </div>
      `).join('')}
    </section>` : ''}

    ${(validCerts.length > 0 || validOrgs.length > 0 || validLangs.length > 0) ? `
    <section>
      <div class="sec-title">Sertifikasi & Pelatihan</div>
      ${validCerts.map((c) => `
        <div class="item-head" style="margin-bottom:3px;">
          <span style="font-size:9.4pt;font-weight:600;">• ${escapeHtml(c.title)} (${escapeHtml(c.issuer)})</span>
          <span class="item-period">${escapeHtml(c.year)}</span>
        </div>
      `).join('')}
      ${validOrgs.length > 0 ? `<div style="font-size:9pt;color:#334155;margin-top:4px;"><strong>Organisasi:</strong> ${validOrgs.map(escapeHtml).join(', ')}</div>` : ''}
      ${validLangs.length > 0 ? `<div style="font-size:9pt;color:#334155;margin-top:2px;"><strong>Bahasa:</strong> ${validLangs.map(escapeHtml).join(', ')}</div>` : ''}
    </section>` : ''}

    ${verificationHtml}
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 5: TEKNIK & TIMELINE (VERTICAL RAIL + MONO PERIOD PILLS)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'teknik_timeline') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.45;
    padding: 26px 32px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .top-box {
    border: 2px solid #0f172a;
    border-top: 6px solid ${accent};
    padding: 16px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 16px;
  }
  .name { font-size: 20pt; font-weight: 800; color: #0f172a; letter-spacing: -0.4px; }
  .role { font-size: 10.6pt; font-weight: 700; color: ${accent}; margin-top: 2px; }
  .meta { font-size: 8.8pt; color: #334155; margin-top: 6px; }
  .photo { width: 74px; height: 92px; border: 1.5px solid #0f172a; overflow: hidden; flex-shrink: 0; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .sec-title {
    font-size: 9.4pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 1px;
    color: ${accent};
    margin-bottom: 8px;
    border-bottom: 1px solid #cbd5e1;
    padding-bottom: 3px;
  }
  .section { margin-bottom: 13px; }
  .tl-wrap { position: relative; padding-left: 18px; border-left: 2px solid #cbd5e1; margin-left: 4px; }
  .tl-item { position: relative; margin-bottom: 10px; }
  .tl-dot {
    position: absolute;
    left: -24px;
    top: 4px;
    width: 10px;
    height: 10px;
    border-radius: 99px;
    background: ${accent};
    border: 2px solid #ffffff;
    box-shadow: 0 0 0 1px ${accent};
  }
  .tl-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .tl-title { font-weight: 700; font-size: 10pt; color: #0f172a; }
  .tl-period { font-size: 8.2pt; font-weight: 700; background: #f1f5f9; border: 1px solid #cbd5e1; padding: 1px 7px; border-radius: 4px; color: #334155; }
  .tl-sub { font-size: 9pt; font-weight: 600; color: #475569; margin-top: 1px; }
  .bullets { margin-top: 4px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #1e293b; margin-bottom: 2px; }
  .skill-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .skill-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 11px; font-size: 9pt; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 6px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 4px; font-size: 7.5pt; }
  .sk-badge-sub { font-size: 8.5pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 4px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9.2pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="top-box">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="meta">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  |  ')}</div>
      ${physicalLine ? `<div class="meta" style="color:#475569;font-weight:600;">${physicalLine}</div>` : ''}
    </div>
    ${cv.photoUrl ? `<div class="photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>
  ${cv.summary.trim() ? `<section class="section"><div class="sec-title">Profil Teknik & Kesiapan</div><p style="font-size:9.4pt;color:#1e293b;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
  ${validExperiences.length > 0 ? `
  <section class="section">
    <div class="sec-title">Alur Pengalaman & PKL</div>
    <div class="tl-wrap">
      ${validExperiences.map((exp) => `
        <div class="tl-item">
          <span class="tl-dot"></span>
          <div class="tl-head"><div class="tl-title">${escapeHtml(exp.role)}</div><span class="tl-period">${escapeHtml(exp.period)}</span></div>
          <div class="tl-sub">${escapeHtml(exp.company)}${exp.location ? ` · ${escapeHtml(exp.location)}` : ''}</div>
          ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
        </div>
      `).join('')}
    </div>
  </section>` : ''}
  ${validEducations.length > 0 ? `
  <section class="section">
    <div class="sec-title">Riwayat Pendidikan</div>
    <div class="tl-wrap">
      ${validEducations.map((edu) => `
        <div class="tl-item">
          <span class="tl-dot"></span>
          <div class="tl-head"><div class="tl-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><span class="tl-period">${escapeHtml(edu.graduationYear)}</span></div>
          ${edu.gpaOrRank ? `<div class="tl-sub">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
        </div>
      `).join('')}
    </div>
  </section>` : ''}
  <section class="section">
    <div class="sec-title">Kompetensi & Sertifikasi</div>
    <div class="skill-grid">
      <div class="skill-box"><strong>Teknis:</strong><br/>${validHard.map(escapeHtml).join(' • ') || '-'}<br/><br/><strong>Sikap Kerja:</strong><br/>${validSoft.map(escapeHtml).join(' • ') || '-'}</div>
      <div class="skill-box"><strong>Sertifikat:</strong><br/>${validCerts.map((c) => `• ${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join('<br/>') || '-'}${validLangs.length > 0 ? `<br/><br/><strong>Bahasa:</strong> ${validLangs.map(escapeHtml).join(', ')}` : ''}</div>
    </div>
  </section>
  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 6: KORPORAT SPLIT KANAN (CLEAN HEADER + 2-COL RIGHT PANEL)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'korporat_split') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.7pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .top-header {
    padding: 24px 30px 18px;
    border-bottom: 3px solid ${accent};
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }
  .name { font-size: 21pt; font-weight: 800; color: #0f172a; }
  .role { font-size: 11pt; font-weight: 700; color: ${accent}; margin-top: 2px; }
  .contact { font-size: 8.9pt; color: #475569; margin-top: 6px; }
  .photo { width: 82px; height: 98px; border-radius: 10px; overflow: hidden; border: 2px solid ${accent}; flex-shrink: 0; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .split { display: grid; grid-template-columns: 1fr 240px; min-height: 970px; }
  .left-col { padding: 22px 26px 24px 30px; display: flex; flex-direction: column; gap: 14px; }
  .right-col { background: #f8fafc; border-left: 1px solid #e2e8f0; padding: 22px 22px; display: flex; flex-direction: column; gap: 15px; }
  .sec-title { font-size: 9.6pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: ${accent}; margin-bottom: 7px; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 3px; }
  .item { margin-bottom: 9px; }
  .item-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 9.9pt; }
  .item-period { font-size: 8.4pt; font-weight: 700; color: #64748b; }
  .item-sub { font-size: 9pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 15px; }
  .bullets li { font-size: 9.1pt; color: #334155; margin-bottom: 2px; }
  .r-pill { display: inline-block; font-size: 8pt; font-weight: 600; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 5px; padding: 3px 7px; margin: 2px 3px 2px 0; }
  .sk-badge-box { border: 1.5px solid #bae6fd; background: #f0f9ff; border-radius: 8px; padding: 9px 11px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0369a1; margin-bottom: 6px; }
  .sk-pill { background: #0f172a; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="top-header">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
    </div>
    ${cv.photoUrl ? `<div class="photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>
  <div class="split">
    <div class="left-col">
      ${cv.summary.trim() ? `<section><div class="sec-title">Ringkasan Profil</div><p style="font-size:9.3pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
      ${validExperiences.length > 0 ? `<section><div class="sec-title">Pengalaman & PKL</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
      ${validEducations.length > 0 ? `<section><div class="sec-title">Pendidikan</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:8.8pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
      ${verificationHtml}
    </div>
    <aside class="right-col">
      ${physicalLine ? `<div><div class="sec-title">Data Fisik</div><div style="font-size:8.6pt;color:#334155;line-height:1.6;">${physicalLine.replace(/  •  /g, '<br/>')}</div></div>` : ''}
      ${validHard.length > 0 ? `<div><div class="sec-title">Skill Teknis</div><div>${validHard.map((s) => `<span class="r-pill">${escapeHtml(s)}</span>`).join('')}</div></div>` : ''}
      ${validSoft.length > 0 ? `<div><div class="sec-title">Karakter Kerja</div><div>${validSoft.map((s) => `<span class="r-pill">${escapeHtml(s)}</span>`).join('')}</div></div>` : ''}
      ${validCerts.length > 0 ? `<div><div class="sec-title">Sertifikasi</div>${validCerts.map((c) => `<div style="font-size:8.5pt;margin-bottom:5px;"><strong>${escapeHtml(c.title)}</strong><div style="color:#64748b;">${escapeHtml(c.issuer)} (${escapeHtml(c.year)})</div></div>`).join('')}</div>` : ''}
      ${validLangs.length > 0 ? `<div><div class="sec-title">Bahasa</div>${validLangs.map((l) => `<div style="font-size:8.6pt;">• ${escapeHtml(l)}</div>`).join('')}</div>` : ''}
    </aside>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 7: KLASIK FORMAL INDONESIA (SERIF HEADINGS + DOUBLE RULE)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'klasik_formal') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 14mm 16mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 10pt;
    line-height: 1.48;
    padding: 28px 36px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .cv-head {
    text-align: center;
    padding-bottom: 12px;
    border-bottom: 3px double #0f172a;
    margin-bottom: 14px;
    position: relative;
  }
  .cv-kicker { font-size: 8.5pt; letter-spacing: 3px; text-transform: uppercase; color: ${accent}; font-weight: 700; margin-bottom: 4px; }
  .name { font-family: Georgia, 'Times New Roman', serif; font-size: 22pt; font-weight: 700; color: #0f172a; }
  .role { font-size: 10.6pt; font-weight: 600; color: #334155; margin-top: 3px; }
  .contact { font-size: 8.9pt; color: #475569; margin-top: 6px; }
  .photo-right { position: absolute; right: 0; top: 0; width: 70px; height: 88px; border: 1px solid #94a3b8; overflow: hidden; }
  .photo-right img { width: 100%; height: 100%; object-fit: cover; }
  .section { margin-bottom: 13px; }
  .sec-title {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 11pt;
    font-weight: 700;
    color: #0f172a;
    border-bottom: 1px solid #0f172a;
    padding-bottom: 2px;
    margin-bottom: 7px;
  }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 10pt; }
  .item-period { font-size: 9pt; font-style: italic; color: #475569; }
  .item-sub { font-size: 9.3pt; color: ${accent}; font-weight: 600; }
  .bullets { margin-top: 3px; padding-left: 18px; }
  .bullets li { font-size: 9.4pt; color: #1e293b; margin-bottom: 2px; }
  .sk-badge-box { border: 1px solid #94a3b8; background: #f8fafc; padding: 9px 12px; margin-top: 6px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8.2pt; font-weight: 800; color: #0f172a; margin-bottom: 5px; }
  .sk-pill { background: #0f172a; color: #fff; padding: 2px 8px; font-size: 7.6pt; }
  .sk-badge-sub { font-size: 8.6pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #cbd5e1; padding: 4px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; }
  .sk-m-val { font-size: 9.2pt; font-weight: 800; color: #0f172a; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="cv-head">
    <div class="cv-kicker">Daftar Riwayat Hidup</div>
    <div class="name">${escapeHtml(cv.fullName)}</div>
    <div class="role">${escapeHtml(cv.targetPosition)}</div>
    <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  |  ')}</div>
    ${physicalLine ? `<div class="contact" style="margin-top:2px;">${physicalLine}</div>` : ''}
    ${cv.photoUrl ? `<div class="photo-right"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>
  ${cv.summary.trim() ? `<section class="section"><div class="sec-title">Tentang Diri</div><p style="font-size:9.6pt;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
  ${validExperiences.length > 0 ? `<section class="section"><div class="sec-title">Pengalaman Praktik & Kerja</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}${exp.location ? `, ${escapeHtml(exp.location)}` : ''}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
  ${validEducations.length > 0 ? `<section class="section"><div class="sec-title">Pendidikan Formal</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
  <section class="section">
    <div class="sec-title">Keahlian, Sertifikasi & Organisasi</div>
    <p style="font-size:9.3pt;"><strong>Keahlian Teknis:</strong> ${validHard.map(escapeHtml).join(', ') || '-'}</p>
    <p style="font-size:9.3pt;margin-top:3px;"><strong>Karakter Kerja:</strong> ${validSoft.map(escapeHtml).join(', ') || '-'}</p>
    ${validCerts.length > 0 ? `<p style="font-size:9.3pt;margin-top:3px;"><strong>Sertifikasi:</strong> ${validCerts.map((c) => `${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join('; ')}</p>` : ''}
    ${validOrgs.length > 0 ? `<p style="font-size:9.3pt;margin-top:3px;"><strong>Organisasi:</strong> ${validOrgs.map(escapeHtml).join(', ')}</p>` : ''}
  </section>
  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 8: STUDIO MODERN / KREATIF & ADMIN (ACCENT STRIPE HEADER)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_studio') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.46;
    padding: 26px 32px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .hero-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-left: 8px solid ${accent};
    border-radius: 12px;
    padding: 18px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 14px;
  }
  .name { font-size: 20pt; font-weight: 800; color: #0f172a; letter-spacing: -0.4px; }
  .role { font-size: 10.8pt; font-weight: 700; color: ${accent}; margin-top: 2px; }
  .contact { font-size: 8.8pt; color: #475569; margin-top: 6px; }
  .photo { width: 78px; height: 94px; border-radius: 12px; overflow: hidden; border: 2px solid ${accent}; flex-shrink: 0; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .callout {
    background: #f8fafc;
    border-radius: 10px;
    padding: 11px 14px;
    font-size: 9.4pt;
    color: #1e293b;
    border: 1px dashed #cbd5e1;
    margin-bottom: 13px;
  }
  .section { margin-bottom: 13px; }
  .sec-pill {
    display: inline-block;
    font-size: 8.6pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    background: ${accent};
    color: #ffffff;
    padding: 3px 10px;
    border-radius: 99px;
    margin-bottom: 8px;
  }
  .card-row { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 13px; margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 9.9pt; color: #0f172a; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: ${accent}; }
  .item-sub { font-size: 9pt; font-weight: 600; color: #475569; }
  .bullets { margin-top: 4px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #334155; margin-bottom: 2px; }
  .chip { display: inline-block; font-size: 8.4pt; font-weight: 600; background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; padding: 3px 9px; border-radius: 99px; margin: 2px 4px 2px 0; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 10px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="hero-card">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
      ${physicalLine ? `<div class="contact" style="margin-top:2px;font-weight:600;">${physicalLine}</div>` : ''}
    </div>
    ${cv.photoUrl ? `<div class="photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>
  ${cv.summary.trim() ? `<div class="callout">${escapeHtml(cv.summary)}</div>` : ''}
  ${validExperiences.length > 0 ? `<section class="section"><span class="sec-pill">Pengalaman & PKL</span>${validExperiences.map((exp) => `<div class="card-row"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
  ${validEducations.length > 0 ? `<section class="section"><span class="sec-pill">Pendidikan</span>${validEducations.map((edu) => `<div class="card-row"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div class="item-sub">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
  <section class="section">
    <span class="sec-pill">Skill & Sertifikat</span>
    <div>${[...validHard, ...validSoft].map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>
    ${validCerts.length > 0 ? `<div style="font-size:9pt;margin-top:6px;color:#334155;"><strong>Sertifikat:</strong> ${validCerts.map((c) => `${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join(' • ')}</div>` : ''}
  </section>
  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 9: DIAGONAL DINAMIS (SLANTED SVG HEADER + ROUND PHOTO)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_diagonal') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.45;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .diag-hero {
    background: #0f172a;
    color: #ffffff;
    padding: 26px 34px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 18px;
  }
  .name { font-size: 22pt; font-weight: 800; letter-spacing: -0.5px; }
  .role { font-size: 11pt; font-weight: 700; color: #38bdf8; margin-top: 2px; }
  .contact { font-size: 8.8pt; color: #cbd5e1; margin-top: 7px; }
  .phys { font-size: 8.4pt; color: #94a3b8; margin-top: 2px; }
  .photo-circle {
    width: 90px;
    height: 90px;
    border-radius: 999px;
    overflow: hidden;
    border: 3.5px solid ${accent};
    background: #1e293b;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24pt;
    font-weight: 800;
    color: #cbd5e1;
    flex-shrink: 0;
  }
  .photo-circle img { width: 100%; height: 100%; object-fit: cover; }
  .body-pad { padding: 14px 34px 26px; display: flex; flex-direction: column; gap: 13px; }
  .sec-title {
    font-size: 9.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.9px;
    color: ${accent};
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 7px;
  }
  .sec-bar { width: 18px; height: 3px; border-radius: 99px; background: ${accent}; display: inline-block; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 10pt; }
  .item-period { font-size: 8.6pt; font-weight: 700; color: ${accent}; }
  .item-sub { font-size: 9pt; font-weight: 600; color: #475569; }
  .bullets { margin-top: 3px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #1e293b; margin-bottom: 2px; }
  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .chip { display: inline-block; font-size: 8.2pt; font-weight: 600; background: #f8fafc; border: 1px solid #cbd5e1; padding: 3px 8px; border-radius: 6px; margin: 2px 3px 2px 0; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 10px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="diag-hero">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
      ${physicalLine ? `<div class="phys">${physicalLine}</div>` : ''}
    </div>
    <div class="photo-circle">
      ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
    </div>
  </header>
  <svg viewBox="0 0 794 40" preserveAspectRatio="none" style="display:block;width:100%;height:40px;margin-top:-1px;">
    <polygon points="0,0 794,0 794,6 0,36" fill="#0f172a" />
    <polygon points="0,33 794,3 794,10 0,40" fill="${accent}" />
  </svg>
  <div class="body-pad">
    ${cv.summary.trim() ? `<section><div class="sec-title"><span class="sec-bar"></span>Profil Singkat</div><p style="font-size:9.4pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
    ${validExperiences.length > 0 ? `<section><div class="sec-title"><span class="sec-bar"></span>Pengalaman & PKL</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
    ${validEducations.length > 0 ? `<section><div class="sec-title"><span class="sec-bar"></span>Pendidikan</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:8.9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
    <div class="two-col">
      <section><div class="sec-title"><span class="sec-bar"></span>Keahlian</div><div>${[...validHard, ...validSoft].map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div></section>
      <section><div class="sec-title"><span class="sec-bar"></span>Sertifikasi & Bahasa</div>${validCerts.map((c) => `<div style="font-size:8.8pt;margin-bottom:3px;"><strong>• ${escapeHtml(c.title)}</strong> (${escapeHtml(c.year)})</div>`).join('')}${validLangs.length > 0 ? `<div style="font-size:8.8pt;color:#475569;margin-top:4px;">Bahasa: ${validLangs.map(escapeHtml).join(', ')}</div>` : ''}</section>
    </div>
    ${verificationHtml}
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 10: BENTO GRID MODERN (MODULAR ROUNDED CARDS)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_bento') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #f1f5f9;
    font-size: 9.5pt;
    line-height: 1.44;
    padding: 20px;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .bento-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: 10px; }
  .b-card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 14px 16px; }
  .b-hero {
    grid-column: span 12;
    background: #0f172a;
    color: #ffffff;
    border-radius: 16px;
    padding: 18px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }
  .name { font-size: 20pt; font-weight: 800; letter-spacing: -0.4px; }
  .role { font-size: 10.6pt; font-weight: 700; color: #38bdf8; margin-top: 2px; }
  .contact { font-size: 8.6pt; color: #cbd5e1; margin-top: 6px; }
  .photo { width: 76px; height: 92px; border-radius: 12px; overflow: hidden; border: 2px solid ${accent}; flex-shrink: 0; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .sec-tag { font-size: 8.2pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.9px; color: ${accent}; margin-bottom: 6px; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 9.6pt; }
  .item-period { font-size: 8.2pt; font-weight: 700; color: #64748b; }
  .item-sub { font-size: 8.8pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 15px; }
  .bullets li { font-size: 8.9pt; color: #334155; margin-bottom: 2px; }
  .pill { display: inline-block; font-size: 8pt; font-weight: 600; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 99px; padding: 2px 8px; margin: 2px 3px 2px 0; }
  .sk-badge-box { border: 1px solid #bae6fd; background: #f0f9ff; border-radius: 12px; padding: 10px 13px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0369a1; margin-bottom: 6px; }
  .sk-pill { background: #0f172a; color: #fff; padding: 2px 8px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 5px 7px; }
  .sk-m-label { font-size: 7pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="bento-grid">
    <div class="b-hero">
      <div>
        <div class="name">${escapeHtml(cv.fullName)}</div>
        <div class="role">${escapeHtml(cv.targetPosition)}</div>
        <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
        ${physicalLine ? `<div class="contact" style="color:#94a3b8;margin-top:2px;">${physicalLine}</div>` : ''}
      </div>
      ${cv.photoUrl ? `<div class="photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
    </div>
    ${cv.summary.trim() ? `<div class="b-card" style="grid-column: span 12;"><div class="sec-tag">Ringkasan Profil</div><p style="font-size:9.3pt;color:#334155;">${escapeHtml(cv.summary)}</p></div>` : ''}
    <div class="b-card" style="grid-column: span 7;">
      <div class="sec-tag">Pengalaman & PKL</div>
      ${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}
    </div>
    <div class="b-card" style="grid-column: span 5; display: flex; flex-direction: column; gap: 11px;">
      <div>
        <div class="sec-tag">Pendidikan</div>
        ${validEducations.map((edu) => `<div style="margin-bottom:6px;"><div class="item-title">${escapeHtml(edu.schoolName)}</div><div class="item-sub">${escapeHtml(edu.major)} · ${escapeHtml(edu.graduationYear)}</div>${edu.gpaOrRank ? `<div style="font-size:8.4pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}
      </div>
      <div>
        <div class="sec-tag">Keahlian</div>
        <div>${[...validHard, ...validSoft].map((s) => `<span class="pill">${escapeHtml(s)}</span>`).join('')}</div>
      </div>
      ${validCerts.length > 0 ? `<div><div class="sec-tag">Sertifikat</div>${validCerts.map((c) => `<div style="font-size:8.4pt;margin-bottom:3px;"><strong>${escapeHtml(c.title)}</strong> (${escapeHtml(c.year)})</div>`).join('')}</div>` : ''}
    </div>
    ${verificationHtml ? `<div style="grid-column: span 12;">${verificationHtml}</div>` : ''}
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 11: EDITORIAL MAJALAH (NUMBERED SECTIONS 01-04 + BOLD MASTHEAD)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_magazine') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.46;
    padding: 28px 34px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .masthead { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; border-bottom: 4px solid #0f172a; padding-bottom: 14px; margin-bottom: 16px; }
  .name { font-size: 24pt; font-weight: 800; letter-spacing: -0.8px; line-height: 1.05; color: #0f172a; }
  .role-badge { display: inline-block; margin-top: 7px; background: ${accent}; color: #ffffff; font-size: 9.5pt; font-weight: 700; padding: 3px 11px; border-radius: 4px; }
  .contact { font-size: 8.7pt; color: #475569; margin-top: 7px; }
  .photo { width: 82px; height: 98px; border-radius: 4px; overflow: hidden; border: 2px solid #0f172a; flex-shrink: 0; }
  .photo img { width: 100%; height: 100%; object-fit: cover; }
  .sec-row { display: grid; grid-template-columns: 155px 1fr; gap: 16px; padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
  .sec-left { display: flex; flex-direction: column; gap: 2px; }
  .sec-num { font-size: 16pt; font-weight: 800; color: ${accent}; line-height: 1; }
  .sec-name { font-size: 9.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: #0f172a; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 9.9pt; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: #64748b; }
  .item-sub { font-size: 9pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #334155; margin-bottom: 2px; }
  .pill { display: inline-block; font-size: 8.3pt; font-weight: 600; background: #f8fafc; border: 1px solid #cbd5e1; padding: 2px 8px; border-radius: 4px; margin: 2px 4px 2px 0; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 6px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 4px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="masthead">
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role-badge">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}${physicalLine ? `  •  ${physicalLine}` : ''}</div>
    </div>
    ${cv.photoUrl ? `<div class="photo"><img src="${escapeHtml(cv.photoUrl)}" alt="Foto" /></div>` : ''}
  </header>
  ${cv.summary.trim() ? `<section class="sec-row"><div class="sec-left"><span class="sec-num">01</span><span class="sec-name">Profil</span></div><p style="font-size:9.4pt;color:#1e293b;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
  ${validExperiences.length > 0 ? `<section class="sec-row"><div class="sec-left"><span class="sec-num">02</span><span class="sec-name">Pengalaman</span></div><div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</div></section>` : ''}
  ${validEducations.length > 0 ? `<section class="sec-row"><div class="sec-left"><span class="sec-num">03</span><span class="sec-name">Pendidikan</span></div><div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:8.9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</div></section>` : ''}
  <section class="sec-row" style="border-bottom:none;">
    <div class="sec-left"><span class="sec-num">04</span><span class="sec-name">Skill & Bukti</span></div>
    <div>
      <div>${[...validHard, ...validSoft].map((s) => `<span class="pill">${escapeHtml(s)}</span>`).join('')}</div>
      ${validCerts.length > 0 ? `<div style="font-size:8.9pt;margin-top:6px;"><strong>Sertifikat:</strong> ${validCerts.map((c) => `${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join(' • ')}</div>` : ''}
    </div>
  </section>
  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 12: PITA AKSEN & FOTO BULAT (FULL-HEIGHT LEFT ACCENT RIBBON)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_ribbon') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.46;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
    border-left: 16px solid ${accent};
    padding: 28px 34px 26px 28px;
  }
  .top-row { display: flex; align-items: center; gap: 18px; padding-bottom: 14px; border-bottom: 1.5px solid #e2e8f0; margin-bottom: 14px; }
  .avatar-ring {
    width: 86px;
    height: 86px;
    border-radius: 999px;
    overflow: hidden;
    border: 3px solid ${accent};
    background: #f1f5f9;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 24pt;
    font-weight: 800;
    color: ${accent};
    flex-shrink: 0;
  }
  .avatar-ring img { width: 100%; height: 100%; object-fit: cover; }
  .name { font-size: 21pt; font-weight: 800; color: #0f172a; }
  .role { font-size: 11pt; font-weight: 700; color: ${accent}; margin-top: 2px; }
  .contact { font-size: 8.8pt; color: #475569; margin-top: 5px; }
  .section { margin-bottom: 13px; }
  .sec-title { font-size: 10pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: ${accent}; margin-bottom: 7px; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 9.9pt; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: #64748b; }
  .item-sub { font-size: 9pt; font-weight: 600; color: #475569; }
  .bullets { margin-top: 3px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #334155; margin-bottom: 2px; }
  .chip { display: inline-block; font-size: 8.3pt; font-weight: 600; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 99px; padding: 3px 9px; margin: 2px 4px 2px 0; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 10px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="top-row">
    <div class="avatar-ring">
      ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
    </div>
    <div>
      <div class="name">${escapeHtml(cv.fullName)}</div>
      <div class="role">${escapeHtml(cv.targetPosition)}</div>
      <div class="contact">${[cv.phone, cv.email, cv.address].filter(Boolean).map(escapeHtml).join('  •  ')}</div>
      ${physicalLine ? `<div class="contact" style="margin-top:2px;font-weight:600;">${physicalLine}</div>` : ''}
    </div>
  </header>
  ${cv.summary.trim() ? `<section class="section"><div class="sec-title">Tentang Saya</div><p style="font-size:9.4pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
  ${validExperiences.length > 0 ? `<section class="section"><div class="sec-title">Pengalaman & PKL</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
  ${validEducations.length > 0 ? `<section class="section"><div class="sec-title">Pendidikan</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:8.9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
  <section class="section">
    <div class="sec-title">Keahlian & Sertifikat</div>
    <div>${[...validHard, ...validSoft].map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join('')}</div>
    ${validCerts.length > 0 ? `<div style="font-size:9pt;margin-top:6px;color:#334155;"><strong>Sertifikat:</strong> ${validCerts.map((c) => `${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join(' • ')}</div>` : ''}
  </section>
  ${verificationHtml}
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 13: DUOTONE BERWARNA (FULL ACCENT COLOR LEFT SIDEBAR)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_duotone') {
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.45;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .layout { display: grid; grid-template-columns: 242px 1fr; min-height: 1122px; }
  .sidebar { background: ${accent}; color: #ffffff; padding: 26px 20px; display: flex; flex-direction: column; gap: 15px; }
  .avatar-wrap {
    width: 112px;
    height: 132px;
    margin: 0 auto;
    border-radius: 14px;
    overflow: hidden;
    border: 3px solid rgba(255,255,255,0.65);
    background: rgba(255,255,255,0.16);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28pt;
    font-weight: 800;
    color: #ffffff;
  }
  .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; }
  .sb-title { font-size: 8.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: rgba(255,255,255,0.85); border-bottom: 1px solid rgba(255,255,255,0.28); padding-bottom: 3px; margin-bottom: 6px; }
  .sb-item { font-size: 8.7pt; color: #ffffff; margin-bottom: 5px; word-break: break-word; }
  .sb-label { font-size: 7.2pt; text-transform: uppercase; color: rgba(255,255,255,0.75); display: block; font-weight: 700; }
  .sb-pill { display: inline-block; font-size: 8pt; background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.32); color: #ffffff; padding: 3px 7px; border-radius: 6px; margin: 2px 3px 2px 0; font-weight: 600; }
  .main { padding: 28px 28px 24px; display: flex; flex-direction: column; gap: 13px; }
  .main-name { font-size: 21pt; font-weight: 800; color: #0f172a; line-height: 1.1; }
  .main-role { font-size: 11pt; font-weight: 700; color: ${accent}; margin-top: 3px; }
  .sec-title { font-size: 9.8pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: ${accent}; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 3px; margin-bottom: 7px; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .item-title { font-weight: 700; font-size: 9.9pt; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: #64748b; }
  .item-sub { font-size: 9pt; font-weight: 600; color: ${accent}; }
  .bullets { margin-top: 3px; padding-left: 15px; }
  .bullets li { font-size: 9.1pt; color: #334155; margin-bottom: 2px; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 8px; padding: 9px 11px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="layout">
    <aside class="sidebar">
      <div class="avatar-wrap">
        ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
      </div>
      <div>
        <div class="sb-title">Kontak</div>
        ${cv.phone ? `<div class="sb-item"><span class="sb-label">WhatsApp</span>${escapeHtml(cv.phone)}</div>` : ''}
        ${cv.email ? `<div class="sb-item"><span class="sb-label">Email</span>${escapeHtml(cv.email)}</div>` : ''}
        ${cv.address ? `<div class="sb-item"><span class="sb-label">Domisili</span>${escapeHtml(cv.address)}</div>` : ''}
      </div>
      ${cv.showPhysicalSpecs && (cv.birthPlaceDate || cv.heightCm || cv.weightKg || cv.gender) ? `
      <div>
        <div class="sb-title">Biodata Fisik</div>
        ${cv.birthPlaceDate ? `<div class="sb-item"><span class="sb-label">TTL</span>${escapeHtml(cv.birthPlaceDate)}</div>` : ''}
        <div class="sb-item"><span class="sb-label">Gender</span>${escapeHtml(cv.gender)}</div>
        ${(cv.heightCm || cv.weightKg) ? `<div class="sb-item"><span class="sb-label">TB / BB</span>${escapeHtml(cv.heightCm || '-')} cm / ${escapeHtml(cv.weightKg || '-')} kg</div>` : ''}
      </div>` : ''}
      ${validHard.length > 0 ? `<div><div class="sb-title">Keahlian Teknis</div><div>${validHard.map((s) => `<span class="sb-pill">${escapeHtml(s)}</span>`).join('')}</div></div>` : ''}
      ${validSoft.length > 0 ? `<div><div class="sb-title">Karakter Kerja</div><div>${validSoft.map((s) => `<span class="sb-pill">${escapeHtml(s)}</span>`).join('')}</div></div>` : ''}
    </aside>
    <main class="main">
      <div><div class="main-name">${escapeHtml(cv.fullName)}</div><div class="main-role">${escapeHtml(cv.targetPosition)}</div></div>
      ${cv.summary.trim() ? `<section><div class="sec-title">Tentang Saya</div><p style="font-size:9.4pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
      ${validExperiences.length > 0 ? `<section><div class="sec-title">Pengalaman & PKL</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
      ${validEducations.length > 0 ? `<section><div class="sec-title">Pendidikan</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div><div class="item-sub">${escapeHtml(edu.major)}</div>${edu.gpaOrRank ? `<div style="font-size:8.8pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
      ${validCerts.length > 0 ? `<section><div class="sec-title">Sertifikasi</div>${validCerts.map((c) => `<div class="item-head" style="margin-bottom:3px;"><span style="font-size:9.1pt;font-weight:600;">• ${escapeHtml(c.title)} (${escapeHtml(c.issuer)})</span><span class="item-period">${escapeHtml(c.year)}</span></div>`).join('')}</section>` : ''}
      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 14: MINIMALIS POP (CENTERED PHOTO + CONTACT PILLS)
  // --------------------------------------------------------------------------
  return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 12mm 14mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #0f172a;
    background: #ffffff;
    font-size: 9.8pt;
    line-height: 1.46;
    padding: 26px 32px;
    width: 794px;
    margin: 0 auto;
    position: relative;
  }
  .pop-top {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-top: 5px solid ${accent};
    border-radius: 16px;
    padding: 18px 22px;
    text-align: center;
    margin-bottom: 14px;
  }
  .pop-avatar {
    width: 78px;
    height: 78px;
    border-radius: 999px;
    margin: 0 auto 8px;
    overflow: hidden;
    border: 3px solid ${accent};
    background: #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22pt;
    font-weight: 800;
    color: ${accent};
  }
  .pop-avatar img { width: 100%; height: 100%; object-fit: cover; }
  .name { font-size: 20pt; font-weight: 800; color: #0f172a; }
  .role { font-size: 10.6pt; font-weight: 700; color: ${accent}; margin-top: 2px; }
  .pill-bar { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 10px; }
  .c-pill { font-size: 8.2pt; font-weight: 600; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 99px; padding: 3px 10px; color: #334155; }
  .section { margin-bottom: 13px; }
  .sec-head { font-size: 9.6pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #0f172a; border-left: 4px solid ${accent}; padding-left: 9px; margin-bottom: 7px; }
  .item { margin-bottom: 8px; }
  .item-head { display: flex; justify-content: space-between; align-items: baseline; }
  .item-title { font-weight: 700; font-size: 9.9pt; }
  .item-period { font-size: 8.5pt; font-weight: 700; color: ${accent}; }
  .item-sub { font-size: 9pt; font-weight: 600; color: #475569; }
  .bullets { margin-top: 3px; padding-left: 16px; }
  .bullets li { font-size: 9.2pt; color: #334155; margin-bottom: 2px; }
  .tag { display: inline-block; font-size: 8.2pt; font-weight: 600; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 3px 9px; margin: 2px 4px 2px 0; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 12px; padding: 9px 12px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 8px; border-radius: 99px; font-size: 7.4pt; }
  .sk-badge-sub { font-size: 8.4pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 5px 7px; }
  .sk-m-label { font-size: 7.2pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 9pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <header class="pop-top">
    <div class="pop-avatar">
      ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
    </div>
    <div class="name">${escapeHtml(cv.fullName)}</div>
    <div class="role">${escapeHtml(cv.targetPosition)}</div>
    <div class="pill-bar">
      ${[cv.phone, cv.email, cv.address].filter(Boolean).map((v) => `<span class="c-pill">${escapeHtml(v)}</span>`).join('')}
      ${physicalLine ? `<span class="c-pill">${physicalLine}</span>` : ''}
    </div>
  </header>
  ${cv.summary.trim() ? `<section class="section"><div class="sec-head">Ringkasan Profil</div><p style="font-size:9.4pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p></section>` : ''}
  ${validExperiences.length > 0 ? `<section class="section"><div class="sec-head">Pengalaman & PKL</div>${validExperiences.map((exp) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(exp.role)}</div><div class="item-period">${escapeHtml(exp.period)}</div></div><div class="item-sub">${escapeHtml(exp.company)}</div>${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>` : ''}
  ${validEducations.length > 0 ? `<section class="section"><div class="sec-head">Pendidikan</div>${validEducations.map((edu) => `<div class="item"><div class="item-head"><div class="item-title">${escapeHtml(edu.schoolName)} — ${escapeHtml(edu.major)}</div><div class="item-period">${escapeHtml(edu.graduationYear)}</div></div>${edu.gpaOrRank ? `<div style="font-size:8.9pt;color:#475569;">${escapeHtml(edu.gpaOrRank)}</div>` : ''}</div>`).join('')}</section>` : ''}
  <section class="section">
    <div class="sec-head">Keahlian & Sertifikasi</div>
    <div>${[...validHard, ...validSoft].map((s) => `<span class="tag">${escapeHtml(s)}</span>`).join('')}</div>
    ${validCerts.length > 0 ? `<div style="font-size:9pt;margin-top:6px;color:#334155;"><strong>Sertifikat:</strong> ${validCerts.map((c) => `${escapeHtml(c.title)} (${escapeHtml(c.year)})`).join(' • ')}</div>` : ''}
  </section>
  ${verificationHtml}
</body>
</html>`;
}

/**
 * Direct client-side PDF download via html2pdf.js (offscreen isolated light container)
 */
export async function downloadCvPdfDirect(cv: CvProfileData, user: RegisteredUser | null): Promise<void> {
  const html = buildCvDocumentHtml(cv, user, { watermark: false });
  const parser = new DOMParser();
  const parsedDoc = parser.parseFromString(html, 'text/html');

  const wrapper = document.createElement('div');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.width = '794px';
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#0f172a';
  wrapper.style.zIndex = '-1';

  const rootBody = document.createElement('div');
  rootBody.className = 'cv-pdf-root';
  rootBody.innerHTML = parsedDoc.body.innerHTML;

  const styleTags = parsedDoc.head.querySelectorAll('style');
  styleTags.forEach((st) => {
    const clone = document.createElement('style');
    clone.textContent = (st.textContent || '').replace(/\bbody\b/g, '.cv-pdf-root');
    rootBody.prepend(clone);
  });

  wrapper.appendChild(rootBody);
  document.body.appendChild(wrapper);

  const safeName = (cv.fullName || 'Kandidat').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  const filename = `CV_${safeName}_${cv.templateId}.pdf`;

  try {
    await (html2pdf as any)()
      .set({
        margin: [0, 0, 0, 0],
        filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      })
      .from(rootBody)
      .save();
  } finally {
    if (document.body.contains(wrapper)) {
      document.body.removeChild(wrapper);
    }
  }
}

/**
 * Native browser vector print / Save as PDF (100% ATS selectable text)
 */
export function printCvVectorPdf(cv: CvProfileData, user: RegisteredUser | null): void {
  const html = buildCvDocumentHtml(cv, user, { watermark: false });
  const title = `CV_${(cv.fullName || 'Kandidat').replace(/\s+/g, '_')}`;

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
    } catch (_) {
      const win = window.open('', '_blank');
      if (win) {
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.document.title = title;
        win.focus();
        setTimeout(() => win.print(), 500);
      }
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 3000);
    }
  }, 450);
}
