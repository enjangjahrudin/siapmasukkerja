import { TargetRole, InterviewRubric } from '../types';
import { API_BASE_URL, universalFetch } from '../config/api';

export type InterviewMode = 'full' | 'hrd' | 'user';
export type InterviewerStyle = 'professional' | 'strict';
export type HrdRecommendationStatus =
  | 'Direkomendasikan ke Tahap MCU / User'
  | 'Dipertimbangkan (Cadangan)'
  | 'Belum Memenuhi Kualifikasi';

export interface AnswerHighlight {
  topic: string;
  candidateQuote: string;
  critique: string;
  betterAnswer: string;
  rating: 'strong' | 'needs_improvement';
}

export interface CandidateInterviewProfile {
  name?: string;
  school?: string;
  major?: string;
  targetCompany?: string;
}

export function getPersonalizedGreeting(
  persona: RecruiterPersonaInfo,
  candidateName?: string,
  mode: InterviewMode = 'full',
  style: InterviewerStyle = 'professional'
): string {
  const hour = new Date().getHours();
  const timeOfDay = hour < 11 ? 'pagi' : hour < 15 ? 'siang' : hour < 18 ? 'sore' : 'malam';
  const firstName = candidateName ? candidateName.trim().split(/\s+/)[0] : '';
  const nameCall = firstName ? `, ${firstName}` : '';
  const sessionLabel =
    mode === 'hrd'
      ? 'tahap wawancara HRD'
      : mode === 'user'
        ? 'tahap wawancara User Teknis'
        : 'wawancara kerja';

  const divisionMap: Record<string, string> = {
    hendra: 'tim HRD Rekrutmen',
    ratna: 'bagian Quality Control',
    suryo: 'bagian Engineering dan Maintenance',
    anton: 'bagian Warehouse dan Logistik'
  };
  const division = divisionMap[persona.id] || 'tim rekrutmen';

  const strictVariants = [
    `Selamat ${timeOfDay}${nameCall}. Saya ${persona.name} dari ${division}. Kita langsung mulai ${sessionLabel} hari ini ya. Suara saya terdengar jelas di sana?`,
    `Halo selamat ${timeOfDay}${nameCall}, saya ${persona.name} dari ${division}. Terima kasih sudah tepat waktu untuk ${sessionLabel}. Sebelum saya ajukan pertanyaan pertama, audio saya sudah cukup jelas?`,
    `Selamat ${timeOfDay}${nameCall}. Dengan ${persona.name} dari ${division}. Kita manfaatkan waktu sebaik mungkin untuk ${sessionLabel} ini. Apakah suara saya masuk dengan jelas?`
  ];

  const professionalVariants = [
    `Halo, selamat ${timeOfDay}${nameCall}. Perkenalkan saya ${persona.name} dari ${division}. Terima kasih sudah hadir tepat waktu untuk ${sessionLabel} hari ini. Sebelum masuk ke pertanyaan inti, suara saya terdengar jelas dan bagaimana kabarnya hari ini?`,
    `Selamat ${timeOfDay}${nameCall}. Saya ${persona.name} dari ${division} yang akan memandu ${sessionLabel} hari ini. Apa kabar, dan apakah suara saya sudah terdengar jelas di tempat Anda?`,
    `Halo, selamat ${timeOfDay}${nameCall}, saya ${persona.name} dari ${division}. Senang bisa terhubung untuk ${sessionLabel} hari ini. Sebelum kita mulai ngobrol soal pengalaman Anda, gimana kabarnya dan suara saya jelas ya?`
  ];

  const pool = style === 'strict' ? strictVariants : professionalVariants;
  let lastIdx = -1;
  try {
    const raw = localStorage.getItem('siapkerja_last_greeting_idx');
    if (raw !== null) lastIdx = parseInt(raw, 10);
  } catch (_) {}

  const candidateIndices = pool.map((_, idx) => idx).filter(idx => idx !== lastIdx);
  const chosenIdx = candidateIndices[Math.floor(Math.random() * candidateIndices.length)] ?? 0;

  try {
    localStorage.setItem('siapkerja_last_greeting_idx', String(chosenIdx));
  } catch (_) {}

  return pool[chosenIdx];
}

export function getRealisticClosing(
  persona: RecruiterPersonaInfo,
  candidateName?: string,
  answeredTurns: number = 0
): string {
  const firstName = candidateName ? candidateName.trim().split(/\s+/)[0] : '';
  const nameSuffix = firstName ? ` ${firstName}` : '';

  if (answeredTurns < 2) {
    return `Baik${nameSuffix}, karena sesi panggilan kita berakhir lebih awal, catatan wawancara saya tutup sampai di sini dulu ya. Terima kasih sudah meluangkan waktu.`;
  }

  return `Baik, terima kasih banyak atas waktunya hari ini${nameSuffix}. Seluruh jawaban Anda sudah saya catat untuk dibahas bersama tim terkait. Untuk informasi tahap selanjutnya seperti wawancara lanjutan atau Medical Check-Up, tim HRD akan menghubungi Anda lewat WhatsApp atau email dalam 3 sampai 7 hari kerja. Sukses selalu ya.`;
}

export interface RecruiterPersonaInfo {
  id: string;
  name: string;
  roleTitle: string;
  companyContext: string;
  avatarUrl: string;
  gender: 'male' | 'female';
  ttsVoice: 'onyx' | 'echo' | 'fable' | 'nova' | 'alloy' | 'shimmer';
  greeting: string;
  closing: string;
}

export const recruiterPersonas: Record<TargetRole, RecruiterPersonaInfo> = {
  operator: {
    id: 'hendra',
    name: 'Bapak Hendra',
    roleTitle: 'Senior HRD & Talent Recruiter Otomotif',
    companyContext: 'Divisi Rekrutmen Manufaktur & Perakitan',
    avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&auto=format&fit=crop&q=80',
    gender: 'male',
    ttsVoice: 'onyx',
    greeting: 'Halo, selamat pagi. Terima kasih sudah hadir tepat waktu. Bagaimana kabarnya? Silakan perkenalkan diri Anda secara singkat, ceritakan latar belakang sekolah dan pengalaman PKL Anda.',
    closing: 'Baik, terima kasih banyak ya. Penjelasan Anda kami catat. Nanti saya sampaikan hasil evaluasinya.'
  },
  qc: {
    id: 'ratna',
    name: 'Ibu Ratna',
    roleTitle: 'Quality Assurance & QC Manager',
    companyContext: 'Divisi Standar Mutu & Inspeksi Presisi',
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&auto=format&fit=crop&q=80',
    gender: 'female',
    ttsVoice: 'nova',
    greeting: 'Selamat pagi. Terima kasih atas kehadirannya. Silakan perkenalkan diri dan ceritakan pemahaman Anda mengenai peran Quality Control di pabrik manufaktur.',
    closing: 'Baik, terima kasih atas penjelasannya. Ketelitian dan komitmen mutu Anda cukup terlihat. Mari kita lihat hasilnya.'
  },
  maintenance: {
    id: 'suryo',
    name: 'Bapak Suryo',
    roleTitle: 'Chief Engineering & Maintenance Lead',
    companyContext: 'Divisi Perawatan Mesin & Otomasi Pabrik',
    avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&auto=format&fit=crop&q=80',
    gender: 'male',
    ttsVoice: 'echo',
    greeting: 'Selamat pagi. Silakan perkenalkan diri Anda dan ceritakan keahlian dasar kelistrikan dan mekanik yang Anda kuasai.',
    closing: 'Oke, terima kasih. Pemahaman teknis dan kepedulian K3 Anda kami nilai dengan baik. Silakan lihat hasil asesmen ini.'
  },
  logistics: {
    id: 'anton',
    name: 'Bapak Anton',
    roleTitle: 'Warehouse & Supply Chain Lead',
    companyContext: 'Divisi Logistik, Pergudangan & Distribusi',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    gender: 'male',
    ttsVoice: 'fable',
    greeting: 'Selamat pagi. Silakan perkenalkan diri Anda dan ceritakan pengalaman dalam manajemen barang di gudang atau saat PKL.',
    closing: 'Oke baik, terima kasih. Ketelitian pencatatan stok dan kedisiplinan adalah kunci. Kita lihat evaluasi Anda ya.'
  }
};

export interface InterviewQuestionItem {
  id: string;
  role: TargetRole;
  question: string;
  interviewerPersona: string;
  expectedKeywords: string[];
  followUpPrompt: string;
  idealAnswer: string;
  themeGoal?: string;
  encourageFollowUp?: boolean;
}

