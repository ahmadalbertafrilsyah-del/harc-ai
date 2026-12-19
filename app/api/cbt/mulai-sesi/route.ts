import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiPesertaCbt } from "@/lib/cbtServerAuth";
import {
  acakStabil,
  PENGATURAN_UJIAN_DEFAULT,
  type PengaturanUjianCbt,
  type SoalPesertaCbt,
  type TipeSoalCbt,
} from "@/lib/cbtTypes";
import { wacanaBersih } from "@/lib/kisiKisi";

/**
 * Memulai atau melanjutkan sesi ujian CBT.
 * - Timer dihitung dari batasWaktuMs yang disimpan di server (tahan refresh).
 * - Hanya mengirim butir soal dari subkoleksi /soal (tanpa kunci & pembahasan).
 */
export async function POST(req: Request) {
  try {
    const auth = await verifikasiPesertaCbt(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const ujianId = String(body?.ujianId || "").trim();
    if (!ujianId) {
      return NextResponse.json({ error: "ID ujian tidak valid." }, { status: 400 });
    }

    const ujianRef = adminDb.collection("cbt_ujian").doc(ujianId);
    const ujianSnap = await ujianRef.get();
    if (!ujianSnap.exists) {
      return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    }

    const ujianData = ujianSnap.data() || {};
    const kelasId = String(ujianData.kelasId || "");
    const kelasSnap = kelasId
      ? await adminDb.collection("cbt_kelas").doc(kelasId).get()
      : null;

    if (!kelasSnap?.exists) {
      return NextResponse.json({ error: "Kelas ujian tidak ditemukan." }, { status: 404 });
    }

    const kelasData = kelasSnap.data() || {};
    const pesertaKelas: string[] = Array.isArray(kelasData.peserta)
      ? kelasData.peserta.map(String)
      : [];
    if (!pesertaKelas.includes(auth.uid)) {
      return NextResponse.json(
        { error: "Kamu belum tergabung pada kelas ujian ini." },
        { status: 403 }
      );
    }

    const pengaturan: PengaturanUjianCbt = {
      ...PENGATURAN_UJIAN_DEFAULT,
      ...(ujianData.pengaturan || {}),
    };

    const remidiDiizinkan: string[] = Array.isArray(ujianData.remidiDiizinkan)
      ? ujianData.remidiDiizinkan.map(String)
      : [];
    const remidiAktif = remidiDiizinkan.includes(auth.uid);

    const serverNowMs = Date.now();
    const mulaiMs = pengaturan.waktuMulai ? new Date(pengaturan.waktuMulai).getTime() : 0;
    const selesaiMs = pengaturan.waktuSelesai
      ? new Date(pengaturan.waktuSelesai).getTime()
      : 0;

    // Cek sesi berjalan terlebih dahulu agar refresh di tengah ujian tetap bisa lanjut
    const sesiId = `${ujianId}_${auth.uid}`;
    const sesiRef = adminDb.collection("cbt_sesi").doc(sesiId);
    const sesiSnap = await sesiRef.get();
    const sesiAda = sesiSnap.exists ? sesiSnap.data() : null;
    const sedangBerjalan = sesiAda && sesiAda.status === "berjalan";

    if (!sedangBerjalan) {
      if (!pengaturan.dibuka) {
        return NextResponse.json(
          { error: "Ujian ini belum dibuka oleh panitia." },
          { status: 403 }
        );
      }
      if (mulaiMs && serverNowMs < mulaiMs) {
        return NextResponse.json(
          { error: "Ujian ini belum memasuki jadwal mulai." },
          { status: 403 }
        );
      }
      if (selesaiMs && serverNowMs > selesaiMs && !remidiAktif) {
        return NextResponse.json(
          { error: "Jadwal pengerjaan ujian ini sudah berakhir." },
          { status: 403 }
        );
      }

      if (pengaturan.hanyaSekali && !remidiAktif) {
        const sudahJawab = await adminDb
          .collection("cbt_jawaban")
          .where("uid", "==", auth.uid)
          .where("ujianId", "==", ujianId)
          .limit(1)
          .get();
        if (!sudahJawab.empty) {
          return NextResponse.json(
            {
              error: "Kamu sudah menyelesaikan ujian ini.",
              sudahSelesai: true,
              jawabanId: sudahJawab.docs[0].id,
            },
            { status: 409 }
          );
        }
      }
    }

    // Buat sesi baru atau lanjutkan sesi yang berjalan
    let batasWaktuMs: number;
    let jawabanSementara: Record<string, unknown> = {};
    let raguSementara: Record<string, boolean> = {};
    let pelanggaran: Array<{ jenis: string; waktu: string }> = [];

    if (sedangBerjalan && sesiAda) {
      batasWaktuMs = Number(sesiAda.batasWaktuMs) || serverNowMs + pengaturan.waktuMenit * 60_000;
      jawabanSementara =
        sesiAda.jawabanSementara && typeof sesiAda.jawabanSementara === "object"
          ? sesiAda.jawabanSementara
          : {};
      raguSementara =
        sesiAda.raguSementara && typeof sesiAda.raguSementara === "object"
          ? sesiAda.raguSementara
          : {};
      pelanggaran = Array.isArray(sesiAda.pelanggaran) ? sesiAda.pelanggaran : [];
    } else {
      const durasiMs = Math.max(1, Number(pengaturan.waktuMenit) || 60) * 60_000;
      batasWaktuMs = serverNowMs + durasiMs;
      // Jika ada waktuSelesai dan bukan remidi, batasi agar tidak melewati jadwal tutup
      if (selesaiMs && !remidiAktif && selesaiMs > serverNowMs && selesaiMs < batasWaktuMs) {
        batasWaktuMs = selesaiMs;
      }

      await sesiRef.set({
        uid: auth.uid,
        ujianId,
        kelasId,
        namaPeserta: auth.peserta.nama,
        emailPeserta: auth.email,
        mulaiPada: FieldValue.serverTimestamp(),
        batasWaktuMs,
        jawabanSementara: {},
        raguSementara: {},
        terakhirDisimpan: FieldValue.serverTimestamp(),
        status: "berjalan",
        pelanggaran: [],
      });
    }

    // Ambil daftar soal dari subkoleksi /soal (HANYA field aman tanpa kunci/pembahasan)
    const soalSnap = await ujianRef.collection("soal").orderBy("urutan", "asc").get();
    let soalList: SoalPesertaCbt[] = soalSnap.docs.map((d, idx) => {
      const s = d.data() || {};
      const tipe = (s.tipe || "PG") as TipeSoalCbt;
      let opsi = Array.isArray(s.opsi)
        ? s.opsi.map((o: { id?: string; teks?: string }) => ({
            id: String(o.id || ""),
            teks: String(o.teks || ""),
          }))
        : [];

      if (tipe === "PG" && pengaturan.acakOpsi && opsi.length > 1) {
        opsi = acakStabil(opsi, `${auth.uid}_${ujianId}_${d.id}_opsi`);
      }

      let pasanganKiri: string[] | undefined;
      let pasanganKanan: string[] | undefined;
      if (tipe === "Jodohkan") {
        pasanganKiri = Array.isArray(s.pasanganKiri)
          ? s.pasanganKiri.map(String)
          : [];
        const kananAsli = Array.isArray(s.pasanganKanan)
          ? s.pasanganKanan.map(String)
          : [];
        pasanganKanan = acakStabil(kananAsli, `${auth.uid}_${ujianId}_${d.id}_jodohkan`);
      }

      // Kisi-kisi adalah dokumen guru: jangan sampai ikut terkirim sebagai bacaan.
      const wacana = wacanaBersih(s.wacana);

      return {
        id: d.id,
        tipe,
        pertanyaan: String(s.pertanyaan || ""),
        ...(wacana ? { wacana } : {}),
        ...(opsi.length ? { opsi } : {}),
        ...(pasanganKiri ? { pasanganKiri } : {}),
        ...(pasanganKanan ? { pasanganKanan } : {}),
        urutan: Number(s.urutan ?? idx + 1),
        bobot: Number(s.bobot || 1),
      };
    });

    if (pengaturan.acakSoal && soalList.length > 1) {
      soalList = acakStabil(soalList, `${auth.uid}_${ujianId}_soal`);
    }

    return NextResponse.json({
      ujian: {
        id: ujianId,
        kelasId,
        judul: String(ujianData.judul || "Ujian CBT"),
        jenis: String(ujianData.jenis || "Ujian CBT"),
        petunjuk: String(ujianData.petunjuk || ""),
        pengaturan,
        jumlahSoal: soalList.length,
      },
      kelasNama: String(kelasData.nama || ""),
      kelasKode: String(kelasData.kode || ""),
      soal: soalList,
      sesi: {
        id: sesiId,
        batasWaktuMs,
        jawabanSementara,
        raguSementara,
        pelanggaran,
        lanjutan: Boolean(sedangBerjalan),
      },
      serverNowMs,
    });
  } catch (error) {
    console.error("Error /api/cbt/mulai-sesi:", error);
    return NextResponse.json(
      { error: "Gagal memulai sesi ujian. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
