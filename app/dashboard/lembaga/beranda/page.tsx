"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Users,
} from "lucide-react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";
import {
  ActionTile,
  Badge,
  Button,
  EmptyState,
  ListRow,
  Spinner,
} from "@/components/ui";

type AntreanLembaga = {
  id: string;
  aktor: string;
  judul: string;
  status: string;
  waktu: number;
};

export default function LembagaBeranda() {
  const [isLoading, setIsLoading] = useState(true);
  const [namaInstansi, setNamaInstansi] = useState("");
  const [currentDate, setCurrentDate] = useState("");
  const [antreanValidasi, setAntreanValidasi] = useState<AntreanLembaga[]>([]);
  const menungguAwalRef = useRef<number | null>(null);

  useEffect(() => {
    setCurrentDate(
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    );

    const waktuMs = (m: Record<string, unknown>) => {
      const t = (m.createdAt || m.timestamp) as
        | { toMillis?: () => number; seconds?: number }
        | number
        | undefined;
      if (!t) return 0;
      if (typeof t === "number") return t;
      if (typeof t.toMillis === "function") return t.toMillis();
      if (t.seconds) return t.seconds * 1000;
      return 0;
    };

    const auth = getAuth();
    let unsubProfil: (() => void) | undefined;
    let unsubModulTrigger: (() => void) | undefined;
    let unsubModul: (() => void) | undefined;

    const bersihkanListenerData = () => {
      unsubModulTrigger?.();
      unsubModulTrigger = undefined;
      unsubModul?.();
      unsubModul = undefined;
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubProfil?.();
      unsubProfil = undefined;
      bersihkanListenerData();

      if (!user) {
        setNamaInstansi("");
        setAntreanValidasi([]);
        setIsLoading(false);
        return;
      }

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const npsn = data.npsn || data.instansi;
        const namaLembaga = data.namaLembaga || data.namaInstansi || `NPSN: ${npsn}`;
        setNamaInstansi(namaLembaga);

        bersihkanListenerData();

        if (npsn) {
          const qGuru = query(
            collection(db, "users"),
            where("role", "==", "guru"),
            where("npsn", "==", npsn)
          );

          unsubModulTrigger = onSnapshot(qGuru, (guruSnap) => {
            const guruIds = guruSnap.docs.map((g) => g.id);
            const guruMap = new Map(guruSnap.docs.map((g) => [g.id, String(g.data().nama || "Guru")]));

            unsubModul?.();
            unsubModul = undefined;

            if (guruIds.length > 0) {
              unsubModul = onSnapshot(collection(db, "modul_ajar"), (modulSnap) => {
                const modulSekolahIni = modulSnap.docs
                  .map(
                    (d) =>
                      ({
                        ...(d.data() as Record<string, unknown>),
                        id: d.id,
                      }) as Record<string, unknown> & { id: string }
                  )
                  .filter((m) => guruIds.includes(String(m.userId || "")));

                const daftarMenunggu = modulSekolahIni
                  .filter((m) => m.statusValidasi === "menunggu")
                  .map((m) => ({
                    id: m.id,
                    aktor: guruMap.get(String(m.userId || "")) || "Guru",
                    judul: String(m.materi || m.topik || m.mapel || m.tipe || "Bahan Ajar"),
                    status: "menunggu",
                    waktu: waktuMs(m),
                  }))
                  .sort((a, b) => b.waktu - a.waktu);

                if (
                  menungguAwalRef.current !== null &&
                  daftarMenunggu.length > menungguAwalRef.current
                ) {
                  void kirimNotifikasiPwa({
                    judul: "Perangkat Ajar Baru Menunggu ACC",
                    isi: `Terdapat ${daftarMenunggu.length} perangkat pembelajaran menunggu validasi Anda.`,
                    url: "/dashboard/lembaga/bahan-ajar",
                  });
                }
                menungguAwalRef.current = daftarMenunggu.length;
                setAntreanValidasi(daftarMenunggu);
                setIsLoading(false);
              });
            } else {
              setAntreanValidasi([]);
              setIsLoading(false);
            }
          });
        } else {
          setIsLoading(false);
        }
      });
    });

    return () => {
      unsubscribeAuth();
      unsubProfil?.();
      bersihkanListenerData();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-[1040px] mx-auto py-16 flex justify-center">
        <Spinner label="Memuat beranda lembaga..." />
      </div>
    );
  }

  return (
    <main className="max-w-[1040px] mx-auto w-full space-y-8 pb-6">
      {/* Sapaan */}
      <header className="space-y-1.5">
        {currentDate && <p className="text-[14px] font-semibold text-text-2">{currentDate}</p>}
        <h1 className="text-[26px] md:text-[34px] lg:text-[36px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
          Halo, {namaInstansi || "Pengelola Lembaga"}.
        </h1>
        <p className="text-[17px] text-text-2">
          Periksa dokumen guru dan pantau kegiatan belajar hari ini.
        </p>
      </header>

      {/* 4 Kotak Aksi Besar */}
      <section aria-label="Menu utama lembaga">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <ActionTile
            href="/dashboard/lembaga/bahan-ajar"
            warna="hijau"
            ikon={<FileCheck2 size={26} strokeWidth={2.2} />}
            judul="Validasi Bahan Ajar"
            keterangan="Periksa dan setujui modul guru"
          />
          <ActionTile
            href="/dashboard/lembaga/validasi-asesmen"
            warna="oranye"
            ikon={<ClipboardCheck size={26} strokeWidth={2.2} />}
            judul="Validasi Asesmen"
            keterangan="Tinjau soal sebelum diujikan"
          />
          <ActionTile
            href="/dashboard/lembaga/guru"
            warna="biru"
            ikon={<Users size={26} strokeWidth={2.2} />}
            judul="Data Guru & Siswa"
            keterangan="Daftar akun di sekolah Anda"
          />
          <ActionTile
            href="/dashboard/lembaga/analitik"
            warna="ungu"
            ikon={<BarChart3 size={26} strokeWidth={2.2} />}
            judul="Analitik"
            keterangan="Ringkasan kegiatan belajar"
          />
        </div>
      </section>

      {/* Daftar Antrean Validasi */}
      <section aria-label="Perlu dikerjakan" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
            Perlu dikerjakan
          </h2>
          {antreanValidasi.length > 0 && (
            <Badge variant="penting">{antreanValidasi.length} menunggu</Badge>
          )}
        </div>

        {antreanValidasi.length === 0 ? (
          <EmptyState
            ikon={<CheckCircle2 size={28} strokeWidth={2.2} />}
            judul="Tidak ada yang menunggu."
            deskripsi="Tidak ada dokumen yang menunggu persetujuan. Mulai dari tombol di atas."
          />
        ) : (
          <div className="space-y-3">
            {antreanValidasi.slice(0, 6).map((item) => (
              <ListRow
                key={item.id}
                judul={item.judul}
                keterangan={`Disusun oleh ${item.aktor}`}
                lencana={<Badge variant="penting">Menunggu ACC</Badge>}
                aksi={
                  <Button asChild variant="primary" size="md">
                    <Link href="/dashboard/lembaga/bahan-ajar">Periksa</Link>
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