export const interviewQuestionsBank: Record<TargetRole, InterviewQuestionItem[]> = {
  operator: [
    {
      id: 'op-1',
      role: 'operator',
      question: 'Halo, selamat pagi. Terima kasih sudah hadir tepat waktu. Silakan perkenalkan diri Anda secara singkat, ceritakan latar belakang pendidikan, kebiasaan, dan pengalaman Praktik Kerja Lapangan (PKL) Anda.',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['nama', 'smk', 'jurusan', 'pkl', 'disiplin', 'perakitan', 'mesin', 'tanggung jawab'],
      followUpPrompt: 'Bagus. Dari pengalaman PKL tersebut, apa tugas utama yang paling sering Anda kerjakan di line produksi?',
      idealAnswer: 'Selamat pagi Bapak Hendra. Nama saya Ahmad Fauzi, lulusan SMK Negeri 1 Jurusan Teknik Mesin. Selama masa sekolah, saya aktif dalam kegiatan bengkel dan menyelesaikan Praktik Kerja Lapangan (PKL) selama 6 bulan di bagian line perakitan mesin. Saya terbiasa dengan target produksi harian, disiplin waktu, dan penerapan K3 di tempat kerja.'
    },
    {
      id: 'op-2',
      role: 'operator',
      question: 'Dari pengalaman PKL dan praktik di sekolah yang Anda sebutkan tadi, keterampilan teknis apa yang paling Anda kuasai dalam mengoperasikan alat kerja atau mesin produksi?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['mesin', 'perakitan', 'alat', 'obeng', 'kunci', 'presisi', 'cepat', 'teliti', 'sop'],
      followUpPrompt: 'Bagaimana Anda memastikan hasil kerja perakitan Anda selalu rapi dan bebas dari kesalahan?',
      idealAnswer: 'Saya terbiasa mengoperasikan perkakas tangan elektrik (power tools) dan alat penunjang perakitan sesuai urutan kerja standar. Saya selalu melakukan pengecekan visual mandiri (self-check) pada setiap komponen sebelum dipasang untuk memastikan tidak ada baut yang kendor atau part yang terbalik.'
    },
    {
      id: 'op-3',
      role: 'operator',
      question: 'Di posisi Operator Produksi, Anda akan menghadapi pekerjaan dengan target harian ketat dan sistem 3 shift termasuk shift malam. Bagaimana kesiapan fisik Anda dan cara menjaga stamina agar tetap fokus saat bekerja di shift malam?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['siap', 'shift', 'malam', 'fisik', 'kebugaran', 'fokus', 'lembur', 'olahraga', 'sop'],
      followUpPrompt: 'Bagaimana cara Anda membagi waktu istirahat agar tidak mengantuk di line perakitan?',
      idealAnswer: 'Saya sangat siap fisik dan mental untuk bekerja dalam sistem shift maupun lembur sesuai kebutuhan produksi. Untuk shift malam, saya menerapkan pola istirahat teratur di siang hari, menjaga asupan cairan, dan rutin berolahraga ringan agar tubuh tetap fit dan fokus.'
    },
    {
      id: 'op-4',
      role: 'operator',
      question: 'Jika saat Anda sedang bekerja, mesin yang Anda operasikan tiba-tiba mengeluarkan suara berdecit tidak wajar atau lampu indikator andon menyala merah, apa tindakan pertama yang Anda ambil dan mengapa Anda tidak disarankan memperbaikinya sendiri?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['stop', 'matikan', 'lapor', 'leader', 'foreman', 'andon', 'sop', 'jangan dipaksa'],
      followUpPrompt: 'Mengapa kepatuhan pada wewenang kerja sangat penting di industri pabrik?',
      idealAnswer: 'Tindakan pertama saya adalah segera menghentikan mesin (menekan tombol stop/andon) untuk mencegah kerusakan lebih parah atau kecelakaan kerja. Kemudian, saya langsung melaporkan ke Team Leader atau Foreman. Saya tidak mencoba memperbaikinya sendiri karena hal teknis mesin adalah wewenang teknisi maintenance sesuai SOP keselamatan K3.'
    },
    {
      id: 'op-5',
      role: 'operator',
      question: 'Bagaimana pemahaman Anda mengenai budaya kerja 5S atau 5R (Ringkas, Rapi, Resik, Rawat, Rajin) dan bagaimana penerapannya secara nyata di area kerja Anda setiap hari?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['5s', '5r', 'ringkas', 'rapi', 'resik', 'rawat', 'rajin', 'kebersihan', 'alat'],
      followUpPrompt: 'Mengapa meja kerja yang rapi bisa meningkatkan efisiensi dan mencegah kecelakaan kerja?',
      idealAnswer: 'Saya selalu memastikan alat kerja diletakkan kembali pada tempatnya setelah dipakai (Seiton/Rapi), membersihkan serpihan debu atau oli di stasiun kerja (Seiso/Resik), serta mematuhi standardisasi tata letak agar mempermudah pengambilan barang dan menjaga keselamatan kerja.'
    },
    {
      id: 'op-6',
      role: 'operator',
      question: 'Dalam satu line produksi, jika rekan di stasiun kerja sebelum Anda terlambat atau stasiun Anda mengalami penumpukan barang (bottleneck), bagaimana sikap kerjasama dan komunikasi Anda dengan rekan kerja?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['komunikasi', 'bantu', 'koordinasi', 'tim', 'leader', 'takt time', 'kecepatan'],
      followUpPrompt: 'Pernahkah Anda membantu rekan kerja saat mengejar target akhir shift?',
      idealAnswer: 'Saya akan berkomunikasi dengan tenang dan saling bantu tanpa mengabaikan kualitas stasiun sendiri. Jika beban terus menumpuk, saya segera menginformasikan ke Team Leader agar dapat dialokasikan bantuan atau penyesuaian takt time secara tepat.'
    },
    {
      id: 'op-7',
      role: 'operator',
      question: 'Bagaimana sikap dan respon Anda apabila suatu hari Anda ditegur secara tegas oleh Foreman atau Supervisor karena ada kelalaian kerja atau hasil perakitan yang kurang presisi?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['terima', 'evaluasi', 'lapang dada', 'perbaiki', 'tidak membantah', 'tanggung jawab'],
      followUpPrompt: 'Bagaimana Anda memastikan kesalahan yang sama tidak terulang kembali?',
      idealAnswer: 'Saya akan menerima teguran tersebut dengan lapang dada dan penuh tanggung jawab sebagai masukan berharga. Saya akan meminta arahan mengenai letak kekeliruan, mengevaluasi diri, dan membuat catatan pengingat agar kesalahan yang sama tidak terulang lagi.'
    },
    {
      id: 'op-8',
      role: 'operator',
      question: 'Pekerjaan operator seringkali bersifat repetitif dan menuntut berdiri selama 8 jam sehari. Bagaimana Anda menjaga motivasi kerja agar tidak mudah merasa jenuh dan tetap konsisten menghasilkan produk bermutu?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['konsisten', 'fokus', 'tanggung jawab', 'kebanggaan', 'target', 'kualitas'],
      followUpPrompt: 'Apa yang membuat Anda bangga bekerja di bidang manufaktur?',
      idealAnswer: 'Saya memandang setiap komponen yang saya rakit adalah bagian penting dari produk akhir yang akan dipakai masyarakat luas. Tanggung jawab dan kebanggaan atas kualitas produk tersebut membuat saya tetap fokus dan termotivasi menjaga konsistensi kerja.'
    },
    {
      id: 'op-9',
      role: 'operator',
      question: 'Apa motivasi terbesar Anda melamar di perusahaan kami, dan apa komitmen Anda terkait kedisiplinan absensi dan kesiapan bekerja lembur saat ada lonjakan target produksi?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['motivasi', 'komitmen', 'loyal', 'disiplin', 'lembur', 'kehadiran', 'zero absen'],
      followUpPrompt: 'Apakah Anda siap berkomitmen tidak absen tanpa alasan mendesak?',
      idealAnswer: 'Motivasi terbesar saya adalah ingin membangun karier profesional jangka panjang di perusahaan terkemuka ini. Komitmen saya adalah menjaga kehadiran 100% (zero absentism), selalu hadir tepat waktu, dan siap lembur kapan pun perusahaan membutuhkan tambahan kapasitas produksi.'
    },
    {
      id: 'op-10',
      role: 'operator',
      question: 'Baik, saya rasa gambaran kemampuan dan kesiapan kerja Anda sudah sangat jelas. Sebelum kita akhiri sesi wawancara ini, apakah ada hal yang ingin Anda tanyakan kepada kami?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['tanya', 'pelatihan', 'training', 'jenjang', 'kriteria', 'budaya'],
      followUpPrompt: 'Pertanyaan yang sangat bagus, mari kita bahas sejenak.',
      idealAnswer: 'Terima kasih Bapak Hendra. Saya ingin menanyakan, bagaimana tahapan pelatihan awal (onboarding training) bagi operator baru di line produksi, dan hal apa yang paling dinilai agar operator baru bisa cepat beradaptasi dengan ritme kerja tim?'
    }
  ],
  qc: [
    {
      id: 'qc-1',
      role: 'qc',
      question: 'Selamat pagi. Terima kasih atas kehadirannya. Silakan perkenalkan diri Anda dan jelaskan pemahaman Anda mengenai peran Quality Control (QC) di pabrik manufaktur.',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['standar', 'spesifikasi', 'cacat', 'defect', 'zero defect', 'inspeksi', 'kepuasan pelanggan', 'sop'],
      followUpPrompt: 'Alat ukur presisi apa saja yang sudah pernah Anda gunakan saat sekolah atau PKL?',
      idealAnswer: 'Selamat pagi Ibu Ratna. Bagi saya, Quality Control adalah garda terdepan penjamin mutu produk. Tugas utama QC adalah memastikan seluruh proses di line produksi hingga barang jadi memenuhi standar spesifikasi dan toleransi ukuran agar tidak ada produk reject yang lolos ke konsumen.'
    },
    {
      id: 'qc-2',
      role: 'qc',
      question: 'Alat ukur presisi apa saja yang paling Anda kuasai (misalnya jangka sorong/vernier caliper, mikrometer, dial gauge), dan bagaimana cara Anda memastikan alat tersebut terkalibrasi dengan benar sebelum digunakan?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['jangka sorong', 'caliper', 'mikrometer', 'kalibrasi', 'zero point', 'ketelitian', 'presisi'],
      followUpPrompt: 'Bagaimana cara Anda membaca angka nonius pada jangka sorong?',
      idealAnswer: 'Saya terbiasa menggunakan jangka sorong dengan ketelitian 0.02 mm dan mikrometer sekrup 0.01 mm. Sebelum melakukan inspeksi harian, saya selalu memeriksa titik nol (zero setting) dan kebersihan rahang ukur untuk memastikan tidak ada deviasi pembacaan.'
    },
    {
      id: 'qc-3',
      role: 'qc',
      question: 'Misalkan Anda menemukan satu batch produk mengalami deviasi dimensi di luar toleransi (Reject/NG), namun bagian produksi mendesak agar produk tersebut diloloskan karena target pengiriman sangat mendesak. Bagaimana sikap dan tindakan tegas Anda?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['tegas', 'tahan', 'hold', 'tolak', 'sop', 'lapor', 'leader', 'komunikasi baik', 'tidak kompromi'],
      followUpPrompt: 'Bagaimana cara Anda menyampaikannya ke tim produksi secara profesional?',
      idealAnswer: 'Saya akan tetap tegas berpegang teguh pada standar mutu dengan menahan (HOLD) batch tersebut dan memberi label status Reject. Saya akan menyampaikan data hasil pengukuran secara objektif dan sopan kepada Foreman QC dan Supervisor Produksi. Mutu tidak dapat dikompromikan demi mengejar target semata.'
    },
    {
      id: 'qc-4',
      role: 'qc',
      question: 'Dalam pengambilan sampel inspeksi (Sampling Inspection), bagaimana Anda memastikan bahwa sampel yang Anda ambil benar-benar mewakili keseluruhan kualitas populasi produk?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['sampling', 'aql', 'acak', 'random', 'awal', 'tengah', 'akhir', 'lot'],
      followUpPrompt: 'Apa yang Anda lakukan jika dari 10 sampel ditemukan 1 produk cacat kritis?',
      idealAnswer: 'Saya menerapkan metode pengambilan sampel acak (Random Sampling) dari bagian awal, tengah, dan akhir proses produksi sesuai tabel standar AQL. Jika ditemukan cacat, saya akan memperluas jumlah sampel atau melakukan 100% check untuk mengisolasi lot yang bermasalah.'
    },
    {
      id: 'qc-5',
      role: 'qc',
      question: 'Dalam pencatatan data mutu harian, bagaimana Anda memastikan bahwa check sheet inspeksi selalu terisi akurat dan bebas dari manipulasi angka?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['jujur', 'integritas', 'check sheet', 'fakta', 'aktual', 'akurasi'],
      followUpPrompt: 'Mengapa manipulasi data inspeksi sangat berbahaya bagi reputasi perusahaan?',
      idealAnswer: 'Saya selalu mencatat angka aktual hasil pengukuran secara real-time langsung di check sheet tanpa menunda atau mengira-ngira. Integritas data adalah nyawa seorang QC, karena satu kesalahan pencatatan bisa berakibat fatal pada keselamatan konsumen.'
    },
    {
      id: 'qc-6',
      role: 'qc',
      question: 'Bagaimana pemahaman Anda mengenai perbedaan antara cacat fungsional (critical defect) dengan cacat kosmetik/visual (minor defect)?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['kritis', 'fungsional', 'visual', 'go no go', 'toleransi', 'safety'],
      followUpPrompt: 'Berikan contoh cacat fungsional yang pernah Anda jumpai.',
      idealAnswer: 'Cacat fungsional berdampak langsung pada kinerja dan keselamatan produk, seperti ukuran lubang drat yang longgar atau retak mikro. Sedangkan cacat kosmetik berupa goresan halus pada permukaan luar yang tidak mengganggu fungsi kerja.'
    },
    {
      id: 'qc-7',
      role: 'qc',
      question: 'Bekerja di QC seringkali berada di antara tekanan target produksi dan tuntutan kualitas tanpa kompromi. Bagaimana Anda menjaga stabilitas emosi dan fokus saat menghadapi situasi kerja yang menegangkan?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['tenang', 'profesional', 'data', 'fakta', 'fokus', 'regulasi'],
      followUpPrompt: 'Bagaimana Anda menghindari perdebatan subjektif saat inspeksi?',
      idealAnswer: 'Saya selalu mengandalkan data terukur, foto visual limit, dan standar SOP tertulis sebagai dasar argumen. Dengan berbicara berbasis data objektif dan menjaga nada bicara profesional, kita dapat menyelesaikan perdebatan secara tenang dan berbasis fakta.'
    },
    {
      id: 'qc-8',
      role: 'qc',
      question: 'Bagaimana kesiapan fisik Anda untuk melakukan inspeksi keliling (patrol check) di area produksi yang bersuara bising, berpindah antar stasiun kerja, dan sistem kerja shift?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['siap', 'patrol', 'earplug', 'apd', 'stamina', 'shift'],
      followUpPrompt: 'Apakah Anda terbiasa memakai APD telinga dan kacamata safety sepanjang hari?',
      idealAnswer: 'Saya sangat siap. Saya terbiasa bergerak aktif dan selalu mematuhi kewajiban APD di area produksi, seperti earplug untuk meredam kebisingan dan safety glasses. Saya juga siap menjalankan rotasi shift secara disiplin.'
    },
    {
      id: 'qc-9',
      role: 'qc',
      question: 'Apa motivasi terbesar Anda ingin bergabung di departemen Quality Control kami, dan bagaimana komitmen Anda dalam menerapkan prinsip Kaizen (continuous improvement)?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['kaizen', 'improvement', 'mutu', 'komitmen', 'belajar', 'loyal'],
      followUpPrompt: 'Pernahkah Anda mengusulkan perbaikan kecil saat PKL?',
      idealAnswer: 'Motivasi saya adalah menjadi bagian dari jaminan mutu perusahaan berstandar internasional. Saya berkomitmen tidak hanya mendeteksi cacat, namun juga ikut menganalisis akar masalah (root cause) untuk memberikan ide perbaikan berkelanjutan.'
    },
    {
      id: 'qc-10',
      role: 'qc',
      question: 'Baik, seluruh pemahaman dan integritas mutu Anda telah kami catat dengan baik. Apakah ada hal yang ingin Anda tanyakan kepada kami sebelum mengakhiri sesi wawancara ini?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['tanya', 'standar', 'sertifikasi', 'peralatan', 'cmm'],
      followUpPrompt: 'Silakan, saya senang menjawab pertanyaan kritis dari calon QC.',
      idealAnswer: 'Terima kasih Ibu Ratna. Saya ingin menanyakan mengenai standar sistem manajemen mutu yang saat ini diterapkan di pabrik (seperti ISO 9001 atau IATF 16949), dan apakah ada kesempatan untuk mempelajari alat ukur digital lanjutan seperti CMM atau Projector Profile?'
    }
  ],
  maintenance: [
    {
      id: 'maint-1',
      role: 'maintenance',
      question: 'Selamat pagi. Silakan perkenalkan diri Anda dan ceritakan keahlian dasar kelistrikan dan mekanik yang Anda kuasai.',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['preventive', 'perawatan', 'multimeter', 'wiring', 'motor', 'pelumasan', 'troubleshooting'],
      followUpPrompt: 'Apa langkah pertama Anda dalam melakukan isolasi sumber tegangan (LOTO)?',
      idealAnswer: 'Selamat pagi Bapak Suryo. Nama saya Rizky Pratama, lulusan SMK Teknik Otomasi / Mesin. Saya memiliki kompetensi dalam membaca diagram kelistrikan (wiring diagram), pengukuran multimeter, instalasi motor listrik 3 fasa, dan perawatan mekanikal dasar.'
    },
    {
      id: 'maint-2',
      role: 'maintenance',
      question: 'Bisa jelaskan perbedaan mendasar antara Preventive Maintenance dan Breakdown Maintenance, serta mengapa pabrik modern sangat memprioritaskan Preventive Maintenance?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['preventive', 'berkala', 'breakdown', 'terjadwal', 'downtime', 'efisiensi', 'umur mesin'],
      followUpPrompt: 'Contoh tindakan preventif apa yang rutin dilakukan pada motor listrik atau kompresor?',
      idealAnswer: 'Preventive maintenance adalah perawatan berkala terjadwal untuk mencegah terjadinya kerusakan sebelum terjadi, seperti pelumasan bearing dan pembersihan filter. Sedangkan breakdown maintenance adalah perbaikan setelah mesin mati. Preventive sangat diprioritaskan karena mencegah kerugian downtime produksi yang besar.'
    },
    {
      id: 'maint-3',
      role: 'maintenance',
      question: 'Jelaskan prosedur keselamatan kerja LOTO (Lockout Tagout) saat Anda hendak melakukan perbaikan pada panel kelistrikan bertegangan tinggi atau mesin berputar.',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['loto', 'lockout', 'tagout', 'gembok', 'kartu', 'isolasi', 'nol tegangan', 'k3'],
      followUpPrompt: 'Bagaimana cara memastikan bahwa benar-benar tidak ada sisa tegangan sebelum tangan menyentuh kabel?',
      idealAnswer: 'Prosedur LOTO diawali dengan mematikan sumber daya utama, memasang gembok pengaman fisik (Lock) dan label peringatan bahaya (Tag) pada saklar utama. Kemudian melakukan pengetesan dengan multimeter (test before touch) untuk memastikan status tegangan benar-benar nol.'
    },
    {
      id: 'maint-4',
      role: 'maintenance',
      question: 'Jika terjadi situasi darurat di mana dua mesin di line perakitan utama mengalami gangguan teknis bersamaan, bagaimana Anda menentukan prioritas penanganannya?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['prioritas', 'bottleneck', 'downtime', 'koordinasi', 'keselamatan', 'foreman'],
      followUpPrompt: 'Kapan Anda perlu meminta bantuan tambahan dari tim engineering lain?',
      idealAnswer: 'Saya akan mengutamakan mesin yang menjadi jalur utama (bottleneck) atau mesin yang berdampak langsung pada keselamatan operator. Saya segera berkoordinasi dengan Foreman Maintenance untuk membagi tugas penanganan agar perbaikan berlangsung paralel dan downtime minimal.'
    },
    {
      id: 'maint-5',
      role: 'maintenance',
      question: 'Bagaimana kebiasaan Anda dalam merawat dan menata perkakas kerja teknisi (toolbox) setelah menyelesaikan pekerjaan perbaikan mesin?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['toolbox', 'rapi', '5s', 'hitung', 'bersih', 'perkakas', 'fOD'],
      followUpPrompt: 'Mengapa alat yang tertinggal di dalam mesin produksi sangat berbahaya?',
      idealAnswer: 'Setelah perbaikan selesai, saya selalu membersihkan alat dari oli dan menghitung kembali kelengkapan toolbox. Ketinggalan perkakas di dalam mesin dapat memicu kerusakan fatal saat mesin dinyalakan kembali.'
    },
    {
      id: 'maint-6',
      role: 'maintenance',
      question: 'Seberapa familiar Anda dengan sistem kontrol otomatis seperti sensor pneumatik, silinder hidrolik, atau PLC (Programmable Logic Controller)?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['plc', 'sensor', 'pneumatik', 'hidrolik', 'ladder', 'input output'],
      followUpPrompt: 'Bagaimana cara mengecek sensor proximity yang tidak merespon?',
      idealAnswer: 'Saya memahami dasar pembacaan input-output PLC dan rangkaian pneumatik dasar menggunakan solenoid valve. Untuk mengecek sensor, saya memeriksa lampu indikator daya, jarak deteksi mekanik, dan kabel sinyal menggunakan multimeter.'
    },
    {
      id: 'maint-7',
      role: 'maintenance',
      question: 'Teknisi maintenance dituntut siap siaga (on-call) saat ada mesin breakdown mendadak pada jam lembur atau shift malam. Bagaimana kesiapan komitmen Anda?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['siap', 'on call', 'standby', 'shift', 'tanggung jawab', 'responsif'],
      followUpPrompt: 'Apakah Anda bersedia dihubungi di luar jam kerja normal jika terjadi kendala kritis pabrik?',
      idealAnswer: 'Saya sangat siap menjalankan jadwal standby dan shift malam. Saya menyadari kelancaran operasional pabrik bergantung pada kesiapan tim maintenance dalam merespon breakdown secara cepat dan tepat.'
    },
    {
      id: 'maint-8',
      role: 'maintenance',
      question: 'Jika saat menganalisis kerusakan mesin Anda menemukan bahwa kerusakan disebabkan oleh kelalaian operator dalam pengoperasian, bagaimana cara Anda menyampaikan edukasi kepada operator tersebut?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['edukasi', 'sopan', 'komunikasi', 'sop', 'tidak menyalahkan', 'solusi'],
      followUpPrompt: 'Bagaimana cara membangun hubungan baik antara tim maintenance dan tim produksi?',
      idealAnswer: 'Saya akan menyampaikan dengan bahasa yang sopan dan solutif, menjelaskan cara pengoperasian yang benar sesuai SOP tanpa nada menyalahkan. Kolaborasi yang harmonis antara operator dan teknisi adalah kunci keandalan mesin.'
    },
    {
      id: 'maint-9',
      role: 'maintenance',
      question: 'Apa motivasi terbesar Anda bergabung di tim Engineering kami dan target kompetensi apa yang ingin Anda kuasai dalam 2 tahun ke depan?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['target', 'otomasi', 'robotik', 'jenjang karir', 'kompetensi', 'loyal'],
      followUpPrompt: 'Apakah Anda tertarik mendalami sistem otomasi dan robotik pabrik?',
      idealAnswer: 'Motivasi saya adalah menjadi teknisi maintenance yang andal dan menguasai teknologi industri modern. Dalam 2 tahun, target saya adalah mahir mendiagnosis error PLC tingkat lanjut dan sistem robotik perakitan.'
    },
    {
      id: 'maint-10',
      role: 'maintenance',
      question: 'Baik, pemahaman teknis dan kedisiplinan K3 Anda sangat memuaskan. Sebelum kita akhiri pertemuan ini, apakah ada pertanyaan yang ingin Anda sampaikan kepada saya?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['tanya', 'mesin', 'otomasi', 'tantangan', 'software'],
      followUpPrompt: 'Silakan, saya senang berdiskusi teknis dengan calon teknisi kami.',
      idealAnswer: 'Terima kasih Pak Suryo. Saya ingin menanyakan jenis mesin utama dan brand PLC apa yang paling dominan digunakan di line produksi saat ini, serta bagaimana program pelatihan sertifikasi teknisi di perusahaan ini?'
    }
  ],
  logistics: [
    {
      id: 'log-1',
      role: 'logistics',
      question: 'Selamat pagi. Silakan perkenalkan diri Anda dan ceritakan pengalaman Anda dalam manajemen barang di gudang atau pergudangan sekolah/PKL.',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['fifo', 'stock', 'opname', 'akurasi', 'barcode', 'labeling', 'tata letak'],
      followUpPrompt: 'Bagaimana Anda memastikan barang yang keluar dari gudang tidak mengalami selisih data sistem dengan fisik?',
      idealAnswer: 'Selamat pagi Bapak Anton. Nama saya Deni Irawan, lulusan SMK. Saya memiliki pengalaman PKL di bagian logistik dan memahami alur penerimaan barang (receiving), penyimpanan rak (putaway), hingga penyiapan pengiriman (picking & dispatching).'
    },
    {
      id: 'log-2',
      role: 'logistics',
      question: 'Jelaskan bagaimana Anda menerapkan metode FIFO (First In First Out) di gudang dan mengapa metode ini sangat krusial bagi kelancaran produksi?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['fifo', 'urutan', 'masuk pertama', 'label tanggal', 'rotasi stok', 'kadaluwarsa'],
      followUpPrompt: 'Bagaimana tanda visual yang Anda berikan pada palet barang lama vs barang baru datang?',
      idealAnswer: 'Metode FIFO memastikan barang yang masuk lebih awal harus dikeluarkan terlebih dahulu. Ini penting untuk mencegah material tersimpan terlalu lama, berkarat, atau rusak kualitasnya. Saya menerapkannya dengan penataan jalur rak teratur dan label kode tanggal (lot number).'
    },
    {
      id: 'log-3',
      role: 'logistics',
      question: 'Saat proses Stock Opname fisik mingguan atau bulanan, jika Anda menemukan selisih antara jumlah fisik di rak dengan data sistem WMS, langkah investigasi apa yang pertama kali Anda lakukan?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['cek ulang', 'kartu stok', 'mutasi', 'surat jalan', 'lapor', 'investigasi', 'transparan'],
      followUpPrompt: 'Bagaimana mencegah terjadinya barang salah letak (misplacement)?',
      idealAnswer: 'Langkah pertama saya adalah menghitung ulang secara fisik untuk memastikan tidak ada salah hitung. Kemudian memeriksa riwayat mutasi transaksi keluar-masuk terakhir dan surat jalan pengiriman. Jika tetap ada selisih, saya segera melapor kepada Leader Gudang dengan catatan transparan.'
    },
    {
      id: 'log-4',
      role: 'logistics',
      question: 'Di gudang dengan mobilitas alat berat seperti Forklift dan Hand Pallet yang padat, bagaimana Anda menjaga keselamatan kerja (K3) diri sendiri dan rekan kerja?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['k3', 'jalur hijau', 'safety shoes', 'rompi', 'klakson', 'blind spot', 'helm'],
      followUpPrompt: 'Apa yang Anda lakukan saat melihat palet barang ditumpuk melebihi batas aman?',
      idealAnswer: 'Saya selalu mengenakan APD lengkap (safety shoes, rompi reflektif, helm), berjalan hanya di jalur pejalan kaki yang ditentukan (green walkway), dan selalu waspada pada bunyi klakson serta area blind spot forklift.'
    },
    {
      id: 'log-5',
      role: 'logistics',
      question: 'Bagaimana Anda memastikan barang yang disiapkan (picking) untuk dikirim ke line produksi benar-benar sesuai dengan part number, kode lot, dan jumlah yang diminta?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['part number', 'barcode', 'scanner', 'label', 'teliti', 'double check'],
      followUpPrompt: 'Mengapa salah suplai part ke line produksi bisa memicu stop line massal?',
      idealAnswer: 'Saya menerapkan prosedur double-check dengan memindai barcode part number dan mencocokkan kode pada delivery order sheet. Ketelitian part number sangat krusial agar tidak ada kesalahan rakit di line produksi.'
    },
    {
      id: 'log-6',
      role: 'logistics',
      question: 'Bagaimana cara Anda menata palet barang di rak penyimpanan gudang (racking system) agar stabil, rapi, dan tidak berisiko roboh?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['kunci palet', 'berat bawah', 'wrapping', 'stabil', 'beban maksimal'],
      followUpPrompt: 'Bagaimana aturan peletakan barang berat vs barang ringan pada rak vertikal?',
      idealAnswer: 'Barang yang lebih berat selalu ditempatkan di tingkat rak paling bawah untuk menjaga pusat gravitasi rak. Setiap tumpukan kardus dipastikan di-wrapping plastik secara kencang dan tidak melebihi kapasitas beban maksimum (SWL).'
    },
    {
      id: 'log-7',
      role: 'logistics',
      question: 'Bagaimana kesiapan fisik Anda dalam menangani aktivitas manual handling seperti memindahkan kardus barang, mengangkat dengan postur tubuh yang benar, dan bekerja di gudang non-AC?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['ergonomis', 'jongkok', 'tulang belakang', 'fisik', 'stamina', 'siap'],
      followUpPrompt: 'Bagaimana teknik mengangkat barang berat agar tidak mencederai punggung?',
      idealAnswer: 'Saya selalu menerapkan teknik ergonomis, yaitu menekuk lutut dan bertumpu pada kekuatan paha, bukan membungkukkan tulang belakang. Saya memiliki stamina fisik yang sehat dan siap bekerja aktif di area pergudangan.'
    },
    {
      id: 'log-8',
      role: 'logistics',
      question: 'Jika suatu hari terjadi keterlambatan kedatangan truk suplai dari vendor sementara line perakitan membutuhkan material tersebut dalam 15 menit ke depan, bagaimana langkah cepat dan koordinasi Anda?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['lapor', 'prioritas', 'jalur cepat', 'koordinasi', 'siaga', 'bongkar cepat'],
      followUpPrompt: 'Bagaimana Anda berkoordinasi dengan tim receiving?',
      idealAnswer: 'Saya segera melaporkan status ke Leader dan mempersiapkan area receiving khusus (fast-track). Begitu truk tiba, tim langsung melakukan unloading dan verifikasi cepat agar material bisa segera diantar ke line tanpa menghentikan produksi.'
    },
    {
      id: 'log-9',
      role: 'logistics',
      question: 'Apa komitmen terbesar Anda terhadap akurasi stok (inventory accuracy), kedisiplinan jam kerja, dan kemauan bekerja lembur di akhir pekan saat jadwal stock opname?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['komitmen', 'akurasi 100', 'stock opname', 'lembur', 'disiplin', 'tanggung jawab'],
      followUpPrompt: 'Apakah Anda bersedia masuk di akhir pekan saat jadwal opname tahunan?',
      idealAnswer: 'Komitmen saya adalah menjaga akurasi data 100% dan selalu siap lembur saat jadwal stock opname bulanan atau tahunan. Bagi saya, keakuratan stok gudang adalah fondasi kelancaran seluruh operasional pabrik.'
    },
    {
      id: 'log-10',
      role: 'logistics',
      question: 'Baik, penjelasan mengenai alur pergudangan dan komitmen K3 Anda sangat meyakinkan. Sebelum kita akhiri wawancara ini, apakah ada hal yang ingin Anda tanyakan kepada kami?',
      interviewerPersona: 'Bapak Anton (Warehouse & Logistics Lead)',
      expectedKeywords: ['tanya', 'sistem wms', 'sap', 'forklift', 'alur kerja'],
      followUpPrompt: 'Silakan, saya sangat terbuka menjawab hal yang ingin Anda ketahui.',
      idealAnswer: 'Terima kasih Pak Anton. Saya ingin menanyakan sistem manajemen pergudangan (WMS atau SAP) apa yang digunakan di sini, dan apakah ada pelatihan resmi untuk pengoperasian alat angkat seperti Reach Truck atau Forklift?'
    }
  ]
};

