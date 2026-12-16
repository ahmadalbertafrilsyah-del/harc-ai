/**
 * Sumber konten tunggal untuk halaman beranda HARC-AI (/).
 * Seluruh teks, contoh demo dokumen, dan rujukan regulasi diambil dari fitur
 * yang benar-benar ada di repo, sehingga mudah diperbarui tanpa mengubah komponen UI.
 */

export type IdLayanan =
  | "perangkat-ajar"
  | "kisi-kisi"
  | "asisten-diskusi"
  | "cbt"
  | "dashboard";

export type ItemLayanan = {
  id: IdLayanan;
  nomorBab: string;
  labelSingkat: string;
  labelBab: string;
  warnaVar: string;
  warnaHex: string;
  ringkasDropdown: string;
  judul: string;
  kataAksen?: string;
  deskripsi: string;
  poin: string[];
  tautanUtama: { label: string; href: string };
  tautanSekunder?: { label: string; href: string };
  ariaDemo: string;
};

export const REGULASI_RESMI = {
  kemendikdasmen: "SK BSKAP No. 046/H/KR/2025 & Permendikdasmen No. 13 Tahun 2025",
  kemendikdasmenKurmer: "SK BSKAP No. 032/H/KR/2024",
  kemenag: "KMA No. 1503 Tahun 2025 (penyempurnaan KMA 450/2024)",
  labelStempel: "RUJUKAN: KEMENAG · KEMENDIKDASMEN",
};

export const KONTEN_HERO = {
  labelMono: "PLATFORM KERJA GURU · MAHATMA ACADEMY",
  judulBagian1: "Dari modul ajar sampai",
  judulAksen: "lembar jawaban.",
  subjudul:
    "HARC-AI membantu guru menyusun perangkat ajar dan kisi-kisi sesuai ketentuan Kemenag dan Kemendikdasmen, menemani siswa berdiskusi materi, dan menyelenggarakan ujian CBT, dengan dashboard untuk lembaga, guru, dan siswa.",
  ctaUtama: { label: "Mulai menyusun perangkat ajar", href: "/login" },
  ctaSekunder: { label: "Masuk CBT", href: "/cbt" },
};

export const PRINSIP_KERJA = [
  {
    nomor: "01",
    judul: "Guru tetap pemegang keputusan",
    penjelasan:
      "AI menyiapkan draf perangkat ajar dan soal. Guru meninjau, menyunting per bagian, dan mengesahkan sebelum dipakai di kelas.",
  },
  {
    nomor: "02",
    judul: "Rujukan Kemenag & Kemendikdasmen",
    penjelasan: `Struktur dokumen mengacu pada ${REGULASI_RESMI.kemendikdasmen} serta ${REGULASI_RESMI.kemenag}.`,
  },
  {
    nomor: "03",
    judul: "Data siswa tidak melatih model",
    penjelasan:
      "Jawaban ujian, percakapan belajar, dan catatan nilai hanya disimpan untuk keperluan sekolah dan evaluasi guru.",
  },
];

