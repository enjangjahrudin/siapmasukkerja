export interface TrainingLesson {
  id: string;
  title: string;
  duration: string;
  isPreview?: boolean;
  paragraphs: string[];
}

export interface TrainingModule {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  unitLabel: string;
  badge?: string;
  iconKey: 'prep' | 'hr' | 'behavioral' | 'technical' | 'english' | 'simulation';
  lessons: TrainingLesson[];
}

export const INTERVIEW_TRAINING_MODULES: TrainingModule[] = [
  {
    id: 'mod-1-prep',
    order: 1,
    title: 'Persiapan Interview',
    subtitle: 'Persiapan mindset, riset perusahaan, dan tips sukses interview.',
    unitLabel: '5 Materi',
    iconKey: 'prep',
    lessons: [
      {
        id: 'm1-l1',
        title: 'Riset perusahaan & posisi yang dilamar',
        duration: '12 menit',
        isPreview: true,
        paragraphs: [
          'Sebelum interview, pelajari profil perusahaan: produk/jasanya, skala bisnis, budaya kerja, dan berita terbarunya. Baca ulang iklan lowongan lalu catat 3–5 kualifikasi utama yang diminta.',
          'Siapkan jawaban yang menghubungkan pengalamanmu dengan kualifikasi itu. Pewawancara langsung bisa membedakan kandidat yang melakukan riset dengan yang datang kosong.',
          'Latihan: tulis satu paragraf "mengapa saya cocok untuk posisi ini di perusahaan ini" memakai hasil risetmu.',
        ],
      },
      {
        id: 'm1-l2',
        title: 'Menyiapkan dokumen & portofolio',
        duration: '10 menit',
        paragraphs: [
          'Bawa CV terbaru (cetak & digital), ijazah/transkrip, sertifikat pendukung, dan portofolio bila relevan. Susun rapi dalam satu map — kesan pertama dibangun dari hal kecil.',
          'Pastikan isi CV konsisten dengan yang akan kamu ceritakan. Pewawancara sering menggali langsung dari CV; jangan sampai jawabanmu bertentangan dengan tulisanmu sendiri.',
          'Untuk interview online, siapkan berkas dalam satu folder yang mudah dibagikan lewat layar.',
        ],
      },
      {
        id: 'm1-l3',
        title: 'Mengelola rasa gugup dan first impression',
        duration: '12 menit',
        paragraphs: [
          'Gugup itu normal — kelola, jangan lawan. Teknik napas 4–4–4 (tarik 4 detik, tahan 4 detik, hembus 4 detik) sebelum masuk ruangan terbukti menurunkan detak jantung.',
          'First impression terbentuk dalam hitungan detik: senyum, kontak mata, jabat tangan mantap, dan sapaan jelas. Duduk setelah dipersilakan, punggung tegak, dan letakkan tangan di atas meja.',
          'Latihan di depan cermin atau rekam dirimu menjawab pertanyaan pembuka — evaluasi ekspresi dan posturmu.',
        ],
      },
      {
        id: 'm1-l4',
        title: 'Etika, penampilan, dan datang tepat waktu',
        duration: '10 menit',
        paragraphs: [
          'Datang 15–30 menit lebih awal. Keterlambatan hampir selalu menggugurkan kesan baik — bila terpaksa terlambat, kabari kontak HRD secepatnya.',
          'Pakaian menyesuaikan budaya perusahaan: formal untuk korporasi/bank/pabrik otomotif, rapi-kasual untuk startup. Lebih baik sedikit terlalu rapi daripada terlalu santai.',
          'Matikan/heningkan ponsel, sapa resepsionis dengan sopan (kesan Anda dinilai sejak pintu masuk), dan ucapkan terima kasih di akhir sesi.',
        ],
      },
      {
        id: 'm1-l5',
        title: 'Checklist H-1 sebelum interview',
        duration: '11 menit',
        paragraphs: [
          'H-1: konfirmasi jadwal & lokasi (atau tautan meeting), siapkan pakaian, cetak dokumen, dan rencanakan rute perjalanan plus cadangan.',
          'Untuk interview online: uji kamera, mikrofon, koneksi, dan pencahayaan; pasang latar belakang netral; tutup aplikasi yang bisa memunculkan notifikasi.',
          'Tidur cukup dan siapkan pertanyaan balik untuk pewawancara. Masuk ke sesi dengan kepala jernih jauh lebih berharga daripada begadang menghafal jawaban.',
        ],
      },
    ],
  },
  {
    id: 'mod-2-hr',
    order: 2,
    title: 'HR Interview',
    subtitle: 'Pertanyaan umum HR dan cara menjawab dengan efektif.',
    unitLabel: '6 Materi',
    iconKey: 'hr',
    lessons: [
      {
        id: 'm2-l1',
        title: '"Ceritakan tentang diri Anda"',
        duration: '12 menit',
        isPreview: true,
        paragraphs: [
          'Ini pertanyaan pembuka hampir di semua interview — dan kesempatan emasmu mengarahkan percakapan. Pakai formula Present-Past-Future: kondisi sekarang, pengalaman relevan, dan tujuan yang cocok dengan posisi.',
          'Durasi ideal 60–90 detik. Hindari membacakan ulang CV atau bercerita terlalu pribadi (hobi, keluarga) kecuali relevan.',
          'Contoh kerangka: "Saya lulusan ... dengan pengalaman .... Di pengalaman terakhir saya ... (pencapaian). Saat ini saya mencari ... yang membuat saya melamar posisi ini."',
        ],
      },
      {
        id: 'm2-l2',
        title: 'Kelebihan & kekurangan diri',
        duration: '12 menit',
        paragraphs: [
          'Kelebihan: pilih 2–3 yang relevan dengan posisi dan buktikan dengan contoh nyata, bukan klaim kosong. "Saya teliti — saat PKL sebelumnya saya rutin mengecek selisih stok dan ketelitian hasil agar bebas reject."',
          'Kekurangan: pilih yang jujur namun tidak fatal untuk posisi itu, lalu tunjukkan upaya perbaikannya. Hindari jawaban klise "terlalu perfeksionis" tanpa cerita.',
          'Jangan pernah menjawab "tidak punya kekurangan" — itu dibaca sebagai kurang mengenal diri.',
        ],
      },
      {
        id: 'm2-l3',
        title: 'Alasan melamar & motivasi kerja',
        duration: '11 menit',
        paragraphs: [
          'Pewawancara ingin tahu: kamu melamar karena tertarik, atau sekadar butuh pekerjaan? Jawaban yang baik menghubungkan tiga hal: kekuatanmu, kebutuhan posisi, dan hal spesifik tentang perusahaan.',
          'Hindari alasan yang berpusat pada dirimu saja ("dekat rumah", "gajinya besar"). Ubah sudut pandang ke kontribusi: apa yang bisa kamu berikan.',
          'Bila pindah kerja, jangan menjelekkan tempat lama — fokus pada apa yang kamu tuju, bukan yang kamu tinggalkan.',
        ],
      },
      {
        id: 'm2-l4',
        title: 'Ekspektasi gaji yang wajar',
        duration: '12 menit',
        paragraphs: [
          'Riset dulu rentang gaji/UMK posisi serupa di daerahmu (situs lowongan, komunitas alumni BKK). Sebutkan RENTANG, bukan angka mati, dan sampaikan fleksibilitas: "Ekspektasi saya di kisaran X–Y, menyesuaikan tanggung jawab dan benefit keseluruhan."',
          'Untuk fresh graduate SMK/SMA, wajar mengikuti standar perusahaan — tapi tetap siapkan rentang angka agar tidak terlihat ragu.',
          'Jangan membuka negosiasi gaji lebih dulu; tunggu ditanya. Dan jangan berbohong tentang gaji sebelumnya.',
        ],
      },
      {
        id: 'm2-l5',
        title: 'Rencana karier jangka panjang',
        duration: '11 menit',
        paragraphs: [
          'Pertanyaan "di mana kamu 5 tahun lagi" menguji arah dan komitmen. Jawaban ideal menunjukkan kamu ingin BERTUMBUH di bidang yang dilamar — bukan segera lompat ke tempat lain.',
          'Kerangka aman: kuasai peran ini dulu, ambil tanggung jawab lebih besar (misalnya leader line/supervisor), lalu berkembang ke arah yang masih sejalan dengan perusahaan.',
          'Hindari jawaban yang menandakan posisi ini cuma batu loncatan singkat, atau sebaliknya terlalu pasrah ("mengikuti saja").',
        ],
      },
      {
        id: 'm2-l6',
        title: 'Pertanyaan balik untuk pewawancara',
        duration: '12 menit',
        paragraphs: [
          '"Ada pertanyaan?" bukan basa-basi — kandidat tanpa pertanyaan terkesan tidak antusias. Siapkan 2–3 pertanyaan berkualitas.',
          'Contoh yang bagus: "Seperti apa ukuran sukses 3 bulan pertama di posisi ini?", "Bagaimana budaya kerja tim sehari-hari?", "Tantangan terbesar tim produksi/operasional saat ini apa?"',
          'Hindari bertanya hal yang sudah jelas di iklan lowongan, atau membuka soal gaji/cuti di pertanyaan pertama.',
        ],
      },
    ],
  },
  {
    id: 'mod-3-behavioral',
    order: 3,
    title: 'Behavioral Interview',
    subtitle: 'Teknik menjawab pertanyaan behavioral (STAR Method).',
    unitLabel: '5 Materi',
    iconKey: 'behavioral',
    lessons: [
      {
        id: 'm3-l1',
        title: 'Mengenal metode STAR',
        duration: '12 menit',
        isPreview: true,
        paragraphs: [
          'Pertanyaan behavioral ("ceritakan saat kamu ...") dijawab paling efektif dengan STAR: Situation (konteks), Task (tugas/tanggung jawabmu), Action (langkah yang KAMU ambil), Result (hasil terukur).',
          'Porsi ideal: S+T sekitar 30%, A sekitar 50%, R sekitar 20%. Kesalahan umum: terlalu lama di latar belakang dan lupa menyebut hasil.',
          'Latihan: pilih satu pengalaman PKL/sekolah dan tulis ulang memakai empat bagian STAR — maksimal 5 kalimat.',
        ],
      },
      {
        id: 'm3-l2',
        title: 'Menyusun cerita pencapaian nyata',
        duration: '12 menit',
        paragraphs: [
          'Siapkan 3–5 "cerita andalan" dari pengalaman kerja, PKL/magang, organisasi, atau proyek praktik bengkel/sekolah. Setiap cerita harus punya angka atau bukti: mempercepat proses 2 hari, memeriksa 50 unit/hari, mengurangi kesalahan input 30%.',
          'Satu cerita yang kuat bisa dipakai menjawab beberapa pertanyaan berbeda (kerja tim, inisiatif, tekanan deadline) — cukup ganti penekanannya.',
          'Jangan mengarang. Pewawancara berpengalaman menggali detail; cerita palsu runtuh di pertanyaan kedua.',
        ],
      },
      {
        id: 'm3-l3',
        title: 'Menghadapi pertanyaan konflik & kegagalan',
        duration: '12 menit',
        paragraphs: [
          '"Ceritakan konflik dengan rekan kerja" menguji kedewasaanmu, bukan mencari drama. Pilih konflik profesional (beda pendapat soal cara kerja), ceritakan bagaimana kamu berkomunikasi, dan akhiri dengan penyelesaian.',
          'Untuk kegagalan: akui dengan jujur, jelaskan pelajarannya, dan tunjukkan perubahan perilakumu setelahnya. Menyalahkan orang lain adalah jawaban terburuk.',
          'Hindari cerita konflik personal atau kegagalan yang persis menyangkut inti keselamatan/kejujuran kerja pada posisi yang dilamar.',
        ],
      },
      {
        id: 'm3-l4',
        title: 'Menunjukkan inisiatif & kerja tim',
        duration: '12 menit',
        paragraphs: [
          'Inisiatif: ceritakan momen kamu bertindak TANPA disuruh — memperbaiki kerapian 5R area kerja, mengusulkan ide, membantu di luar jobdesc. Gunakan "saya" untuk aksimu, bukan "kami" terus-menerus.',
          'Kerja tim: sebaliknya, tunjukkan kamu bisa mendengar, berbagi peran, dan mendukung keputusan bersama. Seimbangkan keduanya sesuai arah pertanyaan.',
          'Tip: pewawancara menilai polamu, bukan satu kejadian. Konsistenkan ceritamu dengan sikapmu selama interview.',
        ],
      },
      {
        id: 'm3-l5',
        title: 'Menutup jawaban dengan hasil terukur',
        duration: '12 menit',
        paragraphs: [
          'Result adalah bagian yang paling sering dilupakan — padahal paling diingat pewawancara. Selalu tutup cerita dengan dampak: angka, waktu, target produksi, kepuasan pelanggan, atau pengakuan atasan.',
          'Bila hasil sulit diangkakan, pakai perbandingan sebelum–sesudah: "yang tadinya proses pengecekan makan waktu lama dan sering meleset, setelah itu selalu selesai tepat waktu."',
          'Tambahkan satu kalimat refleksi ("dari situ saya belajar ...") untuk menunjukkan kamu bertumbuh dari pengalaman.',
        ],
      },
    ],
  },
  {
    id: 'mod-4-technical',
    order: 4,
    title: 'Technical Interview',
    subtitle: 'Latihan soal dan tips menghadapi interview teknis.',
    unitLabel: '6 Materi',
    iconKey: 'technical',
    lessons: [
      {
        id: 'm4-l1',
        title: 'Memetakan skill sesuai lowongan',
        duration: '12 menit',
        isPreview: true,
        paragraphs: [
          'Bedah kualifikasi teknis di iklan lowongan lalu petakan: mana yang kamu kuasai penuh, setengah, dan belum. Fokuskan persiapan pada kualifikasi utama yang paling sering dipraktikkan di posisi itu.',
          'Siapkan bukti untuk tiap skill: proyek praktik, tugas PKL, atau sertifikat UKK. "Bisa Excel" lemah; "membuat laporan stok otomatis dengan pivot & VLOOKUP" atau "membaca jangka sorong ketelitian 0,02 mm" kuat.',
          'Jujur pada pemetaanmu — lebih baik mengakui "belum, tapi sedang belajar" daripada terjebak pertanyaan lanjutan.',
        ],
      },
      {
        id: 'm4-l2',
        title: 'Menjelaskan proyek & keputusan teknis',
        duration: '13 menit',
        paragraphs: [
          'Saat diminta menjelaskan proyek praktik/PKL, pakai alur: masalah → pilihan solusi → alasan memilih → hasil. Pewawancara teknis lebih tertarik pada ALASANMU daripada daftar alat yang dipakai.',
          'Siapkan versi 1 menit (ringkas) dan versi 5 menit (detail) untuk pengalaman terbaikmu.',
          'Bila proyek dikerjakan tim, jelaskan tegas bagian yang KAMU kerjakan. Mengklaim kerja orang lain mudah terbongkar lewat pertanyaan detail.',
        ],
      },
      {
        id: 'm4-l3',
        title: 'Menjawab studi kasus / live problem',
        duration: '13 menit',
        paragraphs: [
          'Studi kasus menilai cara berpikir, bukan cuma jawaban akhir. Ucapkan proses berpikirmu (think aloud): pahami masalah, ajukan pertanyaan klarifikasi, uraikan langkah, baru eksekusi.',
          'Bertanya itu nilai plus — menandakan kamu tidak asal terjun. "Apakah prioritasnya kecepatan siklus atau toleransi presisi?" adalah pertanyaan yang bagus.',
          'Bila buntu, sampaikan apa yang kamu tahu dan langkah pengecekan yang akan kamu coba. Diam lama adalah respons terburuk.',
        ],
      },
      {
        id: 'm4-l4',
        title: 'Jujur saat tidak tahu jawaban',
        duration: '12 menit',
        paragraphs: [
          'Mengarang jawaban teknis adalah kesalahan fatal — sekali ketahuan, seluruh jawabanmu diragukan. Formula aman: akui + tunjukkan cara mencari tahu + kaitkan dengan yang kamu kuasai.',
          'Contoh: "Saya belum pernah mengoperasikan mesin tipe itu langsung, tapi saya terbiasa dengan tipe X yang prinsip kerjanya serupa, dan saat PKL saya menguasai mesin baru dalam dua minggu."',
          'Pewawancara tahu tidak ada kandidat sempurna; yang dicari adalah kejujuran, keamanan K3, dan kemauan belajar.',
        ],
      },
      {
        id: 'm4-l5',
        title: 'Menunjukkan cara berpikir, bukan sekadar hasil',
        duration: '12 menit',
        paragraphs: [
          'Dua kandidat bisa sampai pada jawaban sama — yang diterima adalah yang proses berpikirnya rapi. Biasakan menjawab terstruktur: "Ada dua hal yang saya cek terlebih dahulu: pertama ..., kedua ..."',
          'Gunakan kertas/papan bila disediakan; sketsa alur atau pencatatan sederhana menunjukkan kamu terbiasa menata masalah sesuai SOP.',
          'Setelah menjawab, tawarkan alternatif dan batasannya ("cara lain sebenarnya bisa ..., tapi risikonya lebih lambat"). Ini membedakan pemula dari yang matang.',
        ],
      },
      {
        id: 'm4-l6',
        title: 'Tips technical test & take-home',
        duration: '13 menit',
        paragraphs: [
          'Sebelum tes praktik/tertulis: tanyakan format, durasi, dan alat yang boleh dipakai. Saat tes tertulis, kerjakan yang mudah dulu; jangan terpaku di satu soal.',
          'Untuk tugas take-home: baca instruksi dua kali, penuhi SEMUA yang diminta sebelum menambah hal ekstra, dan sertakan catatan singkat cara kerjamu. Kumpulkan sebelum tenggat — keterlambatan menghapus nilai kerapian apa pun.',
          'Siapkan diri untuk sesi review: kamu akan diminta menjelaskan alasan langkahmu, jadi jangan kumpulkan pekerjaan yang tidak kamu pahami.',
        ],
      },
    ],
  },
  {
    id: 'mod-5-english',
    order: 5,
    title: 'Bahasa Inggris Interview',
    subtitle: 'Latihan interview dalam bahasa Inggris.',
    unitLabel: '5 Materi',
    iconKey: 'english',
    lessons: [
      {
        id: 'm5-l1',
        title: 'Frasa pembuka & perkenalan diri',
        duration: '12 menit',
        isPreview: true,
        paragraphs: [
          'Hafalkan kerangka perkenalan singkat: "Good morning, thank you for having me. My name is ..., I graduated from ... majoring in ..., and I have internship experience in ..."',
          'Pelajari frasa transisi yang menyelamatkan: "That\'s a good question", "Let me think for a moment", "To put it simply, ..."',
          'Latih pengucapan nama posisi, perusahaan, dan istilah jurusanmu dalam bahasa Inggris — bagian ini pasti keluar.',
        ],
      },
      {
        id: 'm5-l2',
        title: 'Kosakata umum dunia kerja',
        duration: '12 menit',
        paragraphs: [
          'Kuasai kosakata inti: strengths/weaknesses, responsibilities, achievement, deadline, teamwork, problem-solving, internship, probation, notice period, shift work, quality control.',
          'Bedakan kata yang sering tertukar: "salary expectation" (ekspektasi gaji), "benefit" (tunjangan), "experience" tak berbentuk jamak (bukan "experiences" untuk pengalaman kerja umum).',
          'Buat daftar 20 kata paling relevan dengan bidangmu dan pakai masing-masing dalam satu kalimat latihan.',
        ],
      },
      {
        id: 'm5-l3',
        title: '"Tell me about yourself" in English',
        duration: '12 menit',
        paragraphs: [
          'Struktur sama dengan versi Indonesia (Present-Past-Future), tapi latih sampai lancar TANPA menghafal kaku — hafalan kaku langsung terdengar saat ditanya lanjutan.',
          'Contoh: "I\'m a recent vocational high school graduate of ... with hands-on experience in ... During my internship at ..., I ... Now I\'m looking for a role where I can ..."',
          'Rekam dirimu, dengarkan, dan perbaiki bagian yang tersendat. Target: 60–90 detik, tempo santai dan jelas.',
        ],
      },
      {
        id: 'm5-l4',
        title: 'Menjaga kalimat singkat & percaya diri',
        duration: '12 menit',
        paragraphs: [
          'Kalimat pendek yang benar jauh lebih baik daripada kalimat panjang yang berantakan. Pola aman: Subject + Verb + Object. "I operated inspection tools. Defect rate dropped 20% in three months."',
          'Jangan minta maaf berlebihan soal bahasa Inggrismu ("sorry my English is bad") — itu menurunkan kesan sebelum kamu dinilai. Bila perlu, cukup: "Could you repeat the question, please?"',
          'Kecepatan bicara pelan itu wajar dan justru terdengar tenang. Fokus pada kejelasan, bukan aksen.',
        ],
      },
      {
        id: 'm5-l5',
        title: 'Latihan pengucapan & kelancaran',
        duration: '12 menit',
        paragraphs: [
          'Kelancaran datang dari kebiasaan mulut, bukan teori. Latihan shadowing: putar video interview berbahasa Inggris, tirukan kalimatnya dengan intonasi yang sama.',
          'Latih 10 pertanyaan interview paling umum sampai kamu bisa menjawab spontan versi singkatnya.',
          'Manfaatkan Simulasi AI Real-time di modul terakhir — berlatihlah menjawab dengan suara tegas dan runtut di suasana mendekati nyata.',
        ],
      },
    ],
  },
  {
    id: 'mod-6-sim',
    order: 6,
    title: 'Simulasi AI Real-time',
    subtitle: 'Simulasi interview dengan AI dan dapatkan feedback instan.',
    unitLabel: 'Simulasi',
    badge: 'BARU',
    iconKey: 'simulation',
    lessons: [
      {
        id: 'm6-l1',
        title: 'Cara kerja Simulasi AI Interview',
        duration: '5 menit',
        isPreview: true,
        paragraphs: [
          'AI HRD akan mewawancaraimu secara real-time: pertanyaan berikutnya SELALU menyambung dari jawabanmu — persis pewawancara sungguhan yang menggali lebih dalam.',
          'Satu sesi terdiri dari pertanyaan terstruktur (perkenalan, pengalaman PKL/kerja, situasional/STAR, teknis posisi, hingga penutup). Jawab dengan langsung berbicara lewat mikrofon (suara-ke-teks) atau mengetik.',
          'Di akhir sesi kamu menerima laporan evaluasi: skor keseluruhan, skor tiap aspek penilaian HRD, analisis kekuatan & perbaikan, dan transkrip percakapan lengkap.',
        ],
      },
      {
        id: 'm6-l2',
        title: 'Tips mendapat skor maksimal',
        duration: '5 menit',
        paragraphs: [
          'Perlakukan simulasi seperti interview nyata: cari tempat tenang, jawab lengkap (bukan satu kalimat pendek), dan pakai pola STAR untuk pertanyaan pengalaman.',
          'Skor dinilai dari isi jawabanmu: struktur, relevansi posisi, kejelasan artikulasi, etika, dan kesiapan kerja industri.',
          'Ulangi simulasi untuk memantau kenaikan skormu di Riwayat — Sertifikat Kelulusan AI Interview otomatis terbuka saat skor terbaikmu mencapai minimal 75.',
        ],
      },
      {
        id: 'm6-l3',
        title: 'Membaca laporan hasil & rencana latihan',
        duration: '5 menit',
        paragraphs: [
          'Laporan hasil memuat skor tiap aspek (Relevansi, Artikulasi, Etika & Sikap, Kesiapan Posisi) serta ringkasan evaluasi dari AI HRD.',
          'Baca bagian "Sorotan Jawaban & Kalimat Lebih Baik" — di sana AI menunjukkan jawabanmu yang sudah kuat dan contoh kalimat perbaikan yang siap dipakai di wawancara asli.',
          'Setelah skor mencapai ≥ 75, kamu dapat langsung melihat pratinjau Sertifikat AI Interview dan mengunduh versi PDF resminya.',
        ],
      },
    ],
  },
];

