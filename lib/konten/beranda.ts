export const KONTAK_WHATSAPP = "6281200000000";

export const BERANDA_HERO = {
  judulAwal: "Siapkan pembelajaran dalam ",
  judulSorot: "hitungan menit.",
  subjudul:
    "Modul ajar, soal, dan ujian CBT sesuai ketentuan Kemenag dan Kemendikdasmen. Isi, periksa, langsung pakai.",
  ctaUtama: { label: "Mulai sekarang", href: "/login" },
  ctaSekunder: { label: "Ikut ujian CBT", href: "/cbt" },
  contoh: {
    judul: "Modul Ajar · Matematika VII",
    status: "Selesai",
    bagian: [
      "Informasi Umum",
      "Tujuan Pembelajaran",
      "Kegiatan Pembelajaran",
      "Asesmen & Lampiran",
    ],
    aksi1: "Unduh Word",
    aksi2: "Buat ujian CBT",
  },
} as const;

export type PeranMasukItem = {
  id: "guru" | "siswa" | "lembaga" | "cbt";
  judul: string;
  keterangan: string;
  href: string;
  sorot?: boolean;
};

export const DAFTAR_PERAN_MASUK: PeranMasukItem[] = [
  {
    id: "guru",
    judul: "Guru",
    keterangan: "Modul ajar, soal, kelas",
    href: "/login?peran=guru",
  },
  {
    id: "siswa",
    judul: "Siswa",
    keterangan: "Materi, latihan, raport",
    href: "/login?peran=siswa",
  },
  {
    id: "lembaga",
    judul: "Lembaga",
    keterangan: "Validasi & pemantauan",
    href: "/login?peran=lembaga",
  },
  {
    id: "cbt",
    judul: "Peserta ujian",
    keterangan: "Ujian CBT untuk umum",
    href: "/cbt",
    sorot: true,
  },
];

export const TIGA_LANGKAH = [
  {
    nomor: 1,
    judul: "Isi",
    keterangan: "Pilih jenjang, mapel, dan topik.",
  },
  {
    nomor: 2,
    judul: "Periksa",
    keterangan: "Baca hasilnya, ubah bagian yang perlu.",
  },
  {
    nomor: 3,
    judul: "Pakai",
    keterangan: "Unduh, cetak, atau jadikan ujian CBT.",
  },
] as const;

export const PENUTUP_BERANDA = {
  judul: "Sekolah Anda belum terdaftar?",
  keterangan: "Hubungi tim Mahatma Academy, kami bantu sampai siap dipakai.",
  tombol: "Hubungi lewat WhatsApp",
  pesanWa:
    "Halo tim Mahatma Academy, saya ingin mendaftarkan sekolah kami ke HARC-AI.",
  hakCipta: "© 2026 Mahatma Academy · HARC-AI",
} as const;