export const DAFTAR_LAYANAN: ItemLayanan[] = [
  {
    id: "perangkat-ajar",
    nomorBab: "BAB 01",
    labelSingkat: "Perangkat Ajar",
    labelBab: "BAB 01 — PERANGKAT AJAR",
    warnaVar: "var(--map-ajar)",
    warnaHex: "#0E6F67",
    ringkasDropdown: "Modul Ajar, RPP, ATP, PROMES, PROTA, dan LKPD siap tinjau.",
    judul: "Modul ajar tersusun, Anda tinggal meninjau.",
    kataAksen: "tersusun,",
    deskripsi:
      "Susun Modul Ajar, RPP, ATP, PROTA, PROMES, hingga LKPD dengan struktur baku. Materi dan kerangka Pembelajaran Mendalam dirujuk dari ketentuan Kemenag dan Kemendikdasmen.",
    poin: [
      "Struktur baku (Informasi Umum, Komponen Inti, Lampiran) siap cetak dan unduh.",
      `Mengacu pada ${REGULASI_RESMI.kemendikdasmen} serta ${REGULASI_RESMI.kemenag}.`,
      "Dapat disunting per bagian lalu diajukan ke validasi lembaga.",
    ],
    tautanUtama: { label: "Coba Generator Modul", href: "/login" },
    ariaDemo: "Contoh lembar modul ajar yang tersusun otomatis bagian demi bagian",
  },
  {
    id: "kisi-kisi",
    nomorBab: "BAB 02",
    labelSingkat: "Kisi-kisi & Asesmen",
    labelBab: "BAB 02 — KISI-KISI & ASESMEN",
    warnaVar: "var(--map-kisi)",
    warnaHex: "#3446A0",
    ringkasDropdown: "Susun atau unggah kisi-kisi lalu turunkan menjadi butir soal.",
    judul: "Kisi-kisi dulu, soal kemudian.",
    kataAksen: "Kisi-kisi",
    deskripsi:
      "Unggah berkas kisi-kisi atau susun dari tujuan pembelajaran. HARC-AI memetakan indikator, level kognitif, dan bentuk soal, lalu menurunkannya ke bank soal siap cetak atau CBT.",
    poin: [
      "Sebaran level kognitif (L1, L2, L3) terukur sebelum naskah dicetak.",
      "Mendukung PG, Benar/Salah, Menjodohkan, Isian Singkat, dan Uraian.",
      "Terhubung langsung ke bank soal, LJK cetak, dan E-Ujian CBT.",
    ],
    tautanUtama: { label: "Buka menu Asesmen", href: "/login" },
    ariaDemo: "Contoh tabel kisi-kisi penulisan soal yang diturunkan menjadi butir pilihan ganda",
  },
  {
    id: "asisten-diskusi",
    nomorBab: "BAB 03",
    labelSingkat: "Asisten Diskusi",
    labelBab: "BAB 03 — ASISTEN DISKUSI PEMBELAJARAN",
    warnaVar: "var(--map-diskusi)",
    warnaHex: "#8A5A0B",
    ringkasDropdown: "Chatbot belajar yang membimbing siswa langkah demi langkah.",
    judul: "Teman diskusi yang tidak langsung memberi jawaban.",
    kataAksen: "tidak langsung",
    deskripsi:
      "Siswa berdiskusi tentang materi pelajaran di ruang Asisten AI. Asisten memancing pemahaman lewat pertanyaan balik dan petunjuk bertahap, sehingga siswa tetap berpikir mandiri.",
    poin: [
      "Fokus pada pembahasan materi pelajaran di kelas.",
      "Petunjuk bertahap untuk melatih nalar, bukan sekadar menyalin jawaban.",
      "Riwayat sesi tersimpan rapi untuk dipelajari ulang sebelum ujian.",
    ],
    tautanUtama: { label: "Masuk sebagai Siswa", href: "/login" },
    ariaDemo: "Contoh percakapan diskusi matematika antara siswa dan asisten pembelajaran di buku tulis bergaris",
  },
  {
    id: "cbt",
    nomorBab: "BAB 04",
    labelSingkat: "Ujian CBT",
    labelBab: "BAB 04 — UJIAN CBT",
    warnaVar: "var(--map-cbt)",
    warnaHex: "#B0485C",
    ringkasDropdown: "Ujian berbasis komputer dengan LJK digital dan layar terkunci.",
    judul: "Hitamkan bulatan. Sekarang di layar.",
    kataAksen: "Sekarang di layar.",
    deskripsi:
      "Selenggarakan ujian daring untuk kelas sekolah maupun peserta umum. Tampilan lembar jawaban akrab seperti LJK, dilengkapi penguncian layar, timer server, dan simpan otomatis.",
    poin: [
      "Mode layar terkunci dengan catatan pelanggaran berpindah tab atau jendela.",
      "Terbuka untuk peserta umum memakai email pendaftaran Google Formulir.",
      "Jawaban tersimpan otomatis; nilai objektif keluar setelah pengumpulan.",
    ],
    tautanUtama: { label: "Masuk CBT", href: "/cbt" },
    tautanSekunder: { label: "Daftar peserta", href: "/cbt?tab=daftar" },
    ariaDemo: "Contoh Lembar Jawaban Komputer digital dengan bulatan pilihan ganda yang terisi",
  },
  {
    id: "dashboard",
    nomorBab: "BAB 05",
    labelSingkat: "Dashboard 3 Peran",
    labelBab: "BAB 05 — DASHBOARD LEMBAGA, GURU & SISWA",
    warnaVar: "var(--map-dash)",
    warnaHex: "#15171C",
    ringkasDropdown: "Ruang kerja terpisah untuk pengelola lembaga, guru, dan siswa.",
    judul: "Satu platform, tiga meja kerja.",
    kataAksen: "tiga meja kerja.",
    deskripsi:
      "Setiap peran masuk ke ruang kerja yang sesuai tugasnya. Pengelola lembaga memvalidasi bahan ajar dan memantau analitik, guru mengelola kelas dan asesmen, siswa mengakses materi dan raport.",
    poin: [
      "Lembaga: Data Guru & Siswa, Supervisi E-Learning, Validasi Asesmen, Kop Surat.",
      "Guru: Kelas, Generator Modul, Asesmen, Validasi Bahan Ajar, Analisis Hasil.",
      "Siswa: Ruang Kelas, Arena Latihan, Asisten AI, dan Raport nilai.",
    ],
    tautanUtama: { label: "Masuk Portal Sekolah", href: "/login" },
    ariaDemo: "Contoh tiga tab ruang kerja dashboard untuk Lembaga, Guru, dan Siswa",
  },
];

