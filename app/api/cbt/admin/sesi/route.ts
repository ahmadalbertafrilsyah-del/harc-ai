import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiAdmin } from "@/lib/cbtServerAuth";
import type { TipeSoalCbt } from "@/lib/cbtTypes";

function normIsian(s: string): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export async function POST(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || "");

    if (action === "tambah_waktu") {
      const sesiId = String(body?.sesiId || "").trim();
      const tambahMenit = Math.max(1, Math.min(180, Number(body?.menit) || 10));
      if (!sesiId) {
        return NextResponse.json({ error: "ID sesi tidak valid." }, { status: 400 });
      }
      const sesiRef = adminDb.collection("cbt_sesi").doc(sesiId);
      const snap = await sesiRef.get();
      if (!snap.exists) {
        return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
      }
      const batasLama = Math.max(Date.now(), Number(snap.data()?.batasWaktuMs) || Date.now());
      const batasBaru = batasLama + tambahMenit * 60_000;
      await sesiRef.update({ batasWaktuMs: batasBaru });
      return NextResponse.json({ ok: true, batasWaktuMs: batasBaru });
    }

    if (action === "izinkan_remidi") {
      const ujianId = String(body?.ujianId || "").trim();
      const uid = String(body?.uid || "").trim();
      if (!ujianId || !uid) {
        return NextResponse.json({ error: "Parameter tidak lengkap." }, { status: 400 });
      }
      await adminDb.collection("cbt_ujian").doc(ujianId).update({
        remidiDiizinkan: FieldValue.arrayUnion(uid),
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "paksa_kumpulkan") {
      const sesiId = String(body?.sesiId || "").trim();
      if (!sesiId) {
        return NextResponse.json({ error: "ID sesi tidak valid." }, { status: 400 });
      }
      const sesiRef = adminDb.collection("cbt_sesi").doc(sesiId);
      const sesiSnap = await sesiRef.get();
      if (!sesiSnap.exists) {
        return NextResponse.json({ error: "Sesi tidak ditemukan." }, { status: 404 });
      }
      const sesi = sesiSnap.data() || {};
      if (sesi.status === "selesai") {
        return NextResponse.json({ ok: true, sudahSelesai: true });
      }

      const ujianId = String(sesi.ujianId || "");
      const uid = String(sesi.uid || "");
      const ujianRef = adminDb.collection("cbt_ujian").doc(ujianId);
      const [ujianSnap, soalSnap, kunciSnap, riwayatSnap] = await Promise.all([
        ujianRef.get(),
        ujianRef.collection("soal").orderBy("urutan", "asc").get(),
        ujianRef.collection("kunci").get(),
        adminDb
          .collection("cbt_jawaban")
          .where("uid", "==", uid)
          .where("ujianId", "==", ujianId)
          .get(),
      ]);

      const ujianData = ujianSnap.data() || {};
      const jawaban: Record<string, unknown> =
        sesi.jawabanSementara && typeof sesi.jawabanSementara === "object"
          ? sesi.jawabanSementara
          : {};

      const petaKunci = new Map<
        string,
        { kunci: string; pasangan?: Array<{ kiri: string; kanan: string }> }
      >();
      kunciSnap.docs.forEach((d) => {
        const k = d.data() || {};
        petaKunci.set(d.id, {
          kunci: String(k.kunci || ""),
          pasangan: Array.isArray(k.pasangan) ? k.pasangan : undefined,
        });
      });

      let skor = 0;
      let skorMaks = 0;
      let benar = 0;
      let salah = 0;
      let uraianCount = 0;

      soalSnap.docs.forEach((d) => {
        const s = d.data() || {};
        const tipe = (s.tipe || "PG") as TipeSoalCbt;
        const bobot = Number(s.bobot || 1);
        const kObj = petaKunci.get(d.id);
        const jawabSiswa = jawaban[d.id];

        if (tipe === "PG" || tipe === "Benar/Salah") {
          skorMaks += bobot;
          if (jawabSiswa && String(jawabSiswa).trim() === String(kObj?.kunci || "").trim()) {
            skor += bobot;
            benar += 1;
          } else {
            salah += 1;
          }
        } else if (tipe === "Jodohkan") {
          const pas = kObj?.pasangan || [];
          if (pas.length > 0) {
            const perPas = bobot / pas.length;
            const jMap =
              jawabSiswa && typeof jawabSiswa === "object"
                ? (jawabSiswa as Record<string, string>)
                : {};
            pas.forEach((p) => {
              skorMaks += perPas;
              if (jMap[p.kiri] === p.kanan) {
                skor += perPas;
                benar += 1;
              } else {
                salah += 1;
              }
            });
          }
        } else if (tipe === "Isian Singkat" && (kObj?.kunci || "").trim() !== "") {
          skorMaks += bobot;
          const alt = String(kObj?.kunci || "")
            .split(/[/;]/)
            .map(normIsian)
            .filter(Boolean);
          if (jawabSiswa && alt.includes(normIsian(String(jawabSiswa)))) {
            skor += bobot;
            benar += 1;
          } else {
            salah += 1;
          }
        } else {
          uraianCount += 1;
        }
      });

      const nilai = skorMaks > 0 ? Math.round((skor / skorMaks) * 100) : 0;
      const mulaiTs = sesi.mulaiPada?.toMillis?.() || Date.now();
      const waktuSelesaiMnt = Math.max(1, Math.round((Date.now() - mulaiTs) / 60_000));
      const pelanggaran = Array.isArray(sesi.pelanggaran) ? sesi.pelanggaran : [];

      const docRef = await adminDb.collection("cbt_jawaban").add({
        uid,
        nama: String(sesi.namaPeserta || ""),
        email: String(sesi.emailPeserta || ""),
        ujianId,
        judulUjian: String(ujianData.judul || "Ujian CBT"),
        kelasId: String(sesi.kelasId || ujianData.kelasId || ""),
        percobaanKe: riwayatSnap.size + 1,
        jawaban,
        nilai,
        skor: Math.round(skor * 100) / 100,
        skorMaks: Math.round(skorMaks * 100) / 100,
        benar,
        salah,
        uraianCount,
        nilaiUraian: {},
        nilaiAkhir: nilai,
        status: uraianCount > 0 ? "menunggu_koreksi" : "selesai",
        alasanKumpul: "paksa_admin",
        dikumpulkanOtomatis: true,
        metadata: {
          waktuSelesaiMnt,
          jumlahPelanggaran: pelanggaran.length,
          riwayatPelanggaran: pelanggaran,
          perangkat: "Dikumpulkan pengawas",
        },
        dikumpulkanPada: FieldValue.serverTimestamp(),
      });

      await sesiRef.update({
        status: "selesai",
        jawabanId: docRef.id,
        terakhirDisimpan: FieldValue.serverTimestamp(),
      });

      return NextResponse.json({ ok: true, jawabanId: docRef.id, nilai });
    }

    return NextResponse.json({ error: "Aksi tidak dikenali." }, { status: 400 });
  } catch (error) {
    console.error("Error /api/cbt/admin/sesi:", error);
    return NextResponse.json(
      { error: "Gagal memproses aksi sesi." },
      { status: 500 }
    );
  }
}
