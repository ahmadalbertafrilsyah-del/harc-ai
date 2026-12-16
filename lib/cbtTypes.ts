export type TipeSoalCbt = "PG" | "Benar/Salah" | "Jodohkan" | "Isian Singkat" | "Uraian";

export type OpsiSoalCbt = {
  id: string;
  teks: string;
};

export type PasanganSoalCbt = {
  kiri: string;
  kanan: string;
};

/** Butir soal yang aman dikirim ke klien peserta (tanpa kunci & pembahasan). */
export type SoalPesertaCbt = {
  id: string;
  tipe: TipeSoalCbt;
  pertanyaan: string;
  wacana?: string;
  opsi?: OpsiSoalCbt[];
  /** Untuk tipe Jodohkan: daftar pernyataan kiri & daftar opsi kanan terpisah (tanpa pasangan kunci). */
  pasanganKiri?: string[];
  pasanganKanan?: string[];
  urutan: number;
  bobot: number;
};

/** Kunci jawaban & pembahasan — disimpan di subkoleksi /kunci (khusus admin). */
export type KunciSoalCbt = {
  id: string;
  kunci: string;
  pasangan?: PasanganSoalCbt[];
  pembahasan?: string;
};

/** Gabungan soal + kunci untuk editor admin. */
export type SoalAdminCbt = {
  id: string;
  tipe: TipeSoalCbt;
  pertanyaan: string;
  wacana?: string;
  opsi: OpsiSoalCbt[];
  pasangan: PasanganSoalCbt[];
  kunci: string;
  pembahasan?: string;
  urutan: number;
  bobot: number;
};

export type PengaturanUjianCbt = {
  waktuMenit: number;
  waktuMulai?: string | null;
  waktuSelesai?: string | null;
  dibuka: boolean;
  hanyaSekali: boolean;
  acakSoal: boolean;
  acakOpsi: boolean;
  batasPelanggaran: number;
  tampilkanNilai: boolean;
  tampilkanPembahasan: boolean;
  modeLayarPenuh: boolean;
};

export type UjianCbt = {
  id: string;
  kelasId: string;
  judul: string;
  jenis: string;
  petunjuk?: string;
  pengaturan: PengaturanUjianCbt;
  jumlahSoal: number;
  remidiDiizinkan?: string[];
  dibuatPada?: unknown;
  diperbaruiPada?: unknown;
};

export type KelasCbt = {
  id: string;
  nama: string;
  deskripsi?: string;
  kode: string;
  aktif: boolean;
  dibuatOleh?: string;
  dibuatPada?: unknown;
  peserta: string[];
  jumlahPeserta: number;
  whitelistTerikat: boolean;
};

export type PesertaCbt = {
  uid: string;
  nama: string;
  email: string;
  nisn?: string;
  asalLembaga?: string;
  fotoUrl?: string;
  peran: "peserta_cbt";
  aktif: boolean;
  kelasIds: string[];
  dibuatPada?: unknown;
};

export type DatabasePesertaKelasCbt = {
  id: string; // nisn yang dibersihkan
  nama: string;
  nisn: string;
  email: string;
  sudahGabung?: boolean;
  uid?: string | null;
  diimporPada?: unknown;
};

export type WhitelistCbt = {
  id: string; // emailLower
  email: string;
  nama: string;
  sumber: "google_form" | "manual";
  kelasIds?: string[];
  dataFormulir?: Record<string, string>;
  sudahDaftar: boolean;
  uid?: string | null;
  diimporPada?: unknown;
};

export type CatatanPelanggaranCbt = {
  jenis: "pindah-tab" | "pindah-jendela" | "keluar-layar-penuh";
  waktu: string;
};

export type SesiUjianCbt = {
  id: string; // `${ujianId}_${uid}`
  uid: string;
  ujianId: string;
  kelasId: string;
  namaPeserta?: string;
  emailPeserta?: string;
  mulaiPada?: unknown;
  batasWaktuMs: number;
  jawabanSementara: Record<string, unknown>;
  raguSementara?: Record<string, boolean>;
  terakhirDisimpan?: unknown;
  status: "berjalan" | "selesai";
  pelanggaran: CatatanPelanggaranCbt[];
};

