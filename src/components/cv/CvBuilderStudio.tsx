import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Award,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Briefcase,
  Loader2,
  Lock,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Wand2,
  X,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useTheme } from '../../utils/theme-context';
import { sounds } from '../../utils/sound-effects';
import {
  RegisteredUser,
  SyPayTransaction,
  checkSyPayTopUpStatus,
  createSyPayTopUpInvoice,
  enhanceCvWithAi,
  fetchUserCvProfile,
  getActiveSession,
  saveUserCvProfile,
} from '../../utils/auth-storage';
import {
  CV_ACCENT_COLORS,
  CV_TEMPLATE_CATALOG,
  CvProfileData,
  CvTemplateId,
  buildCvDocumentHtml,
  createDefaultCvData,
  downloadCvPdfDirect,
  evaluateCvReadiness,
  generateWhatsAppQrDataUrl,
  printCvVectorPdf,
} from '../../utils/cv-generator';

interface CvBuilderStudioProps {
  isAdmin?: boolean;
}

type EditorTab = 'template_bio' | 'summary' | 'experience' | 'skills_edu' | 'audit';

const EDITOR_STEPS: ReadonlyArray<{
  id: EditorTab;
  stepNum: number;
  shortLabel: string;
  fullLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'template_bio', stepNum: 1, shortLabel: 'Desain & Bio', fullLabel: 'Desain & Biodata', icon: User },
  { id: 'experience', stepNum: 2, shortLabel: 'PKL / Kerja', fullLabel: 'Pengalaman & PKL', icon: Briefcase },
  { id: 'skills_edu', stepNum: 3, shortLabel: 'Skill & Edu', fullLabel: 'Pendidikan, Skill & Hobi', icon: GraduationCap },
  { id: 'summary', stepNum: 4, shortLabel: 'Ringkasan', fullLabel: 'Ringkasan Profil', icon: Wand2 },
  { id: 'audit', stepNum: 5, shortLabel: 'Audit HRD', fullLabel: 'Audit Kesiapan HRD', icon: Award },
];