export const hrdTopicPools: Record<
  'intro' | 'weakness' | 'star_conflict' | 'physical_mcu' | 'contract_shift' | 'motivation' | 'qa_closing',
  InterviewQuestionItem[]
> = {
  intro: [
    {
      id: 'hrd-intro-1',
      role: 'operator',
      themeGoal: 'Perkenalan diri singkat, latar belakang jurusan SMK, pengalaman PKL paling utama, dan alasan melamar',
      encourageFollowUp: true,
      question: 'Boleh silakan perkenalkan diri Anda secara singkat, ceritakan asal sekolah, jurusan, pengalaman PKL kemarin, serta alasan Anda melamar posisi ini.',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['nama', 'smk', 'jurusan', 'pkl', 'pengalaman', 'melamar', 'posisi'],
      followUpPrompt: 'Selama PKL kemarin, bagian mana yang paling sering Anda tangani langsung dan berapa lama durasinya?',
      idealAnswer: 'Saya lulusan SMK jurusan Teknik Mesin. Selama PKL 6 bulan di bengkel perakitan, saya membantu pengecekan komponen dan penyiapan alat sesuai SOP. Saya melamar posisi ini karena sesuai kompetensi saya.'
    },
    {
      id: 'hrd-intro-2',
      role: 'operator',
      themeGoal: 'Perkenalan diri dan cerita aktivitas praktik/PKL paling berkesan yang melatih kesiapan kerja pabrik',
      encourageFollowUp: true,
      question: 'Silakan perkenalkan diri Anda, lalu ceritakan keseharian tugas Anda saat PKL atau praktik bengkel sekolah yang menurut Anda paling melatih kesiapan kerja.',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['nama', 'smk', 'pkl', 'bengkel', 'praktik', 'tugas'],
      followUpPrompt: 'Peralatan atau mesin apa saja yang paling sering Anda pegang di tempat PKL itu?',
      idealAnswer: 'Nama saya Ahmad dari SMK jurusan Elektronika. Saat PKL saya rutin membantu pengecekan panel dan pencatatan harian di bawah bimbingan teknisi senior.'
    },
    {
      id: 'hrd-intro-3',
      role: 'operator',
      themeGoal: 'Perkenalan diri, kesiapan transisi dari lingkungan sekolah ke ritme pabrik, dan minat pada posisi dilamar',
      encourageFollowUp: true,
      question: 'Silakan perkenalkan diri Anda terlebih dahulu, dan ceritakan apa yang membuat Anda merasa siap beradaptasi dari suasana sekolah SMK ke lingkungan kerja pabrik.',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['nama', 'smk', 'adaptasi', 'pkl', 'disiplin', 'siap'],
      followUpPrompt: 'Perbedaan paling terasa antara praktik di sekolah dengan tempat PKL Anda kemarin apa?',
      idealAnswer: 'Saya lulusan SMK Otomotif. Saat PKL 6 bulan saya sudah merasakan aturan jam masuk ketat dan target harian bengkel sehingga siap masuk ke ritme kerja pabrik.'
    }
  ],
  weakness: [
    {
      id: 'hrd-weak-1',
      role: 'operator',
      themeGoal: 'Kelebihan dan satu kelemahan terbesar kandidat serta langkah konkret perbaikannya',
      encourageFollowUp: true,
      question: 'Setiap orang pasti punya sisi kurang. Selain kelebihan Anda, apa satu kelemahan diri yang pernah memengaruhi kerja atau belajar, dan usaha nyata apa yang Anda lakukan untuk mengatasinya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['kelemahan', 'kekurangan', 'perbaiki', 'belajar', 'checklist', 'evaluasi'],
      followUpPrompt: 'Kapan terakhir kali kelemahan itu muncul dan bagaimana Anda mengendalikannya?',
      idealAnswer: 'Dulu saya kadang terburu-buru saat target mepet. Untuk mengatasinya, saya membiasakan diri membuat urutan checklist dan melakukan cek ulang dua kali sebelum menyerahkan hasil kerja.'
    },
    {
      id: 'hrd-weak-2',
      role: 'operator',
      themeGoal: 'Hal yang paling sering dikoreksi pembimbing PKL atau guru bengkel serta perkembangan kandidat',
      encourageFollowUp: true,
      question: 'Kalau saya tanya ke pembimbing PKL atau guru bengkel Anda, kebiasaan atau kekurangan apa yang paling sering mereka ingatkan ke Anda untuk diperbaiki?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['dikoreksi', 'diingatkan', 'pembimbing', 'perbaiki', 'teliti', 'komunikasi'],
      followUpPrompt: 'Setelah diingatkan seperti itu, perubahan konkret apa yang sudah Anda terapkan?',
      idealAnswer: 'Pembimbing PKL dulu mengingatkan saya agar lebih cepat melaporkan jika ada alat kurang lengkap sebelum mulai kerja. Sejak itu saya selalu mengecek kelengkapan tool 10 menit sebelum shift dimulai.'
    },
    {
      id: 'hrd-weak-3',
      role: 'operator',
      themeGoal: 'Kebiasaan atau keterampilan kerja yang saat ini masih terus dilatih agar siap di level industri',
      encourageFollowUp: true,
      question: 'Selain hal yang sudah Anda kuasai, kebiasaan kerja apa yang menurut Anda masih perlu terus Anda latih supaya benar-benar siap bekerja di pabrik?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['latih', 'tingkatkan', 'fokus', 'kecepatan', 'teliti', 'belajar'],
      followUpPrompt: 'Cara konkret apa yang sedang Anda lakukan sekarang untuk melatih hal itu?',
      idealAnswer: 'Saya masih terus melatih konsistensi kecepatan kerja saat menghadapi tugas berulang agar tidak mudah turun konsentrasinya di jam akhir.'
    }
  ],
  star_conflict: [
    {
      id: 'hrd-star-1',
      role: 'operator',
      themeGoal: 'Pengalaman nyata melakukan kesalahan atau ditegur atasan/pembimbing (Behavioral STAR)',
      encourageFollowUp: true,
      question: 'Ceritakan satu pengalaman nyata saat PKL atau di sekolah ketika Anda pernah melakukan kesalahan kerja atau ditegur pembimbing. Apa yang terjadi dan bagaimana Anda menyelesaikannya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['kesalahan', 'ditegur', 'perbaiki', 'tanggung jawab', 'solusi', 'maaf'],
      followUpPrompt: 'Reaksi pembimbing waktu itu bagaimana setelah Anda memperbaikinya?',
      idealAnswer: 'Saat awal PKL saya pernah salah membaca ukuran kunci. Saya langsung mengaku, meminta maaf, mengganti dengan ukuran yang sesuai, dan mengecek ulang bersama senior.'
    },
    {
      id: 'hrd-star-2',
      role: 'operator',
      themeGoal: 'Pengalaman menghadapi perbedaan pendapat atau rekan tim yang kurang kooperatif (Behavioral STAR)',
      encourageFollowUp: true,
      question: 'Pernahkah Anda mengalami perbedaan pendapat dengan teman satu tim atau ada rekan yang kerjanya lambat saat praktik kelompok atau PKL? Bagaimana cara Anda menanganinya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['komunikasi', 'diskusi', 'tim', 'bantu', 'sepakat', 'lapor'],
      followUpPrompt: 'Akhirnya pembagian tugas di tim Anda waktu itu diselesaikan seperti apa?',
      idealAnswer: 'Pernah saat tugas perakitan kelompok. Saya mengajak rekan berdiskusi tenang membagi ulang bagian kerja sesuai kemampuan masing-masing sehingga target tetap selesai tepat waktu.'
    },
    {
      id: 'hrd-star-3',
      role: 'operator',
      themeGoal: 'Pengalaman bekerja di bawah tekanan waktu atau target mepet saat praktik/PKL (Behavioral STAR)',
      encourageFollowUp: true,
      question: 'Coba ceritakan situasi paling sibuk atau mepet target yang pernah Anda alami saat PKL atau ujian praktik. Bagaimana Anda mengatur langkah supaya hasilnya tidak berantakan?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['target', 'prioritas', 'tenang', 'cek', 'rapi', 'tepat waktu'],
      followUpPrompt: 'Pada momen itu, bagian mana yang paling berisiko salah dan bagaimana Anda mencegahnya?',
      idealAnswer: 'Saat ujian praktik dengan batas waktu ketat, saya menyusun alat berurutan sesuai langkah SOP dulu agar tidak bolak-balik mencari kunci, lalu menyisakan 5 menit untuk cek akhir.'
    }
  ],
  physical_mcu: [
    {
      id: 'hrd-mcu-1',
      role: 'operator',
      themeGoal: 'Screening kesehatan MCU: mata minus/buta warna, riwayat sakit/patah tulang, dan berdiri 8 jam',
      encourageFollowUp: false,
      question: 'Untuk kerja di lini pabrik, kondisi fisik dicek ketat saat Medical Check-Up. Bagaimana kondisi mata Anda apakah berkacamata atau buta warna, ada riwayat patah tulang atau sakit berat, dan siapkah berdiri 8 jam penuh?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['sehat', 'mata', 'buta warna', 'mcu', 'berdiri', 'fisik', 'siap'],
      followUpPrompt: 'Apakah Anda punya alergi debu, oli, atau suara bising di area produksi?',
      idealAnswer: 'Kondisi fisik saya sehat, tidak berkacamata maupun buta warna, tidak ada riwayat patah tulang atau sakit berat, dan siap berdiri penuh 8 jam.'
    },
    {
      id: 'hrd-mcu-2',
      role: 'operator',
      themeGoal: 'Ketahanan fisik kerja berdiri 8 jam, pola tidur shift malam, dan riwayat kesehatan MCU',
      encourageFollowUp: false,
      question: 'Kerja pabrik menuntut berdiri selama satu shift penuh dan masuk shift malam secara bergiliran. Bagaimana kondisi kesehatan Anda untuk MCU serta cara mengatur jam tidur agar tidak mengantuk di line?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['shift malam', 'tidur', 'berdiri', 'stamina', 'olahraga', 'sehat'],
      followUpPrompt: 'Selama ini kalau malam hari Anda biasanya tidur jam berapa?',
      idealAnswer: 'Saya siap berdiri penuh dan menjaga pola istirahat teratur di siang hari ketika mendapat jadwal shift malam, serta rutin berolahraga menjaga stamina.'
    },
    {
      id: 'hrd-mcu-3',
      role: 'operator',
      themeGoal: 'Kesiapan menghadapi kebisingan pabrik, suhu non-AC, lembur, dan syarat kesehatan MCU',
      encourageFollowUp: false,
      question: 'Area pabrik cukup bising, tidak ber-AC, dan sering ada lembur ketika produksi padat. Apakah kondisi fisik dan kesehatan mata maupun pernapasan Anda aman untuk kondisi kerja seperti itu?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['siap', 'bising', 'apd', 'lembur', 'sehat', 'pernapasan'],
      followUpPrompt: 'Apakah Anda terbiasa memakai APD lengkap seperti safety shoes dan earplug seharian?',
      idealAnswer: 'Saya sangat siap dan kondisi pernapasan serta mata saya sehat. Saya juga terbiasa memakai perlengkapan safety saat praktik di bengkel sekolah dan PKL.'
    }
  ],
  contract_shift: [
    {
      id: 'hrd-contract-1',
      role: 'operator',
      themeGoal: 'Komitmen kontrak PKWT, kerja 3 shift/lembur, izin orang tua, dan rencana kuliah dalam 1-2 tahun',
      encourageFollowUp: true,
      question: 'Pabrik kami menerapkan sistem kontrak PKWT, 3 shift, serta penempatan sesuai kebutuhan produksi. Apakah orang tua mengizinkan dan apakah Anda berencana kuliah dalam 1 sampai 2 tahun ke depan?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['izin', 'orang tua', 'kontrak', 'shift', 'fokus kerja', 'tidak kuliah'],
      followUpPrompt: 'Jika ditempatkan di departemen atau cabang pabrik yang agak jauh dari rumah, bagaimana rencana transportasi atau tempat tinggal Anda?',
      idealAnswer: 'Orang tua sudah mengizinkan penuh bekerja sistem kontrak dan shift. Saat ini saya fokus penuh bekerja untuk mencari pengalaman dan membantu keluarga, belum berencana kuliah.'
    },
    {
      id: 'hrd-contract-2',
      role: 'operator',
      themeGoal: 'Kesiapan ditempatkan di posisi lintas jurusan, kerja kontrak PKWT, dan kesepakatan keluarga',
      encourageFollowUp: true,
      question: 'Jika hasil tes menempatkan Anda di bagian yang sedikit berbeda dari jurusan SMK Anda dengan sistem kontrak PKWT dan 3 shift, apakah Anda dan keluarga siap menerimanya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['siap', 'bersedia', 'keluarga', 'belajar', 'kontrak', 'shift'],
      followUpPrompt: 'Bagaimana jika suatu waktu ada lembur mendadak di akhir pekan karena target ekspor?',
      idealAnswer: 'Saya dan orang tua siap menerimanya. Bagi saya yang penting bekerja dengan jujur, cepat belajar SOP baru, dan menjaga kehadiran penuh.'
    },
    {
      id: 'hrd-contract-3',
      role: 'operator',
      themeGoal: 'Rencana karier 1-2 tahun, komitmen zero absen selama masa kontrak, dan rencana kuliah/wirausaha',
      encourageFollowUp: true,
      question: 'Selama masa kontrak 1 sampai 2 tahun pertama, apa rencana pribadi Anda—apakah fokus penuh bekerja atau ada rencana kuliah, serta bagaimana komitmen Anda terhadap kehadiran kerja?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['fokus kerja', 'zero absen', 'kontrak', 'tepat waktu', 'disiplin'],
      followUpPrompt: 'Kalau rumah Anda jaraknya cukup jauh, bagaimana Anda memastikan tidak pernah terlambat di shift pagi?',
      idealAnswer: 'Dalam 1 sampai 2 tahun ke depan saya fokus bekerja penuh dan belum berencana kuliah. Saya berkomitmen menjaga kehadiran 100% dan berangkat lebih awal agar tidak terlambat.'
    }
  ],
  motivation: [
    {
      id: 'hrd-motiv-1',
      role: 'operator',
      themeGoal: 'Pengetahuan tentang industri/produk perusahaan tujuan dan nilai tambah pelamar dibanding kandidat SMK lain',
      encourageFollowUp: false,
      question: 'Apa yang sudah Anda ketahui tentang bidang produksi perusahaan yang Anda tuju, dan alasan kuat apa yang membuat Anda layak dipilih dibanding lulusan SMK lainnya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['produk', 'perusahaan', 'kualitas', 'disiplin', 'cepat belajar', 'kontribusi'],
      followUpPrompt: 'Target pribadi apa yang ingin Anda capai di tahun pertama bekerja?',
      idealAnswer: 'Saya tahu perusahaan ini memproduksi komponen dengan standar kualitas ketat. Nilai tambah saya adalah pengalaman bengkel/PKL, kesiapan fisik, dan kedisiplinan kerja tinggi.'
    },
    {
      id: 'hrd-motiv-2',
      role: 'operator',
      themeGoal: 'Motivasi utama melamar di sektor manufaktur dan kesiapan berkontribusi di masa kontrak awal',
      encourageFollowUp: false,
      question: 'Mengapa Anda memilih melamar di industri manufaktur dibanding bidang lain, dan kontribusi nyata apa yang siap Anda tunjukkan di 3 bulan pertama masa percobaan?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['manufaktur', 'belajar', 'sop', 'target', 'masa percobaan', 'disiplin'],
      followUpPrompt: 'Hal apa yang paling Anda sukai dari pekerjaan di lingkungan produksi?',
      idealAnswer: 'Saya tertarik di manufaktur karena jenjang belajarnya jelas dan sesuai jurusan SMK saya. Di 3 bulan awal saya siap cepat menguasai SOP dan menjaga nol kesalahan kerja.'
    },
    {
      id: 'hrd-motiv-3',
      role: 'operator',
      themeGoal: 'Alasan memilih perusahaan target dan gambaran kesiapan bersaing secara profesional',
      encourageFollowUp: false,
      question: 'Banyak pelamar SMK dengan nilai ijazah yang mirip. Menurut Anda, sikap atau kemampuan apa pada diri Anda yang paling dibutuhkan oleh tim produksi kami saat ini?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['sikap', 'jujur', 'teliti', 'siap kerja', 'komitmen', 'tim'],
      followUpPrompt: 'Bisa beri satu contoh saat sikap itu membantu tim Anda berhasil?',
      idealAnswer: 'Selain keterampilan praktik, keunggulan saya ada pada ketelitian dan kemauan menerima masukan dengan cepat tanpa membantah.'
    }
  ],
  qa_closing: [
    {
      id: 'hrd-qa-1',
      role: 'operator',
      themeGoal: 'Kesempatan kandidat bertanya balik kepada HRD sebelum wawancara ditutup',
      encourageFollowUp: false,
      question: 'Baik, pertanyaan dari saya sudah cukup. Sebelum saya tutup sesi hari ini, apakah ada yang ingin Anda tanyakan seputar pekerjaan atau proses seleksi selanjutnya?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['tanya', 'pelatihan', 'proses', 'tahapan', 'mcu', 'kriteria'],
      followUpPrompt: 'Silakan kalau masih ada hal yang belum jelas.',
      idealAnswer: 'Terima kasih Pak/Bu. Saya ingin menanyakan berapa lama proses informasi tahap lanjutan atau MCU setelah wawancara ini, serta hal apa yang perlu dipersiapkan.'
    },
    {
      id: 'hrd-qa-2',
      role: 'operator',
      themeGoal: 'Kesempatan tanya balik kandidat mengenai budaya kerja, training awal, atau tahapan rekrutmen',
      encourageFollowUp: false,
      question: 'Dari sisi saya sudah cukup jelas. Sekarang giliran Anda—ada hal yang mau ditanyakan mengenai ritme kerja, masa orientasi, atau kelanjutan seleksi?',
      interviewerPersona: 'HRD Industri Manufaktur',
      expectedKeywords: ['tanya', 'orientasi', 'training', 'shift', 'seleksi'],
      followUpPrompt: 'Ada lagi yang ingin Anda tanyakan?',
      idealAnswer: 'Terima kasih atas kesempatannya. Boleh saya tahu bagaimana sistem pelatihan awal bagi karyawan baru agar cepat menyesuaikan diri dengan target line?'
    }
  ]
};