/* ============================================================================
   DATA DEMO DOKUMEN
   ============================================================================ */

export const DEMO_MODUL_AJAR = {
  form: [
    { label: "Rujukan", nilai: "SK BSKAP 046/H/KR/2025" },
    { label: "Jenjang", nilai: "SMP / Fase D · Kelas VII" },
    { label: "Mapel", nilai: "Matematika" },
    { label: "Topik", nilai: "Bilangan Pecahan & Operasi" },
  ],
  bagian: [
    {
      nomor: "I",
      judul: "Informasi Umum",
      ringkas: "Identitas modul, Kompetensi Awal, 8 Dimensi Profil Lulusan",
      baris: [0.92, 0.74],
    },
    {
      nomor: "II",
      judul: "Tujuan Pembelajaran & KKTP",
      ringkas: "CP acuan, rumusan TP, kriteria ketercapaian",
      baris: [0.88, 0.68],
    },
    {
      nomor: "III",
      judul: "Pemahaman Bermakna & Pemantik",
      ringkas: "Konteks kehidupan sehari-hari dan pertanyaan pembuka",
      baris: [0.82],
    },
    {
      nomor: "IV",
      judul: "Kegiatan Pembelajaran",
      ringkas: "Tahapan Memahami, Mengaplikasi, Merefleksi + alokasi waktu",
      baris: [0.95, 0.84, 0.62],
    },
    {
      nomor: "V",
      judul: "Asesmen Pembelajaran",
      ringkas: "Diagnostik awal, formatif proses, sumatif akhir",
      baris: [0.78, 0.56],
    },
    {
      nomor: "VI",
      judul: "Lampiran",
      ringkas: "LKPD ringkas, rubrik KKTP, bahan bacaan, daftar pustaka",
      baris: [0.7],
    },
  ],
};