const renderTemplateThumb = (id: CvTemplateId, accent: string, compact = false) => {
  const sizeCls = compact ? 'w-11 h-14' : 'w-14 h-[72px]';
  const baseCls = `${sizeCls} bg-white rounded-md border border-slate-300 overflow-hidden shrink-0 shadow-xs relative`;

  if (id === 'modern_pro') {
    return (
      <div className={`${baseCls} flex`}>
        <div className="w-[34%] h-full bg-slate-900 p-1 flex flex-col gap-1">
          <div className="w-3 h-3 rounded-sm mx-auto" style={{ backgroundColor: accent }} />
          <div className="h-0.5 w-full bg-slate-600 rounded" />
          <div className="h-0.5 w-3/4 bg-slate-600 rounded" />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="h-1.5 w-4/5 bg-slate-800 rounded" />
          <div className="h-1 w-2/5 rounded" style={{ backgroundColor: accent }} />
          <div className="h-0.5 w-full bg-slate-300 rounded mt-0.5" />
          <div className="h-0.5 w-full bg-slate-200 rounded" />
          <div className="h-0.5 w-3/4 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'clean_nordic') {
    return (
      <div className={`${baseCls} flex`}>
        <div className="w-[34%] h-full bg-slate-100 border-r border-slate-200 p-1 flex flex-col gap-1">
          <div className="w-3 h-3 rounded-full mx-auto border" style={{ borderColor: accent }} />
          <div className="h-0.5 w-full bg-slate-400 rounded" />
          <div className="h-0.5 w-2/3 bg-slate-300 rounded" />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="h-1.5 w-4/5 bg-slate-800 rounded" />
          <div className="h-0.5 w-full bg-slate-300 rounded mt-0.5" />
          <div className="h-0.5 w-full bg-slate-200 rounded" />
          <div className="h-0.5 w-3/4 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'eksekutif_bumn') {
    return (
      <div className={`${baseCls} flex flex-col`}>
        <div className="h-[30%] bg-slate-900 p-1 flex flex-col justify-center gap-0.5 border-b-2" style={{ borderColor: accent }}>
          <div className="h-1 w-2/3 bg-white rounded" />
          <div className="h-0.5 w-2/5 bg-sky-400 rounded" />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="grid grid-cols-3 gap-0.5">
            <div className="h-1.5 bg-slate-200 rounded-xs" />
            <div className="h-1.5 bg-slate-200 rounded-xs" />
            <div className="h-1.5 bg-slate-200 rounded-xs" />
          </div>
          <div className="h-0.5 w-full bg-slate-300 rounded" />
          <div className="h-0.5 w-5/6 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'teknik_timeline') {
    return (
      <div className={`${baseCls} p-1.5 flex flex-col gap-1`}>
        <div className="border-t-2 border-slate-800 pt-0.5">
          <div className="h-1 w-3/4 bg-slate-800 rounded" />
        </div>
        <div className="flex-1 border-l-2 pl-1.5 ml-1 flex flex-col justify-around" style={{ borderColor: accent }}>
          <div className="h-1 w-full bg-slate-300 rounded" />
          <div className="h-1 w-4/5 bg-slate-300 rounded" />
          <div className="h-1 w-5/6 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'korporat_split') {
    return (
      <div className={`${baseCls} flex flex-col`}>
        <div className="h-[24%] p-1 border-b-2 flex items-center justify-between" style={{ borderColor: accent }}>
          <div className="h-1 w-1/2 bg-slate-800 rounded" />
          <div className="w-2.5 h-2.5 rounded-xs bg-slate-300" />
        </div>
        <div className="flex-1 flex">
          <div className="flex-1 p-1 flex flex-col gap-1">
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
          </div>
          <div className="w-[34%] bg-slate-100 border-l border-slate-200 p-1 flex flex-col gap-1">
            <div className="h-1 w-full bg-slate-300 rounded" />
            <div className="h-1 w-3/4 bg-slate-300 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'klasik_formal') {
    return (
      <div className={`${baseCls} p-1.5 flex flex-col items-center gap-1`}>
        <div className="h-1.5 w-3/4 bg-slate-800 rounded" />
        <div className="h-[2px] w-full border-y border-slate-700" />
        <div className="w-full space-y-1 pt-0.5">
          <div className="h-0.5 w-2/5 rounded" style={{ backgroundColor: accent }} />
          <div className="h-0.5 w-full bg-slate-300 rounded" />
          <div className="h-0.5 w-5/6 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'kreatif_studio') {
    return (
      <div className={`${baseCls} p-1.5 flex flex-col gap-1`}>
        <div className="bg-slate-100 rounded p-1 border-l-4" style={{ borderColor: accent }}>
          <div className="h-1 w-3/4 bg-slate-800 rounded" />
          <div className="h-0.5 w-1/2 bg-slate-400 rounded mt-0.5" />
        </div>
        <div className="h-1.5 w-1/3 rounded-full" style={{ backgroundColor: accent }} />
        <div className="h-0.5 w-full bg-slate-300 rounded" />
        <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
      </div>
    );
  }
  if (id === 'kreatif_diagonal') {
    return (
      <div className={`${baseCls} flex flex-col`}>
        <div className="h-[34%] bg-slate-900 p-1 flex items-center justify-between border-b-2" style={{ borderColor: accent }}>
          <div className="space-y-0.5 flex-1 pr-1">
            <div className="h-1 w-4/5 bg-white rounded" />
            <div className="h-0.5 w-1/2 bg-sky-400 rounded" />
          </div>
          <div className="w-3.5 h-3.5 rounded-full border" style={{ borderColor: accent }} />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="h-0.5 w-1/2 rounded" style={{ backgroundColor: accent }} />
          <div className="h-0.5 w-full bg-slate-300 rounded" />
          <div className="h-0.5 w-5/6 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'kreatif_bento') {
    return (
      <div className={`${baseCls} bg-slate-100 p-1 flex flex-col gap-1`}>
        <div className="h-[28%] bg-slate-900 rounded-sm p-1">
          <div className="h-1 w-2/3 bg-white rounded" />
        </div>
        <div className="flex-1 grid grid-cols-12 gap-0.5">
          <div className="col-span-7 bg-white rounded-sm p-1 space-y-0.5 border border-slate-200">
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
          </div>
          <div className="col-span-5 bg-white rounded-sm p-1 space-y-0.5 border border-slate-200">
            <div className="h-0.5 w-full rounded" style={{ backgroundColor: accent }} />
            <div className="h-0.5 w-3/4 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'kreatif_magazine') {
    return (
      <div className={`${baseCls} p-1.5 flex flex-col gap-1`}>
        <div className="border-b-2 border-slate-900 pb-0.5">
          <div className="h-1.5 w-3/4 bg-slate-900 rounded" />
          <div className="h-1 w-1/2 rounded mt-0.5" style={{ backgroundColor: accent }} />
        </div>
        <div className="grid grid-cols-4 gap-1 pt-0.5">
          <div className="text-[6px] font-black leading-none" style={{ color: accent }}>01</div>
          <div className="col-span-3 space-y-0.5">
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-0.5 w-3/4 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'kreatif_ribbon') {
    return (
      <div className={`${baseCls} flex`}>
        <div className="w-[10%] h-full shrink-0" style={{ backgroundColor: accent }} />
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-full border shrink-0" style={{ borderColor: accent }} />
            <div className="h-1 w-3/4 bg-slate-800 rounded" />
          </div>
          <div className="h-0.5 w-full bg-slate-300 rounded mt-0.5" />
          <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'kreatif_duotone') {
    return (
      <div className={`${baseCls} flex`}>
        <div className="w-[34%] h-full p-1 flex flex-col gap-1" style={{ backgroundColor: accent }}>
          <div className="w-3 h-3 rounded-sm mx-auto bg-white/40" />
          <div className="h-0.5 w-full bg-white/60 rounded" />
          <div className="h-0.5 w-3/4 bg-white/40 rounded" />
        </div>
        <div className="flex-1 p-1.5 flex flex-col gap-1">
          <div className="h-1.5 w-4/5 bg-slate-800 rounded" />
          <div className="h-0.5 w-full bg-slate-300 rounded mt-0.5" />
          <div className="h-0.5 w-3/4 bg-slate-200 rounded" />
        </div>
      </div>
    );
  }
  if (id === 'kreatif_minimal_pop') {
    return (
      <div className={`${baseCls} p-1.5 flex flex-col gap-1`}>
        <div className="bg-slate-50 border border-slate-200 border-t-2 rounded p-1 flex flex-col items-center gap-0.5" style={{ borderTopColor: accent }}>
          <div className="w-2.5 h-2.5 rounded-full border" style={{ borderColor: accent }} />
          <div className="h-1 w-2/3 bg-slate-800 rounded" />
        </div>
        <div className="h-0.5 w-full bg-slate-300 rounded" />
        <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
      </div>
    );
  }
  if (id === 'kreatif_teal_pill') {
    const thumbAccent = accent;
    return (
      <div className={`${baseCls} flex flex-col bg-slate-50`}>
        <div className="h-1 bg-white shrink-0" />
        <div className="h-[26%] px-1.5 flex items-center justify-between gap-1 shrink-0" style={{ backgroundColor: thumbAccent }}>
          <div className="w-3.5 h-4 bg-slate-200 border-2 border-white rounded-[2px] -mt-1 shrink-0" />
          <div className="flex-1 space-y-0.5">
            <div className="h-1 w-4/5 bg-white rounded" />
            <div className="h-0.5 w-1/2 bg-white/75 rounded" />
          </div>
          <div className="w-2.5 h-2.5 bg-white rounded-[1px] shrink-0" />
        </div>
        <div className="flex-1 flex gap-1 pt-1.5">
          <div className="w-[42%] bg-white rounded-tr-lg py-1 pr-1 flex flex-col gap-1">
            <div className="h-1.5 w-4/5 rounded-r-full" style={{ backgroundColor: thumbAccent }} />
            <div className="h-0.5 w-3/4 bg-slate-300 rounded ml-1" />
            <div className="h-1.5 w-4/5 rounded-r-full" style={{ backgroundColor: thumbAccent }} />
            <div className="h-0.5 w-2/3 bg-slate-300 rounded ml-1" />
          </div>
          <div className="flex-1 pr-1.5 space-y-1">
            <div className="h-1 w-full rounded" style={{ backgroundColor: thumbAccent }} />
            <div className="h-0.5 w-5/6 bg-slate-300 rounded" />
            <div className="h-0.5 w-4/6 bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'kreatif_blue_curve') {
    return (
      <div className={`${baseCls} flex border-2`} style={{ borderColor: accent }}>
        <div className="w-[38%] h-full bg-[#0b2c3d] relative flex flex-col items-center p-1 gap-1 overflow-hidden">
          <div className="w-4 h-4 rounded-full border-2 border-white bg-slate-300 shrink-0 mt-1" />
          <div className="w-full h-2 rounded-sm mt-0.5" style={{ backgroundColor: accent }} />
          <div className="h-0.5 w-4/5 bg-white/60 rounded" />
          <div className="h-0.5 w-3/4 bg-white/40 rounded" />
        </div>
        <div className="flex-1 p-1 flex flex-col gap-1">
          <div className="flex items-center justify-between border-b border-slate-800 pb-0.5">
            <div className="h-1 w-2/3 bg-[#0b2c3d] rounded" />
            <div className="w-2 h-2 border" style={{ borderColor: accent }} />
          </div>
          <div className="border-l border-slate-700 pl-1 space-y-1">
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
            <div className="h-0.5 w-full bg-slate-300 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'kreatif_pastel_card') {
    return (
      <div className={`${baseCls} p-1 flex flex-col gap-1 bg-purple-100`}>
        <div className="bg-white rounded p-1 flex items-center gap-1 shadow-sm">
          <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: accent }} />
          <div className="flex-1 space-y-0.5">
            <div className="h-1 w-3/4 bg-slate-700 rounded" />
            <div className="h-0.5 w-full bg-slate-300 rounded" />
          </div>
        </div>
        <div className="flex-1 bg-white rounded p-1 grid grid-cols-5 gap-1">
          <div className="col-span-3 border-r border-slate-200 pr-0.5 space-y-1">
            <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: accent }} />
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="col-span-2 space-y-1">
            <div className="h-2 w-full rounded-sm" style={{ backgroundColor: accent }} />
            <div className="h-0.5 w-full bg-slate-300 rounded" />
          </div>
        </div>
      </div>
    );
  }
  if (id === 'kreatif_amber_frame') {
    return (
      <div className={`${baseCls} flex border-2`} style={{ borderColor: accent }}>
        <div className="w-[36%] h-full bg-[#3b3d40] flex flex-col items-center gap-1 pb-1">
          <div className="w-5 h-6 rounded-b-full flex items-end justify-center p-0.5" style={{ backgroundColor: accent }}>
            <div className="w-3.5 h-3.5 rounded-full border border-white bg-slate-300" />
          </div>
          <div className="w-full flex items-center mt-0.5">
            <div className="w-1 h-1.5 bg-white" />
            <div className="h-1.5 w-3/5 rounded-r-full" style={{ backgroundColor: accent }} />
          </div>
          <div className="w-full flex items-center">
            <div className="w-1 h-1.5 bg-white" />
            <div className="h-1.5 w-3/5 rounded-r-full" style={{ backgroundColor: accent }} />
          </div>
        </div>
        <div className="flex-1 p-1 flex flex-col gap-1">
          <div className="flex items-center justify-between border-b border-slate-400 pb-0.5">
            <div className="h-1 w-2/3 bg-slate-800 rounded" />
            <div className="w-2 h-2 border" style={{ borderColor: accent }} />
          </div>
          <div className="border-l pl-1 space-y-1" style={{ borderColor: accent }}>
            <div className="h-0.5 w-full bg-slate-300 rounded" />
            <div className="h-0.5 w-4/5 bg-slate-200 rounded" />
            <div className="h-0.5 w-3/4 bg-slate-300 rounded" />
          </div>
        </div>
      </div>
    );
  }
  // ats_industri
  return (
    <div className={`${baseCls} p-1.5 flex flex-col gap-1`}>
      <div className="border-b border-slate-800 pb-1">
        <div className="h-1.5 w-3/4 bg-slate-900 rounded" />
        <div className="h-0.5 w-1/2 rounded mt-0.5" style={{ backgroundColor: accent }} />
      </div>
      <div className="h-0.5 w-full bg-slate-300 rounded" />
      <div className="h-0.5 w-5/6 bg-slate-200 rounded" />
      <div className="h-0.5 w-2/3 bg-slate-200 rounded" />
    </div>
  );
};

const SYPAY_METHODS = [
  { id: 'QRIS', label: 'QRIS', sublabel: 'QRIS (GoPay/DANA/OVO/m-Banking)' },
  { id: 'VA_BCA', label: 'VA BCA', sublabel: 'Virtual Account BCA' },
  { id: 'VA_BRI', label: 'VA BRI', sublabel: 'Virtual Account BRI' },
  { id: 'VA_MANDIRI', label: 'VA Mandiri', sublabel: 'Virtual Account Mandiri' },
  { id: 'VA_BNI', label: 'VA BNI', sublabel: 'Virtual Account BNI' },
] as const;

export const CvBuilderStudio: React.FC<CvBuilderStudioProps> = ({ isAdmin = false }) => {
  const { isDark } = useTheme();
  const activeUser: RegisteredUser | null = getActiveSession();

  const [cvData, setCvData] = useState<CvProfileData>(() => createDefaultCvData(activeUser));
  const [isCvPro, setIsCvPro] = useState<boolean>(() => Boolean(isAdmin || activeUser?.isAdmin || activeUser?.cvProUnlocked));
  const [activeEditorTab, setActiveEditorTab] = useState<EditorTab>('template_bio');
  const [templateCategoryFilter, setTemplateCategoryFilter] = useState<'all' | 'kreatif' | 'ats' | 'modern' | 'formal'>('all');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  // Persistence & UI feedback states
  const [isLoadingProfile, setIsLoadingProfile] = useState<boolean>(false);
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Skill tag inputs
  const [newHardSkill, setNewHardSkill] = useState<string>('');
  const [newSoftSkill, setNewSoftSkill] = useState<string>('');
  const [newOrgInput, setNewOrgInput] = useState<string>('');
  const [newHobbyInput, setNewHobbyInput] = useState<string>('');
  const [waQrDataUrl, setWaQrDataUrl] = useState<string>('');

  // AI Writer states
  const [aiLoadingMode, setAiLoadingMode] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiAuditResult, setAiAuditResult] = useState<{
    hrImpression: string;
    strengths: string[];
    improvements: string[];
  } | null>(null);

  // SyPay Upgrade Modal States
  const [isPayModalOpen, setIsPayModalOpen] = useState<boolean>(false);
  const [selectedPayMethod, setSelectedPayMethod] = useState<string>('QRIS');
  const [activePayTx, setActivePayTx] = useState<SyPayTransaction | null>(null);
  const [isCreatingPayInvoice, setIsCreatingPayInvoice] = useState<boolean>(false);
  const [isCheckingPayStatus, setIsCheckingPayStatus] = useState<boolean>(false);
  const [payErrorNotice, setPayErrorNotice] = useState<string | null>(null);
  const [paySuccessNotice, setPaySuccessNotice] = useState<string | null>(null);
  const [copiedVa, setCopiedVa] = useState<boolean>(false);
  const celebratedPayRefs = useRef<Set<string>>(new Set());

  // Photo upload input & responsive A4 preview scaling
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const [previewWidth, setPreviewWidth] = useState<number>(380);

  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateWidth = () => {
      if (el.clientWidth > 0) setPreviewWidth(el.clientWidth);
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mobilePane]);

  const previewScale = Math.min(1, Math.max(0.32, (previewWidth - 8) / 794));

  // Load saved draft + Pro status + handle return query params
  useEffect(() => {
    if (!activeUser?.id) return;
    let mounted = true;
    setIsLoadingProfile(true);
    fetchUserCvProfile(activeUser.id)
      .then((res) => {
        if (!mounted) return;
        setIsCvPro(Boolean(isAdmin || activeUser.isAdmin || res.cvProUnlocked));
        if (res.cvData && typeof res.cvData === 'object') {
          setCvData((prev) => ({
            ...prev,
            ...res.cvData,
          }));
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingProfile(false);
      });

    try {
      const pendingCvRef = sessionStorage.getItem('siapkerja_pending_cv_ref');
      if (pendingCvRef) {
        setIsPayModalOpen(true);
        verifyCvPaymentStatus(pendingCvRef);
      }
    } catch (_) {}

    return () => {
      mounted = false;
    };
  }, []);

  // Auto-poll SyPay CV Pro payment every 4s while PENDING
  useEffect(() => {
    if (!isPayModalOpen || !activePayTx || activePayTx.status !== 'PENDING') return;
    const timer = window.setInterval(() => {
      verifyCvPaymentStatus(activePayTx.externalRef, true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isPayModalOpen, activePayTx?.externalRef, activePayTx?.status]);

  // Generate offline scannable WhatsApp QR code whenever phone changes
  useEffect(() => {
    let active = true;
    if (cvData.showWaQrCode === false) {
      setWaQrDataUrl('');
      return;
    }
    generateWhatsAppQrDataUrl(cvData.phone).then((url) => {
      if (active && url) setWaQrDataUrl(url);
    });
    return () => {
      active = false;
    };
  }, [cvData.phone, cvData.showWaQrCode]);

  const readiness = useMemo(() => evaluateCvReadiness(cvData, activeUser), [cvData, activeUser]);
  const previewHtml = useMemo(
    () => buildCvDocumentHtml(cvData, activeUser, { watermark: !isCvPro, waQrDataUrl }),
    [cvData, activeUser, isCvPro, waQrDataUrl]
  );

  const handleSaveDraft = async () => {
    if (!activeUser?.id) return;
    sounds.playClick();
    setIsSavingDraft(true);
    const res = await saveUserCvProfile(activeUser.id, cvData);
    setIsSavingDraft(false);
    setSaveToast(res.success ? 'Draft CV tersimpan' : res.message || 'Tersimpan di perangkat');
    setTimeout(() => setSaveToast(null), 2600);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 400;
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.82);
          setCvData((prev) => ({ ...prev, photoUrl: compressed }));
          sounds.playCorrect();
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const verifyCvPaymentStatus = async (externalRef: string, silent = false) => {
    if (!externalRef) return;
    if (!silent) setIsCheckingPayStatus(true);
    setPayErrorNotice(null);
    try {
      const res = await checkSyPayTopUpStatus(externalRef, activeUser?.id);
      if (res.success && res.transaction) {
        setActivePayTx(res.transaction);
        const unlocked = res.status === 'PAID' || Boolean(res.cvProUnlocked) || Boolean(res.tokensCredited);
        if (unlocked) {
          try {
            sessionStorage.removeItem('siapkerja_pending_cv_ref');
          } catch (_) {}
          setIsCvPro(true);
          if (!celebratedPayRefs.current.has(externalRef)) {
            celebratedPayRefs.current.add(externalRef);
            sounds.playCorrect();
            confetti({ particleCount: 70, spread: 75 });
          }
          setPaySuccessNotice(
            'CV Builder Pro Aktif Permanen! Seluruh template bersih tanpa watermark, AI Writer HRD & unduh PDF HD kini terbuka.'
          );
        } else if (res.status === 'EXPIRED' || res.status === 'FAILED') {
          try {
            sessionStorage.removeItem('siapkerja_pending_cv_ref');
          } catch (_) {}
          setPayErrorNotice(`Tagihan ${res.transaction.invoiceId || externalRef} telah kedaluwarsa. Silakan buat tagihan baru.`);
        }
      } else if (!silent && res.message) {
        setPayErrorNotice(res.message);
      }
    } finally {
      if (!silent) setIsCheckingPayStatus(false);
    }
  };

  const handleStartCvProCheckout = async () => {
    if (!activeUser?.id) {
      setPayErrorNotice('Sesi login tidak ditemukan. Silakan login ulang.');
      return;
    }
    sounds.playClick();
    setIsCreatingPayInvoice(true);
    setPayErrorNotice(null);
    setPaySuccessNotice(null);

    // Save draft automatically before leaving to payment checkout
    await saveUserCvProfile(activeUser.id, cvData).catch(() => {});

    const res = await createSyPayTopUpInvoice({
      userId: activeUser.id,
      packageId: 'pkg_cv_pro',
      paymentMethod: selectedPayMethod,
    });

    setIsCreatingPayInvoice(false);

    if (res.alreadyUnlocked || res.cvProUnlocked) {
      setIsCvPro(true);
      setPaySuccessNotice('CV Builder Pro sudah aktif permanen pada akun Anda!');
      return;
    }

    if (!res.success || !res.transaction) {
      sounds.playWrong();
      setPayErrorNotice(res.message || 'Gagal membuat tagihan CV Builder Pro.');
      return;
    }

    const tx = res.transaction;
    setActivePayTx(tx);
    try {
      sessionStorage.setItem('siapkerja_pending_cv_ref', tx.externalRef);
    } catch (_) {}

    if (tx.paymentUrl) {
      try {
        window.open(tx.paymentUrl, '_blank', 'noopener,noreferrer');
      } catch (_) {}
    }
  };

  const handleAiEnhance = async (mode: 'summary' | 'experience' | 'skills' | 'full_audit', expIndex = 0) => {
    if (!isCvPro) {
      sounds.playClick();
      setIsPayModalOpen(true);
      return;
    }
    if (!activeUser?.id) return;

    sounds.playClick();
    const lockKey = mode === 'experience' ? `experience-${expIndex}` : mode;
    setAiLoadingMode(lockKey);
    setAiNotice(null);

    const res = await enhanceCvWithAi({
      userId: activeUser.id,
      mode,
      cvData,
      targetExperienceIndex: expIndex,
    });

    setAiLoadingMode(null);

    if (res.requiresCvPro) {
      setIsCvPro(false);
      setIsPayModalOpen(true);
      return;
    }

    if (!res.success || !res.result) {
      sounds.playWrong();
      setAiNotice(res.message || 'AI Writer sedang sibuk, silakan coba sebentar lagi.');
      return;
    }

    sounds.playCorrect();
    if (mode === 'summary' && typeof res.result.summary === 'string') {
      setCvData((prev) => ({ ...prev, summary: res.result.summary }));
      setAiNotice('Ringkasan profil berhasil diperkuat dengan gaya bahasa HRD.');
    } else if (mode === 'experience' && Array.isArray(res.result.bullets)) {
      setCvData((prev) => {
        const nextExps = [...prev.experiences];
        if (nextExps[expIndex]) {
          nextExps[expIndex] = { ...nextExps[expIndex], bullets: res.result.bullets };
        }
        return { ...prev, experiences: nextExps };
      });
      setAiNotice('Poin pengalaman PKL/kerja dirapikan menjadi kalimat pencapaian aktif.');
    } else if (mode === 'skills') {
      const hard = Array.isArray(res.result.hardSkills) ? res.result.hardSkills : [];
      const soft = Array.isArray(res.result.softSkills) ? res.result.softSkills : [];
      setCvData((prev) => ({
        ...prev,
        hardSkills: Array.from(new Set([...prev.hardSkills, ...hard])).slice(0, 10),
        softSkills: Array.from(new Set([...prev.softSkills, ...soft])).slice(0, 8),
      }));
      setAiNotice('Skill relevan ATS industri berhasil ditambahkan.');
    } else if (mode === 'full_audit') {
      setAiAuditResult({
        hrImpression: res.result.hrImpression || '',
        strengths: Array.isArray(res.result.strengths) ? res.result.strengths : [],
        improvements: Array.isArray(res.result.improvements) ? res.result.improvements : [],
      });
    }
  };

  const handleDownloadPdf = async () => {
    if (!isCvPro) {
      sounds.playClick();
      setIsPayModalOpen(true);
      return;
    }
    if (activeUser?.id) {
      saveUserCvProfile(activeUser.id, cvData).catch(() => {});
    }
    sounds.playClick();
    setIsExportingPdf(true);
    try {
      await downloadCvPdfDirect(cvData, activeUser);
      sounds.playCorrect();
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintVectorPdf = async () => {
    if (!isCvPro) {
      sounds.playClick();
      setIsPayModalOpen(true);
      return;
    }
    if (activeUser?.id) {
      saveUserCvProfile(activeUser.id, cvData).catch(() => {});
    }
    sounds.playClick();
    await printCvVectorPdf(cvData, activeUser);
  };

  const cardBg = isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm';
  const inputCls = `w-full px-3 py-2 rounded-xl border text-xs outline-none transition-colors ${
    isDark
      ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500 focus:border-brand-500'
      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-brand-600'
  }`;

  return (
    <div className={`w-full max-w-6xl mx-auto p-3 sm:p-5 pb-24 space-y-4 ${isDark ? 'text-white' : 'text-slate-900'}`}>
      {/* Top Studio Header & Readiness Meter */}
      <div className={`rounded-2xl border p-4 sm:p-5 ${cardBg}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                  isCvPro
                    ? isDark
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : isDark
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                {isCvPro ? <ShieldCheck className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{isCvPro ? 'CV Pro Aktif Permanen' : 'Mode Preview · Pro Rp 10.000'}</span>
              </span>
              {isLoadingProfile && (
                <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Memuat draft...</span>
                </span>
              )}
              {saveToast && (
                <span className="text-[11px] font-bold text-emerald-500 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saveToast}</span>
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight">
              Pembuat CV Profesional HRD-Ready
            </h1>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Isi data & cek pratinjau A4 gratis, lalu aktifkan <strong>CV Pro (Rp 10.000 sekali bayar)</strong> untuk AI Writer HRD & unduh PDF HD tanpa watermark.
            </p>
          </div>

          {/* Readiness Meter + Quick Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <div
              className={`px-3.5 py-2.5 rounded-xl border min-w-[180px] ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                <span className={isDark ? 'text-slate-400' : 'text-slate-600'}>Skor Kesiapan HRD</span>
                <span className={`font-mono ${readiness.score >= 80 ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {readiness.score}/100
                </span>
              </div>
              <div className={`h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    readiness.score >= 80 ? 'bg-emerald-500' : readiness.score >= 60 ? 'bg-brand-600' : 'bg-amber-500'
                  }`}
                  style={{ width: `${readiness.score}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSavingDraft}
                onClick={handleSaveDraft}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  isDark
                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                }`}
              >
                {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Simpan</span>
              </button>

              {!isCvPro && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setIsPayModalOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Buka CV Pro</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile View Switcher (Editor vs Pratinjau A4) */}
      <div className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border lg:hidden ${cardBg}`}>
        <button
          type="button"
          onClick={() => setMobilePane('editor')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mobilePane === 'editor'
              ? 'bg-brand-600 text-white'
              : isDark
              ? 'text-slate-400'
              : 'text-slate-600'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Editor Data CV</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('preview')}
          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mobilePane === 'preview'
              ? 'bg-brand-600 text-white'
              : isDark
              ? 'text-slate-400'
              : 'text-slate-600'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Pratinjau A4 {!isCvPro ? '(Preview)' : ''}</span>
        </button>
      </div>

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: GUIDED EDITOR (6 cols) */}
        <div className={`lg:col-span-6 space-y-4 ${mobilePane === 'preview' ? 'hidden lg:block' : 'block'}`}>
          {/* 5-Step Guided Progress Navigation (Zero Horizontal Scroll) */}
          {(() => {
            const activeStepIndex = Math.max(0, EDITOR_STEPS.findIndex((s) => s.id === activeEditorTab));
            const activeStep = EDITOR_STEPS[activeStepIndex];
            return (
              <div className={`p-2 sm:p-2.5 rounded-2xl border space-y-2 ${cardBg}`}>
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className={`text-[11px] font-extrabold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                    Langkah {activeStepIndex + 1} dari {EDITOR_STEPS.length} ·{' '}
                    <span className="text-brand-500">{activeStep.fullLabel}</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                    {EDITOR_STEPS.map((st, idx) => (
                      <span
                        key={st.id}
                        className={`h-1.5 rounded-full transition-all ${
                          idx <= activeStepIndex
                            ? 'w-4 bg-brand-600'
                            : isDark
                            ? 'w-2.5 bg-slate-800'
                            : 'w-2.5 bg-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {EDITOR_STEPS.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeEditorTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setActiveEditorTab(tab.id);
                          setAiNotice(null);
                        }}
                        className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-xl text-center transition-all ${
                          active
                            ? 'bg-brand-600 text-white shadow-sm'
                            : isDark
                            ? 'bg-slate-950/60 text-slate-400 hover:text-white hover:bg-slate-800'
                            : 'bg-slate-50 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1">
                          <span
                            className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center ${
                              active
                                ? 'bg-white/20 text-white'
                                : isDark
                                ? 'bg-slate-800 text-slate-300'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {tab.stepNum}
                          </span>
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                        </div>
                        <span className="text-[10px] sm:text-[11px] font-bold leading-tight line-clamp-1">
                          {tab.shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {aiNotice && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                isDark
                  ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                  : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}
            >
              <span>{aiNotice}</span>
              <button type="button" onClick={() => setAiNotice(null)} className="shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: TEMPLATE & BIODATA */}
          {activeEditorTab === 'template_bio' && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${cardBg}`}>
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold uppercase tracking-wider">
                    Pilih Desain Template HRD-Ready ({CV_TEMPLATE_CATALOG.length} Pilihan)
                  </label>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { id: 'all', label: `Semua (${CV_TEMPLATE_CATALOG.length})` },
                        { id: 'kreatif', label: `Kreatif (${CV_TEMPLATE_CATALOG.filter(t => t.category === 'kreatif').length})` },
                        { id: 'ats', label: 'ATS / Pabrik' },
                        { id: 'modern', label: 'Modern' },
                        { id: 'formal', label: 'BUMN / Formal' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setTemplateCategoryFilter(cat.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                          templateCategoryFilter === cat.id
                            ? 'bg-brand-600 border-brand-600 text-white'
                            : isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CV_TEMPLATE_CATALOG.filter(
                    (tpl) => templateCategoryFilter === 'all' || tpl.category === templateCategoryFilter
                  ).map((tpl) => {
                    const selected = cvData.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCvData((prev) => ({
                            ...prev,
                            templateId: tpl.id,
                            accentColor: tpl.defaultAccent || prev.accentColor,
                          }));
                        }}
                        className={`p-3 rounded-xl border text-left transition-all flex items-start gap-3 ${
                          selected
                            ? isDark
                              ? 'border-brand-500 bg-brand-500/10 ring-2 ring-brand-500/20'
                              : 'border-brand-600 bg-brand-50 ring-2 ring-brand-500/15'
                            : isDark
                            ? 'border-slate-800 bg-slate-950 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                        }`}
                      >
                        {renderTemplateThumb(tpl.id, cvData.accentColor)}
                        <div className="space-y-1 min-w-0">
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-brand-600/15 text-brand-500 inline-block">
                            {tpl.tag}
                          </span>
                          <div className="text-xs font-extrabold truncate">{tpl.name}</div>
                          <p className={`text-[10px] leading-snug line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {tpl.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Photo & Accent Row */}
              <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-16 rounded-xl overflow-hidden border border-slate-700 bg-slate-800 flex items-center justify-center shrink-0">
                    {cvData.photoUrl ? (
                      <img src={cvData.photoUrl} alt="Foto CV" className="w-full h-full object-cover" />
                    ) : (
                      <Camera className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-bold">Pas Foto Formal (Opsional)</div>
                    <div className="flex items-center gap-2">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold"
                      >
                        Unggah Foto
                      </button>
                      {cvData.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setCvData((prev) => ({ ...prev, photoUrl: '' }))}
                          className="text-[11px] font-semibold text-rose-500 hover:underline"
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-400 mr-1">Warna Aksen:</span>
                  {CV_ACCENT_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setCvData((prev) => ({ ...prev, accentColor: c.hex }));
                      }}
                      title={c.name}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        cvData.accentColor === c.hex ? 'scale-110 border-white ring-2 ring-brand-500' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c.hex }}
                      aria-label={`Pilih aksen ${c.name}`}
                    />
                  ))}
                </div>
              </div>

              {/* Personal & Target Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold block mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={cvData.fullName}
                    onChange={(e) => setCvData((prev) => ({ ...prev, fullName: e.target.value }))}
                    className={inputCls}
                    placeholder="Contoh: Ahmad Fauzi"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Posisi yang Dilamar</label>
                  <input
                    type="text"
                    value={cvData.targetPosition}
                    onChange={(e) => setCvData((prev) => ({ ...prev, targetPosition: e.target.value }))}
                    className={inputCls}
                    placeholder="Contoh: Operator Produksi / Staff QC"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Nomor WhatsApp / HP</label>
                  <input
                    type="text"
                    value={cvData.phone}
                    onChange={(e) => setCvData((prev) => ({ ...prev, phone: e.target.value }))}
                    className={inputCls}
                    placeholder="0812-xxxx-xxxx"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Email Aktif</label>
                  <input
                    type="email"
                    value={cvData.email}
                    onChange={(e) => setCvData((prev) => ({ ...prev, email: e.target.value }))}
                    className={inputCls}
                    placeholder="nama@gmail.com"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Domisili (Kota / Kabupaten)</label>
                  <input
                    type="text"
                    value={cvData.address}
                    onChange={(e) => setCvData((prev) => ({ ...prev, address: e.target.value }))}
                    className={inputCls}
                    placeholder="Karawang, Jawa Barat"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Tempat, Tanggal Lahir (Opsional)</label>
                  <input
                    type="text"
                    value={cvData.birthPlaceDate}
                    onChange={(e) => setCvData((prev) => ({ ...prev, birthPlaceDate: e.target.value }))}
                    className={inputCls}
                    placeholder="Karawang, 14 Mei 2007"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Tinggi Badan (cm)</label>
                  <input
                    type="text"
                    value={cvData.heightCm}
                    onChange={(e) => setCvData((prev) => ({ ...prev, heightCm: e.target.value }))}
                    className={inputCls}
                    placeholder="168"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Berat Badan (kg)</label>
                  <input
                    type="text"
                    value={cvData.weightKg}
                    onChange={(e) => setCvData((prev) => ({ ...prev, weightKg: e.target.value }))}
                    className={inputCls}
                    placeholder="58"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Agama (Opsional)</label>
                  <input
                    type="text"
                    value={cvData.religion ?? ''}
                    onChange={(e) => setCvData((prev) => ({ ...prev, religion: e.target.value }))}
                    className={inputCls}
                    placeholder="Islam"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1">Status Pernikahan (Opsional)</label>
                  <input
                    type="text"
                    value={cvData.maritalStatus ?? ''}
                    onChange={(e) => setCvData((prev) => ({ ...prev, maritalStatus: e.target.value }))}
                    className={inputCls}
                    placeholder="Belum Menikah"
                  />
                </div>
              </div>

              {/* Factory & SiapKerja Value-Add Toggles */}
              <div className="space-y-2.5 pt-1">
                <label className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${
                  isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div>
                    <div className="text-xs font-bold">Tampilkan QR Code WhatsApp Otomatis</div>
                    <div className="text-[11px] text-slate-400">Menampilkan kode QR scan WA di sudut kanan atas pada template Kreatif ber-QR.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cvData.showWaQrCode !== false}
                    onChange={(e) => setCvData((prev) => ({ ...prev, showWaQrCode: e.target.checked }))}
                    className="w-4 h-4 accent-brand-600"
                  />
                </label>
                <label className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${
                  isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div>
                    <div className="text-xs font-bold">Tampilkan Data Fisik Standar Pabrik (TB / BB / TTL)</div>
                    <div className="text-[11px] text-slate-400">HRD otomotif & manufaktur sering memeriksa kesesuaian tinggi badan.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cvData.showPhysicalSpecs}
                    onChange={(e) => setCvData((prev) => ({ ...prev, showPhysicalSpecs: e.target.checked }))}
                    className="w-4 h-4 accent-brand-600"
                  />
                </label>

                <label className={`p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${
                  isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}>
                  <div>
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span>Lampirkan Lencana Skor Tes SiapKerja</span>
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                        Daya Dukung HRD
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Menampilkan ringkasan skor Kraepelin, QC, Mekanika & Interview Anda langsung di CV.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cvData.showSiapKerjaBadge}
                    onChange={(e) => setCvData((prev) => ({ ...prev, showSiapKerjaBadge: e.target.checked }))}
                    className="w-4 h-4 accent-brand-600"
                  />
                </label>
              </div>
            </div>
          )}

          {/* STEP 4: SUMMARY + AI WRITER */}
          {activeEditorTab === 'summary' && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold">Ringkasan Profil (Tentang Saya)</h2>
                  <p className="text-[11px] text-slate-400">
                    Bagian pertama yang dibaca HRD dalam 6 detik pertama. AI HRD otomatis merangkum data Biodata, Tempat PKL, Pendidikan &amp; Skill dari Langkah 1–3.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={aiLoadingMode === 'summary'}
                  onClick={() => handleAiEnhance('summary')}
                  className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  {aiLoadingMode === 'summary' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isCvPro ? (
                    <Wand2 className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  <span>{isCvPro ? 'Bantu Tulis dengan AI HRD' : 'Buka AI Writer (CV Pro)'}</span>
                </button>
              </div>

              <textarea
                rows={6}
                value={cvData.summary}
                onChange={(e) => setCvData((prev) => ({ ...prev, summary: e.target.value }))}
                className={`${inputCls} leading-relaxed`}
                placeholder="Ceritakan secara singkat latar belakang SMK, pengalaman PKL, dan kesiapan Anda..."
              />

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Disarankan 150–350 karakter (3–4 kalimat padat).</span>
                <span className="font-mono">{cvData.summary.trim().length} karakter</span>
              </div>
            </div>
          )}

          {/* STEP 2: EXPERIENCES / PKL */}
          {activeEditorTab === 'experience' && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold">Pengalaman Kerja / PKL / Magang</h2>
                  <p className="text-[11px] text-slate-400">
                    Cantumkan PKL di bengkel/perusahaan atau pengalaman kerja sebelumnya dengan kata kerja aktif.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCvData((prev) => ({
                      ...prev,
                      experiences: [
                        ...prev.experiences,
                        {
                          id: `exp-${Date.now()}`,
                          role: '',
                          company: '',
                          location: '',
                          period: '',
                          bullets: [''],
                        },
                      ],
                    }))
                  }
                  className="px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              </div>

              <div className="space-y-4">
                {cvData.experiences.map((exp, idx) => (
                  <div
                    key={exp.id}
                    className={`p-3.5 rounded-xl border space-y-3 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-brand-500">PENGALAMAN #{idx + 1}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={aiLoadingMode === `experience-${idx}`}
                          onClick={() => handleAiEnhance('experience', idx)}
                          className="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          {aiLoadingMode === `experience-${idx}` ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : isCvPro ? (
                            <Wand2 className="w-3 h-3" />
                          ) : (
                            <Lock className="w-3 h-3" />
                          )}
                          <span>Rapikan Bahasa HRD (AI)</span>
                        </button>
                        {cvData.experiences.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setCvData((prev) => ({
                                ...prev,
                                experiences: prev.experiences.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-rose-500 hover:bg-rose-500/10 rounded-lg"
                            aria-label="Hapus pengalaman"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={exp.role}
                        onChange={(e) => {
                          const next = [...cvData.experiences];
                          next[idx] = { ...next[idx], role: e.target.value };
                          setCvData((prev) => ({ ...prev, experiences: next }));
                        }}
                        className={inputCls}
                        placeholder="Posisi (mis. Peserta PKL Teknik Mesin)"
                      />
                      <input
                        type="text"
                        value={exp.company}
                        onChange={(e) => {
                          const next = [...cvData.experiences];
                          next[idx] = { ...next[idx], company: e.target.value };
                          setCvData((prev) => ({ ...prev, experiences: next }));
                        }}
                        className={inputCls}
                        placeholder="Nama Perusahaan / Bengkel"
                      />
                      <input
                        type="text"
                        value={exp.location}
                        onChange={(e) => {
                          const next = [...cvData.experiences];
                          next[idx] = { ...next[idx], location: e.target.value };
                          setCvData((prev) => ({ ...prev, experiences: next }));
                        }}
                        className={inputCls}
                        placeholder="Lokasi (Kota / Kawasan)"
                      />
                      <input
                        type="text"
                        value={exp.period}
                        onChange={(e) => {
                          const next = [...cvData.experiences];
                          next[idx] = { ...next[idx], period: e.target.value };
                          setCvData((prev) => ({ ...prev, experiences: next }));
                        }}
                        className={inputCls}
                        placeholder="Periode (mis. Jan - Apr 2026)"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold block mb-1">
                        Tugas & Pencapaian (pisahkan per baris)
                      </label>
                      <textarea
                        rows={3}
                        value={exp.bullets.join('\n')}
                        onChange={(e) => {
                          const next = [...cvData.experiences];
                          next[idx] = { ...next[idx], bullets: e.target.value.split('\n') };
                          setCvData((prev) => ({ ...prev, experiences: next }));
                        }}
                        className={inputCls}
                        placeholder="Contoh: Melakukan pengecekan rutin alat ukur dan menjaga area kerja 5R..."
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 3: EDUCATION, SKILLS, CERTIFICATIONS */}
          {activeEditorTab === 'skills_edu' && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${cardBg}`}>
              {/* Education */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Pendidikan</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCvData((prev) => ({
                        ...prev,
                        educations: [
                          ...prev.educations,
                          { id: `edu-${Date.now()}`, schoolName: '', major: '', graduationYear: '', gpaOrRank: '' },
                        ],
                      }))
                    }
                    className="text-xs font-bold text-brand-500 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Sekolah</span>
                  </button>
                </div>
                {cvData.educations.map((edu, idx) => (
                  <div
                    key={edu.id}
                    className={`p-3 rounded-xl border grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <input
                      type="text"
                      value={edu.schoolName}
                      onChange={(e) => {
                        const next = [...cvData.educations];
                        next[idx] = { ...next[idx], schoolName: e.target.value };
                        setCvData((prev) => ({ ...prev, educations: next }));
                      }}
                      className={inputCls}
                      placeholder="Nama SMK / Sekolah"
                    />
                    <input
                      type="text"
                      value={edu.major}
                      onChange={(e) => {
                        const next = [...cvData.educations];
                        next[idx] = { ...next[idx], major: e.target.value };
                        setCvData((prev) => ({ ...prev, educations: next }));
                      }}
                      className={inputCls}
                      placeholder="Jurusan"
                    />
                    <input
                      type="text"
                      value={edu.graduationYear}
                      onChange={(e) => {
                        const next = [...cvData.educations];
                        next[idx] = { ...next[idx], graduationYear: e.target.value };
                        setCvData((prev) => ({ ...prev, educations: next }));
                      }}
                      className={inputCls}
                      placeholder="Tahun Lulus (mis. 2026)"
                    />
                    <input
                      type="text"
                      value={edu.gpaOrRank}
                      onChange={(e) => {
                        const next = [...cvData.educations];
                        next[idx] = { ...next[idx], gpaOrRank: e.target.value };
                        setCvData((prev) => ({ ...prev, educations: next }));
                      }}
                      className={inputCls}
                      placeholder="Nilai / Prestasi (opsional)"
                    />
                  </div>
                ))}
              </div>

              {/* Skills + AI Recommendation */}
              <div className="space-y-3 pt-2 border-t border-slate-800/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold">Keahlian (Kata Kunci ATS)</h2>
                  <button
                    type="button"
                    disabled={aiLoadingMode === 'skills'}
                    onClick={() => handleAiEnhance('skills')}
                    className="px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    {aiLoadingMode === 'skills' ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isCvPro ? (
                      <Wand2 className="w-3 h-3" />
                    ) : (
                      <Lock className="w-3 h-3" />
                    )}
                    <span>Rekomendasi Skill ATS (AI)</span>
                  </button>
                </div>

                {/* Hard Skills */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-slate-400">Skill Teknis / Hard Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {cvData.hardSkills.map((sk, idx) => (
                      <span
                        key={`${sk}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          isDark ? 'bg-slate-950 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span>{sk}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCvData((prev) => ({
                              ...prev,
                              hardSkills: prev.hardSkills.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHardSkill}
                      onChange={(e) => setNewHardSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newHardSkill.trim()) {
                          e.preventDefault();
                          setCvData((prev) => ({ ...prev, hardSkills: [...prev.hardSkills, newHardSkill.trim()] }));
                          setNewHardSkill('');
                        }
                      }}
                      className={inputCls}
                      placeholder="Tambah skill teknis lalu tekan Tambah..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHardSkill.trim()) return;
                        setCvData((prev) => ({ ...prev, hardSkills: [...prev.hardSkills, newHardSkill.trim()] }));
                        setNewHardSkill('');
                      }}
                      className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                </div>

                {/* Soft Skills */}
                <div className="space-y-2">
                  <span className="text-[11px] font-bold text-slate-400">Sikap Kerja / Soft Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {cvData.softSkills.map((sk, idx) => (
                      <span
                        key={`${sk}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          isDark ? 'bg-slate-950 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span>{sk}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCvData((prev) => ({
                              ...prev,
                              softSkills: prev.softSkills.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSoftSkill}
                      onChange={(e) => setNewSoftSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newSoftSkill.trim()) {
                          e.preventDefault();
                          setCvData((prev) => ({ ...prev, softSkills: [...prev.softSkills, newSoftSkill.trim()] }));
                          setNewSoftSkill('');
                        }
                      }}
                      className={inputCls}
                      placeholder="Tambah karakter kerja..."
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSoftSkill.trim()) return;
                        setCvData((prev) => ({ ...prev, softSkills: [...prev.softSkills, newSoftSkill.trim()] }));
                        setNewSoftSkill('');
                      }}
                      className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                </div>
              </div>

              {/* Certifications & Organizations */}
              <div className="space-y-3 pt-2 border-t border-slate-800/30">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Sertifikat & Pelatihan</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setCvData((prev) => ({
                        ...prev,
                        certifications: [
                          ...prev.certifications,
                          { id: `cert-${Date.now()}`, title: '', issuer: '', year: '' },
                        ],
                      }))
                    }
                    className="text-xs font-bold text-brand-500 inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Sertifikat</span>
                  </button>
                </div>

                {cvData.certifications.map((cert, idx) => (
                  <div key={cert.id} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={cert.title}
                      onChange={(e) => {
                        const next = [...cvData.certifications];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setCvData((prev) => ({ ...prev, certifications: next }));
                      }}
                      className={`${inputCls} sm:col-span-5`}
                      placeholder="Nama Sertifikat / Pelatihan"
                    />
                    <input
                      type="text"
                      value={cert.issuer}
                      onChange={(e) => {
                        const next = [...cvData.certifications];
                        next[idx] = { ...next[idx], issuer: e.target.value };
                        setCvData((prev) => ({ ...prev, certifications: next }));
                      }}
                      className={`${inputCls} sm:col-span-4`}
                      placeholder="Penerbit (LSP/BNSP/BLK)"
                    />
                    <div className="sm:col-span-3 flex gap-1.5 items-center">
                      <input
                        type="text"
                        value={cert.year}
                        onChange={(e) => {
                          const next = [...cvData.certifications];
                          next[idx] = { ...next[idx], year: e.target.value };
                          setCvData((prev) => ({ ...prev, certifications: next }));
                        }}
                        className={inputCls}
                        placeholder="Tahun"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCvData((prev) => ({
                            ...prev,
                            certifications: prev.certifications.filter((_, i) => i !== idx),
                          }))
                        }
                        className="p-1.5 text-rose-500 hover:bg-rose-500/10 rounded-lg shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Organizations */}
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-bold text-slate-400">Organisasi / Ekstrakurikuler</span>
                  <div className="flex flex-wrap gap-1.5">
                    {cvData.organizations.map((org, idx) => (
                      <span
                        key={`${org}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          isDark ? 'bg-slate-950 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span>{org}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCvData((prev) => ({
                              ...prev,
                              organizations: prev.organizations.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newOrgInput}
                      onChange={(e) => setNewOrgInput(e.target.value)}
                      className={inputCls}
                      placeholder="Contoh: Anggota OSIS / Paskibra / BKK"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newOrgInput.trim()) return;
                        setCvData((prev) => ({ ...prev, organizations: [...prev.organizations, newOrgInput.trim()] }));
                        setNewOrgInput('');
                      }}
                      className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                </div>

                {/* Hobbies / Interests */}
                <div className="space-y-2 pt-2">
                  <span className="text-[11px] font-bold text-slate-400">Hobi / Minat (Tampil di Template Kreatif)</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(cvData.hobbies ?? []).map((hb, idx) => (
                      <span
                        key={`${hb}-${idx}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                          isDark ? 'bg-slate-950 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                        }`}
                      >
                        <span>{hb}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCvData((prev) => ({
                              ...prev,
                              hobbies: (prev.hobbies ?? []).filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newHobbyInput}
                      onChange={(e) => setNewHobbyInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newHobbyInput.trim()) {
                          e.preventDefault();
                          setCvData((prev) => ({
                            ...prev,
                            hobbies: [...(prev.hobbies ?? []), newHobbyInput.trim()],
                          }));
                          setNewHobbyInput('');
                        }
                      }}
                      className={inputCls}
                      placeholder="Contoh: Fotografi, Futsal, Desain Grafis"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHobbyInput.trim()) return;
                        setCvData((prev) => ({
                          ...prev,
                          hobbies: [...(prev.hobbies ?? []), newHobbyInput.trim()],
                        }));
                        setNewHobbyInput('');
                      }}
                      className="px-3 py-2 rounded-xl bg-brand-600 text-white text-xs font-bold shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: HRD READINESS AUDIT */}
          {activeEditorTab === 'audit' && (
            <div className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${cardBg}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold">Audit Kesiapan CV Standar HRD</h2>
                  <p className="text-[11px] text-slate-400">{readiness.gradeLabel}</p>
                </div>
                <button
                  type="button"
                  disabled={aiLoadingMode === 'full_audit'}
                  onClick={() => handleAiEnhance('full_audit')}
                  className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {aiLoadingMode === 'full_audit' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : isCvPro ? (
                    <Wand2 className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3.5 h-3.5" />
                  )}
                  <span>{isCvPro ? 'Analisis Mendalam AI HRD' : 'Buka Analisis AI (CV Pro)'}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {readiness.items.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                      isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-xs font-bold">{item.label}</div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.tip}</p>
                      </div>
                    </div>
                    <span className={`font-mono text-xs font-bold shrink-0 ${item.passed ? 'text-emerald-500' : 'text-amber-500'}`}>
                      {item.points}/{item.maxPoints}
                    </span>
                  </div>
                ))}
              </div>

              {aiAuditResult && (
                <div
                  className={`p-4 rounded-xl border space-y-2.5 ${
                    isDark ? 'bg-sky-950/30 border-sky-800/60' : 'bg-sky-50 border-sky-200'
                  }`}
                >
                  <div className="text-xs font-extrabold text-brand-500 uppercase tracking-wider">
                    Catatan Langsung AI Senior HRD
                  </div>
                  <p className="text-xs leading-relaxed">{aiAuditResult.hrImpression}</p>
                  {aiAuditResult.improvements.length > 0 && (
                    <ul className="text-xs space-y-1 list-disc pl-4">
                      {aiAuditResult.improvements.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Guided Step Footer Navigation */}
          {(() => {
            const activeStepIndex = Math.max(0, EDITOR_STEPS.findIndex((s) => s.id === activeEditorTab));
            const prevStep = activeStepIndex > 0 ? EDITOR_STEPS[activeStepIndex - 1] : null;
            const nextStep = activeStepIndex < EDITOR_STEPS.length - 1 ? EDITOR_STEPS[activeStepIndex + 1] : null;
            const goToStep = (tabId: EditorTab) => {
              sounds.playClick();
              setActiveEditorTab(tabId);
              setAiNotice(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            };
            return (
              <div className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${cardBg}`}>
                {prevStep ? (
                  <button
                    type="button"
                    onClick={() => goToStep(prevStep.id)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition-colors ${
                      isDark
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                ) : (
                  <div />
                )}

                {nextStep ? (
                  <button
                    type="button"
                    onClick={() => goToStep(nextStep.id)}
                    className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <span>Lanjut: {nextStep.shortLabel}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setMobilePane('preview');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="lg:hidden px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat Pratinjau A4</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isSavingDraft}
                      onClick={handleSaveDraft}
                      className="hidden lg:inline-flex px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold items-center gap-1.5 shadow-sm"
                    >
                      {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      <span>Simpan Draft CV</span>
                    </button>
                  </>
                )}
              </div>
            );
          })()}
        </div>

        {/* RIGHT: LIVE A4 PREVIEW & EXPORT (6 cols) */}
        <div className={`lg:col-span-6 space-y-3 ${mobilePane === 'editor' ? 'hidden lg:block' : 'block'}`}>
          {/* Export Toolbar */}
          <div className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${cardBg}`}>
            <div className="text-xs font-bold flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-brand-500" />
              <span>Pratinjau Kertas A4 ({isCvPro ? 'Versi Bersih HD' : 'Mode Preview'})</span>
            </div>

            {isCvPro ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={handleDownloadPdf}
                  className="px-3.5 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  {isExportingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Unduh PDF HD</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintVectorPdf}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                    isDark
                      ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                      : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                  }`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>PDF Vektor ATS</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsPayModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Unduh PDF Tanpa Watermark · Rp 10.000</span>
              </button>
            )}
          </div>

          {/* Quick Template & Accent Switcher Strip right inside Preview */}
          <div className={`rounded-2xl border p-3 space-y-2.5 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`text-[11px] font-extrabold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Ganti Desain CV ({CV_TEMPLATE_CATALOG.length} Pilihan)
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {CV_ACCENT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCvData((prev) => ({ ...prev, accentColor: c.hex }));
                    }}
                    title={c.name}
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      cvData.accentColor === c.hex ? 'scale-125 border-white ring-2 ring-brand-500' : 'border-slate-300/60'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    aria-label={`Aksen ${c.name}`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `Semua (${CV_TEMPLATE_CATALOG.length})` },
                  { id: 'kreatif', label: `Kreatif (${CV_TEMPLATE_CATALOG.filter((t) => t.category === 'kreatif').length})` },
                  { id: 'ats', label: 'ATS' },
                  { id: 'modern', label: 'Modern' },
                  { id: 'formal', label: 'BUMN' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setTemplateCategoryFilter(cat.id);
                  }}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-colors ${
                    templateCategoryFilter === cat.id
                      ? 'bg-brand-600 border-brand-600 text-white'
                      : isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {CV_TEMPLATE_CATALOG.filter(
                (tpl) => templateCategoryFilter === 'all' || tpl.category === templateCategoryFilter
              ).map((tpl) => {
                const selected = cvData.templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCvData((prev) => ({
                        ...prev,
                        templateId: tpl.id,
                        accentColor: tpl.defaultAccent || prev.accentColor,
                      }));
                    }}
                    className={`shrink-0 p-2 rounded-xl border flex flex-col items-center gap-1.5 w-[92px] transition-all ${
                      selected
                        ? isDark
                          ? 'border-brand-500 bg-brand-500/15 ring-1 ring-brand-500/40'
                          : 'border-brand-600 bg-brand-50 ring-1 ring-brand-500/30'
                        : isDark
                        ? 'border-slate-800 bg-slate-950 hover:border-slate-700'
                        : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    {renderTemplateThumb(tpl.id, cvData.accentColor, true)}
                    <span className={`text-[10px] font-bold leading-tight text-center line-clamp-2 ${selected ? 'text-brand-500' : ''}`}>
                      {tpl.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scaled White A4 Document Frame */}
          <div
            ref={previewContainerRef}
            className={`rounded-2xl border p-1 sm:p-2 overflow-hidden ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-200/80 border-slate-300'
            }`}
          >
            <div
              className="mx-auto bg-white rounded-xl shadow-lg overflow-hidden"
              style={{
                width: `${Math.round(794 * previewScale)}px`,
                height: `${Math.round(1123 * previewScale)}px`,
              }}
            >
              <iframe
                title="Pratinjau CV A4"
                srcDoc={previewHtml}
                className="border-0 bg-white origin-top-left pointer-events-none"
                style={{
                  width: '794px',
                  height: '1123px',
                  transform: `scale(${previewScale})`,
                }}
              />
            </div>
          </div>

          {!isCvPro && (
            <div className="rounded-2xl border border-brand-500/30 bg-slate-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-sky-400 uppercase tracking-wider">
                  Aktifkan CV Builder Pro — Sekali Bayar Rp 10.000
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Hapus watermark, buka 18 template HRD & Kreatif, AI Writer otomatis & bebas edit/unduh PDF selamanya.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setIsPayModalOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold shrink-0"
              >
                Aktifkan Sekarang
              </button>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* SYAHAJA PAY CHECKOUT MODAL (CV PRO RP 10.000 SEKALI BAYAR)           */}
      {/* =================================================================== */}
      {isPayModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
          <div
            className={`w-full max-w-md border rounded-3xl p-5 sm:p-6 shadow-2xl relative space-y-4 my-auto max-h-[92dvh] overflow-y-auto ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setIsPayModalOpen(false);
              }}
              className={`absolute top-4 right-4 p-1.5 rounded-full ${
                isDark ? 'bg-slate-800 text-slate-400 hover:text-white' : 'bg-slate-100 text-slate-500 hover:text-slate-900'
              }`}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1.5 pr-6 pl-6">
              <div className="w-11 h-11 rounded-2xl bg-brand-500/20 text-brand-500 flex items-center justify-center mx-auto">
                <Award className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-black tracking-tight">Aktivasi CV Builder Pro HRD-Ready</h3>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                Pembayaran otomatis terhubung dengan <strong>Syahaja Pay</strong> · Sekali bayar berlaku permanen.
              </p>
            </div>

            {paySuccessNotice && (
              <div
                className={`p-3.5 rounded-2xl border text-xs font-bold space-y-2.5 ${
                  isDark ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{paySuccessNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPaySuccessNotice(null);
                    setActivePayTx(null);
                    setIsPayModalOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  Lanjut Edit & Unduh CV Pro
                </button>
              </div>
            )}

            {payErrorNotice && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold flex items-start gap-2 ${
                  isDark ? 'bg-rose-500/15 border-rose-500/40 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{payErrorNotice}</span>
              </div>
            )}

            {activePayTx && activePayTx.status === 'PENDING' ? (
              <div className="space-y-3.5">
                <div
                  className={`p-4 rounded-2xl border space-y-3 ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded border bg-amber-500/15 border-amber-500/40 text-amber-500">
                      MENUNGGU PEMBAYARAN
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {activePayTx.invoiceId || activePayTx.externalRef}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <div>
                      <div className="text-xs font-extrabold">{activePayTx.packageName}</div>
                      <div className="text-[11px] text-slate-400">Metode: {activePayTx.paymentMethod}</div>
                    </div>
                    <span className="font-mono text-lg font-black text-amber-500">
                      Rp {activePayTx.totalAmount.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {activePayTx.qrImageDataUrl && (
                    <div className={`p-3 rounded-xl border text-center space-y-2 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="text-[11px] font-bold flex items-center justify-center gap-1.5">
                        <QrCode className="w-3.5 h-3.5 text-brand-500" />
                        <span>Scan QRIS via e-Wallet / m-Banking</span>
                      </div>
                      <img
                        src={activePayTx.qrImageDataUrl}
                        alt="QRIS CV Pro"
                        className="w-44 h-44 mx-auto rounded-lg bg-white p-1.5 object-contain"
                      />
                    </div>
                  )}

                  {activePayTx.vaNumber && (
                    <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">Nomor Virtual Account</span>
                        <span className="font-mono text-sm font-black break-all">{activePayTx.vaNumber}</span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(activePayTx.vaNumber || '');
                            setCopiedVa(true);
                            setTimeout(() => setCopiedVa(false), 1800);
                          } catch (_) {}
                        }}
                        className="px-3 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>{copiedVa ? 'Tersalin!' : 'Salin VA'}</span>
                      </button>
                    </div>
                  )}

                  {activePayTx.expiredAt && (
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Batas bayar: {new Date(activePayTx.expiredAt).toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>

                {activePayTx.paymentUrl && (
                  <a
                    href={activePayTx.paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <span>Buka Halaman Pembayaran Syahaja Pay</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-500" />
                    <span>Cek otomatis tiap 4 detik...</span>
                  </div>
                  <button
                    type="button"
                    disabled={isCheckingPayStatus}
                    onClick={() => verifyCvPaymentStatus(activePayTx.externalRef)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isCheckingPayStatus ? 'animate-spin' : ''}`} />
                    <span>Cek Status</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    try { sessionStorage.removeItem('siapkerja_pending_cv_ref'); } catch (_) {}
                    setActivePayTx(null);
                  }}
                  className="w-full py-1.5 text-xs font-semibold text-slate-400 hover:text-slate-200"
                >
                  Ganti Metode Pembayaran
                </button>
              </div>
            ) : !paySuccessNotice ? (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-slate-950 border-brand-500/40' : 'bg-brand-50/70 border-brand-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black">Paket CV Builder Pro</span>
                    <span className="font-mono text-base font-black text-amber-500">Rp 10.000</span>
                  </div>
                  <ul className={`text-xs space-y-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>Unduh PDF HD & Vektor ATS tanpa watermark</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>AI Writer HRD (Summary, PKL, Skill ATS & Audit)</span>
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>18 Template CV (11 Kreatif + ATS/Modern/BUMN) & Lencana Skor Tes</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Pilih Metode Pembayaran
                  </span>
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
                            ? 'bg-slate-950 border-slate-800 text-slate-300'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {SYPAY_METHODS.find((m) => m.id === selectedPayMethod)?.sublabel}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isCreatingPayInvoice}
                  onClick={handleStartCvProCheckout}
                  className="w-full py-3.5 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  {isCreatingPayInvoice ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membuat Tagihan Syahaja Pay...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Bayar Rp 10.000 via Syahaja Pay</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