export const roleCaseStudyPools: Record<TargetRole, InterviewQuestionItem[]> = {
  operator: [
    {
      id: 'case-op-1',
      role: 'operator',
      themeGoal: 'Studi kasus operator: mesin berbunyi aneh atau andon menyala merah & batasan wewenang perbaikan',
      encourageFollowUp: true,
      question: 'Misalkan di tengah shift malam, mesin yang Anda operasikan tiba-tiba berbunyi kasar dan lampu andon menyala merah, padahal target tinggal sedikit lagi. Apa yang Anda lakukan dan kenapa tidak boleh dibongkar sendiri?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['stop', 'matikan', 'lapor', 'leader', 'andon', 'maintenance', 'k3'],
      followUpPrompt: 'Sambil menunggu teknisi maintenance datang, apa yang Anda lakukan di stasiun kerja Anda?',
      idealAnswer: 'Saya segera menekan tombol stop/andon untuk mencegah kerusakan lebih parah atau kecelakaan kerja, lalu melapor ke Leader. Saya tidak membongkarnya sendiri karena perbaikan mesin wewenang teknisi sesuai SOP K3.'
    },
    {
      id: 'case-op-2',
      role: 'operator',
      themeGoal: 'Studi kasus operator: rekan kerja mengajak melepas sarung tangan/APD supaya gerak lebih cepat',
      encourageFollowUp: true,
      question: 'Jika di line ada rekan kerja yang mengajak Anda melepas sarung tangan atau mem-bypass sensor pengaman supaya gerakan lebih cepat mengejar target, bagaimana sikap Anda?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['tolak', 'apd', 'keselamatan', 'k3', 'sop', 'ingatkan', 'lapor'],
      followUpPrompt: 'Kalau rekan Anda malah tersinggung waktu Anda ingatkan, bagaimana cara Anda menyampaikannya?',
      idealAnswer: 'Saya tetap menolak dengan sopan dan tetap memakai APD sesuai SOP. Keselamatan kerja jauh lebih penting daripada kecepatan sesaat karena kecelakaan bisa menghentikan seluruh line.'
    },
    {
      id: 'case-op-3',
      role: 'operator',
      themeGoal: 'Studi kasus operator: part terjatuh ke lantai atau ada baut kendor di line perakitan',
      encourageFollowUp: true,
      question: 'Seandainya saat bekerja cepat di line perakitan, ada satu komponen yang tidak sengaja terjatuh ke lantai sementara line terus berjalan. Apakah langsung Anda pasang lagi atau bagaimana prosedurnya?',
      interviewerPersona: 'Bapak Hendra (Senior HRD Industri Otomotif)',
      expectedKeywords: ['jangan dipasang', 'pisahkan', 'cek', 'lapor', 'leader', 'ng', 'kualitas'],
      followUpPrompt: 'Mengapa komponen jatuh tidak boleh langsung dipasang meskipun kelihatannya tidak lecet?',
      idealAnswer: 'Tidak boleh langsung dipasang. Komponen yang jatuh harus dipisahkan ke kotak penandaan untuk diperiksa ulang atau dilaporkan ke Leader/QC karena dikhawatirkan mengalami retak mikro atau cacat presisi.'
    }
  ],
  qc: [
    {
      id: 'case-qc-1',
      role: 'qc',
      themeGoal: 'Studi kasus QC: tekanan bagian produksi untuk meloloskan barang NG/reject saat kejar pengiriman',
      encourageFollowUp: true,
      question: 'Kalau Anda menemukan satu batch barang di luar batas toleransi, tapi Supervisor Produksi mendesak supaya diloloskan dulu karena truk pengiriman sudah menunggu, apa keputusan Anda?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['tegas', 'hold', 'tolak', 'data', 'sop', 'lapor', 'tidak kompromi'],
      followUpPrompt: 'Bagaimana cara Anda berkomunikasi dengan Supervisor tersebut supaya tetap profesional tanpa memicu keributan?',
      idealAnswer: 'Saya tetap menahan (HOLD) batch tersebut dengan label status NG dan menyampaikan data pengukuran objektif ke atasan QC serta Supervisor Produksi secara sopan dan tegas.'
    },
    {
      id: 'case-qc-2',
      role: 'qc',
      themeGoal: 'Studi kasus QC: selisih pembacaan alat ukur atau keraguan batas cacat visual (limit sample)',
      encourageFollowUp: true,
      question: 'Saat melakukan patrol check, Anda menemukan goresan tipis di permukaan produk yang posisinya tepat di batas abu-abu antara OK dan NG. Langkah verifikasi apa yang Anda lakukan sebelum memutuskan?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['limit sample', 'standar', 'cek ulang', 'leader', 'bandingkan', 'objektif'],
      followUpPrompt: 'Bagaimana cara Anda memastikan penilaian antar-shift QC tetap seragam?',
      idealAnswer: 'Saya akan membandingkannya langsung dengan limit sample resmi dan standar inspeksi tertulis, lalu mengonfirmasi ke Leader QC bila masih di area batas agar keputusan berbasis standar.'
    },
    {
      id: 'case-qc-3',
      role: 'qc',
      themeGoal: 'Studi kasus QC: integritas pengisian check sheet dan deteksi kesalahan kalibrasi alat ukur',
      encourageFollowUp: true,
      question: 'Bayangkan suatu shift alat ukur jangka sorong yang Anda pakai ternyata titik nolnya bergeser setelah dipakai memeriksa 50 produk. Apa tindakan pertama Anda terhadap alat dan 50 produk tadi?',
      interviewerPersona: 'Ibu Ratna (QA & Quality Control Manager)',
      expectedKeywords: ['karantina', 'cek ulang', 'kalibrasi', 'lapor', 'jujur', '50 produk'],
      followUpPrompt: 'Mengapa seluruh produk yang sudah sempat dicek harus diperiksa ulang?',
      idealAnswer: 'Saya segera menghentikan pengukuran, melaporkan kondisi alat ke Leader untuk kalibrasi/ganti alat terkalibrasi, dan mengisolasi 50 produk sebelumnya untuk diukur ulang seluruhnya.'
    }
  ],
  maintenance: [
    {
      id: 'case-maint-1',
      role: 'maintenance',
      themeGoal: 'Studi kasus Maintenance: prosedur isolasi energi LOTO sebelum memperbaiki panel atau mesin berputar',
      encourageFollowUp: true,
      question: 'Jika Anda diminta mengecek panel listrik mesin press yang tiba-tiba mati, jelaskan urutan prosedur keselamatan LOTO sebelum tangan Anda menyentuh kabel di dalam panel.',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['loto', 'matikan', 'gembok', 'tag', 'multimeter', 'test before touch', 'nol'],
      followUpPrompt: 'Mengapa pemasangan gembok dan tag wajib dilakukan walaupun area sekitar terlihat sepi?',
      idealAnswer: 'Matikan sumber utama, pasang gembok (Lock) dan label peringatan (Tag) pada saklar, lalu lakukan pengukuran multimeter (test before touch) untuk memastikan tegangan benar-benar nol.'
    },
    {
      id: 'case-maint-2',
      role: 'maintenance',
      themeGoal: 'Studi kasus Maintenance: dua mesin breakdown bersamaan di shift malam & penentuan prioritas',
      encourageFollowUp: true,
      question: 'Saat jaga shift malam, dua mesin mengalami gangguan bersamaan: satu mesin di jalur utama (bottleneck) dan satu mesin pendukung. Bagaimana Anda menentukan prioritas dan berkoordinasi?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['prioritas', 'bottleneck', 'keselamatan', 'koordinasi', 'foreman', 'downtime'],
      followUpPrompt: 'Kapan Anda memutuskan untuk memanggil bantuan teknisi lain atau melapor ke atasan?',
      idealAnswer: 'Saya memprioritaskan aspek keselamatan terlebih dahulu, lalu menangani mesin jalur utama (bottleneck) yang menghentikan aliran produksi sambil berkoordinasi dengan Foreman.'
    },
    {
      id: 'case-maint-3',
      role: 'maintenance',
      themeGoal: 'Studi kasus Maintenance: analisa kerusakan berulang akibat kurang pelumasan atau kelalaian operator',
      encourageFollowUp: true,
      question: 'Misalkan sebuah motor konveyor sering panas berlebih (overheat) padahal baru diganti seminggu lalu. Langkah pengecekan bertahap apa yang Anda lakukan untuk mencari akar masalahnya?',
      interviewerPersona: 'Bapak Suryo (Chief Engineering & Maintenance Lead)',
      expectedKeywords: ['ampere', 'multimeter', 'bearing', 'pelumasan', 'beban', 'akar masalah'],
      followUpPrompt: 'Bagaimana membedakan masalah overheat yang disebabkan kelistrikan vs beban mekanik?',
      idealAnswer: 'Saya mengukur arus tiap fasa dengan tang ampere, memeriksa kondisi bearing dan pelumasan mekanik, mengecek kelurusan sabuk/kopel, serta memastikan tidak ada beban berlebih.'
    }
  ],
  logistics: [
    {
      id: 'case-log-1',
      role: 'logistics',
      themeGoal: 'Studi kasus Logistik: selisih stok fisik dengan sistem WMS saat stock opname',
      encourageFollowUp: true,
      question: 'Saat melakukan stock opname mingguan, jumlah kardus fisik di rak berbeda 5 dus lebih sedikit dibanding data di sistem komputer. Langkah pelacakan apa yang pertama kali Anda lakukan?',
      interviewerPersona: 'Bapak Anton (Warehouse & Supply Chain Lead)',
      expectedKeywords: ['hitung ulang', 'mutasi', 'surat jalan', 'kartu stok', 'lapor', 'transparan'],
      followUpPrompt: 'Bagaimana mencegah kesalahan penempatan barang atau salah catat di hari berikutnya?',
      idealAnswer: 'Saya menghitung ulang fisik di rak dan area sekitar, memeriksa riwayat transaksi mutasi dan surat jalan keluar-masuk terakhir, lalu melaporkan temuan secara transparan ke Leader.'
    },
    {
      id: 'case-log-2',
      role: 'logistics',
      themeGoal: 'Studi kasus Logistik: keterlambatan truk supplier saat line produksi butuh material dalam 15 menit',
      encourageFollowUp: true,
      question: 'Jika truk supplier terlambat datang padahal line perakitan akan kehabisan material tersebut dalam 15 menit, koordinasi dan langkah cepat apa yang Anda siapkan di gudang?',
      interviewerPersona: 'Bapak Anton (Warehouse & Supply Chain Lead)',
      expectedKeywords: ['koordinasi', 'fast track', 'leader', 'cek kualitas', 'prioritas', 'fifo'],
      followUpPrompt: 'Bagaimana memastikan proses cepat tersebut tetap tidak melanggar aturan FIFO dan verifikasi part number?',
      idealAnswer: 'Saya segera menginformasikan kondisi ke Leader produksi dan tim receiving untuk menyiapkan jalur bongkar prioritas, lalu melakukan scan barcode dan verifikasi cepat sebelum dikirim ke line.'
    },
    {
      id: 'case-log-3',
      role: 'logistics',
      themeGoal: 'Studi kasus Logistik: keselamatan area forklift (blind spot) & penataan palet barang berat',
      encourageFollowUp: true,
      question: 'Anda melihat rekan baru menumpuk kardus barang berat di rak paling atas tanpa wrapping plastik sementara forklift lalu-lalang di lorong sempit. Apa tindakan Anda?',
      interviewerPersona: 'Bapak Anton (Warehouse & Supply Chain Lead)',
      expectedKeywords: ['ingatkan', 'berat bawah', 'wrapping', 'roboh', 'forklift', 'k3'],
      followUpPrompt: 'Mengapa barang berat wajib di rak bawah dan apa risiko blind spot forklift?',
      idealAnswer: 'Saya langsung menegur dan membantu memindahkan barang berat ke rak bawah serta melakukan wrapping kencang agar tidak roboh, sambil tetap waspada jalur hijau dan blind spot forklift.'
    }
  ]
};

