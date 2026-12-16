import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { normalisasiEmail } from "@/lib/cbtTypes";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const emailLower = normalisasiEmail(body?.email);

    if (!emailLower || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
      return NextResponse.json(
        { error: "Masukkan alamat email yang valid." },
        { status: 400 }
      );
    }

    const [wlSnap, cfgSnap] = await Promise.all([
      adminDb.collection("cbt_whitelist").doc(emailLower).get(),
      adminDb.collection("cbt_pengaturan").doc("umum").get().catch(() => null),
    ]);

    const cfg = cfgSnap?.exists ? cfgSnap.data() : {};
    const kontakPanitia = String(cfg?.kontakPanitia || "");
    const emailPanitia = String(cfg?.emailPanitia || "");

    if (!wlSnap.exists) {
      return NextResponse.json({
        terdaftar: false,
        kontakPanitia,
        emailPanitia,
      });
    }

    const data = wlSnap.data() || {};
    return NextResponse.json({
      terdaftar: true,
      nama: String(data.nama || ""),
      sudahDaftar: Boolean(data.sudahDaftar),
      kontakPanitia,
      emailPanitia,
    });
  } catch (error) {
    console.error("Error /api/cbt/cek-email:", error);
    return NextResponse.json(
      { error: "Gagal memeriksa email. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
