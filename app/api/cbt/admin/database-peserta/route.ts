import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiAdmin } from "@/lib/cbtServerAuth";
import { normalisasiEmail } from "@/lib/cbtTypes";

export async function GET(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const kelasId = String(searchParams.get("kelasId") || "").trim();
    if (!kelasId) {
      return NextResponse.json({ error: "kelasId wajib diisi." }, { status: 400 });
    }

    const snap = await adminDb
      .collection("cbt_kelas")
      .doc(kelasId)
      .collection("database_peserta")
      .get();

    const rows = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: Record<string, unknown>, b: Record<string, unknown>) =>
        String(a.nama || "").localeCompare(String(b.nama || ""), "id")
      );

    return NextResponse.json({ ok: true, data: rows });
  } catch (error) {
    console.error("Error GET /api/cbt/admin/database-peserta:", error);
    return NextResponse.json(
      { error: "Gagal memuat database peserta kelas." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const kelasId = String(body?.kelasId || "").trim();
    if (!kelasId) {
      return NextResponse.json({ error: "kelasId wajib diisi." }, { status: 400 });
    }

    const rawItems: Array<{ nama?: unknown; nisn?: unknown; email?: unknown }> =
      Array.isArray(body?.items)
        ? body.items
        : [{ nama: body?.nama, nisn: body?.nisn, email: body?.email }];

    const validItems = rawItems
      .map((item) => ({
        nama: String(item?.nama || "").trim(),
        nisn: String(item?.nisn || "")
          .replace(/\D/g, "")
          .slice(0, 20),
        email: normalisasiEmail(String(item?.email || "")),
      }))
      .filter((item) => item.nama.length >= 2 && item.nisn.length >= 4);

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Nama lengkap (min. 2 huruf) dan NISN (min. 4 angka) wajib diisi." },
        { status: 400 }
      );
    }

    const colRef = adminDb
      .collection("cbt_kelas")
      .doc(kelasId)
      .collection("database_peserta");

    for (let i = 0; i < validItems.length; i += 400) {
      const chunk = validItems.slice(i, i + 400);
      const batch = adminDb.batch();
      chunk.forEach((item) => {
        batch.set(
          colRef.doc(item.nisn),
          {
            nama: item.nama,
            nisn: item.nisn,
            email: item.email,
            sudahGabung: false,
            uid: null,
            diimporPada: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      });
      await batch.commit();
    }

    return NextResponse.json({ ok: true, jumlah: validItems.length });
  } catch (error) {
    console.error("Error POST /api/cbt/admin/database-peserta:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data peserta ke kelas." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const kelasId = String(body?.kelasId || "").trim();
    const nisn = String(body?.nisn || "").trim();
    if (!kelasId || !nisn) {
      return NextResponse.json(
        { error: "kelasId dan nisn wajib diisi." },
        { status: 400 }
      );
    }

    await adminDb
      .collection("cbt_kelas")
      .doc(kelasId)
      .collection("database_peserta")
      .doc(nisn)
      .delete();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error DELETE /api/cbt/admin/database-peserta:", error);
    return NextResponse.json(
      { error: "Gagal menghapus peserta dari database kelas." },
      { status: 500 }
    );
  }
}
