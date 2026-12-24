import { RegisteredUser } from './auth-storage';
import { TargetRole } from '../types';
import { exportIsolatedHtmlToPdf } from './pdf-export-helper';
import html2pdf from 'html2pdf.js';

export type CoreDimensionKey =
  | 'kraepelin'
  | 'qc'
  | 'math'
  | 'multiplication'
  | 'psychotest'
  | 'mechanical';

export const ROLE_DIMENSION_WEIGHTS: Record<TargetRole, Record<CoreDimensionKey, number>> = {
  operator: { kraepelin: 0.26, qc: 0.22, multiplication: 0.16, math: 0.14, psychotest: 0.12, mechanical: 0.10 },
  qc: { qc: 0.30, kraepelin: 0.24, psychotest: 0.16, math: 0.12, multiplication: 0.10, mechanical: 0.08 },
  maintenance: { mechanical: 0.30, math: 0.20, kraepelin: 0.16, psychotest: 0.14, qc: 0.10, multiplication: 0.10 },
  logistics: { qc: 0.24, math: 0.22, multiplication: 0.18, kraepelin: 0.16, psychotest: 0.12, mechanical: 0.08 },
};

export const ROLE_PLACEMENT_LABELS: Record<TargetRole, string> = {
  operator: 'Operator Line Assembly & Stamping Presisi',
  qc: 'Quality Control & Final Inspector',
  maintenance: 'Preventive Maintenance & Utility Line',
  logistics: 'Staff Logistik, Gudang & Manajemen Stok FIFO/FEFO',
};

export interface DimensionEval {
  tested: boolean;
  normalizedScore: number | null;
  statusLabel: string;
  tier: 'pass_high' | 'pass' | 'fail' | 'untested';
}

export interface CandidateReportEvaluation {
  compositeScore: number;
  overallStatus: 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan';
  displayStatus: string;
  coreCompletedCount: number;
  hasInterview: boolean;
  isCompleteEnough: boolean;
  failedCoreModules: { key: CoreDimensionKey; label: string; score: number }[];
  knockOutNote: string | null;
  totalAttempts: number;
  roleWeights: Record<CoreDimensionKey, number>;
  dimensions: {
    kraepelin: DimensionEval & { speedNorm: number | null; pankerLabel: string; jankerLabel: string };
    qc: DimensionEval;
    math: DimensionEval;
    multiplication: DimensionEval & { speedNorm: number | null; completedCount: number; correctCount: number };
    psychotest: DimensionEval;
    mechanical: DimensionEval;
    interview: DimensionEval;
  };
}

function classifyTier(score: number | null, passMin: number, highMin: number): 'pass_high' | 'pass' | 'fail' | 'untested' {
  if (score === null || Number.isNaN(score)) return 'untested';
  if (score >= highMin) return 'pass_high';
  if (score >= passMin) return 'pass';
  return 'fail';
}

/**
 * Normalize Kraepelin (50% speed Panker vs target 18 angk/mnt + 50% accuracy Janker)
 */
export function normalizeKraepelinScore(k?: { panker?: number; janker?: number } | null): {
  score: number | null;
  speedNorm: number | null;
} {
  if (!k || (k.janker === undefined || k.janker === null)) {
    return { score: null, speedNorm: null };
  }
  const janker = Math.max(0, Math.min(100, Number(k.janker)));
  const pankerRaw = k.panker !== undefined && k.panker !== null ? Number(k.panker) : null;
  if (pankerRaw !== null && pankerRaw > 0) {
    const speedNorm = Math.round(Math.min(100, (pankerRaw / 18) * 100) * 10) / 10;
    const score = Math.round((speedNorm * 0.5 + janker * 0.5) * 10) / 10;
    return { score, speedNorm };
  }
  return { score: Math.round(janker * 10) / 10, speedNorm: null };
}

/**
 * Normalize Multiplication Blitz (50% speed vs target 35 soal/120s + 50% accuracy)
 */
export function normalizeMultiplicationScore(m?: { completed?: number; correct?: number; accuracy?: number } | null): {
  score: number | null;
  speedNorm: number | null;
} {
  if (!m || (m.accuracy === undefined || m.accuracy === null)) {
    return { score: null, speedNorm: null };
  }
  const acc = Math.max(0, Math.min(100, Number(m.accuracy)));
  const completed = m.completed !== undefined && m.completed !== null ? Number(m.completed) : null;
  if (completed !== null && completed >= 0) {
    const speedNorm = Math.round(Math.min(100, (completed / 35) * 100) * 10) / 10;
    const score = Math.round((speedNorm * 0.5 + acc * 0.5) * 10) / 10;
    return { score, speedNorm };
  }
  return { score: Math.round(acc * 10) / 10, speedNorm: null };
}

/**
 * Full fair, role-weighted, anti-cherry-picking industrial assessment evaluator
 */