export const DEMO_KISI_KISI = {
  judul: "KISI-KISI SUMATIF TENGAH SEMESTER · MATEMATIKA VII",
  baris: [
    {
      no: "1",
      tp: "Membandingkan bilangan pecahan",
      indikator: "Mengurutkan tiga pecahan berpenyebut berbeda",
      level: "L1",
      bentuk: "PG",
      nomorSoal: "1–3",
    },
    {
      no: "2",
      tp: "Menyelesaikan operasi pembagian",
      indikator: "Menentukan hasil bagi pecahan dalam soal cerita",
      level: "L2",
      bentuk: "PG",
      nomorSoal: "4–6",
    },
    {
      no: "3",
      tp: "Menghitung potongan harga",
      indikator: "Menghitung harga bayar setelah diskon persentase",
      level: "L2",
      bentuk: "Isian",
      nomorSoal: "7–8",
    },
    {
      no: "4",
      tp: "Mengevaluasi perbandingan takaran",
      indikator: "Membandingkan dua resep dan memberi alasan tertulis",
      level: "L3",
      bentuk: "Uraian",
      nomorSoal: "9–10",
    },
  ],
  sebaran: [
    { label: "L1 · Pemahaman", persen: 30, rasio: 0.3 },
    { label: "L2 · Penerapan", persen: 50, rasio: 0.5 },
    { label: "L3 · Penalaran", persen: 20, rasio: 0.2 },
  ],
  contohSoal: {
    nomor: "No. 4 · PG · L2",
    teks: "Ibu memiliki 3/4 liter minyak dan menuangkannya ke botol kecil berukuran 1/2 liter. Berapa botol yang terisi?",
    opsi: ["A. 1 botol", "B. 1,5 botol", "C. 2 botol", "D. 2,5 botol"],
    kunci: "B",
  },
};

export const DEMO_DISKUSI = {
  judul: "ASISTEN AI · MATEMATIKA VII",
  pesan: [
    {
      pengirim: "siswa" as const,
      teks: "Kenapa hasil 3/4 dibagi 1/2 malah jadi lebih besar?",
    },
    {
      pengirim: "asisten" as const,
      teks: "Coba pikirkan: ada berapa potongan 1/2 di dalam 3/4?",
    },
    {
      pengirim: "siswa" as const,
      teks: "Satu lebih sedikit?",
    },
    {
      pengirim: "asisten" as const,
      teks: "Tepat. 'Lebih sedikit'-nya itu berapa bagian dari 1/2? Gambar dua kotak kalau perlu.",
    },
  ],
};

export const DEMO_LJK = {
  kodeKelas: ["T", "P", "A", "2", "6", "G"],
  baris: [
    { no: 1, terisi: "B" },
    { no: 2, terisi: "D" },
    { no: 3, terisi: "A" },
    { no: 4, terisi: "C" },
    { no: 5, terisi: "B" },
    { no: 6, terisi: "E" },
  ],
};

export type TabDashboardId = "lembaga" | "guru" | "siswa";

export const DEMO_DASHBOARD: Record<
  TabDashboardId,
  {
    label: string;
    rute: string;
    menuAktual: string[];
    judulLembar: string;
    subjudul: string;
    barisTabel: Array<{ kiri: string; kanan: string; status: string }>;
    grafikLabel: string;
    grafikTitik: Array<{ bulan: string; nilai: number }>;
  }
