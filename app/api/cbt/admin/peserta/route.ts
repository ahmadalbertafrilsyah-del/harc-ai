import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { verifikasiAdmin } from "@/lib/cbtServerAuth";
import { normalisasiEmail } from "@/lib/cbtTypes";

export async function POST(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "reset_sandi") {
      const email = normalisasiEmail(body?.email);
      if (!email) {
        return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
      }
      const link = await adminAuth.generatePasswordResetLink(email);
      return NextResponse.json({ ok: true, link });
    }

    if (action === "toggle_aktif") {
      const uid = String(body?.uid || "").trim();
      const aktif = Boolean(body?.aktif);
      if (!uid) {
        return NextResponse.json({ error: "UID peserta tidak valid." }, { status: 400 });
      }
      await Promise.all([
        adminDb.collection("cbt_peserta").doc(uid).update({ aktif }),
        adminAuth.updateUser(uid, { disabled: !aktif }),
      ]);
      return NextResponse.json({ ok: true, aktif });
    }

    if (action === "keluarkan_kelas") {
      const uid = String(body?.uid || "").trim();
      const kelasId = String(body?.kelasId || "").trim();
      if (!uid || !kelasId) {
        return NextResponse.json({ error: "Parameter tidak lengkap." }, { status: 400 });
      }
      await adminDb.runTransaction(async (tx) => {
        const kRef = adminDb.collection("cbt_kelas").doc(kelasId);
        const pRef = adminDb.collection("cbt_peserta").doc(uid);
        const kSnap = await tx.get(kRef);
        const peserta: string[] = Array.isArray(kSnap.data()?.peserta)
          ? kSnap.data()?.peserta.filter((id: string) => id !== uid)
          : [];
        tx.update(kRef, {
          peserta,
          jumlahPeserta: peserta.length,
        });
        tx.update(pRef, {
          kelasIds: FieldValue.arrayRemove(kelasId),
        });
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Error /api/cbt/admin/peserta:", error);
    return NextResponse.json(
      { error: "Gagal memproses aksi peserta." },
      { status: 500 }
    );
  }
}