export function evaluateCandidateReport(user: RegisteredUser): CandidateReportEvaluation {
  const role: TargetRole = (user.targetRole && ROLE_DIMENSION_WEIGHTS[user.targetRole]) ? user.targetRole : 'operator';
  const roleWeights = ROLE_DIMENSION_WEIGHTS[role];

  const kNorm = normalizeKraepelinScore(user.kraepelinScore);
  const qcVal = user.qcAccuracy !== undefined && user.qcAccuracy !== null ? Math.max(0, Math.min(100, Number(user.qcAccuracy))) : null;
  const mathVal = user.mathScore !== undefined && user.mathScore !== null ? Math.max(0, Math.min(100, Number(user.mathScore))) : null;
  const mNorm = normalizeMultiplicationScore(user.multiplicationScore);
  const psyVal = user.psychotestScore !== undefined && user.psychotestScore !== null ? Math.max(0, Math.min(100, Number(user.psychotestScore))) : null;
  const mechVal = user.mechanicalScore !== undefined && user.mechanicalScore !== null ? Math.max(0, Math.min(100, Number(user.mechanicalScore))) : null;
  const intVal = user.interviewScore !== undefined && user.interviewScore !== null ? Math.max(0, Math.min(100, Number(user.interviewScore))) : null;

  const coreChecks: { key: CoreDimensionKey; label: string; score: number | null }[] = [
    { key: 'kraepelin', label: 'Kraepelin & Pauli', score: kNorm.score },
    { key: 'qc', label: 'Ketelitian QC', score: qcVal },
    { key: 'math', label: 'Matematika Dasar', score: mathVal },
    { key: 'multiplication', label: 'Perkalian Kilat', score: mNorm.score },
    { key: 'psychotest', label: 'Psikotes Logika', score: psyVal },
    { key: 'mechanical', label: 'Mekanika Bennett', score: mechVal },
  ];

  const parts: { score: number; weight: number }[] = [];
  const failedCoreModules: { key: CoreDimensionKey; label: string; score: number }[] = [];
  let coreCompletedCount = 0;

  for (const item of coreChecks) {
    if (item.score !== null && !Number.isNaN(item.score)) {
      coreCompletedCount++;
      parts.push({ score: item.score, weight: roleWeights[item.key] });
      if (item.score < 55) {
        failedCoreModules.push({ key: item.key, label: item.label, score: Math.round(item.score * 10) / 10 });
      }
    }
  }

  const hasInterview = intVal !== null && !Number.isNaN(intVal);
  if (hasInterview && intVal !== null) {
    parts.push({ score: intVal, weight: 0.15 });
  }

  const totalWeight = parts.reduce((acc, p) => acc + p.weight, 0);
  const compositeScore =
    totalWeight > 0
      ? Math.round((parts.reduce((acc, p) => acc + p.score * p.weight, 0) / totalWeight) * 10) / 10
      : 0;

  const isCompleteEnough = coreCompletedCount >= 4;
  let overallStatus: 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan' = 'Perlu Latihan';
  let displayStatus = 'Belum Ada Data Tes';
  let knockOutNote: string | null = null;

  if (coreCompletedCount === 0 && !hasInterview) {
    overallStatus = 'Perlu Latihan';
    displayStatus = 'Belum Ada Data Tes';
  } else if (!isCompleteEnough) {
    overallStatus = 'Perlu Latihan';
    displayStatus = `Asesmen Belum Lengkap (${coreCompletedCount}/6 Dimensi)`;
  } else if (compositeScore <= 0) {
    overallStatus = 'Perlu Latihan';
    displayStatus = 'Perlu Latihan';
  } else {
    if (compositeScore >= 80) {
      overallStatus = 'Lolos Unggul';
    } else if (compositeScore >= 65) {
      overallStatus = 'Lolos Standar';
    } else {
      overallStatus = 'Perlu Latihan';
    }

    if (failedCoreModules.length >= 2) {
      overallStatus = 'Perlu Latihan';
      knockOutNote = `Status diturunkan ke Perlu Latihan karena ${failedCoreModules.length} dimensi inti di bawah batas minimum 55 (${failedCoreModules.map((m) => `${m.label}: ${m.score}`).join(', ')}).`;
    } else if (failedCoreModules.length === 1 && overallStatus === 'Lolos Unggul') {
      overallStatus = 'Lolos Standar';
      knockOutNote = `Status dibatasi Lolos Standar karena ${failedCoreModules[0].label} di bawah batas minimum 55 (${failedCoreModules[0].score}).`;
    }
    displayStatus = overallStatus;
  }

  const kTier = classifyTier(kNorm.score, 65, 80);
  const qcTier = classifyTier(qcVal, 70, 85);
  const mathTier = classifyTier(mathVal, 65, 80);
  const mTier = classifyTier(mNorm.score, 65, 80);
  const psyTier = classifyTier(psyVal, 65, 80);
  const mechTier = classifyTier(mechVal, 65, 80);
  const intTier = classifyTier(intVal, 65, 75);

  const labelByTier = (tier: DimensionEval['tier'], high: string, pass: string, fail: string) =>
    tier === 'untested' ? 'Belum Diuji' : tier === 'pass_high' ? high : tier === 'pass' ? pass : fail;

  return {
    compositeScore,
    overallStatus,
    displayStatus,
    coreCompletedCount,
    hasInterview,
    isCompleteEnough,
    failedCoreModules,
    knockOutNote,
    totalAttempts: Array.isArray(user.testHistory) ? user.testHistory.length : coreCompletedCount + (hasInterview ? 1 : 0),
    roleWeights,
    dimensions: {
      kraepelin: {
        tested: kNorm.score !== null,
        normalizedScore: kNorm.score,
        speedNorm: kNorm.speedNorm,
        pankerLabel: user.kraepelinScore?.panker ? `${user.kraepelinScore.panker} angk/mnt` : '-',
        jankerLabel: user.kraepelinScore?.janker !== undefined && user.kraepelinScore?.janker !== null ? `${user.kraepelinScore.janker}%` : '-',
        tier: kTier,
        statusLabel: labelByTier(kTier, 'Sangat Baik', 'Memenuhi Standar', 'Di Bawah Standar'),
      },
      qc: {
        tested: qcVal !== null,
        normalizedScore: qcVal,
        tier: qcTier,
        statusLabel: labelByTier(qcTier, 'Presisi Tinggi (Lolos QC)', 'Memenuhi Standar', 'Perlu Tingkatkan Akurasi'),
      },
      math: {
        tested: mathVal !== null,
        normalizedScore: mathVal,
        tier: mathTier,
        statusLabel: labelByTier(mathTier, 'Sangat Baik', 'Lolos Standar', 'Di Bawah Standar'),
      },
      multiplication: {
        tested: mNorm.score !== null,
        normalizedScore: mNorm.score,
        speedNorm: mNorm.speedNorm,
        completedCount: Number(user.multiplicationScore?.completed || 0),
        correctCount: Number(user.multiplicationScore?.correct || 0),
        tier: mTier,
        statusLabel: labelByTier(mTier, 'Cepat & Akurat', 'Memenuhi Standar', 'Perlu Latihan Kecepatan'),
      },
      psychotest: {
        tested: psyVal !== null,
        normalizedScore: psyVal,
        tier: psyTier,
        statusLabel: labelByTier(psyTier, 'Kepatuhan SOP Tinggi', 'Sesuai Standar', 'Perlu Pembinaan SOP'),
      },
      mechanical: {
        tested: mechVal !== null,
        normalizedScore: mechVal,
        tier: mechTier,
        statusLabel: labelByTier(mechTier, 'Sangat Siap Teknik', 'Siap Operasi', 'Perlu Latihan Mekanik'),
      },
      interview: {
        tested: intVal !== null,
        normalizedScore: intVal,
        tier: intTier,
        statusLabel: labelByTier(intTier, 'Sangat Siap HRD', 'Siap Interview', 'Perlu Latihan Wawancara'),
      },
    },
  };
}

/**
 * Format date to Indonesian formal standard (e.g., 11 September 2026)
 */
function formatIndonesianDate(dateStr?: string | Date): string {
  const d = dateStr ? new Date(dateStr) : new Date();
  if (isNaN(d.getTime())) return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Calculate composite weighted score for candidate (role-weighted, speed+accuracy, anti-cherry-picking)
 */
export function calculateCompositeScore(user: RegisteredUser): number {
  return evaluateCandidateReport(user).compositeScore;
}

/**
 * Industrial benchmark qualification status derived strictly from completeness, role-weighted score & knock-out rules
 */
export function calculateOverallStatus(user: RegisteredUser): 'Lolos Unggul' | 'Lolos Standar' | 'Perlu Latihan' {
  return evaluateCandidateReport(user).overallStatus;
}

export interface SchoolSignerInfo {
  name?: string;
  title?: string;
  nip?: string;
}

/**
 * High-fidelity native vector print & Save-as-PDF runner
 */
function triggerPrint(htmlContent: string, title: string): void {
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
    // Fallback: Open in dedicated window
    const printWin = window.open('', '_blank');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(htmlContent);
      printWin.document.close();
      printWin.document.title = title;
      printWin.focus();
      setTimeout(() => {
        printWin.print();
      }, 500);
    }
    return;
  }

  doc.open();
  doc.write(htmlContent);
  doc.close();
  doc.title = title;

  iframe.contentWindow?.focus();
  setTimeout(() => {
    try {
      iframe.contentWindow?.print();
    } catch (e) {
      console.warn('Iframe print error, falling back to popup window', e);
      const printWin = window.open('', '_blank');
      if (printWin) {
        printWin.document.open();
        printWin.document.write(htmlContent);
        printWin.document.close();
        printWin.document.title = title;
        printWin.focus();
        setTimeout(() => {
          printWin.print();
        }, 500);
      }
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 3000);
    }
  }, 400);
}


/**
 * GENERATE OFFICIAL INDIVIDUAL STUDENT REPORT HTML CONTENT (STRICTLY SINGLE-PAGE A4)
 */
