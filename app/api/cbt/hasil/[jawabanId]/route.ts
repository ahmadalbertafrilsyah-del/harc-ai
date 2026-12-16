import { NextResponse } from "next/server";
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

export async function GET(
  req: Request,
  context: { params: Promise<{ jawabanId: string }> }
) {
  try {
    const auth = await verifikasiPesertaCbt(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { jawabanId } = await context.params;
    const jwbSnap = await adminDb.collection("cbt_jawaban").doc(jawabanId).get();
    if (!jwbSnap.exists) {
      return NextResponse.json({ error: "Data hasil tidak ditemukan." }, { status: 404 });
    }

    const jwb = jwbSnap.data() || {};
    if (String(jwb.uid) !== auth.uid) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const ujianId = String(jwb.ujianId || "");
    const ujianRef = adminDb.collection("cbt_ujian").doc(ujianId);
    const ujianSnap = await ujianRef.get();
    const ujianData = ujianSnap.exists ? ujianSnap.data() || {} : {};
    const pengaturan: PengaturanUjianCbt = {
      ...PENGATURAN_UJIAN_DEFAULT,
      ...(ujianData.pengaturan || {}),
    };

    const tampilkanNilai = pengaturan.tampilkanNilai !== false;
    const tampilkanPembahasan = Boolean(pengaturan.tampilkanPembahasan);

    let benarHitung = Number(jwb.benar || 0);
    let salahHitung = Number(jwb.salah || 0);
    let uraianHitung = Number(jwb.uraianCount || 0);

    let pembahasanList: Array<{
      id: string;
      urutan: number;
      tipe: string;
      pertanyaan: string;
      opsi?: Array<{ id: string; teks: string }>;
      jawabanPeserta: unknown;
      kunci: string;
      pasanganKunci?: Array<{ kiri: string; kanan: string }>;
      pembahasan: string;
    }> = [];

    if (ujianSnap.exists && (tampilkanNilai || tampilkanPembahasan)) {
      const [soalSnap, kunciSnap] = await Promise.all([
        ujianRef.collection("soal").orderBy("urutan", "asc").get(),
        ujianRef.collection("kunci").get(),
      ]);
      const petaKunci = new Map<string, Record<string, unknown>>();
      kunciSnap.docs.forEach((d) => petaKunci.set(d.id, d.data() || {}));

      const jwbMap =
        jwb.jawaban && typeof jwb.jawaban === "object"
          ? (jwb.jawaban as Record<string, unknown>)
          : {};

      if (!soalSnap.empty) {
        let b = 0;
        let sl = 0;
        let ur = 0;
        soalSnap.docs.forEach((d) => {
          const s = d.data() || {};
          const tipe = (s.tipe || "PG") as TipeSoalCbt;
          const k = petaKunci.get(d.id) || {};
          const jawabSiswa = jwbMap[d.id];

          if (tipe === "PG" || tipe === "Benar/Salah") {
            if (jawabSiswa && String(jawabSiswa).trim() === String(k.kunci || "").trim()) {
              b += 1;
            } else {
              sl += 1;
            }
          } else if (tipe === "Jodohkan") {
            const pas = Array.isArray(k.pasangan)
              ? (k.pasangan as Array<{ kiri: string; kanan: string }>)
              : [];
            if (pas.length > 0) {
              const jObj =
                jawabSiswa && typeof jawabSiswa === "object"
                  ? (jawabSiswa as Record<string, string>)
                  : {};
              const cocokSemua = pas.every((p) => Boolean(jObj[p.kiri]) && jObj[p.kiri] === p.kanan);
              if (cocokSemua) b += 1;
              else sl += 1;
            } else {
              ur += 1;
            }
          } else if (tipe === "Isian Singkat" && String(k.kunci || "").trim() !== "") {
            const alt = String(k.kunci || "")
              .split(/[/;]/)
              .map(normIsian)
              .filter(Boolean);
            if (jawabSiswa && alt.includes(normIsian(String(jawabSiswa)))) b += 1;
            else sl += 1;
          } else {
            ur += 1;
          }
        });
        benarHitung = b;
        salahHitung = sl;
        uraianHitung = ur;
      }

      if (tampilkanPembahasan) {
        pembahasanList = soalSnap.docs.map((d, idx) => {
          const s = d.data() || {};
          const k = petaKunci.get(d.id) || {};
          return {
            id: d.id,
            urutan: Number(s.urutan ?? idx + 1),
            tipe: String(s.tipe || "PG"),
            pertanyaan: String(s.pertanyaan || ""),
            opsi: Array.isArray(s.opsi) ? s.opsi : undefined,
            jawabanPeserta: jwbMap[d.id] ?? null,
            kunci: String(k.kunci || ""),
            pasanganKunci: Array.isArray(k.pasangan)
              ? (k.pasangan as Array<{ kiri: string; kanan: string }>)
              : undefined,
            pembahasan: String(k.pembahasan || ""),
          };
        });
      }
    }

    return NextResponse.json({
      id: jwbSnap.id,
      ujianId,
      kelasId: String(jwb.kelasId || ""),
      judulUjian: String(jwb.judulUjian || ujianData.judul || "Ujian CBT"),
      nama: String(jwb.nama || auth.peserta.nama),
      percobaanKe: Number(jwb.percobaanKe || 1),
      status: String(jwb.status || "selesai"),
      alasanKumpul: String(jwb.alasanKumpul || "manual"),
      dikumpulkanPada: jwb.dikumpulkanPada?.toDate?.()?.toISOString?.() || null,
      waktuSelesaiMnt: Number(jwb.metadata?.waktuSelesaiMnt || 1),
      jumlahPelanggaran: Number(jwb.metadata?.jumlahPelanggaran || 0),
      uraianCount: uraianHitung,
      tampilkanNilai,
      tampilkanPembahasan,
      ...(tampilkanNilai
        ? {
            nilai: Number(jwb.nilai || 0),
            nilaiAkhir: Number(jwb.nilaiAkhir ?? jwb.nilai ?? 0),
            benar: benarHitung,
            salah: salahHitung,
          }
        : {}),
      pembahasan: pembahasanList,
    });
  } catch (error) {
    console.error("Error GET /api/cbt/hasil/[jawabanId]:", error);
    return NextResponse.json(
      { error: "Gagal memuat hasil ujian." },
      { status: 500 }
    );
  }
}