export type JawabanCbt = {
  id: string;
  uid: string;
  nama: string;
  email: string;
  ujianId: string;
  judulUjian?: string;
  kelasId: string;
  percobaanKe: number;
  jawaban: Record<string, unknown>;
  nilai: number;
  skor: number;
  skorMaks: number;
  benar: number;
  salah: number;
  uraianCount?: number;
  nilaiUraian?: Record<string, number>;
  nilaiAkhir: number;
  status: "selesai" | "menunggu_koreksi";
  alasanKumpul: "manual" | "waktu_habis" | "pelanggaran" | "paksa_admin";
  dikumpulkanOtomatis?: boolean;
  metadata: {
    waktuSelesaiMnt: number;
    jumlahPelanggaran: number;
    riwayatPelanggaran: CatatanPelanggaranCbt[];
    perangkat: string;
  };
  dikumpulkanPada?: unknown;
};

export type PengaturanUmumCbt = {
  pengumuman: string;
  kontakPanitia: string;
  emailPanitia: string;
  tautanFormulir: string;
  batasPelanggaranDefault: number;
  tautanCsvSheets?: string;
};

export const PENGATURAN_UMUM_CBT_DEFAULT: PengaturanUmumCbt = {
  pengumuman: "",
  kontakPanitia: "",
  emailPanitia: "",
  tautanFormulir: "",
  batasPelanggaranDefault: 3,
  tautanCsvSheets: "",
};

export const PENGATURAN_UJIAN_DEFAULT: PengaturanUjianCbt = {
  waktuMenit: 60,
  waktuMulai: null,
  waktuSelesai: null,
  dibuka: true,
  hanyaSekali: true,
  acakSoal: false,
  acakOpsi: false,
  batasPelanggaran: 3,
  tampilkanNilai: true,
  tampilkanPembahasan: false,
  modeLayarPenuh: true,
};

/** Karakter yang diizinkan untuk kode kelas CBT (tanpa O, 0, I, 1 agar tidak membingungkan). */
export const ALFABET_KODE_KELAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function buatKodeKelas(panjang = 6): string {
  let hasil = "";
  for (let i = 0; i < panjang; i++) {
    const idx = Math.floor(Math.random() * ALFABET_KODE_KELAS.length);
    hasil += ALFABET_KODE_KELAS[idx];
  }
  return hasil;
}

export function bersihkanKodeKelas(mentah: string, panjang = 6): string {
  return String(mentah || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/[O0]/g, "")
    .replace(/[I1]/g, "")
    .slice(0, panjang);
}

export function normalisasiEmail(email: string): string {
  return String(email || "").trim().toLowerCase();
}

/** Pengacakan deterministik berbasis benih string (FNV-1a + Mulberry32). */
export function acakStabil<T>(arr: T[], benihTeks: string): T[] {
  let benih = 2166136261;
  for (let i = 0; i < benihTeks.length; i++) {
    benih ^= benihTeks.charCodeAt(i);
    benih = Math.imul(benih, 16777619);
  }
  const acak = () => {
    benih |= 0;
    benih = (benih + 0x6d2b79f5) | 0;
    let t = Math.imul(benih ^ (benih >>> 15), 1 | benih);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hasil = [...arr];
  for (let i = hasil.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

export function pesanErrorFirebaseCbt(err: unknown): string {
  const kode =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code || "")
      : "";

  switch (kode) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Email atau kata sandi tidak sesuai. Periksa kembali dan coba lagi.";
    case "auth/email-already-in-use":
      return "Email ini sudah terdaftar. Silakan masuk memakai kata sandi yang sudah dibuat.";
    case "auth/weak-password":
      return "Kata sandi terlalu lemah. Gunakan minimal 8 karakter.";
    case "auth/invalid-email":
      return "Format alamat email tidak valid.";
    case "auth/too-many-requests":
      return "Terlalu banyak percobaan. Tunggu beberapa menit sebelum mencoba lagi.";
    case "auth/network-request-failed":
      return "Koneksi internet bermasalah. Periksa jaringanmu lalu coba lagi.";
    case "auth/user-disabled":
      return "Akun peserta ini sedang dinonaktifkan oleh panitia.";
    default:
      if (err instanceof Error && err.message) return err.message;
      return "Terjadi kendala. Silakan coba beberapa saat lagi.";
  }
}

export function formatTanggalSingkat(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).replace(":", ".");
}

export function formatTimer(detik: number): string {
  const aman = Math.max(0, Math.floor(detik));
  const jam = Math.floor(aman / 3600);
  const menit = Math.floor((aman % 3600) / 60);
  const sisa = aman % 60;
  if (jam > 0) {
    return `${jam}:${String(menit).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`;
  }
  return `${String(menit).padStart(2, "0")}:${String(sisa).padStart(2, "0")}`;
}
