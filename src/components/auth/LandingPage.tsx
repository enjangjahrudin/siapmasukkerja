import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  XCircle,
  LogIn,
  Mic,
  Moon,
  RotateCcw,
  Sun,
  UserPlus,
} from 'lucide-react';
import { useTheme } from '../../utils/theme-context';
import { AppLogo } from '../common/AppLogo';

interface LandingPageProps {
  onGoToRegister: () => void;
  onGoToLogin: () => void;
}

type PreviewTab = 'kraepelin' | 'qc' | 'hrd';

interface KraepelinStep {
  top: number;
  bottom: number;
  answer: number;
  options: number[];
}

const KRAEPELIN_DRILL: KraepelinStep[] = [
  { top: 7, bottom: 6, answer: 3, options: [1, 3, 6, 7] },
  { top: 8, bottom: 9, answer: 7, options: [1, 3, 6, 7] },
  { top: 6, bottom: 5, answer: 1, options: [1, 3, 6, 7] },
  { top: 9, bottom: 7, answer: 6, options: [1, 3, 6, 7] },
];

interface QcLotItem {
  batch: string;
  leftCode: string;
  rightCode: string;
  isMatch: boolean;
  note: string;
}

const QC_ITEMS: QcLotItem[] = [
  {
    batch: 'LOT-01 · ASTRA LINE',
    leftCode: 'AST-2049K',
    rightCode: 'AST-2049K',
    isMatch: true,
    note: 'Karakter identik · Lulus inspeksi',
  },
  {
    batch: 'LOT-02 · EPSON UNIT',
    leftCode: 'EPS-771B8',
    rightCode: 'EPS-77188',
    isMatch: false,
    note: 'Selisih huruf B dan angka 8',
  },
  {
    batch: 'LOT-03 · YAMAHA QC',
    leftCode: 'YMH-503Q4',
    rightCode: 'YMH-503Q4',
    isMatch: true,
    note: 'Karakter identik · Lulus inspeksi',
  },
];

const ROADMAP_STAGES = [
  {
    number: '01',
    title: 'Ketahanan & Ketelitian Kerja',
    subtitle: 'Mengukur kecepatan hitung konstan, ketahanan fokus jangka panjang, dan kejelian membaca kode produksi.',
    modules: ['Tes Kraepelin & Pauli (Grafik Panker/Tianker/Janker)', 'Ketelitian Kode QC 45 Detik', 'Perkalian Cepat & Aritmatika'],
  },
  {
    number: '02',
    title: 'Logika, Mekanika & Kepribadian',
    subtitle: 'Melatih pemahaman prinsip fisika bengkel, penalaran logis, serta kestabilan karakter lewat tes proyektif.',
    modules: ['Mekanika Bennett (Roda Gigi, Katrol, Tuas)', '1.000+ Bank Soal Psikotes', 'Kanvas Tes Wartegg 8 Kotak'],
  },
  {
    number: '03',
    title: 'Tryout CAT & Wawancara Suara',
    subtitle: 'Simulasi ujian komputer berbatas waktu lengkap dengan latihan tanya-jawab suara bersama HRD AI interaktif.',
    modules: ['Tryout CAT Passing Grade Nyata', 'AI Voice Interview (Tektokan HRD Indonesia)', 'Prediksi Skor Kelulusan'],
  },
  {
    number: '04',
    title: 'Rapor Evaluasi & Bekal Lapangan',
    subtitle: 'Pantau kesiapan kerja dari angka terukur dan pelajari kebiasaan rekruter sebelum hari tes sesungguhnya.',
    modules: ['Rapor Kesiapan Kerja (Ekspor PDF)', 'Panduan & Video Praktisi Industri', 'Target Role Operator, QC, Maintenance & Logistik'],
  },
];

const TARGET_COMPANIES = [
  'PT Astra Daihatsu',
  'PT Toyota (TMMIN)',
  'PT Honda Prospect Motor',
  'PT Yamaha Motor',
  'PT Epson Indonesia',
  'PT Denso Indonesia',
  'PT Mayora Indah',
  'PT Indofood',
  'PT KAI',
];