function pickNonRepeatingVariant(pool: InterviewQuestionItem[], recentIds: Set<string>): InterviewQuestionItem {
  const unseen = pool.filter(item => !recentIds.has(item.id));
  const candidates = unseen.length > 0 ? unseen : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const hrdCoreQuestions: InterviewQuestionItem[] = [
  hrdTopicPools.intro[0],
  hrdTopicPools.weakness[0],
  hrdTopicPools.star_conflict[0],
  hrdTopicPools.physical_mcu[0],
  hrdTopicPools.contract_shift[0],
  hrdTopicPools.motivation[0],
  hrdTopicPools.qa_closing[0]
];

export function getInterviewAgenda(role: TargetRole, mode: InterviewMode = 'full'): InterviewQuestionItem[] {
  const roleBank = interviewQuestionsBank[role] || interviewQuestionsBank.operator;
  const casePool = roleCaseStudyPools[role] || roleCaseStudyPools.operator;

  let recentIds = new Set<string>();
  try {
    const raw = localStorage.getItem('siapkerja_recent_iv_variants');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) recentIds = new Set(parsed.map(String));
    }
  } catch (_) {}

  const pickHrd = (key: keyof typeof hrdTopicPools) => pickNonRepeatingVariant(hrdTopicPools[key], recentIds);
  const pickedCase = pickNonRepeatingVariant(casePool, recentIds);

  // Enrich technical roleBank items with themeGoal & encourageFollowUp
  const enrichTech = (item: InterviewQuestionItem, themeGoal: string, encourageFollowUp = false): InterviewQuestionItem => ({
    ...item,
    themeGoal,
    encourageFollowUp
  });

  let agenda: InterviewQuestionItem[];

  if (mode === 'hrd') {
    const middleHrd = shuffleArray([
      pickHrd('weakness'),
      pickHrd('star_conflict'),
      pickHrd('physical_mcu'),
      pickHrd('contract_shift')
    ]);
    agenda = [
      pickHrd('intro'),
      ...middleHrd,
      enrichTech(roleBank[roleBank.length - 2] || roleBank[0], 'Komitmen kerja lembur, kedisiplinan absensi & target produksi', false),
      pickHrd('motivation'),
      pickHrd('qa_closing')
    ];
  } else if (mode === 'user') {
    const middleTech = shuffleArray([
      enrichTech(roleBank[1] || roleBank[0], 'Penguasaan alat kerja/mesin atau alat ukur utama sesuai posisi', true),
      enrichTech(roleBank[2] || roleBank[0], 'Kesiapan kerja target ketat, rotasi shift, atau ketelitian inspeksi', false),
      pickedCase,
      enrichTech(roleBank[4] || roleBank[0], 'Penerapan budaya 5S/5R, K3, pencatatan check sheet & SOP', true),
      enrichTech(roleBank[5] || roleBank[0], 'Kerjasama tim di line produksi dan pelaporan ke Leader', false),
      enrichTech(roleBank[6] || roleBank[0], 'Respon terhadap teguran Supervisor & perbaikan kualitas kerja', true)
    ]);
    agenda = [
      enrichTech(roleBank[0], 'Perkenalan singkat dan pemahaman teknis dasar sesuai posisi yang dilamar', true),
      ...middleTech,
      enrichTech(roleBank[roleBank.length - 2] || roleBank[7], 'Komitmen mutu dan target belajar teknis', false),
      enrichTech(roleBank[roleBank.length - 1] || hrdTopicPools.qa_closing[0], 'Kesempatan kandidat bertanya teknis kepada User', false)
    ];
  } else {
    // 'full': Panel HRD + User Teknis (10 topik alur nyata dengan skenario & urutan tengah bervariasi)
    const techSkillItem = enrichTech(
      roleBank[1] || roleBank[0],
      'Penguasaan teknis alat kerja, mesin, atau instrumen ukur sesuai jurusan & PKL',
      true
    );
    const safety5sItem = enrichTech(
      roleBank[4] || roleBank[2],
      'Penerapan budaya kerja 5S/5R, prosedur K3, dan standar kerapian kerja',
      false
    );

    const middlePool = shuffleArray([
      techSkillItem,
      pickHrd('weakness'),
      pickHrd('star_conflict'),
      safety5sItem,
      pickHrd('physical_mcu'),
      pickedCase,
      pickHrd('contract_shift')
    ]);

    agenda = [
      pickHrd('intro'),       // 1. Selalu pembuka perkenalan & PKL
      ...middlePool,          // 2-8. Variasi teracak tema teknis, HRD, MCU, studi kasus, kontrak
      pickHrd('motivation'),  // 9. Pengetahuan perusahaan & nilai tambah
      pickHrd('qa_closing')   // 10. Tanya balik kandidat
    ];
  }

  try {
    const selectedIds = agenda.map(item => item.id).slice(0, 20);
    localStorage.setItem('siapkerja_recent_iv_variants', JSON.stringify(selectedIds));
  } catch (_) {}

  return agenda;
}

