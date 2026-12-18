import {
  GoogleGenerativeAI,
  GoogleGenerativeAIAbortError,
  GoogleGenerativeAIFetchError,
  FinishReason,
} from "@google/generative-ai";
import mammoth from "mammoth";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { catatPemakaianTokenAi } from "@/lib/catatTokenAi";
import { FieldValue } from "firebase-admin/firestore";

export const maxDuration = 240;

const MODEL = "gemini-2.5-pro";
const BATAS_BYTE = 4 * 1024 * 1024; // batas body serverless ±4,5 MB
const BATAS_TEKS = 120_000;
const PEMISAH = "===CATATAN PERBAIKAN===";

const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MIME_MEDIA = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

/** Butir perbaikan yang bisa dipilih guru. */
const FOKUS: Record<string, string> = {
  kelengkapan:
    "KELENGKAPAN: periksa struktur dokumen terhadap komponen standar jenis dokumennya. Lengkapi komponen yang belum ada atau masih kosong, tanpa menghapus isi guru yang sudah baik.",
  kurikulum:
    "KESESUAIAN KURIKULUM: selaraskan istilah, Capaian Pembelajaran, Tujuan Pembelajaran, dan profil dengan regulasi yang berlaku (lihat bagian REGULASI).",
  kegiatan:
    "KEGIATAN PEMBELAJARAN: perkaya langkah kegiatan agar lebih aktif, bermakna, dan runtut (pendahuluan, inti, penutup) lengkap dengan alokasi waktu yang masuk akal.",
  asesmen:
    "ASESMEN: perkuat asesmen (diagnostik, formatif, sumatif) beserta kriteria/rubrik penilaian yang terukur dan selaras dengan tujuan pembelajaran.",
  hots:
    "HOTS: naikkan sebagian pertanyaan dan tugas ke tingkat berpikir tingkat tinggi (menganalisis, mengevaluasi, mencipta) tanpa keluar dari materi.",
  bahasa:
    "BAHASA: perbaiki ejaan (PUEBI/EYD), tanda baca, dan tata bahasa Indonesia baku; rapikan kalimat yang ambigu atau berulang.",
  format:
    "FORMAT: rapikan susunan judul, penomoran, daftar, dan tabel agar konsisten dan mudah dibaca.",
};

function regulasi(sumber: string): string {
  if (sumber.includes("Agama") || sumber.includes("KMA")) {
    return "Kementerian Agama KMA No. 1503 Tahun 2025 (Kurikulum Madrasah): pendekatan Pembelajaran Mendalam, penguatan P5RA (10 nilai Rahmatan lil 'Alamin), dan Kurikulum Berbasis Cinta (Panca Cinta).";
  }
  if (sumber.includes("046/H/KR/2025")) {
    return "Kemendikdasmen SK BSKAP No. 046/H/KR/2025 dan Permendikdasmen No. 13 Tahun 2025: Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan) dan 8 Dimensi Profil Lulusan.";
  }
  return "Kemendikdasmen SK BSKAP No. 032/H/KR/2024 (Capaian Pembelajaran Kurikulum Merdeka) dan 6 Dimensi Profil Pelajar Pancasila (P5).";
}

