"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { dbCbt } from "@/lib/firebaseCbt";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import { TiketUjian, WordmarkLjk, type JenisStempel } from "@/components/ljk";
import {
  formatTanggalSingkat,
  type JawabanCbt,
  type KelasCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

function KelasDetailInner() {
  const params = useParams();
  const kelasId = String(params?.kelasId || "");
  const { user } = useCbtAuth();

  const [kelas, setKelas] = useState<KelasCbt | null>(null);
  const [ujianList, setUjianList] = useState<UjianCbt[]>([]);
  const [jawabanList, setJawabanList] = useState<JawabanCbt[]>([]);
  const [memuat, setMemuat] = useState(true);

  useEffect(() => {
    if (!kelasId || !user) return;
    const unsubKelas = onSnapshot(doc(dbCbt, "cbt_kelas", kelasId), (snap) => {
      if (snap.exists()) {
        setKelas({ id: snap.id, ...snap.data() } as KelasCbt);
      } else {
        setKelas(null);
      }
      setMemuat(false);
    });

    const unsubUjian = onSnapshot(
      query(collection(dbCbt, "cbt_ujian"), where("kelasId", "==", kelasId)),
      (snap) => {
        setUjianList(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UjianCbt)
        );
      }
    );

    const unsubJawaban = onSnapshot(
      query(
        collection(dbCbt, "cbt_jawaban"),
        where("uid", "==", user.uid),
        where("kelasId", "==", kelasId)
      ),
      (snap) => {
        setJawabanList(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JawabanCbt)
        );
      }
    );

    return () => {
      unsubKelas();
      unsubUjian();
      unsubJawaban();
    };
  }, [kelasId, user]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--paper)]">
      <header className="pt-safe border-b border-[var(--rule)] bg-[var(--paper)] sticky top-0 z-30">
        <div className="max-w-[860px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/cbt/beranda"
            className="text-[14px] font-medium text-[#15171C] hover:text-[var(--ljk-ink)]"
          >
            <span className="font-ljk-mono">←</span> Beranda CBT
          </Link>
          <WordmarkLjk sublabel="CBT" />
        </div>
      </header>

      <main className="flex-1 max-w-[860px] w-full mx-auto px-4 sm:px-6 py-8">
        {memuat ? (
          <div className="space-y-3">
            <div className="h-8 w-56 bg-[var(--rule)]/70 rounded-[4px] animate-pulse" />
            <div className="h-28 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] animate-pulse" />
          </div>
        ) : !kelas ? (
          <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 text-center">
            <p className="font-bold text-[#15171C]">Kelas tidak ditemukan</p>
            <p className="mt-1 text-[13.5px] text-[var(--muted)]">
              Pastikan kamu sudah bergabung ke kelas ini menggunakan kode dari panitia.
            </p>
            <Link
              href="/cbt/beranda"
              className="mt-4 inline-flex ljk-btn-primary px-5 min-h-[42px] items-center text-[14px]"
            >
              Kembali ke beranda CBT
            </Link>
          </div>
        ) : (
          <div>
            <div className="pb-6 border-b-[2px] border-[#15171C]">
              <div className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ljk-ink)]">
                KODE KELAS · {kelas.kode}
              </div>
              <h1 className="mt-1.5 font-ljk-sans font-extrabold text-[28px] sm:text-[34px] leading-[1.08] tracking-[-0.03em] text-[#15171C]">
                {kelas.nama}
              </h1>
              {kelas.deskripsi && (
                <p className="mt-2 text-[14.5px] text-[var(--muted)] leading-relaxed">
                  {kelas.deskripsi}
                </p>
              )}
            </div>

            <div className="mt-6 space-y-3.5">
              {ujianList.length === 0 ? (
                <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 text-center text-[14px] text-[var(--muted)]">
                  Belum ada ujian di kelas ini.
                </div>
              ) : (
                ujianList.map((ujian) => {
                  const jwb = jawabanList
                    .filter((j) => j.ujianId === ujian.id)
                    .sort((a, b) => {
                      const tA =
                        (a.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
                      const tB =
                        (b.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
                      return tB - tA;
                    });
                  const terakhir = jwb[0];
                  const p = ujian.pengaturan;
                  const dibuka = p?.dibuka !== false;
                  const hanyaSekali = p?.hanyaSekali !== false;
                  const remidi =
                    Boolean(user) &&
                    Array.isArray(ujian.remidiDiizinkan) &&
                    ujian.remidiDiizinkan.includes(user!.uid);
                  const now = Date.now();
                  const mulaiMs = p?.waktuMulai ? new Date(p.waktuMulai).getTime() : 0;
                  const selesaiMs = p?.waktuSelesai ? new Date(p.waktuSelesai).getTime() : 0;

                  let status: JenisStempel = "dibuka";
                  let bisaMulai = true;
                  let meta = `${ujian.jumlahSoal || 0} soal · ${ujian.jenis || "Ujian CBT"}`;
                  let ketKanan: string | undefined;

                  if (terakhir && hanyaSekali && !remidi) {
                    status = "selesai";
                    bisaMulai = false;
                    ketKanan = p?.tampilkanNilai === false ? "TERKUMPUL" : "NILAI";
                    meta = `${ujian.jumlahSoal || 0} soal · Sudah dikerjakan`;
                  } else if (!dibuka) {
                    status = "tertutup";
                    bisaMulai = false;
                    ketKanan = "Ditutup";
                  } else if (mulaiMs && now < mulaiMs) {
                    status = "terjadwal";
                    bisaMulai = false;
                    meta = `${ujian.jumlahSoal || 0} soal · mulai ${formatTanggalSingkat(p.waktuMulai)}`;
                    ketKanan = "Terjadwal";
                  } else if (selesaiMs && now > selesaiMs && !remidi) {
                    status = "berakhir";
                    bisaMulai = false;
                    meta = `${ujian.jumlahSoal || 0} soal · ditutup ${formatTanggalSingkat(p.waktuSelesai)}`;
                    ketKanan = "Berakhir";
                  } else if (terakhir && remidi) {
                    status = "remidi";
                    bisaMulai = true;
                  } else if (p?.waktuSelesai) {
                    meta = `${ujian.jumlahSoal || 0} soal · ditutup ${formatTanggalSingkat(p.waktuSelesai)}`;
                  }

                  return (
                    <TiketUjian
                      key={ujian.id}
                      status={status}
                      judul={ujian.judul}
                      meta={meta}
                      durasiMenit={status === "selesai" ? undefined : p?.waktuMenit || 60}
                      nilai={
                        status === "selesai" &&
                        terakhir &&
                        p?.tampilkanNilai !== false
                          ? terakhir.nilaiAkhir ?? terakhir.nilai ?? 0
                          : null
                      }
                      keteranganKanan={ketKanan}
                      aktif={bisaMulai}
                      tautanBawah={
                        terakhir ? (
                          <Link
                            href={`/cbt/hasil/${terakhir.id}`}
                            className="font-semibold text-[var(--link)] hover:underline underline-offset-4"
                          >
                            · {p?.tampilkanPembahasan ? "Lihat pembahasan" : "Lihat hasil"}
                          </Link>
                        ) : undefined
                      }
                      aksi={
                        bisaMulai ? (
                          <Link
                            href={`/cbt/ujian/${ujian.id}`}
                            className="ljk-btn-primary inline-flex items-center justify-center px-5 min-h-[40px] text-[13.5px]"
                          >
                            {status === "remidi" ? "Mulai remidi" : "Mulai"}
                          </Link>
                        ) : undefined
                      }
                    />
                  );
                })
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function KelasDetailPage() {
  return (
    <CbtGuard>
      <KelasDetailInner />
    </CbtGuard>
  );
}