export const LandingPage: React.FC<LandingPageProps> = ({ onGoToRegister, onGoToLogin }) => {
  const { isDark, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<PreviewTab>('kraepelin');

  // Kraepelin mini-drill state
  const [kStep, setKStep] = useState<number>(0);
  const [kStreak, setKStreak] = useState<number>(0);
  const [kFeedback, setKFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [kCurve, setKCurve] = useState<number[]>([54, 62, 58, 66]);
  const kTimerRef = useRef<number | null>(null);

  // QC mini-check state
  const [qcStep, setQcStep] = useState<number>(0);
  const [qcScore, setQcScore] = useState<number>(0);
  const [qcLastDurationMs, setQcLastDurationMs] = useState<number | null>(null);
  const [qcFeedback, setQcFeedback] = useState<{ ok: boolean; label: string } | null>(null);
  const qcItemStartRef = useRef<number>(Date.now());
  const qcTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (kTimerRef.current !== null) window.clearTimeout(kTimerRef.current);
      if (qcTimerRef.current !== null) window.clearTimeout(qcTimerRef.current);
    };
  }, []);

  // Reset reaction timestamp whenever QC tab is opened or step changes
  useEffect(() => {
    if (activeTab === 'qc') {
      qcItemStartRef.current = Date.now();
    }
    return () => {
      if (kTimerRef.current !== null) {
        window.clearTimeout(kTimerRef.current);
        kTimerRef.current = null;
      }
      if (qcTimerRef.current !== null) {
        window.clearTimeout(qcTimerRef.current);
        qcTimerRef.current = null;
      }
    };
  }, [activeTab, qcStep]);

  const handleKraepelinAnswer = (val: number) => {
    if (kStep >= KRAEPELIN_DRILL.length) return;
    if (kTimerRef.current !== null) window.clearTimeout(kTimerRef.current);

    const current = KRAEPELIN_DRILL[kStep];
    if (val === current.answer) {
      setKFeedback('correct');
      setKStreak((prev) => prev + 1);
      setKCurve((prev) => [...prev, Math.min(86, (prev[prev.length - 1] || 64) + 5)]);
      kTimerRef.current = window.setTimeout(() => {
        setKStep((prev) => prev + 1);
        setKFeedback(null);
      }, 360);
    } else {
      setKFeedback('wrong');
      setKStreak(0);
      kTimerRef.current = window.setTimeout(() => {
        setKFeedback(null);
      }, 500);
    }
  };

  const resetKraepelin = () => {
    if (kTimerRef.current !== null) window.clearTimeout(kTimerRef.current);
    setKStep(0);
    setKStreak(0);
    setKFeedback(null);
    setKCurve([54, 62, 58, 66]);
  };

  const handleQcAnswer = (choiceMatch: boolean) => {
    if (qcStep >= QC_ITEMS.length) return;
    if (qcTimerRef.current !== null) window.clearTimeout(qcTimerRef.current);

    const elapsed = Math.max(120, Date.now() - qcItemStartRef.current);
    setQcLastDurationMs(elapsed);

    const item = QC_ITEMS[qcStep];
    const isCorrect = choiceMatch === item.isMatch;

    if (isCorrect) {
      setQcScore((prev) => prev + 1);
      setQcFeedback({
        ok: true,
        label: item.isMatch ? 'LOLOS QC · TEPAT' : 'TERDETEKSI NG · TEPAT',
      });
    } else {
      setQcFeedback({
        ok: false,
        label: item.isMatch ? 'SEHARUSNYA SAMA (OK)' : 'ADA BEDA KODE (NG)',
      });
    }

    qcTimerRef.current = window.setTimeout(() => {
      setQcStep((prev) => prev + 1);
      setQcFeedback(null);
    }, 650);
  };

  const resetQc = () => {
    if (qcTimerRef.current !== null) window.clearTimeout(qcTimerRef.current);
    setQcStep(0);
    setQcScore(0);
    setQcLastDurationMs(null);
    setQcFeedback(null);
    qcItemStartRef.current = Date.now();
  };

  // Build Kraepelin sparkline SVG polyline points
  const sparklinePoints = kCurve
    .map((val, idx) => {
      const x = (idx / Math.max(1, kCurve.length - 1)) * 220 + 10;
      const y = 44 - ((val - 40) / 55) * 32;
      return `${x.toFixed(1)},${Math.max(6, Math.min(40, y)).toFixed(1)}`;
    })
    .join(' ');

  const currentYear = new Date().getFullYear();

  return (
    <div
      className={`min-h-[100dvh] flex flex-col justify-between transition-colors duration-200 ${
        isDark ? 'bg-blueprint-dark text-slate-100' : 'bg-blueprint-light text-slate-900'
      }`}
    >
      {/* Minimal Sticky Header */}
      <header
        className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
          isDark
            ? 'bg-slate-950/90 border-slate-800'
            : 'bg-[#fafaf9]/90 border-slate-200/90'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <AppLogo size="md" isDark={isDark} showText={true} />

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className={`p-2 rounded-xl border transition-colors flex items-center justify-center select-none ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-amber-300 hover:bg-slate-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
              title={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              aria-label={isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onGoToLogin}
              className={`text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl border transition-colors flex items-center gap-1.5 select-none ${
                isDark
                  ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Masuk</span>
            </button>

            <button
              type="button"
              onClick={onGoToRegister}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm transition-all active:scale-[0.98] select-none"
            >
              <UserPlus className="w-4 h-4" />
              <span>Daftar Gratis</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-10 sm:pb-12">
        {/* Asymmetric Hero Section + Interactive Instrument Preview */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-8 sm:pt-12 sm:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Left Column: Editorial Headline & Action */}
            <div className="lg:col-span-6 space-y-4 sm:space-y-5">
              {/* Crisp Status Eyebrow */}
              <div
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border font-mono text-[11px] font-semibold uppercase tracking-wider ${
                  isDark
                    ? 'bg-slate-900/90 border-slate-700 text-slate-300'
                    : 'bg-white border-slate-300 text-slate-700 shadow-sm'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span>Simulasi Seleksi Industri · BKK SMK</span>
              </div>

              {/* High-Contrast Headline */}
              <h1
                className={`text-[1.65rem] sm:text-4xl lg:text-[2.6rem] font-extrabold leading-[1.15] tracking-tight ${
                  isDark ? 'text-white' : 'text-slate-900'
                }`}
              >
                Latihan Tes Kerja Nyata,
                <span
                  className={`block mt-1 underline decoration-2 underline-offset-4 ${
                    isDark
                      ? 'text-sky-400 decoration-sky-500/60'
                      : 'text-brand-600 decoration-brand-300'
                  }`}
                >
                  Siap Lolos Seleksi Industri.
                </span>
              </h1>

              {/* Human-Written Subcopy */}
              <p
                className={`text-sm sm:text-base leading-relaxed max-w-xl ${
                  isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                Biasakan ritme Kraepelin, ketelitian kode QC, kanvas Wartegg, hingga tanya-jawab suara bareng HRD AI sebelum menghadapi seleksi pabrik sesungguhnya.
              </p>

              {/* Inline Factual Spec Strip (1-row 3-col grid on all viewports) */}
              <div
                className={`grid grid-cols-3 divide-x py-3 border-y ${
                  isDark ? 'border-slate-800 divide-slate-800' : 'border-slate-200 divide-slate-200'
                }`}
              >
                <div className="pr-2 sm:pr-4 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-1.5">
                  <span className={`font-mono text-base sm:text-lg font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    1.000+
                  </span>
                  <span className={`text-[11px] sm:text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Soal Latihan
                  </span>
                </div>
                <div className="px-2.5 sm:px-4 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-1.5">
                  <span className={`font-mono text-base sm:text-lg font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    9
                  </span>
                  <span className={`text-[11px] sm:text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Modul Ujian
                  </span>
                </div>
                <div className="pl-2.5 sm:pl-4 flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-1.5">
                  <span className={`font-mono text-base sm:text-lg font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    4
                  </span>
                  <span className={`text-[11px] sm:text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Persona HRD
                  </span>
                </div>
              </div>

              {/* Primary & Secondary CTAs (hidden on mobile; mobile uses slim bottom sticky bar) */}
              <div className="hidden sm:flex sm:flex-row items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoToRegister}
                  className="px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] select-none"
                >
                  <span>Mulai Latihan Gratis</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onGoToLogin}
                  className={`px-5 py-3.5 rounded-xl border font-bold text-sm flex items-center justify-center gap-2 transition-colors select-none ${
                    isDark
                      ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                      : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  <span>Masuk ke Akun</span>
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Mini-Preview Instrument Card */}
            <div className="lg:col-span-6">
              <div
                className={`rounded-2xl border overflow-hidden shadow-md transition-colors ${
                  isDark
                    ? 'bg-slate-900 border-slate-700/90'
                    : 'bg-white border-slate-200'
                }`}
              >
                {/* Instrument Panel Header */}
                <div
                  className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                    isDark
                      ? 'bg-slate-950/70 border-slate-800'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'kraepelin', label: 'Kraepelin' },
                        { id: 'qc', label: 'Kode QC' },
                        { id: 'hrd', label: 'HRD AI' },
                      ] as const
                    ).map((tab) => {
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors select-none ${
                            active
                              ? 'bg-brand-600 text-white shadow-sm'
                              : isDark
                              ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <span
                    className={`font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                      isDark
                        ? 'bg-slate-900 border-slate-700 text-sky-400'
                        : 'bg-white border-slate-300 text-brand-700'
                    }`}
                  >
                    DEMO INTERAKTIF
                  </span>
                </div>

                {/* Instrument Panel Body (consistent height across tabs) */}
                <div className="p-4 sm:p-5 min-h-[272px] flex flex-col justify-between">
                  {/* TAB 1: KRAEPELIN */}
                  {activeTab === 'kraepelin' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Jumlahkan 2 angka lalu ketuk digit satuan:
                        </span>
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                            isDark ? 'bg-slate-800 text-emerald-400' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          Streak: {kStreak} · {Math.min(kStep, KRAEPELIN_DRILL.length)}/{KRAEPELIN_DRILL.length}
                        </span>
                      </div>

                      {kStep < KRAEPELIN_DRILL.length ? (
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                          {/* Digit Column Card */}
                          <div
                            className={`sm:col-span-5 rounded-xl border p-3.5 flex flex-col items-center justify-center ${
                              kFeedback === 'correct'
                                ? isDark
                                  ? 'bg-emerald-950/50 border-emerald-500/60'
                                  : 'bg-emerald-50 border-emerald-400'
                                : kFeedback === 'wrong'
                                ? isDark
                                  ? 'bg-rose-950/50 border-rose-500/60'
                                  : 'bg-rose-50 border-rose-400'
                                : isDark
                                ? 'bg-slate-950 border-slate-800'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <span className="font-mono text-2xl font-bold leading-none">
                              {KRAEPELIN_DRILL[kStep].top}
                            </span>
                            <span className={`text-xs font-mono my-1 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                              +
                            </span>
                            <span className="font-mono text-2xl font-bold leading-none">
                              {KRAEPELIN_DRILL[kStep].bottom}
                            </span>
                            <span
                              className={`mt-2 font-mono text-[10px] font-semibold uppercase ${
                                kFeedback === 'correct'
                                  ? 'text-emerald-500'
                                  : kFeedback === 'wrong'
                                  ? 'text-rose-500'
                                  : isDark
                                  ? 'text-slate-400'
                                  : 'text-slate-500'
                              }`}
                            >
                              {kFeedback === 'correct'
                                ? 'Benar · Lanjut'
                                : kFeedback === 'wrong'
                                ? 'Coba lagi'
                                : 'Satuan = ?'}
                            </span>
                          </div>

                          {/* 4-Button Keypad */}
                          <div className="sm:col-span-7 grid grid-cols-4 sm:grid-cols-2 gap-2">
                            {KRAEPELIN_DRILL[kStep].options.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => handleKraepelinAnswer(opt)}
                                className={`py-3 rounded-xl border font-mono text-lg font-bold transition-all active:scale-[0.98] select-none ${
                                  isDark
                                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
                                    : 'bg-white hover:bg-brand-50 border-slate-300 text-slate-900 shadow-sm'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${
                            isDark
                              ? 'bg-emerald-950/30 border-emerald-800/70'
                              : 'bg-emerald-50 border-emerald-200'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                            <div>
                              <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                4/4 Lajur Mini Selesai
                              </div>
                              <div className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                                Ritme stabil — siap lanjut ke simulasi lajur penuh.
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={resetKraepelin}
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 select-none ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                                : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Ulangi</span>
                          </button>
                        </div>
                      )}

                      {/* Inline SVG Rhythmic Panker/Tianker Sparkline */}
                      <div
                        className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-3 ${
                          isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div>
                          <div className={`font-mono text-[10px] uppercase font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            Grafik Ritme Kerja (Panker)
                          </div>
                          <div className={`text-xs font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                            Naik bertahap tiap ketukan tepat
                          </div>
                        </div>
                        <svg
                          viewBox="0 0 240 48"
                          className="w-36 sm:w-44 h-10 shrink-0"
                          aria-label="Grafik ritme kerja Kraepelin"
                        >
                          <line
                            x1="8"
                            y1="24"
                            x2="232"
                            y2="24"
                            stroke={isDark ? '#334155' : '#cbd5e1'}
                            strokeDasharray="3 3"
                            strokeWidth="1"
                          />
                          <polyline
                            fill="none"
                            stroke={isDark ? '#38aaf7' : '#0270c7'}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={sparklinePoints}
                          />
                        </svg>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: KODE QC */}
                  {activeTab === 'qc' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                          Periksa kesamaan kode produksi (OK vs NG):
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[11px]">
                          {qcLastDurationMs !== null && (
                            <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                              {(qcLastDurationMs / 1000).toFixed(2)}d
                            </span>
                          )}
                          <span
                            className={`font-bold px-2 py-0.5 rounded ${
                              isDark ? 'bg-slate-800 text-sky-400' : 'bg-brand-50 text-brand-700'
                            }`}
                          >
                            Skor: {qcScore}/{QC_ITEMS.length}
                          </span>
                        </div>
                      </div>

                      {qcStep < QC_ITEMS.length ? (
                        <div className="space-y-3">
                          <div
                            className={`rounded-xl border p-4 ${
                              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-3">
                              <span className={`font-mono text-[10px] font-bold uppercase ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                {QC_ITEMS[qcStep].batch}
                              </span>
                              {qcFeedback ? (
                                <span
                                  className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded border ${
                                    qcFeedback.ok
                                      ? isDark
                                        ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-400'
                                        : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                      : isDark
                                      ? 'bg-rose-950/60 border-rose-500/50 text-rose-400'
                                      : 'bg-rose-50 border-rose-300 text-rose-700'
                                  }`}
                                >
                                  {qcFeedback.label}
                                </span>
                              ) : (
                                <span className={`font-mono text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                                  Item {qcStep + 1} dari {QC_ITEMS.length}
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-center">
                              <div
                                className={`py-2.5 px-2 rounded-lg border font-mono text-sm sm:text-base font-bold tracking-wider ${
                                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              >
                                {QC_ITEMS[qcStep].leftCode}
                              </div>
                              <div
                                className={`py-2.5 px-2 rounded-lg border font-mono text-sm sm:text-base font-bold tracking-wider ${
                                  isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
                                }`}
                              >
                                {QC_ITEMS[qcStep].rightCode}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleQcAnswer(true)}
                              className={`py-3 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] select-none ${
                                isDark
                                  ? 'bg-emerald-950/40 hover:bg-emerald-900/50 border-emerald-700/70 text-emerald-300'
                                  : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Sama (OK)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQcAnswer(false)}
                              className={`py-3 rounded-xl border font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] select-none ${
                                isDark
                                  ? 'bg-rose-950/40 hover:bg-rose-900/50 border-rose-700/70 text-rose-300'
                                  : 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                              }`}
                            >
                              <XCircle className="w-4 h-4" />
                              <span>Beda (NG)</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`rounded-xl border p-4 space-y-3 ${
                            isDark
                              ? 'bg-slate-950 border-slate-800'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                Inspeksi Mini Selesai: {qcScore}/{QC_ITEMS.length} Tepat
                              </div>
                              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                                Pada tes penuh tersedia mode 45 detik dengan tingkat pengecoh karakter mirip.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={resetQc}
                              className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 shrink-0 select-none ${
                                isDark
                                  ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Ulangi</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: HRD AI */}
                  {activeTab === 'hrd' && (
                    <div className="space-y-4">
                      {/* Call Persona Header */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                              isDark
                                ? 'bg-brand-950 border-brand-700 text-sky-400'
                                : 'bg-brand-50 border-brand-200 text-brand-700'
                            }`}
                          >
                            <Mic className="w-5 h-5" />
                          </div>
                          <div>
                            <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                              Ibu Ratna · HRD Manufaktur
                            </div>
                            <div className={`font-mono text-[10px] ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                              SUARA INDONESIA NATURAL · PERTANYAAN LANJUTAN
                            </div>
                          </div>
                        </div>

                        {/* Sound Wave Visualizer using index.css .wave-bar */}
                        <div className="flex items-center gap-1 h-8 px-2" aria-hidden="true">
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                          <span className="wave-bar w-1 rounded-full bg-brand-500" />
                        </div>
                      </div>

                      {/* Conversational Prompt Bubble */}
                      <div
                        className={`rounded-xl border p-3.5 text-xs sm:text-[13px] leading-relaxed ${
                          isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-200'
                            : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                      >
                        “Tadi kamu cerita pernah mengoordinasi piket bengkel sekolah. Kalau suatu malam mesin bermasalah menjelang pergantian shift, apa yang kamu cek paling awal sebelum lapor ke leader?”
                      </div>

                      {/* Live Rubric Horizontal Bars */}
                      <div className="grid grid-cols-3 gap-2.5 pt-1">
                        {[
                          { label: 'Struktur STAR', pct: '86%', barClass: 'w-[86%] bg-brand-600' },
                          { label: 'Kesiapan Shift', pct: '92%', barClass: 'w-[92%] bg-emerald-500' },
                          { label: 'Sikap Kerja', pct: '88%', barClass: 'w-[88%] bg-amber-500' },
                        ].map((item) => (
                          <div key={item.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[10px] font-semibold">
                              <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>{item.label}</span>
                              <span className={`font-mono ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                {item.pct}
                              </span>
                            </div>
                            <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                              <div className={`h-full rounded-full ${item.barClass}`} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Preview Card Footer */}
                  <div
                    className={`mt-4 pt-3 border-t flex items-center justify-between ${
                      isDark ? 'border-slate-800' : 'border-slate-100'
                    }`}
                  >
                    <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Cuplikan simulasi — hasil penuh tersimpan di rapor akun.
                    </span>
                    <button
                      type="button"
                      onClick={onGoToRegister}
                      className={`text-xs font-bold inline-flex items-center gap-1 shrink-0 transition-colors select-none ${
                        isDark ? 'text-sky-400 hover:text-sky-300' : 'text-brand-600 hover:text-brand-700'
                      }`}
                    >
                      <span>Buka simulasi lengkap gratis</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4-Stage Recruitment Roadmap Section */}
        <section
          className={`border-y py-10 sm:py-14 ${
            isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white/80 border-slate-200'
          }`}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-2xl">
              <div className={`font-mono text-[11px] font-bold uppercase tracking-wider mb-1.5 ${isDark ? 'text-sky-400' : 'text-brand-600'}`}>
                Peta Persiapan Seleksi
              </div>
              <h2 className={`text-xl sm:text-2xl font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Alur Seleksi yang Kamu Latih
              </h2>
              <p className={`text-xs sm:text-sm mt-1.5 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Disusun mengikuti tahapan tes tertulis hingga wawancara HRD yang umum ditemui lulusan SMK saat melamar ke pabrik dan industri besar.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {ROADMAP_STAGES.map((stage) => (
                <div
                  key={stage.number}
                  className={`rounded-2xl border p-5 transition-colors ${
                    isDark
                      ? 'bg-slate-900 border-slate-800 hover:border-slate-700'
                      : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg border shrink-0 ${
                        isDark
                          ? 'bg-slate-950 border-slate-700 text-sky-400'
                          : 'bg-slate-50 border-slate-200 text-brand-700'
                      }`}
                    >
                      {stage.number}
                    </span>
                    <div className="space-y-2.5 min-w-0">
                      <div>
                        <h3 className={`text-sm sm:text-base font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                          {stage.title}
                        </h3>
                        <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {stage.subtitle}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {stage.modules.map((mod) => (
                          <span
                            key={mod}
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-md border ${
                              isDark
                                ? 'bg-slate-950/80 border-slate-800 text-slate-300'
                                : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {mod}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Reference Industry Format Strip */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
          <div
            className={`rounded-2xl border p-5 sm:p-6 ${
              isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-4">
              <h2 className={`font-mono text-xs font-bold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Mengacu Pola Rekrutmen Industri Manufaktur & BUMN
              </h2>
              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Platform latihan mandiri untuk persiapan seleksi kerja — bukan situs rekrutmen resmi perusahaan terkait.
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {TARGET_COMPANIES.map((company) => (
                <span
                  key={company}
                  className={`font-mono text-[11px] font-semibold px-3 py-1.5 rounded-lg border ${
                    isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-300'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {company}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* High-Contrast Dark Blueprint Closing CTA Banner */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            className={`rounded-2xl border p-6 sm:p-8 md:p-10 bg-blueprint-dark text-white relative overflow-hidden ${
              isDark ? 'border-slate-700' : 'border-slate-800 shadow-md'
            }`}
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  Gratis untuk Calon Kandidat & Siswa SMK
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  Siap masuk ruang tes dengan lebih tenang?
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Buat akun dalam hitungan menit, pilih target posisi kerjamu, dan simpan riwayat skor latihan dari hari pertama.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onGoToRegister}
                  className="px-6 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] select-none"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Buat Akun Gratis</span>
                </button>
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="px-5 py-3.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold text-sm flex items-center justify-center gap-1.5 transition-colors select-none"
                >
                  <span>Sudah punya akun? Masuk</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer
        className={`border-t pt-5 pb-24 sm:pb-5 ${
          isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-white/70'
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>
            © {currentYear} <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>SMK - Siap Masuk Kerja</strong>
          </span>
          <span className={`font-mono text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            Simulasikan Seleksi · Tingkatkan Kesiapan
          </span>
        </div>
      </footer>

      {/* Slim Single-Row Mobile Sticky Action Bar */}
      <div
        className={`sm:hidden fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md px-4 py-3 flex items-center gap-2.5 ${
          isDark
            ? 'bg-slate-950/95 border-slate-800'
            : 'bg-white/95 border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]'
        }`}
      >
        <button
          type="button"
          onClick={onGoToLogin}
          className={`px-4 py-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors select-none ${
            isDark
              ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
          }`}
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Masuk</span>
        </button>

        <button
          type="button"
          onClick={onGoToRegister}
          className="flex-1 py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] select-none"
        >
          <UserPlus className="w-4 h-4" />
          <span>Daftar Gratis</span>
        </button>
      </div>
    </div>
  );
};
