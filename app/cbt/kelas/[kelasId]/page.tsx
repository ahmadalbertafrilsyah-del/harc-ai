"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { ArrowLeft, BookOpen, ClipboardList } from "lucide-react";
import { dbCbt } from "@/lib/firebaseCbt";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import {
  Badge,
  Brand,
  Button,
  EmptyState,
  ListRow,
  PageHeader,
  type BadgeVariant,
} from "@/components/ui";
import {
  formatTanggalSingkat,
  type JawabanCbt,
  type KelasCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

type StatusUjian =
  | "dibuka"
  | "remidi"
  | "terjadwal"
  | "selesai"
  | "tertutup"
  | "berakhir";

function badgeUntukStatus(status: StatusUjian): {
  label: string;
  variant: BadgeVariant;
} {
  if (status === "dibuka") return { label: "Dibuka", variant: "siap" };
  if (status === "remidi") return { label: "Remidi dibuka", variant: "emas" };
  if (status === "terjadwal") return { label: "Terjadwal", variant: "terjadwal" };
  if (status === "selesai") return { label: "Selesai", variant: "netral" };
  if (status === "berakhir") return { label: "Berakhir", variant: "bahaya" };
  return { label: "Ditutup", variant: "netral" };
}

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
    <div className="min-h-[100dvh] flex flex-col bg-bg-soft text-ink">
      <header className="pt-safe border-b border-line bg-bg sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/cbt/beranda"
            className="ui-focus inline-flex items-center gap-1.5 text-[14px] font-medium text-text-2 hover:text-ink py-2 px-2 rounded-lg"
          >
            <ArrowLeft size={16} />
            <span>Beranda CBT</span>
          </Link>
          <Brand sublabel="Ujian CBT" ukuran="sm" />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8">
        {memuat ? (
          <div className="space-y-3">
            <div className="h-9 w-56 bg-line/70 rounded-lg animate-pulse" />
            <div className="h-24 bg-bg border border-line rounded-2xl animate-pulse" />
          </div>
        ) : !kelas ? (
          <EmptyState
            ikon={<BookOpen size={26} />}
            judul="Kelas tidak ditemukan"
            deskripsi="Pastikan kamu sudah bergabung ke kelas ini menggunakan kode 6 karakter dari panitia."
            aksi={
              <Button asChild>
                <Link href="/cbt/beranda">Kembali ke beranda CBT</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-6">
            <PageHeader
              judul={kelas.nama}
              deskripsi={
                kelas.deskripsi || "Daftar ujian yang tersedia di kelas ini."
              }
              aksi={<Badge variant="siap">Kode kelas: {kelas.kode}</Badge>}
            />

            <div className="space-y-3">
              {ujianList.length === 0 ? (
                <EmptyState
                  ikon={<ClipboardList size={26} />}
                  judul="Belum ada ujian di kelas ini"
                  deskripsi="Jika panitia sudah menjadwalkan ujian, daftarnya akan otomatis muncul di sini."
                />
              ) : (
                ujianList.map((ujian) => {
                  const jwb = jawabanList
                    .filter((j) => j.ujianId === ujian.id)
                    .sort((a, b) => {
                      const tA =
                        (a.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() ||
                        0;
                      const tB =
                        (b.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() ||
                        0;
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
                  const mulaiMs = p?.waktuMulai
                    ? new Date(p.waktuMulai).getTime()
                    : 0;
                  const selesaiMs = p?.waktuSelesai
                    ? new Date(p.waktuSelesai).getTime()
                    : 0;

                  let status: StatusUjian = "dibuka";
                  let bisaMulai = true;
                  let meta = `${ujian.jumlahSoal || 0} soal · ${p?.waktuMenit || 60} menit`;

                  if (terakhir && hanyaSekali && !remidi) {
                    status = "selesai";
                    bisaMulai = false;
                    meta = `${ujian.jumlahSoal || 0} soal · Sudah dikerjakan`;
                  } else if (!dibuka) {
                    status = "tertutup";
                    bisaMulai = false;
                  } else if (mulaiMs && now < mulaiMs) {
                    status = "terjadwal";
                    bisaMulai = false;
                    meta = `${ujian.jumlahSoal || 0} soal · Mulai ${formatTanggalSingkat(p.waktuMulai)}`;
                  } else if (selesaiMs && now > selesaiMs && !remidi) {
                    status = "berakhir";
                    bisaMulai = false;
                    meta = `${ujian.jumlahSoal || 0} soal · Ditutup ${formatTanggalSingkat(p.waktuSelesai)}`;
                  } else if (terakhir && remidi) {
                    status = "remidi";
                    bisaMulai = true;
                  } else if (p?.waktuSelesai) {
                    meta = `${ujian.jumlahSoal || 0} soal · ${p?.waktuMenit || 60} menit · Ditutup ${formatTanggalSingkat(p.waktuSelesai)}`;
                  }

                  const badge = badgeUntukStatus(status);
                  const nilai =
                    status === "selesai" &&
                    terakhir &&
                    p?.tampilkanNilai !== false
                      ? terakhir.nilaiAkhir ?? terakhir.nilai ?? 0
                      : null;

                  return (
                    <ListRow
                      key={ujian.id}
                      judul={ujian.judul}
                      keterangan={
                        nilai !== null ? `${meta} · Nilai: ${nilai}` : meta
                      }
                      lencana={
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      }
                      aksi={
                        <div className="flex items-center gap-2">
                          {terakhir && (
                            <Button asChild variant="secondary">
                              <Link href={`/cbt/hasil/${terakhir.id}`}>
                                {p?.tampilkanPembahasan
                                  ? "Pembahasan"
                                  : "Lihat hasil"}
                              </Link>
                            </Button>
                          )}
                          {bisaMulai && (
                            <Button asChild>
                              <Link href={`/cbt/ujian/${ujian.id}`}>
                                {status === "remidi" ? "Mulai remidi" : "Mulai"}
                              </Link>
                            </Button>
                          )}
                        </div>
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
