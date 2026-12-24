import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Code2,
  Coins,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  GitBranch,
  Globe,
  HelpCircle,
  History,
  Info,
  Lightbulb,
  Loader2,
  Lock,
  Mic,
  PhoneCall,
  Printer,
  QrCode,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useTheme } from '../../utils/theme-context';
import { sounds } from '../../utils/sound-effects';
import {
  RegisteredUser,
  SyPayTransaction,
  checkSyPayTopUpStatus,
  createSyPayTopUpInvoice,
  fetchInterviewTrainingProgress,
  registerIssuedInterviewCertificate,
  saveInterviewTrainingProgress,
} from '../../utils/auth-storage';
import { TargetRole } from '../../types';
import {
  INTERVIEW_TRAINING_BENEFITS,
  INTERVIEW_TRAINING_FAQS,
  INTERVIEW_TRAINING_MODULES,
  INTERVIEW_TRAINING_REVIEWS,
  INTERVIEW_TRAINING_STEPS,
  INTERVIEW_TRAINING_TIPS,
  TOTAL_TRAINING_LESSONS,
  TrainingModule,
} from '../../data/interview-training-data';
import {
  buildInterviewCertificateHtml,
  downloadInterviewCertificatePdf,
  generateCertVerifyQrDataUrl,
  buildInterviewCertNumber,
  getInterviewCertGradeLabel,
  printInterviewCertificateVectorPdf,
} from '../../utils/interview-certificate-generator';

export interface HubSessionSummary {
  id: string;
  completedAt: string;
  targetRole: TargetRole;
  recruiterPersona: string;
  score: number;
  totalQuestions: number;
  evaluation?: {
    totalAcceptanceProbability: number;
    relevanceScore: number;
    articulationScore: number;
    etiquetteScore: number;
    jobFitScore: number;
  };
}

interface InterviewTrainingHubProps {
  activeUser: RegisteredUser | null;
  targetRole: TargetRole;
  isAdmin?: boolean;
  tokenBalance: number;
  sessions: HubSessionSummary[];
  onStartSimulation: () => void;
  onOpenTopUp: () => void;
  onOpenHistory: () => void;
  onReviewSession: (session: HubSessionSummary) => void;
  onOpenTests?: () => void;
}

type HubTab = 'modules' | 'about' | 'how_it_works' | 'tips';

const SYPAY_METHODS = [
  { id: 'QRIS', label: 'QRIS', sublabel: 'QRIS (GoPay/DANA/OVO/m-Banking)' },
  { id: 'VA_BCA', label: 'VA BCA', sublabel: 'Virtual Account BCA' },
  { id: 'VA_BRI', label: 'VA BRI', sublabel: 'Virtual Account BRI' },
  { id: 'VA_MANDIRI', label: 'VA Mandiri', sublabel: 'Virtual Account Mandiri' },
  { id: 'VA_BNI', label: 'VA BNI', sublabel: 'Virtual Account BNI' },
] as const;

const ROLE_LABELS: Record<TargetRole, string> = {
  operator: 'Operator Produksi / Assembling',
  qc: 'Staff Quality Control (QC)',
  maintenance: 'Teknisi Maintenance / Mesin',
  logistics: 'Logistik & Gudang / WH',
};

function renderModuleIcon(iconKey: TrainingModule['iconKey'], className = 'w-5 h-5') {
  switch (iconKey) {
    case 'prep':
      return <ClipboardCheck className={className} />;
    case 'hr':
      return <Users className={className} />;
    case 'behavioral':
      return <GitBranch className={className} />;
    case 'technical':
      return <Code2 className={className} />;
    case 'english':
      return <Globe className={className} />;
    case 'simulation':
      return <Bot className={className} />;
  }
}

