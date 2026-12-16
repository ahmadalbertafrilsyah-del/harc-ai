import {
  GoogleGenerativeAI,
  GoogleGenerativeAIAbortError,
  GoogleGenerativeAIFetchError,
  FinishReason,
} from "@google/generative-ai";
import { NextResponse } from "next/server";
// Impor Firebase Admin SDK (Sesuaikan path file dengan struktur proyek Anda)
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { catatPemakaianTokenAi } from "@/lib/catatTokenAi";
import { FieldValue } from "firebase-admin/firestore";

export const maxDuration = 120;

const AI_REQUEST_TIMEOUT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 16_384;

export async function POST(req: Request) {
  try {
    // 1. TANGKAP DAN VALIDASI TOKEN DARI FRONTEND
    const authHeader = req.headers.get("Authorization");
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Akses Ditolak. Token Autentikasi tidak ditemukan." }, 
        { status: 401 }
      );
    }

    const idToken = authHeader.split("Bearer ")[1];
    let decodedToken;
    
    try {
      // Verifikasi token menggunakan Firebase Admin
      decodedToken = await adminAuth.verifyIdToken(idToken);
    } catch {
      return NextResponse.json(
        { error: "Sesi tidak valid atau telah kedaluwarsa. Silakan login ulang." }, 
        { status: 401 }
      );
    }

    const userId = decodedToken.uid;

    // 2. CEK SALDO TOKEN PENGGUNA DI DATABASE BACKEND
    const userRef = adminDb.collection("users").doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      return NextResponse.json({ error: "Data pengguna tidak ditemukan." }, { status: 404 });
    }

    const userData = userDoc.data();
    const currentTokens = userData?.aiTokens || 0;

    if (currentTokens <= 0) {
      return NextResponse.json(
        { error: "Saldo token AI habis. Silakan hubungi Administrator." }, 
        { status: 403 }
      );
    }

    // 3. PROSES BODY REQUEST & INISIALISASI GEMINI
    const body = await req.json();
    const messages = body?.messages;
    if (
      !Array.isArray(messages) ||
      messages.length === 0 ||
      !messages.every(
        (message) =>
          message &&
          typeof message.role === "string" &&
          typeof message.content === "string"
      )
    ) {
      return NextResponse.json(
        { error: "Pesan AI tidak valid. Silakan kirim ulang permintaan Anda." },
        { status: 400 }
      );
    }

    const model =
      typeof body.model === "string" && body.model.trim()
        ? body.model.trim()
        : "gemini-2.5-flash";

    const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    
    if (!apiKey) {
      console.error("API Key tidak ditemukan.");
      return NextResponse.json(
        { error: "Kunci API Google Gemini belum diatur di sistem." }, 
        { status: 500 }
      );
    }

    // Memisahkan Instruksi Sistem dan Pesan Pengguna
    const systemMsg = messages.find((m: any) => m.role === "system")?.content || "";
    const userMsgs = messages.filter((m: any) => m.role !== "system");
    const promptText = userMsgs.map((m: any) => m.content).join("\n\n");

    const genAI = new GoogleGenerativeAI(apiKey);
    const gemini = genAI.getGenerativeModel({
      model,
      ...(systemMsg ? { systemInstruction: systemMsg } : {}),
      generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS },
    }, { timeout: AI_REQUEST_TIMEOUT_MS });

    // 4. MENGIRIM KE GOOGLE GEMINI
    const result = await gemini.generateContent(promptText);
    if (result.response.candidates?.[0]?.finishReason === FinishReason.MAX_TOKENS) {
      return NextResponse.json(
        { error: "Hasil AI terlalu panjang untuk satu permintaan. Kurangi jumlah soal lalu coba lagi." },
        { status: 422 }
      );
    }

    const responseText = result.response.text();

    if (!responseText) {
      return NextResponse.json(
        { error: "Mesin AI tidak mengembalikan teks apa pun." },
        { status: 500 }
      );
    }

    // 5. HITUNG DAN POTONG TOKEN LANGSUNG DI BACKEND
    // Estimasi kasar: 1 token ~ 4 karakter
    const estimatedTokensUsed = Math.round((systemMsg.length + promptText.length + responseText.length) / 4);

    // Amankan database dengan memotong kuota langsung dari server
    await userRef.update({
      aiTokens: FieldValue.increment(-estimatedTokensUsed)
    });
    await catatPemakaianTokenAi(estimatedTokensUsed);

    // 6. KEMBALIKAN RESPONS KE FRONTEND
    return NextResponse.json({
      choices: [
        {
          message: {
            role: "assistant",
            content: responseText
          }
        }
      ],
      usage: {
        total_tokens: estimatedTokensUsed,
        sisa_token: currentTokens - estimatedTokensUsed // Informasi tambahan untuk UI
      }
    });

  } catch (error: unknown) {
    console.error("Kesalahan API Route:", error);

    if (error instanceof GoogleGenerativeAIAbortError) {
      return NextResponse.json(
        { error: "Layanan AI terlalu lama merespons. Silakan coba lagi dalam beberapa saat." },
        { status: 504 }
      );
    }

    if (error instanceof GoogleGenerativeAIFetchError) {
      const status = error.status === 429 ? 429 : 502;
      return NextResponse.json(
        {
          error:
            status === 429
              ? "Layanan AI sedang membatasi permintaan. Silakan tunggu sebentar lalu coba lagi."
              : "Layanan AI sedang tidak tersedia. Silakan coba lagi dalam beberapa saat.",
        },
        { status }
      );
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan internal saat memproses AI.",
      },
      { status: 500 }
    );
  }
}