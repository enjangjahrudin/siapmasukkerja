import html2pdf from 'html2pdf.js';
import QRCode from 'qrcode';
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
  | 'kreatif_minimal_pop'
  | 'kreatif_teal_pill'
  | 'kreatif_blue_curve'
  | 'kreatif_pastel_card'
  | 'kreatif_amber_frame';

export interface CvTemplateMeta {
  id: CvTemplateId;
  name: string;
  category: 'ats' | 'modern' | 'kreatif' | 'formal';
  tag: string;
  desc: string;
  defaultAccent?: string;
}

export const CV_TEMPLATE_CATALOG: CvTemplateMeta[] = [
  {
    id: 'kreatif_teal_pill',
    name: 'Toska Pilar & QR',
    category: 'kreatif',
    tag: 'Baru · Ref Populer',
    desc: 'Banner atas warna solid dengan foto berbingkai, QR WhatsApp & label kapsul kiri.',
    defaultAccent: '#008b8b',
  },
  {
    id: 'kreatif_blue_curve',
    name: 'Biru Kurva & Timeline',
    category: 'kreatif',
    tag: 'Baru · Ref Favorit',
    desc: 'Bingkai luar tegas, sidebar navy lengkung modern, biodata pil & ikon alur kerja.',
    defaultAccent: '#1677ff',
  },
  {
    id: 'kreatif_pastel_card',
    name: 'Pastel Kartu & Pill',
    category: 'kreatif',
    tag: 'Baru · Ref Elegan',
    desc: 'Latar pastel lembut membungkus 2 kartu putih bulat, pil tahun & ikon hobi.',
    defaultAccent: '#d95b96',
  },
  {
    id: 'kreatif_amber_frame',
    name: 'Bingkai Emas & Pita',
    category: 'kreatif',
    tag: 'Baru · Ref Profesional',
    desc: 'Bingkai luar berwarna hangat dengan sidebar gelap, pita foto bulat & alur ikon.',
    defaultAccent: '#f59e0b',
  },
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
  { hex: '#008b8b', name: 'Toska Pilar' },
  { hex: '#1677ff', name: 'Biru Kurva' },
  { hex: '#d95b96', name: 'Pink Pastel' },
  { hex: '#f59e0b', name: 'Amber Emas' },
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
  religion?: string;
  maritalStatus?: string;
  hobbies?: string[];
  showWaQrCode?: boolean;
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
    religion: 'Islam',
    maritalStatus: 'Belum Menikah',
    hobbies: ['Olahraga', 'Membaca', 'Fotografi'],
    showWaQrCode: true,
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

export function normalizeWaPhone(phone: string): string {
  const digits = (phone || '').replace(/\D+/g, '');
  if (!digits || digits.length < 8) return '6281234567890';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export async function generateWhatsAppQrDataUrl(phone: string): Promise<string> {
  try {
    const waDigits = normalizeWaPhone(phone);
    return await QRCode.toDataURL(`https://wa.me/${waDigits}`, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    });
  } catch {
    return '';
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(2, 112, 199, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

type CvIconName =
  | 'phone'
  | 'mail'
  | 'pin'
  | 'user'
  | 'briefcase'
  | 'cap'
  | 'award'
  | 'star'
  | 'heart'
  | 'globe'
  | 'wrench'
  | 'camera';

function renderCvIcon(name: CvIconName, color = '#ffffff', size = 12): string {
  const common = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0;"`;
  switch (name) {
    case 'phone':
      return `<svg ${common}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case 'mail':
      return `<svg ${common}><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    case 'pin':
      return `<svg ${common}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
    case 'user':
      return `<svg ${common}><circle cx="12" cy="8" r="4.5"/><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/></svg>`;
    case 'briefcase':
      return `<svg ${common}><rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>`;
    case 'cap':
      return `<svg ${common}><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c0 2 2.7 3 6 3s6-1 6-3v-5"/></svg>`;
    case 'award':
      return `<svg ${common}><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`;
    case 'star':
      return `<svg ${common}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
    case 'heart':
      return `<svg ${common}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;
    case 'globe':
      return `<svg ${common}><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    case 'wrench':
      return `<svg ${common}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case 'camera':
      return `<svg ${common}><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;
  }
}

function renderWaQrBox(
  cv: CvProfileData,
  waQrDataUrl: string | undefined,
  borderColor: string,
  sizePx = 68
): string {
  if (cv.showWaQrCode === false) return '';
  const waBadgeSvg = `<svg width="16" height="16" viewBox="0 0 24 24" fill="${borderColor}"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.5 14.1c-.2.6-1.3 1.1-1.8 1.2-.5.1-1.1.1-1.8-.1-.5-.2-1.1-.4-1.9-.7-3.3-1.4-5.4-4.8-5.6-5-.2-.2-1.3-1.8-1.3-3.4s.8-2.4 1.1-2.7c.3-.3.6-.4.9-.4h.6c.2 0 .5-.1.7.5.3.7.9 2.3 1 2.4.1.2.1.4 0 .6-.1.2-.2.4-.4.6-.2.2-.3.4-.5.6-.2.2-.3.4-.1.7.2.4.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.1.6.1.8-.1.2-.3.9-1.1 1.1-1.4.2-.4.5-.3.8-.2.4.1 2.2 1 2.6 1.2.4.2.6.3.7.5.1.1.1.7-.1 1.3z"/></svg>`;

  if (waQrDataUrl) {
    return `
      <div style="width:${sizePx}px;height:${sizePx}px;background:#ffffff;border:2.5px solid ${borderColor};border-radius:6px;padding:3px;position:relative;flex-shrink:0;box-sizing:border-box;">
        <img src="${waQrDataUrl}" alt="QR WhatsApp" style="width:100%;height:100%;display:block;object-fit:contain;" />
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;">
          <div style="background:#ffffff;border-radius:999px;padding:1.5px;display:flex;align-items:center;justify-content:center;">${waBadgeSvg}</div>
        </div>
      </div>
    `;
  }

  // Offline / immediate SVG fallback before async dataURL arrives
  return `
    <div style="width:${sizePx}px;height:${sizePx}px;background:#ffffff;border:2.5px solid ${borderColor};border-radius:6px;padding:4px;position:relative;flex-shrink:0;box-sizing:border-box;display:flex;align-items:center;justify-content:center;">
      <svg viewBox="0 0 36 36" style="width:100%;height:100%;display:block;">
        <rect x="2" y="2" width="10" height="10" fill="none" stroke="#0f172a" stroke-width="2"/>
        <rect x="5" y="5" width="4" height="4" fill="#0f172a"/>
        <rect x="24" y="2" width="10" height="10" fill="none" stroke="#0f172a" stroke-width="2"/>
        <rect x="27" y="5" width="4" height="4" fill="#0f172a"/>
        <rect x="2" y="24" width="10" height="10" fill="none" stroke="#0f172a" stroke-width="2"/>
        <rect x="5" y="27" width="4" height="4" fill="#0f172a"/>
        <rect x="15" y="3" width="3" height="3" fill="#0f172a"/><rect x="20" y="6" width="2" height="4" fill="#0f172a"/>
        <rect x="3" y="15" width="4" height="3" fill="#0f172a"/><rect x="26" y="15" width="5" height="3" fill="#0f172a"/>
        <rect x="16" y="25" width="4" height="4" fill="#0f172a"/><rect x="23" y="22" width="3" height="3" fill="#0f172a"/>
        <rect x="28" y="28" width="5" height="5" fill="#0f172a"/>
      </svg>
      <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;">
        <div style="background:#ffffff;border-radius:999px;padding:1.5px;display:flex;align-items:center;justify-content:center;">${waBadgeSvg}</div>
      </div>
    </div>
  `;
}

function renderCompactBiodataLines(cv: CvProfileData): string[] {
  if (!cv.showPhysicalSpecs) return [];
  const line1 = [cv.birthPlaceDate?.trim(), cv.religion?.trim()].filter(Boolean).join('  |  ');
  const tb = cv.heightCm?.trim() ? `${cv.heightCm.trim()} cm` : '';
  const bb = cv.weightKg?.trim() ? `${cv.weightKg.trim()} kg` : '';
  const line2 = [cv.maritalStatus?.trim() || cv.gender, tb, bb].filter(Boolean).join('  |  ');
  return [line1, line2].filter(Boolean);
}

function splitLanguageRow(raw: string): { lang: string; level: string } {
  const pipeIdx = raw.indexOf('|');
  if (pipeIdx !== -1) {
    return { lang: raw.slice(0, pipeIdx).trim(), level: raw.slice(pipeIdx + 1).trim() };
  }
  const parenMatch = raw.match(/^(.+?)\s*\((.+?)\)\s*$/);
  if (parenMatch) {
    return { lang: parenMatch[1].trim(), level: parenMatch[2].trim() };
  }
  return { lang: raw.trim(), level: 'Aktif' };
}

export function buildCvDocumentHtml(
  cv: CvProfileData,
  user: RegisteredUser | null,
  options?: { watermark?: boolean; waQrDataUrl?: string }
): string {
  const watermark = Boolean(options?.watermark);
  const waQrDataUrl = options?.waQrDataUrl;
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
  const validHobbies = (cv.hobbies ?? []).filter((h) => h.trim());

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
  if (cv.templateId === 'kreatif_minimal_pop') {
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

  // --------------------------------------------------------------------------
  // TEMPLATE 15 (REF 1): TOSKA PILAR & QR (TEAL BANNER + FRAMED PHOTO + LEFT PILLS)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_teal_pill') {
    const softTint = hexToRgba(accent, 0.085);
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
    background: ${softTint};
    font-size: 9.5pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .top-white-strip { height: 22px; background: #ffffff; width: 100%; }
  .banner {
    background: ${accent};
    color: #ffffff;
    padding: 18px 28px 18px 158px;
    min-height: 108px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    position: relative;
  }
  .photo-frame {
    position: absolute;
    left: 26px;
    top: -12px;
    width: 108px;
    height: 128px;
    border-radius: 8px;
    overflow: hidden;
    border: 4px solid #ffffff;
    background: #e2e8f0;
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 28pt;
    font-weight: 800;
    color: ${accent};
  }
  .photo-frame img { width: 100%; height: 100%; object-fit: cover; }
  .banner-name { font-size: 20pt; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; line-height: 1.12; }
  .banner-role { font-size: 11.2pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.9px; margin-top: 4px; opacity: 0.95; }
  .desc-band { padding: 18px 28px 14px; background: ${softTint}; }
  .line-heading { display: flex; align-items: center; gap: 12px; margin-bottom: 7px; }
  .line-heading span { font-size: 10.6pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; white-space: nowrap; }
  .line-heading .rule { flex: 1; height: 2px; background: ${accent}; }
  .body-split { display: grid; grid-template-columns: 282px 1fr; align-items: stretch; min-height: 825px; }
  .left-panel {
    background: #ffffff;
    border-top-right-radius: 30px;
    padding: 18px 20px 22px 0;
    display: flex;
    flex-direction: column;
    gap: 15px;
    box-shadow: 2px 0 12px rgba(15, 23, 42, 0.04);
  }
  .pill-head {
    display: inline-block;
    background: ${accent};
    color: #ffffff;
    font-size: 10pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    padding: 5px 24px 5px 28px;
    border-radius: 0 99px 99px 0;
    min-width: 175px;
    margin-bottom: 8px;
  }
  .left-list { padding-left: 28px; padding-right: 10px; }
  .contact-row { display: flex; align-items: flex-start; gap: 9px; margin-bottom: 7px; font-size: 8.8pt; color: #1e293b; word-break: break-word; }
  .c-ico { width: 20px; height: 20px; border-radius: 99px; background: ${accent}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; }
  .left-bullet { font-size: 8.9pt; color: #1e293b; margin-bottom: 4px; font-weight: 500; }
  .right-panel { padding: 14px 28px 24px 24px; display: flex; flex-direction: column; gap: 14px; }
  .r-item { margin-bottom: 8px; }
  .r-title { font-size: 9.8pt; font-weight: 800; color: #0f172a; }
  .r-sub { font-size: 9.2pt; font-weight: 700; color: #1e293b; margin-top: 1px; }
  .r-desc { font-size: 8.9pt; color: #334155; margin-top: 3px; text-align: justify; }
  .r-bullets { margin-top: 3px; padding-left: 15px; }
  .r-bullets li { font-size: 8.9pt; color: #334155; margin-bottom: 2px; }
  .sk-badge-box { border: 1.5px solid ${hexToRgba(accent, 0.35)}; background: #ffffff; border-radius: 10px; padding: 9px 11px; margin-top: auto; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 7.8pt; font-weight: 800; color: #0f172a; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.2pt; }
  .sk-badge-sub { font-size: 8.3pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: ${softTint}; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.1pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 8.8pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="top-white-strip"></div>
  <header class="banner">
    <div class="photo-frame">
      ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
    </div>
    <div style="flex:1;min-width:0;">
      <div class="banner-name">${escapeHtml(cv.fullName)}</div>
      <div class="banner-role">${escapeHtml(cv.targetPosition)}</div>
    </div>
    ${renderWaQrBox(cv, waQrDataUrl, '#ffffff', 72)}
  </header>

  ${cv.summary.trim() ? `
  <section class="desc-band">
    <div class="line-heading"><span>Deskripsi Diri</span><div class="rule"></div></div>
    <p style="font-size:9.3pt;color:#1e293b;text-align:justify;">${escapeHtml(cv.summary)}</p>
  </section>` : '<div style="height:10px;"></div>'}

  <div class="body-split">
    <aside class="left-panel">
      <div>
        <div class="pill-head">Kontak</div>
        <div class="left-list">
          ${cv.phone ? `<div class="contact-row"><span class="c-ico">${renderCvIcon('phone', '#ffffff', 11)}</span><span>${escapeHtml(cv.phone)}</span></div>` : ''}
          ${cv.email ? `<div class="contact-row"><span class="c-ico">${renderCvIcon('mail', '#ffffff', 11)}</span><span>${escapeHtml(cv.email)}</span></div>` : ''}
          ${cv.address ? `<div class="contact-row"><span class="c-ico">${renderCvIcon('pin', '#ffffff', 11)}</span><span>${escapeHtml(cv.address)}</span></div>` : ''}
          ${physicalLine ? `<div class="contact-row" style="font-size:8.2pt;color:#475569;margin-top:4px;">${physicalLine}</div>` : ''}
        </div>
      </div>

      ${validHard.length > 0 ? `
      <div>
        <div class="pill-head">Keahlian</div>
        <div class="left-list">
          ${validHard.map((s) => `<div class="left-bullet">${escapeHtml(s)}</div>`).join('')}
        </div>
      </div>` : ''}

      ${validSoft.length > 0 ? `
      <div>
        <div class="pill-head">Karakter Kerja</div>
        <div class="left-list">
          ${validSoft.map((s) => `<div class="left-bullet">${escapeHtml(s)}</div>`).join('')}
        </div>
      </div>` : ''}

      ${validLangs.length > 0 ? `
      <div>
        <div class="pill-head">Bahasa</div>
        <div class="left-list">
          ${validLangs.map((l) => `<div class="left-bullet">${escapeHtml(l)}</div>`).join('')}
        </div>
      </div>` : ''}

      ${validHobbies.length > 0 ? `
      <div>
        <div class="pill-head">Hobi</div>
        <div class="left-list">
          ${validHobbies.map((h) => `<div class="left-bullet">${escapeHtml(h)}</div>`).join('')}
        </div>
      </div>` : ''}
    </aside>

    <main class="right-panel">
      ${validExperiences.length > 0 ? `
      <section>
        <div class="line-heading"><span>Pengalaman</span><div class="rule"></div></div>
        ${validExperiences.map((exp) => `
          <div class="r-item">
            <div class="r-title">${escapeHtml(exp.period)}</div>
            <div class="r-sub">${escapeHtml(exp.company)} — ${escapeHtml(exp.role)}</div>
            ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="r-bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
          </div>
        `).join('')}
      </section>` : ''}

      ${validEducations.length > 0 ? `
      <section>
        <div class="line-heading"><span>Pendidikan</span><div class="rule"></div></div>
        ${validEducations.map((edu) => `
          <div class="r-item">
            <div class="r-title">${escapeHtml(edu.schoolName)} | ${escapeHtml(edu.graduationYear)}</div>
            <div class="r-sub">${escapeHtml(edu.major)}</div>
            ${edu.gpaOrRank ? `<div class="r-desc">${escapeHtml(edu.gpaOrRank)}</div>` : ''}
          </div>
        `).join('')}
      </section>` : ''}

      ${validCerts.length > 0 ? `
      <section>
        <div class="line-heading"><span>Sertifikasi & Prestasi</span><div class="rule"></div></div>
        ${validCerts.map((c) => `
          <div class="r-item">
            <div class="r-title">${escapeHtml(c.title)} (${escapeHtml(c.year)})</div>
            <div class="r-desc">${escapeHtml(c.issuer)}</div>
          </div>
        `).join('')}
      </section>` : ''}

      ${validOrgs.length > 0 ? `
      <section>
        <div class="line-heading"><span>Organisasi</span><div class="rule"></div></div>
        ${validOrgs.map((o) => `<div class="left-bullet" style="padding:0;">• ${escapeHtml(o)}</div>`).join('')}
      </section>` : ''}

      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 16 (REF 2): BIRU KURVA & TIMELINE (BLUE BORDER + NAVY SIDEBAR + SVG ARC)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_blue_curve') {
    const bioLines = renderCompactBiodataLines(cv);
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
    font-size: 9.4pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    border: 10px solid ${accent};
    position: relative;
  }
  .layout { display: grid; grid-template-columns: 274px 1fr; min-height: 1102px; }
  .sidebar { background: #0b2c3d; color: #ffffff; position: relative; padding-bottom: 22px; overflow: hidden; }
  .arc-top { position: relative; height: 224px; display: flex; align-items: center; justify-content: center; }
  .arc-svg { position: absolute; top: 0; left: 0; width: 274px; height: 224px; display: block; pointer-events: none; }
  .avatar-circle {
    position: relative;
    z-index: 2;
    width: 144px;
    height: 144px;
    border-radius: 999px;
    overflow: hidden;
    border: 5px solid #ffffff;
    background: #e2e8f0;
    box-shadow: 0 6px 18px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 34pt;
    font-weight: 800;
    color: #0b2c3d;
  }
  .avatar-circle img { width: 100%; height: 100%; object-fit: cover; }
  .sb-body { padding: 4px 20px 10px; display: flex; flex-direction: column; gap: 14px; }
  .sb-sec-head { display: flex; align-items: center; gap: 9px; margin-bottom: 8px; }
  .sb-ico { width: 22px; height: 22px; border-radius: 999px; background: ${accent}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .sb-sec-title { font-size: 10.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #ffffff; }
  .sb-rail { margin-left: 10px; padding-left: 16px; border-left: 1.5px solid rgba(255,255,255,0.28); display: flex; flex-direction: column; gap: 6px; }
  .sb-rail-row { position: relative; font-size: 8.6pt; color: #e2e8f0; word-break: break-word; }
  .sb-rail-dot { position: absolute; left: -21px; top: 4px; width: 9px; height: 9px; border-radius: 99px; background: ${accent}; border: 1.5px solid #0b2c3d; }
  .bio-pill-box { background: ${accent}; color: #ffffff; border-radius: 14px; padding: 10px 12px; text-align: center; font-size: 8.2pt; font-weight: 600; line-height: 1.5; }
  .lang-grid { padding-left: 12px; display: flex; flex-direction: column; gap: 4px; font-size: 8.8pt; color: #e2e8f0; }
  .lang-row { display: grid; grid-template-columns: 95px 14px 1fr; align-items: center; }
  .main { padding: 22px 26px; display: flex; flex-direction: column; gap: 14px; background: #ffffff; }
  .main-head { display: flex; justify-content: space-between; align-items: center; gap: 14px; border-bottom: 4px solid #0b2c3d; padding-bottom: 12px; }
  .main-name { font-size: 20pt; font-weight: 800; color: #0b2c3d; text-transform: uppercase; line-height: 1.1; }
  .main-role { font-size: 10.6pt; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px; margin-top: 3px; }
  .timeline-wrap { margin-left: 12px; border-left: 2px solid #0b2c3d; padding-left: 24px; display: flex; flex-direction: column; gap: 13px; }
  .tl-sec { position: relative; }
  .tl-sec-head { position: relative; display: flex; align-items: center; margin-bottom: 7px; }
  .tl-ico { position: absolute; left: -37px; top: -2px; width: 25px; height: 25px; border-radius: 999px; background: ${accent}; display: flex; align-items: center; justify-content: center; border: 2px solid #ffffff; }
  .tl-sec-title { font-size: 10.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; }
  .tl-item { position: relative; margin-bottom: 9px; }
  .tl-dot { position: absolute; left: -29.5px; top: 4px; width: 9px; height: 9px; border-radius: 999px; background: ${accent}; }
  .tl-item-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .tl-item-title { font-weight: 800; font-size: 9.6pt; text-transform: uppercase; color: #0f172a; }
  .tl-item-period { font-weight: 800; font-size: 8.8pt; color: #0f172a; white-space: nowrap; }
  .tl-item-sub { font-weight: 700; font-size: 9.1pt; color: #334155; }
  .tl-bullets { margin-top: 3px; padding-left: 14px; }
  .tl-bullets li { font-size: 8.8pt; color: #334155; margin-bottom: 1.5px; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 10px; padding: 9px 11px; margin-top: auto; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 7.8pt; font-weight: 800; color: #0b2c3d; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.2pt; }
  .sk-badge-sub { font-size: 8.3pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.1pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 8.8pt; color: #0b2c3d; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="layout">
    <aside class="sidebar">
      <div class="arc-top">
        <svg class="arc-svg" viewBox="0 0 274 224" preserveAspectRatio="none">
          <path d="M0,0 L125,0 C195,42 225,135 162,186 C112,226 35,208 0,148 Z" fill="${accent}" />
        </svg>
        <div class="avatar-circle">
          ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
        </div>
      </div>

      <div class="sb-body">
        <div>
          <div class="sb-sec-head"><span class="sb-ico">${renderCvIcon('user', '#ffffff', 12)}</span><span class="sb-sec-title">Kontak</span></div>
          <div class="sb-rail">
            ${cv.phone ? `<div class="sb-rail-row"><span class="sb-rail-dot"></span>${escapeHtml(cv.phone)}</div>` : ''}
            ${cv.email ? `<div class="sb-rail-row"><span class="sb-rail-dot"></span>${escapeHtml(cv.email)}</div>` : ''}
            ${cv.address ? `<div class="sb-rail-row"><span class="sb-rail-dot"></span>${escapeHtml(cv.address)}</div>` : ''}
          </div>
        </div>

        ${bioLines.length > 0 ? `
        <div class="bio-pill-box">
          ${bioLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}
        </div>` : ''}

        ${[...validHard, ...validSoft].length > 0 ? `
        <div>
          <div class="sb-sec-head"><span class="sb-ico">${renderCvIcon('wrench', '#ffffff', 12)}</span><span class="sb-sec-title">Keahlian</span></div>
          <div class="sb-rail">
            ${[...validHard, ...validSoft].slice(0, 7).map((s) => `<div class="sb-rail-row"><span class="sb-rail-dot"></span>${escapeHtml(s)}</div>`).join('')}
          </div>
        </div>` : ''}

        ${validLangs.length > 0 ? `
        <div>
          <div class="sb-sec-head"><span class="sb-ico">${renderCvIcon('globe', '#ffffff', 12)}</span><span class="sb-sec-title">Bahasa</span></div>
          <div class="lang-grid">
            ${validLangs.map((l) => {
              const p = splitLanguageRow(l);
              return `<div class="lang-row"><span>${escapeHtml(p.lang)}</span><span>|</span><span>${escapeHtml(p.level)}</span></div>`;
            }).join('')}
          </div>
        </div>` : ''}

        ${validHobbies.length > 0 ? `
        <div>
          <div class="sb-sec-head"><span class="sb-ico">${renderCvIcon('heart', '#ffffff', 12)}</span><span class="sb-sec-title">Hobi</span></div>
          <div class="sb-rail">
            ${validHobbies.map((h) => `<div class="sb-rail-row"><span class="sb-rail-dot"></span>${escapeHtml(h)}</div>`).join('')}
          </div>
        </div>` : ''}
      </div>
    </aside>

    <main class="main">
      <header class="main-head">
        <div style="flex:1;min-width:0;">
          <div class="main-name">${escapeHtml(cv.fullName)}</div>
          <div class="main-role">${escapeHtml(cv.targetPosition)}</div>
        </div>
        ${renderWaQrBox(cv, waQrDataUrl, accent, 68)}
      </header>

      <div class="timeline-wrap">
        ${cv.summary.trim() ? `
        <section class="tl-sec">
          <div class="tl-sec-head"><span class="tl-ico">${renderCvIcon('user', '#ffffff', 12)}</span><span class="tl-sec-title">Tentang Saya</span></div>
          <p style="font-size:9.1pt;color:#334155;text-align:justify;">${escapeHtml(cv.summary)}</p>
        </section>` : ''}

        ${validExperiences.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-sec-head"><span class="tl-ico">${renderCvIcon('briefcase', '#ffffff', 12)}</span><span class="tl-sec-title">Pengalaman</span></div>
          ${validExperiences.map((exp) => `
            <div class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-item-head">
                <span class="tl-item-title">${escapeHtml(exp.role)}</span>
                <span class="tl-item-period">${escapeHtml(exp.period)}</span>
              </div>
              <div class="tl-item-sub">${escapeHtml(exp.company)}</div>
              ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="tl-bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
            </div>
          `).join('')}
        </section>` : ''}

        ${validEducations.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-sec-head"><span class="tl-ico">${renderCvIcon('cap', '#ffffff', 12)}</span><span class="tl-sec-title">Pendidikan</span></div>
          ${validEducations.map((edu) => `
            <div class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-item-head">
                <span class="tl-item-title">${escapeHtml(edu.schoolName)}</span>
                <span class="tl-item-period">${escapeHtml(edu.graduationYear)}</span>
              </div>
              <div style="font-size:8.9pt;color:#334155;">${escapeHtml(edu.major)}${edu.gpaOrRank ? ` — ${escapeHtml(edu.gpaOrRank)}` : ''}</div>
            </div>
          `).join('')}
        </section>` : ''}

        ${validCerts.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-sec-head"><span class="tl-ico">${renderCvIcon('award', '#ffffff', 12)}</span><span class="tl-sec-title">Pelatihan & Sertifikasi</span></div>
          ${validCerts.map((c) => `
            <div class="tl-item" style="margin-bottom:4px;">
              <span class="tl-dot"></span>
              <div style="font-size:8.9pt;color:#1e293b;font-weight:600;">${escapeHtml(c.title)} (${escapeHtml(c.issuer)}, ${escapeHtml(c.year)})</div>
            </div>
          `).join('')}
        </section>` : ''}
      </div>

      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 17 (REF 3): PASTEL KARTU & PILL (SOFT CARD BACKDROP + PERIOD PILLS)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_pastel_card') {
    const bioLines = renderCompactBiodataLines(cv);
    const hobbyIcons: CvIconName[] = ['star', 'heart', 'camera', 'globe', 'award'];
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #334155;
    background: #ffffff;
    font-size: 9.3pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    position: relative;
  }
  .top-backdrop {
    background: linear-gradient(135deg, ${hexToRgba(accent, 0.28)} 0%, #dcd4f0 100%);
    padding: 20px 24px 16px;
    border-bottom: 1px solid ${hexToRgba(accent, 0.25)};
  }
  .hero-card {
    background: #ffffff;
    border-radius: 18px;
    padding: 18px 22px;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.08);
    display: flex;
    align-items: center;
    gap: 22px;
  }
  .hero-avatar {
    width: 136px;
    height: 136px;
    border-radius: 999px;
    background: ${accent};
    padding: 5px;
    flex-shrink: 0;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 32pt;
    font-weight: 800;
    color: #ffffff;
  }
  .hero-avatar img { width: 100%; height: 100%; object-fit: cover; border-radius: 999px; }
  .hero-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 8px; }
  .hero-name { font-size: 19pt; font-weight: 800; color: #334155; text-transform: uppercase; letter-spacing: 0.4px; line-height: 1.1; }
  .hero-role { font-size: 10.6pt; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px; margin-top: 3px; }
  .main-card {
    margin: 14px 24px 20px;
    background: #ffffff;
    border: 1.5px solid #e2e8f0;
    border-radius: 18px;
    padding: 20px 22px;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
  }
  .two-col { display: grid; grid-template-columns: 1.24fr 0.96fr; gap: 22px; }
  .col-left { padding-right: 18px; border-right: 1.5px solid #cbd5e1; display: flex; flex-direction: column; gap: 16px; }
  .col-right { display: flex; flex-direction: column; gap: 15px; }
  .sec-head { font-size: 10.4pt; font-weight: 800; color: #334155; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 10px; }
  .pill-row { display: grid; grid-template-columns: 96px 1fr; gap: 12px; margin-bottom: 11px; align-items: start; }
  .pill-col { display: flex; flex-direction: column; align-items: center; }
  .year-pill {
    background: ${accent};
    color: #ffffff;
    font-size: 8.2pt;
    font-weight: 800;
    padding: 5px 8px;
    border-radius: 999px;
    text-align: center;
    width: 96px;
  }
  .pill-line { width: 2px; min-height: 36px; background: ${accent}; margin: 4px 0 0; opacity: 0.65; }
  .item-role { font-weight: 800; font-size: 9.4pt; text-transform: uppercase; color: #1e293b; }
  .item-comp { font-size: 9pt; font-weight: 600; color: #475569; margin-bottom: 3px; }
  .bullets { padding-left: 15px; }
  .bullets li { font-size: 8.6pt; color: #475569; margin-bottom: 2px; }
  .bio-box { background: ${accent}; color: #ffffff; border-radius: 12px; padding: 10px 12px; text-align: center; font-size: 8.2pt; font-weight: 600; line-height: 1.48; }
  .c-row { display: flex; align-items: flex-start; gap: 9px; margin-bottom: 7px; font-size: 8.7pt; color: #334155; word-break: break-word; }
  .c-badge { width: 21px; height: 21px; border-radius: 999px; background: ${accent}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; }
  .lang-row { display: grid; grid-template-columns: 88px 14px 1fr; font-size: 8.8pt; color: #334155; margin-bottom: 3px; }
  .hobby-grid { display: flex; flex-wrap: wrap; gap: 14px; }
  .hobby-item { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 58px; }
  .hobby-ico { width: 32px; height: 32px; border-radius: 999px; background: ${accent}; display: flex; align-items: center; justify-content: center; }
  .hobby-lbl { font-size: 8pt; font-weight: 600; color: #475569; text-align: center; }
  .sk-badge-box { margin-top: 14px; border: 1.5px solid ${hexToRgba(accent, 0.35)}; background: #faf5ff; border-radius: 10px; padding: 9px 11px; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 7.8pt; font-weight: 800; color: #1e293b; margin-bottom: 6px; }
  .sk-pill { background: ${accent}; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.2pt; }
  .sk-badge-sub { font-size: 8.3pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.1pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 8.8pt; color: #0f172a; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="top-backdrop">
    <header class="hero-card">
      <div class="hero-avatar">
        ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
      </div>
      <div style="flex:1;min-width:0;">
        <div class="hero-top">
          <div>
            <div class="hero-name">${escapeHtml(cv.fullName)}</div>
            <div class="hero-role">${escapeHtml(cv.targetPosition)}</div>
          </div>
          ${renderWaQrBox(cv, waQrDataUrl, accent, 66)}
        </div>
        ${cv.summary.trim() ? `<p style="font-size:8.9pt;color:#475569;text-align:justify;">${escapeHtml(cv.summary)}</p>` : ''}
      </div>
    </header>
  </div>

  <div class="main-card">
    <div class="two-col">
      <div class="col-left">
        ${validExperiences.length > 0 ? `
        <section>
          <div class="sec-head">Pengalaman Kerja</div>
          ${validExperiences.map((exp, idx) => `
            <div class="pill-row">
              <div class="pill-col">
                <div class="year-pill">${escapeHtml(exp.period)}</div>
                ${idx < validExperiences.length - 1 ? '<div class="pill-line"></div>' : ''}
              </div>
              <div>
                <div class="item-role">${escapeHtml(exp.role)}</div>
                <div class="item-comp">${escapeHtml(exp.company)}</div>
                ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
              </div>
            </div>
          `).join('')}
        </section>` : ''}

        ${validEducations.length > 0 ? `
        <section>
          <div class="sec-head">Pendidikan</div>
          ${validEducations.map((edu) => `
            <div class="pill-row" style="margin-bottom:8px;">
              <div class="pill-col"><div class="year-pill">${escapeHtml(edu.graduationYear)}</div></div>
              <div>
                <div class="item-role">${escapeHtml(edu.schoolName)}</div>
                <div class="item-comp">${escapeHtml(edu.major)}${edu.gpaOrRank ? ` · ${escapeHtml(edu.gpaOrRank)}` : ''}</div>
              </div>
            </div>
          `).join('')}
        </section>` : ''}

        ${validCerts.length > 0 ? `
        <section>
          <div class="sec-head">Pelatihan</div>
          <ul class="bullets">
            ${validCerts.map((c) => `<li>${escapeHtml(c.title)} (${escapeHtml(c.issuer)}, ${escapeHtml(c.year)})</li>`).join('')}
          </ul>
        </section>` : ''}
      </div>

      <aside class="col-right">
        ${bioLines.length > 0 ? `
        <div class="bio-box">
          ${bioLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}
        </div>` : ''}

        <section>
          <div class="sec-head">Kontak</div>
          ${cv.phone ? `<div class="c-row"><span class="c-badge">${renderCvIcon('phone', '#ffffff', 11)}</span><span>${escapeHtml(cv.phone)}</span></div>` : ''}
          ${cv.email ? `<div class="c-row"><span class="c-badge">${renderCvIcon('mail', '#ffffff', 11)}</span><span>${escapeHtml(cv.email)}</span></div>` : ''}
          ${cv.address ? `<div class="c-row"><span class="c-badge">${renderCvIcon('pin', '#ffffff', 11)}</span><span>${escapeHtml(cv.address)}</span></div>` : ''}
        </section>

        ${[...validHard, ...validSoft].length > 0 ? `
        <section>
          <div class="sec-head">Keahlian</div>
          <ul class="bullets">
            ${[...validHard, ...validSoft].slice(0, 7).map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
          </ul>
        </section>` : ''}

        ${validLangs.length > 0 ? `
        <section>
          <div class="sec-head">Bahasa</div>
          ${validLangs.map((l) => {
            const p = splitLanguageRow(l);
            return `<div class="lang-row"><span>${escapeHtml(p.lang)}</span><span>|</span><span>${escapeHtml(p.level)}</span></div>`;
          }).join('')}
        </section>` : ''}

        ${validHobbies.length > 0 ? `
        <section>
          <div class="sec-head">Hobi</div>
          <div class="hobby-grid">
            ${validHobbies.slice(0, 4).map((h, i) => `
              <div class="hobby-item">
                <div class="hobby-ico">${renderCvIcon(hobbyIcons[i % hobbyIcons.length], '#ffffff', 15)}</div>
                <div class="hobby-lbl">${escapeHtml(h)}</div>
              </div>
            `).join('')}
          </div>
        </section>` : ''}
      </aside>
    </div>

    ${verificationHtml}
  </div>
</body>
</html>`;
  }

  // --------------------------------------------------------------------------
  // TEMPLATE 18 (REF 4): BINGKAI EMAS & PITA (AMBER BORDER + CHARCOAL SIDEBAR)
  // --------------------------------------------------------------------------
  if (cv.templateId === 'kreatif_amber_frame') {
    const bioLines = renderCompactBiodataLines(cv);
    return `<!doctype html>
<html lang="id">
<head>
${commonHead}
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
    color: #1f2937;
    background: #ffffff;
    font-size: 9.4pt;
    line-height: 1.44;
    width: 794px;
    min-height: 1122px;
    margin: 0 auto;
    border: 8px solid ${accent};
    position: relative;
  }
  .layout { display: grid; grid-template-columns: 248px 1fr; min-height: 1106px; }
  .sidebar { background: #3b3d40; color: #ffffff; padding-bottom: 22px; display: flex; flex-direction: column; gap: 14px; }
  .ribbon-top {
    width: 176px;
    margin: 0 auto 4px;
    background: ${accent};
    border-radius: 0 0 90px 90px;
    padding: 26px 14px 16px;
    display: flex;
    justify-content: center;
  }
  .avatar-circle {
    width: 144px;
    height: 144px;
    border-radius: 999px;
    overflow: hidden;
    border: 5px solid #ffffff;
    background: #e2e8f0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 34pt;
    font-weight: 800;
    color: #3b3d40;
  }
  .avatar-circle img { width: 100%; height: 100%; object-fit: cover; }
  .sb-contacts { padding: 0 18px; display: flex; flex-direction: column; gap: 7px; }
  .sb-c-row { display: flex; align-items: flex-start; gap: 9px; font-size: 8.5pt; color: #f1f5f9; word-break: break-word; }
  .sb-c-ico { width: 19px; height: 19px; border-radius: 99px; background: ${accent}; display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; }
  .sb-bio-hairline {
    margin: 2px 18px;
    border-top: 1px solid rgba(255,255,255,0.28);
    border-bottom: 1px solid rgba(255,255,255,0.28);
    padding: 8px 4px;
    text-align: center;
    font-size: 8.1pt;
    line-height: 1.5;
    color: #f8fafc;
  }
  .split-pill-head { display: flex; align-items: stretch; margin-bottom: 8px; }
  .split-white-tab { width: 22px; background: #ffffff; flex-shrink: 0; }
  .split-accent-pill {
    background: ${accent};
    color: #111827;
    font-size: 9.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    padding: 4px 20px 4px 12px;
    border-radius: 0 99px 99px 0;
    min-width: 118px;
  }
  .sb-vert-list { margin-left: 22px; padding-left: 11px; border-left: 1.5px solid rgba(255,255,255,0.5); display: flex; flex-direction: column; gap: 4px; font-size: 8.6pt; color: #f1f5f9; padding-right: 12px; }
  .lang-row { display: grid; grid-template-columns: 78px 12px 1fr; }
  .main { padding: 22px 26px; display: flex; flex-direction: column; gap: 14px; background: #ffffff; }
  .main-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; border-bottom: 1.5px solid #3b3d40; padding-bottom: 12px; }
  .main-name { font-size: 20pt; font-weight: 800; color: #1f2937; text-transform: uppercase; line-height: 1.1; }
  .main-role { font-size: 10.6pt; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.6px; margin-top: 3px; }
  .tl-wrap { margin-left: 13px; border-left: 2px solid ${accent}; padding-left: 24px; display: flex; flex-direction: column; gap: 13px; }
  .tl-sec { position: relative; }
  .tl-head { position: relative; display: flex; align-items: center; margin-bottom: 7px; }
  .tl-ico { position: absolute; left: -37.5px; top: -2px; width: 25px; height: 25px; border-radius: 999px; background: ${accent}; display: flex; align-items: center; justify-content: center; border: 2px solid #ffffff; }
  .tl-title { font-size: 10.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #111827; }
  .tl-item { position: relative; margin-bottom: 9px; }
  .tl-dot { position: absolute; left: -29.5px; top: 4px; width: 9px; height: 9px; border-radius: 99px; background: ${accent}; }
  .tl-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .tl-role { font-weight: 800; font-size: 9.6pt; text-transform: uppercase; color: #111827; }
  .tl-period { font-weight: 800; font-size: 8.8pt; color: #111827; white-space: nowrap; }
  .tl-sub { font-size: 9.1pt; font-weight: 600; color: #374151; }
  .tl-bullets { margin-top: 3px; padding-left: 14px; }
  .tl-bullets li { font-size: 8.8pt; color: #4b5563; margin-bottom: 1.5px; }
  .sk-badge-box { border: 1.5px solid #cbd5e1; background: #fffbeb; border-radius: 10px; padding: 9px 11px; margin-top: auto; }
  .sk-badge-head { display: flex; justify-content: space-between; align-items: center; font-size: 7.8pt; font-weight: 800; color: #1f2937; margin-bottom: 6px; }
  .sk-pill { background: #3b3d40; color: #fff; padding: 2px 7px; border-radius: 99px; font-size: 7.2pt; }
  .sk-badge-sub { font-size: 8.3pt; color: #334155; }
  .sk-metrics-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .sk-metric { background: #fff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 4px 7px; }
  .sk-m-label { font-size: 7.1pt; color: #64748b; font-weight: 600; }
  .sk-m-val { font-size: 8.8pt; color: #1f2937; font-weight: 800; }
  ${wm.css}
</style>
</head>
<body>
  ${wm.html}
  <div class="layout">
    <aside class="sidebar">
      <div class="ribbon-top">
        <div class="avatar-circle">
          ${cv.photoUrl ? `<img src="${escapeHtml(cv.photoUrl)}" alt="Foto" />` : escapeHtml((cv.fullName || 'K').charAt(0).toUpperCase())}
        </div>
      </div>

      <div class="sb-contacts">
        ${cv.phone ? `<div class="sb-c-row"><span class="sb-c-ico">${renderCvIcon('phone', '#111827', 10)}</span><span>${escapeHtml(cv.phone)}</span></div>` : ''}
        ${cv.email ? `<div class="sb-c-row"><span class="sb-c-ico">${renderCvIcon('mail', '#111827', 10)}</span><span>${escapeHtml(cv.email)}</span></div>` : ''}
        ${cv.address ? `<div class="sb-c-row"><span class="sb-c-ico">${renderCvIcon('pin', '#111827', 10)}</span><span>${escapeHtml(cv.address)}</span></div>` : ''}
      </div>

      ${bioLines.length > 0 ? `
      <div class="sb-bio-hairline">
        ${bioLines.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}
      </div>` : ''}

      ${[...validHard, ...validSoft].length > 0 ? `
      <div>
        <div class="split-pill-head"><div class="split-white-tab"></div><div class="split-accent-pill">Keahlian</div></div>
        <div class="sb-vert-list">
          ${[...validHard, ...validSoft].slice(0, 7).map((s) => `<div>${escapeHtml(s)}</div>`).join('')}
        </div>
      </div>` : ''}

      ${validLangs.length > 0 ? `
      <div>
        <div class="split-pill-head"><div class="split-white-tab"></div><div class="split-accent-pill">Bahasa</div></div>
        <div class="sb-vert-list">
          ${validLangs.map((l) => {
            const p = splitLanguageRow(l);
            return `<div class="lang-row"><span>${escapeHtml(p.lang)}</span><span>|</span><span>${escapeHtml(p.level)}</span></div>`;
          }).join('')}
        </div>
      </div>` : ''}

      ${validHobbies.length > 0 ? `
      <div>
        <div class="split-pill-head"><div class="split-white-tab"></div><div class="split-accent-pill">Hobi</div></div>
        <div class="sb-vert-list">
          ${validHobbies.map((h) => `<div>${escapeHtml(h)}</div>`).join('')}
        </div>
      </div>` : ''}
    </aside>

    <main class="main">
      <header class="main-head">
        <div style="flex:1;min-width:0;">
          <div class="main-name">${escapeHtml(cv.fullName)}</div>
          <div class="main-role">${escapeHtml(cv.targetPosition)}</div>
        </div>
        ${renderWaQrBox(cv, waQrDataUrl, accent, 68)}
      </header>

      <div class="tl-wrap">
        ${cv.summary.trim() ? `
        <section class="tl-sec">
          <div class="tl-head"><span class="tl-ico">${renderCvIcon('user', '#111827', 12)}</span><span class="tl-title">Tentang Saya</span></div>
          <p style="font-size:9pt;color:#374151;text-align:justify;">${escapeHtml(cv.summary)}</p>
        </section>` : ''}

        ${validExperiences.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-head"><span class="tl-ico">${renderCvIcon('briefcase', '#111827', 12)}</span><span class="tl-title">Pengalaman Kerja</span></div>
          ${validExperiences.map((exp) => `
            <div class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-row">
                <span class="tl-role">${escapeHtml(exp.role)}</span>
                <span class="tl-period">${escapeHtml(exp.period)}</span>
              </div>
              <div class="tl-sub">${escapeHtml(exp.company)}</div>
              ${exp.bullets.filter((b) => b.trim()).length > 0 ? `<ul class="tl-bullets">${exp.bullets.filter((b) => b.trim()).map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
            </div>
          `).join('')}
        </section>` : ''}

        ${validEducations.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-head"><span class="tl-ico">${renderCvIcon('cap', '#111827', 12)}</span><span class="tl-title">Pendidikan</span></div>
          ${validEducations.map((edu) => `
            <div class="tl-item">
              <span class="tl-dot"></span>
              <div class="tl-row">
                <span class="tl-role">${escapeHtml(edu.schoolName)}</span>
                <span class="tl-period">${escapeHtml(edu.graduationYear)}</span>
              </div>
              <div style="font-size:8.9pt;color:#4b5563;">${escapeHtml(edu.major)}${edu.gpaOrRank ? ` — ${escapeHtml(edu.gpaOrRank)}` : ''}</div>
            </div>
          `).join('')}
        </section>` : ''}

        ${validCerts.length > 0 ? `
        <section class="tl-sec">
          <div class="tl-head"><span class="tl-ico">${renderCvIcon('award', '#111827', 12)}</span><span class="tl-title">Pelatihan & Sertifikasi</span></div>
          ${validCerts.map((c) => `
            <div class="tl-item" style="margin-bottom:4px;">
              <span class="tl-dot"></span>
              <div style="font-size:8.9pt;color:#1f2937;font-weight:600;">${escapeHtml(c.title)} (${escapeHtml(c.issuer)}, ${escapeHtml(c.year)})</div>
            </div>
          `).join('')}
        </section>` : ''}
      </div>

      ${verificationHtml}
    </main>
  </div>
</body>
</html>`;
  }

  return '';
}

/**
 * Direct client-side PDF download via html2pdf.js (offscreen isolated light container)
 */
export async function downloadCvPdfDirect(cv: CvProfileData, user: RegisteredUser | null): Promise<void> {
  const waQrDataUrl = cv.showWaQrCode !== false ? await generateWhatsAppQrDataUrl(cv.phone) : '';
  const html = buildCvDocumentHtml(cv, user, { watermark: false, waQrDataUrl });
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
export async function printCvVectorPdf(cv: CvProfileData, user: RegisteredUser | null): Promise<void> {
  const waQrDataUrl = cv.showWaQrCode !== false ? await generateWhatsAppQrDataUrl(cv.phone) : '';
  const html = buildCvDocumentHtml(cv, user, { watermark: false, waQrDataUrl });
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