export function generateIndividualStudentReportHtml(student: RegisteredUser, signer?: SchoolSignerInfo): string {
  const evalReport = evaluateCandidateReport(student);
  const hasAnyTest = evalReport.coreCompletedCount > 0 || evalReport.hasInterview;
  const hasCompletedTests = evalReport.isCompleteEnough;
  const compositeScore = evalReport.compositeScore;
  const printDate = formatIndonesianDate();
  const shortTimestamp = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const documentId = `RAPOR-BKK/${student.id}/${new Date().getFullYear()}`;
  const logoUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/logo.png`
      : '/logo.png';

  const tierColor = (tier: DimensionEval['tier']) =>
    tier === 'pass_high' ? '#047857' : tier === 'pass' ? '#0369a1' : tier === 'fail' ? '#b45309' : '#64748b';
  const tierBg = (tier: DimensionEval['tier']) =>
    tier === 'pass_high' ? '#ecfdf5' : tier === 'pass' ? '#f0f9ff' : tier === 'fail' ? '#fffbeb' : '#f1f5f9';
  const tierBorder = (tier: DimensionEval['tier']) =>
    tier === 'pass_high' ? '#a7f3d0' : tier === 'pass' ? '#bae6fd' : tier === 'fail' ? '#fde68a' : '#e2e8f0';
  const barFillColor = (tier: DimensionEval['tier']) =>
    tier === 'pass_high' ? '#059669' : tier === 'pass' ? '#0284c7' : tier === 'fail' ? '#d97706' : '#cbd5e1';

  const kraepelinPanker = evalReport.dimensions.kraepelin.pankerLabel;
  const kraepelinJanker = evalReport.dimensions.kraepelin.jankerLabel;
  const kraepelinGrade = evalReport.dimensions.kraepelin.statusLabel;

  const qcAccuracy = evalReport.dimensions.qc.tested ? `${student.qcAccuracy}%` : '-';
  const qcStatus = evalReport.dimensions.qc.statusLabel;

  const mathScore = evalReport.dimensions.math.tested ? `${student.mathScore} / 100` : '-';
  const mathStatus = evalReport.dimensions.math.statusLabel;

  const multAcc = evalReport.dimensions.multiplication.tested ? `${student.multiplicationScore?.accuracy}%` : '-';
  const multDetail = evalReport.dimensions.multiplication.tested
    ? `${evalReport.dimensions.multiplication.correctCount}/${evalReport.dimensions.multiplication.completedCount} soal · Indeks ${evalReport.dimensions.multiplication.normalizedScore}`
    : '';
  const multStatus = evalReport.dimensions.multiplication.statusLabel;

  const psychotestScore = evalReport.dimensions.psychotest.tested ? `${student.psychotestScore} / 100` : '-';
  const psychotestStatus = evalReport.dimensions.psychotest.statusLabel;

  const mechanicalScore = evalReport.dimensions.mechanical.tested ? `${student.mechanicalScore} / 100` : '-';
  const mechanicalStatus = evalReport.dimensions.mechanical.statusLabel;

  const interviewScore = evalReport.dimensions.interview.tested ? `${student.interviewScore}%` : '-';
  const interviewStatus = evalReport.dimensions.interview.statusLabel;

  const displayStatus = evalReport.displayStatus;
  const isLolosUnggul = evalReport.isCompleteEnough && evalReport.overallStatus === 'Lolos Unggul';
  const isLolosStandar = evalReport.isCompleteEnough && evalReport.overallStatus === 'Lolos Standar';
  const statusColor = !hasAnyTest ? '#475569' : !evalReport.isCompleteEnough ? '#b45309' : isLolosUnggul ? '#047857' : isLolosStandar ? '#0369a1' : '#b91c1c';
  const statusBg = !hasAnyTest ? '#f8fafc' : !evalReport.isCompleteEnough ? '#fffbeb' : isLolosUnggul ? '#ecfdf5' : isLolosStandar ? '#f0f9ff' : '#fef2f2';
  const statusBorder = !hasAnyTest ? '#cbd5e1' : !evalReport.isCompleteEnough ? '#f59e0b' : isLolosUnggul ? '#10b981' : isLolosStandar ? '#0284c7' : '#ef4444';
  const placementLabel = ROLE_PLACEMENT_LABELS[(student.targetRole && ROLE_PLACEMENT_LABELS[student.targetRole]) ? student.targetRole : 'operator'];
  const rolePretty =
    student.targetRole === 'qc'
      ? 'Quality Control (QC)'
      : student.targetRole === 'maintenance'
      ? 'Maintenance / Teknisi'
      : student.targetRole === 'logistics'
      ? 'Logistik & Gudang'
      : 'Operator Produksi';

  const statusPillHtml = (label: string, tier: DimensionEval['tier']) =>
    `<span style="display:inline-block;padding:3.5px 9px;border-radius:999px;font-size:6.7pt;font-weight:700;line-height:1.25;vertical-align:middle;color:${tierColor(tier)};background:${tierBg(tier)};border:1px solid ${tierBorder(tier)};white-space:nowrap;">${label}</span>`;

  const barItems: { title: string; weightPct: number; score: number | null; tier: DimensionEval['tier'] }[] = [
    { title: '1. Kraepelin & Pauli', weightPct: Math.round(evalReport.roleWeights.kraepelin * 100), score: evalReport.dimensions.kraepelin.normalizedScore, tier: evalReport.dimensions.kraepelin.tier },
    { title: '2. Ketelitian Kode QC', weightPct: Math.round(evalReport.roleWeights.qc * 100), score: evalReport.dimensions.qc.normalizedScore, tier: evalReport.dimensions.qc.tier },
    { title: '3. Matematika Dasar', weightPct: Math.round(evalReport.roleWeights.math * 100), score: evalReport.dimensions.math.normalizedScore, tier: evalReport.dimensions.math.tier },
    { title: '4. Perkalian Kilat', weightPct: Math.round(evalReport.roleWeights.multiplication * 100), score: evalReport.dimensions.multiplication.normalizedScore, tier: evalReport.dimensions.multiplication.tier },
    { title: '5. Psikotes & SOP', weightPct: Math.round(evalReport.roleWeights.psychotest * 100), score: evalReport.dimensions.psychotest.normalizedScore, tier: evalReport.dimensions.psychotest.tier },
    { title: '6. Mekanika Bennett', weightPct: Math.round(evalReport.roleWeights.mechanical * 100), score: evalReport.dimensions.mechanical.normalizedScore, tier: evalReport.dimensions.mechanical.tier },
  ];

  return `
    <div style="font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, Helvetica, sans-serif; color: #0f172a; font-size: 8pt; width: 794px; min-height: 1122px; box-sizing: border-box; background: #ffffff; display: flex; flex-direction: column; justify-content: space-between; position: relative;">
      <!-- TOP INSTITUTIONAL ACCENT BAR -->
      <div style="height: 6px; width: 100%; background: linear-gradient(90deg, #0f172a 0%, #0270c7 62%, #d97706 100%);"></div>

      <!-- MAIN BODY -->
      <div style="flex: 1; padding: 20px 30px 14px; display: flex; flex-direction: column; gap: 14px;">

        <!-- KOP SURAT RESMI -->
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 14px; padding-bottom: 12px; border-bottom: 3px double #0f172a;">
          <div style="width: 54px; height: 54px; border-radius: 10px; border: 1px solid #e2e8f0; padding: 4px; background: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
            <img src="${logoUrl}" alt="Logo" crossorigin="anonymous" style="width: 100%; height: 100%; object-fit: contain; display: block;" />
          </div>
          <div style="flex: 1; text-align: center; padding: 0 6px;">
            <div style="font-size: 6.8pt; font-weight: 800; letter-spacing: 1.4px; color: #0270c7; text-transform: uppercase; line-height: 1.3;">
              Platform Asesmen Kesiapan Kerja &amp; Seleksi Industri
            </div>
            <div style="font-size: 13.5pt; font-weight: 800; color: #0f172a; letter-spacing: 0.4px; line-height: 1.25; margin: 2px 0;">
              SMK &ndash; SIAP MASUK KERJA
            </div>
            <div style="font-size: 6.7pt; color: #475569; line-height: 1.38;">
              Pusat Uji Kompetensi Psikometrik &amp; Wawancara Standar Toyota, Astra, Epson &amp; Yamaha<br/>
              siapkerja.buatdigital.id &bull; www.buatdigital.id &bull; info@buatdigital.id
            </div>
          </div>
          <div style="text-align: right; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 10px; line-height: 1.35; flex-shrink: 0; min-width: 146px;">
            <div style="font-size: 6pt; font-weight: 800; letter-spacing: 0.8px; color: #64748b; text-transform: uppercase;">Kode Dokumen</div>
            <div style="font-size: 7pt; font-weight: 800; color: #0f172a; font-family: monospace; margin-top: 2px;">${documentId}</div>
          </div>
        </div>

        <!-- JUDUL DOKUMEN -->
        <div style="text-align: center;">
          <div style="font-size: 11.2pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #0f172a; line-height: 1.25;">
            ${evalReport.isCompleteEnough ? 'Rapor Hasil Seleksi Psikometrik &amp; Kesiapan Kerja' : 'Rapor Sementara &middot; Progres Asesmen Kesiapan Kerja'}
          </div>
          <div style="font-size: 7.2pt; color: #64748b; margin-top: 3px; font-weight: 600;">
            ID Peserta: <strong style="color:#0f172a;">${student.id}</strong> &nbsp;&bull;&nbsp;
            Dimensi Utama: <strong style="color:#0f172a;">${evalReport.coreCompletedCount}/6</strong> &nbsp;&bull;&nbsp;
            Percobaan: <strong style="color:#0f172a;">${evalReport.totalAttempts}x</strong> &nbsp;&bull;&nbsp;
            Terbit: ${printDate}
          </div>
        </div>

        <!-- EXECUTIVE 2-COLUMN PROFILE & VERDICT -->
        <div style="display: grid; grid-template-columns: 1.72fr 1fr; gap: 12px; align-items: stretch;">
          <!-- Left: Biodata Card -->
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px;">
            <div style="font-size: 6.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.8px; color: #475569; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #e2e8f0;">
              Identitas Peserta
            </div>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 2.5px 0; font-size: 7.2pt; color: #64748b; font-weight: 600; width: 32%; line-height: 1.4; vertical-align: top;">Nama Lengkap</td>
                <td style="padding: 2.5px 5px; font-size: 7.2pt; color: #64748b; width: 3%; line-height: 1.4; vertical-align: top;">:</td>
                <td style="padding: 2.5px 0; font-size: 7.6pt; color: #0f172a; font-weight: 800; line-height: 1.4; vertical-align: top;">${student.name}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 0; font-size: 7.2pt; color: #64748b; font-weight: 600; line-height: 1.4; vertical-align: top;">Asal Sekolah / Jurusan</td>
                <td style="padding: 2.5px 5px; font-size: 7.2pt; color: #64748b; line-height: 1.4; vertical-align: top;">:</td>
                <td style="padding: 2.5px 0; font-size: 7.3pt; color: #0f172a; font-weight: 700; line-height: 1.4; vertical-align: top;">${student.school} &bull; ${student.major}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 0; font-size: 7.2pt; color: #64748b; font-weight: 600; line-height: 1.4; vertical-align: top;">Target Posisi &amp; Fisik</td>
                <td style="padding: 2.5px 5px; font-size: 7.2pt; color: #64748b; line-height: 1.4; vertical-align: top;">:</td>
                <td style="padding: 2.5px 0; font-size: 7.3pt; color: #0f172a; font-weight: 700; line-height: 1.4; vertical-align: top;">${rolePretty} &nbsp;&bull;&nbsp; TB/BB: ${student.height ? `${student.height} cm` : '-'} / ${student.weight ? `${student.weight} kg` : '-'}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 0; font-size: 7.2pt; color: #64748b; font-weight: 600; line-height: 1.4; vertical-align: top;">Perusahaan Sasaran</td>
                <td style="padding: 2.5px 5px; font-size: 7.2pt; color: #64748b; line-height: 1.4; vertical-align: top;">:</td>
                <td style="padding: 2.5px 0; font-size: 7.3pt; color: #0f172a; font-weight: 700; line-height: 1.4; vertical-align: top;">${student.targetCompany || 'Industri Manufaktur Otomotif / Elektronika'}</td>
              </tr>
              <tr>
                <td style="padding: 2.5px 0; font-size: 7.2pt; color: #64748b; font-weight: 600; line-height: 1.4; vertical-align: top;">Kontak WhatsApp</td>
                <td style="padding: 2.5px 5px; font-size: 7.2pt; color: #64748b; line-height: 1.4; vertical-align: top;">:</td>
                <td style="padding: 2.5px 0; font-size: 7.3pt; color: #0f172a; font-weight: 700; line-height: 1.4; vertical-align: top;">${student.phone}</td>
              </tr>
            </table>
          </div>

          <!-- Right: Executive Verdict & Score Card -->
          <div style="background: ${statusBg}; border: 1.5px solid ${statusBorder}; border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; justify-content: space-between; text-align: center;">
            <div style="font-size: 6.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.9px; color: #475569;">
              ${evalReport.isCompleteEnough ? 'Skor Komposit Berbobot' : 'Skor Sementara (' + evalReport.coreCompletedCount + '/6)'}
            </div>
            <div style="margin: 4px 0; display: inline-flex; align-items: baseline; justify-content: center; gap: 3px; line-height: 1.05;">
              <span style="font-size: 27pt; font-weight: 800; color: ${statusColor}; line-height: 1.05;">${hasAnyTest ? compositeScore : '—'}</span>
              ${hasAnyTest ? `<span style="font-size: 9pt; font-weight: 700; color: #64748b; line-height: 1.05;">/ 100</span>` : ''}
            </div>
            <div>
              <span style="display: inline-block; padding: 5px 10px; border-radius: 999px; background: ${statusColor}; color: #ffffff; font-size: 6.4pt; font-weight: 800; letter-spacing: 0.35px; text-transform: uppercase; line-height: 1.25; white-space: nowrap;">
                ${displayStatus}
              </span>
              <div style="font-size: 6.2pt; color: #475569; margin-top: 5px; font-weight: 600;">
                ${evalReport.isCompleteEnough ? 'Memenuhi syarat minimum ≥ 4/6 dimensi' : 'Minimal 4/6 dimensi untuk status final'}
              </div>
            </div>
          </div>
        </div>

        <!-- TABEL 6 DIMENSI ASESMEN -->
        <div>
          <div style="font-size: 7.8pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #0f172a; border-left: 4px solid #0270c7; padding: 1px 0 1px 8px; line-height: 1.35; margin-bottom: 7px;">
            Rekapitulasi Nilai 6 Dimensi Asesmen Standar Industri
          </div>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1;">
            <thead>
              <tr style="background-color: #0f172a; color: #ffffff;">
                <th style="width: 5%; padding: 8px 6px; font-size: 6.8pt; font-weight: 700; text-align: center; vertical-align: middle; line-height: 1.3; border-right: 1px solid #334155;">No</th>
                <th style="width: 39%; padding: 8px 9px; font-size: 6.8pt; font-weight: 700; text-align: left; vertical-align: middle; line-height: 1.3; border-right: 1px solid #334155;">Aspek Uji / Modul Tes</th>
                <th style="width: 18%; padding: 8px 8px; font-size: 6.8pt; font-weight: 700; text-align: center; vertical-align: middle; line-height: 1.3; border-right: 1px solid #334155;">Hasil &amp; Capaian</th>
                <th style="width: 17%; padding: 8px 8px; font-size: 6.8pt; font-weight: 700; text-align: center; vertical-align: middle; line-height: 1.3; border-right: 1px solid #334155;">Bobot &amp; Standar</th>
                <th style="width: 21%; padding: 8px 8px; font-size: 6.8pt; font-weight: 700; text-align: center; vertical-align: middle; line-height: 1.3;">Status Kelayakan</th>
              </tr>
            </thead>
            <tbody>
              <!-- 1. Kraepelin -->
              <tr style="background-color: #ffffff; border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">1</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Tes Kraepelin &amp; Pauli</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">50% Kecepatan (Panker) + 50% Ketelitian (Janker)</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.kraepelin.tier)}; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  ${evalReport.dimensions.kraepelin.tested ? `${kraepelinPanker}<br/><span style="font-size: 6.2pt; font-weight: 600; color: #475569;">Akurasi ${kraepelinJanker} &middot; Indeks ${evalReport.dimensions.kraepelin.normalizedScore}</span>` : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.kraepelin * 100)}%</strong><br/>Min. Indeks ≥ 65
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(kraepelinGrade, evalReport.dimensions.kraepelin.tier)}</td>
              </tr>

              <!-- 2. QC -->
              <tr style="background-color: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">2</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Ketelitian Kode QC</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Speed Match 45s &amp; Deteksi Cacat Produk (NG)</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.qc.tier)}; border-right: 1px solid #e2e8f0;">
                  ${evalReport.dimensions.qc.tested ? qcAccuracy : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.qc * 100)}%</strong><br/>Min. ≥ 70%
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(qcStatus, evalReport.dimensions.qc.tier)}</td>
              </tr>

              <!-- 3. Matematika Dasar -->
              <tr style="background-color: #ffffff; border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">3</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Matematika Dasar</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Kabataku, Persentase, Aljabar &amp; Soal Cerita Line</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.math.tier)}; border-right: 1px solid #e2e8f0;">
                  ${evalReport.dimensions.math.tested ? mathScore : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.math * 100)}%</strong><br/>Min. ≥ 65 / 100
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(mathStatus, evalReport.dimensions.math.tier)}</td>
              </tr>

              <!-- 4. Perkalian Kilat -->
              <tr style="background-color: #f8fafc; border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">4</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Tabel Perkalian Kilat</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Matriks 120s (50% Kecepatan + 50% Akurasi)</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.multiplication.tier)}; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  ${evalReport.dimensions.multiplication.tested ? `${multAcc}<br/><span style="font-size: 6.2pt; font-weight: 600; color: #475569;">${multDetail}</span>` : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.multiplication * 100)}%</strong><br/>Target 35 soal
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(multStatus, evalReport.dimensions.multiplication.tier)}</td>
              </tr>

              <!-- 5. Psikotes & Penalaran -->
              <tr style="background-color: #ffffff; border-bottom: 1px solid #e2e8f0;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">5</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Psikotes &amp; Penalaran</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Sinonim, Antonim, Analogi &amp; Silogisme K3/SOP</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.psychotest.tier)}; border-right: 1px solid #e2e8f0;">
                  ${evalReport.dimensions.psychotest.tested ? psychotestScore : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.psychotest * 100)}%</strong><br/>Min. ≥ 65 / 100
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(psychotestStatus, evalReport.dimensions.psychotest.tier)}</td>
              </tr>

              <!-- 6. Mekanika Bennett -->
              <tr style="background-color: #f8fafc;${evalReport.hasInterview ? ' border-bottom: 1px solid #e2e8f0;' : ''}">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #475569; border-right: 1px solid #e2e8f0;">6</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Mekanika Bennett</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Prinsip Mekanik: Roda Gigi, Katrol, Tuas &amp; Fluida</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.mechanical.tier)}; border-right: 1px solid #e2e8f0;">
                  ${evalReport.dimensions.mechanical.tested ? mechanicalScore : '<span style="color:#94a3b8; font-weight:600;">Belum Tes</span>'}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Bobot ${Math.round(evalReport.roleWeights.mechanical * 100)}%</strong><br/>Min. ≥ 65 / 100
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(mechanicalStatus, evalReport.dimensions.mechanical.tier)}</td>
              </tr>

              ${evalReport.hasInterview ? `
              <tr style="background-color: #f0f9ff;">
                <td style="padding: 7px 6px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: #0270c7; border-right: 1px solid #e2e8f0;">+</td>
                <td style="padding: 7px 9px; font-size: 7.4pt; vertical-align: middle; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong style="color: #0f172a;">Wawancara AI HRD (Modul Tambahan)</strong><br/>
                  <span style="font-size: 6.3pt; color: #64748b;">Probabilitas Lolos, Komunikasi, Etika &amp; STAR</span>
                </td>
                <td style="padding: 7px 8px; font-size: 7.4pt; text-align: center; vertical-align: middle; font-weight: 800; color: ${tierColor(evalReport.dimensions.interview.tier)}; border-right: 1px solid #e2e8f0;">
                  ${interviewScore}
                </td>
                <td style="padding: 7px 8px; font-size: 6.5pt; text-align: center; vertical-align: middle; color: #475569; border-right: 1px solid #e2e8f0; line-height: 1.35;">
                  <strong>Opsional (+15%)</strong><br/>Min. ≥ 65%
                </td>
                <td style="padding: 7px 8px; text-align: center; vertical-align: middle;">${statusPillHtml(interviewStatus, evalReport.dimensions.interview.tier)}</td>
              </tr>` : ''}
            </tbody>
          </table>
        </div>

        <!-- PROFIL VISUAL KOMPETENSI (HORIZONTAL BAR SNAPSHOT) -->
        <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 11px 14px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
            <span style="font-size: 7.4pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.5px; color: #0f172a; line-height: 1.3;">
              Visualisasi Profil Kompetensi (Garis Patokan: 65)
            </span>
            <span style="display: inline-flex; align-items: center; gap: 10px; font-size: 6.4pt; font-weight: 700; color: #64748b; line-height: 1.2;">
              <span style="display:inline-flex;align-items:center;gap:4px;"><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#059669;"></span>Unggul</span>
              <span style="display:inline-flex;align-items:center;gap:4px;"><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#0284c7;"></span>Standar</span>
              <span style="display:inline-flex;align-items:center;gap:4px;"><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#d97706;"></span>Perlu Latihan</span>
            </span>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px;">
            ${barItems.map((b) => {
              const pct = b.score !== null ? Math.max(0, Math.min(100, b.score)) : 0;
              return `
                <div>
                  <div style="display: flex; justify-content: space-between; align-items: center; font-size: 6.8pt; font-weight: 700; color: #334155; line-height: 1.3; margin-bottom: 5px;">
                    <span>${b.title} <span style="color:#64748b;font-weight:600;">(${b.weightPct}%)</span></span>
                    <span style="color:${tierColor(b.tier)};">${b.score !== null ? `${b.score}/100` : 'Belum Tes'}</span>
                  </div>
                  <div style="height: 7px; background: #e2e8f0; border-radius: 999px; position: relative; overflow: hidden;">
                    <div style="width: ${pct}%; height: 100%; background: ${barFillColor(b.tier)}; border-radius: 999px;"></div>
                    <div style="position: absolute; left: 65%; top: 0; bottom: 0; width: 1.5px; background: #0f172a; opacity: 0.4;"></div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <!-- CATATAN ASESOR & REKOMENDASI -->
        <div>
          <div style="font-size: 7.8pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.6px; color: #0f172a; border-left: 4px solid #0270c7; padding: 1px 0 1px 8px; line-height: 1.35; margin-bottom: 6px;">
            Catatan Asesor &amp; Rekomendasi Penempatan Kerja
          </div>
          <div style="border: 1px solid #cbd5e1; border-left: 4px solid ${statusBorder}; background: #ffffff; padding: 10px 14px; border-radius: 8px; font-size: 7.3pt; color: #334155; line-height: 1.5;">
            ${hasCompletedTests ? `
              <div><strong>Analisis Kompetensi:</strong> ${
                isLolosUnggul
                  ? `Kandidat mencapai kualifikasi <strong>Lolos Unggul (Grade A)</strong> dengan skor komposit berbobot posisi <strong>${compositeScore}/100</strong> dari ${evalReport.coreCompletedCount}/6 dimensi utama. Memiliki ketahanan ritme kerja, kepatuhan SOP, dan daya tanggap instruksi yang sangat siap untuk lini industri.`
                  : isLolosStandar
                  ? `Kandidat mencapai kualifikasi <strong>Lolos Standar (Grade B)</strong> dengan skor komposit berbobot posisi <strong>${compositeScore}/100</strong> dari ${evalReport.coreCompletedCount}/6 dimensi utama. Memenuhi ambang batas minimum industri (≥ 65.0) dan siap mengikuti tahapan seleksi resmi.`
                  : `Kandidat saat ini berstatus <strong>Perlu Latihan (Grade C)</strong> dengan skor komposit berbobot posisi <strong>${compositeScore}/100</strong>. Direkomendasikan mengikuti pembinaan terarah dan uji ulang sebelum diajukan ke seleksi resmi.`
              }</div>
              ${evalReport.knockOutNote ? `<div style="margin-top: 4px; color: #b45309;"><strong>Catatan Evaluasi (Knock-Out):</strong> ${evalReport.knockOutNote}</div>` : ''}
              <div style="margin-top: 4px;"><strong>Prioritas Penempatan:</strong> Divisi <em>${placementLabel}</em> (${student.targetCompany || 'Industri Otomotif / Elektronik'}).</div>
            ` : hasAnyTest ? `
              <div><strong>Analisis Sementara:</strong> Kandidat baru menyelesaikan <strong>${evalReport.coreCompletedCount} dari 6 dimensi utama</strong> (skor sementara: <strong>${compositeScore}/100</strong>). Demi penilaian yang adil dan objektif, status kelulusan resmi baru diterbitkan setelah minimal <strong>4 dari 6 dimensi utama</strong> selesai dikerjakan.</div>
              <div style="margin-top: 4px;"><strong>Tindak Lanjut:</strong> Lanjutkan pengerjaan modul tes yang masih kosong agar rapor resmi dan rekomendasi penempatan <strong>${placementLabel}</strong> dapat diterbitkan penuh.</div>
            ` : `
              <div><strong>Analisis Kompetensi:</strong> Kandidat baru terdaftar dan belum menyelesaikan modul asesmen industri.</div>
              <div style="margin-top: 4px;"><strong>Tindak Lanjut:</strong> Kerjakan modul Kraepelin, QC, Matematika Dasar, Perkalian Kilat, Psikotes SOP, dan Mekanika Bennett agar analisis penempatan otomatis diterbitkan.</div>
            `}
          </div>
        </div>

        <!-- LEMBAR PENGESAHAN (EXPLICIT SIGNATURE LINES + SEALS) -->
        <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: auto; padding-top: 10px;">
          <div style="width: 42%; text-align: center; font-size: 7.4pt; line-height: 1.4;">
            <div style="color: #475569;">Mengetahui &amp; Memvalidasi,</div>
            <div style="font-weight: 700; color: #0f172a; margin-top: 1px;">${signer?.title || 'Koordinator BKK / Hubinmas'}</div>
            <div style="height: 58px; display: flex; align-items: center; justify-content: center; margin: 4px 0;">
              <svg style="width: 54px; height: 54px; opacity: 0.85;" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="50" cy="50" r="46" stroke="#0270c7" stroke-width="3" stroke-dasharray="6 3"/>
                <circle cx="50" cy="50" r="38" stroke="#0270c7" stroke-width="1.5"/>
                <text x="50" y="38" font-size="6.8" font-weight="900" fill="#0270c7" text-anchor="middle">BURSA KERJA KHUSUS</text>
                <text x="50" y="52" font-size="9.5" font-weight="900" fill="#0270c7" text-anchor="middle">★ VALID ★</text>
                <text x="50" y="66" font-size="6.8" font-weight="900" fill="#0270c7" text-anchor="middle">SMK SIAP KERJA</text>
              </svg>
            </div>
            <div style="border-top: 1.5px solid #0f172a; padding-top: 4px; font-weight: 800; font-size: 7.8pt; color: #0f172a; width: 88%; margin: 0 auto;">
              ${signer?.name ? signer.name : 'Nama Koordinator BKK'}
            </div>
            <div style="font-size: 6.6pt; color: #64748b; margin-top: 2px;">
              ${signer?.nip ? `NIP. ${signer.nip}` : signer?.name ? `${signer.title || 'Koordinator BKK'} &bull; ${student.school}` : 'NIP. ________________________'}
            </div>
            <div style="font-size: 6.5pt; color: #64748b;">${student.school}</div>
          </div>

          <div style="width: 42%; text-align: center; font-size: 7.4pt; line-height: 1.4;">
            <div style="color: #475569;">Diterbitkan di Karawang, ${printDate}</div>
            <div style="font-weight: 700; color: #0f172a; margin-top: 1px;">Platform Owner &amp; Tim Asesor</div>
            <div style="height: 58px; display: flex; align-items: center; justify-content: center; margin: 4px 0;">
              <svg style="width: 54px; height: 54px; opacity: 0.9;" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="50" cy="50" r="46" stroke="#059669" stroke-width="3"/>
                <circle cx="50" cy="50" r="38" stroke="#059669" stroke-width="1.5"/>
                <text x="50" y="38" font-size="7.2" font-weight="900" fill="#059669" text-anchor="middle">BUATDIGITAL.ID</text>
                <text x="50" y="52" font-size="8.2" font-weight="900" fill="#059669" text-anchor="middle">★ TERVERIFIKASI ★</text>
                <text x="50" y="66" font-size="6.8" font-weight="900" fill="#059669" text-anchor="middle">SIAP MASUK KERJA</text>
              </svg>
            </div>
            <div style="border-top: 1.5px solid #0f172a; padding-top: 4px; font-weight: 800; font-size: 7.8pt; color: #0f172a; width: 88%; margin: 0 auto;">
              Enjang Jahrudin, S.M.
            </div>
            <div style="font-size: 6.6pt; color: #64748b; margin-top: 2px;">Founder &amp; CEO BuatDigital.id</div>
            <div style="font-size: 6.5pt; color: #64748b;">SMK &ndash; Siap Masuk Kerja</div>
          </div>
        </div>

      </div>

      <!-- CLEAN SINGLE-LINE FOOTER -->
      <div style="border-top: 1px solid #e2e8f0; background: #f8fafc; padding: 9px 30px; display: flex; justify-content: space-between; align-items: center; font-size: 6.3pt; color: #64748b; line-height: 1.3; white-space: nowrap;">
        <span>Dokumen resmi hasil evaluasi otomatis platform <strong style="color:#0f172a;">SMK &ndash; Siap Masuk Kerja</strong> &bull; Powered by <strong style="color:#0f172a;">BuatDigital.id</strong></span>
        <span>Halaman <strong style="color:#0f172a;">1 dari 1</strong> &bull; Dicetak: ${shortTimestamp}</span>
      </div>
    </div>
  `;
}

/**
 * DIRECT DOWNLOAD INDIVIDUAL STUDENT REPORT AS ISOLATED A4 PDF (NO TAILWIND LEAK)
 */
export async function downloadIndividualStudentReportPdf(student: RegisteredUser, signer?: SchoolSignerInfo): Promise<void> {
  const fileName = `Rapor_${student.id || 'Peserta'}_${(student.name || 'Siswa').replace(/\s+/g, '_')}.pdf`;
  const innerHtml = generateIndividualStudentReportHtml(student, signer);
  const fullHtml = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <title>${fileName}</title>
  <style>
    @page { size: A4; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { margin: 0; padding: 0; background: #ffffff; color: #0f172a; }
  </style>
</head>
<body>${innerHtml}</body>
</html>`;

  try {
    await exportIsolatedHtmlToPdf({
      html: fullHtml,
      filename: fileName,
      widthPx: 794,
      minHeightPx: 1122,
      orientation: 'portrait',
      rootClassName: 'rapor-pdf-root',
    });
  } catch (err) {
    console.warn('Isolated PDF export failed, falling back to print dialog', err);
    triggerPrint(fullHtml, fileName.replace('.pdf', ''));
  }
}

/**
 * Backward compatibility: Calling printIndividualStudentReport now triggers direct PDF download
 */
export async function printIndividualStudentReport(student: RegisteredUser, signer?: SchoolSignerInfo): Promise<void> {
  return downloadIndividualStudentReportPdf(student, signer);
}

/**
 * GENERATE OFFICIAL COLLECTIVE SCHOOL SELECTION REPORT HTML CONTENT
 */
export function generateCollectiveSchoolReportHtml(schoolName: string, students: RegisteredUser[], signer?: SchoolSignerInfo): string {
  const printDate = formatIndonesianDate();
  const targetSchoolLabel = schoolName === 'all' ? 'SELURUH SEKOLAH MITRA BKK' : schoolName.toUpperCase();
  const documentId = `LAP-SELEKSI/${new Date().getFullYear()}/${Date.now().toString().slice(-6)}`;

  const total = students.length;
  const lolosUnggul = students.filter(s => calculateOverallStatus(s) === 'Lolos Unggul').length;
  const lolosStandar = students.filter(s => calculateOverallStatus(s) === 'Lolos Standar').length;
  const perluLatihan = students.filter(s => calculateOverallStatus(s) === 'Perlu Latihan').length;

  const pctUnggul = total > 0 ? Math.round((lolosUnggul / total) * 100) : 0;
  const pctStandar = total > 0 ? Math.round((lolosStandar / total) * 100) : 0;
  const pctLatihan = total > 0 ? Math.round((perluLatihan / total) * 100) : 0;

  const avgComposite = total > 0 
    ? (students.reduce((acc, s) => acc + calculateCompositeScore(s), 0) / total).toFixed(1)
    : '0.0';

  const totalPages = total <= 10 ? 1 : Math.ceil((total - 10) / 18) + 1;

  return `
    <div style="font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #0f172a; line-height: 1.35; font-size: 8pt; width: 100%; box-sizing: border-box; background: #ffffff; padding: 18px 24px;">
      
      <!-- KOP RESMI LAPORAN KOLEKTIF -->
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 2.5px double #0f172a; padding-bottom: 6px; margin-bottom: 8px;">
        <svg style="width: 48px; height: 48px; flex-shrink: 0;" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="48" height="48" rx="10" fill="#090d16"/>
          <path d="M10 34 L16 34 L16 25 L10 27 Z" fill="#38bdf8"/>
          <path d="M19 34 L25 34 L25 18 L19 21 Z" fill="#0ea5e9"/>
          <path d="M28 34 L34 34 L40 12 L34 12 L28 27 Z" fill="#10b981"/>
          <polygon points="40,8 43,11 40,14 37,11" fill="#34d399"/>
        </svg>
        <div style="flex: 1; text-align: center; padding: 0 15px;">
          <div style="font-size: 8pt; font-weight: 800; letter-spacing: 1px; color: #0284c7; text-transform: uppercase;">
            PUSAT DATA ASESMEN KESIAPAN KERJA & SELEKSI INDUSTRI • BUATDIGITAL.ID
          </div>
          <div style="font-size: 13pt; font-weight: 900; color: #0f172a; margin: 1px 0;">
            LAPORAN REKAPITULASI HASIL SELEKSI SISWA BKK MITRA
          </div>
          <p style="font-size: 7pt; color: #475569; margin: 0; line-height: 1.25;">
            Standar Pengujian: PT Toyota Motor Mfg, PT Astra Daihatsu, PT Epson, PT Yamaha Motor Mfg & Standar BKK SMK<br/>
            Website: siapkerja.buatdigital.id dan www.buatdigital.id • Email: info@buatdigital.id
          </p>
        </div>
        <div style="text-align: right; font-size: 6.8pt; color: #64748b; font-weight: 600; min-width: 90px; flex-shrink: 0;">
          <strong style="color: #0f172a;">NO. DOKUMEN:</strong><br/>
          ${documentId}
        </div>
      </div>

      <!-- JUDUL LAPORAN -->
      <div style="text-align: center; margin-bottom: 8px;">
        <h1 style="font-size: 11pt; font-weight: 900; text-transform: uppercase; color: #0f172a; margin: 0;">
          REKAPITULASI KELAYAKAN KERJA: ${targetSchoolLabel}
        </h1>
        <div style="font-size: 7.5pt; color: #64748b; margin-top: 1px; font-weight: 600;">
          Tanggal Penarikan Data: ${printDate} • Sumber Basis Data: Server Terpusat SiapKerja
        </div>
      </div>

      <!-- RINGKASAN METRIK SELEKSI -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
        <tr>
          <td style="width: 20%; padding: 4px 6px;">
            <div style="border: 1px solid #cbd5e1; background: #f8fafc; padding: 6px; border-radius: 4px; text-align: center;">
              <span style="font-size: 6.8pt; color: #64748b; font-weight: 700; text-transform: uppercase; display: block;">Total Peserta</span>
              <strong style="font-size: 13pt; color: #0f172a;">${total}</strong> <span style="font-size: 7pt; color: #64748b;">Siswa</span>
            </div>
          </td>
          <td style="width: 20%; padding: 4px 6px;">
            <div style="border: 1px solid #86efac; background: #ecfdf5; padding: 6px; border-radius: 4px; text-align: center;">
              <span style="font-size: 6.8pt; color: #059669; font-weight: 700; text-transform: uppercase; display: block;">Lolos Unggul (A)</span>
              <strong style="font-size: 13pt; color: #059669;">${lolosUnggul}</strong> <span style="font-size: 7pt; color: #059669;">(${pctUnggul}%)</span>
            </div>
          </td>
          <td style="width: 20%; padding: 4px 6px;">
            <div style="border: 1px solid #7dd3fc; background: #f0f9ff; padding: 6px; border-radius: 4px; text-align: center;">
              <span style="font-size: 6.8pt; color: #0284c7; font-weight: 700; text-transform: uppercase; display: block;">Lolos Standar (B)</span>
              <strong style="font-size: 13pt; color: #0284c7;">${lolosStandar}</strong> <span style="font-size: 7pt; color: #0284c7;">(${pctStandar}%)</span>
            </div>
          </td>
          <td style="width: 20%; padding: 4px 6px;">
            <div style="border: 1px solid #fcd34d; background: #fffbeb; padding: 6px; border-radius: 4px; text-align: center;">
              <span style="font-size: 6.8pt; color: #d97706; font-weight: 700; text-transform: uppercase; display: block;">Perlu Latihan</span>
              <strong style="font-size: 13pt; color: #d97706;">${perluLatihan}</strong> <span style="font-size: 7pt; color: #d97706;">(${pctLatihan}%)</span>
            </div>
          </td>
          <td style="width: 20%; padding: 4px 6px;">
            <div style="border: 1px solid #e2e8f0; background: #f1f5f9; padding: 6px; border-radius: 4px; text-align: center;">
              <span style="font-size: 6.8pt; color: #334155; font-weight: 700; text-transform: uppercase; display: block;">Rata-rata Skor</span>
              <strong style="font-size: 13pt; color: #0f172a;">${avgComposite}</strong> <span style="font-size: 7pt; color: #64748b;">/ 100</span>
            </div>
          </td>
        </tr>
      </table>

      <!-- TABEL DAFTAR KANDIDAT -->
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 8px;">
        <thead>
          <tr style="background-color: #f1f5f9;">
            <th style="width: 3%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">No</th>
            <th style="width: 9%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: left;">NIS / ID</th>
            <th style="width: 15%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: left;">Nama Siswa</th>
            <th style="width: 11%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: left;">Jurusan</th>
            <th style="width: 10%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Kraepelin</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">QC</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Mat. Dasar</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Perkalian</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Psikotes</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Mekanika</th>
            <th style="width: 7%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Interview</th>
            <th style="width: 10%; border: 1px solid #cbd5e1; padding: 3px 4px; font-size: 6.8pt; font-weight: 800; text-align: center;">Keputusan</th>
          </tr>
        </thead>
        <tbody>
          ${students.length === 0 ? `
            <tr>
              <td colspan="12" style="text-align: center; padding: 15px; color: #64748b; font-size: 8pt; border: 1px solid #cbd5e1;">
                Belum ada data siswa terdaftar untuk kriteria sekolah ini.
              </td>
            </tr>
          ` : students.map((s, idx) => {
            const comp = calculateCompositeScore(s);
            const status = calculateOverallStatus(s);
            const isUnggul = status === 'Lolos Unggul';
            const isStandar = status === 'Lolos Standar';
            const color = isUnggul ? '#059669' : isStandar ? '#0284c7' : '#d97706';
            const bg = isUnggul ? '#ecfdf5' : isStandar ? '#f0f9ff' : '#fffbeb';

            return `
            <tr style="background-color: ${idx % 2 === 1 ? '#f8fafc' : '#ffffff'};">
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center;">${idx + 1}</td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; font-weight: 700; color: #0284c7;">${s.id}</td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 7.2pt; font-weight: 700; color: #0f172a;">${s.name}</td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.5pt; color: #475569;">${s.major || '-'}</td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #0284c7;">
                ${s.kraepelinScore?.panker ? `${s.kraepelinScore.panker} a/m (${s.kraepelinScore.janker}%)` : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #059669;">
                ${s.qcAccuracy !== undefined && s.qcAccuracy !== null ? `${s.qcAccuracy}%` : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #0284c7;">
                ${s.mathScore !== undefined && s.mathScore !== null ? s.mathScore : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #d97706;">
                ${s.multiplicationScore?.accuracy !== undefined && s.multiplicationScore?.accuracy !== null ? `${s.multiplicationScore.accuracy}%` : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #7c3aed;">
                ${s.psychotestScore !== undefined && s.psychotestScore !== null ? s.psychotestScore : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #0284c7;">
                ${s.mechanicalScore !== undefined && s.mechanicalScore !== null ? s.mechanicalScore : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center; font-weight: 700; color: #059669;">
                ${s.interviewScore !== undefined && s.interviewScore !== null ? `${s.interviewScore}%` : '-'}
              </td>
              <td style="border: 1px solid #cbd5e1; padding: 2.5px 4px; font-size: 6.8pt; text-align: center;">
                <span style="display: inline-block; padding: 1.5px 4px; border-radius: 3px; font-size: 6.5pt; font-weight: 800; background-color: ${bg}; color: ${color}; border: 1px solid ${color};">
                  ${status} (${comp})
                </span>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>

      <!-- LEMBAR TANDA TANGAN & PENGESAHAN -->
      <div style="display: flex; justify-content: space-around; margin-top: 8px; page-break-inside: avoid;">
        <div style="width: 40%; text-align: center; font-size: 7.8pt;">
          <div>Mengetahui & Memvalidasi,</div>
          <div style="font-weight: 700; color: #475569;">${signer?.title || 'Pihak Sekolah / Koordinator BKK'}</div>
          <div style="height: 44px; display: flex; align-items: center; justify-content: center; margin: 2px 0;">
            <div style="width: 44px; height: 44px; border: 1.5px dashed #0284c7; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 6pt; color: #0284c7; font-weight: 800;">
              CAP BKK
            </div>
          </div>
          <div style="font-weight: 800; font-size: 8pt; text-decoration: underline; color: #0f172a;">${signer?.name ? signer.name : '( .................................................. )'}</div>
          <div style="font-size: 6.8pt; color: #64748b; margin-top: 1px;">${signer?.nip ? `NIP. ${signer.nip}` : signer?.name ? `${signer.title || 'Koordinator BKK'} • ${schoolName === 'all' ? 'Sekolah Mitra' : schoolName}` : `NIP. ..................................................`}</div>
          <div style="font-size: 6.8pt; color: #64748b;">${schoolName === 'all' ? 'BKK SMK / SMA Mitra Industri' : schoolName}</div>
        </div>

        <div style="width: 40%; text-align: center; font-size: 7.8pt;">
          <div>Diterbitkan & Disahkan di Karawang, ${printDate}</div>
          <div style="font-weight: 700; color: #475569;">Platform Owner & Pimpinan Asesor</div>
          <div style="height: 44px; display: flex; align-items: center; justify-content: center; margin: 2px 0;">
            <svg style="width: 44px; height: 44px; opacity: 0.9;" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="50" cy="50" r="46" stroke="#059669" stroke-width="2.5" stroke-dasharray="5 2.5"/>
              <circle cx="50" cy="50" r="38" stroke="#059669" stroke-width="1.5"/>
              <text x="50" y="38" font-size="7.5" font-weight="900" fill="#059669" text-anchor="middle">BUATDIGITAL.ID</text>
              <text x="50" y="52" font-size="8" font-weight="900" fill="#059669" text-anchor="middle">★ DISAHKAN ★</text>
              <text x="50" y="66" font-size="6.5" font-weight="900" fill="#059669" text-anchor="middle">SIAP MASUK KERJA</text>
            </svg>
          </div>
          <div style="font-weight: 800; font-size: 8pt; text-decoration: underline; color: #0f172a;">Enjang Jahrudin, S.M.</div>
          <div style="font-size: 6.8pt; color: #64748b; margin-top: 1px;">Founder & CEO BuatDigital.id</div>
        </div>
      </div>

      <!-- FOOTER STATIS -->
      <div style="border-top: 1px dashed #cbd5e1; padding-top: 4px; margin-top: 7px; display: flex; justify-content: space-between; align-items: center; font-size: 6.5pt; color: #64748b;">
        <span>Dokumen resmi hasil evaluasi otomatis platform <strong>SMK Siap Masuk Kerja</strong> • Powered by <strong>BuatDigital.id</strong> (www.buatdigital.id).</span>
        <span>Laporan Rekapitulasi Kolektif BKK • <strong>Halaman 1 dari ${totalPages} (1/${totalPages})</strong> • Diterbitkan: ${new Date().toLocaleString('id-ID')}</span>
      </div>

    </div>
  `;
}

/**
 * DIRECT DOWNLOAD COLLECTIVE SCHOOL REPORT AS PDF FILE (NO PRINT PREVIEW DIALOG)
 */
export async function downloadCollectiveSchoolReportPdf(schoolName: string, students: RegisteredUser[], signer?: SchoolSignerInfo): Promise<void> {
  const targetSchoolLabel = schoolName === 'all' ? 'SELURUH_SEKOLAH_MITRA' : schoolName.replace(/\s+/g, '_');
  const fileName = `Laporan_Kolektif_Seleksi_${targetSchoolLabel}.pdf`;
  const htmlContent = generateCollectiveSchoolReportHtml(schoolName, students, signer);

  // Wrap in full HTML document and pass as string — avoids off-screen DOM rendering issues
  const fullHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #fff; font-family: Arial, Helvetica, sans-serif; }
  </style>
</head>
<body>${htmlContent}</body>
</html>`;

  const opt = {
    margin: [4, 6, 6, 6],
    filename: fileName,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      letterRendering: true,
      logging: false,
      windowWidth: 1123
    },
    jsPDF: {
      unit: 'mm',
      format: 'a4',
      orientation: 'landscape' as const,
      compress: true
    },
    pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
  };

  try {
    // @ts-ignore
    await html2pdf().set(opt).from(fullHtml, 'string').save();
  } catch (err) {
    console.warn('html2pdf collective failed, falling back to print dialog', err);
    triggerPrint(fullHtml, fileName.replace('.pdf', ''));
  }
}

/**
 * Backward compatibility: Calling printCollectiveSchoolReport now triggers direct PDF download
 */
export async function printCollectiveSchoolReport(schoolName: string, students: RegisteredUser[], signer?: SchoolSignerInfo): Promise<void> {
  return downloadCollectiveSchoolReportPdf(schoolName, students, signer);
}