export function evaluateUserInterviewResponse(
  userText: string,
  questionItem: InterviewQuestionItem
): InterviewRubric {
  const lower = userText.toLowerCase().trim();
  const wordCount = lower.split(/\s+/).filter(Boolean).length;

  if (wordCount < 5) {
    return {
      relevanceScore: 25,
      articulationScore: 30,
      etiquetteScore: 50,
      jobFitScore: 25,
      totalAcceptanceProbability: 32,
      strengths: ['Sudah bersedia mencoba menjawab.'],
      weaknesses: ['Jawaban terlalu singkat dan belum memuat detail pengalaman atau alasan konkret.'],
      actionableFeedback: 'Kembangkan jawaban Anda menjadi minimal 3-4 kalimat terstruktur menggunakan metode STAR (Situation, Task, Action, Result).',
      idealAnswer: questionItem.idealAnswer
    };
  }

  // Count keyword hits
  const matchedKeywords = questionItem.expectedKeywords.filter(kw => lower.includes(kw));
  const keywordRatio = matchedKeywords.length / Math.max(1, questionItem.expectedKeywords.length);

  // 1. Relevance Score (35%)
  let relevanceScore = Math.min(100, Math.round(50 + keywordRatio * 50));
  if (wordCount > 30) relevanceScore = Math.min(100, relevanceScore + 10);

  // 2. Articulation Score (25%)
  const fillerCount = (lower.match(/\b(e+|anu|apa ya|gitu lah|kayak|ee+)\b/g) || []).length;
  let articulationScore = Math.min(100, Math.round(70 + (wordCount >= 25 ? 20 : 5) - fillerCount * 8));
  articulationScore = Math.max(40, articulationScore);

  // 3. Etiquette Score (20%)
  const politeWords = ['selamat', 'pagi', 'siang', 'bapak', 'ibu', 'terima kasih', 'saya', 'siap', 'izin', 'mohon'];
  const matchedPolite = politeWords.filter(w => lower.includes(w)).length;
  let etiquetteScore = Math.min(100, Math.round(60 + matchedPolite * 10));

  // 4. Job Fit Score (20%)
  let jobFitScore = Math.min(100, Math.round(55 + keywordRatio * 45));

  // Calculate Weighted Total Probability
  const totalAcceptanceProbability = Math.round(
    relevanceScore * 0.35 +
    articulationScore * 0.25 +
    etiquetteScore * 0.20 +
    jobFitScore * 0.20
  );

  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (matchedKeywords.length >= 3) {
    strengths.push(`Menyebutkan istilah teknis yang relevan (${matchedKeywords.slice(0, 3).join(', ')}).`);
  }
  if (wordCount >= 30) {
    strengths.push('Penjelasan runtut dan memberikan gambaran pengalaman yang cukup komprehensif.');
  }
  if (matchedPolite >= 2) {
    strengths.push('Bahasa dan etika penyampaian sopan dan santun.');
  }
  if (strengths.length === 0) {
    strengths.push('Berani menyampaikan poin inti dengan jelas.');
  }

  if (keywordRatio < 0.4) {
    weaknesses.push('Belum banyak mengaitkan jawaban dengan SOP industri, standar K3, atau komitmen kerja nyata.');
  }
  if (fillerCount > 1) {
    weaknesses.push(`Terdeteksi beberapa filler words (${fillerCount}x), usahakan jeda hening sejenak daripada mengucapkan "eee".`);
  }
  if (wordCount < 20) {
    weaknesses.push('Jawaban agak singkat, tambahkan contoh nyata saat PKL atau kegiatan di sekolah.');
  }

  let actionableFeedback = '';
  if (totalAcceptanceProbability >= 85) {
    actionableFeedback = 'Performa interview luar biasa! Pertahankan tempo bicara yang tenang dan artikulasi tegas ini saat sesi tatap muka langsung.';
  } else if (totalAcceptanceProbability >= 70) {
    actionableFeedback = 'Jawaban sudah baik dan berpotensi besar lolos. Untuk meningkatkan peluang ke atas 90%, gunakan struktur jawaban: Contoh Masalah -> Tindakan Anda -> Hasil Positifnya.';
  } else {
    actionableFeedback = 'Tingkatkan penguasaan istilah industri (SOP, K3, Zero Defect) dan latih kembali intonasi bicara agar terdengar lebih mantap dan percaya diri.';
  }

  return {
    relevanceScore,
    articulationScore,
    etiquetteScore,
    jobFitScore,
    totalAcceptanceProbability,
    strengths,
    weaknesses,
    actionableFeedback,
    idealAnswer: questionItem.idealAnswer
  };
}