function json(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return json("Akses ditolak. Token autentikasi tidak ditemukan.", 401);
    }
    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(authHeader.split("Bearer ")[1]);
    } catch {
      return json("Sesi tidak valid atau telah kedaluwarsa. Silakan login ulang.", 401);
    }

    const userRef = adminDb.collection("users").doc(decoded.uid);
    const userDoc = await userRef.get();
    if (!userDoc.exists) return json("Data pengguna tidak ditemukan.", 404);
    const sisaToken = userDoc.data()?.aiTokens || 0;
    if (sisaToken <= 0) return json("Saldo token AI habis. Silakan hubungi Administrator.", 403);

    const body = await req.json();
    const {
      fileBase64,
      mimeType,
      fileText,
      fileName,
      jenis,
      sumber,
      fokus,
      catatan,
      mapel,
      kelas,
    } = body ?? {};

    if (!fileBase64 && !fileText) return json("Berkas perangkat ajar tidak terkirim.", 400);

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) return json("Kunci API Google Gemini belum diatur.", 500);

    /* ---- Siapkan isi dokumen: teks/HTML, atau berkas media untuk Gemini ---- */
    let teksDokumen = typeof fileText === "string" ? fileText : "";
    let media: { data: string; mimeType: string } | null = null;
    let ukuranByte = 0;

    if (fileBase64) {
      if (typeof fileBase64 !== "string") return json("Berkas tidak valid.", 400);
      ukuranByte = Math.round((fileBase64.length * 3) / 4);
      if (ukuranByte > BATAS_BYTE) return json("Ukuran berkas terlalu besar. Maksimal 4 MB.", 413);

      const mime = String(mimeType || "").toLowerCase();
      if (mime === MIME_DOCX) {
        const hasil = await mammoth.convertToHtml(
          { buffer: Buffer.from(fileBase64, "base64") },
          // Gambar dibuang agar tidak membengkakkan teks (data-URI); diberi penanda saja.
          { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) }
        );
        teksDokumen = hasil.value.replace(/<img[^>]*>/g, "[gambar]");
        if (teksDokumen.replace(/<[^>]+>/g, "").trim().length < 20) {
          return json("Isi berkas Word tidak terbaca atau kosong.", 422);
        }
      } else if (MIME_MEDIA.includes(mime)) {
        media = { data: fileBase64, mimeType: mime };
      } else {
        return json("Format berkas belum didukung. Gunakan DOCX, PDF, gambar (PNG/JPG/WEBP), atau TXT.", 415);
      }
    }

    if (teksDokumen.length > BATAS_TEKS) {
      return json("Dokumen terlalu panjang untuk diproses sekaligus. Pecah menjadi beberapa bagian.", 413);
    }

    const daftarFokus = (Array.isArray(fokus) ? fokus : [])
      .map((k: string) => FOKUS[k])
      .filter(Boolean);
    const catatanGuru = typeof catatan === "string" ? catatan.trim().slice(0, 1500) : "";
    if (daftarFokus.length === 0 && !catatanGuru) {
      return json("Pilih minimal satu butir perbaikan atau tulis catatan untuk AI.", 400);
    }

    /* ---- Susun perintah ---- */
    const sistem = [
      "Anda adalah Ahli Penyusun Kurikulum dan editor perangkat ajar Indonesia yang teliti.",
      "Tugas Anda: memperbaiki perangkat ajar milik guru yang diunggah, BUKAN membuat dokumen baru dari nol.",
      "",
      "PRINSIP:",
      "1. Pertahankan isi, struktur, dan maksud asli guru. Ubah hanya bagian yang perlu sesuai butir perbaikan.",
      "2. Jangan mengarang data identitas (nama, NIP, sekolah). Biarkan apa adanya; bila kosong, tulis penanda seperti (Nama Guru Penyusun).",
      "3. Jangan membuat kop surat, kepala sekolah, atau kolom tanda tangan — sistem menambahkannya otomatis.",
      "4. Keluarkan dokumen LENGKAP versi perbaikan (bukan hanya bagian yang berubah) dalam format Markdown (tabel, bold, list) yang rapi.",
      "",
      "ATURAN FORMAT MUTLAK:",
      "- Beri baris kosong (ENTER dua kali) sebelum isi setiap sub-bab atau judul poin.",
      "- Di dalam SEL TABEL dilarang memakai ENTER atau karakter \\n. Untuk daftar atau baris baru dalam satu sel, WAJIB memakai tag HTML <br/>. Contoh: 1. Berdoa<br/>2. Apersepsi<br/>3. Motivasi.",
      "- Bila sumber berupa HTML hasil konversi Word, ubah menjadi Markdown yang setara (tabel tetap tabel).",
      "- Abaikan penanda [gambar]; jangan menyalinnya ke hasil.",
      "",
      "FORMAT KELUARAN (wajib persis):",
      "1) Dokumen hasil perbaikan lengkap dalam Markdown.",
      `2) Lalu satu baris berisi tepat: ${PEMISAH}`,
      "3) Lalu 3–8 butir daftar (diawali '- ') yang menjelaskan SINGKAT apa saja yang Anda ubah atau tambahkan, dan hal yang masih perlu dicek guru.",
      "Jangan menambahkan kalimat pembuka/penutup lain atau membungkus dengan blok kode.",
    ].join("\n");

    const identitas = [
      jenis ? `Jenis dokumen: ${jenis}` : "Jenis dokumen: (tentukan sendiri dari isi berkas)",
      mapel ? `Mata pelajaran: ${mapel}` : "",
      kelas ? `Kelas/Fase: ${kelas}` : "",
      fileName ? `Nama berkas: ${fileName}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const perintah = [
      identitas,
      "",
      `REGULASI: ${regulasi(String(sumber || ""))}`,
      "",
      "BUTIR PERBAIKAN YANG DIMINTA GURU:",
      ...daftarFokus.map((d: string, i: number) => `${i + 1}. ${d}`),
      catatanGuru ? `\nCATATAN KHUSUS GURU:\n"""\n${catatanGuru}\n"""` : "",
      "",
      media
        ? "Dokumen guru terlampir sebagai berkas (PDF/gambar). Baca seluruh isinya dengan teliti."
        : `ISI DOKUMEN GURU:\n"""\n${teksDokumen}\n"""`,
    ]
      .filter((x) => x !== undefined)
      .join("\n");

    const genAI = new GoogleGenerativeAI(apiKey);
    const gemini = genAI.getGenerativeModel(
      {
        model: MODEL,
        systemInstruction: sistem,
        generationConfig: { maxOutputTokens: 32_768 },
      },
      { timeout: 200_000 }
    );

    const bagian: any[] = [{ text: perintah }];
    if (media) bagian.push({ inlineData: { data: media.data, mimeType: media.mimeType } });

    const result = await gemini.generateContent(bagian);
    if (result.response.candidates?.[0]?.finishReason === FinishReason.MAX_TOKENS) {
      return json("Hasil perbaikan terlalu panjang untuk satu permintaan. Pecah dokumen menjadi bagian yang lebih kecil.", 422);
    }

    let keluaran = (result.response.text() || "").trim();
    if (!keluaran) return json("Mesin AI tidak mengembalikan hasil. Coba lagi.", 502);
    keluaran = keluaran.replace(/^```(?:markdown|md)?\s*|\s*```$/gi, "").trim();

    // Pisahkan dokumen dan catatan perubahan.
    let dokumen = keluaran;
    let catatanPerbaikan: string[] = [];
    const idx = keluaran.indexOf(PEMISAH);
    if (idx >= 0) {
      dokumen = keluaran.slice(0, idx).trim();
      catatanPerbaikan = keluaran
        .slice(idx + PEMISAH.length)
        .split("\n")
        .map((b) => b.replace(/^\s*[-*•]\s*/, "").trim())
        .filter(Boolean)
        .slice(0, 10);
    }
    if (dokumen.length < 30) return json("Hasil perbaikan tidak lengkap. Coba lagi.", 502);

    // Potong token dengan skema yang sama seperti rute AI lain (±4 karakter/token),
    // ditambah beban berkas media bila ada (PDF/gambar dibaca penuh oleh model).
    const bebanMedia = media ? Math.min(25_000, Math.round(ukuranByte / 150)) : 0;
    const tokenDipakai =
      Math.round((sistem.length + perintah.length + keluaran.length) / 4) + bebanMedia;

    await userRef.update({ aiTokens: FieldValue.increment(-tokenDipakai) });
    await catatPemakaianTokenAi(tokenDipakai);

    return NextResponse.json({
      hasil: dokumen,
      catatan: catatanPerbaikan,
      tokenDipakai,
      sisaToken: sisaToken - tokenDipakai,
    });
  } catch (error: unknown) {
    console.error("Kesalahan API perbaiki-dokumen:", error);
    if (error instanceof GoogleGenerativeAIAbortError) {
      return json("Layanan AI terlalu lama merespons. Coba lagi atau kecilkan dokumen.", 504);
    }
    if (error instanceof GoogleGenerativeAIFetchError) {
      return json(
        error.status === 429
          ? "Layanan AI sedang membatasi permintaan. Tunggu sebentar lalu coba lagi."
          : "Layanan AI sedang tidak tersedia. Coba lagi dalam beberapa saat.",
        error.status === 429 ? 429 : 502
      );
    }
    return json(
      error instanceof Error ? error.message : "Terjadi kesalahan internal saat memperbaiki dokumen.",
      500
    );
  }
}
