"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  MessageSquare,
} from "lucide-react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";
import {
  ActionTile,
  Badge,
  Button,
  Card,
  EmptyState,
  ListRow,
  Spinner,
} from "@/components/ui";

type AntreanItem = { id: string; nama?: string; kelas?: string; tugas?: string };
type ModulGuru = {
  id: string;
  judul?: string;
  materi?: string;
  topik?: string;
  mapel?: string;
  tipe?: string;
  statusValidasi?: string;
};
type UjianGuru = {
  id: string;
  judul?: string;
  pengaturan?: { judul?: string; mapel?: string; kelas?: string };
};

export default function BerandaGuru() {
  const [isLoading, setIsLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [guruNama, setGuruNama] = useState("");
  const [antrean, setAntrean] = useState<AntreanItem[]>([]);
  const [modulMenunggu, setModulMenunggu] = useState<ModulGuru[]>([]);
  const [ujianTerjadwal, setUjianTerjadwal] = useState<UjianGuru[]>([]);
  const [tanggalHariIni, setTanggalHariIni] = useState("");
  const jumlahAntreanAwalRef = useRef<number | null>(null);

  useEffect(() => {
    setTanggalHariIni(
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );

    const unsubscribeAuth = onAuthStateChanged(getAuth(), (user) => {
      setUid(user ? user.uid : null);
      if (!user) setIsLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!uid) return;

    const unsubProfil = onSnapshot(doc(db, "users", uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGuruNama(String(data.nama || "Pendidik"));
      }
      setIsLoading(false);
    });

    const unsubAntrean = onSnapshot(
      query(collection(db, "antrean_validasi"), orderBy("timestamp", "desc")),
      (snapshot) => {
        const daftar = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as AntreanItem);
        if (
          jumlahAntreanAwalRef.current !== null &&
          daftar.length > jumlahAntreanAwalRef.current
        ) {
          void kirimNotifikasiPwa({
            judul: "Tugas Baru Menunggu Tinjauan",
            isi: `Ada ${daftar.length} berkas pada antrean evaluasi Anda.`,
            url: "/dashboard/guru/beranda",
          });
        }
        jumlahAntreanAwalRef.current = daftar.length;
        setAntrean(daftar);
      },
      () => {}
    );

    const unsubModul = onSnapshot(
      query(collection(db, "modul_ajar"), where("userId", "==", uid)),
      (snapshot) => {
        const daftar = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ModulGuru)
          .filter(
            (m) =>
              !m.statusValidasi ||
              m.statusValidasi === "menunggu" ||
              m.statusValidasi === "draf" ||
              m.statusValidasi === "revisi"
          )
          .slice(0, 4);
        setModulMenunggu(daftar);
      },
      () => {}
    );

    const unsubUjian = onSnapshot(
      query(collection(db, "bank_soal"), where("guruId", "==", uid)),
      (snapshot) => {
        setUjianTerjadwal(
          snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }) as UjianGuru)
            .slice(0, 3)
        );
      },
      () => {}
    );

    return () => {
      unsubProfil();
      unsubAntrean();
      unsubModul();
      unsubUjian();
    };
  }, [uid]);

  const handlePeriksaCepat = async (id: string) => {
    const sebelumnya = antrean;
    setAntrean((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteDoc(doc(db, "antrean_validasi", id));
    } catch (error) {
      console.error("Gagal meninjau tugas:", error);
      setAntrean(sebelumnya);
    }
  };

  const namaDepan = useMemo(() => {
    const bersih = (guruNama || "Guru").trim();
    return bersih.split(/\s+/)[0] || "Guru";
  }, [guruNama]);

  const adaTugasMenunggu =
    antrean.length > 0 || modulMenunggu.length > 0 || ujianTerjadwal.length > 0;

  if (isLoading) {
    return (
      <div className="max-w-[1040px] mx-auto py-16 flex justify-center">
        <Spinner label="Memuat beranda Anda..." />
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto w-full space-y-8 pb-6">
      {/* Sapaan */}
      <header className="space-y-1.5">
        {tanggalHariIni && (
          <p className="text-[14px] font-semibold text-text-2">{tanggalHariIni}</p>
        )}
        <h1 className="text-[26px] md:text-[34px] lg:text-[36px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
          Halo, {namaDepan}.
        </h1>
        <p className="text-[17px] text-text-2">Mau menyiapkan apa hari ini?</p>
      </header>

      {/* 4 Kotak Aksi Besar */}
      <section aria-label="Aksi utama guru">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <ActionTile
            href="/dashboard/guru/generator"
            warna="hijau"
            ikon={<BookOpen size={26} strokeWidth={2.2} />}
            judul="Buat Modul Ajar"
            keterangan="Selesai dalam beberapa menit"
          />
          <ActionTile
            href="/dashboard/guru/asesmen"
            warna="biru"
            ikon={<ClipboardList size={26} strokeWidth={2.2} />}
            judul="Buat Kisi-kisi & Soal"
            keterangan="Dari tujuan pembelajaran"
          />
          <ActionTile
            href="/dashboard/guru/asesmen"
            warna="oranye"
            ikon={<ClipboardCheck size={26} strokeWidth={2.2} />}
            judul="Buat Ujian CBT"
            keterangan="Dari bank soal Anda"
          />
          <ActionTile
            href="/dashboard/guru/chat"
            warna="ungu"
            ikon={<MessageSquare size={26} strokeWidth={2.2} />}
            judul="Tanya Asisten"
            keterangan="Ide kegiatan, contoh soal"
          />
        </div>
      </section>

      {/* Daftar Perlu Dikerjakan */}
      <section aria-label="Perlu dikerjakan" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
            Perlu dikerjakan
          </h2>
          {adaTugasMenunggu && (
            <Badge variant="netral">
              {antrean.length + modulMenunggu.length + ujianTerjadwal.length} item
            </Badge>
          )}
        </div>

        {!adaTugasMenunggu ? (
          <EmptyState
            ikon={<CheckCircle2 size={28} strokeWidth={2.2} />}
            judul="Tidak ada yang menunggu."
            deskripsi="Tidak ada yang menunggu. Mulai dari tombol di atas."
          />
        ) : (
          <div className="space-y-3">
            {antrean.slice(0, 5).map((item) => (
              <ListRow
                key={`antrean-${item.id}`}
                judul={item.tugas || "Jawaban siswa menunggu diperiksa"}
                keterangan={`${item.nama || "Siswa"}${item.kelas ? ` · ${item.kelas}` : ""}`}
                lencana={<Badge variant="penting">Penting</Badge>}
                aksi={
                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => void handlePeriksaCepat(item.id)}
                    >
                      Periksa
                    </Button>
                  </div>
                }
              />
            ))}

            {modulMenunggu.map((m) => (
              <ListRow
                key={`modul-${m.id}`}
                judul={m.materi || m.topik || m.judul || m.tipe || "Bahan Ajar"}
                keterangan={`${m.tipe || "Modul Ajar"}${m.mapel ? ` · ${m.mapel}` : ""}`}
                lencana={
                  <Badge variant={m.statusValidasi === "revisi" ? "penting" : "terjadwal"}>
                    {m.statusValidasi === "revisi"
                      ? "Perlu revisi"
                      : m.statusValidasi === "menunggu"
                        ? "Menunggu validasi"
                        : "Draf"}
                  </Badge>
                }
                aksi={
                  <Button asChild variant="secondary" size="md">
                    <Link href="/dashboard/guru/validasi">Buka</Link>
                  </Button>
                }
              />
            ))}

            {ujianTerjadwal.map((u) => (
              <ListRow
                key={`ujian-${u.id}`}
                judul={u.pengaturan?.judul || u.judul || "Paket Soal & Ujian"}
                keterangan={`${u.pengaturan?.mapel || "Asesmen"}${
                  u.pengaturan?.kelas ? ` · ${u.pengaturan.kelas}` : ""
                }`}
                lencana={<Badge variant="siap">Siap dipakai</Badge>}
                aksi={
                  <Button asChild variant="secondary" size="md">
                    <Link href="/dashboard/guru/asesmen">Lihat</Link>
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </section>

      <Card padding="sm" muted className="hidden" aria-hidden="true" />
    </div>
  );
}
