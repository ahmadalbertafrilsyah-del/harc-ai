import { NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { normalisasiEmail } from "@/lib/cbtTypes";

/**
 * Memverifikasi login Google untuk peserta CBT.
 * Hanya mengizinkan akun Google yang emailnya SUDAH terdaftar di cbt_peserta.
 */
export async function POST(req: Request) {
  try {
    const header = req.headers.get("authorization") || req.headers.get("Authorization");
    if (!header || !header.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Token Google tidak ditemukan." },
        { status: 401 }
      );
    }

    let decoded;
    try {
      decoded = await adminAuth.verifyIdToken(header.slice(7).trim());
    } catch {
      return NextResponse.json(
        { error: "Sesi Google tidak valid. Silakan coba lagi." },
        { status: 401 }
      );
    }

    const uid = decoded.uid;
    const emailLower = normalisasiEmail(decoded.email || "");

    // 1. Cek langsung berdasarkan UID
    const byUidSnap = await adminDb.collection("cbt_peserta").doc(uid).get();
    if (byUidSnap.exists) {
      const data = byUidSnap.data() || {};
      if (data.aktif === false) {
        return NextResponse.json(
          { error: "Akun peserta ini sedang dinonaktifkan oleh panitia." },
          { status: 403 }
        );
      }
      return NextResponse.json({ ok: true, uid, email: emailLower });
    }

    // 2. Cadangan: cek berdasarkan email jika dokumen cbt_peserta sudah dibuat sebelumnya
    if (emailLower) {
      const byEmail = await adminDb
        .collection("cbt_peserta")
        .where("email", "==", emailLower)
        .limit(1)
        .get();

      if (!byEmail.empty) {
        const docLama = byEmail.docs[0];
        const dataLama = docLama.data() || {};
        if (dataLama.aktif === false) {
          return NextResponse.json(
            { error: "Akun peserta ini sedang dinonaktifkan oleh panitia." },
            { status: 403 }
          );
        }
        // Salin profil ke UID aktif agar Firestore rules (request.auth.uid == uid) langsung cocok
        await adminDb.collection("cbt_peserta").doc(uid).set(dataLama, { merge: true });
        return NextResponse.json({ ok: true, uid, email: emailLower });
      }
    }

    return NextResponse.json(
      {
        error: `Akun Google ${emailLower || ""} belum terdaftar sebagai peserta CBT. Silakan daftar akun terlebih dahulu.`,
        belumTerdaftar: true,
        email: emailLower,
      },
      { status: 404 }
    );
  } catch (error) {
    console.error("Error /api/cbt/masuk-google:", error);
    return NextResponse.json(
      { error: "Gagal memverifikasi akun Google. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
