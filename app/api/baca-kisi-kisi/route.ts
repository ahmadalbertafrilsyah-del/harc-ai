import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { catatPemakaianTokenAi } from "@/lib/catatTokenAi";
import { FieldValue } from "firebase-admin/firestore";

export const maxDuration = 120;

const MODEL_KISI = "gemini-2.5-flash";

const JENIS_UJIAN_VALID = [
  "Ulangan Harian",
  "Asesmen Formatif",
  "Sumatif Tengah Semester",
  "Sumatif Akhir Semester",
  "Try Out",
];

const KESULITAN_VALID = [
  "Campuran (Proporsional)",
  "HOTS (Tingkat Tinggi)",
  "MOTS (Tingkat Sedang)",
];

const OPSI_PG_VALID = ["A - D (4 Opsi)", "A - E (5 Opsi)"];

/**
 * Membaca file kisi-kisi (PDF, gambar, CSV, atau teks) menggunakan Gemini
 * untuk mengekstrak identitas asesmen, komposisi jumlah & tipe soal,
 * tingkat kesukaran, indikator, serta poin/bobot per butir soal.
 */
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Akses ditolak. Token autentikasi tidak ditemukan." },
        { status: 401 }
      );
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(authHeader.split("Bearer ")[1]);
    } catch {
      return NextResponse.json(
        { error: "Sesi tidak valid atau telah kedaluwarsa. Silakan login ulang." },
        { status: 401 }
      );
    }

    const userRef = adminDb.collection("users").doc(decoded.uid);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
      return NextResponse.json({ error: "Data pengguna tidak ditemukan." }, { status: 404 });
    }

    const sisaToken = userDoc.data()?.aiTokens || 0;
    if (sisaToken <= 0) {
      return NextResponse.json(
        { error: "Saldo token AI habis. Silakan hubungi Administrator." },
        { status: 403 }
      );
    }

    const { fileBase64, mimeType, fileText, fileName } = await req.json();
    if (!fileBase64 && !fileText) {
      return NextResponse.json(
        { error: "Berkas kisi-kisi tidak terkirim." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Kunci API Google Gemini belum diatur." },
        { status: 500 }
      );
    }

    const prompt = [
      `Anda adalah asisten evaluator kurikulum sekolah di Indonesia.`,
      `Bacalah dokumen KISI-KISI PENULISAN SOAL berikut (${fileName || "kisi-kisi"}) dengan sangat teliti.`,
      `Ekstrak seluruh informasi yang ada ke dalam JSON valid tanpa pembungkus blok kode markdown.`,
      ``,
      `Aturan pemetaan field:`,
      `- "fase": Fase / Kelas kurikulum (contoh: "Fase D / VII", "Fase E / X", "Fase C / V"). Kosongkan "" jika tidak tercantum.`,
      `- "kelas": Nama atau tingkat kelas (contoh: "VII A", "VII", "X"). Kosongkan "" jika tidak tercantum.`,
      `- "mapel": Mata pelajaran (contoh: "Matematika", "Bahasa Indonesia"). Kosongkan "" jika tidak tercantum.`,
      `- "kompetensiDasar": Rangkuman lengkap Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP), Kompetensi Dasar, dan topik/materi pokok yang tercantum di kisi-kisi.`,
      `- "jenisUjian": Pilih yang paling cocok dari [${JENIS_UJIAN_VALID.map((v) => `"${v}"`).join(", ")}], atau "" jika tidak jelas.`,
      `- "tingkatKesulitan": Pilih yang paling cocok dari [${KESULITAN_VALID.map((v) => `"${v}"`).join(", ")}]. Jika ada campuran Mudah/Sedang/Sukar atau L1/L2/L3, pilih "Campuran (Proporsional)".`,
      `- "opsiPG": Pilih "A - E (5 Opsi)" jika kisi-kisi/jenjang SMA/SMK memakai 5 opsi, "A - D (4 Opsi)" jika 4 opsi, atau "" jika tidak diketahui.`,
      `- "jumlah": Hitung jumlah soal per tipe berdasarkan kisi-kisi: {"pg": angka, "bs": angka, "jodoh": angka, "isian": angka, "uraian": angka}. Perhatikan rentang nomor seperti "1-5" berarti 5 soal.`,
      `- "totalPoin": Total poin/skor/bobot seluruh soal. Jika tidak tertulis, jumlahkan poin tiap butir.`,
      `- "ringkasanKesukaran": Ringkasan sebaran tingkat kesukaran/level kognitif, contoh: "Mudah (L1): 5, Sedang (L2): 7, Sukar (L3): 3".`,
      `- "catatanTambahan": Catatan khusus dari kisi-kisi (misal aturan penskoran, alokasi waktu, konteks soal, atau ketentuan khusus lainnya).`,
      `- "butir": Array daftar baris/butir kisi-kisi dengan format tiap elemen:`,
      `  {`,
      `    "nomorSoal": "1" atau "1-2",`,
      `    "tipeSoal": salah satu dari "PG" | "BS" | "JODOHKAN" | "ISIAN" | "URAIAN",`,
      `    "materi": "Materi/topik pada baris tersebut",`,
      `    "indikator": "Indikator soal / CP / TP pada baris tersebut",`,
      `    "tingkatKesukaran": "Mudah / Sedang / Sukar / L1 / L2 / L3 / C1-C6 sesuai kisi-kisi",`,
      `    "poin": angka bobot/skor untuk soal tersebut (jika rentang nomor, tuliskan poin per soal; default 1 untuk PG/BS, 2 untuk Isian/Jodohkan, 5 untuk Uraian jika tidak tertulis)`,
      `  }`,
      ``,
      `Balas HANYA dengan JSON valid sesuai skema di atas.`,
    ].join("\n");

    const parts: any[] = [{ text: prompt }];
    if (fileText) {
      parts.push({ text: `\n--- ISI KISI-KISI ---\n${fileText}` });
    } else if (fileBase64) {
      parts.push({
        inline_data: {
          mime_type: mimeType || "application/pdf",
          data: fileBase64,
        },
      });
    }

    const respons = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_KISI}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    if (!respons.ok) {
      const detail = await respons.text();
      console.error("Gagal membaca kisi-kisi:", respons.status, detail);
      return NextResponse.json(
        { error: "Gagal memproses file kisi-kisi. Pastikan format file PDF, gambar, CSV, atau teks terbaca jelas." },
        { status: 502 }
      );
    }

    const data = await respons.json();
    const teks: string =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") || "";

    let hasil: any;
    try {
      hasil = JSON.parse(teks.replace(/^```(?:json)?\s*|\s*```$/g, "").trim());
    } catch {
      return NextResponse.json(
        { error: "Isi kisi-kisi tidak dapat diurai. Coba unggah file yang lebih jelas." },
        { status: 422 }
      );
    }

    const perkiraanToken = Math.round((prompt.length + teks.length) / 4) + 800;
    await userRef.update({ aiTokens: FieldValue.increment(-perkiraanToken) });
    await catatPemakaianTokenAi(perkiraanToken);

    const butir = Array.isArray(hasil.butir)
      ? hasil.butir.map((b: any, idx: number) => ({
          nomorSoal: String(b.nomorSoal ?? idx + 1),
          tipeSoal: ["PG", "BS", "JODOHKAN", "ISIAN", "URAIAN"].includes(
            String(b.tipeSoal || "").toUpperCase()
          )
            ? String(b.tipeSoal).toUpperCase()
            : "PG",
          materi: String(b.materi || ""),
          indikator: String(b.indikator || ""),
          tingkatKesukaran: String(b.tingkatKesukaran || "Sedang"),
          poin: Number(b.poin) > 0 ? Number(b.poin) : 1,
        }))
      : [];

    const jumlah = {
      pg: Math.max(0, Number(hasil.jumlah?.pg) || 0),
      bs: Math.max(0, Number(hasil.jumlah?.bs) || 0),
      jodoh: Math.max(0, Number(hasil.jumlah?.jodoh) || 0),
      isian: Math.max(0, Number(hasil.jumlah?.isian) || 0),
      uraian: Math.max(0, Number(hasil.jumlah?.uraian) || 0),
    };

    return NextResponse.json({
      fase: String(hasil.fase || ""),
      kelas: String(hasil.kelas || ""),
      mapel: String(hasil.mapel || ""),
      kompetensiDasar: String(hasil.kompetensiDasar || ""),
      jenisUjian: JENIS_UJIAN_VALID.includes(hasil.jenisUjian) ? hasil.jenisUjian : "",
      tingkatKesulitan: KESULITAN_VALID.includes(hasil.tingkatKesulitan)
        ? hasil.tingkatKesulitan
        : "Campuran (Proporsional)",
      opsiPG: OPSI_PG_VALID.includes(hasil.opsiPG) ? hasil.opsiPG : "",
      jumlah,
      totalPoin:
        Number(hasil.totalPoin) > 0
          ? Number(hasil.totalPoin)
          : butir.reduce((acc: number, item: any) => acc + item.poin, 0),
      ringkasanKesukaran: String(hasil.ringkasanKesukaran || ""),
      catatanTambahan: String(hasil.catatanTambahan || ""),
      butir,
    });
  } catch (error: any) {
    console.error("Kesalahan API baca-kisi-kisi:", error);
    return NextResponse.json(
      { error: error.message || "Terjadi kesalahan saat membaca kisi-kisi." },
      { status: 500 }
    );
  }
}
