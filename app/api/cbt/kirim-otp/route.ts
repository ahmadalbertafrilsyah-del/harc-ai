import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { normalisasiEmail } from "@/lib/cbtTypes";

function buatOtp6Digit(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Mengirim kode OTP 6 digit ke email peserta untuk verifikasi pendaftaran CBT.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const emailLower = normalisasiEmail(body?.email);
    const nama = String(body?.nama || "").trim();

    if (!emailLower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    if (nama.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }

    // Cek apakah email sudah terdaftar sebagai peserta CBT
    const existingPeserta = await adminDb
      .collection("cbt_peserta")
      .where("email", "==", emailLower)
      .limit(1)
      .get();

    if (!existingPeserta.empty) {
      return NextResponse.json(
        {
          error:
            "Email ini sudah terdaftar sebagai peserta CBT. Silakan langsung masuk menggunakan kata sandi atau akun Google.",
          sudahTerdaftar: true,
        },
        { status: 409 }
      );
    }

    // Rate-limit sederhana: tunggu minimal 45 detik sebelum kirim ulang
    const otpRef = adminDb.collection("cbt_otp").doc(emailLower);
    const otpLama = await otpRef.get();
    if (otpLama.exists) {
      const terakhirMs = Number(otpLama.data()?.terakhirKirimMs || 0);
      const selisihDetik = Math.floor((Date.now() - terakhirMs) / 1000);
      if (selisihDetik < 45) {
        return NextResponse.json(
          {
            error: `Tunggu ${45 - selisihDetik} detik sebelum meminta kode OTP baru.`,
          },
          { status: 429 }
        );
      }
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    if (!emailUser || !emailPass) {
      return NextResponse.json(
        { error: "Layanan pengiriman email OTP belum dikonfigurasi di server." },
        { status: 500 }
      );
    }

    const kodeOtp = buatOtp6Digit();
    const expiresAtMs = Date.now() + 10 * 60_000; // berlaku 10 menit

    await otpRef.set({
      email: emailLower,
      nama,
      kode: kodeOtp,
      expiresAtMs,
      percobaan: 0,
      terakhirKirimMs: Date.now(),
      dibuatPada: FieldValue.serverTimestamp(),
    });

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      requireTLS: true,
      auth: {
        user: emailUser,
        pass: emailPass,
      },
      family: 4,
    } as Record<string, unknown>);

    await transporter.sendMail({
      from: `"HARC-AI Mahatma Academy" <${emailUser}>`,
      to: emailLower,
      subject: "Kode OTP Pendaftaran CBT HARC-AI",
      html: `
        <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #15171C; max-width: 500px; margin: auto; background: #FFFDF8; border: 1px solid #D9D5CB; border-radius: 8px; overflow: hidden;">
          <div style="background-color: #15171C; padding: 20px 24px;">
            <div style="font-family: monospace; font-size: 11px; letter-spacing: 0.16em; color: #D98A98; text-transform: uppercase;">HARC.AI · CBT</div>
            <h2 style="color: #F4F2EC; margin: 6px 0 0; font-size: 20px;">Verifikasi Email Peserta</h2>
          </div>
          <div style="padding: 24px;">
            <p style="margin: 0 0 12px;">Halo, <strong>${nama.replace(/</g, "&lt;")}</strong>!</p>
            <p style="margin: 0 0 20px; color: #5E6470; font-size: 14px; line-height: 1.6;">
              Masukkan kode OTP 6 angka di bawah ini untuk menyelesaikan pendaftaran akun CBT HARC-AI:
            </p>
            <div style="background-color: #F4F2EC; border: 1.5px solid #15171C; padding: 18px; text-align: center; border-radius: 6px; margin: 20px 0;">
              <span style="font-family: monospace; font-size: 32px; font-weight: 700; letter-spacing: 10px; color: #15171C;">${kodeOtp}</span>
            </div>
            <p style="font-size: 12.5px; color: #5E6470; margin: 0;">
              Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.
            </p>
          </div>
        </div>
      `,
    });

    return NextResponse.json({
      ok: true,
      pesan: `Kode OTP 6 angka telah dikirim ke ${emailLower}.`,
    });
  } catch (error) {
    console.error("Error /api/cbt/kirim-otp:", error);
    return NextResponse.json(
      { error: "Gagal mengirim kode OTP ke email. Pastikan alamat email benar dan coba lagi." },
      { status: 500 }
    );
  }
}
