import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Loader2,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  VerifiedInterviewCertificate,
  verifyInterviewCertificate,
} from '../../utils/auth-storage';
import { INTERVIEW_ROLE_DISPLAY } from '../../utils/interview-certificate-generator';

interface CertificateVerifyPageProps {
  initialCertNumber: string;
  onGoHome: () => void;
}

export const CertificateVerifyPage: React.FC<CertificateVerifyPageProps> = ({
  initialCertNumber,
  onGoHome,
}) => {
  const [queryInput, setQueryInput] = useState<string>(initialCertNumber);
  const [checkedNumber, setCheckedNumber] = useState<string>(initialCertNumber);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isValid, setIsValid] = useState<boolean>(false);
  const [certificate, setCertificate] = useState<VerifiedInterviewCertificate | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const runVerification = async (certNo: string) => {
    const clean = certNo.trim().toUpperCase();
    setCheckedNumber(clean);
    if (!clean) {
      setIsValid(false);
      setCertificate(null);
      setErrorMessage('Masukkan nomor registrasi sertifikat terlebih dahulu.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    const res = await verifyInterviewCertificate(clean);
    setIsLoading(false);

    if (res.success && res.valid && res.certificate) {
      setIsValid(true);
      setCertificate(res.certificate);
    } else {
      setIsValid(false);
      setCertificate(null);
      setErrorMessage(
        res.message ||
          'Nomor sertifikat tidak ditemukan atau belum terdaftar resmi di database SMK - Siap Masuk Kerja.'
      );
    }
  };

  useEffect(() => {
    runVerification(initialCertNumber);
  }, [initialCertNumber]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(queryInput);
  };

  const formattedDate = certificate?.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-';

  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-4 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.png"
              alt="SMK - Siap Masuk Kerja"
              className="w-9 h-9 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-black tracking-tight text-slate-900 truncate">
                SMK - Siap Masuk Kerja
              </div>
              <div className="text-[11px] font-semibold text-slate-500 truncate">
                Portal Verifikasi Keaslian Sertifikat Digital
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onGoHome}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Beranda</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-10 space-y-5">
        {/* Manual Lookup Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 shadow-xs flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Contoh: SMK-INT-2026-MIN001-88"
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs sm:text-sm font-mono font-bold text-slate-900 outline-none focus:border-brand-600"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            <span>Verifikasi Sertifikat</span>
          </button>
        </form>

        {/* Loading State */}
        {isLoading && (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-3 shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600 mx-auto" />
            <div className="text-sm font-extrabold text-slate-800">
              Memeriksa Keaslian Sertifikat...
            </div>
            <p className="text-xs font-mono text-slate-500">{checkedNumber}</p>
          </div>
        )}

        {/* Valid Certificate Card */}
        {!isLoading && isValid && certificate && (
          <div className="bg-white border-2 border-emerald-500/40 rounded-3xl overflow-hidden shadow-md">
            <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-5 py-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-emerald-100">
                  Verifikasi Berhasil · Dokumen Asli
                </div>
                <h1 className="text-base sm:text-lg font-black leading-tight">
                  SERTIFIKAT ASLI &amp; TERVERIFIKASI
                </h1>
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Nomor Registrasi Resmi
                  </span>
                  <span className="font-mono text-sm sm:text-base font-black text-brand-600">
                    {certificate.certNumber}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Terdaftar Resmi di Server</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Nama Penerima
                  </span>
                  <strong className="text-base font-black text-slate-900 block mt-0.5">
                    {certificate.recipientName}
                  </strong>
                  <span className="text-xs font-semibold text-slate-600 block mt-0.5">
                    {[certificate.school, certificate.major].filter(Boolean).join(' · ') ||
                      'Peserta SMK - Siap Masuk Kerja'}
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-brand-50/70 border border-brand-200/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 block">
                    Posisi Kompetensi Lulus
                  </span>
                  <strong className="text-sm sm:text-base font-black text-brand-800 block mt-0.5">
                    {INTERVIEW_ROLE_DISPLAY[certificate.targetRole] || certificate.targetRole}
                  </strong>
                  <span className="text-xs font-semibold text-slate-600 block mt-0.5">
                    Panel: {certificate.recruiterPersona}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="col-span-2 sm:col-span-1 p-3 rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-700 text-white">
                  <span className="text-[9px] font-bold uppercase opacity-85 block">Skor Akhir</span>
                  <div className="text-2xl font-black leading-tight mt-0.5">{certificate.score}</div>
                  <span className="text-[9px] font-bold text-amber-200">/ 100</span>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Relevansi</span>
                  <strong className="text-lg font-black text-slate-900">
                    {certificate.rubric?.relevanceScore
                      ? `${Math.round(certificate.rubric.relevanceScore)}%`
                      : `${certificate.score}%`}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Artikulasi</span>
                  <strong className="text-lg font-black text-slate-900">
                    {certificate.rubric?.articulationScore
                      ? `${Math.round(certificate.rubric.articulationScore)}%`
                      : `${Math.max(75, certificate.score - 2)}%`}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Etika</span>
                  <strong className="text-lg font-black text-slate-900">
                    {certificate.rubric?.etiquetteScore
                      ? `${Math.round(certificate.rubric.etiquetteScore)}%`
                      : `${Math.min(100, certificate.score + 2)}%`}
                  </strong>
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-500 block">Kesiapan</span>
                  <strong className="text-lg font-black text-slate-900">
                    {certificate.rubric?.jobFitScore
                      ? `${Math.round(certificate.rubric.jobFitScore)}%`
                      : `${certificate.score}%`}
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-3 border-t border-slate-200">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>{certificate.gradeLabel}</span>
                </span>
                <span>Diterbitkan: <strong>{formattedDate}</strong></span>
              </div>
            </div>
          </div>
        )}

        {/* Invalid Certificate Card */}
        {!isLoading && !isValid && (
          <div className="bg-white border-2 border-rose-500/35 rounded-3xl overflow-hidden shadow-md">
            <div className="bg-gradient-to-r from-rose-600 to-red-600 text-white px-5 py-4 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <XCircle className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-rose-100">
                  Hasil Pemeriksaan
                </div>
                <h1 className="text-base sm:text-lg font-black leading-tight">
                  SERTIFIKAT TIDAK DITEMUKAN / TIDAK VALID
                </h1>
              </div>
            </div>
            <div className="p-6 space-y-3">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 bg-rose-50 border border-rose-200 rounded-2xl p-3.5">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  Nomor <strong className="font-mono text-slate-900">{checkedNumber || '-'}</strong>{' '}
                  — {errorMessage}
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Pastikan QR Code berasal dari PDF sertifikat resmi yang diunduh dari platform{' '}
                <strong>SMK - Siap Masuk Kerja</strong> dan periksa kembali penulisan nomor registrasi.
              </p>
            </div>
          </div>
        )}

        <div className="text-center pt-2">
          <button
            type="button"
            onClick={onGoHome}
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2"
          >
            <span>Kunjungi Platform SMK - Siap Masuk Kerja</span>
          </button>
        </div>
      </main>
    </div>
  );
};