export const InterviewTrainingHub: React.FC<InterviewTrainingHubProps> = ({
  activeUser,
  targetRole,
  isAdmin = false,
  tokenBalance,
  sessions,
  onStartSimulation,
  onOpenTopUp,
  onOpenHistory,
  onReviewSession,
  onOpenTests,
}) => {
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState<HubTab>('modules');
  const [expandedModuleId, setExpandedModuleId] = useState<string>('mod-1-prep');
  const [openLessonIds, setOpenLessonIds] = useState<string[]>(['m1-l1']);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [reviewIndex, setReviewIndex] = useState<number>(0);

  // Certificate & SyPay State
  const [isCertUnlocked, setIsCertUnlocked] = useState<boolean>(() =>
    Boolean(isAdmin || activeUser?.isAdmin || activeUser?.interviewCertUnlocked)
  );
  const [isCertModalOpen, setIsCertModalOpen] = useState<boolean>(false);
  const [certQrDataUrl, setCertQrDataUrl] = useState<string>('');
  const [selectedPayMethod, setSelectedPayMethod] = useState<string>('QRIS');
  const [activePayTx, setActivePayTx] = useState<SyPayTransaction | null>(null);
  const [isCreatingInvoice, setIsCreatingInvoice] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);
  const [payErrorNotice, setPayErrorNotice] = useState<string | null>(null);
  const [paySuccessNotice, setPaySuccessNotice] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [copiedVa, setCopiedVa] = useState<boolean>(false);
  const celebratedPayRefs = useRef<Set<string>>(new Set());

  // Responsive Certificate A4 Landscape preview scaling
  const certFrameContainerRef = useRef<HTMLDivElement | null>(null);
  const [certFrameWidth, setCertFrameWidth] = useState<number>(520);

  useEffect(() => {
    if (!isCertModalOpen) return;
    const el = certFrameContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setCertFrameWidth(el.clientWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isCertModalOpen]);

  const certScale = Math.min(1, Math.max(0.24, (certFrameWidth - 4) / 1122));

  // Best & Latest Simulation Metrics
  const latestSession = sessions[0] || null;
  const bestSession = useMemo(() => {
    if (sessions.length === 0) return null;
    return sessions.reduce((best, cur) => ((cur.score ?? 0) > (best.score ?? 0) ? cur : best), sessions[0]);
  }, [sessions]);

  const fallbackStoredScore = typeof activeUser?.interviewScore === 'number' ? activeUser.interviewScore : 0;
  const bestScore = Math.max(bestSession?.score ?? 0, fallbackStoredScore);
  const certQualified = bestScore >= 75 || isAdmin;

  // Fetch module progress + certificate unlock status from MySQL on mount
  useEffect(() => {
    if (!activeUser?.id) return;
    let mounted = true;
    fetchInterviewTrainingProgress(activeUser.id).then((res) => {
      if (!mounted) return;
      setCompletedLessonIds(res.completedLessonIds);
      setIsCertUnlocked(Boolean(isAdmin || activeUser.isAdmin || res.interviewCertUnlocked));
    });

    try {
      const pendingCertRef = sessionStorage.getItem('siapkerja_pending_cert_ref');
      if (pendingCertRef) {
        setIsCertModalOpen(true);
        verifyCertPaymentStatus(pendingCertRef);
      }
    } catch (_) {}

    return () => {
      mounted = false;
    };
  }, [activeUser?.id]);

  // Generate QR & register official certificate record in MySQL when modal opens
  useEffect(() => {
    if (!isCertModalOpen) return;
    const scoreForCert = Math.max(bestScore, isAdmin ? 88 : 0);
    const certRole = bestSession?.targetRole || targetRole;
    const certNo = buildInterviewCertNumber(activeUser, scoreForCert);
    let active = true;
    generateCertVerifyQrDataUrl(certNo).then((url) => {
      if (active && url) setCertQrDataUrl(url);
    });
    if (activeUser?.id && (bestScore >= 75 || isAdmin)) {
      registerIssuedInterviewCertificate({
        userId: activeUser.id,
        certNumber: certNo,
        targetRole: certRole,
        score: scoreForCert,
        gradeLabel: getInterviewCertGradeLabel(scoreForCert),
        rubric: bestSession?.evaluation || null,
        recruiterPersona: bestSession?.recruiterPersona || 'Panel HRD AI',
        completedAt: bestSession?.completedAt,
      }).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [isCertModalOpen, activeUser?.id, bestScore, bestSession?.id, targetRole, isAdmin]);

  // Auto-poll SyPay PENDING invoice every 4s
  useEffect(() => {
    if (!isCertModalOpen || !activePayTx || activePayTx.status !== 'PENDING') return;
    const timer = window.setInterval(() => {
      verifyCertPaymentStatus(activePayTx.externalRef, true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isCertModalOpen, activePayTx?.externalRef, activePayTx?.status]);

  const verifyCertPaymentStatus = async (externalRef: string, silent = false) => {
    if (!externalRef) return;
    if (!silent) {
      setIsCheckingStatus(true);
      setPayErrorNotice(null);
    }
    try {
      const res = await checkSyPayTopUpStatus(externalRef, activeUser?.id);
      if (res.success && res.transaction) {
        setActivePayTx(res.transaction);
        if (res.status === 'PAID' || res.interviewCertUnlocked) {
          setIsCertUnlocked(true);
          try {
            sessionStorage.removeItem('siapkerja_pending_cert_ref');
          } catch (_) {}
          if (!celebratedPayRefs.current.has(externalRef)) {
            celebratedPayRefs.current.add(externalRef);
            sounds.playCorrect();
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
          }
          setPaySuccessNotice('Pembayaran lunas! Sertifikat AI Interview resmi kini siap diunduh tanpa watermark.');
        } else if (res.status === 'EXPIRED' || res.status === 'FAILED') {
          try {
            sessionStorage.removeItem('siapkerja_pending_cert_ref');
          } catch (_) {}
          setPayErrorNotice(`Tagihan ${res.transaction.invoiceId || externalRef} telah kedaluwarsa. Silakan buat tagihan baru.`);
        }
      } else if (!silent && res.message) {
        setPayErrorNotice(res.message);
      }
    } finally {
      if (!silent) setIsCheckingStatus(false);
    }
  };

  const handleStartCertCheckout = async () => {
    if (!activeUser?.id) {
      setPayErrorNotice('Sesi login tidak ditemukan. Silakan login ulang.');
      return;
    }
    sounds.playClick();
    setIsCreatingInvoice(true);
    setPayErrorNotice(null);
    setPaySuccessNotice(null);

    const res = await createSyPayTopUpInvoice({
      userId: activeUser.id,
      packageId: 'pkg_interview_cert',
      paymentMethod: selectedPayMethod,
    });

    setIsCreatingInvoice(false);

    if (res.alreadyUnlocked || res.interviewCertUnlocked) {
      setIsCertUnlocked(true);
      setPaySuccessNotice('Akses unduh Sertifikat Resmi sudah aktif pada akun Anda!');
      return;
    }

    if (!res.success || !res.transaction) {
      sounds.playWrong();
      setPayErrorNotice(res.message || 'Gagal membuat tagihan sertifikat.');
      return;
    }

    const tx = res.transaction;
    setActivePayTx(tx);
    try {
      sessionStorage.setItem('siapkerja_pending_cert_ref', tx.externalRef);
    } catch (_) {}

    if (tx.paymentUrl) {
      try {
        window.open(tx.paymentUrl, '_blank', 'noopener,noreferrer');
      } catch (_) {}
    }
  };

  const toggleLessonComplete = (lessonId: string) => {
    sounds.playClick();
    setCompletedLessonIds((prev) => {
      const next = prev.includes(lessonId) ? prev.filter((id) => id !== lessonId) : [...prev, lessonId];
      if (activeUser?.id) {
        saveInterviewTrainingProgress(activeUser.id, next);
      }
      return next;
    });
  };

  const markLessonCompleteAndAdvance = (lessonId: string) => {
    sounds.playCorrect();
    setCompletedLessonIds((prev) => {
      const next = prev.includes(lessonId) ? prev : [...prev, lessonId];
      if (activeUser?.id) {
        saveInterviewTrainingProgress(activeUser.id, next);
      }
      return next;
    });
    setOpenLessonIds((prev) => prev.filter((id) => id !== lessonId));
  };

  const toggleLessonRead = (lessonId: string) => {
    sounds.playClick();
    setOpenLessonIds((prev) =>
      prev.includes(lessonId) ? prev.filter((id) => id !== lessonId) : [...prev, lessonId]
    );
  };

  const completedCount = completedLessonIds.length;
  const remainingCount = Math.max(0, TOTAL_TRAINING_LESSONS - completedCount);
  const progressPercent = Math.round((completedCount / Math.max(1, TOTAL_TRAINING_LESSONS)) * 100);

  const certificateDataPayload = useMemo(
    () => ({
      user: activeUser,
      targetRole: bestSession?.targetRole || targetRole,
      bestScore: Math.max(bestScore, isAdmin ? 88 : 0),
      completedAt: bestSession?.completedAt,
      recruiterPersona: bestSession?.recruiterPersona,
      rubric: bestSession?.evaluation,
    }),
    [activeUser, bestSession, targetRole, bestScore, isAdmin]
  );

  const certPreviewHtml = useMemo(
    () =>
      buildInterviewCertificateHtml(certificateDataPayload, {
        watermark: !isCertUnlocked,
        qrDataUrl: certQrDataUrl,
      }),
    [certificateDataPayload, isCertUnlocked, certQrDataUrl]
  );

  const cardBg = isDark
    ? 'bg-slate-900 border-slate-800 text-white'
    : 'bg-white border-slate-200 text-slate-900 shadow-xs';

  const donutRadius = 26;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset = donutCircumference - (progressPercent / 100) * donutCircumference;

  return (
    <div className={`w-full max-w-6xl mx-auto space-y-5 pb-20 ${isDark ? 'text-white' : 'text-slate-900'}`}>
      {/* =================================================================== */}
      {/* HERO BANNER                                                          */}
      {/* =================================================================== */}
      <div
        className={`rounded-3xl p-5 sm:p-7 border relative overflow-hidden ${
          isDark
            ? 'bg-gradient-to-br from-brand-900 via-indigo-950 to-slate-900 border-brand-700/50 text-white'
            : 'bg-gradient-to-r from-brand-700 via-blue-700 to-indigo-800 border-brand-600 text-white shadow-lg shadow-brand-600/15'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center relative z-10">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-white">
                <BookOpen className="w-3 h-3" />
                <span>PELATIHAN · SMK SIAP MASUK KERJA</span>
              </span>
              {isAdmin && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-amber-400 text-slate-950">
                  <ShieldCheck className="w-3 h-3" /> Mode Admin
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
              <span>AI Interview</span>
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 leading-relaxed max-w-xl">
              Pelajari 6 modul strategi wawancara industri secara gratis lalu uji kemampuanmu lewat simulasi suara AI HRD real-time dengan feedback instan per jawaban.
            </p>

            {/* Capability Badges */}
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { icon: Radio, label: 'AI Real-time' },
                { icon: Sparkles, label: 'Feedback Instan' },
                { icon: Mic, label: 'Simulasi Nyata' },
                { icon: Award, label: '30 Materi Gratis' },
              ].map((pill) => {
                const Icon = pill.icon;
                return (
                  <span
                    key={pill.label}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] font-bold text-white"
                  >
                    <Icon className="w-3.5 h-3.5 text-amber-300" />
                    <span>{pill.label}</span>
                  </span>
                );
              })}
            </div>

            {/* Credit Pill & Top Up + Direct CTA */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartSimulation();
                }}
                className="px-4 py-2.5 rounded-xl bg-white text-brand-700 hover:bg-blue-50 font-black text-xs inline-flex items-center gap-2 shadow-md transition-all"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Mulai Simulasi AI Interview</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="flex items-center gap-2 bg-black/25 backdrop-blur-sm border border-white/15 rounded-xl px-3 py-1.5">
                <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="text-[11px] leading-tight">
                  <span className="text-blue-200 block text-[9px] font-bold uppercase">Kredit Simulasi</span>
                  <strong className="text-amber-300 font-black">{tokenBalance} Sesi</strong>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onOpenTopUp();
                  }}
                  className="ml-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-black inline-flex items-center gap-1"
                >
                  <Zap className="w-3 h-3 fill-current" />
                  <span>Top Up</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Stylized Mockup Live Call Preview Card */}
          <div className="lg:col-span-5">
            <div className="bg-slate-950/75 border border-white/15 rounded-2xl p-3.5 shadow-xl backdrop-blur-md space-y-3">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-300">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-white">
                  <Bot className="w-3.5 h-3.5 text-sky-400" />
                  <span>AI HRD · Panel Industri</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 font-mono text-emerald-300">
                  <Clock className="w-3 h-3" /> 05:32
                </span>
              </div>

              <div className="h-28 rounded-xl bg-gradient-to-b from-slate-900 to-slate-950 border border-white/10 flex flex-col items-center justify-center gap-2 relative overflow-hidden">
                <div className="w-12 h-12 rounded-full bg-brand-600/30 border-2 border-brand-400 flex items-center justify-center shadow-lg shadow-brand-500/30">
                  <Bot className="w-6 h-6 text-sky-300" />
                </div>
                <div className="flex items-end gap-1 h-4" aria-hidden="true">
                  <span className="w-1 h-2 bg-sky-400 rounded-full animate-pulse" />
                  <span className="w-1 h-4 bg-sky-300 rounded-full animate-pulse" />
                  <span className="w-1 h-3 bg-sky-400 rounded-full animate-pulse" />
                  <span className="w-1 h-4 bg-brand-400 rounded-full animate-pulse" />
                  <span className="w-1 h-2 bg-sky-400 rounded-full animate-pulse" />
                </div>
                <span className="text-[10px] font-semibold text-slate-300">
                  "Ceritakan pengalaman PKL Anda terkait standar K3 &amp; 5R..."
                </span>
              </div>

              <div className="flex items-center justify-center gap-2.5">
                {[Mic, Volume2, PhoneCall, Briefcase].map((Ico, i) => (
                  <div
                    key={i}
                    className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                      i === 2
                        ? 'bg-rose-600 border-rose-400 text-white'
                        : 'bg-white/10 border-white/15 text-slate-200'
                    }`}
                  >
                    <Ico className="w-3.5 h-3.5" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MAIN 2-COLUMN WORKSPACE                                              */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (8 cols): 4 Tabs + Curriculum + Benefits + Reviews + FAQ */}
        <div className="lg:col-span-8 space-y-5">
          {/* 4 Navigation Tabs */}
          <div className={`rounded-2xl border p-1.5 grid grid-cols-4 gap-1 ${cardBg}`}>
            {(
              [
                { id: 'modules', label: 'Modul Pelatihan', icon: BookOpen },
                { id: 'about', label: 'Tentang', icon: Info },
                { id: 'how_it_works', label: 'Cara Kerja', icon: GitBranch },
                { id: 'tips', label: 'Tips & Persiapan', icon: Lightbulb },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTab(t.id);
                  }}
                  className={`py-2 px-1.5 sm:px-3 rounded-xl text-[10px] sm:text-xs font-bold flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all text-center ${
                    active
                      ? 'bg-brand-600 text-white shadow-xs'
                      : isDark
                      ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="leading-tight line-clamp-1">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: MODUL PELATIHAN (6 MODUL / 30 MATERI GRATIS) */}
          {activeTab === 'modules' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <div>
                  <h2 className="text-base font-black">Modul Pelatihan AI Interview</h2>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Semua 6 modul (30 materi) gratis dipelajari sebelum simulasi suara real-time.
                  </p>
                </div>
                <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/25 shrink-0">
                  100% Gratis
                </span>
              </div>

              {INTERVIEW_TRAINING_MODULES.map((mod) => {
                const isExpanded = expandedModuleId === mod.id;
                const modCompleted = mod.lessons.filter((l) => completedLessonIds.includes(l.id)).length;
                const modPct = Math.round((modCompleted / mod.lessons.length) * 100);

                return (
                  <div
                    key={mod.id}
                    className={`rounded-2xl border overflow-hidden transition-all ${
                      isExpanded
                        ? isDark
                          ? 'bg-slate-900 border-brand-500/60 ring-1 ring-brand-500/20'
                          : 'bg-white border-brand-500 ring-1 ring-brand-500/15 shadow-sm'
                        : cardBg
                    }`}
                  >
                    {/* Module Header Row */}
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setExpandedModuleId(isExpanded ? '' : mod.id);
                      }}
                      className="w-full p-4 flex items-center justify-between gap-3 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${
                            modPct === 100
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : isDark
                              ? 'bg-slate-800 text-brand-400'
                              : 'bg-brand-50 text-brand-600'
                          }`}
                        >
                          {mod.order}
                        </span>
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isDark ? 'bg-brand-500/15 text-brand-400' : 'bg-brand-50 text-brand-600'
                          }`}
                        >
                          {renderModuleIcon(mod.iconKey, 'w-5 h-5')}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-extrabold">{mod.title}</span>
                            {mod.badge && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-500">
                                {mod.badge}
                              </span>
                            )}
                          </div>
                          <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {mod.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right hidden sm:block">
                          <div className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {mod.unitLabel}
                          </div>
                          <div className="text-xs font-black text-brand-500">{modPct}%</div>
                          <div className={`w-16 h-1.5 rounded-full mt-1 overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                            <div
                              className="h-full bg-brand-600 rounded-full transition-all"
                              style={{ width: `${modPct}%` }}
                            />
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </div>
                    </button>

                    {/* Expanded Lessons Accordion */}
                    {isExpanded && (
                      <div
                        className={`border-t px-3 sm:px-4 py-3 space-y-2.5 ${
                          isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-100 bg-slate-50/50'
                        }`}
                      >
                        {mod.lessons.map((lesson) => {
                          const isDone = completedLessonIds.includes(lesson.id);
                          const isReading = openLessonIds.includes(lesson.id);
                          return (
                            <div
                              key={lesson.id}
                              className={`rounded-xl border transition-colors ${
                                isReading
                                  ? isDark
                                    ? 'bg-slate-900 border-brand-500/40'
                                    : 'bg-white border-brand-200 shadow-xs'
                                  : isDark
                                  ? 'bg-slate-900/70 border-slate-800'
                                  : 'bg-white border-slate-200/80'
                              }`}
                            >
                              <div className="p-3 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => toggleLessonComplete(lesson.id)}
                                    title={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
                                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                                      isDone
                                        ? 'bg-emerald-500 border-emerald-500 text-white'
                                        : isDark
                                        ? 'border-slate-700 hover:border-brand-400'
                                        : 'border-slate-300 hover:border-brand-500'
                                    }`}
                                  >
                                    {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </button>

                                  <div className="min-w-0">
                                    <div
                                      className={`text-xs sm:text-[13px] font-bold ${
                                        isDone ? (isDark ? 'text-emerald-300' : 'text-emerald-800') : ''
                                      }`}
                                    >
                                      {lesson.title}
                                    </div>
                                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                                      <span>{lesson.duration}</span>
                                      {lesson.isPreview && (
                                        <>
                                          <span>·</span>
                                          <span className="text-brand-500 font-semibold">Preview</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => toggleLessonRead(lesson.id)}
                                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 transition-colors ${
                                    isReading
                                      ? isDark
                                        ? 'bg-brand-500/15 text-brand-400'
                                        : 'bg-brand-50 text-brand-700'
                                      : 'text-brand-500 hover:bg-brand-500/10'
                                  }`}
                                >
                                  {isReading ? 'Tutup materi' : 'Baca materi'}
                                </button>
                              </div>

                              {isReading && (
                                <div className="px-3 pb-3 sm:px-4 sm:pb-4">
                                  <div
                                    className={`rounded-xl border p-3.5 sm:p-4 space-y-2.5 text-xs sm:text-[13px] leading-relaxed ${
                                      isDark
                                        ? 'bg-slate-950 border-slate-800 text-slate-300'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                    }`}
                                  >
                                    {lesson.paragraphs.map((p, idx) => (
                                      <p key={idx}>{p}</p>
                                    ))}
                                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 dark:border-slate-800">
                                      <button
                                        type="button"
                                        onClick={() => markLessonCompleteAndAdvance(lesson.id)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>{isDone ? 'Materi Sudah Selesai ✓' : 'Tandai Selesai Dipelajari'}</span>
                                      </button>
                                      {mod.order === 6 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            sounds.playClick();
                                            onStartSimulation();
                                          }}
                                          className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                                        >
                                          <PhoneCall className="w-3 h-3" />
                                          <span>Coba Simulasi Sekarang</span>
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Bottom Full-Width Simulator CTA */}
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartSimulation();
                }}
                className="w-full py-3.5 px-5 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-brand-600/20 transition-all"
              >
                <Mic className="w-4 h-4" />
                <span>Mulai Simulasi AI Interview</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 2: TENTANG */}
          {activeTab === 'about' && (
            <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <h2 className="text-base font-black">Tentang Pelatihan AI Interview</h2>
              <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                <strong>AI Interview SMK - Siap Masuk Kerja</strong> menggabungkan pembelajaran materi wawancara industri yang terstruktur dengan simulasi panggilan suara real-time berbasis kecerdasan buatan. AI HRD akan mengajukan pertanyaan adaptif yang menyambung langsung dari jawabanmu — layaknya pewawancara HRD pabrik otomotif, manufaktur, maupun BUMN sungguhan.
              </p>
              <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                Setiap sesi simulasi langsung dinilai pada aspek relevansi jawaban, artikulasi komunikasi, etika sikap kerja, serta kesesuaian posisi target — lengkap dengan contoh jawaban yang lebih baik hingga kesempatan memperoleh <strong>Sertifikat Kelulusan AI Interview</strong> bila skormu mencapai ≥ 75.
              </p>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveTab('modules');
                }}
                className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>Lihat 6 Modul Pelatihan (Gratis)</span>
              </button>
            </div>
          )}

          {/* TAB 3: CARA KERJA */}
          {activeTab === 'how_it_works' && (
            <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <h2 className="text-base font-black">Cara Kerja Simulasi AI Interview</h2>
              <div className="space-y-3.5">
                {INTERVIEW_TRAINING_STEPS.map((st) => (
                  <div key={st.num} className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full bg-brand-600 text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                      {st.num}
                    </div>
                    <div>
                      <h3 className="text-xs sm:text-sm font-extrabold">{st.title}</h3>
                      <p className={`text-xs mt-0.5 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {st.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartSimulation();
                }}
                className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2"
              >
                <Mic className="w-4 h-4" />
                <span>Mulai Simulasi Sekarang</span>
              </button>
            </div>
          )}

          {/* TAB 4: TIPS & PERSIAPAN */}
          {activeTab === 'tips' && (
            <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
              <h2 className="text-base font-black">Tips &amp; Persiapan Sebelum Mulai</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {INTERVIEW_TRAINING_TIPS.map((tip) => (
                  <div
                    key={tip.id}
                    className={`p-3.5 rounded-xl border space-y-1 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200/80'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-extrabold flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                      <span>{tip.title}</span>
                    </div>
                    <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {tip.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KEUNGGULAN PELATIHAN AI INTERVIEW */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
            <h3 className="text-sm font-black">Keunggulan Pelatihan AI Interview</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {INTERVIEW_TRAINING_BENEFITS.map((b) => (
                <div
                  key={b.id}
                  className={`p-3 rounded-xl border space-y-1.5 ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50/80 border-slate-200/70'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      b.color === 'sky'
                        ? 'bg-sky-500/15 text-sky-500'
                        : b.color === 'amber'
                        ? 'bg-amber-500/15 text-amber-500'
                        : b.color === 'emerald'
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-purple-500/15 text-purple-500'
                    }`}
                  >
                    {b.id === 'realtime' && <Radio className="w-4 h-4" />}
                    {b.id === 'feedback' && <Zap className="w-4 h-4" />}
                    {b.id === 'analysis' && <TrendingUp className="w-4 h-4" />}
                    {b.id === 'confidence' && <ShieldCheck className="w-4 h-4" />}
                  </div>
                  <div className="text-xs font-extrabold">{b.title}</div>
                  <p className={`text-[11px] leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {b.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* ULASAN PESERTA & FAQ */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Ulasan Peserta */}
            <div className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-3 ${cardBg}`}>
              <div className="space-y-3">
                <h3 className="text-sm font-black">Ulasan Peserta</h3>
                {(() => {
                  const rev = INTERVIEW_TRAINING_REVIEWS[reviewIndex % INTERVIEW_TRAINING_REVIEWS.length];
                  return (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-brand-600/15 text-brand-500 font-black text-xs flex items-center justify-center shrink-0">
                          {rev.initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{rev.name}</div>
                          <div className={`text-[10px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {rev.role}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: rev.rating }).map((_, idx) => (
                          <Star key={idx} className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        ))}
                      </div>
                      <p className={`text-xs italic leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                        {rev.quote}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setReviewIndex((i) => (i - 1 + INTERVIEW_TRAINING_REVIEWS.length) % INTERVIEW_TRAINING_REVIEWS.length)
                  }
                  className={`p-1.5 rounded-lg border ${isDark ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Ulasan sebelumnya"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <div className="flex items-center gap-1.5">
                  {INTERVIEW_TRAINING_REVIEWS.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setReviewIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === reviewIndex ? 'w-4 bg-brand-600' : 'w-1.5 bg-slate-400/40'
                      }`}
                      aria-label={`Ulasan ${idx + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setReviewIndex((i) => (i + 1) % INTERVIEW_TRAINING_REVIEWS.length)}
                  className={`p-1.5 rounded-lg border ${isDark ? 'border-slate-800 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Ulasan berikutnya"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* FAQ Accordion */}
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-2.5 ${cardBg}`}>
              <h3 className="text-sm font-black flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-brand-500" />
                <span>FAQ</span>
              </h3>
              <div className="space-y-1.5">
                {INTERVIEW_TRAINING_FAQS.map((faq, idx) => {
                  const open = openFaqIndex === idx;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border ${
                        isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200/80 bg-slate-50/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setOpenFaqIndex(open ? null : idx);
                        }}
                        className="w-full p-2.5 text-left flex items-center justify-between gap-2 text-xs font-bold"
                      >
                        <span>{faq.q}</span>
                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div className={`px-2.5 pb-2.5 text-[11px] leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDEBAR (4 cols): Progress + Latest AI Score + History + Certificate + Tryout Promo */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Card 1: Progress Belajarmu */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardBg}`}>
            <h3 className="text-sm font-black">Progress Belajarmu</h3>
            <div className="flex items-center gap-4">
              <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r={donutRadius}
                    fill="none"
                    stroke={isDark ? '#1e293b' : '#e2e8f0'}
                    strokeWidth="6"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={donutRadius}
                    fill="none"
                    stroke="#0270c7"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={donutOffset}
                  />
                </svg>
                <span className="absolute text-xs font-black">{progressPercent}%</span>
              </div>
              <div>
                <div className="text-xs font-extrabold">Total Progress</div>
                <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {completedCount} dari {TOTAL_TRAINING_LESSONS} Materi
                </div>
              </div>
            </div>

            <div className={`h-px ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`} />

            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-base font-black text-emerald-500">{completedCount}</div>
                <div className="text-[10px] text-slate-400 font-semibold leading-tight">Materi Selesai</div>
              </div>
              <div>
                <div className="text-base font-black">{remainingCount}</div>
                <div className="text-[10px] text-slate-400 font-semibold leading-tight">Materi Tersisa</div>
              </div>
              <div>
                <div className="text-base font-black text-brand-500">{sessions.length}</div>
                <div className="text-[10px] text-slate-400 font-semibold leading-tight">Simulasi</div>
              </div>
            </div>
          </div>

          {/* Card 2: AI Score Terbaru */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">AI Score Terbaru</h3>
              {latestSession && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-brand-600/15 text-brand-500">
                  {ROLE_LABELS[latestSession.targetRole]?.split(' ')[0]}
                </span>
              )}
            </div>

            {latestSession ? (
              <div className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-brand-500">{latestSession.score}</span>
                  <span className="text-xs text-slate-400 font-bold">/ 100 · {latestSession.recruiterPersona}</span>
                </div>
                {latestSession.evaluation && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className={`px-2.5 py-1.5 rounded-lg ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
                      Relevansi: <strong>{latestSession.evaluation.relevanceScore}%</strong>
                    </div>
                    <div className={`px-2.5 py-1.5 rounded-lg ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
                      Artikulasi: <strong>{latestSession.evaluation.articulationScore}%</strong>
                    </div>
                    <div className={`px-2.5 py-1.5 rounded-lg ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
                      Etika: <strong>{latestSession.evaluation.etiquetteScore}%</strong>
                    </div>
                    <div className={`px-2.5 py-1.5 rounded-lg ${isDark ? 'bg-slate-950' : 'bg-slate-50'}`}>
                      Kesiapan: <strong>{latestSession.evaluation.jobFitScore}%</strong>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Belum ada skor. Selesaikan satu simulasi untuk melihat penilaian AI per aspek.
              </p>
            )}
          </div>

          {/* Card 3: Riwayat Simulasi */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black">Riwayat Simulasi</h3>
              {sessions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onOpenHistory();
                  }}
                  className="text-[11px] font-bold text-brand-500 hover:underline inline-flex items-center gap-1"
                >
                  <History className="w-3 h-3" />
                  <span>Semua ({sessions.length})</span>
                </button>
              )}
            </div>

            {sessions.length === 0 ? (
              <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Belum ada simulasi selesai. Selesaikan satu sesi untuk melihat laporannya di sini.
              </p>
            ) : (
              <div className="space-y-2">
                {sessions.slice(0, 3).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      onReviewSession(s);
                    }}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                      isDark ? 'bg-slate-950 border-slate-800 hover:border-brand-500/50' : 'bg-slate-50 border-slate-200 hover:border-brand-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{ROLE_LABELS[s.targetRole] || s.targetRole}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {s.recruiterPersona} · {new Date(s.completedAt).toLocaleDateString('id-ID')}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-lg shrink-0 ${
                        s.score >= 75 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'
                      }`}
                    >
                      {s.score}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onStartSimulation();
              }}
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-colors ${
                isDark
                  ? 'border-slate-700 bg-slate-950 hover:bg-slate-800 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-800'
              }`}
            >
              Mulai Simulasi Baru
            </button>
          </div>

          {/* Card 4: Sertifikat AI Interview (Skor >= 75, Download PDF Rp 10.000) */}
          <div className={`rounded-2xl border p-4 sm:p-5 space-y-3 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-black">Sertifikat</h3>
              {certQualified && (
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                  Skor ≥ 75 Terpenuhi
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  certQualified
                    ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                    : isDark
                    ? 'bg-slate-800 text-slate-500'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">Sertifikat AI Interview</div>
                <div className="text-[11px] text-slate-400">
                  {certQualified
                    ? `Skor terbaikmu: ${Math.max(bestScore, isAdmin ? 88 : 0)}/100 · Siap terbit`
                    : 'Terbuka bila skor ≥ 75 (unduh PDF Rp 10.000)'}
                </div>
              </div>
            </div>

            {certQualified ? (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsCertModalOpen(true);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Award className="w-4 h-4" />
                <span>
                  {isCertUnlocked ? 'Buka & Unduh Sertifikat Resmi' : 'Lihat Pratinjau & Unduh (Rp 10.000)'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onStartSimulation();
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Mulai Simulasi</span>
              </button>
            )}
          </div>

          {/* Card 5: Promo Lanjut Tryout Psikotes & CAT */}
          {onOpenTests && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenTests();
              }}
              className="w-full text-left rounded-2xl p-4 bg-gradient-to-r from-brand-700 to-indigo-800 hover:from-brand-600 hover:to-indigo-700 text-white shadow-md flex items-center justify-between gap-3 transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black truncate">Tryout Psikotes &amp; CAT Industri</div>
                  <div className="text-[11px] text-blue-100 line-clamp-2">
                    Lanjut latihan Kraepelin, QC, Mekanika &amp; Penalaran pabrik.
                  </div>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          )}
        </aside>
      </div>

      {/* =================================================================== */}
      {/* MODAL PRATINJAU & PEMBAYARAN SERTIFIKAT AI INTERVIEW (RP 10.000)    */}
      {/* =================================================================== */}
      {isCertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
          <div
            className={`w-full max-w-3xl border rounded-3xl p-4 sm:p-6 shadow-2xl relative space-y-4 my-auto max-h-[94dvh] overflow-y-auto ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500">
                  Sertifikat Kelulusan AI Interview · Skor {certificateDataPayload.bestScore}/100
                </span>
                <h3 className="text-base sm:text-lg font-black mt-1">
                  {isCertUnlocked ? 'Sertifikat Resmi Siap Diunduh' : 'Pratinjau Sertifikat & Aktivasi Unduh PDF'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCertModalOpen(false)}
                className="p-2 rounded-xl hover:bg-slate-500/10 text-slate-400"
                aria-label="Tutup modal sertifikat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Scaled Landscape A4 Preview */}
            <div
              ref={certFrameContainerRef}
              className={`rounded-2xl border p-2 overflow-hidden ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
              }`}
            >
              <div
                className="mx-auto bg-white rounded-xl shadow-md overflow-hidden"
                style={{
                  width: `${Math.round(1122 * certScale)}px`,
                  height: `${Math.round(793 * certScale)}px`,
                }}
              >
                <iframe
                  title="Pratinjau Sertifikat AI Interview"
                  srcDoc={certPreviewHtml}
                  className="border-0 bg-white origin-top-left pointer-events-none"
                  style={{
                    width: '1122px',
                    height: '793px',
                    transform: `scale(${certScale})`,
                  }}
                />
              </div>
            </div>

            {payErrorNotice && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400 font-semibold">
                {payErrorNotice}
              </div>
            )}

            {paySuccessNotice && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 font-semibold">
                {paySuccessNotice}
              </div>
            )}

            {isCertUnlocked ? (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-emerald-500 font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Akses unduh Sertifikat Resmi aktif tanpa watermark.</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isExportingPdf}
                    onClick={async () => {
                      sounds.playClick();
                      setIsExportingPdf(true);
                      try {
                        const certNo = buildInterviewCertNumber(activeUser, certificateDataPayload.bestScore);
                        if (activeUser?.id) {
                          await registerIssuedInterviewCertificate({
                            userId: activeUser.id,
                            certNumber: certNo,
                            targetRole: certificateDataPayload.targetRole,
                            score: certificateDataPayload.bestScore,
                            gradeLabel: getInterviewCertGradeLabel(certificateDataPayload.bestScore),
                            rubric: certificateDataPayload.rubric || null,
                            recruiterPersona: certificateDataPayload.recruiterPersona || 'Panel HRD AI',
                            completedAt: certificateDataPayload.completedAt,
                          });
                        }
                        await downloadInterviewCertificatePdf(certificateDataPayload);
                        sounds.playCorrect();
                      } finally {
                        setIsExportingPdf(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-black inline-flex items-center gap-1.5"
                  >
                    {isExportingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    <span>Unduh Sertifikat PDF HD</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      printInterviewCertificateVectorPdf(certificateDataPayload);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    <Printer className="w-4 h-4" />
                    <span>PDF Vektor / Cetak</span>
                  </button>
                </div>
              </div>
            ) : activePayTx && activePayTx.status === 'PENDING' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className={`p-3.5 rounded-2xl border space-y-2 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-500">Menunggu Pembayaran (Rp 10.000)</span>
                    <span className="font-mono text-[11px]">{activePayTx.invoiceId}</span>
                  </div>
                  {activePayTx.vaNumber && (
                    <div className="flex items-center justify-between gap-2 bg-black/15 px-3 py-2 rounded-xl">
                      <span className="font-mono text-xs font-bold">{activePayTx.vaNumber}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(activePayTx.vaNumber || '');
                          setCopiedVa(true);
                          setTimeout(() => setCopiedVa(false), 1800);
                        }}
                        className="text-[11px] font-bold text-brand-500 inline-flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedVa ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activePayTx.paymentUrl && (
                      <a
                        href={activePayTx.paymentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka Halaman Pembayaran</span>
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={isCheckingStatus}
                      onClick={() => verifyCertPaymentStatus(activePayTx.externalRef)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 ${
                        isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                      }`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                      <span>Cek Status Lunas</span>
                    </button>
                  </div>
                </div>

                {activePayTx.qrImageDataUrl && (
                  <div className="flex flex-col items-center gap-1.5">
                    <div className="bg-white p-2 rounded-xl border border-slate-200">
                      <img src={activePayTx.qrImageDataUrl} alt="QRIS SyPay" className="w-36 h-36 object-contain" />
                    </div>
                    <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                      <QrCode className="w-3 h-3" /> Scan QRIS untuk buka unduh PDF resmi
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className={`p-4 rounded-2xl border space-y-3 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-black">Unduh Sertifikat Kelulusan AI Interview (Tanpa Watermark)</div>
                    <div className="text-[11px] text-slate-400">
                      Termasuk PDF HD lanskap resmi, nomor registrasi unik &amp; QR verifikasi digital.
                    </div>
                  </div>
                  <span className="font-mono text-base font-black text-amber-500">Rp 10.000</span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {SYPAY_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSelectedPayMethod(m.id);
                      }}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                        selectedPayMethod === m.id
                          ? 'bg-brand-600 border-brand-600 text-white'
                          : isDark
                          ? 'bg-slate-900 border-slate-800 text-slate-300'
                          : 'bg-white border-slate-300 text-slate-700'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={isCreatingInvoice}
                  onClick={handleStartCertCheckout}
                  className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2"
                >
                  {isCreatingInvoice ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membuat Tagihan Syahaja Pay...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Bayar Rp 10.000 &amp; Unduh Sertifikat via SyPay</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
