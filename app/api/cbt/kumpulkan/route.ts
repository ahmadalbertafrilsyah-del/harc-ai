import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifikasiPesertaCbt } from "@/lib/cbtServerAuth";
import {
  PENGATURAN_UJIAN_DEFAULT,
  type PengaturanUjianCbt,
  type TipeSoalCbt,
} from "@/lib/cbtTypes";

function normIsian(s: string): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Mengumpulkan jawaban ujian CBT & menilai di sisi server (Admin SDK).
 * Kunci jawaban tidak pernah dikirim ke browser peserta.
 */
export async function POST(req: Request) {
  try {
    const auth = await verifikasiPesertaCbt(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const ujianId = String(body?.ujianId || "").trim();
    const jawaban: Record<string, unknown> =
      body?.jawaban && typeof body.jawaban === "object" ? body.jawaban : {};
    const alasanKumpulRaw = String(body?.alasanKumpul || "manual");
    const alasanKumpul = (
      ["manual", "waktu_habis", "pelanggaran", "paksa_admin"].includes(alasanKumpulRaw)
        ? alasanKumpulRaw
        : "manual"
    ) as "manual" | "waktu_habis" | "pelanggaran" | "paksa_admin";
    const riwayatPelanggaran = Array.isArray(body?.riwayatPelanggaran)
      ? body.riwayatPelanggaran.slice(0, 50)
      : [];
    const perangkat = String(body?.perangkat || "").slice(0, 180);

    if (!ujianId) {
      return NextResponse.json({ error: "ID ujian tidak valid." }, { status: 400 });
    }

    const ujianRef = adminDb.collection("cbt_ujian").doc(ujianId);
    const sesiId = `${ujianId}_${auth.uid}`;
    const sesiRef = adminDb.collection("cbt_sesi").doc(sesiId);

    const [ujianSnap, sesiSnap, soalSnap, kunciSnap, riwayatSnap] = await Promise.all([
      ujianRef.get(),
      sesiRef.get(),
      ujianRef.collection("soal").orderBy("urutan", "asc").get(),
      ujianRef.collection("kunci").get(),
      adminDb
        .collection("cbt_jawaban")
        .where("uid", "==", auth.uid)
        .where("ujianId", "==", ujianId)
        .get(),
    ]);

    if (!ujianSnap.exists) {
      return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
    }

    const ujianData = ujianSnap.data() || {};
    const pengaturan: PengaturanUjianCbt = {
      ...PENGATURAN_UJIAN_DEFAULT,
      ...(ujianData.pengaturan || {}),
    };

    const petaKunci = new Map<
      string,
      { kunci: string; pasangan?: Array<{ kiri: string; kanan: string }>; pembahasan?: string }
    >();
    kunciSnap.docs.forEach((d) => {
      const k = d.data() || {};
      petaKunci.set(d.id, {
        kunci: String(k.kunci || ""),
        pasangan: Array.isArray(k.pasangan) ? k.pasangan : undefined,
        pembahasan: k.pembahasan ? String(k.pembahasan) : undefined,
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
        const kunciBenar = String(kObj?.kunci || "").trim();
        if (jawabSiswa && String(jawabSiswa).trim() === kunciBenar) {
          skor += bobot;
          benar += 1;
        } else {
          salah += 1;
        }
      } else if (tipe === "Jodohkan") {
        const pasanganKunci = kObj?.pasangan || [];
        if (pasanganKunci.length > 0) {
          const bobotPerPasangan = bobot / pasanganKunci.length;
          const jMap =
            jawabSiswa && typeof jawabSiswa === "object"
              ? (jawabSiswa as Record<string, string>)
              : {};
          let cocokSemua = 0;
          pasanganKunci.forEach((p) => {
            skorMaks += bobotPerPasangan;
            if (jMap[p.kiri] && jMap[p.kiri] === p.kanan) {
              skor += bobotPerPasangan;
              cocokSemua += 1;
            }
          });
          // Hitung per 1 butir soal (bukan per pasangan) agar total Benar + Salah + Uraian == jumlahSoal
          if (cocokSemua === pasanganKunci.length) {
            benar += 1;
          } else {
            salah += 1;
          }
        } else {
          // Jika pasangan kunci kosong, hitung sebagai 1 butir salah/manual
          uraianCount += 1;
        }
      } else if (tipe === "Isian Singkat" && (kObj?.kunci || "").trim() !== "") {
        skorMaks += bobot;
        const alternatif = String(kObj?.kunci || "")
          .split(/[/;]/)
          .map(normIsian)
          .filter(Boolean);
        if (jawabSiswa && alternatif.includes(normIsian(String(jawabSiswa)))) {
          skor += bobot;
          benar += 1;
        } else {
          salah += 1;
        }
      } else {
        // Uraian atau Isian Singkat tanpa kunci → dinilai manual admin
        uraianCount += 1;
      }
    });

    const skorBulat = Math.round(skor * 100) / 100;
    const skorMaksBulat = Math.round(skorMaks * 100) / 100;
    const nilai = skorMaks > 0 ? Math.round((skor / skorMaks) * 100) : 0;

    // Hitung durasi pengerjaan dalam menit
    const sesiData = sesiSnap.exists ? sesiSnap.data() : null;
    const mulaiTs = sesiData?.mulaiPada?.toMillis?.() || Date.now();
    const waktuSelesaiMnt = Math.max(1, Math.round((Date.now() - mulaiTs) / 60_000));

    const percobaanKe = riwayatSnap.size + 1;
    const statusJawaban = uraianCount > 0 ? "menunggu_koreksi" : "selesai";

    const docRef = await adminDb.collection("cbt_jawaban").add({
      uid: auth.uid,
      nama: auth.peserta.nama,
      email: auth.email,
      ujianId,
      judulUjian: String(ujianData.judul || "Ujian CBT"),
      kelasId: String(ujianData.kelasId || ""),
      percobaanKe,
      jawaban,
      nilai,
      skor: skorBulat,
      skorMaks: skorMaksBulat,
      benar,
      salah,
      uraianCount,
      nilaiUraian: {},
      nilaiAkhir: nilai,
      status: statusJawaban,
      alasanKumpul,
      dikumpulkanOtomatis: alasanKumpul !== "manual",
      metadata: {
        waktuSelesaiMnt,
        jumlahPelanggaran: riwayatPelanggaran.length,
        riwayatPelanggaran,
        perangkat,
      },
      dikumpulkanPada: FieldValue.serverTimestamp(),
    });

    // Tandai sesi selesai & hapus dari remidiDiizinkan bila ada
    const batch = adminDb.batch();
    if (sesiSnap.exists) {
      batch.update(sesiRef, {
        status: "selesai",
        jawabanSementara: jawaban,
        pelanggaran: riwayatPelanggaran,
        terakhirDisimpan: FieldValue.serverTimestamp(),
        jawabanId: docRef.id,
      });
    }
    if (
      Array.isArray(ujianData.remidiDiizinkan) &&
      ujianData.remidiDiizinkan.includes(auth.uid)
    ) {
      batch.update(ujianRef, {
        remidiDiizinkan: FieldValue.arrayRemove(auth.uid),
      });
    }
    await batch.commit();

    return NextResponse.json({
      ok: true,
      jawabanId: docRef.id,
      tampilkanNilai: pengaturan.tampilkanNilai !== false,
      tampilkanPembahasan: Boolean(pengaturan.tampilkanPembahasan),
      ringkasan:
        pengaturan.tampilkanNilai !== false
          ? { nilai, benar, salah, uraianCount, waktuSelesaiMnt }
          : { uraianCount, waktuSelesaiMnt },
    });
  } catch (error) {
    console.error("Error /api/cbt/kumpulkan:", error);
    return NextResponse.json(
      { error: "Gagal mengumpulkan jawaban. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