export const TOTAL_TRAINING_LESSONS = INTERVIEW_TRAINING_MODULES.reduce(
  (sum, mod) => sum + mod.lessons.length,
  0
);

export const INTERVIEW_TRAINING_BENEFITS = [
  {
    id: 'realtime',
    title: 'AI Real-time',
    desc: 'Interview dengan AI HRD seperti panggilan wawancara nyata.',
    color: 'sky',
  },
  {
    id: 'feedback',
    title: 'Feedback Instan',
    desc: 'Dapatkan penilaian dan saran langsung setelah simulasi.',
    color: 'amber',
  },
  {
    id: 'analysis',
    title: 'Analisis Mendalam',
    desc: 'Analisis jawaban, struktur STAR, dan relevansi pengalaman.',
    color: 'emerald',
  },
  {
    id: 'confidence',
    title: 'Tingkatkan Percaya Diri',
    desc: 'Latihan rutin untuk hasil interview yang maksimal.',
    color: 'purple',
  },
] as const;

export const INTERVIEW_TRAINING_STEPS = [
  {
    num: 1,
    title: 'Pilih posisi & gaya HRD',
    desc: 'Tentukan target jabatan pabrik/industri dan karakter pewawancara agar pertanyaan AI relevan denganmu.',
  },
  {
    num: 2,
    title: 'Cek mikrofon & mulai panggilan',
    desc: 'Uji suara dan mikrofon perangkatmu, lalu masuk ruang panggilan wawancara suara bersama AI HRD.',
  },
  {
    num: 3,
    title: 'Jawab pertanyaan secara alami',
    desc: 'Jawab pertanyaan pembuka hingga studi kasus lewat suara atau ketik; AI menggali jawabanmu secara dinamis.',
  },
  {
    num: 4,
    title: 'Terima laporan lengkap & sertifikat',
    desc: 'Lihat skor aspek, highlight perbaikan jawaban, hingga buka Sertifikat Kelulusan jika skor minimal 75.',
  },
] as const;

