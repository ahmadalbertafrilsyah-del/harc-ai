import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { normalisasiEmail } from "@/lib/cbtTypes";

/**
 * Pendaftaran peserta CBT di sisi server (Admin SDK) dengan verifikasi kode OTP email.
 * Mendukung pendaftaran mandiri siswa (Nama, Email, Password + OTP) sekaligus
 * tetap otomatis menautkan kelas jika email peserta ada di cbt_whitelist.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const emailLower = normalisasiEmail(body?.email);
    const nama = String(body?.nama || "").trim();
    const password = String(body?.password || "");
    const otpInput = String(body?.otp || "").replace(/\D/g, "").slice(0, 6);

    if (!emailLower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
      return NextResponse.json(
        { error: "Alamat email tidak valid." },
        { status: 400 }
      );
    }

    if (nama.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }

    const sandiKuat =
      password.length >= 12 &&
      /\d/.test(password) &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password);

    if (!sandiKuat) {
      return NextResponse.json(
        {
          error:
            "Kata sandi minimal 12 karakter serta mengandung angka, huruf besar, dan huruf kecil.",
        },
        { status: 400 }
      );
    }

    if (otpInput.length !== 6) {
      return NextResponse.json(
        { error: "Masukkan 6 angka kode OTP yang dikirim ke emailmu." },
        { status: 400 }
      );
    }

    // 1. Verifikasi OTP dari cbt_otp/{emailLower}
    const otpRef = adminDb.collection("cbt_otp").doc(emailLower);
    const otpSnap = await otpRef.get();
    if (!otpSnap.exists) {
      return NextResponse.json(
        { error: "Kode OTP belum diminta atau sudah kedaluwarsa. Silakan kirim ulang kode OTP." },
        { status: 400 }
      );
    }

    const otpData = otpSnap.data() || {};
    if (Date.now() > Number(otpData.expiresAtMs || 0)) {
      await otpRef.delete().catch(() => {});
      return NextResponse.json(
        { error: "Kode OTP sudah kedaluwarsa (lebih dari 10 menit). Silakan kirim ulang kode baru." },
        { status: 400 }
      );
    }

    if (Number(otpData.percobaan || 0) >= 5) {
      await otpRef.delete().catch(() => {});
      return NextResponse.json(
        { error: "Terlalu banyak percobaan OTP salah. Silakan minta kode OTP baru." },
        { status: 429 }
      );
    }

    if (String(otpData.kode || "") !== otpInput) {
      await otpRef.update({ percobaan: FieldValue.increment(1) }).catch(() => {});
      return NextResponse.json(
        { error: "Kode OTP tidak sesuai. Periksa kembali angka di kotak masuk emailmu." },
        { status: 400 }
      );
    }

    // 2. Cek apakah sudah ada dokumen peserta CBT
    const pesertaAda = await adminDb
      .collection("cbt_peserta")
      .where("email", "==", emailLower)
      .limit(1)
      .get();

    if (!pesertaAda.empty) {
      await otpRef.delete().catch(() => {});
      return NextResponse.json(
        {
          error:
            "Email ini sudah memiliki akun CBT. Silakan masuk memakai kata sandi atau akun Google.",
        },
        { status: 409 }
      );
    }

    // 3. Buat atau tautkan akun di Firebase Auth via Admin SDK (emailVerified: true agar Google Sign-In lancar)
    let uid: string;
    try {
      const created = await adminAuth.createUser({
        email: emailLower,
        password,
        displayName: nama,
        emailVerified: true,
      });
      uid = created.uid;
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code || "")
          : "";
      if (code === "auth/email-already-exists") {
        // Jika akun Auth sudah ada (mis. pernah daftar portal), perbarui password/verifikasi atau pakai UID-nya
        try {
          const existingAuth = await adminAuth.getUserByEmail(emailLower);
          uid = existingAuth.uid;
          await adminAuth.updateUser(uid, {
            password,
            displayName: nama,
            emailVerified: true,
          });
        } catch {
          return NextResponse.json(
            {
              error:
                "Email ini sudah terdaftar di sistem. Silakan masuk atau gunakan Lupa kata sandi.",
            },
            { status: 409 }
          );
        }
      } else if (code === "auth/invalid-password") {
        return NextResponse.json(
          { error: "Kata sandi tidak memenuhi ketentuan minimal 8 karakter." },
          { status: 400 }
        );
      } else {
        console.error("Error createUser CBT:", err);
        return NextResponse.json(
          { error: "Gagal membuat akun peserta. Silakan coba lagi." },
          { status: 500 }
        );
      }
    }

    // 4. Cek opsional cbt_whitelist (jika email ada di daftar Google Formulir, otomatis gabungkan kelasnya)
    const wlRef = adminDb.collection("cbt_whitelist").doc(emailLower);
    const wlSnap = await wlRef.get();
    const wlData = wlSnap.exists ? wlSnap.data() || {} : null;
    const kelasAwal: string[] =
      wlData && Array.isArray(wlData.kelasIds)
        ? wlData.kelasIds.map(String).filter(Boolean)
        : [];

    const batch = adminDb.batch();
    batch.set(adminDb.collection("cbt_peserta").doc(uid), {
      nama,
      email: emailLower,
      peran: "peserta_cbt",
      aktif: true,
      kelasIds: kelasAwal,
      dibuatPada: FieldValue.serverTimestamp(),
    });

    if (wlSnap.exists) {
      batch.update(wlRef, {
        sudahDaftar: true,
        uid,
        namaTerdaftar: nama,
        terdaftarPada: FieldValue.serverTimestamp(),
      });
    }

    for (const kelasId of kelasAwal) {
      const kelasRef = adminDb.collection("cbt_kelas").doc(kelasId);
      const kelasSnap = await kelasRef.get();
      if (kelasSnap.exists) {
        const pesertaSaatIni = Array.isArray(kelasSnap.data()?.peserta)
          ? kelasSnap.data()?.peserta
          : [];
        if (!pesertaSaatIni.includes(uid)) {
          batch.update(kelasRef, {
            peserta: FieldValue.arrayUnion(uid),
            jumlahPeserta: FieldValue.increment(1),
          });
        }
      }
    }

    // Hapus OTP setelah berhasil dipakai
    batch.delete(otpRef);
    await batch.commit();

    const customToken = await adminAuth.createCustomToken(uid, {
      peran: "peserta_cbt",
    });

    return NextResponse.json({
      ok: true,
      uid,
      customToken,
    });
  } catch (error) {
    console.error("Error /api/cbt/daftar:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat mendaftar. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