/**
 * Dynamic Contextual Conversation Engine
 * Analyzes candidate's previous response, extracts topical cues, and synthesizes a natural contextual transition + adaptive question
 */
export async function generateAdaptiveFollowUp(
  userPreviousAnswer: string,
  role: TargetRole,
  nextQuestionIndex: number,
  baseQuestionItem: InterviewQuestionItem,
  conversationHistory: { role: 'user' | 'assistant'; content: string }[] = [],
  candidateProfile?: CandidateInterviewProfile,
  maxTurns: number = 10,
  options?: {
    interviewMode?: InterviewMode;
    interviewerStyle?: InterviewerStyle;
    topicIndex?: number;
    totalTopics?: number;
    probingCountOnTopic?: number;
    isIceBreakingTurn?: boolean;
    topicTheme?: string;
    encourageFollowUp?: boolean;
  }
): Promise<{
  acknowledgement: string;
  adaptiveQuestionText: string;
  fullSpokenDialogue: string;
  isAiLiveGenerated?: boolean;
  isProbing?: boolean;
  shouldWrapUp?: boolean;
  provider?: string;
  model?: string;
}> {
  const interviewMode = options?.interviewMode || 'full';
  const interviewerStyle = options?.interviewerStyle || 'professional';
  const topicIndex = options?.topicIndex ?? nextQuestionIndex;
  const totalTopics = options?.totalTopics ?? maxTurns;
  const probingCountOnTopic = options?.probingCountOnTopic ?? 0;
  const isIceBreakingTurn = Boolean(options?.isIceBreakingTurn);
  const topicTheme = options?.topicTheme || baseQuestionItem.themeGoal || '';
  const encourageFollowUp = options?.encourageFollowUp ?? Boolean(baseQuestionItem.encourageFollowUp);

  // 1. Try Live Backend LLM / Gemini Generation if server is online
  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/generate-followup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetRole: role,
        interviewerPersona: baseQuestionItem.interviewerPersona,
        userAnswer: userPreviousAnswer,
        questionIndex: nextQuestionIndex,
        baseQuestionText: baseQuestionItem.question,
        conversationHistory,
        candidateProfile,
        maxTurns,
        interviewMode,
        interviewerStyle,
        topicIndex,
        totalTopics,
        probingCountOnTopic,
        isIceBreakingTurn,
        topicTheme,
        encourageFollowUp
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.isAiGenerated && data.fullSpoken) {
        return {
          acknowledgement: data.acknowledgement || 'Baik, terima kasih atas penjelasannya.',
          adaptiveQuestionText: data.nextQuestion || baseQuestionItem.question,
          fullSpokenDialogue: data.fullSpoken,
          isAiLiveGenerated: true,
          isProbing: Boolean(data.isProbing),
          shouldWrapUp: Boolean(data.shouldWrapUp),
          provider: data.provider || 'live-ai',
          model: data.model
        };
      }
    }
  } catch (e) {
    // offline or backend not available, proceed to dynamic heuristic engine
  }

  // 2. Intelligent High-Grade Heuristic Engine Fallback (Zero Latency)
  const text = (userPreviousAnswer || '').toLowerCase().trim();
  const wordCount = text.split(/\s+/).filter(Boolean).length;

  // Ice-breaking turn: candidate answered greeting/audio check -> move straight to topic 1
  if (isIceBreakingTurn) {
    const ack = interviewerStyle === 'strict' ? 'Baik, suara Anda jelas. Kita langsung mulai.' : 'Alhamdulillah, suara Anda terdengar jelas di sini.';
    const firstTopicQ = baseQuestionItem.question;
    return {
      acknowledgement: ack,
      adaptiveQuestionText: firstTopicQ,
      fullSpokenDialogue: `${ack} ${firstTopicQ}`,
      isAiLiveGenerated: false,
      isProbing: false,
      shouldWrapUp: false
    };
  }

  // Probing guard if answer is very short and probing limit not reached
  if (wordCount > 0 && wordCount < 10 && probingCountOnTopic < 1 && topicIndex < totalTopics - 1) {
    const ack = interviewerStyle === 'strict'
      ? 'Jawaban Anda masih terlalu singkat.'
      : 'Baik, saya tangkap poin awalnya.';
    const q = baseQuestionItem.followUpPrompt || 'Boleh ceritakan contoh konkret saat PKL atau praktik sekolah agar saya dapat gambaran nyatanya?';
    return {
      acknowledgement: ack,
      adaptiveQuestionText: q,
      fullSpokenDialogue: `${ack} ${q}`,
      isAiLiveGenerated: false,
      isProbing: true,
      shouldWrapUp: false
    };
  }

  // Topical extraction
  const hasPkl = text.includes('pkl') || text.includes('magang') || text.includes('prakerin') || text.includes('bengkel') || text.includes('sekolah');
  const hasTech = text.includes('mesin') || text.includes('rakit') || text.includes('perakitan') || text.includes('ukur') || text.includes('listrik') || text.includes('wiring') || text.includes('alat');
  const hasDiscipline = text.includes('disiplin') || text.includes('sop') || text.includes('k3') || text.includes('tanggung jawab') || text.includes('aturan');
  const hasStamina = text.includes('fisik') || text.includes('shift') || text.includes('malam') || text.includes('olahraga') || text.includes('sehat') || text.includes('stamina');
  const hasQuality = text.includes('kualitas') || text.includes('reject') || text.includes('cacat') || text.includes('zero defect') || text.includes('presisi') || text.includes('inspeksi');
  const hasTeam = text.includes('tim') || text.includes('leader') || text.includes('atasan') || text.includes('lapor') || text.includes('komunikasi') || text.includes('teman');

  // Dynamic Acknowledgement Generation
  let acknowledgement = 'Baik, saya catat jawaban Anda.';
  if (hasPkl && hasTech) {
    acknowledgement = 'Baik, bekal praktik dan pemahaman teknis dasar Anda cukup nyambung dengan kebutuhan kami.';
  } else if (hasQuality) {
    acknowledgement = 'Oke, kesadaran soal standar mutu dan ketelitian itu penting di lini produksi.';
  } else if (hasStamina || hasDiscipline) {
    acknowledgement = 'Baik, saya catat komitmen disiplin dan kesiapan kerja yang Anda sampaikan.';
  } else if (hasTeam) {
    acknowledgement = 'Paham, koordinasi dengan leader dan rekan satu tim memang krusial di pabrik.';
  } else if (wordCount >= 25) {
    acknowledgement = 'Penjelasan Anda cukup jelas dan runtut.';
  }

  const adaptiveQuestion = baseQuestionItem.question;
  const fullSpokenDialogue = `${acknowledgement} ${adaptiveQuestion}`;

  return {
    acknowledgement,
    adaptiveQuestionText: adaptiveQuestion,
    fullSpokenDialogue,
    isAiLiveGenerated: false,
    isProbing: false,
    shouldWrapUp: topicIndex >= totalTopics
  };
}