export const INTERVIEW_TRAINING_TIPS = [
  {
    id: 'star',
    title: 'Gunakan Metode STAR',
    desc: 'Susun jawaban dengan Situation, Task, Action, Result agar runtut dan meyakinkan.',
  },
  {
    id: 'quiet',
    title: 'Siapkan Tempat Tenang',
    desc: 'Pastikan mikrofon jelas dan lingkungan bebas gangguan sebelum memulai sesi.',
  },
  {
    id: 'metrics',
    title: 'Sertakan Hasil Konkret',
    desc: 'Dukung jawaban dengan angka, target harian, atau pencapaian PKL untuk menambah kredibilitas.',
  },
  {
    id: 'routine',
    title: 'Latih Rutin',
    desc: 'Ulangi simulasi di berbagai posisi target dan pantau perkembangan skormu di Riwayat.',
  },
] as const;

export const INTERVIEW_TRAINING_REVIEWS = [
  {
    initials: 'RP',
    name: 'Rizky Pratama',
    role: 'Operator Produksi · Alumni SMKN 1 Karawang',
    rating: 5,
    quote:
      '"Simulasinya terasa seperti wawancara HRD BKK sungguhan. Pertanyaannya nyambung terus dengan jawaban saya — dua minggu latihan, langsung lolos interview pertama."',
  },
  {
    initials: 'AS',
    name: 'Andi Saputra',
    role: 'Teknisi Maintenance · Alumni SMK Mitra Karya',
    rating: 5,
    quote:
      '"Modul technical interview dan metode STAR-nya praktis banget. Tips menjawab saat belum tahu suatu mesin langsung kepakai waktu tes user."',
  },
  {
    initials: 'NA',
    name: 'Nur Aisyah Rahmawati',
    role: 'Staff QC & Administrasi · Alumni SMKN 2 Bekasi',
    rating: 5,
    quote:
      '"Awalnya selalu gugup kalau ditanya \'ceritakan tentang diri Anda\'. Setelah baca modul HR Interview dan coba beberapa kali simulasi, jawaban saya jauh lebih terstruktur."',
  },
  {
    initials: 'DF',
    name: 'Dimas Febriansyah',
    role: 'Warehouse & Logistik · Lulusan SMK Cikarang',
    rating: 5,
    quote:
      '"Enak bisa belajar materinya gratis dulu baru tes suara AI. Pas skor tembus 82, sertifikatnya juga rapi banget buat lampiran lamaran kerja."',
  },
] as const;

