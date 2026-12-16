import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiPesertaCbt } from "@/lib/cbtServerAuth";

/**
 * Menyimpan/memperbarui data diri peserta CBT:
 * - NISN (wajib, angka)
 * - Asal lembaga/instansi (wajib)
 * - Nama lengkap (opsional edit)
 * - Foto profil URL (opsional)
 */
export async function POST(req: Request) {
  try {
    const auth = await verifikasiPesertaCbt(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const nisn = String(body?.nisn || "").replace(/\D/g, "").slice(0, 20);
    const asalLembaga = String(body?.asalLembaga || "").trim().slice(0, 140);
    const nama = String(body?.nama || auth.peserta.nama || "").trim().slice(0, 120);
    const fotoUrl = String(body?.fotoUrl || "").trim();

    if (nisn.length < 4) {
      return NextResponse.json(
        { error: "NISN wajib diisi berupa angka (minimal 4 digit)." },
        { status: 400 }
      );
    }

    if (asalLembaga.length < 2) {
      return NextResponse.json(
        { error: "Asal lembaga / instansi wajib diisi." },
        { status: 400 }
      );
    }

    if (nama.length < 2) {
      return NextResponse.json(
        { error: "Nama lengkap minimal 2 karakter." },
        { status: 400 }
      );
    }

    // Batasi ukuran data URL bila tidak memakai Cloudinary
    if (fotoUrl && fotoUrl.length > 350_000) {
      return NextResponse.json(
        { error: "Ukuran foto terlalu besar. Gunakan foto di bawah 250 KB." },
        { status: 400 }
      );
    }

    await adminDb.collection("cbt_peserta").doc(auth.uid).update({
      nama,
      nisn,
      asalLembaga,
      ...(body?.fotoUrl !== undefined ? { fotoUrl } : {}),
      diperbaruiPada: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      ok: true,
      profil: { nama, nisn, asalLembaga, fotoUrl },
    });
  } catch (error) {
    console.error("Error /api/cbt/profil:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data diri peserta." },
      { status: 500 }
    );
  }
}
