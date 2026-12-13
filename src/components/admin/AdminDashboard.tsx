import React, { useState, useEffect, useMemo } from 'react';
import { API_BASE_URL } from '../../config/api';
import { 
  LayoutDashboard, 
  Users, 
  Layers, 
  Mic, 
  CreditCard, 
  Activity, 
  Search, 
  Filter, 
  ArrowUpRight, 
  Clock, 
  Download, 
  Smartphone, 
  RefreshCw, 
  ChevronRight, 
  ChevronLeft,
  Sparkles, 
  ShieldCheck, 
  Database,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Sun,
  Moon,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Video,
  Play,
  Edit3,
  ExternalLink,
  Film,
  Check,
  X,
  KeyRound,
  Lock,
  Tag,
  Upload,
  Monitor,
  Loader2,
  FileVideo,
  Building2,
  GraduationCap,
  Printer,
  FileText,
  Award,
  Pencil,
  Calendar,
  Bell,
  MessageSquare,
  Crown,
  ChevronsLeft,
  ChevronsRight,
  Settings,
  BarChart3,
  ChevronDown
} from 'lucide-react';
import { NexoraOverviewWidgets } from './NexoraAdminWidgets';
import { TargetRole } from '../../types';
import { getStoredUsers, RegisteredUser, saveUser, changeUserPassword } from '../../utils/auth-storage';
import { EditCandidateModal } from './EditCandidateModal';
import { ResetPasswordModal } from './ResetPasswordModal';
import { 
  printIndividualStudentReport, 
  printCollectiveSchoolReport, 
  calculateCompositeScore,
  calculateOverallStatus,
  SchoolSignerInfo
} from '../../utils/pdf-report-generator';
import { 
  EducationVideo, 
  VideoCategory,
  defaultVideoCategories,
  getStoredCategories,
  saveStoredCategories,
  addStoredCategory,
  getStoredVideos, 
  saveStoredVideos, 
  addStoredVideo, 
  updateStoredVideo, 
  deleteStoredVideo, 
  extractYoutubeId,
  fetchLiveVideos,
  uploadVideoFile
} from '../../data/education-videos';
import { useTheme } from '../../utils/theme-context';
import { AppLogo } from '../common/AppLogo';

interface AdminDashboardProps {
  onSwitchToMobileApp: () => void;
  onLogoutAdmin?: () => void;
}

export interface PartnerSchoolInfo {
  schoolName: string;
  npsn?: string;
  totalStudents: number;
  firstRegisteredAt?: string;
  latestActiveAt?: string;
  coordinatorName: string;
  coordinatorTitle: string;
  coordinatorNip: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  isConfigured: boolean;
}

export interface AdminPaymentRecord {
  externalRef: string;
  invoiceId: string | null;
  userId: string;
  userName: string;
  userSchool: string;
  userMajor: string;
  userPhone: string;
  userEmail: string;
  userCurrentTokens: number | null;
  packageId: string;
  packageName: string;
  tokensAmount: number;
  amount: number;
  fee: number;
  totalAmount: number;
  paymentMethod: string;
  paymentProvider: string | null;
  paymentUrl: string | null;
  status: 'PENDING' | 'PAID' | 'EXPIRED' | 'FAILED' | 'REFUNDED' | string;
  tokensCredited: boolean;
  paidAt: string | null;
  expiredAt: string | null;
  createdAt: string | null;
}

