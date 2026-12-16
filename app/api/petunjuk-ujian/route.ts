import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { catatPemakaianTokenAi } from "@/lib/catatTokenAi";
import { FieldValue } from "firebase-admin/firestore";

/**
 * Petunjuk (scaffolding) untuk siswa saat ujian berlangsung.
 *
 * Memvalidasi sesi siswa, memeriksa izin bantuan AI pada ujian (bila ujianId
 * dikirim), serta memeriksa dan memotong saldo token AI milik akun siswa.
 * Prompt dikunci agar AI HANYA memberi petunjuk, bukan jawaban.
 */
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Akses ditolak. Silakan login ulang." }, { status: 401 });
    }
    let decodedToken;
    try {
      decodedToken = await adminAuth.verifyIdToken(authHeader.split("Bearer ")[1]);
    } catch {
      return NextResponse.json({ error: "Sesi tidak valid. Silakan login ulang." }, { status: 401 });
    }

    const userId = decodedToken.uid;
    const userRef = adminDb.collection("users").doc(userId);
    const userDoc = await userRef.get();
    if (!userDoc.exists) {
      return NextResponse.json({ error: "Data pengguna tidak ditemukan." }, { status: 404 });
    }

    const currentTokens = userDoc.data()?.aiTokens || 0;
    if (currentTokens <= 0) {
      return NextResponse.json(
        { error: "Saldo token AI Anda habis. Silakan isi ulang token terlebih dahulu." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { soal, model = "gemini-2.5-flash", ujianId } = body;

    if (ujianId) {
      try {
        const ujianSnap = await adminDb.collection("bank_soal").doc(String(ujianId)).get();
        if (ujianSnap.exists && ujianSnap.data()?.pengaturan?.izinkanBantuanAI === false) {
          return NextResponse.json(
            { error: "Guru menonaktifkan bantuan AI untuk ujian ini." },
            { status: 403 }
          );
        }
      } catch { /* abaikan jika gagal cek dokumen ujian */ }
    }

    const modelBersih = String(model || "gemini-2.5-flash").split("=")[0].trim() || "gemini-2.5-flash";

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Kunci API Google Gemini belum diatur di sistem." }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const gemini = genAI.getGenerativeModel({ model: modelBersih });

    const instruksi =
      "Anda tutor pendamping siswa saat ujian sedang berlangsung. ATURAN MUTLAK: DILARANG menyebutkan jawaban akhir, " +
      "opsi yang benar, hasil numerik akhir, atau pasangan yang tepat. Berikan HANYA SATU petunjuk konseptual singkat " +
      "(maksimal 2 kalimat, Bahasa Indonesia baku) yang menuntun cara berpikir siswa agar tetap mengerjakan mandiri. " +
      "Langsung tulis petunjuknya tanpa kalimat pembuka atau sapaan.";
    const prompt =
      `${instruksi}\n\n[SOAL]\nTipe: ${soal?.tipe || "-"}\n` +
      `Pertanyaan: ${String(soal?.pertanyaan || "").replace(/<svg[\s\S]*?<\/svg>/gi, "[gambar ilustrasi]")}` +
      (soal?.opsi?.length ? `\nOpsi: ${soal.opsi.map((o: any) => `${o.id}. ${o.teks}`).join("; ")}` : "");

    const result = await gemini.generateContent(prompt);
    const teks = result.response.text();
    if (!teks) {
      return NextResponse.json({ error: "Mesin AI tidak mengembalikan teks apa pun." }, { status: 500 });
    }

    const est = Math.round((prompt.length + teks.length) / 4);
    await userRef.update({ aiTokens: FieldValue.increment(-est) });
    await catatPemakaianTokenAi(est);

    return NextResponse.json({
      petunjuk: teks,
      tokenDipakai: est,
      sisaToken: Math.max(0, currentTokens - est),
    });
  } catch (error: any) {
    console.error("Kesalahan Petunjuk Ujian:", error);
    return NextResponse.json({ error: error.message || "Terjadi kesalahan internal." }, { status: 500 });
  }
}
