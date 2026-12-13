import React from 'react';
import { TargetRole, TestCategory } from '../../types';
import { getActiveSession } from '../../utils/auth-storage';
import { 
  Layers, 
  CheckCircle2, 
  Settings, 
  Calculator, 
  Palette, 
  Mic, 
  Award, 
  BookOpen, 
  Sparkles, 
  ArrowRight, 
  TrendingUp, 
  ShieldCheck, 
  Building2, 
  Clock, 
  Target,
  Flame,
  Brain,
  Zap,
  FileText,
  Download,
  Smartphone
} from 'lucide-react';
import { isRunningStandalone } from '../../utils/pwa-manager';
import { isNativePlatform } from '../../config/api';

interface MobileHomeDashboardProps {
  onSelectTest: (test: TestCategory | 'tips' | 'tryout-full') => void;
  targetRole: TargetRole;
  userName: string;
  onOpenRapor?: () => void;
  onOpenInstallPwa?: () => void;
}

export const MobileHomeDashboard: React.FC<MobileHomeDashboardProps> = ({
  onSelectTest,
  targetRole,
  userName,
  onOpenRapor,
  onOpenInstallPwa
}) => {
  const isStandalone = isRunningStandalone() || isNativePlatform();
  const sectorTargets: Record<TargetRole, { sector: string; examples: string; roleLabel: string }> = {
    operator: {
      sector: 'Manufaktur Otomotif & Assembling',
      examples: 'Toyota, Astra Group, Yamaha, Honda & Suzuki',
      roleLabel: 'Operator Produksi'
    },
    qc: {
      sector: 'Industri Elektronika & Presisi Mutu',
      examples: 'Epson, Omron, Panasonic, Denso & Sharp',
      roleLabel: 'Quality Control (QC)'
    },
    maintenance: {
      sector: 'Teknik Otomasi, Mesin & Alat Berat',
      examples: 'Astra Otoparts, Komatsu, United Tractors & Denso',
      roleLabel: 'Teknisi Maintenance'
    },
    logistics: {
      sector: 'Logistik, Pergudangan & Distribusi FMCG',
      examples: 'Mayora, Indofood, Unilever, Kalbe & Wings Group',
      roleLabel: 'Logistik & Gudang'
    }
  };

  const currentTarget = sectorTargets[targetRole] || sectorTargets.operator;

  return (
    <div className="p-4 sm:p-6 md:p-8 space-y-5 pb-24 select-none max-w-4xl mx-auto w-full">
      
      {/* Target Status Card */}
      <div className="bg-gradient-to-br from-slate-900 via-brand-950 to-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-md relative overflow-hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-bold text-sky-400 flex items-center gap-1">
              <Target className="w-3.5 h-3.5" />
              Target Rekrutmen 2026
            </span>
            <h2 className="text-base font-extrabold text-white leading-tight">
              {currentTarget.sector}
            </h2>
            <p className="text-[11px] text-sky-300 font-medium">
              Contoh: <span className="text-slate-200">{currentTarget.examples}</span>
            </p>
            <p className="text-[10px] text-slate-400 pt-0.5">
              Standar Seleksi SMK/SMA • <strong className="text-sky-300">{currentTarget.roleLabel}</strong>
            </p>
          </div>

          <button
            onClick={() => onSelectTest('tryout-full')}
            className="shrink-0 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-[11px] px-3 py-2 rounded-xl shadow-md flex items-center gap-1 cursor-pointer"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Tryout 30 Soal</span>
          </button>
        </div>

        <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
          {(() => {
            const user = getActiveSession();
            const latestTryout = user?.testHistory?.find(
              h => h.testType === 'tryout' || h.testName?.toLowerCase().includes('tryout')
            );
            if (latestTryout) {
              const isPassed = latestTryout.score >= 75;
              return (
                <div className="flex items-center gap-1.5">
                  <span>Skor Terakhir:</span>
                  <strong className={isPassed ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    {latestTryout.score}% ({isPassed ? 'Lolos' : 'Latihan'})
                  </strong>
                </div>
              );
            }
            return (
              <span>Passing Grade: <strong className="text-emerald-400 font-bold">75%</strong></span>
            );
          })()}
          <span className="text-amber-300 font-bold text-[10px] bg-white/10 px-2 py-0.5 rounded-full">
            Bank +1.000 Soal
          </span>
        </div>
      </div>

      {/* Quick Action: Rapor Kesiapan Kerja Siswa (PDF) */}
      <div 
        onClick={onOpenRapor}
        className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex items-center justify-between gap-3 active:bg-slate-50 transition-all cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 shadow-xs">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[9px] font-black uppercase px-2 py-0.2 rounded-md bg-red-100 text-red-700">
                PDF Resmi
              </span>
              <span className="text-[10px] text-slate-400 font-semibold">BKK & Industri</span>
            </div>
            <strong className="text-xs font-extrabold text-slate-900 block leading-tight">
              Rapor Kesiapan Kerja Siswa
            </strong>
            <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
              Lihat skor live & unduh laporan resmi untuk melamar kerja
            </p>
          </div>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            if (onOpenRapor) onOpenRapor();
          }}
          className="px-3 py-2 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-[11px] rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 transition-all transform active:scale-95 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh</span>
        </button>
      </div>

      {/* Quick Action 1B: CV Builder Pro (HRD-Ready) */}
      {(() => {
        const activeUser = getActiveSession();
        const isCvPro = Boolean(activeUser?.isAdmin || activeUser?.cvProUnlocked);
        return (
          <div
            onClick={() => onSelectTest('cv-builder')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs flex items-center justify-between gap-3 active:bg-slate-50 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center shrink-0 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                  <span className={`text-[9px] font-black uppercase px-2 py-0.2 rounded-md ${
                    isCvPro ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-100 text-brand-700'
                  }`}>
                    {isCvPro ? 'CV Pro Aktif' : 'Preview Gratis · Pro Rp 15rb'}
                  </span>
                  <span className="text-[10px] text-slate-400 font-semibold">ATS & HRD</span>
                </div>
                <strong className="text-xs font-extrabold text-slate-900 block leading-tight">
                  Buat CV Profesional (HRD-Ready)
                </strong>
                <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">
                  3 Template industri, AI Writer HRD & lencana skor tes SiapKerja
                </p>
              </div>
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelectTest('cv-builder');
              }}
              className="px-3 py-2 bg-brand-600 hover:bg-brand-700 text-white font-black text-[11px] rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 transition-all transform active:scale-95 cursor-pointer"
            >
              <span>Buat CV</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* Quick Action 2: Install Aplikasi PWA (Standalone App) */}
      {!isStandalone && (
        <div 
          onClick={onOpenInstallPwa}
          className="bg-gradient-to-r from-slate-900 via-brand-950 to-indigo-950 text-white border border-sky-500/30 rounded-2xl p-3.5 shadow-xs flex items-center justify-between gap-3 active:scale-98 transition-all cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-sky-500/20 text-sky-400 border border-sky-400/30 flex items-center justify-center shrink-0 shadow-xs">
              <Smartphone className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[9px] font-black uppercase px-2 py-0.2 rounded-md bg-amber-400 text-slate-950">
                  PWA Gratis
                </span>
                <span className="text-[10px] text-sky-300 font-semibold">Layar Utama HP / Tablet</span>
              </div>
              <strong className="text-xs font-extrabold text-white block leading-tight">
                Pasang Aplikasi SMK - Siap Masuk Kerja
              </strong>
              <p className="text-[10px] text-slate-300 mt-0.5 leading-snug">
                Buka instan tanpa browser, layar penuh & hemat kuota
              </p>
            </div>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onOpenInstallPwa) onOpenInstallPwa();
            }}
            className="px-3 py-2 bg-gradient-to-r from-sky-500 to-teal-400 hover:from-sky-400 hover:to-teal-300 text-slate-950 font-black text-[11px] rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 transition-all transform active:scale-95 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Install</span>
          </button>
        </div>
      )}

      {/* Main Grid App Icons Menu (Android Style) */}
      <div>
        <div className="flex items-center justify-between mb-2.5 px-1">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
            Menu Latihan Tes Seleksi
          </h3>
          <span className="text-[10px] text-brand-600 font-bold">Pilih Modul</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-3.5">
          
          {/* 1. Kraepelin */}
          <div
            onClick={() => onSelectTest('kraepelin')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-600 flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-brand-100 text-brand-800 px-1.5 py-0.2 rounded">
                Koran
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Tes Kraepelin & Pauli
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Hitung cepat & ritme kerja
              </span>
            </div>
          </div>

          {/* 2. QC Accuracy */}
          <div
            onClick={() => onSelectTest('qc-accuracy')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                QC & Barcode
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Ketelitian Kode QC
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Speed match 45s & NG reject
              </span>
            </div>
          </div>

          {/* 3. NEW: Matematika Dasar */}
          <div
            onClick={() => onSelectTest('math-basic')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                <Calculator className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-sky-100 text-sky-800 px-1.5 py-0.2 rounded">
                Bank Acak
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Matematika Dasar
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Kabataku, persen, aljabar & soal cerita
              </span>
            </div>
          </div>

          {/* 4. NEW: Tabel Perkalian (1x1 - 10x10) 2 Menit */}
          <div
            onClick={() => onSelectTest('multiplication-table')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Zap className="w-5 h-5 fill-amber-500" />
              </div>
              <span className="text-[9px] font-black uppercase bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded">
                2 Menit
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Tabel Perkalian Kilat
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Tantangan 1×1 s/d 10×10 (120s)
              </span>
            </div>
          </div>

          {/* 5. NEW: Psikotes Umum Lengkap */}
          <div
            onClick={() => onSelectTest('psychotest')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <Brain className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded">
                Psikotes
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Psikotes & Penalaran
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Sinonim, antonim, analogi & silogisme
              </span>
            </div>
          </div>

          {/* 6. Bennett Mechanical */}
          <div
            onClick={() => onSelectTest('mechanical')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Settings className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded">
                Mekanika
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Mekanika Bennett
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                Roda gigi, katrol & tuas
              </span>
            </div>
          </div>

          {/* 7. Wartegg Canvas */}
          <div
            onClick={() => onSelectTest('wartegg')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Palette className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-rose-100 text-rose-800 px-1.5 py-0.2 rounded">
                Gambar
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Kanvas Tes Wartegg
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                8 Kotak psikotes & panduan
              </span>
            </div>
          </div>

          {/* 8. Tips & Edu */}
          <div
            onClick={() => onSelectTest('tips')}
            className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-xs active:bg-slate-50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-black uppercase bg-teal-100 text-teal-800 px-1.5 py-0.2 rounded">
                Materi
              </span>
            </div>
            <div>
              <strong className="text-xs font-extrabold text-slate-900 block leading-snug">
                Pojok Tips & Trik
              </strong>
              <span className="text-[10px] text-slate-500 mt-0.5 block line-clamp-1">
                5S/5R, tes fisik & interview
              </span>
            </div>
          </div>

        </div>
      </div>

      {/* Featured Video Edukasi Carousel / Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <span>🎬 Video Edukasi Terbaru</span>
            <span className="bg-red-500 text-white text-[8px] font-black uppercase px-1.5 py-0.2 rounded-full">New</span>
          </h3>
          <button
            onClick={() => onSelectTest('tips')}
            className="text-xs text-amber-600 dark:text-amber-400 font-bold hover:underline flex items-center gap-0.5"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {[
            {
              id: 'vid-kraepelin-1',
              title: 'Trik Rahasia Tes Koran (Kraepelin & Pauli)',
              duration: '10:24',
              thumbnail: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?w=400&auto=format&fit=crop&q=80',
              speaker: 'Kak Budi Hartono',
              badge: 'Kraepelin'
            },
            {
              id: 'vid-wartegg-1',
              title: 'Bedah Tuntas 8 Kotak Tes Wartegg',
              duration: '12:45',
              thumbnail: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?w=400&auto=format&fit=crop&q=80',
              speaker: 'Psikolog Ratna Dewi',
              badge: 'Wartegg'
            },
            {
              id: 'vid-interview-1',
              title: 'Simulasi Interview HRD Astra & Epson',
              duration: '15:30',
              thumbnail: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
              speaker: 'HRD Industrial',
              badge: 'Interview'
            }
          ].map((vid) => (
            <div
              key={vid.id}
              onClick={() => onSelectTest('tips')}
              className="w-56 shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden cursor-pointer shadow-xs hover:border-amber-400 transition-all group flex flex-col justify-between"
            >
              <div className="relative aspect-video w-full bg-slate-800 overflow-hidden">
                <img 
                  src={vid.thumbnail} 
                  alt={vid.title} 
                  className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                />
                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-md group-hover:scale-110 transition-all">
                    <ArrowRight className="w-4 h-4 ml-0.5" />
                  </div>
                </div>
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-black/70 text-amber-300 backdrop-blur-xs">
                  {vid.badge}
                </span>
                <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-black/80 text-white">
                  {vid.duration}
                </span>
              </div>
              <div className="p-2.5 space-y-1">
                <h4 className="text-xs font-bold line-clamp-1 text-slate-900 dark:text-white leading-snug">
                  {vid.title}
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {vid.speaker}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI Voice Mock Interview Hero Card (Tahap 2 Feature) */}
      <div 
        onClick={() => onSelectTest('interview')}
        className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-lg active:scale-98 transition-all cursor-pointer relative overflow-hidden"
      >
        <div className="flex items-center justify-between mb-2">
          <div className="inline-flex items-center gap-1.5 bg-amber-400 text-slate-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3" />
            <span>Fitur Premium Tahap 2</span>
          </div>
          <span className="text-[10px] text-purple-300 font-bold">Suara Natural ID</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-sm sm:text-base font-extrabold text-white">
              AI Voice Mock Interview HRD
            </h4>
            <p className="text-[11px] text-purple-200 leading-tight">
              Simulasi wawancara suara dengan HRD + kalkulator % probabilitas diterima kerja.
            </p>
          </div>

          <div className="w-11 h-11 rounded-2xl bg-white/10 text-amber-300 flex items-center justify-center shrink-0 border border-white/20">
            <Mic className="w-6 h-6 animate-pulse" />
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-amber-300 font-bold">
          <span>Mulai Simulasi Wawancara Suara</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </div>
      </div>

    </div>
  );
};
