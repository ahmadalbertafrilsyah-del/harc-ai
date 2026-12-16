import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiPesertaCbt } from "@/lib/cbtServerAuth";
import { bersihkanKodeKelas } from "@/lib/cbtTypes";

/**
 * Bergabung ke kelas CBT memakai kode 6 karakter + verifikasi NISN pada database peserta kelas.
 */
export async function POST(req: Request) {
  try {
    const auth = await verifikasiPesertaCbt(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const kode = bersihkanKodeKelas(body?.kode, 6);

    if (kode.length !== 6) {
      return NextResponse.json(
        { error: "Kode kelas harus terdiri dari 6 huruf atau angka." },
        { status: 400 }
      );
    }

    // Ambil data profil peserta terbaru (wajib punya NISN & Asal Lembaga)
    const pesertaSnap = await adminDb.collection("cbt_peserta").doc(auth.uid).get();
    const pesertaData = pesertaSnap.data() || {};
    const nisn = String(body?.nisn || pesertaData.nisn || "").replace(/\D/g, "");
    const asalLembaga = String(pesertaData.asalLembaga || "").trim();

    if (!nisn || !asalLembaga) {
      return NextResponse.json(
        {
          error:
            "Lengkapi data diri (NISN dan Asal Lembaga/Instansi) terlebih dahulu sebelum bergabung ke kelas.",
        },
        { status: 400 }
      );
    }

    const kelasQuery = await adminDb
      .collection("cbt_kelas")
      .where("kode", "==", kode)
      .limit(1)
      .get();

    if (kelasQuery.empty) {
      return NextResponse.json(
        { error: "Kode kelas tidak ditemukan. Periksa kembali kode dari panitia." },
        { status: 404 }
      );
    }

    const kelasDoc = kelasQuery.docs[0];
    const kelasData = kelasDoc.data() || {};
    const kelasId = kelasDoc.id;

    if (kelasData.aktif === false) {
      return NextResponse.json(
        { error: "Kelas ini sudah diarsipkan dan tidak menerima peserta baru." },
        { status: 403 }
      );
    }

    const sudahGabung =
      Array.isArray(kelasData.peserta) && kelasData.peserta.includes(auth.uid);

    if (sudahGabung) {
      return NextResponse.json({
        ok: true,
        sudahGabung: true,
        kelas: { id: kelasId, nama: kelasData.nama, kode: kelasData.kode },
      });
    }

    // Cek NISN pada subkoleksi cbt_kelas/{kelasId}/database_peserta
    const dbPesertaRef = adminDb
      .collection("cbt_kelas")
      .doc(kelasId)
      .collection("database_peserta")
      .doc(nisn);
    const dbPesertaSnap = await dbPesertaRef.get();

    if (!dbPesertaSnap.exists) {
      return NextResponse.json(
        {
          error: `NISN ${nisn} belum terdaftar pada database peserta kelas "${kelasData.nama || kode}". Hubungi panitia untuk memastikan NISN kamu sudah dimasukkan.`,
        },
        { status: 403 }
      );
    }

    await adminDb.runTransaction(async (tx) => {
      const kRef = adminDb.collection("cbt_kelas").doc(kelasId);
      const pRef = adminDb.collection("cbt_peserta").doc(auth.uid);
      const fresh = await tx.get(kRef);
      const pesertaSekarang: string[] = Array.isArray(fresh.data()?.peserta)
        ? fresh.data()?.peserta
        : [];
      if (!pesertaSekarang.includes(auth.uid)) {
        tx.update(kRef, {
          peserta: FieldValue.arrayUnion(auth.uid),
          jumlahPeserta: pesertaSekarang.length + 1,
        });
      }
      tx.update(pRef, {
        kelasIds: FieldValue.arrayUnion(kelasId),
      });
      tx.update(dbPesertaRef, {
        sudahGabung: true,
        uid: auth.uid,
        bergabungPada: FieldValue.serverTimestamp(),
      });
    });

    return NextResponse.json({
      ok: true,
      sudahGabung: false,
      kelas: { id: kelasId, nama: kelasData.nama, kode: kelasData.kode },
    });
  } catch (error) {
    console.error("Error /api/cbt/gabung:", error);
    return NextResponse.json(
      { error: "Gagal bergabung ke kelas. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