/**
 * Post-Call Comprehensive Session Evaluator
 * Calls /api/interview/evaluate-session to analyze entire transcript
 */
export async function evaluateInterviewSessionWithAi(
  candidateName: string,
  targetRole: TargetRole,
  interviewerPersona: string,
  transcript: Array<{ speaker: string; text: string; role?: string }>,
  options?: {
    interviewMode?: InterviewMode;
    interviewerStyle?: InterviewerStyle;
  }
): Promise<{
  totalAcceptanceProbability: number;
  relevanceScore: number;
  articulationScore: number;
  etiquetteScore: number;
  jobFitScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  actionableFeedback: string;
  recommendationStatus: HrdRecommendationStatus;
  fillerWordsCount: number;
  fillerWordsDetected: string[];
  answerHighlights: AnswerHighlight[];
  isAiEvaluated: boolean;
}> {
  // 1. Strict Candidate Response Verification
  const candidateTurns = transcript.filter(t => 
    t.role === 'user' ||
    t.speaker === candidateName || 
    t.speaker.toLowerCase().includes('anda') || 
    t.speaker.toLowerCase().includes('kandidat')
  );
  const combinedText = candidateTurns.map(t => t.text || '').join(' ').trim();
  const totalWords = combinedText.split(/\s+/).filter(Boolean).length;

  const fillerMatches = combinedText.toLowerCase().match(/\b(ee+|eh+|em+|hmm+|anu|apa ya|gitu lah|gitu sih|kayak|kayaknya)\b/g) || [];
  const fillerWordsCount = fillerMatches.length;
  const fillerWordsDetected = Array.from(new Set(fillerMatches)).slice(0, 6);

  // Zero responses guard: Candidate didn't answer or hung up immediately
  if (candidateTurns.length === 0 || totalWords < 4) {
    return {
      totalAcceptanceProbability: 0,
      relevanceScore: 0,
      articulationScore: 0,
      etiquetteScore: 10,
      jobFitScore: 0,
      summary: 'Sesi wawancara diakhiri tanpa adanya jawaban atau respons suara dari kandidat. HRD belum dapat memberikan nilai kelulusan karena Anda belum menjawab pertanyaan yang diajukan.',
      strengths: ['Panggilan telepon berhasil tersambung ke sistem'],
      weaknesses: [
        'Kandidat tidak memberikan jawaban atas pertanyaan yang diajukan oleh HRD',
        'Panggilan telepon diakhiri sebelum proses wawancara berlangsung'
      ],
      actionableFeedback: 'Nyalakan mikrofon Anda dan berbicaralah saat HRD selesai memberikan pertanyaan. Jangan menutup panggilan sebelum Anda menjawab agar kemampuan Anda dapat dinilai secara objektif.',
      recommendationStatus: 'Belum Memenuhi Kualifikasi',
      fillerWordsCount: 0,
      fillerWordsDetected: [],
      answerHighlights: [],
      isAiEvaluated: true
    };
  }

  // Very minimal response: 1 short turn (< 15 words)
  if (candidateTurns.length === 1 && totalWords < 15) {
    return {
      totalAcceptanceProbability: 15,
      relevanceScore: 15,
      articulationScore: 20,
      etiquetteScore: 35,
      jobFitScore: 10,
      summary: 'Sesi wawancara diakhiri terlalu cepat. Anda hanya memberikan 1 jawaban yang sangat singkat lalu mengakhiri panggilan, sehingga belum memenuhi standar minimum asesmen HRD.',
      strengths: ['Merespons pembuka di awal sesi wawancara'],
      weaknesses: [
        'Jawaban terputus dan belum memuat informasi kompetensi teknis',
        'Sesi dihentikan sebelum aspek kesiapan kerja & shift pabrik dapat digali'
      ],
      actionableFeedback: 'Ikuti sesi wawancara hingga selesai (minimal 6-10 pertanyaan). Uraikan pengalaman PKL, keterampilan teknis, dan kesiapan shift kerja Anda secara mendalam menggunakan metode STAR.',
      recommendationStatus: 'Belum Memenuhi Kualifikasi',
      fillerWordsCount,
      fillerWordsDetected,
      answerHighlights: [
        {
          topic: 'Pembukaan / Perkenalan Diri',
          candidateQuote: candidateTurns[0]?.text || '',
          critique: 'Jawaban terlalu singkat sehingga HRD belum dapat menilai latar belakang, PKL, maupun kesiapan kerja Anda.',
          betterAnswer: 'Selamat pagi Pak, saya lulusan SMK Teknik Mesin. Selama PKL 6 bulan di bagian perakitan, saya terbiasa mengikuti target harian dan aturan K3.',
          rating: 'needs_improvement'
        }
      ],
      isAiEvaluated: true
    };
  }

  try {
    const res = await universalFetch(`${API_BASE_URL}/interview/evaluate-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        candidateName,
        targetRole,
        interviewerPersona,
        transcript,
        interviewMode: options?.interviewMode || 'full',
        interviewerStyle: options?.interviewerStyle || 'professional'
      })
    });

    if (res.ok) {
      const data = await res.json();
      if (data.isAiEvaluated && data.evaluation) {
        const evalObj = data.evaluation;
        const prob = typeof evalObj.totalAcceptanceProbability === 'number' ? evalObj.totalAcceptanceProbability : 0;
        const defaultStatus: HrdRecommendationStatus =
          prob >= 75
            ? 'Direkomendasikan ke Tahap MCU / User'
            : prob >= 55
              ? 'Dipertimbangkan (Cadangan)'
              : 'Belum Memenuhi Kualifikasi';

        return {
          totalAcceptanceProbability: prob,
          relevanceScore: typeof evalObj.relevanceScore === 'number' ? evalObj.relevanceScore : 0,
          articulationScore: typeof evalObj.articulationScore === 'number' ? evalObj.articulationScore : 0,
          etiquetteScore: typeof evalObj.etiquetteScore === 'number' ? evalObj.etiquetteScore : 0,
          jobFitScore: typeof evalObj.jobFitScore === 'number' ? evalObj.jobFitScore : 0,
          summary: evalObj.summary || 'Sesi wawancara selesai.',
          strengths: Array.isArray(evalObj.strengths) && evalObj.strengths.length > 0 ? evalObj.strengths : ['Menghadiri sesi wawancara'],
          weaknesses: Array.isArray(evalObj.weaknesses) && evalObj.weaknesses.length > 0 ? evalObj.weaknesses : ['Tingkatkan penguasaan metode STAR'],
          actionableFeedback: evalObj.actionableFeedback || 'Latihlah artikulasi dan sampaikan bukti konkret saat menjawab pertanyaan.',
          recommendationStatus: evalObj.recommendationStatus || defaultStatus,
          fillerWordsCount: typeof evalObj.fillerWordsCount === 'number' ? evalObj.fillerWordsCount : fillerWordsCount,
          fillerWordsDetected: Array.isArray(evalObj.fillerWordsDetected) ? evalObj.fillerWordsDetected : fillerWordsDetected,
          answerHighlights: Array.isArray(evalObj.answerHighlights) ? evalObj.answerHighlights : [],
          isAiEvaluated: true
        };
      }
    }
  } catch (err) {
    console.warn('[Evaluate Session API Error]', err);
  }

  // Fallback Heuristic evaluation based on actual candidate turns
  const baseScore = Math.min(92, Math.max(15, Math.round(15 + (candidateTurns.length * 8) + (totalWords * 0.15))));
  const fallbackStatus: HrdRecommendationStatus =
    baseScore >= 75
      ? 'Direkomendasikan ke Tahap MCU / User'
      : baseScore >= 55
        ? 'Dipertimbangkan (Cadangan)'
        : 'Belum Memenuhi Kualifikasi';

  return {
    totalAcceptanceProbability: baseScore,
    relevanceScore: Math.min(95, baseScore),
    articulationScore: Math.min(95, Math.max(15, baseScore - 5)),
    etiquetteScore: Math.min(98, baseScore + 5),
    jobFitScore: Math.min(95, baseScore),
    summary: `Kandidat telah menyelesaikan wawancara dengan ${candidateTurns.length} giliran percakapan (${totalWords} kata terartikulasi).`,
    strengths: ['Aktif merespons setiap pertanyaan', 'Menunjukkan kesiapan mengikuti proses wawancara'],
    weaknesses: ['Perlu mempertajam contoh konkret pengalaman kerja dengan metode STAR'],
    actionableFeedback: 'Latihlah artikulasi secara rutin dan sampaikan contoh konkret dari pengalaman PKL Anda.',
    recommendationStatus: fallbackStatus,
    fillerWordsCount,
    fillerWordsDetected,
    answerHighlights: [],
    isAiEvaluated: false
  };
}
