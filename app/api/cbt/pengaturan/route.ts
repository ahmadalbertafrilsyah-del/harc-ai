import { NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { PENGATURAN_UMUM_CBT_DEFAULT } from "@/lib/cbtTypes";

/** Pengaturan publik CBT (pengumuman, kontak panitia, tautan formulir). */
export async function GET() {
  try {
    const snap = await adminDb.collection("cbt_pengaturan").doc("umum").get();
    const d = snap.exists ? snap.data() || {} : {};
    return NextResponse.json({
      pengumuman: String(d.pengumuman || PENGATURAN_UMUM_CBT_DEFAULT.pengumuman),
      kontakPanitia: String(d.kontakPanitia || PENGATURAN_UMUM_CBT_DEFAULT.kontakPanitia),
      emailPanitia: String(d.emailPanitia || PENGATURAN_UMUM_CBT_DEFAULT.emailPanitia),
      tautanFormulir: String(d.tautanFormulir || PENGATURAN_UMUM_CBT_DEFAULT.tautanFormulir),
      batasPelanggaranDefault:
        Number(d.batasPelanggaranDefault) ||
        PENGATURAN_UMUM_CBT_DEFAULT.batasPelanggaranDefault,
    });
  } catch (error) {
    console.error("Error GET /api/cbt/pengaturan:", error);
    return NextResponse.json(PENGATURAN_UMUM_CBT_DEFAULT);
  }
}