> = {
  lembaga: {
    label: "Lembaga",
    rute: "/dashboard/lembaga/beranda",
    menuAktual: [
      "Beranda",
      "Data Guru",
      "Data Siswa",
      "Supervisi E-Learning",
      "Validasi Asesmen",
      "Bahan Ajar",
      "Analitik",
      "Kop Surat",
    ],
    judulLembar: "Rekap Validasi & Supervisi Sekolah",
    subjudul: "Antrean validasi bahan ajar & asesmen guru",
    barisTabel: [
      { kiri: "Modul Ajar Matematika VII · Ibu Siti", kanan: "SK BSKAP 046", status: "Perlu tinjau" },
      { kiri: "Kisi-kisi STS IPA VIII · Pak Ahmad", kanan: "30 butir soal", status: "Disetujui" },
      { kiri: "PROTA Bahasa Indonesia IX · Ibu Rina", kanan: "2 semester", status: "Disetujui" },
    ],
    grafikLabel: "Rata-rata nilai asesmen per bulan",
    grafikTitik: [
      { bulan: "Jul", nilai: 74 },
      { bulan: "Agu", nilai: 77 },
      { bulan: "Sep", nilai: 79 },
      { bulan: "Okt", nilai: 82 },
      { bulan: "Nov", nilai: 85 },
    ],
  },
  guru: {
    label: "Guru",
    rute: "/dashboard/guru/beranda",
    menuAktual: [
      "Beranda",
      "Kelas",
      "Asesmen",
      "Generator Modul",
      "Validasi Bahan Ajar",
      "Analisis Hasil",
      "Asisten",
    ],
    judulLembar: "Meja Kerja Kelas & Penilaian Guru",
    subjudul: "Kelas aktif & asesmen yang perlu diperiksa",
    barisTabel: [
      { kiri: "VII-A · Sumatif Pecahan", kanan: "28 terkumpul", status: "3 uraian" },
      { kiri: "VII-B · Modul Ajar Bab 2", kanan: "Draf siap", status: "Menunggu validasi" },
      { kiri: "VIII-A · Analisis Butir STS", kanan: "Rata-rata 81", status: "Selesai" },
    ],
    grafikLabel: "Ketuntasan kelas per asesmen",
    grafikTitik: [
      { bulan: "UH 1", nilai: 72 },
      { bulan: "UH 2", nilai: 78 },
      { bulan: "STS", nilai: 81 },
      { bulan: "UH 3", nilai: 84 },
      { bulan: "SAS", nilai: 87 },
    ],
  },
  siswa: {
    label: "Siswa",
    rute: "/dashboard/siswa/beranda",
    menuAktual: [
      "Beranda",
      "Ruang Kelas",
      "Arena Latihan",
      "Asisten AI",
      "Raport",
    ],
    judulLembar: "Agenda Belajar & Raport Siswa",
    subjudul: "Materi kelas, jadwal ujian, dan riwayat nilai",
    barisTabel: [
      { kiri: "Matematika VII · Operasi Pecahan", kanan: "Materi dibuka", status: "Dibaca" },
      { kiri: "Sumatif Tengah Semester · CBT", kanan: "60 menit", status: "Dibuka" },
      { kiri: "Latihan Mandiri · Bahasa Indonesia", kanan: "Nilai 88", status: "Selesai" },
    ],
    grafikLabel: "Perkembangan nilai di Raport",
    grafikTitik: [
      { bulan: "Tgs 1", nilai: 76 },
      { bulan: "UH 1", nilai: 80 },
      { bulan: "STS", nilai: 84 },
      { bulan: "UH 2", nilai: 86 },
      { bulan: "Tgs 2", nilai: 88 },
    ],
  },
};

export const SURAT_LEMBAGA = {
  kopAtas: "MAHATMA ACADEMY · HARC-AI",
  nomor: "No. Dok: HARC/LBG/2026",
  perihal: "Pengajuan penggunaan HARC-AI untuk satuan pendidikan",
  paragraf1:
    "Sekolah dan madrasah dapat mendaftarkan akun Lembaga untuk mengelola data guru dan siswa, memasang kop surat resmi pada modul serta naskah soal, dan memvalidasi perangkat ajar sebelum dibagikan ke kelas.",
  paragraf2:
    "Pengajuan akun lembaga dilakukan langsung melalui halaman pendaftaran portal dengan melampirkan NPSN satuan pendidikan. Tim Mahatma Academy akan memverifikasi dan mengaktifkan ruang kerja lembaga Anda.",
  ctaLabel: "Ajukan untuk sekolah Anda",
  ctaHref: "/login",
  stempel: "MAHATMA ACADEMY",
};

export const FOOTER_BERANDA = {
  hakCipta: "© 2026 Mahatma Academy",
  tagline: "Platform kerja guru, sekolah, dan ujian CBT.",
};