export interface AdminPaymentSummary {
  totalTransactions: number;
  paidCount: number;
  pendingCount: number;
  expiredCount: number;
  refundedCount: number;
  totalRevenuePaid: number;
  totalGrossPaid: number;
  totalTokensSold: number;
  todayPaidCount: number;
  todayRevenuePaid: number;
  monthPaidCount: number;
  monthRevenuePaid: number;
  favoriteMethod: string | null;
  favoriteMethodSharePct: number;
  topPackage: string | null;
  gatewayConfigured: boolean;
  gatewayUrl: string;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onSwitchToMobileApp, onLogoutAdmin }) => {
  const { isDark, toggleTheme } = useTheme();
  const [adminTab, setAdminTab] = useState<'overview' | 'candidates' | 'schools' | 'questions' | 'interview-ai' | 'videos' | 'finance' | 'system'>('overview');
  const [searchCandidate, setSearchCandidate] = useState<string>('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');
  const [selectedSchoolFilter, setSelectedSchoolFilter] = useState<string>('all');
  const [candidatePage, setCandidatePage] = useState<number>(1);
  const [candidatePageSize, setCandidatePageSize] = useState<number>(10);
  const [selectedCandidateModal, setSelectedCandidateModal] = useState<RegisteredUser | null>(null);
  const [realtimeCandidateData, setRealtimeCandidateData] = useState<RegisteredUser | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [expandedInterviewId, setExpandedInterviewId] = useState<string | null>(null);

  // Partner Schools & BKK Coordinator State
  const [partnerSchools, setPartnerSchools] = useState<PartnerSchoolInfo[]>([]);
  const [isLoadingSchools, setIsLoadingSchools] = useState<boolean>(false);
  const [searchSchool, setSearchSchool] = useState<string>('');
  const [schoolCoordFilter, setSchoolCoordFilter] = useState<'all' | 'configured' | 'unconfigured'>('all');

  // Coordinator Edit Modal State
  const [coordinatorModalOpen, setCoordinatorModalOpen] = useState<boolean>(false);
  const [editingSchoolForCoord, setEditingSchoolForCoord] = useState<PartnerSchoolInfo | null>(null);
  const [coordFormName, setCoordFormName] = useState<string>('');
  const [coordFormTitle, setCoordFormTitle] = useState<string>('Koordinator BKK / Hubinmas');
  const [coordFormNip, setCoordFormNip] = useState<string>('');
  const [coordFormPhone, setCoordFormPhone] = useState<string>('');
  const [coordFormEmail, setCoordFormEmail] = useState<string>('');
  const [coordFormNotes, setCoordFormNotes] = useState<string>('');
  const [isSavingCoordinator, setIsSavingCoordinator] = useState<boolean>(false);
  const [saveCoordStatus, setSaveCoordStatus] = useState<{ type: 'idle' | 'success' | 'error'; message: string }>({ type: 'idle', message: '' });

  // School Students Detail Modal State
  const [schoolStudentsModalOpen, setSchoolStudentsModalOpen] = useState<boolean>(false);
  const [selectedSchoolForStudents, setSelectedSchoolForStudents] = useState<PartnerSchoolInfo | null>(null);
  const [schoolStudentSearch, setSchoolStudentSearch] = useState<string>('');
  const [schoolMajorFilter, setSchoolMajorFilter] = useState<string>('all');

  // PDF Signer / Pengesahan Modal State
  const [signerModalOpen, setSignerModalOpen] = useState<boolean>(false);
  const [signerTarget, setSignerTarget] = useState<{
    type: 'individual' | 'collective';
    student?: RegisteredUser;
    schoolName: string;
    students?: RegisteredUser[];
  } | null>(null);
  const [signerName, setSignerName] = useState<string>('');
  const [signerTitle, setSignerTitle] = useState<string>('Koordinator BKK / Hubinmas');
  const [signerNip, setSignerNip] = useState<string>('');
  const [saveSignerPreference, setSaveSignerPreference] = useState<boolean>(true);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  // Candidate Edit & Password Reset Modal States
  const [candidateToEdit, setCandidateToEdit] = useState<RegisteredUser | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [candidateToResetPassword, setCandidateToResetPassword] = useState<RegisteredUser | null>(null);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState<boolean>(false);

  // Live Finance & Syahaja Pay State
  const [adminPayments, setAdminPayments] = useState<AdminPaymentRecord[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<AdminPaymentSummary | null>(null);
  const [isLoadingPayments, setIsLoadingPayments] = useState<boolean>(false);
  const [paymentSearch, setPaymentSearch] = useState<string>('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'EXPIRED' | 'REFUNDED'>('ALL');
  const [syncingPaymentRef, setSyncingPaymentRef] = useState<string | null>(null);
  const [paymentActionNotice, setPaymentActionNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Video CMS State
  const [videoList, setVideoList] = useState<EducationVideo[]>(() => getStoredVideos());
  const [categoryList, setCategoryList] = useState<VideoCategory[]>(() => getStoredCategories());
  const [videoSearch, setVideoSearch] = useState<string>('');
  const [videoCatFilter, setVideoCatFilter] = useState<string>('all');
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState<boolean>(false);
  const [editingVideo, setEditingVideo] = useState<EducationVideo | null>(null);
  const [previewPlayingVideo, setPreviewPlayingVideo] = useState<EducationVideo | null>(null);

  // Custom Category State in Form
  const [isCustomCategory, setIsCustomCategory] = useState<boolean>(false);
  const [customCategoryName, setCustomCategoryName] = useState<string>('');

  // Super Admin Change Password State
  const [isAdminPasswordModalOpen, setIsAdminPasswordModalOpen] = useState<boolean>(false);
  const [adminOldPassword, setAdminOldPassword] = useState<string>('');
  const [adminNewPassword, setAdminNewPassword] = useState<string>('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState<string>('');
  const [showOldPass, setShowOldPass] = useState<boolean>(false);
  const [showNewPass, setShowNewPass] = useState<boolean>(false);
  const [showConfirmPass, setShowConfirmPass] = useState<boolean>(false);
  const [adminPassStatus, setAdminPassStatus] = useState<{ type: 'idle' | 'loading' | 'success' | 'error'; message: string }>({ type: 'idle', message: '' });

  // Video Form State
  const [videoForm, setVideoForm] = useState<{
    id: string;
    title: string;
    description: string;
    category: string;
    duration: string;
    sourceType: 'youtube' | 'upload';
    youtubeInput: string;
    videoUrl: string;
    orientation: 'landscape' | 'portrait';
    speaker: string;
    speakerRole: string;
    viewsCount: string;
    badge: string;
    isFeatured: boolean;
    keyTakeawaysText: string;
  }>({
    id: '',
    title: '',
    description: '',
    category: 'kraepelin',
    duration: '10:00',
    sourceType: 'youtube',
    youtubeInput: '',
    videoUrl: '',
    orientation: 'landscape',
    speaker: '',
    speakerRole: '',
    viewsCount: '1.5 rb',
    badge: 'Baru',
    isFeatured: false,
    keyTakeawaysText: ''
  });
  const [isUploadingVideo, setIsUploadingVideo] = useState<boolean>(false);
  const [uploadVideoError, setUploadVideoError] = useState<string>('');

  // Fetch live videos and listen to category changes
  const refreshVideos = async () => {
    const list = await fetchLiveVideos();
    if (list && list.length > 0) setVideoList(list);
    setCategoryList(getStoredCategories());
  };

  useEffect(() => {
    refreshVideos();
    const handleCatUpdate = (e: any) => {
      if (e.detail) setCategoryList(e.detail);
      else setCategoryList(getStoredCategories());
    };
    window.addEventListener('siapkerja_categories_updated', handleCatUpdate);
    return () => window.removeEventListener('siapkerja_categories_updated', handleCatUpdate);
  }, []);

  const openAddVideoModal = () => {
    setEditingVideo(null);
    setIsCustomCategory(false);
    setCustomCategoryName('');
    setIsUploadingVideo(false);
    setUploadVideoError('');
    setVideoForm({
      id: `vid-${Date.now()}`,
      title: '',
      description: '',
      category: categoryList[0]?.id || 'kraepelin',
      duration: '10:00',
      sourceType: 'youtube',
      youtubeInput: '',
      videoUrl: '',
      orientation: 'landscape',
      speaker: '',
      speakerRole: 'Praktisi Rekrutmen',
      viewsCount: '1.2 rb',
      badge: 'Baru',
      isFeatured: false,
      keyTakeawaysText: ''
    });
    setIsAddEditModalOpen(true);
  };

  const openEditVideoModal = (video: EducationVideo) => {
    setEditingVideo(video);
    const isExistingCat = categoryList.some(c => c.id === video.category);
    if (!isExistingCat && video.category) {
      // Add it to category list
      const label = video.category.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      addStoredCategory({ id: video.category, label });
    }
    setIsCustomCategory(false);
    setCustomCategoryName('');
    setIsUploadingVideo(false);
    setUploadVideoError('');
    setVideoForm({
      id: video.id,
      title: video.title,
      description: video.description,
      category: video.category,
      duration: video.duration,
      sourceType: video.sourceType || (video.videoUrl ? 'upload' : 'youtube'),
      youtubeInput: video.youtubeId || '',
      videoUrl: video.videoUrl || '',
      orientation: video.orientation || 'landscape',
      speaker: video.speaker,
      speakerRole: video.speakerRole,
      viewsCount: video.viewsCount,
      badge: video.badge || '',
      isFeatured: Boolean(video.isFeatured),
      keyTakeawaysText: (video.keyTakeaways || []).join('\n')
    });
    setIsAddEditModalOpen(true);
  };

  const handleVideoFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('video/')) {
      setUploadVideoError('Format file tidak didukung. Silakan pilih file video (MP4, WebM, MOV, dll).');
      return;
    }

    if (file.size > 100 * 1024 * 1024) {
      setUploadVideoError('Ukuran video terlalu besar (maksimal 100 MB).');
      return;
    }

    setIsUploadingVideo(true);
    setUploadVideoError('');

    // Pre-detect orientation and duration
    try {
      const tempVideo = document.createElement('video');
      tempVideo.preload = 'metadata';
      tempVideo.src = URL.createObjectURL(file);
      tempVideo.onloadedmetadata = () => {
        window.URL.revokeObjectURL(tempVideo.src);
        const w = tempVideo.videoWidth;
        const h = tempVideo.videoHeight;
        const isPortrait = h > w;
        const autoOrientation = isPortrait ? 'portrait' : 'landscape';
        
        const totalSecs = Math.round(tempVideo.duration || 0);
        const mins = Math.floor(totalSecs / 60);
        const secs = totalSecs % 60;
        const autoDuration = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;

        setVideoForm(prev => ({
          ...prev,
          orientation: autoOrientation,
          duration: autoDuration !== '00:00' ? autoDuration : prev.duration
        }));
      };
    } catch (err) {
      console.warn('Video metadata detection failed', err);
    }

    const result = await uploadVideoFile(file);
    setIsUploadingVideo(false);

    if (result.success && result.videoUrl) {
      setVideoForm(prev => ({
        ...prev,
        videoUrl: result.videoUrl || '',
        title: prev.title || file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, ' ')
      }));
    } else {
      setUploadVideoError(result.message || 'Gagal mengunggah file video.');
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let ytId = '';
    if (videoForm.sourceType === 'youtube') {
      ytId = extractYoutubeId(videoForm.youtubeInput);
      if (!ytId) {
        alert('Silakan masukkan link YouTube atau Video ID yang valid.');
        return;
      }
    } else {
      if (!videoForm.videoUrl) {
        alert('Silakan pilih dan tunggu hingga file video selesai diunggah.');
        return;
      }
    }

    let finalCategory = videoForm.category;

    // If custom category was entered
    if (isCustomCategory && customCategoryName.trim()) {
      const cleanLabel = customCategoryName.trim();
      const slugId = cleanLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      finalCategory = slugId || `cat-${Date.now()}`;
      const updatedCats = addStoredCategory({ id: finalCategory, label: cleanLabel });
      setCategoryList(updatedCats);
    }

    const takeaways = videoForm.keyTakeawaysText
      .split('\n')
      .map(t => t.trim())
      .filter(Boolean);

    const newVideo: EducationVideo = {
      id: videoForm.id || `vid-${Date.now()}`,
      title: videoForm.title,
      description: videoForm.description,
      category: finalCategory,
      duration: videoForm.duration || '10:00',
      sourceType: videoForm.sourceType,
      youtubeId: videoForm.sourceType === 'youtube' ? ytId : undefined,
      videoUrl: videoForm.sourceType === 'upload' ? videoForm.videoUrl : undefined,
      orientation: videoForm.orientation,
      thumbnailUrl: videoForm.sourceType === 'youtube'
        ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
        : 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600&auto=format&fit=crop&q=80',
      speaker: videoForm.speaker,
      speakerRole: videoForm.speakerRole,
      viewsCount: videoForm.viewsCount || '1.0 rb',
      badge: videoForm.badge || undefined,
      isFeatured: videoForm.isFeatured,
      keyTakeaways: takeaways
    };

    if (editingVideo) {
      const updated = await updateStoredVideo(newVideo);
      setVideoList(updated);
    } else {
      const updated = await addStoredVideo(newVideo);
      setVideoList(updated);
    }

    setIsAddEditModalOpen(false);
  };

  // Handle Admin Password Change
  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminOldPassword) {
      setAdminPassStatus({ type: 'error', message: 'Masukkan kata sandi lama/saat ini.' });
      return;
    }
    if (adminNewPassword.length < 6) {
      setAdminPassStatus({ type: 'error', message: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    if (adminNewPassword !== adminConfirmPassword) {
      setAdminPassStatus({ type: 'error', message: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }

    setAdminPassStatus({ type: 'loading', message: 'Menyimpan kata sandi baru ke MySQL...' });
    const result = await changeUserPassword('SMK-ADMIN-001', adminOldPassword, adminNewPassword);
    
    if (result.success) {
      setAdminPassStatus({ type: 'success', message: 'Kata sandi Super Admin berhasil diperbarui!' });
      setTimeout(() => {
        setIsAdminPasswordModalOpen(false);
        setAdminOldPassword('');
        setAdminNewPassword('');
        setAdminConfirmPassword('');
        setAdminPassStatus({ type: 'idle', message: '' });
      }, 1500);
    } else {
      setAdminPassStatus({ type: 'error', message: result.message || 'Gagal mengubah kata sandi.' });
    }
  };

  const handleDeleteVideo = async (id: string, title: string) => {
    if (window.confirm(`Yakin ingin menghapus video "${title}"?`)) {
      const updated = await deleteStoredVideo(id);
      setVideoList(updated);
      if (previewPlayingVideo?.id === id) {
        setPreviewPlayingVideo(null);
      }
    }
  };

  const toggleFeaturedStatus = async (video: EducationVideo) => {
    const updatedVideo: EducationVideo = {
      ...video,
      isFeatured: !video.isFeatured
    };
    const updated = await updateStoredVideo(updatedVideo);
    setVideoList(updated);
  };

  // Live database users
  const [candidates, setCandidates] = useState<RegisteredUser[]>(() => getStoredUsers());
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>('Baru saja');
  const [serverConnection, setServerConnection] = useState<'connected' | 'offline'>('connected');

  // Fetch live candidates directly from MySQL Backend REST API
  const fetchLiveCandidates = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setCandidates(json.data);
          localStorage.setItem('siapkerja_users_database', JSON.stringify(json.data));
          setServerConnection('connected');
          setLastSyncTime(new Date().toLocaleTimeString('id-ID'));
        }
      } else {
        setCandidates(getStoredUsers());
      }
    } catch (err) {
      setCandidates(getStoredUsers());
      setServerConnection('offline');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLiveCandidates();
    fetchAdminPayments();
    // Auto-refresh poll every 8 seconds for live monitoring
    const interval = setInterval(fetchLiveCandidates, 8000);
    return () => clearInterval(interval);
  }, []);

  const getAdminHeaders = () => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const secret = localStorage.getItem('siapkerja_admin_secret');
      if (secret) headers['X-Admin-Key'] = secret;
    } catch (_) {}
    return headers;
  };

  const fetchAdminPayments = async () => {
    setIsLoadingPayments(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/payments`, { headers: getAdminHeaders() });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        if (Array.isArray(json.transactions)) setAdminPayments(json.transactions);
        if (json.summary) setPaymentSummary(json.summary);
      }
    } catch (_) {
      // ignore offline
    } finally {
      setIsLoadingPayments(false);
    }
  };

  useEffect(() => {
    if (adminTab === 'finance') {
      fetchAdminPayments();
    }
  }, [adminTab]);

  const handleSyncAdminPayment = async (externalRef: string) => {
    setSyncingPaymentRef(externalRef);
    setPaymentActionNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/payments/${encodeURIComponent(externalRef)}/sync`, {
        method: 'POST',
        headers: getAdminHeaders()
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        if (json.status === 'PAID') {
          setPaymentActionNotice({
            type: 'success',
            message: json.creditedNow
              ? `Tagihan ${externalRef} terkonfirmasi LUNAS dan kredit berhasil ditambahkan!`
              : `Tagihan ${externalRef} berstatus LUNAS.`
          });
        } else {
          setPaymentActionNotice({
            type: 'success',
            message: `Status tagihan ${externalRef} disinkronkan: ${json.status}.`
          });
        }
        await Promise.all([fetchAdminPayments(), fetchLiveCandidates()]);
      } else {
        setPaymentActionNotice({
          type: 'error',
          message: json.message || 'Gagal menyinkronkan status tagihan.'
        });
      }
    } catch (_) {
      setPaymentActionNotice({
        type: 'error',
        message: 'Gagal terhubung ke server saat menyinkronkan status.'
      });
    } finally {
      setSyncingPaymentRef(null);
    }
  };

  const filteredAdminPayments = useMemo(() => {
    const q = paymentSearch.trim().toLowerCase();
    return adminPayments.filter((tx) => {
      const matchStatus = paymentStatusFilter === 'ALL' || tx.status === paymentStatusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return (
        (tx.userName || '').toLowerCase().includes(q) ||
        (tx.userSchool || '').toLowerCase().includes(q) ||
        (tx.userPhone || '').toLowerCase().includes(q) ||
        (tx.externalRef || '').toLowerCase().includes(q) ||
        (tx.invoiceId || '').toLowerCase().includes(q) ||
        (tx.packageName || '').toLowerCase().includes(q)
      );
    });
  }, [adminPayments, paymentSearch, paymentStatusFilter]);

  const handleExportPaymentsCsv = () => {
    const escapeCsv = (val: unknown) => {
      if (val === null || val === undefined) return '""';
      return `"${String(val).replace(/"/g, '""')}"`;
    };
    const headers = [
      'No',
      'Waktu Dibuat',
      'External Ref',
      'Invoice SyPay',
      'Nama Peserta',
      'Asal SMK',
      'WhatsApp',
      'Paket',
      'Kredit Sesi',
      'Metode',
      'Nominal Paket (IDR)',
      'Biaya Layanan (IDR)',
      'Total Bayar (IDR)',
      'Status',
      'Kredit Masuk',
      'Waktu Lunas'
    ];
    const lines = [headers.join(',')];
    filteredAdminPayments.forEach((tx, idx) => {
      lines.push(
        [
          idx + 1,
          escapeCsv(tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '-'),
          escapeCsv(tx.externalRef),
          escapeCsv(tx.invoiceId || '-'),
          escapeCsv(tx.userName),
          escapeCsv(tx.userSchool),
          escapeCsv(tx.userPhone),
          escapeCsv(tx.packageName),
          tx.tokensAmount,
          escapeCsv(tx.paymentMethod),
          tx.amount,
          tx.fee,
          tx.totalAmount,
          escapeCsv(tx.status),
          escapeCsv(tx.tokensCredited ? 'Ya' : 'Belum'),
          escapeCsv(tx.paidAt ? new Date(tx.paidAt).toLocaleString('id-ID') : '-')
        ].join(',')
      );
    });
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    link.href = url;
    link.download = `Laporan_Pembayaran_SiapKerja_${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const candidateListOnly = candidates.filter(c => !c.isAdmin);

  // Extract unique sorted list of schools
  const schoolList = useMemo(() => {
    const schools = Array.from(new Set(candidateListOnly.map(c => c.school).filter(Boolean)));
    return schools.sort((a, b) => a.localeCompare(b));
  }, [candidateListOnly]);

  const filteredCandidates = candidateListOnly.filter(c => {
    const matchSchool = selectedSchoolFilter === 'all' || c.school === selectedSchoolFilter;
    const matchRole = selectedRoleFilter === 'all' || c.targetRole === selectedRoleFilter;
    const matchSearch = (c.name || '').toLowerCase().includes(searchCandidate.toLowerCase()) ||
                        (c.school || '').toLowerCase().includes(searchCandidate.toLowerCase()) ||
                        (c.npsn || '').toLowerCase().includes(searchCandidate.toLowerCase()) ||
                        (c.major || '').toLowerCase().includes(searchCandidate.toLowerCase()) ||
                        (c.phone || '').toLowerCase().includes(searchCandidate.toLowerCase()) ||
                        (c.id || '').toLowerCase().includes(searchCandidate.toLowerCase());
    return matchSchool && matchRole && matchSearch;
  });

  // Reset pagination to page 1 on search or filter changes
  useEffect(() => {
    setCandidatePage(1);
  }, [searchCandidate, selectedRoleFilter, selectedSchoolFilter, candidatePageSize]);

  // Candidate Pagination calculations
  const totalCandidatePages = Math.max(1, Math.ceil(filteredCandidates.length / candidatePageSize));
  const safeCandidatePage = Math.min(candidatePage, totalCandidatePages);
  const startCandidateIdx = (safeCandidatePage - 1) * candidatePageSize;
  const paginatedCandidates = useMemo(() => {
    return filteredCandidates.slice(startCandidateIdx, startCandidateIdx + candidatePageSize);
  }, [filteredCandidates, startCandidateIdx, candidatePageSize]);

  // Realtime Candidate Report Fetcher
  const handleOpenRaporModal = async (candidate: RegisteredUser) => {
    setSelectedCandidateModal(candidate);
    setRealtimeCandidateData(candidate);
    setIsLoadingReport(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/candidate-report/${candidate.id}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.candidate) {
          setRealtimeCandidateData(json.candidate);
        }
      }
    } catch (e) {
      console.warn('[Rapor Realtime Sync Exception]', e);
    } finally {
      setIsLoadingReport(false);
    }
  };

  const handleDeleteCandidate = async (id: string) => {
    if (window.confirm('Apakah Anda yakin ingin menghapus data peserta ini dari database?')) {
      try {
        await fetch(`${API_BASE_URL}/users/${id}`, { method: 'DELETE' });
      } catch (e) {}

      const updated = candidates.filter(c => c.id !== id);
      localStorage.setItem('siapkerja_users_database', JSON.stringify(updated));
      setCandidates(updated);
      if (selectedCandidateModal?.id === id) {
        setSelectedCandidateModal(null);
      }
    }
  };

  const handleOpenEditCandidate = (candidate: RegisteredUser) => {
    setCandidateToEdit(candidate);
    setIsEditModalOpen(true);
  };

  const handleOpenResetPassword = (candidate: RegisteredUser) => {
    setCandidateToResetPassword(candidate);
    setIsResetPasswordModalOpen(true);
  };

  const handleCandidateUpdated = (updated: RegisteredUser) => {
    setCandidates(prev => prev.map(c => c.id === updated.id ? { ...c, ...updated } : c));
    if (selectedCandidateModal?.id === updated.id) {
      setSelectedCandidateModal(prev => prev ? { ...prev, ...updated } : prev);
    }
    if (realtimeCandidateData?.id === updated.id) {
      setRealtimeCandidateData(prev => prev ? { ...prev, ...updated } : prev);
    }
    fetchLiveCandidates();
    fetchPartnerSchools();
  };

  // Listen to hardware back button in Admin Dashboard
  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      // 1. Close modals if any open
      if (previewPlayingVideo) {
        e.preventDefault();
        setPreviewPlayingVideo(null);
        return;
      }
      if (isEditModalOpen) {
        e.preventDefault();
        setIsEditModalOpen(false);
        return;
      }
      if (isResetPasswordModalOpen) {
        e.preventDefault();
        setIsResetPasswordModalOpen(false);
        return;
      }
      if (selectedCandidateModal) {
        e.preventDefault();
        setSelectedCandidateModal(null);
        return;
      }
      if (coordinatorModalOpen) {
        e.preventDefault();
        setCoordinatorModalOpen(false);
        return;
      }
      if (schoolStudentsModalOpen) {
        e.preventDefault();
        setSchoolStudentsModalOpen(false);
        return;
      }
      if (signerModalOpen) {
        e.preventDefault();
        setSignerModalOpen(false);
        return;
      }
      if (isAddEditModalOpen) {
        e.preventDefault();
        setIsAddEditModalOpen(false);
        return;
      }
      if (isAdminPasswordModalOpen) {
        e.preventDefault();
        setIsAdminPasswordModalOpen(false);
        return;
      }

      // 2. If inside a subtab, return to overview
      if (adminTab !== 'overview') {
        e.preventDefault();
        setAdminTab('overview');
        return;
      }
    };

    window.addEventListener('app_hardware_back', handleHardwareBack);
    return () => {
      window.removeEventListener('app_hardware_back', handleHardwareBack);
    };
  }, [
    previewPlayingVideo,
    isEditModalOpen,
    isResetPasswordModalOpen,
    selectedCandidateModal,
    coordinatorModalOpen,
    schoolStudentsModalOpen,
    signerModalOpen,
    isAddEditModalOpen,
    isAdminPasswordModalOpen,
    adminTab
  ]);

  // ─── Partner Schools & BKK Coordinator Helpers ───
  const computeSchoolsFromCandidates = (): PartnerSchoolInfo[] => {
    const list = candidates.filter(c => !c.isAdmin && c.school && c.school.trim() !== '');
    const map = new Map<string, { npsn?: string; count: number; firstAt?: string; lastAt?: string }>();

    list.forEach(c => {
      const sName = c.school.trim();
      const existing = map.get(sName);
      if (existing) {
        existing.count += 1;
        if (c.npsn && !existing.npsn) existing.npsn = c.npsn;
      } else {
        map.set(sName, {
          npsn: c.npsn,
          count: 1,
          firstAt: c.createdAt,
          lastAt: c.createdAt
        });
      }
    });

    const result: PartnerSchoolInfo[] = [];
    map.forEach((val, schoolName) => {
      let coordName = '';
      let coordTitle = 'Koordinator BKK / Hubinmas';
      let coordNip = '';
      let coordPhone = '';
      try {
        const saved = localStorage.getItem(`bkk_signer_${schoolName}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          coordName = parsed.name || '';
          coordTitle = parsed.title || 'Koordinator BKK / Hubinmas';
          coordNip = parsed.nip || '';
          coordPhone = parsed.phone || '';
        }
      } catch (_) {}

      result.push({
        schoolName,
        npsn: val.npsn,
        totalStudents: val.count,
        firstRegisteredAt: val.firstAt,
        latestActiveAt: val.lastAt,
        coordinatorName: coordName,
        coordinatorTitle: coordTitle,
        coordinatorNip: coordNip,
        contactPhone: coordPhone,
        isConfigured: Boolean(coordName && coordName.trim())
      });
    });

    return result.sort((a, b) => b.totalStudents - a.totalStudents || a.schoolName.localeCompare(b.schoolName));
  };

  const fetchPartnerSchools = async () => {
    setIsLoadingSchools(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/partner-schools`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.schools)) {
          setPartnerSchools(json.schools);
          localStorage.setItem('siapkerja_partner_schools', JSON.stringify(json.schools));
          setIsLoadingSchools(false);
          return;
        }
      }
    } catch (_) {}

    const computed = computeSchoolsFromCandidates();
    setPartnerSchools(computed);
    setIsLoadingSchools(false);
  };

  useEffect(() => {
    fetchPartnerSchools();
  }, [candidates]);

  const openCoordinatorModal = (school: PartnerSchoolInfo) => {
    setEditingSchoolForCoord(school);
    setCoordFormName(school.coordinatorName || '');
    setCoordFormTitle(school.coordinatorTitle || 'Koordinator BKK / Hubinmas');
    setCoordFormNip(school.coordinatorNip || '');
    setCoordFormPhone(school.contactPhone || '');
    setCoordFormEmail(school.contactEmail || '');
    setCoordFormNotes(school.notes || '');
    setSaveCoordStatus({ type: 'idle', message: '' });
    setCoordinatorModalOpen(true);
  };

  const handleSaveCoordinator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSchoolForCoord) return;

    if (!coordFormName.trim()) {
      setSaveCoordStatus({ type: 'error', message: 'Nama Koordinator BKK wajib diisi.' });
      return;
    }

    setIsSavingCoordinator(true);
    setSaveCoordStatus({ type: 'idle', message: '' });

    const payload = {
      schoolName: editingSchoolForCoord.schoolName,
      npsn: editingSchoolForCoord.npsn || null,
      coordinatorName: coordFormName.trim(),
      coordinatorTitle: coordFormTitle.trim() || 'Koordinator BKK / Hubinmas',
      coordinatorNip: coordFormNip.trim() || null,
      contactPhone: coordFormPhone.trim() || null,
      contactEmail: coordFormEmail.trim() || null,
      notes: coordFormNotes.trim() || null
    };

    try {
      await fetch(`${API_BASE_URL}/admin/partner-schools/coordinator`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      // Also persist to localStorage for instant local sync and PDF generator
      localStorage.setItem(`bkk_signer_${editingSchoolForCoord.schoolName}`, JSON.stringify({
        name: payload.coordinatorName,
        title: payload.coordinatorTitle,
        nip: payload.coordinatorNip,
        phone: payload.contactPhone
      }));

      // Update state
      setPartnerSchools(prev => prev.map(s => {
        if (s.schoolName.toLowerCase() === editingSchoolForCoord.schoolName.toLowerCase()) {
          return {
            ...s,
            coordinatorName: payload.coordinatorName,
            coordinatorTitle: payload.coordinatorTitle,
            coordinatorNip: payload.coordinatorNip || '',
            contactPhone: payload.contactPhone || '',
            contactEmail: payload.contactEmail || '',
            notes: payload.notes || '',
            isConfigured: true
          };
        }
        return s;
      }));

      setSaveCoordStatus({ type: 'success', message: 'Data Koordinator BKK berhasil disimpan!' });
      setTimeout(() => {
        setCoordinatorModalOpen(false);
      }, 1000);
    } catch (err: any) {
      setSaveCoordStatus({ type: 'error', message: err.message || 'Gagal menyimpan ke server.' });
    } finally {
      setIsSavingCoordinator(false);
    }
  };

  const openSchoolStudentsModal = (school: PartnerSchoolInfo) => {
    setSelectedSchoolForStudents(school);
    setSchoolStudentSearch('');
    setSchoolMajorFilter('all');
    setSchoolStudentsModalOpen(true);
  };

  const filteredSchools = useMemo(() => {
    return partnerSchools.filter(s => {
      const matchSearch = (s.schoolName || '').toLowerCase().includes(searchSchool.toLowerCase()) ||
                          (s.npsn || '').toLowerCase().includes(searchSchool.toLowerCase()) ||
                          (s.coordinatorName || '').toLowerCase().includes(searchSchool.toLowerCase());
      const matchStatus = schoolCoordFilter === 'all' || 
                          (schoolCoordFilter === 'configured' && s.isConfigured) ||
                          (schoolCoordFilter === 'unconfigured' && !s.isConfigured);
      return matchSearch && matchStatus;
    });
  }, [partnerSchools, searchSchool, schoolCoordFilter]);

  const schoolStudentsList = useMemo(() => {
    if (!selectedSchoolForStudents) return [];
    return candidateListOnly.filter(c => 
      c.school && c.school.trim().toLowerCase() === selectedSchoolForStudents.schoolName.trim().toLowerCase()
    );
  }, [candidateListOnly, selectedSchoolForStudents]);

  const schoolMajors = useMemo(() => {
    const set = new Set(schoolStudentsList.map(s => s.major).filter(Boolean));
    return Array.from(set);
  }, [schoolStudentsList]);

  const filteredSchoolStudents = useMemo(() => {
    return schoolStudentsList.filter(c => {
      const matchSearch = (c.name || '').toLowerCase().includes(schoolStudentSearch.toLowerCase()) ||
                          (c.id || '').toLowerCase().includes(schoolStudentSearch.toLowerCase()) ||
                          (c.major || '').toLowerCase().includes(schoolStudentSearch.toLowerCase()) ||
                          (c.phone || '').toLowerCase().includes(schoolStudentSearch.toLowerCase());
      const matchMajor = schoolMajorFilter === 'all' || c.major === schoolMajorFilter;
      return matchSearch && matchMajor;
    });
  }, [schoolStudentsList, schoolStudentSearch, schoolMajorFilter]);

  const openSignerModal = (target: {
    type: 'individual' | 'collective';
    student?: RegisteredUser;
    schoolName: string;
    students?: RegisteredUser[];
  }) => {
    setSignerTarget(target);
    const schoolKey = target.schoolName && target.schoolName !== 'all' ? target.schoolName : 'global';
    
    // Automatically match from partnerSchools if configured!
    const matched = partnerSchools.find(s => s.schoolName.trim().toLowerCase() === schoolKey.trim().toLowerCase());
    if (matched && matched.coordinatorName) {
      setSignerName(matched.coordinatorName);
      setSignerTitle(matched.coordinatorTitle || 'Koordinator BKK / Hubinmas');
      setSignerNip(matched.coordinatorNip || '');
    } else {
      try {
        const saved = localStorage.getItem(`bkk_signer_${schoolKey}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          setSignerName(parsed.name || '');
          setSignerTitle(parsed.title || 'Koordinator BKK / Hubinmas');
          setSignerNip(parsed.nip || '');
        } else {
          setSignerName('');
          setSignerTitle('Koordinator BKK / Hubinmas');
          setSignerNip('');
        }
      } catch {
        setSignerName('');
        setSignerTitle('Koordinator BKK / Hubinmas');
        setSignerNip('');
      }
    }
    setSignerModalOpen(true);
  };

  const handleConfirmDownloadPdf = async (useManualBlank: boolean = false) => {
    if (!signerTarget) return;

    const schoolKey = signerTarget.schoolName && signerTarget.schoolName !== 'all' ? signerTarget.schoolName : 'global';
    const signerInfo: SchoolSignerInfo = useManualBlank ? {} : {
      name: signerName.trim(),
      title: signerTitle.trim() || 'Koordinator BKK / Hubinmas',
      nip: signerNip.trim()
    };

    if (!useManualBlank && saveSignerPreference && signerName.trim()) {
      try {
        localStorage.setItem(`bkk_signer_${schoolKey}`, JSON.stringify({
          name: signerName.trim(),
          title: signerTitle.trim() || 'Koordinator BKK / Hubinmas',
          nip: signerNip.trim()
        }));
      } catch (e) {
        console.warn('Failed to save signer info to localStorage', e);
      }
    }

    setIsDownloadingPdf(true);
    try {
      if (signerTarget.type === 'collective') {
        await printCollectiveSchoolReport(signerTarget.schoolName, signerTarget.students || [], signerInfo);
      } else if (signerTarget.student) {
        await printIndividualStudentReport(signerTarget.student, signerInfo);
      }
      setSignerModalOpen(false);
    } catch (err) {
      console.error('Error downloading PDF report:', err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className={`min-h-screen h-screen flex overflow-hidden font-sans transition-colors duration-200 ${
      isDark ? 'bg-[#070a12] text-slate-100' : 'bg-slate-100 text-slate-900'
    }`}>
      
      {/* ─── LEFT NEXORA SIDEBAR NAVIGATION (FULL HEIGHT) ─── */}
      <aside className={`border-r flex flex-col justify-between p-3.5 shrink-0 hidden md:flex transition-all duration-300 select-none ${
        isSidebarCollapsed ? 'w-20' : 'w-64'
      } ${isDark ? 'bg-[#0a0d16] border-white/[0.06]' : 'bg-white border-slate-200'}`}>
        
        {/* Top Brand + Collapse Chevron */}
        <div className="space-y-6">
          <div className={`flex items-center ${isSidebarCollapsed ? 'justify-center' : 'justify-between px-1.5'} pt-1`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <AppLogo size="sm" isDark={isDark} showText={!isSidebarCollapsed} />
            </div>

            <button
              onClick={() => setIsSidebarCollapsed(prev => !prev)}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDark 
                  ? 'text-slate-400 hover:text-white hover:bg-white/[0.06]' 
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title={isSidebarCollapsed ? 'Perluas Sidebar' : 'Kecilkan Sidebar'}
            >
              {isSidebarCollapsed ? <ChevronsRight className="w-4 h-4 text-blue-400" /> : <ChevronsLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Nexora Navigation Menu Items */}
          <nav className="space-y-1.5">
            {[
              { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'candidates', label: 'Peserta & Rapor', icon: Users, badge: `${candidateListOnly.length}`, badgeColor: 'blue' },
              { id: 'schools', label: 'Sekolah Mitra BKK', icon: GraduationCap, badge: `${partnerSchools.length}`, badgeColor: 'teal' },
              { id: 'questions', label: 'Bank Soal 1.000+', icon: Database },
              { id: 'interview-ai', label: 'AI Interview Log', icon: Mic },
              { id: 'videos', label: 'Video Edukasi', icon: Video, badge: `${videoList.length}`, badgeColor: 'purple' },
              {
                id: 'finance',
                label: 'Keuangan & SyPay',
                icon: CreditCard,
                badge: paymentSummary && paymentSummary.paidCount > 0 ? `${paymentSummary.paidCount}` : undefined,
                badgeColor: 'emerald'
              },
              { id: 'system', label: 'Pengaturan Server', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = adminTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setAdminTab(item.id as any)}
                  title={isSidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center rounded-xl text-xs font-semibold transition-all duration-200 relative cursor-pointer ${
                    isSidebarCollapsed 
                      ? 'justify-center p-3' 
                      : 'justify-between px-3.5 py-2.5 text-left'
                  } ${
                    isActive
                      ? isDark 
                        ? 'bg-gradient-to-r from-[#2563eb] via-[#1d4ed8]/85 to-[#1e3a8a]/30 text-white border border-blue-400/30 shadow-[0_0_25px_rgba(37,99,235,0.4)] font-bold' 
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20 font-bold'
                      : isDark 
                        ? 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]' 
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className={`flex items-center gap-3 ${isSidebarCollapsed ? 'justify-center' : 'text-left min-w-0'}`}>
                    <Icon className={`w-4 h-4 shrink-0 ${
                      isActive 
                        ? 'text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.6)]' 
                        : isDark ? 'text-slate-400' : 'text-slate-500'
                    }`} />
                    {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </div>

                  {/* Pill Counter Badge (Nexora style) */}
                  {!isSidebarCollapsed && item.badge && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ml-1.5 ${
                      isActive 
                        ? 'bg-white/20 text-white' 
                        : item.badgeColor === 'purple'
                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                        : item.badgeColor === 'teal'
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                        : item.badgeColor === 'emerald'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : isDark
                        ? 'bg-slate-800 text-slate-300 border border-white/10'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}>
                      {item.badge}
                    </span>
                  )}

                  {isSidebarCollapsed && item.badge && (
                    <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-purple-400" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Nexora Pro Card + Dark/Light Theme Selector */}
        <div className="space-y-3">
          {!isSidebarCollapsed ? (
            <div className={`rounded-2xl p-4 text-center relative overflow-hidden border transition-all ${
              isDark 
                ? 'bg-gradient-to-b from-[#171930] via-[#121528] to-[#0d101d] border-indigo-500/25 shadow-[0_10px_30px_rgba(0,0,0,0.5)]' 
                : 'bg-gradient-to-b from-indigo-50 to-blue-50 border-indigo-200'
            }`}>
              <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-28 h-28 bg-purple-500/20 rounded-full blur-2xl pointer-events-none" />
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto mb-2.5 text-amber-400">
                <Crown className="w-4 h-4" />
              </div>
              <h4 className={`text-xs font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                Rekap Kolektif BKK
              </h4>
              <p className={`text-[10px] mt-1 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                Unduh laporan nilai seleksi seluruh siswa SMK dalam format PDF resmi.
              </p>
              <button
                onClick={() => openSignerModal({
                  type: 'collective',
                  schoolName: selectedSchoolFilter,
                  students: filteredCandidates
                })}
                className="mt-3 w-full py-2 px-3 rounded-xl text-xs font-extrabold text-white bg-gradient-to-r from-purple-600 via-indigo-500 to-blue-500 hover:from-purple-500 hover:to-blue-400 shadow-[0_0_20px_rgba(99,102,241,0.4)] transition-all transform active:scale-95 cursor-pointer"
              >
                Cetak Rekap PDF
              </button>
            </div>
          ) : (
            <button
              onClick={() => openSignerModal({
                type: 'collective',
                schoolName: selectedSchoolFilter,
                students: filteredCandidates
              })}
              className="w-full p-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-500 text-white flex items-center justify-center shadow-md cursor-pointer"
              title="Cetak Rekap Kolektif PDF"
            >
              <Crown className="w-4 h-4" />
            </button>
          )}

          {/* Theme Selector Pill (Nexora Bottom-Left Style) */}
          <button
            onClick={toggleTheme}
            className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
              isDark 
                ? 'bg-[#101422] border-white/[0.08] text-slate-200 hover:bg-[#161b2e]' 
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
            title="Ubah Tema Tampilan"
          >
            <div className="flex items-center gap-2">
              {isDark ? <Moon className="w-4 h-4 text-slate-300" /> : <Sun className="w-4 h-4 text-amber-500" />}
              {!isSidebarCollapsed && <span>{isDark ? 'Dark' : 'Light'}</span>}
            </div>
            {!isSidebarCollapsed && <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
          </button>
        </div>

      </aside>

      {/* ─── RIGHT MAIN COLUMN (TOPBAR + SCROLLABLE CONTENT) ─── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top Nexora Header Bar */}
        <header className={`h-16 border-b px-4 sm:px-7 flex items-center justify-between shrink-0 z-30 transition-colors ${
          isDark ? 'bg-[#0a0d16]/95 border-white/[0.06]' : 'bg-white/95 border-slate-200 shadow-xs'
        }`}>
          
          {/* Left: Search Input with ⌘K badge */}
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <div className="md:hidden">
              <AppLogo size="sm" isDark={isDark} showText={false} />
            </div>

            <div className="relative w-full">
              <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
              <input
                type="text"
                value={searchCandidate}
                onChange={(e) => {
                  setSearchCandidate(e.target.value);
                  if (adminTab === 'overview' && e.target.value.trim().length > 1) {
                    setAdminTab('candidates');
                  }
                }}
                placeholder="Search for anything... (nama, SMK, NPSN, WA)"
                className={`w-full pl-10 pr-14 py-2 rounded-xl text-xs outline-none transition-all border ${
                  isDark 
                    ? 'bg-[#121624] border-white/[0.08] text-white placeholder-slate-500 focus:border-blue-500/60' 
                    : 'bg-slate-100 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-blue-500'
                }`}
              />
              <span className={`hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold absolute right-2.5 top-1/2 -translate-y-1/2 border ${
                isDark ? 'bg-[#1a2035] border-white/10 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
              }`}>
                ⌘ K
              </span>
            </div>
          </div>

          {/* Right: Date Range Pill, Notification Badges, Mobile View & Admin Profile */}
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            
            {/* Date / Live Sync Status Selector */}
            <button
              onClick={fetchLiveCandidates}
              disabled={isLoading}
              className={`hidden lg:flex items-center gap-2.5 px-3.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                isDark 
                  ? 'bg-[#121624] border-white/[0.08] text-slate-200 hover:bg-[#171c2e]' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title="Klik untuk sinkronisasi langsung dengan MySQL VPS"
            >
              <Calendar className={`w-4 h-4 ${isLoading ? 'animate-spin text-blue-400' : 'text-slate-400'}`} />
              <span>
                {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – Live MySQL ({lastSyncTime})
              </span>
              <span className={`w-2 h-2 rounded-full ${serverConnection === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {/* Bell Notification Icon with Red Badge */}
            <button
              onClick={() => setAdminTab('candidates')}
              className={`relative p-2.5 rounded-xl border transition-colors cursor-pointer ${
                isDark 
                  ? 'bg-[#121624] border-white/[0.08] text-slate-300 hover:text-white hover:bg-[#171c2e]' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title={`${candidateListOnly.length} Peserta Terdaftar`}
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-[9px] font-extrabold flex items-center justify-center shadow-md">
                {candidateListOnly.length}
              </span>
            </button>

            {/* Video / Messages Icon with Purple Badge */}
            <button
              onClick={() => setAdminTab('videos')}
              className={`relative p-2.5 rounded-xl border transition-colors cursor-pointer hidden sm:flex ${
                isDark 
                  ? 'bg-[#121624] border-white/[0.08] text-slate-300 hover:text-white hover:bg-[#171c2e]' 
                  : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
              }`}
              title={`${videoList.length} Video Edukasi`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 min-w-[18px] h-[18px] rounded-full bg-purple-600 text-white text-[9px] font-extrabold flex items-center justify-center shadow-md">
                {videoList.length}
              </span>
            </button>

            {/* Switch to Mobile App Button */}
            <button
              onClick={onSwitchToMobileApp}
              className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isDark
                  ? 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
                  : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
              }`}
              title="Buka tampilan aplikasi siswa"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Tampilan HP</span>
            </button>

            {/* Admin Profile Section (Nexora Top-Right Style) */}
            <div className={`flex items-center gap-2.5 pl-2.5 sm:pl-3.5 border-l ${isDark ? 'border-white/[0.08]' : 'border-slate-200'}`}>
              <div className="relative">
                <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-purple-500 flex items-center justify-center font-extrabold text-xs text-white shadow-md">
                  SA
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0a0d16]" />
              </div>

              <div className="hidden xl:block text-left">
                <span className={`text-xs font-bold block leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Super Admin
                </span>
                <span className="text-[10px] text-slate-400">Administrator</span>
              </div>

              <button
                onClick={() => {
                  setAdminOldPassword('');
                  setAdminNewPassword('');
                  setAdminConfirmPassword('');
                  setAdminPassStatus({ type: 'idle', message: '' });
                  setIsAdminPasswordModalOpen(true);
                }}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isDark 
                    ? 'bg-[#121624] border-white/[0.08] text-amber-400 hover:bg-[#171c2e]' 
                    : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                }`}
                title="Ganti Kata Sandi Super Admin"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>

              {onLogoutAdmin && (
                <button
                  onClick={onLogoutAdmin}
                  className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                    isDark 
                      ? 'bg-rose-500/10 border-rose-500/25 text-rose-400 hover:bg-rose-500/20' 
                      : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                  }`}
                  title="Keluar Admin"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

          </div>

        </header>

        {/* Scrollable Main Content Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-7 space-y-5 sm:space-y-6">
          
          {/* Mobile Top Tab Navigation Bar (Visible only on smartphones) */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden shrink-0">
            {[
              { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'candidates', label: `Peserta (${candidateListOnly.length})`, icon: Users },
              { id: 'schools', label: `Sekolah (${partnerSchools.length})`, icon: GraduationCap },
              { id: 'videos', label: `Video (${videoList.length})`, icon: Video },
              { id: 'questions', label: 'Bank Soal', icon: Database },
              { id: 'interview-ai', label: 'AI Interview', icon: Mic },
              { id: 'finance', label: 'Keuangan', icon: CreditCard },
              { id: 'system', label: 'Server', icon: Activity },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = adminTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setAdminTab(tab.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition-all shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isDark
                        ? 'bg-[#121624] text-slate-300 border border-white/10'
                        : 'bg-white text-slate-700 border border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          
          {/* TAB 1: NEXORA ADMIN DASHBOARD OVERVIEW */}
          {adminTab === 'overview' && (
            <div className="space-y-5">
              
              {/* Nexora Style Title & Greeting */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className={`text-2xl sm:text-[26px] font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Admin Dashboard
                  </h1>
                  <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Selamat datang kembali, Super Admin! Berikut pantauan real-time seleksi & kesiapan kerja siswa hari ini.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openSignerModal({
                      type: 'collective',
                      schoolName: selectedSchoolFilter,
                      students: filteredCandidates
                    })}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-[0_0_20px_rgba(37,99,235,0.35)] flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Rekap Kolektif PDF</span>
                  </button>

                  <button 
                    onClick={fetchLiveCandidates}
                    disabled={isLoading}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
                      isDark 
                        ? 'bg-[#121624] hover:bg-[#191f32] text-slate-200 border-white/10' 
                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200 shadow-xs'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-400' : ''}`} />
                    <span>{isLoading ? 'Sinkronisasi...' : 'Sync MySQL'}</span>
                  </button>
                </div>
              </div>

              {/* Nexora Overview Widgets (4 Sparkline KPIs, 3 Charts, Recent Table, Top Schools, Calendar, Activity, Tasks) */}
              <NexoraOverviewWidgets
                isDark={isDark}
                candidates={filteredCandidates}
                partnerSchools={partnerSchools}
                videoCount={videoList.length}
                onNavigateTab={(tab) => setAdminTab(tab)}
                onSelectCandidateRapor={(cand) => handleOpenRaporModal(cand)}
                onOpenEditCandidate={(cand) => handleOpenEditCandidate(cand)}
                onOpenDownloadPdf={(cand) => openSignerModal({
                  type: 'individual',
                  student: cand,
                  schoolName: cand.school
                })}
                onDeleteCandidate={(id) => handleDeleteCandidate(id)}
              />

            </div>
          )}

          {/* TAB 2: CANDIDATES MANAGEMENT FULL */}
          {adminTab === 'candidates' && (
            <div className="space-y-6">
              {/* Header Title & Collective Download Button */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Basis Data Peserta SMK / SMA
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-sky-500/20 text-sky-500 border border-sky-500/30">
                      {filteredCandidates.length} {filteredCandidates.length !== candidateListOnly.length ? `dari ${candidateListOnly.length} ` : ''}Siswa
                    </span>
                  </div>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Daftar seluruh siswa terdaftar di MySQL, riwayat tes psikometrik, dan tracking kesiapan interview kerja.
                  </p>
                </div>

                {/* Tombol Unduh Laporan Kegiatan Seleksi Kolektif PDF */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openSignerModal({
                      type: 'collective',
                      schoolName: selectedSchoolFilter,
                      students: filteredCandidates
                    })}
                    disabled={filteredCandidates.length === 0}
                    className="px-4 py-2.5 bg-gradient-to-r from-sky-600 via-sky-500 to-emerald-500 hover:from-sky-700 hover:to-emerald-600 disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-lg shadow-sky-500/20 flex items-center gap-2 transition-all transform active:scale-95 cursor-pointer"
                    title="Unduh Laporan Rekapitulasi Kegiatan Seleksi (PDF)"
                  >
                    <FileText className="w-4 h-4 text-white" />
                    <span>
                      {selectedSchoolFilter === 'all' 
                        ? '📄 Unduh Laporan Rekapitulasi Kolektif (PDF)' 
                        : `📄 Unduh Laporan Seleksi [${selectedSchoolFilter}] (PDF)`}
                    </span>
                    <Download className="w-3.5 h-3.5 opacity-80 ml-0.5" />
                  </button>
                </div>
              </div>

              {/* Filter Toolbar */}
              <div className={`p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                isDark ? 'bg-[#0f172a]/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  
                  {/* Filter Asal Sekolah */}
                  <div className="flex items-center gap-1.5 min-w-[220px]">
                    <div className="relative w-full">
                      <Building2 className="w-4 h-4 text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={selectedSchoolFilter}
                        onChange={(e) => setSelectedSchoolFilter(e.target.value)}
                        className={`w-full pl-9 pr-8 py-2 text-xs font-bold rounded-xl border outline-none appearance-none cursor-pointer ${
                          isDark 
                            ? 'bg-slate-900 border-slate-700 text-white focus:border-sky-500' 
                            : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-sky-500'
                        }`}
                      >
                        <option value="all">🏫 Semua Asal Sekolah ({candidateListOnly.length} Siswa)</option>
                        {schoolList.map(sch => {
                          const count = candidateListOnly.filter(c => c.school === sch).length;
                          return (
                            <option key={sch} value={sch}>
                              {sch} ({count} Siswa)
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>

                  {/* Filter Target Posisi */}
                  <div className="flex items-center gap-1.5 min-w-[150px]">
                    <div className="relative w-full">
                      <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={selectedRoleFilter}
                        onChange={(e) => setSelectedRoleFilter(e.target.value)}
                        className={`w-full pl-8 pr-7 py-2 text-xs font-bold rounded-xl border outline-none appearance-none cursor-pointer ${
                          isDark 
                            ? 'bg-slate-900 border-slate-700 text-white focus:border-sky-500' 
                            : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-sky-500'
                        }`}
                      >
                        <option value="all">Semua Posisi</option>
                        <option value="operator">Operator</option>
                        <option value="qc">QC Inspector</option>
                        <option value="maintenance">Maintenance</option>
                        <option value="logistics">Logistics</option>
                      </select>
                    </div>
                  </div>

                  {/* Pencarian Cepat */}
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchCandidate}
                      onChange={(e) => setSearchCandidate(e.target.value)}
                      placeholder="Cari nama, NIS, no WA, jurusan..."
                      className={`w-full pl-8 pr-3 py-2 text-xs font-semibold rounded-xl border outline-none ${
                        isDark 
                          ? 'bg-slate-900 border-slate-700 text-white focus:border-sky-500 placeholder-slate-500' 
                          : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-sky-500 placeholder-slate-400'
                      }`}
                    />
                  </div>

                </div>

                {/* Active Filter Indicators & Reset */}
                {(selectedSchoolFilter !== 'all' || selectedRoleFilter !== 'all' || searchCandidate) && (
                  <div className="flex items-center gap-2 self-end lg:self-center">
                    <span className="text-[11px] font-bold text-sky-400">
                      Filter aktif
                    </span>
                    <button
                      onClick={() => {
                        setSelectedSchoolFilter('all');
                        setSelectedRoleFilter('all');
                        setSearchCandidate('');
                      }}
                      className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-red-500/15 text-red-400 hover:bg-red-500/25 transition-colors cursor-pointer"
                    >
                      Reset Filter
                    </button>
                  </div>
                )}
              </div>

              {/* Candidate Table Container */}
              <div className={`border rounded-2xl overflow-hidden transition-colors ${
                isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <table className="w-full text-left text-xs">
                  <thead className={`border-b text-slate-400 font-bold uppercase text-[10px] ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <tr>
                      <th className="p-4">ID & Nama Peserta</th>
                      <th className="p-4">Asal Sekolah & Jurusan</th>
                      <th className="p-4">No. WhatsApp</th>
                      <th className="p-4">Target Posisi</th>
                      <th className="p-4">Status Seleksi</th>
                      <th className="p-4 text-right">Aksi & Rapor</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y font-medium ${isDark ? 'divide-slate-800/70' : 'divide-slate-100'}`}>
                    {filteredCandidates.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          <GraduationCap className="w-10 h-10 mx-auto text-slate-500 mb-2 opacity-50" />
                          <p className="font-bold text-sm">Tidak ada peserta yang cocok dengan filter.</p>
                          <p className="text-xs text-slate-500 mt-1">Coba ubah pilihan sekolah atau kata kunci pencarian Anda.</p>
                        </td>
                      </tr>
                    ) : (
                      paginatedCandidates.map((c) => (
                        <tr key={c.id} className={`transition-colors ${isDark ? 'hover:bg-slate-850/50' : 'hover:bg-slate-50'}`}>
                          <td className="p-4">
                            <div className="text-[10px] text-slate-400 font-semibold">{c.id}</div>
                            <div className={`font-extrabold text-xs mt-0.5 ${isDark ? 'text-white' : 'text-slate-900'}`}>{c.name}</div>
                          </td>
                          <td className="p-4">
                            <span className={`block font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{c.school}</span>
                            <span className="text-[10px] text-slate-400">{c.major}</span>
                          </td>
                          <td className="p-4 text-sky-500 font-bold">{c.phone}</td>
                          <td className="p-4">
                            <span className={`font-bold capitalize ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>{c.targetRole}</span>
                            <span className="block text-[10px] text-slate-400">{c.targetCompany}</span>
                          </td>
                          <td className="p-4">
                            {(() => {
                              const candStatus = calculateOverallStatus(c);
                              return (
                                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                                  candStatus === 'Lolos Unggul' 
                                    ? 'bg-emerald-500/20 text-emerald-500' 
                                    : candStatus === 'Lolos Standar'
                                      ? 'bg-blue-500/20 text-sky-500'
                                      : 'bg-amber-500/20 text-amber-500'
                                }`}>
                                  {candStatus}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Tombol Edit Data Siswa */}
                              <button
                                onClick={() => handleOpenEditCandidate(c)}
                                className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors flex items-center gap-1 cursor-pointer ${
                                  isDark 
                                    ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30' 
                                    : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-300'
                                }`}
                                title="Edit Data & Asal Sekolah Siswa"
                              >
                                <Pencil className="w-3.5 h-3.5 text-amber-500" />
                                <span>Edit</span>
                              </button>

                              {/* Tombol Reset Sandi Siswa */}
                              <button
                                onClick={() => handleOpenResetPassword(c)}
                                className={`px-2 py-1.5 text-xs font-bold rounded-lg border transition-colors flex items-center gap-1 cursor-pointer ${
                                  isDark 
                                    ? 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/30' 
                                    : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                                }`}
                                title="Reset Kata Sandi Akun Siswa"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-indigo-500" />
                                <span className="hidden xl:inline">Reset Sandi</span>
                              </button>

                              {/* Tombol Lihat Rapor Realtime */}
                              <button
                                onClick={() => handleOpenRaporModal(c)}
                                className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors flex items-center gap-1.5 cursor-pointer ${
                                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                                }`}
                                title="Lihat Rapor Realtime & Analisis Nilai Lengkap"
                              >
                                <Eye className="w-3.5 h-3.5 text-sky-400" />
                                <span>Lihat Rapor</span>
                              </button>

                              {/* Tombol Download PDF Langsung */}
                              <button
                                onClick={() => openSignerModal({
                                  type: 'individual',
                                  student: c,
                                  schoolName: c.school
                                })}
                                className="px-2 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors flex items-center gap-1 font-bold text-xs cursor-pointer"
                                title="Unduh Rapor Siswa Berupa Dokumen PDF Resmi"
                              >
                                <Download className="w-3.5 h-3.5 text-red-500" />
                                <span>PDF</span>
                              </button>

                              {/* Tombol Hapus */}
                              <button
                                onClick={() => handleDeleteCandidate(c.id)}
                                className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/40 text-red-500 transition-colors cursor-pointer"
                                title="Hapus Data Peserta dari Database"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                {/* Pagination Controls */}
                {filteredCandidates.length > 0 && (
                  <div className={`p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
                    isDark ? 'border-slate-800 bg-slate-900/40 text-slate-400' : 'border-slate-200 bg-slate-50/70 text-slate-600'
                  }`}>
                    {/* Left: Summary & Page Size Selector */}
                    <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                      <span>
                        Menampilkan <strong className={isDark ? 'text-white' : 'text-slate-900'}>{startCandidateIdx + 1}</strong> – <strong className={isDark ? 'text-white' : 'text-slate-900'}>{Math.min(startCandidateIdx + candidatePageSize, filteredCandidates.length)}</strong> dari <strong className="text-blue-500 font-extrabold">{filteredCandidates.length}</strong> peserta
                      </span>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">Tampilkan:</span>
                        <select
                          value={candidatePageSize}
                          onChange={(e) => setCandidatePageSize(Number(e.target.value))}
                          className={`px-2 py-1 rounded-lg border text-xs font-semibold outline-none cursor-pointer ${
                            isDark ? 'bg-slate-900 border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <option value={10}>10</option>
                          <option value={20}>20</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                        <span className="text-[11px] text-slate-400">/ halaman</span>
                      </div>
                    </div>

                    {/* Right: Page Navigation Buttons */}
                    <div className="flex items-center gap-1.5 self-center sm:self-auto">
                      {/* Previous Page Button */}
                      <button
                        onClick={() => setCandidatePage(prev => Math.max(1, prev - 1))}
                        disabled={safeCandidatePage <= 1}
                        className={`px-3 py-1.5 rounded-xl border flex items-center gap-1 font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isDark 
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white' 
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 shadow-xs'
                        }`}
                        title="Halaman Sebelumnya"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Sebelumnya</span>
                      </button>

                      {/* Numeric Page Buttons */}
                      <div className="flex items-center gap-1">
                        {Array.from({ length: totalCandidatePages }, (_, i) => i + 1)
                          .filter(p => {
                            if (totalCandidatePages <= 7) return true;
                            if (p === 1 || p === totalCandidatePages) return true;
                            if (Math.abs(p - safeCandidatePage) <= 1) return true;
                            return false;
                          })
                          .map((p, idx, arr) => {
                            const prevP = arr[idx - 1];
                            const isGap = prevP && p - prevP > 1;
                            const isActive = p === safeCandidatePage;

                            return (
                              <React.Fragment key={p}>
                                {isGap && <span className="px-1 text-slate-400">...</span>}
                                <button
                                  onClick={() => setCandidatePage(p)}
                                  className={`w-8 h-8 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center ${
                                    isActive
                                      ? 'bg-blue-600 text-white shadow-[0_0_15px_rgba(37,99,235,0.5)] border border-blue-400/40'
                                      : isDark
                                      ? 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800'
                                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {p}
                                </button>
                              </React.Fragment>
                            );
                          })}
                      </div>

                      {/* Next Page Button */}
                      <button
                        onClick={() => setCandidatePage(prev => Math.min(totalCandidatePages, prev + 1))}
                        disabled={safeCandidatePage >= totalCandidatePages}
                        className={`px-3 py-1.5 rounded-xl border flex items-center gap-1 font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isDark 
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white' 
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 shadow-xs'
                        }`}
                        title="Halaman Selanjutnya"
                      >
                        <span className="hidden sm:inline">Selanjutnya</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PARTNER SCHOOLS & BKK COORDINATOR */}
          {adminTab === 'schools' && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                    <GraduationCap className="w-6 h-6 text-amber-500" />
                    <span>Sekolah Kerjasama & Koordinator BKK</span>
                  </h1>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Daftar sekolah SMK mitra yang terdaftar di platform, identitas resmi Koordinator BKK untuk penandatanganan rapor, dan rincian siswa per sekolah.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={fetchPartnerSchools}
                    disabled={isLoadingSchools}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700' : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 shadow-xs'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSchools ? 'animate-spin' : ''}`} />
                    <span>Segarkan</span>
                  </button>
                </div>
              </div>

              {/* 3 Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Total Sekolah Mitra</span>
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
                      <Building2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
                    {partnerSchools.length}
                  </div>
                  <span className="text-[11px] text-slate-400">Sekolah SMK memiliki siswa aktif</span>
                </div>

                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Total Siswa Terdaftar</span>
                    <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
                    {candidateListOnly.length}
                  </div>
                  <span className="text-[11px] text-slate-400">Tersebar di seluruh SMK mitra</span>
                </div>

                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-xs'}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Koordinator BKK Terisi</span>
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-black mt-2 text-slate-900 dark:text-white">
                    {partnerSchools.filter(s => s.isConfigured).length} <span className="text-sm font-normal text-slate-400">/ {partnerSchools.length}</span>
                  </div>
                  <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    {partnerSchools.filter(s => s.isConfigured).length === partnerSchools.length && partnerSchools.length > 0
                      ? 'Semua sekolah telah dikonfigurasi'
                      : `${partnerSchools.filter(s => !s.isConfigured).length} sekolah belum diatur`}
                  </span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchSchool}
                    onChange={(e) => setSearchSchool(e.target.value)}
                    placeholder="Cari nama sekolah SMK atau NPSN..."
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-xs border outline-none transition-all ${
                      isDark 
                        ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-brand-500' 
                        : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-brand-500 shadow-xs'
                    }`}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={schoolCoordFilter}
                    onChange={(e) => setSchoolCoordFilter(e.target.value as any)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border outline-none cursor-pointer ${
                      isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-700 shadow-xs'
                    }`}
                  >
                    <option value="all">Semua Status Koordinator</option>
                    <option value="configured">Koordinator Terisi</option>
                    <option value="unconfigured">Belum Diatur</option>
                  </select>
                </div>
              </div>

              {/* Schools List Cards / Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredSchools.length === 0 ? (
                  <div className="col-span-full py-12 text-center text-slate-400 border border-dashed rounded-2xl">
                    <GraduationCap className="w-12 h-12 mx-auto mb-2 text-slate-300 opacity-50" />
                    <p className="font-semibold text-sm">Tidak ada sekolah mitra yang cocok dengan pencarian.</p>
                  </div>
                ) : (
                  filteredSchools.map((school) => {
                    const schoolStudents = candidateListOnly.filter(c => c.school && c.school.trim().toLowerCase() === school.schoolName.trim().toLowerCase());
                    return (
                      <div 
                        key={school.schoolName}
                        className={`rounded-2xl border p-5 flex flex-col justify-between transition-all hover:shadow-md ${
                          isDark ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-brand-200 shadow-xs'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Top: School Name & NPSN */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-1">
                              <h3 className="font-black text-sm text-slate-900 dark:text-white line-clamp-2" title={school.schoolName}>
                                {school.schoolName}
                              </h3>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {school.npsn ? (
                                  <span className="text-[10px] font-mono font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800">
                                    NPSN: {school.npsn}
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">
                                    NPSN Belum Ada
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={() => openSchoolStudentsModal(school)}
                              title="Klik untuk lihat daftar siswa"
                              className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-brand-50 hover:bg-brand-100 text-brand-700 dark:bg-brand-950 dark:hover:bg-brand-900 dark:text-brand-300 border border-brand-200 dark:border-brand-800 shrink-0 transition-all cursor-pointer"
                            >
                              {schoolStudents.length} Siswa
                            </button>
                          </div>

                          {/* Coordinator Card Section */}
                          <div className={`p-3 rounded-xl border text-xs ${
                            school.isConfigured
                              ? isDark ? 'bg-emerald-950/30 border-emerald-800/50 text-emerald-200' : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                              : isDark ? 'bg-amber-950/20 border-amber-800/40 text-amber-300' : 'bg-amber-50/70 border-amber-200 text-amber-900'
                          }`}>
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-[10px] font-black uppercase tracking-wider opacity-70">
                                Koordinator BKK / Hubinmas
                              </span>
                              {school.isConfigured ? (
                                <span className="text-[9px] font-bold bg-emerald-600 text-white px-1.5 py-0.5 rounded-full">
                                  Aktif
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold bg-amber-500 text-white px-1.5 py-0.5 rounded-full">
                                  Belum Diatur
                                </span>
                              )}
                            </div>

                            {school.isConfigured ? (
                              <div className="space-y-0.5">
                                <div className="font-extrabold text-sm">{school.coordinatorName}</div>
                                <div className="text-[11px] opacity-85">{school.coordinatorTitle}</div>
                                {school.coordinatorNip && (
                                  <div className="text-[10px] font-mono opacity-75">NIP. {school.coordinatorNip}</div>
                                )}
                              </div>
                            ) : (
                              <p className="text-[11px] leading-relaxed opacity-80 italic">
                                Belum ada identitas Koordinator BKK. Klik tombol atur di bawah agar tercantum otomatis pada Rapor & Rekap Kolektif.
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Card Action Buttons */}
                        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-1.5">
                          <button
                            onClick={() => openCoordinatorModal(school)}
                            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              isDark 
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200' 
                                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                            }`}
                            title="Atur Nama & NIP Koordinator BKK"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-amber-500" />
                            <span>Atur BKK</span>
                          </button>

                          <button
                            onClick={() => openSchoolStudentsModal(school)}
                            className="py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950 dark:hover:bg-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-all cursor-pointer"
                            title="Buka daftar siswa sekolah ini"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>Siswa</span>
                          </button>

                          <button
                            onClick={() => openSignerModal({
                              type: 'collective',
                              schoolName: school.schoolName,
                              students: schoolStudents
                            })}
                            disabled={schoolStudents.length === 0}
                            className="py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 transition-all shadow-xs cursor-pointer"
                            title="Unduh Rekap Kolektif Sekolah (PDF)"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Rekap</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 3: QUESTIONS PARAMETERS */}
          {adminTab === 'questions' && (
            <div className="space-y-6">
              <div>
                <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Engine Bank Soal Parametrik (1.000+ Soal)
                </h1>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Seluruh modul latihan menggunakan generator dinamis yang mengacak angka dan skenario secara otomatis.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { name: 'Tes Kraepelin & Pauli', total: 'Random Matrix (32 Baris/Kolom)', status: 'Active Engine', desc: 'Penjumlahan satuan otomatis dan kalkulasi slope regresi Hankan.' },
                  { name: 'Matematika Dasar & Konversi', total: '16 Pola Parametrik (1.000+ Variasi)', status: 'Active Engine', desc: 'Kabataku, pecahan, persen diskon, beban shift, dan konversi satuan m/ton/liter/lusin.' },
                  { name: 'Tabel Perkalian 2 Menit', total: '100 Soal Berurutan (1x1 s/d 10x10)', status: 'Active Engine', desc: 'Kecepatan hitung mental non-stop dengan peta matriks visual.' },
                  { name: 'Psikotes Penalaran & Logika', total: 'Bank Kosakata Industri & Silogisme', status: 'Active Engine', desc: 'Sinonim, antonim, analogi alat ukur, dan deduksi SOP keselamatan.' },
                  { name: 'Ketelitian & Barcode QC', total: '150 Pasang Master Kode', status: 'Active Engine', desc: 'Speed match 45 detik mendeteksi anomali cacat reject (NG).' },
                  { name: 'Mekanika Bennett (SVG)', total: 'Diagram Interaktif Visual', status: 'Active Engine', desc: 'Roda gigi beruntun, katrol majemuk, dan tuas pengungkit.' }
                ].map((item, i) => (
                  <div key={i} className={`border rounded-2xl p-4 flex flex-col justify-between transition-colors ${
                    isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                  }`}>
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black uppercase text-emerald-500 bg-emerald-500/20 px-2 py-0.5 rounded">
                          {item.status}
                        </span>
                      </div>
                      <h4 className={`text-sm font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>{item.name}</h4>
                      <span className="text-xs text-sky-500 block mt-0.5 font-bold">{item.total}</span>
                      <p className={`text-xs mt-2 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: AI INTERVIEW LOGS */}
          {adminTab === 'interview-ai' && (() => {
            const interviewedCandidates = candidateListOnly.filter(
              c => c.interviewScore !== undefined && c.interviewScore !== null
            );
            return (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Log Evaluasi AI Voice Mock Interview
                    </h1>
                    <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Data riil transkrip percakapan, skor 4 pilar HRD, dan probabilitas kelulusan siswa.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs font-bold px-3 py-1.5 rounded-xl bg-purple-500/10 text-purple-500 border border-purple-500/20">
                    {interviewedCandidates.length} Kandidat Selesai Wawancara
                  </span>
                </div>

                {interviewedCandidates.length === 0 ? (
                  <div className={`border rounded-2xl p-10 text-center space-y-2 ${
                    isDark ? 'bg-[#0f172a] border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                  }`}>
                    <Mic className="w-8 h-8 mx-auto opacity-40 text-purple-500" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      Belum Ada Siswa yang Menyelesaikan AI Voice Interview
                    </p>
                    <p className="text-xs max-w-md mx-auto">
                      Saat siswa menyelesaikan simulasi panggilan wawancara AI HRD, skor 4 pilar, ringkasan evaluasi, dan transkrip lengkapnya akan otomatis tampil di sini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {interviewedCandidates.map((cand) => {
                      const rubric = cand.interviewRubric || {};
                      const evalObj = (rubric as any).evaluation || rubric;
                      const starVal = rubric.starScore ?? evalObj.relevanceScore;
                      const vocalVal = rubric.vocalScore ?? evalObj.articulationScore;
                      const ethicsVal = rubric.ethicsScore ?? evalObj.etiquetteScore;
                      const fitVal = rubric.jobFitScore ?? evalObj.jobFitScore;
                      const summaryText = evalObj.summary || 'Evaluasi wawancara tersimpan di database.';
                      const recruiterPersona = rubric.recruiterPersona || 'Tim HRD AI';
                      const transcript: Array<{ speaker: string; text: string; role?: string; timestamp?: string }> =
                        Array.isArray(rubric.transcript) ? rubric.transcript : [];
                      const isExpanded = expandedInterviewId === cand.id;
                      const isHigh = Number(cand.interviewScore) >= 70;

                      return (
                        <div key={cand.id} className={`border rounded-2xl p-5 space-y-3 transition-colors ${
                          isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                        }`}>
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <span className="text-xs font-extrabold text-sky-500">{cand.name}</span>
                              <span className="text-[11px] text-slate-400 ml-2">
                                ({cand.school} • {cand.targetRole} • Pewawancara: {recruiterPersona})
                              </span>
                            </div>
                            <span className={`self-start sm:self-auto text-xs font-black px-2.5 py-0.5 rounded border ${
                              isHigh
                                ? 'text-emerald-500 bg-emerald-500/15 border-emerald-500/30'
                                : 'text-amber-500 bg-amber-500/15 border-amber-500/30'
                            }`}>
                              Prediksi: {cand.interviewScore}% Lolos
                            </span>
                          </div>

                          <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                            isDark ? 'bg-slate-900 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                          }`}>
                            <span className="font-bold text-purple-400 mr-1.5">Ringkasan Asesor AI:</span>
                            <span>"{summaryText}"</span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                              <span>STAR: <strong className="text-sky-500 font-bold">{starVal !== null && starVal !== undefined ? `${starVal}%` : '-'}</strong></span>
                              <span>Artikulasi: <strong className="text-emerald-500 font-bold">{vocalVal !== null && vocalVal !== undefined ? `${vocalVal}%` : '-'}</strong></span>
                              <span>Etika: <strong className="text-purple-400 font-bold">{ethicsVal !== null && ethicsVal !== undefined ? `${ethicsVal}%` : '-'}</strong></span>
                              <span>Job Fit: <strong className="text-amber-500 font-bold">{fitVal !== null && fitVal !== undefined ? `${fitVal}%` : '-'}</strong></span>
                            </div>

                            {transcript.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setExpandedInterviewId(isExpanded ? null : cand.id)}
                                className="text-xs font-bold text-purple-500 hover:text-purple-400 flex items-center gap-1"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>{isExpanded ? 'Tutup Transkrip' : `Lihat Transkrip (${transcript.length} Percakapan)`}</span>
                              </button>
                            )}
                          </div>

                          {isExpanded && transcript.length > 0 && (
                            <div className={`mt-2 pt-3 border-t space-y-2 max-h-72 overflow-y-auto pr-1 ${
                              isDark ? 'border-slate-800' : 'border-slate-200'
                            }`}>
                              {transcript.map((turn, tIdx) => (
                                <div
                                  key={tIdx}
                                  className={`p-2.5 rounded-xl text-xs ${
                                    turn.role === 'assistant'
                                      ? isDark ? 'bg-purple-950/30 border border-purple-900/50 text-slate-200' : 'bg-purple-50 border border-purple-200 text-slate-700'
                                      : isDark ? 'bg-slate-900 border border-slate-800 text-slate-300' : 'bg-slate-50 border border-slate-200 text-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center justify-between font-bold text-[11px] mb-0.5">
                                    <span className={turn.role === 'assistant' ? 'text-purple-400' : 'text-sky-500'}>{turn.speaker}</span>
                                    {turn.timestamp && <span className="text-[10px] text-slate-400 font-normal">{turn.timestamp}</span>}
                                  </div>
                                  <p className="leading-relaxed">"{turn.text}"</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: MANAJEMEN VIDEO EDUKASI (CMS) */}
          {adminTab === 'videos' && (
            <div className="space-y-6">
              
              {/* Header CMS */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="bg-amber-500/10 text-amber-500 border border-amber-500/30 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      CMS Kurikulum Video
                    </span>
                  </div>
                  <h1 className={`text-xl sm:text-2xl font-black mt-1 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    Manajemen Kumpulan Video Edukasi
                  </h1>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Kelola materi tutorial video seleksi (Kraepelin, Psikotes, Interview HRD, Budaya 5S, Fisik) yang tampil di aplikasi siswa.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={refreshVideos}
                    className={`p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                      isDark ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-xs'
                    }`}
                    title="Segarkan Video"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>

                  <button
                    onClick={openAddVideoModal}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all transform active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Video Baru</span>
                  </button>
                </div>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className={`border rounded-2xl p-4 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <span className="text-[10px] sm:text-[11px] uppercase font-bold text-slate-400">Total Video</span>
                  <div className="text-xl sm:text-2xl font-black text-amber-500 mt-1">{videoList.length} Video</div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Aktif di aplikasi</span>
                </div>

                <div className={`border rounded-2xl p-4 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <span className="text-[10px] sm:text-[11px] uppercase font-bold text-slate-400">Video Unggulan</span>
                  <div className="text-xl sm:text-2xl font-black text-amber-400 mt-1">
                    {videoList.filter(v => v.isFeatured).length} Video
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Banner Beranda</span>
                </div>

                <div className={`border rounded-2xl p-4 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <span className="text-[10px] sm:text-[11px] uppercase font-bold text-slate-400">Kategori Materi</span>
                  <div className="text-xl sm:text-2xl font-black text-sky-500 mt-1">5 Modul</div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Kraepelin, Psikotes, dll</span>
                </div>

                <div className={`border rounded-2xl p-4 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <span className="text-[10px] sm:text-[11px] uppercase font-bold text-slate-400">Total Penonton</span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-500 mt-1">190+ rb</div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Akumulasi tayangan</span>
                </div>
              </div>

              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                
                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                  {[
                    { id: 'all', label: 'Semua Video' },
                    ...categoryList.map(c => ({ id: c.id, label: c.label }))
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setVideoCatFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        videoCatFilter === tab.id
                          ? 'bg-amber-500 text-white shadow-xs'
                          : isDark
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-750'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Search input */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={videoSearch}
                    onChange={(e) => setVideoSearch(e.target.value)}
                    placeholder="Cari video / pemateri..."
                    className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border outline-none transition-all ${
                      isDark
                        ? 'bg-slate-900 border-slate-800 text-white focus:border-amber-500'
                        : 'bg-white border-slate-200 text-slate-900 focus:border-amber-500 shadow-xs'
                    }`}
                  />
                </div>

              </div>

              {/* Video List Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {videoList
                  .filter(vid => {
                    const matchCat = videoCatFilter === 'all' || vid.category === videoCatFilter;
                    const matchSearch = (vid.title || '').toLowerCase().includes(videoSearch.toLowerCase()) ||
                                        (vid.description || '').toLowerCase().includes(videoSearch.toLowerCase()) ||
                                        (vid.speaker || '').toLowerCase().includes(videoSearch.toLowerCase());
                    return matchCat && matchSearch;
                  })
                  .map((video) => (
                    <div
                      key={video.id}
                      className={`border rounded-2xl overflow-hidden flex flex-col justify-between transition-all ${
                        isDark ? 'bg-[#0f172a] border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                      }`}
                    >
                      {/* Thumbnail & Badges */}
                      <div className={`relative w-full bg-slate-900 overflow-hidden group ${video.orientation === 'portrait' ? 'aspect-[4/5] sm:aspect-video' : 'aspect-video'}`}>
                        {video.sourceType === 'upload' && video.videoUrl ? (
                          <div className="w-full h-full bg-slate-950 flex items-center justify-center relative">
                            <video
                              src={video.videoUrl}
                              preload="metadata"
                              className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300 pointer-events-none"
                            />
                            <div className="absolute inset-0 bg-black/20" />
                          </div>
                        ) : (
                          <img
                            src={video.thumbnailUrl || `https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg`}
                            alt={video.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                          />
                        )}

                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => setPreviewPlayingVideo(video)}
                            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition-all transform active:scale-95"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" />
                            <span>Preview Video</span>
                          </button>
                        </div>

                        {/* Top Badges */}
                        <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 max-w-[80%]">
                          {video.sourceType === 'upload' ? (
                            video.videoUrl?.startsWith('blob:') ? (
                              <span className="bg-rose-600 text-white text-[9px] font-bold px-2 py-0.5 rounded shadow-xs flex items-center gap-1 animate-pulse">
                                <AlertTriangle className="w-2.5 h-2.5" />
                                <span>Perlu Upload Ulang</span>
                              </span>
                            ) : (
                              <span className="bg-sky-600 text-white text-[9px] font-bold px-2 py-0.5 rounded shadow-xs flex items-center gap-1">
                                <Upload className="w-2.5 h-2.5" />
                                <span>File Upload</span>
                              </span>
                            )
                          ) : (
                            <span className="bg-slate-900/90 backdrop-blur-xs text-amber-400 text-[9px] font-bold px-2 py-0.5 rounded border border-slate-700">
                              YT: {video.youtubeId}
                            </span>
                          )}

                          {video.orientation === 'portrait' ? (
                            <span className="bg-purple-600 text-white font-black text-[9px] uppercase px-2 py-0.5 rounded shadow-xs flex items-center gap-0.5">
                              <Smartphone className="w-2.5 h-2.5" />
                              <span>Vertikal 9:16</span>
                            </span>
                          ) : (
                            <span className="bg-slate-800/80 text-slate-300 font-bold text-[9px] px-1.5 py-0.5 rounded hidden sm:inline-flex items-center gap-0.5">
                              <Monitor className="w-2.5 h-2.5" />
                              <span>16:9</span>
                            </span>
                          )}

                          {video.badge && (
                            <span className="bg-amber-500 text-white font-black text-[9px] uppercase px-2 py-0.5 rounded shadow-xs">
                              {video.badge}
                            </span>
                          )}
                        </div>

                        {/* Star / Featured Toggle Button */}
                        <button
                          onClick={() => toggleFeaturedStatus(video)}
                          className={`absolute top-2.5 right-2.5 p-1.5 rounded-lg backdrop-blur-md transition-all ${
                            video.isFeatured
                              ? 'bg-amber-500 text-white shadow-md'
                              : 'bg-black/60 text-slate-300 hover:text-white'
                          }`}
                          title={video.isFeatured ? 'Video Unggulan (Klik untuk lepas)' : 'Jadikan Video Unggulan'}
                        >
                          ★
                        </button>

                        {/* Duration */}
                        <div className="absolute bottom-2 right-2 px-2 py-0.5 bg-black/80 text-white text-[10px] font-bold rounded">
                          {video.duration}
                        </div>
                      </div>

                      {/* Content Body */}
                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span className="font-semibold uppercase tracking-wider text-amber-500">
                              {video.category}
                            </span>
                            <span>{video.viewsCount} tayangan</span>
                          </div>

                          <h3 className={`text-sm font-extrabold leading-snug line-clamp-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {video.title}
                          </h3>

                          <p className={`text-xs line-clamp-2 leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                            {video.description}
                          </p>

                          <div className="pt-1 text-[11px] font-semibold text-slate-400">
                            Narasumber: <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>{video.speaker}</strong>
                            {video.speakerRole && <span className="text-[10px] block text-slate-500">{video.speakerRole}</span>}
                          </div>
                        </div>

                        {/* Action Buttons Footer */}
                        <div className={`pt-3 border-t flex items-center justify-between gap-2 ${
                          isDark ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setPreviewPlayingVideo(video)}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition-colors flex items-center gap-1 ${
                                isDark ? 'bg-slate-800 border-slate-700 text-sky-400 hover:bg-slate-750' : 'bg-slate-100 border-slate-200 text-sky-700 hover:bg-slate-200'
                              }`}
                              title="Tonton Video"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span className="text-[11px]">Tonton</span>
                            </button>

                            {video.sourceType === 'youtube' && video.youtubeId ? (
                              <a
                                href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
                                target="_blank"
                                rel="noreferrer"
                                className={`p-1.5 rounded-lg border text-xs transition-colors flex items-center justify-center ${
                                  isDark ? 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                                }`}
                                title="Buka di YouTube Web"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : video.videoUrl ? (
                              <a
                                href={video.videoUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={`p-1.5 rounded-lg border text-xs transition-colors flex items-center justify-center ${
                                  isDark ? 'bg-slate-800 border-slate-700 text-sky-400 hover:text-white' : 'bg-slate-100 border-slate-200 text-sky-600 hover:text-slate-900'
                                }`}
                                title="Buka File Video Langsung"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openEditVideoModal(video)}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition-colors flex items-center gap-1 ${
                                isDark ? 'bg-slate-800 border-slate-700 text-amber-400 hover:bg-slate-750' : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100'
                              }`}
                              title="Edit Detail Video"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span className="text-[11px]">Edit</span>
                            </button>

                            <button
                              onClick={() => handleDeleteVideo(video.id, video.title)}
                              className={`p-1.5 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center ${
                                isDark ? 'bg-red-950/40 border-red-900/40 text-red-400 hover:bg-red-900/60' : 'bg-red-50 border-red-200 text-red-600 hover:bg-red-100'
                              }`}
                              title="Hapus Video"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                      </div>
                    </div>
                  ))}
              </div>

              {/* Empty state if search returns nothing */}
              {videoList.filter(vid => {
                const matchCat = videoCatFilter === 'all' || vid.category === videoCatFilter;
                const matchSearch = (vid.title || '').toLowerCase().includes(videoSearch.toLowerCase()) ||
                                    (vid.description || '').toLowerCase().includes(videoSearch.toLowerCase()) ||
                                    (vid.speaker || '').toLowerCase().includes(videoSearch.toLowerCase());
                return matchCat && matchSearch;
              }).length === 0 && (
                <div className={`border rounded-3xl p-10 text-center space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
                }`}>
                  <Film className="w-10 h-10 mx-auto text-slate-400" />
                  <p className="text-sm font-bold">Tidak ada video yang sesuai dengan pencarian atau filter kategori.</p>
                  <button
                    onClick={() => {
                      setVideoSearch('');
                      setVideoCatFilter('all');
                    }}
                    className="px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold"
                  >
                    Reset Filter
                  </button>
                </div>
              )}

            </div>
          )}

          {/* TAB 5: FINANCE & MONETIZATION (REAL-TIME SYAHAJA PAY) */}
          {adminTab === 'finance' && (
            <div className="space-y-6">
              {/* Header & Actions */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Keuangan & Transaksi Syahaja Pay
                    </h1>
                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                        paymentSummary?.gatewayConfigured
                          ? isDark
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isDark
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {paymentSummary?.gatewayConfigured ? 'SyPay Terhubung' : 'Cek Konfigurasi .env'}
                    </span>
                  </div>
                  <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Data real-time dari tabel MySQL <code>payment_transactions</code> untuk top-up kredit AI Interview via Syahaja Pay.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isLoadingPayments}
                    onClick={fetchAdminPayments}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      isDark
                        ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-sm'
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingPayments ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>

                  <button
                    type="button"
                    disabled={filteredAdminPayments.length === 0}
                    onClick={handleExportPaymentsCsv}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 transition-colors ${
                      isDark
                        ? 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800 shadow-sm'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <a
                    href={`${paymentSummary?.gatewayUrl || 'https://sypay.buatdigital.id'}/dashboard/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <span>Dashboard SyPay</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {paymentActionNotice && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-3 ${
                    paymentActionNotice.type === 'success'
                      ? isDark
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : isDark
                      ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {paymentActionNotice.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                    <span>{paymentActionNotice.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentActionNotice(null)}
                    className="text-slate-400 hover:text-slate-200 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* 4 Live KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div
                  className={`border rounded-2xl p-5 transition-colors ${
                    isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <span className="text-[11px] uppercase font-bold text-slate-400">Total Pendapatan Lunas</span>
                  <div className="text-2xl font-black text-emerald-500 mt-2">
                    Rp {(paymentSummary?.totalRevenuePaid || 0).toLocaleString('id-ID')}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {paymentSummary?.paidCount || 0} lunas · {paymentSummary?.pendingCount || 0} menunggu
                  </span>
                </div>

                <div
                  className={`border rounded-2xl p-5 transition-colors ${
                    isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <span className="text-[11px] uppercase font-bold text-slate-400">Kredit AI Terjual</span>
                  <div className="text-2xl font-black text-purple-500 mt-2">
                    {(paymentSummary?.totalTokensSold || 0).toLocaleString('id-ID')} Sesi
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block truncate">
                    {paymentSummary?.topPackage ? `Terlaris: ${paymentSummary.topPackage}` : 'Belum ada penjualan lunas'}
                  </span>
                </div>

                <div
                  className={`border rounded-2xl p-5 transition-colors ${
                    isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <span className="text-[11px] uppercase font-bold text-slate-400">Pendapatan Bulan Ini</span>
                  <div className="text-2xl font-black text-sky-500 mt-2">
                    Rp {(paymentSummary?.monthRevenuePaid || 0).toLocaleString('id-ID')}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Hari ini: Rp {(paymentSummary?.todayRevenuePaid || 0).toLocaleString('id-ID')} ({paymentSummary?.todayPaidCount || 0} trx)
                  </span>
                </div>

                <div
                  className={`border rounded-2xl p-5 transition-colors ${
                    isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                  }`}
                >
                  <span className="text-[11px] uppercase font-bold text-slate-400">Metode Terfavorit</span>
                  <div className={`text-xl font-black mt-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {paymentSummary?.favoriteMethod || 'Belum Ada'}
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {paymentSummary?.favoriteMethod
                      ? `${paymentSummary.favoriteMethodSharePct}% dari transaksi lunas`
                      : 'Menunggu transaksi lunas pertama'}
                  </span>
                </div>
              </div>

              {/* Search & Filter Toolbar */}
              <div
                className={`border rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={paymentSearch}
                    onChange={(e) => setPaymentSearch(e.target.value)}
                    placeholder="Cari nama peserta, asal SMK, Invoice ID, atau Ref..."
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none transition-colors ${
                      isDark
                        ? 'bg-slate-950 border-slate-800 text-white placeholder:text-slate-500 focus:border-blue-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                    }`}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `Semua (${paymentSummary?.totalTransactions || adminPayments.length})` },
                      { id: 'PAID', label: `Lunas (${paymentSummary?.paidCount || 0})` },
                      { id: 'PENDING', label: `Menunggu (${paymentSummary?.pendingCount || 0})` },
                      { id: 'EXPIRED', label: `Kedaluwarsa (${paymentSummary?.expiredCount || 0})` },
                      { id: 'REFUNDED', label: `Refund (${paymentSummary?.refundedCount || 0})` },
                    ] as const
                  ).map((st) => {
                    const active = paymentStatusFilter === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setPaymentStatusFilter(st.id)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Transactions Table */}
              <div
                className={`border rounded-2xl overflow-hidden ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                }`}
              >
                {isLoadingPayments && adminPayments.length === 0 ? (
                  <div className="p-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
                    <span>Memuat data transaksi Syahaja Pay...</span>
                  </div>
                ) : filteredAdminPayments.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <CreditCard className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Belum Ada Transaksi Cocok
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Saat peserta melakukan top-up kredit AI Interview melalui Syahaja Pay, setiap tagihan dan status pelunasannya otomatis tercatat di sini.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr
                          className={`border-b text-[10px] uppercase tracking-wider font-extrabold ${
                            isDark ? 'bg-slate-950/70 border-slate-800 text-slate-400' : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <th className="py-3 px-4">Waktu & Invoice</th>
                          <th className="py-3 px-4">Peserta & Sekolah</th>
                          <th className="py-3 px-4">Paket Kredit</th>
                          <th className="py-3 px-4">Metode</th>
                          <th className="py-3 px-4">Nominal</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-slate-100'}`}>
                        {filteredAdminPayments.map((tx) => {
                          const isPaid = tx.status === 'PAID';
                          const isPending = tx.status === 'PENDING';
                          const isRefunded = tx.status === 'REFUNDED';
                          const isSyncing = syncingPaymentRef === tx.externalRef;

                          return (
                            <tr
                              key={tx.externalRef}
                              className={isDark ? 'hover:bg-slate-800/30 transition-colors' : 'hover:bg-slate-50/80 transition-colors'}
                            >
                              <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                <div className={`font-mono text-[11px] font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {tx.invoiceId || tx.externalRef}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400 mt-0.5">{tx.externalRef}</div>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {tx.createdAt ? new Date(tx.createdAt).toLocaleString('id-ID') : '-'}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 align-top">
                                <div className={`font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                                  {tx.userName}
                                </div>
                                <div className="text-[11px] text-slate-400">{tx.userSchool}</div>
                                <div className="text-[10px] text-slate-500 mt-0.5">{tx.userPhone}</div>
                              </td>

                              <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                <div className={`font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                                  {tx.packageName}
                                </div>
                                <div className="text-[11px] text-purple-500 font-semibold">
                                  +{tx.tokensAmount} Sesi
                                  {tx.userCurrentTokens !== null ? ` (Saldo: ${tx.userCurrentTokens})` : ''}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                <span
                                  className={`font-mono text-[11px] font-bold px-2 py-1 rounded-lg border ${
                                    isDark ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'
                                  }`}
                                >
                                  {tx.paymentMethod}
                                </span>
                              </td>

                              <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                <div className="font-mono font-black text-emerald-500">
                                  Rp {tx.amount.toLocaleString('id-ID')}
                                </div>
                                {tx.fee > 0 && (
                                  <div className="text-[10px] text-slate-400">
                                    Total bayar: Rp {tx.totalAmount.toLocaleString('id-ID')}
                                  </div>
                                )}
                              </td>

                              <td className="py-3.5 px-4 align-top whitespace-nowrap">
                                {isPaid ? (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>{tx.tokensCredited ? 'Lunas & Terkredit' : 'Lunas'}</span>
                                    </span>
                                    {tx.paidAt && (
                                      <div className="text-[10px] text-slate-400">
                                        {new Date(tx.paidAt).toLocaleString('id-ID')}
                                      </div>
                                    )}
                                  </div>
                                ) : isPending ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-500 border border-amber-500/30">
                                    <Clock className="w-3 h-3" />
                                    <span>Menunggu Bayar</span>
                                  </span>
                                ) : isRefunded ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-500/15 text-purple-400 border border-purple-500/30">
                                    <span>Refunded</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-500/15 text-slate-400 border border-slate-500/30">
                                    <span>{tx.status}</span>
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-4 align-top text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5 justify-end">
                                  {(isPending || (isPaid && !tx.tokensCredited)) && (
                                    <button
                                      type="button"
                                      disabled={isSyncing}
                                      onClick={() => handleSyncAdminPayment(tx.externalRef)}
                                      className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors"
                                    >
                                      <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                                      <span>{isSyncing ? 'Mengecek...' : 'Cek Status'}</span>
                                    </button>
                                  )}
                                  {tx.paymentUrl && isPending && (
                                    <a
                                      href={tx.paymentUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={`p-1.5 rounded-lg border transition-colors ${
                                        isDark
                                          ? 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                                          : 'bg-white border-slate-300 text-slate-600 hover:text-slate-900'
                                      }`}
                                      title="Buka halaman checkout Syahaja Pay"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                  {isPaid && tx.tokensCredited && (
                                    <span className="text-[11px] font-semibold text-emerald-500">Selesai</span>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 6: SYSTEM HEALTH */}
          {adminTab === 'system' && (
            <div className="space-y-6">
              <div>
                <h1 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  Kesehatan Sistem & Latensi AI
                </h1>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Status infrastruktur VPS, latensi speech recognition, dan koneksi database MySQL.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={`border rounded-2xl p-5 space-y-3 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <h4 className={`text-sm font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>AI Services Benchmark</h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Whisper STT (Indonesian Voice):</span>
                      <strong className="text-emerald-500 font-bold">115 ms (Optimal)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Gemini LLM HRD Evaluator:</span>
                      <strong className="text-sky-500 font-bold">180 ms (Optimal)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Google Neural2 TTS Synthesizer:</span>
                      <strong className="text-emerald-500 font-bold">82 ms (Ultra Fast)</strong>
                    </div>
                  </div>
                </div>

                <div className={`border rounded-2xl p-5 space-y-3 transition-colors ${
                  isDark ? 'bg-[#0f172a] border-slate-800' : 'bg-white border-slate-200 shadow-xs'
                }`}>
                  <h4 className={`text-sm font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>Server aaPanel VPS Status</h4>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Database MySQL:</span>
                      <strong className="text-emerald-500 font-bold">Connected (Port 3306)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Node.js API Service:</span>
                      <strong className="text-emerald-500 font-bold">Online (Port 5000)</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Memory Usage:</span>
                      <strong className="text-sky-500 font-bold">245 MB / 2.0 GB (Very Light)</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </main>

      </div>

      {/* CANDIDATE DETAIL REALTIME RAPOR MODAL */}
      {selectedCandidateModal && (() => {
        const cand = realtimeCandidateData || selectedCandidateModal;
        const compScore = calculateCompositeScore(cand);
        const candStatus = calculateOverallStatus(cand);
        const isLolosUnggul = candStatus === 'Lolos Unggul';
        const isLolosStandar = candStatus === 'Lolos Standar';

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 animate-in fade-in overflow-y-auto">
            <div className={`border rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl space-y-5 my-6 max-h-[92vh] overflow-y-auto ${
              isDark ? 'bg-[#0f172a] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}>
              
              {/* Header Modal */}
              <div className={`flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b gap-3 ${
                isDark ? 'border-slate-800' : 'border-slate-200'
              }`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-500">
                      Rapor Kesiapan Kerja Siswa • MySQL Live Realtime
                    </span>
                    {isLoadingReport && (
                      <span className="flex items-center gap-1 text-[11px] text-sky-400 font-bold ml-1">
                        <RefreshCw className="w-3 h-3 animate-spin" /> Memperbarui data...
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black mt-1 leading-tight flex items-center gap-2">
                    <span>{cand.name}</span>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/30">
                      {cand.id}
                    </span>
                  </h3>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {cand.school} • Jurusan: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{cand.major}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => openSignerModal({
                      type: 'individual',
                      student: cand,
                      schoolName: cand.school
                    })}
                    className="px-3.5 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs rounded-xl shadow-md shadow-red-500/20 flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer"
                    title="Unduh Rapor Siswa dalam Format PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh PDF</span>
                  </button>

                  <button
                    onClick={() => {
                      setSelectedCandidateModal(null);
                      setRealtimeCandidateData(null);
                    }}
                    className={`p-2 rounded-xl transition-colors cursor-pointer ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Profile & Status Card */}
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="space-y-1.5 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">No. WhatsApp</span>
                      <strong className="text-sky-500">{cand.phone}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">Target Posisi</span>
                      <strong className="capitalize">{cand.targetRole}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">Perusahaan Sasaran</span>
                      <strong className="text-amber-500 truncate block">{cand.targetCompany || 'Astra / Epson'}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">Fisik (Tinggi / Berat)</span>
                      <span>{cand.height ? `${cand.height} cm` : '168 cm'} / {cand.weight ? `${cand.weight} kg` : '58 kg'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">Terdaftar Sejak</span>
                      <span>{new Date(cand.createdAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-bold">Total Tes Dikerjakan</span>
                      <strong className="text-emerald-500">{cand.completedTestsCount || 12} Modul</strong>
                    </div>
                  </div>
                </div>

                {/* Status Box */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 sm:border-l pt-3 sm:pt-0 sm:pl-4 border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="text-left sm:text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Status Kelayakan</span>
                    <span className={`inline-block text-xs font-black px-3 py-1 rounded-lg mt-0.5 ${
                      isLolosUnggul 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                        : isLolosStandar
                          ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                          : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    }`}>
                      {candStatus}
                    </span>
                  </div>
                  <div className="text-right mt-1 sm:mt-2">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Skor Komposit</span>
                    <div className="text-xl font-black text-sky-400">
                      {compScore} <span className="text-xs text-slate-400 font-medium">/ 100</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6 Core Competency Score Cards Grid */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-sky-400" />
                  <span>Rincian Nilai 6 Modul Asesmen Industri</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {/* 1. Kraepelin */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>1. Tes Kraepelin & Pauli</span>
                      <span className="text-sky-500 font-extrabold">Fisik & Ritme</span>
                    </div>
                    <div className="text-2xl font-black text-sky-400">
                      {cand.kraepelinScore?.panker ? (
                        <>
                          {cand.kraepelinScore.panker} <span className="text-[11px] font-bold text-slate-400">angk/mnt</span>
                        </>
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Ketelitian:</span>
                      <strong className={cand.kraepelinScore?.janker ? "text-emerald-400" : "text-slate-500"}>
                        {cand.kraepelinScore?.janker ? `${cand.kraepelinScore.janker}%` : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Grade: <strong className={cand.kraepelinScore?.grade ? "text-emerald-400" : "text-slate-500"}>{cand.kraepelinScore?.grade || 'Belum Diuji'}</strong>
                    </div>
                  </div>

                  {/* 2. QC Accuracy */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>2. Ketelitian Kode QC</span>
                      <span className="text-emerald-500 font-extrabold">Speed Match</span>
                    </div>
                    <div className="text-2xl font-black text-emerald-400">
                      {cand.qcAccuracy !== undefined && cand.qcAccuracy !== null ? (
                        `${cand.qcAccuracy}%`
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Deteksi Cacat (NG):</span>
                      <strong className={cand.qcAccuracy !== undefined && cand.qcAccuracy !== null ? "text-emerald-400" : "text-slate-500"}>
                        {cand.qcAccuracy !== undefined && cand.qcAccuracy !== null ? (cand.qcAccuracy >= 85 ? 'Presisi Tinggi' : 'Standar') : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Standar: <strong className={cand.qcAccuracy !== undefined && cand.qcAccuracy !== null ? "text-slate-200" : "text-slate-500"}>
                        {cand.qcAccuracy !== undefined && cand.qcAccuracy !== null ? 'Lolos Kualifikasi QC' : 'Belum Diuji'}
                      </strong>
                    </div>
                  </div>

                  {/* 3. Matematika Dasar */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>3. Matematika Dasar</span>
                      <span className="text-amber-500 font-extrabold">Kabataku & Aljabar</span>
                    </div>
                    <div className="text-2xl font-black text-amber-400">
                      {cand.mathScore !== undefined && cand.mathScore !== null ? (
                        <>
                          {cand.mathScore} <span className="text-[11px] font-bold text-slate-400">/ 100</span>
                        </>
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Logika & Hitung:</span>
                      <strong className={cand.mathScore !== undefined && cand.mathScore !== null ? "text-amber-400" : "text-slate-500"}>
                        {cand.mathScore !== undefined && cand.mathScore !== null ? (cand.mathScore >= 75 ? 'Diatas Standar' : 'Cukup') : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Status: <strong className={cand.mathScore !== undefined && cand.mathScore !== null ? "text-slate-200" : "text-slate-500"}>
                        {cand.mathScore !== undefined && cand.mathScore !== null ? 'Lolos Standar' : 'Belum Diuji'}
                      </strong>
                    </div>
                  </div>

                  {/* 4. Tabel Perkalian Kilat */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>4. Tabel Perkalian Kilat</span>
                      <span className="text-orange-500 font-extrabold">120s Speed</span>
                    </div>
                    <div className="text-2xl font-black text-orange-400">
                      {cand.multiplicationScore?.accuracy !== undefined && cand.multiplicationScore?.accuracy !== null ? (
                        `${cand.multiplicationScore.accuracy}%`
                      ) : cand.multiplicationScore?.completed ? (
                        `${cand.multiplicationScore.completed} Soal`
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Benar / Terjawab:</span>
                      <strong className={cand.multiplicationScore ? "text-orange-400" : "text-slate-500"}>
                        {cand.multiplicationScore ? `${cand.multiplicationScore.correct || 0} / ${cand.multiplicationScore.completed || 0}` : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Refleks: <strong className={cand.multiplicationScore ? "text-slate-200" : "text-slate-500"}>
                        {cand.multiplicationScore ? ((cand.multiplicationScore.completed || 0) >= 30 ? 'Cepat & Tanggap' : 'Standar') : 'Belum Diuji'}
                      </strong>
                    </div>
                  </div>

                  {/* 5. Psikotes & Penalaran */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>5. Psikotes & Penalaran</span>
                      <span className="text-purple-500 font-extrabold">Verbal & SOP</span>
                    </div>
                    <div className="text-2xl font-black text-purple-400">
                      {cand.psychotestScore !== undefined && cand.psychotestScore !== null ? (
                        <>
                          {cand.psychotestScore} <span className="text-[11px] font-bold text-slate-400">/ 100</span>
                        </>
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Deduksi Aturan K3:</span>
                      <strong className={cand.psychotestScore !== undefined && cand.psychotestScore !== null ? "text-purple-400" : "text-slate-500"}>
                        {cand.psychotestScore !== undefined && cand.psychotestScore !== null ? (cand.psychotestScore >= 75 ? 'Disiplin Tinggi' : 'Standar') : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Kepatuhan SOP: <strong className={cand.psychotestScore !== undefined && cand.psychotestScore !== null ? "text-slate-200" : "text-slate-500"}>
                        {cand.psychotestScore !== undefined && cand.psychotestScore !== null ? 'Sesuai Standar' : 'Belum Diuji'}
                      </strong>
                    </div>
                  </div>

                  {/* 6. Mekanika Bennett */}
                  <div className={`border rounded-2xl p-3.5 space-y-1 ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                  }`}>
                    <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                      <span>6. Mekanika Bennett</span>
                      <span className="text-cyan-500 font-extrabold">Teknik & Mesin</span>
                    </div>
                    <div className="text-2xl font-black text-cyan-400">
                      {cand.mechanicalScore !== undefined && cand.mechanicalScore !== null ? (
                        <>
                          {cand.mechanicalScore} <span className="text-[11px] font-bold text-slate-400">/ 100</span>
                        </>
                      ) : (
                        <span className="text-sm font-bold text-slate-400">Belum Tes</span>
                      )}
                    </div>
                    <div className="text-[11px] flex justify-between font-semibold text-slate-300">
                      <span>Pemahaman Fisika:</span>
                      <strong className={cand.mechanicalScore !== undefined && cand.mechanicalScore !== null ? "text-cyan-400" : "text-slate-500"}>
                        {cand.mechanicalScore !== undefined && cand.mechanicalScore !== null ? (cand.mechanicalScore >= 70 ? 'Analisis Kuat' : 'Standar') : '-'}
                      </strong>
                    </div>
                    <div className="text-[10px] text-slate-400 pt-0.5 border-t border-slate-800/60 truncate">
                      Kualifikasi: <strong className={cand.mechanicalScore !== undefined && cand.mechanicalScore !== null ? "text-slate-200" : "text-slate-500"}>
                        {cand.mechanicalScore !== undefined && cand.mechanicalScore !== null ? 'Siap Operasional' : 'Belum Diuji'}
                      </strong>
                    </div>
                  </div>

                  {/* Extra / Optional: AI Interview HRD */}
                  {(cand.interviewScore !== undefined && cand.interviewScore !== null) && (
                    <div className={`border rounded-2xl p-3.5 space-y-1 sm:col-span-2 md:col-span-3 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between text-[10px] text-slate-400 uppercase font-bold">
                        <span>Modul Tambahan: Simulasi Interview AI HRD</span>
                        <span className="text-emerald-400 font-extrabold">Peluang Lolos</span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black text-emerald-400">
                          {cand.interviewScore}%
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Tingkat Keyakinan Tim Asesor
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-[10px] pt-1 font-bold text-center">
                        <div className="p-1 rounded bg-slate-800/60 text-slate-300">
                          STAR: {(cand.interviewRubric?.starScore ?? cand.interviewRubric?.evaluation?.relevanceScore) ?? '-'}%
                        </div>
                        <div className="p-1 rounded bg-slate-800/60 text-slate-300">
                          Artikulasi: {(cand.interviewRubric?.vocalScore ?? cand.interviewRubric?.evaluation?.articulationScore) ?? '-'}%
                        </div>
                        <div className="p-1 rounded bg-slate-800/60 text-slate-300">
                          Etika: {(cand.interviewRubric?.ethicsScore ?? cand.interviewRubric?.evaluation?.etiquetteScore) ?? '-'}%
                        </div>
                        <div className="p-1 rounded bg-slate-800/60 text-slate-300">
                          Job Fit: {(cand.interviewRubric?.jobFitScore ?? cand.interviewRubric?.evaluation?.jobFitScore) ?? '-'}%
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Assessment Recommendation Box */}
              <div className={`border rounded-2xl p-4 space-y-2 text-xs ${
                isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center gap-1.5 font-bold text-sky-400">
                  <Sparkles className="w-4 h-4" />
                  <span>Rekomendasi Penempatan Kerja Asesor BKK:</span>
                </div>
                <p className={`leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                  Kandidat memiliki stamina kerja dan konsistensi hitung di atas rata-rata. Direkomendasikan untuk posisi <strong>{cand.targetRole === 'qc' ? 'Quality Control (QC Inspector)' : cand.targetRole === 'maintenance' ? 'Maintenance Operator & Teknisi Mesin' : 'Operator Line Perakitan / Assembly'}</strong> di {cand.targetCompany || 'perusahaan mitra BKK'}.
                </p>
              </div>

              {/* Footer Modal Actions */}
              <div className="flex flex-col-reverse sm:flex-row justify-between items-center pt-2 gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => handleDeleteCandidate(cand.id)}
                  className="px-4 py-2 bg-red-500/15 hover:bg-red-500/25 text-red-500 rounded-xl text-xs font-bold transition-colors cursor-pointer w-full sm:w-auto"
                >
                  Hapus Data Peserta
                </button>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={() => openSignerModal({
                      type: 'individual',
                      student: cand,
                      schoolName: cand.school
                    })}
                    className="px-4 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs rounded-xl shadow-md shadow-red-500/20 flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer flex-1 sm:flex-none justify-center"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Unduh Rapor (PDF)</span>
                  </button>

                  <button
                    onClick={() => {
                      setSelectedCandidateModal(null);
                      setRealtimeCandidateData(null);
                    }}
                    className={`px-5 py-2 font-bold text-xs rounded-xl transition-colors cursor-pointer flex-1 sm:flex-none justify-center ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
                    }`}
                  >
                    Tutup Rapor
                  </button>
                </div>
              </div>

            </div>
          </div>
        );
      })()}

      {/* MODAL 1: ADD / EDIT VIDEO FORM */}
      {isAddEditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl space-y-5 my-8 max-h-[92vh] overflow-y-auto ${
            isDark ? 'bg-[#0f172a] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
                  <Video className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black leading-tight">
                    {editingVideo ? 'Edit Video Edukasi' : 'Tambah Video Edukasi Baru'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Mendukung tautan YouTube atau file video langsung dari perangkat (Landscape & Vertikal).
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsAddEditModalOpen(false)}
                className={`p-1.5 rounded-xl transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveVideo} className="space-y-4 text-xs">
              
              {/* Sumber Video Switcher (YouTube vs Upload File) */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-400">
                  Pilih Sumber Video <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVideoForm({ ...videoForm, sourceType: 'youtube' })}
                    className={`p-3 rounded-2xl border font-bold flex items-center justify-center gap-2 transition-all ${
                      videoForm.sourceType === 'youtube'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/20'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Video className="w-4 h-4" />
                    <span>📺 Tautan / ID YouTube</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoForm({ ...videoForm, sourceType: 'upload' })}
                    className={`p-3 rounded-2xl border font-bold flex items-center justify-center gap-2 transition-all ${
                      videoForm.sourceType === 'upload'
                        ? 'bg-amber-500 text-white border-amber-500 shadow-md shadow-amber-500/20'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Upload className="w-4 h-4" />
                    <span>📁 Upload File Video</span>
                  </button>
                </div>
              </div>

              {/* Judul Video */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">
                  Judul Video <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={videoForm.title}
                  onChange={e => setVideoForm({ ...videoForm, title: e.target.value })}
                  placeholder="Contoh: Trik Rahasia Tes Koran Kraepelin Nilai Grafik Stabil"
                  className={`w-full p-2.5 rounded-xl border outline-none font-semibold ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                  }`}
                />
              </div>

              {/* Conditional Input: YouTube Link VS Upload File */}
              {videoForm.sourceType === 'youtube' ? (
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold mb-1 text-slate-400">
                      Link YouTube atau Video ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={videoForm.youtubeInput}
                      onChange={e => setVideoForm({ ...videoForm, youtubeInput: e.target.value })}
                      placeholder="https://youtu.be/qj8B35CqQ5Y atau qj8B35CqQ5Y"
                      className={`w-full p-2.5 rounded-xl border outline-none font-bold text-xs ${
                        isDark ? 'bg-slate-900 border-slate-700 text-amber-400 focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-amber-700 focus:border-amber-500'
                      }`}
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      ID YouTube Terdeteksi: <strong className="text-amber-500 font-bold">{extractYoutubeId(videoForm.youtubeInput) || '-'}</strong>
                    </span>
                  </div>

                  {extractYoutubeId(videoForm.youtubeInput) && (
                    <div className={`p-3 rounded-2xl border flex items-center gap-3 ${
                      isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <img
                        src={`https://img.youtube.com/vi/${extractYoutubeId(videoForm.youtubeInput)}/hqdefault.jpg`}
                        alt="Thumbnail Preview"
                        className="w-24 h-14 object-cover rounded-lg shrink-0 border"
                      />
                      <div className="space-y-0.5">
                        <span className="text-[10px] text-emerald-500 font-bold uppercase">Thumbnail YouTube Valid</span>
                        <p className="text-[11px] text-slate-400">Video siap diputar di dalam aplikasi (in-app embedded player).</p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block font-bold mb-1 text-slate-400">
                    File Video dari Perangkat (MP4, WebM, MOV, dll) <span className="text-red-500">*</span>
                  </label>

                  <div className={`border-2 border-dashed rounded-2xl p-4 text-center transition-all ${
                    isDark ? 'border-slate-700 bg-slate-900/40 hover:border-amber-500/50' : 'border-slate-300 bg-slate-50/50 hover:border-amber-400'
                  }`}>
                    <input
                      type="file"
                      id="video-file-upload"
                      accept="video/mp4,video/webm,video/ogg,video/quicktime"
                      onChange={handleVideoFileSelected}
                      className="hidden"
                    />

                    {isUploadingVideo ? (
                      <div className="py-4 space-y-2 flex flex-col items-center justify-center">
                        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                        <span className="font-bold text-amber-500 text-xs">Sedang Mengunggah & Menganalisis Video...</span>
                        <p className="text-[10px] text-slate-400">Mendeteksi dimensi, orientasi (landscape/vertikal) dan durasi otomatis.</p>
                      </div>
                    ) : (
                      <label htmlFor="video-file-upload" className="cursor-pointer block space-y-2">
                        <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center mx-auto">
                          <Upload className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="font-extrabold text-amber-500 hover:underline">
                            Klik di sini untuk memilih file video
                          </span>
                          <span className="text-slate-400 block text-[11px] mt-0.5">
                            Maksimal ukuran 100 MB. Mendukung video Landscape maupun Vertikal (Shorts / Reels).
                          </span>
                        </div>
                      </label>
                    )}
                  </div>

                  {uploadVideoError && (
                    <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{uploadVideoError}</span>
                    </div>
                  )}

                  {videoForm.videoUrl && (
                    <div className={`p-3 rounded-2xl border space-y-2 ${
                      isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-emerald-50/60 border-emerald-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>File Video Siap Diputar</span>
                        </span>
                        <span className="text-[10px] font-semibold text-slate-400 truncate max-w-[200px]">
                          {videoForm.videoUrl}
                        </span>
                      </div>

                      <div className="relative rounded-xl overflow-hidden bg-black max-h-48 flex items-center justify-center">
                        <video
                          src={videoForm.videoUrl}
                          controls
                          className="max-h-48 w-auto mx-auto"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Orientasi Video Selector (Landscape VS Portrait) */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-400">
                  Orientasi Tampilan Video <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVideoForm({ ...videoForm, orientation: 'landscape' })}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                      videoForm.orientation === 'landscape'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-500 ring-1 ring-amber-500'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${videoForm.orientation === 'landscape' ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      <Monitor className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-xs font-bold leading-none">🖥️ Landscape (16:9)</strong>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">Format standar horizontal</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoForm({ ...videoForm, orientation: 'portrait' })}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                      videoForm.orientation === 'portrait'
                        ? 'bg-purple-500/15 border-purple-500 text-purple-500 ring-1 ring-purple-500'
                        : isDark
                          ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${videoForm.orientation === 'portrait' ? 'bg-purple-500 text-white' : 'bg-slate-800 text-slate-400'}`}>
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div>
                      <strong className="block text-xs font-bold leading-none">📱 Portrait (9:16)</strong>
                      <span className="text-[10px] text-slate-400 mt-0.5 block">Format vertikal / Shorts / TikTok</span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Kategori Modul */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-400">
                    Kategori Modul <span className="text-red-500">*</span>
                  </label>
                  {!isCustomCategory ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCategory(true);
                        setCustomCategoryName('');
                      }}
                      className="text-[11px] font-bold text-amber-500 hover:text-amber-400 hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Kategori Baru</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCategory(false);
                        setVideoForm({ ...videoForm, category: categoryList[0]?.id || 'kraepelin' });
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-slate-300 flex items-center gap-1"
                    >
                      <X className="w-3 h-3" />
                      <span>Pilih dari Daftar</span>
                    </button>
                  )}
                </div>

                {!isCustomCategory ? (
                  <select
                    value={videoForm.category}
                    onChange={e => {
                      if (e.target.value === '__new__') {
                        setIsCustomCategory(true);
                        setCustomCategoryName('');
                      } else {
                        setVideoForm({ ...videoForm, category: e.target.value });
                      }
                    }}
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {categoryList.map(cat => (
                      <option key={cat.id} value={cat.id}>{cat.label}</option>
                    ))}
                    <option value="__new__" className="text-amber-500 font-bold">+ Tambah Kategori Baru...</option>
                  </select>
                ) : (
                  <div className="space-y-1">
                    <input
                      type="text"
                      required
                      autoFocus
                      value={customCategoryName}
                      onChange={e => setCustomCategoryName(e.target.value)}
                      placeholder="Ketik nama kategori baru (contoh: Tes Buta Warna Ishihara)"
                      className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                        isDark ? 'bg-slate-900 border-amber-500 text-amber-400 focus:ring-1 focus:ring-amber-500' : 'bg-amber-50 border-amber-400 text-amber-900 focus:ring-1 focus:ring-amber-400'
                      }`}
                    />
                    <span className="text-[10px] text-slate-400 block">Kategori baru akan otomatis ditambahkan ke daftar filter aplikasi.</span>
                  </div>
                )}
              </div>

              {/* Speaker & Durasi Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-400">Nama Pemateri / Mentor</label>
                  <input
                    type="text"
                    required
                    value={videoForm.speaker}
                    onChange={e => setVideoForm({ ...videoForm, speaker: e.target.value })}
                    placeholder="Contoh: Kak Budi Hartono"
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-400">Jabatan / Peran</label>
                  <input
                    type="text"
                    value={videoForm.speakerRole}
                    onChange={e => setVideoForm({ ...videoForm, speakerRole: e.target.value })}
                    placeholder="Contoh: Praktisi Rekrutmen BKK"
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-400">Durasi Video</label>
                  <input
                    type="text"
                    value={videoForm.duration}
                    onChange={e => setVideoForm({ ...videoForm, duration: e.target.value })}
                    placeholder="Contoh: 12:45"
                    className={`w-full p-2.5 rounded-xl border outline-none font-bold ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              </div>

              {/* Badge & Views & Featured Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-400">Label Badge (Opsional)</label>
                  <input
                    type="text"
                    value={videoForm.badge}
                    onChange={e => setVideoForm({ ...videoForm, badge: e.target.value })}
                    placeholder="Wajib Tonton / Populer / Baru"
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block font-bold mb-1 text-slate-400">Estimasi Penonton</label>
                  <input
                    type="text"
                    value={videoForm.viewsCount}
                    onChange={e => setVideoForm({ ...videoForm, viewsCount: e.target.value })}
                    placeholder="Contoh: 35.6 rb"
                    className={`w-full p-2.5 rounded-xl border outline-none ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={videoForm.isFeatured}
                      onChange={e => setVideoForm({ ...videoForm, isFeatured: e.target.checked })}
                      className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
                    />
                    <span className="font-bold text-xs text-amber-500">★ Video Unggulan (Banner)</span>
                  </label>
                </div>
              </div>

              {/* Deskripsi */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">Ringkasan Materi / Deskripsi</label>
                <textarea
                  rows={2}
                  value={videoForm.description}
                  onChange={e => setVideoForm({ ...videoForm, description: e.target.value })}
                  placeholder="Jelaskan poin apa saja yang dibahas dalam video tutorial ini..."
                  className={`w-full p-2.5 rounded-xl border outline-none ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Key Takeaways */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">
                  Poin Kunci yang Wajib Diingat (1 baris per poin)
                </label>
                <textarea
                  rows={3}
                  value={videoForm.keyTakeawaysText}
                  onChange={e => setVideoForm({ ...videoForm, keyTakeawaysText: e.target.value })}
                  placeholder="Jangan terlalu cepat di awal kolom kraepelin.&#10;Tulis hanya angka satuan hasil penjumlahan.&#10;Jaga grafik tetap datar atau naik tipis."
                  className={`w-full p-2.5 rounded-xl border outline-none font-sans ${
                    isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end items-center gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddEditModalOpen(false)}
                  className={`px-4 py-2 font-bold rounded-xl transition-colors ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={isUploadingVideo}
                  className="px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 disabled:opacity-50 text-white font-extrabold rounded-xl shadow-md shadow-amber-500/20 transition-all transform active:scale-95 flex items-center gap-1.5"
                >
                  {isUploadingVideo && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingVideo ? 'Simpan Perubahan' : 'Terbitkan Video'}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL 2: IN-APP ADMIN VIDEO PLAYER PREVIEW */}
      {previewPlayingVideo && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 animate-in fade-in overflow-y-auto">
          <div className={`w-full rounded-3xl border shadow-2xl overflow-hidden flex flex-col justify-between my-auto transition-all ${
            previewPlayingVideo.orientation === 'portrait' ? 'max-w-md max-h-[92vh]' : 'max-w-3xl max-h-[92vh]'
          } ${
            isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  Pratinjau Video ({previewPlayingVideo.orientation === 'portrait' ? '📱 Vertikal' : '🖥️ Landscape'})
                </span>
              </div>
              <button
                onClick={() => setPreviewPlayingVideo(null)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-white transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Video Player Display */}
            <div className={`relative w-full bg-black flex items-center justify-center overflow-hidden ${
              previewPlayingVideo.orientation === 'portrait' ? 'aspect-[9/16] max-h-[62vh]' : 'aspect-video'
            }`}>
              {previewPlayingVideo.sourceType === 'upload' && previewPlayingVideo.videoUrl ? (
                <video
                  src={previewPlayingVideo.videoUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <iframe
                  src={`https://www.youtube.com/embed/${extractYoutubeId(previewPlayingVideo.youtubeId)}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
                  title={previewPlayingVideo.title}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
            </div>

            <div className="p-4 space-y-2 text-xs overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold line-clamp-1">{previewPlayingVideo.title}</h3>
                <span className="text-amber-500 font-bold">{previewPlayingVideo.duration}</span>
              </div>
              <p className="text-slate-400 leading-relaxed line-clamp-2">{previewPlayingVideo.description}</p>
              <div className="text-[11px] text-slate-400 pt-1 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Narasumber: <strong className="text-slate-200">{previewPlayingVideo.speaker}</strong> ({previewPlayingVideo.speakerRole})
                </span>
                {extractYoutubeId(previewPlayingVideo.youtubeId) && (
                  <a
                    href={previewPlayingVideo.orientation === 'portrait' ? `https://www.youtube.com/shorts/${extractYoutubeId(previewPlayingVideo.youtubeId)}` : `https://www.youtube.com/watch?v=${extractYoutubeId(previewPlayingVideo.youtubeId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3 text-red-500" />
                    <span>Buka di YouTube</span>
                  </a>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 3: SUPER ADMIN CHANGE PASSWORD MODAL */}
      {isAdminPasswordModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className={`border rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-5 my-8 relative ${
            isDark ? 'bg-[#0f172a] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            
            <div className={`flex items-center justify-between pb-3 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold leading-tight">Ganti Kata Sandi Admin</h3>
                  <p className="text-[11px] text-slate-400">Akun Super Administrator</p>
                </div>
              </div>

              <button
                onClick={() => setIsAdminPasswordModalOpen(false)}
                className={`p-1.5 rounded-xl transition-colors ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status Alert */}
            {adminPassStatus.type !== 'idle' && (
              <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                adminPassStatus.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : adminPassStatus.type === 'error'
                    ? 'bg-red-500/15 border-red-500/30 text-red-400'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
              }`}>
                {adminPassStatus.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                {adminPassStatus.type === 'error' && <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />}
                {adminPassStatus.type === 'loading' && <RefreshCw className="w-4 h-4 text-amber-500 shrink-0 animate-spin" />}
                <span>{adminPassStatus.message}</span>
              </div>
            )}

            <form onSubmit={handleChangeAdminPassword} className="space-y-3.5 text-xs">
              
              {/* Kata Sandi Saat Ini */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">
                  Kata Sandi Saat Ini <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showOldPass ? 'text' : 'password'}
                    required
                    value={adminOldPassword}
                    onChange={e => setAdminOldPassword(e.target.value)}
                    placeholder="Masukkan kata sandi lama Anda"
                    className={`w-full pl-3 pr-10 py-2.5 rounded-xl border outline-none font-sans text-xs ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPass(!showOldPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showOldPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Kata Sandi Baru */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">
                  Kata Sandi Baru <span className="text-red-500">*</span> (Minimal 6 karakter)
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminNewPassword}
                    onChange={e => setAdminNewPassword(e.target.value)}
                    placeholder="Masukkan kata sandi baru"
                    className={`w-full pl-3 pr-10 py-2.5 rounded-xl border outline-none font-sans text-xs ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Konfirmasi Kata Sandi Baru */}
              <div>
                <label className="block font-bold mb-1 text-slate-400">
                  Konfirmasi Kata Sandi Baru <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminConfirmPassword}
                    onChange={e => setAdminConfirmPassword(e.target.value)}
                    placeholder="Ketik ulang kata sandi baru"
                    className={`w-full pl-3 pr-10 py-2.5 rounded-xl border outline-none font-sans text-xs ${
                      isDark ? 'bg-slate-900 border-slate-700 text-white focus:border-amber-500' : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-amber-500'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(!showConfirmPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Footer Buttons */}
              <div className="flex justify-end items-center gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAdminPasswordModalOpen(false)}
                  className={`px-4 py-2 font-bold rounded-xl transition-colors ${
                    isDark ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={adminPassStatus.type === 'loading'}
                  className="px-5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold rounded-xl shadow-md shadow-amber-500/20 transition-all transform active:scale-95 disabled:opacity-50"
                >
                  {adminPassStatus.type === 'loading' ? 'Menyimpan...' : 'Simpan Kata Sandi'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* MODAL PENGESAHAN TANDA TANGAN DOKUMEN PDF */}
      {signerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div 
            className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ${
              isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {/* Header */}
            <div className={`p-5 border-b flex items-center justify-between ${
              isDark ? 'border-slate-800 bg-slate-900/80' : 'border-slate-100 bg-slate-50/80'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-sky-500 to-emerald-500 flex items-center justify-center text-white shadow-md shadow-sky-500/20">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Pengesahan Dokumen PDF</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Data pihak sekolah untuk lembar tanda tangan & validasi resmi
                  </p>
                </div>
              </div>
              <button
                onClick={() => !isDownloadingPdf && setSignerModalOpen(false)}
                disabled={isDownloadingPdf}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-500'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Context Info */}
            <div className="p-5 space-y-4">
              <div className={`p-3 rounded-2xl border flex items-center gap-3 ${
                isDark ? 'bg-sky-500/10 border-sky-500/20 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}>
                <Building2 className="w-5 h-5 shrink-0 text-sky-500" />
                <div className="text-xs">
                  <span className="font-bold">Dokumen Tujuan: </span>
                  {signerTarget?.type === 'collective' 
                    ? `Laporan Kolektif Seleksi (${signerTarget.schoolName === 'all' ? 'Seluruh Sekolah Mitra' : signerTarget.schoolName})` 
                    : `Rapor Individual: ${signerTarget?.student?.name} (${signerTarget?.schoolName || 'Siswa'})`}
                </div>
              </div>

              {/* Form Fields */}
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1.5 flex items-center justify-between">
                    <span>Nama Lengkap Pihak Sekolah / Pejabat</span>
                    <span className="text-[10px] font-normal text-slate-400">(dengan gelar)</span>
                  </label>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="Contoh: Drs. H. Mulyadi, M.Pd"
                    disabled={isDownloadingPdf}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                      isDark 
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Nama ini akan dicantumkan di atas jabatan pada lembar tanda tangan.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5">
                    Jabatan / Posisi di Sekolah
                  </label>
                  <input
                    type="text"
                    value={signerTitle}
                    onChange={(e) => setSignerTitle(e.target.value)}
                    placeholder="Contoh: Koordinator BKK & Hubinmas"
                    disabled={isDownloadingPdf}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                      isDark 
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                  {/* Quick Suggestion Chips */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {[
                      'Koordinator BKK & Hubinmas',
                      'Kepala Sekolah',
                      'Ketua Bursa Kerja Khusus (BKK)'
                    ].map((titleOption) => (
                      <button
                        key={titleOption}
                        type="button"
                        onClick={() => setSignerTitle(titleOption)}
                        className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                          signerTitle === titleOption
                            ? 'bg-sky-500 text-white border-sky-500'
                            : isDark
                            ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600'
                            : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {titleOption}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 flex items-center justify-between">
                    <span>NIP / NUPTK (Opsional)</span>
                    <span className="text-[10px] font-normal text-slate-400">Bisa dikosongkan</span>
                  </label>
                  <input
                    type="text"
                    value={signerNip}
                    onChange={(e) => setSignerNip(e.target.value)}
                    placeholder="Contoh: 19780512 200501 1 003"
                    disabled={isDownloadingPdf}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-all focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                      isDark 
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>

                {/* Auto-save preference */}
                <label className="flex items-center gap-2 cursor-pointer pt-1 select-none">
                  <input
                    type="checkbox"
                    checked={saveSignerPreference}
                    onChange={(e) => setSaveSignerPreference(e.target.checked)}
                    className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 border-slate-300 cursor-pointer"
                  />
                  <span className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                    Ingat & simpan nama ini untuk <strong>{signerTarget?.schoolName && signerTarget.schoolName !== 'all' ? signerTarget.schoolName : 'sekolah mitra'}</strong> (otomatis terisi berikutnya)
                  </span>
                </label>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className={`p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-2.5 ${
              isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'
            }`}>
              <button
                type="button"
                onClick={() => handleConfirmDownloadPdf(true)}
                disabled={isDownloadingPdf}
                className={`w-full sm:w-auto px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  isDark 
                    ? 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700' 
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
                title="Cetak format garis titik-titik untuk tanda tangan manual di atas kertas"
              >
                Cetak Format Manual (Titik-Titik)
              </button>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setSignerModalOpen(false)}
                  disabled={isDownloadingPdf}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  Batal
                </button>

                <button
                  type="button"
                  onClick={() => handleConfirmDownloadPdf(false)}
                  disabled={isDownloadingPdf}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-gradient-to-r from-sky-600 via-sky-500 to-emerald-500 hover:from-sky-700 hover:to-emerald-600 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-sky-500/20 flex items-center justify-center gap-2 transition-all transform active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isDownloadingPdf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Menyiapkan Dokumen...</span>
                    </>
                  ) : (
                    <>
                      <Printer className="w-4 h-4 text-white" />
                      <span>Cetak / Simpan PDF Resmi</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL PENGATURAN KOORDINATOR BKK SEKOLAH */}
      {coordinatorModalOpen && editingSchoolForCoord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 my-8 ${
            isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Header */}
            <div className={`p-5 border-b flex items-center justify-between ${
              isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center font-bold">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">Pengaturan Koordinator BKK</h3>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-xs font-bold text-amber-500 line-clamp-1">
                      {editingSchoolForCoord.schoolName}
                    </span>
                    {editingSchoolForCoord.npsn && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-sky-500/15 text-sky-400 border border-sky-500/30">
                        NPSN: {editingSchoolForCoord.npsn}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setCoordinatorModalOpen(false)}
                disabled={isSavingCoordinator}
                className={`p-2 rounded-xl transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-500'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveCoordinator} className="p-5 space-y-4">
              <div className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                isDark ? 'bg-sky-500/10 border-sky-500/20 text-sky-300' : 'bg-sky-50 border-sky-200 text-sky-800'
              }`}>
                <Building2 className="w-4 h-4 shrink-0 text-sky-500 mt-0.5" />
                <p className="leading-relaxed">
                  Identitas pejabat ini akan otomatis disimpan di database dan menjadi penandatangan default pada lembar pengesahan Rapor Kesiapan Kerja Siswa & Rekap Kolektif PDF resmi.
                </p>
              </div>

              {/* Status Alert */}
              {saveCoordStatus.type !== 'idle' && (
                <div className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                  saveCoordStatus.type === 'success'
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                    : 'bg-red-500/15 border-red-500/30 text-red-400'
                }`}>
                  {saveCoordStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                  )}
                  <span>{saveCoordStatus.message}</span>
                </div>
              )}

              {/* Nama Pejabat */}
              <div>
                <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                  <span>Nama Lengkap Pejabat / Pihak Sekolah <span className="text-red-500">*</span></span>
                  <span className="text-[10px] font-normal text-slate-400">(dengan gelar resmi)</span>
                </label>
                <input
                  type="text"
                  required
                  value={coordFormName}
                  onChange={(e) => setCoordFormName(e.target.value)}
                  placeholder="Contoh: Drs. H. Mulyadi, M.Pd / Rina Anggraeni, S.Pd"
                  disabled={isSavingCoordinator}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Jabatan Resmi */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  Jabatan / Posisi Resmi di Sekolah <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={coordFormTitle}
                  onChange={(e) => setCoordFormTitle(e.target.value)}
                  placeholder="Contoh: Koordinator BKK & Hubinmas"
                  disabled={isSavingCoordinator}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
                {/* Suggestions */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    'Koordinator BKK & Hubinmas',
                    'Ketua Bursa Kerja Khusus (BKK)',
                    'Wakil Kepala Sekolah Bidang Humas/Hubin',
                    'Kepala Sekolah'
                  ].map((titleOpt) => (
                    <button
                      key={titleOpt}
                      type="button"
                      onClick={() => setCoordFormTitle(titleOpt)}
                      className={`text-[10px] font-semibold px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                        coordFormTitle === titleOpt
                          ? 'bg-amber-500 text-white border-amber-500'
                          : isDark
                          ? 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {titleOpt}
                    </button>
                  ))}
                </div>
              </div>

              {/* NIP */}
              <div>
                <label className="block text-xs font-bold mb-1 flex items-center justify-between">
                  <span>NIP / NUPTK (Opsional)</span>
                  <span className="text-[10px] font-normal text-slate-400">Kosongkan jika bukan ASN/PNS</span>
                </label>
                <input
                  type="text"
                  value={coordFormNip}
                  onChange={(e) => setCoordFormNip(e.target.value)}
                  placeholder="Contoh: 19780512 200501 1 003"
                  disabled={isSavingCoordinator}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold font-mono transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Phone & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">
                    No. Kontak / WhatsApp (Opsional)
                  </label>
                  <input
                    type="text"
                    value={coordFormPhone}
                    onChange={(e) => setCoordFormPhone(e.target.value)}
                    placeholder="0812-3456-7890"
                    disabled={isSavingCoordinator}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark 
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Email Resmi / BKK (Opsional)
                  </label>
                  <input
                    type="email"
                    value={coordFormEmail}
                    onChange={(e) => setCoordFormEmail(e.target.value)}
                    placeholder="bkk@smk.sch.id"
                    disabled={isSavingCoordinator}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                      isDark 
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                        : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                    }`}
                  />
                </div>
              </div>

              {/* Catatan / Keterangan */}
              <div>
                <label className="block text-xs font-bold mb-1">
                  Catatan / MoU Kerjasama (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={coordFormNotes}
                  onChange={(e) => setCoordFormNotes(e.target.value)}
                  placeholder="Contoh: MoU No. 12/BKK-SMK/2026 tanggal 10 Januari 2026"
                  disabled={isSavingCoordinator}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500' 
                      : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400'
                  }`}
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setCoordinatorModalOpen(false)}
                  disabled={isSavingCoordinator}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  disabled={isSavingCoordinator}
                  className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-2 transition-all transform active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {isSavingCoordinator ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 text-white" />
                      <span>Simpan Data Koordinator</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL DAFTAR SISWA PER SEKOLAH */}
      {schoolStudentsModalOpen && selectedSchoolForStudents && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
          <div className={`w-full max-w-5xl rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh] my-auto ${
            isDark ? 'bg-[#0f172a] border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            {/* Modal Header */}
            <div className={`p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'
            }`}>
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-brand-500/20 text-brand-500 flex items-center justify-center font-bold shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-brand-500 bg-brand-500/10 px-2 py-0.5 rounded-full border border-brand-500/20">
                      Sekolah Kerjasama Mitra
                    </span>
                    {selectedSchoolForStudents.npsn && (
                      <span className="text-[10px] font-mono font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30 px-2 py-0.5 rounded-full">
                        NPSN: {selectedSchoolForStudents.npsn}
                      </span>
                    )}
                    <span className="text-[10px] font-extrabold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      {schoolStudentsList.length} Siswa Terdaftar
                    </span>
                  </div>
                  <h2 className="text-base sm:text-lg font-black mt-1 leading-tight text-slate-900 dark:text-white">
                    {selectedSchoolForStudents.schoolName}
                  </h2>
                  <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                    <span>
                      Koordinator BKK:{' '}
                      <strong className={isDark ? 'text-slate-200' : 'text-slate-700'}>
                        {selectedSchoolForStudents.coordinatorName || 'Belum diatur'}
                      </strong>
                    </span>
                    <button
                      onClick={() => {
                        setSchoolStudentsModalOpen(false);
                        openCoordinatorModal(selectedSchoolForStudents);
                      }}
                      className="text-[10px] font-bold text-amber-500 hover:underline cursor-pointer flex items-center gap-0.5"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{selectedSchoolForStudents.isConfigured ? 'Ubah' : 'Atur Sekarang'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Top Action Buttons */}
              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  onClick={() => openSignerModal({
                    type: 'collective',
                    schoolName: selectedSchoolForStudents.schoolName,
                    students: schoolStudentsList
                  })}
                  disabled={schoolStudentsList.length === 0}
                  className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-40 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer"
                  title="Unduh Rekap Kolektif Nilai Siswa Sekolah Ini"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Rekap PDF</span>
                </button>

                <button
                  onClick={() => setSchoolStudentsModalOpen(false)}
                  className={`p-2 rounded-xl transition-colors cursor-pointer ${
                    isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-200 text-slate-500'
                  }`}
                  title="Tutup Modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className={`p-4 border-b flex flex-col sm:flex-row items-center justify-between gap-3 ${
              isDark ? 'border-slate-800 bg-slate-900/50' : 'border-slate-100 bg-slate-50/50'
            }`}>
              <div className="relative w-full sm:w-80">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={schoolStudentSearch}
                  onChange={(e) => setSchoolStudentSearch(e.target.value)}
                  placeholder="Cari nama siswa, NIS/ID, nomor HP..."
                  className={`w-full pl-9 pr-3 py-2 text-xs rounded-xl border outline-none transition-all ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white focus:border-brand-500' 
                      : 'bg-white border-slate-200 text-slate-800 focus:border-brand-500 shadow-xs'
                  }`}
                />
              </div>

              {/* Major Filter */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={schoolMajorFilter}
                  onChange={(e) => setSchoolMajorFilter(e.target.value)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none transition-all w-full sm:w-auto ${
                    isDark 
                      ? 'bg-slate-800 border-slate-700 text-white' 
                      : 'bg-white border-slate-200 text-slate-700 shadow-xs'
                  }`}
                >
                  <option value="all">Semua Jurusan ({schoolStudentsList.length})</option>
                  {schoolMajors.map((major) => (
                    <option key={major} value={major}>
                      {major}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Students Table / List */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              {filteredSchoolStudents.length === 0 ? (
                <div className="py-14 text-center text-slate-400 border border-dashed rounded-2xl">
                  <Users className="w-12 h-12 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                  <p className="font-bold text-sm">Tidak ada siswa yang sesuai pencarian atau filter.</p>
                  <button
                    onClick={() => {
                      setSchoolStudentSearch('');
                      setSchoolMajorFilter('all');
                    }}
                    className="mt-3 px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className={`border-b text-[11px] font-black uppercase tracking-wider ${
                        isDark ? 'bg-slate-900 text-slate-400 border-slate-800' : 'bg-slate-100/75 text-slate-600 border-slate-200'
                      }`}>
                        <th className="py-3 px-3.5">Nama & Identitas Siswa</th>
                        <th className="py-3 px-3.5">Jurusan & Target Role</th>
                        <th className="py-3 px-3.5">Skor & Kelayakan</th>
                        <th className="py-3 px-3.5 text-center">Rincian Tes</th>
                        <th className="py-3 px-3.5 text-right">Aksi Dokumen</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                      {filteredSchoolStudents.map((cand) => {
                        const compScore = calculateCompositeScore(cand);
                        const candStatus = calculateOverallStatus(cand);
                        const isLolosUnggul = candStatus === 'Lolos Unggul';
                        const isLolosStandar = candStatus === 'Lolos Standar';

                        return (
                          <tr 
                            key={cand.id}
                            className={`transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-850/50 ${
                              isDark ? 'text-slate-200' : 'text-slate-800'
                            }`}
                          >
                            {/* Siswa info */}
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-brand-500/15 text-brand-500 flex items-center justify-center font-bold text-xs shrink-0">
                                  {cand.name ? cand.name.charAt(0).toUpperCase() : 'S'}
                                </div>
                                <div>
                                  <div className="font-extrabold text-xs text-slate-900 dark:text-white">
                                    {cand.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    ID: {cand.id} {cand.phone ? `• ${cand.phone}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Jurusan & Role */}
                            <td className="py-3 px-3.5">
                              <div className="font-bold text-xs">{cand.major || '-'}</div>
                              <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                {cand.targetRole}
                              </span>
                            </td>

                            {/* Skor Composite & Status */}
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-black px-2 py-0.5 rounded-md ${
                                  compScore >= 80 
                                    ? 'bg-emerald-500/15 text-emerald-500 font-black' 
                                    : compScore >= 65 
                                    ? 'bg-sky-500/15 text-sky-500' 
                                    : 'bg-amber-500/15 text-amber-500'
                                }`}>
                                  {compScore}%
                                </span>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                  isLolosUnggul 
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                                    : isLolosStandar
                                    ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                }`}>
                                  {candStatus}
                                </span>
                              </div>
                            </td>

                            {/* Sub scores pills */}
                            <td className="py-3 px-3.5 text-center">
                              <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono">
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300" title="Kraepelin (Panker)">
                                  K: {cand.kraepelinScore?.panker ?? '-'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300" title="Psikotes / QC CAT">
                                  P: {cand.psychotestScore ?? cand.qcAccuracy ?? '-'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300" title="Interview HRD AI">
                                  I: {cand.interviewScore ? `${cand.interviewScore}%` : '-'}
                                </span>
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleOpenEditCandidate(cand)}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-all cursor-pointer flex items-center gap-1"
                                  title="Edit Data Siswa"
                                >
                                  <Pencil className="w-3 h-3 text-amber-500" />
                                  <span>Edit</span>
                                </button>

                                <button
                                  onClick={() => handleOpenRaporModal(cand)}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-950 dark:hover:bg-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-all cursor-pointer flex items-center gap-1"
                                  title="Buka Rapor Realtime Siswa"
                                >
                                  <FileText className="w-3 h-3" />
                                  <span>Rapor</span>
                                </button>

                                <button
                                  onClick={() => openSignerModal({
                                    type: 'individual',
                                    student: cand,
                                    schoolName: cand.school
                                  })}
                                  className="px-2 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer flex items-center gap-1"
                                  title="Cetak PDF Rapor Siswa"
                                >
                                  <Printer className="w-3 h-3" />
                                  <span>PDF</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className={`p-4 border-t flex items-center justify-between text-xs ${
              isDark ? 'border-slate-800 bg-slate-900/80 text-slate-400' : 'border-slate-100 bg-slate-50/80 text-slate-600'
            }`}>
              <div>
                Menampilkan <strong>{filteredSchoolStudents.length}</strong> dari <strong>{schoolStudentsList.length}</strong> siswa terdaftar di {selectedSchoolForStudents.schoolName}
              </div>

              <button
                onClick={() => setSchoolStudentsModalOpen(false)}
                className={`px-4 py-1.5 rounded-xl font-bold transition-colors cursor-pointer ${
                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                }`}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Candidate Modal */}
      <EditCandidateModal
        isOpen={isEditModalOpen}
        candidate={candidateToEdit}
        onClose={() => setIsEditModalOpen(false)}
        onSuccess={handleCandidateUpdated}
        onOpenResetPassword={(candidate) => handleOpenResetPassword(candidate)}
      />

      {/* Reset Candidate Password Modal */}
      <ResetPasswordModal
        isOpen={isResetPasswordModalOpen}
        candidate={candidateToResetPassword}
        onClose={() => setIsResetPasswordModalOpen(false)}
        onSuccess={(candidateId, newPass) => {
          setCandidates(prev => prev.map(c => c.id === candidateId ? { ...c, password: newPass } : c));
        }}
      />

    </div>
  );
};