export const INTERVIEW_TRAINING_FAQS = [
  {
    q: 'Apa itu Modul Pelatihan AI Interview SMK - Siap Masuk Kerja?',
    a: 'Modul Pelatihan AI Interview adalah panduan terstruktur berisi 6 modul (30 materi lengkap) mulai dari persiapan mindset, HR interview, metode STAR, pertanyaan teknis, bahasa Inggris dasar kerja, hingga simulasi panggilan suara real-time bersama AI HRD.',
  },
  {
    q: 'Apakah seluruh materi pelatihan ini gratis dipelajari?',
    a: 'Ya, seluruh 6 modul dan materi bacaannya dapat diakses GRATIS oleh seluruh peserta terdaftar untuk mempersiapkan diri sebelum masuk sesi wawancara nyata.',
  },
  {
    q: 'Bagaimana cara kerja Simulasi AI Interview dan sistem kreditnya?',
    a: 'Simulasi panggilan suara AI memakai 1 Kredit AI Interview per sesi panggilan. AI HRD akan mengajukan pertanyaan adaptif yang menyambung dari jawabanmu, lalu memberikan skor dan evaluasi di akhir panggilan. Kamu mendapat 1 kredit uji coba gratis dan bisa top up kapan saja via Syahaja Pay.',
  },
  {
    q: 'Bagaimana syarat mendapatkan & mengunduh Sertifikat AI Interview?',
    a: 'Sertifikat Kelulusan otomatis terbuka apabila kamu meraih skor simulasi AI Interview ≥ 75. Kamu dapat melihat pratinjau sertifikat gratis, lalu mengunduh file PDF resmi ber-QR verifikasi dengan biaya administrasi Rp 10.000 sekali bayar via Syahaja Pay.',
  },
] as const;
