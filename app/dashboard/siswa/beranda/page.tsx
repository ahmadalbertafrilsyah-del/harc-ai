"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  MessageCircle,
  Trophy,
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

type Kelas = { id: string; nama?: string; mapel?: string; guruId?: string };
type Riwayat = {
  id: string;
  idUjian?: string;
  judulUjian?: string;
  kelas?: string;
  nilai?: number;
};
type Ujian = {
  id: string;
  kelasId?: string;
  pengaturan?: { judul?: string; jenisUjian?: string; waktuMenit?: number };
};

export default function BerandaSiswa() {
  const [isLoading, setIsLoading] = useState(true);
  const [namaSiswa, setNamaSiswa] = useState("");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [riwayat, setRiwayat] = useState<Riwayat[]>([]);
  const [semuaUjian, setSemuaUjian] = useState<Ujian[]>([]);
  const [tanggalHariIni, setTanggalHariIni] = useState("");
  const jumlahTugasAwalRef = useRef<number | null>(null);

  useEffect(() => {
    setTanggalHariIni(
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );

    let unsubProfil: (() => void) | undefined;
    let unsubKelas: (() => void) | undefined;
    let unsubRiwayat: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(getAuth(), (user) => {
      unsubProfil?.();
      unsubProfil = undefined;
      unsubKelas?.();
      unsubKelas = undefined;
      unsubRiwayat?.();
      unsubRiwayat = undefined;

      if (!user) {
        setIsLoading(false);
        return;
      }

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (snap) => {
        if (snap.exists()) {
          setNamaSiswa(String(snap.data().nama || "Pelajar"));
        }
      });

      unsubKelas = onSnapshot(
        query(collection(db, "manajemen_kelas"), where("peserta", "array-contains", user.uid)),
        (snap) => {
          setKelas(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Kelas));
          setIsLoading(false);
        }
      );

      unsubRiwayat = onSnapshot(
        query(collection(db, "jawaban_siswa"), where("uid", "==", user.uid)),
        (snap) => setRiwayat(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Riwayat))
      );
    });

    return () => {
      unsubAuth();
      unsubProfil?.();
      unsubKelas?.();
      unsubRiwayat?.();
    };
  }, []);

  useEffect(() => {
    const ids = kelas.map((k) => k.id).slice(0, 10);
    if (ids.length === 0) {
      setSemuaUjian([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, "bank_soal"), where("kelasId", "in", ids)),
      (snap) => setSemuaUjian(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Ujian))
    );
    return () => unsub();
  }, [kelas]);

  const idSelesai = useMemo(() => new Set(riwayat.map((r) => r.idUjian)), [riwayat]);

  const tugasAktif = useMemo(
    () => semuaUjian.filter((u) => !idSelesai.has(u.id)),
    [semuaUjian, idSelesai]
  );

  useEffect(() => {
    if (isLoading) return;
    if (jumlahTugasAwalRef.current !== null && tugasAktif.length > jumlahTugasAwalRef.current) {
      void kirimNotifikasiPwa({
        judul: "Asesmen Baru Tersedia!",
        isi: `Ada ${tugasAktif.length} asesmen aktif di Ruang Kelas yang siap kamu kerjakan.`,
        url: "/dashboard/siswa/ruang-kelas",
      });
    }
    jumlahTugasAwalRef.current = tugasAktif.length;
  }, [tugasAktif.length, isLoading]);

  const namaKelasById = useMemo(() => {
    const m = new Map<string, string>();
    kelas.forEach((k) => m.set(k.id, k.nama || "Kelas"));
    return m;
  }, [kelas]);

  const namaDepan = useMemo(() => {
    const bersih = (namaSiswa || "Kamu").trim();
    return bersih.split(/\s+/)[0] || "Kamu";
  }, [namaSiswa]);

  if (isLoading) {
    return (
      <div className="max-w-[1040px] mx-auto py-16 flex justify-center">
        <Spinner label="Memuat beranda belajarmu..." />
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
        <p className="text-[17px] text-text-2">Mau belajar apa hari ini?</p>
      </header>

      {/* 4 Kotak Aksi Besar */}
      <section aria-label="Menu belajar utama">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <ActionTile
            href="/dashboard/siswa/ruang-kelas"
            warna="hijau"
            ikon={<BookOpen size={26} strokeWidth={2.2} />}
            judul="Masuk Kelas"
            keterangan="Materi dan tugas dari guru"
          />
          <ActionTile
            href="/dashboard/siswa/latihan"
            warna="oranye"
            ikon={<Trophy size={26} strokeWidth={2.2} />}
            judul="Latihan"
            keterangan="Kuis mandiri dan pembahasan"
          />
          <ActionTile
            href="/dashboard/siswa/asisten"
            warna="ungu"
            ikon={<MessageCircle size={26} strokeWidth={2.2} />}
            judul="Tanya Asisten"
            keterangan="Bantu pahami materi sulit"
          />
          <ActionTile
            href="/dashboard/siswa/raport"
            warna="biru"
            ikon={<Award size={26} strokeWidth={2.2} />}
            judul="Lihat Raport"
            keterangan="Nilai dan perkembanganmu"
          />
        </div>
      </section>

      {/* Daftar Tugas / Ujian Terdekat */}
      <section aria-label="Perlu dikerjakan" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
            Perlu dikerjakan
          </h2>
          {tugasAktif.length > 0 && (
            <Badge variant="penting">{tugasAktif.length} aktif</Badge>
          )}
        </div>

        {tugasAktif.length === 0 ? (
          <EmptyState
            ikon={<CheckCircle2 size={28} strokeWidth={2.2} />}
            judul="Belum ada tugas yang menunggu."
            deskripsi="Kamu bisa mulai belajar dari menu di atas atau berlatih di menu Latihan."
          />
        ) : (
          <div className="space-y-3">
            {tugasAktif.slice(0, 6).map((u) => (
              <ListRow
                key={u.id}
                judul={u.pengaturan?.judul || "Ujian / Tugas"}
                keterangan={`${
                  u.kelasId ? namaKelasById.get(u.kelasId) || "Kelas" : "Kelas"
                } · ${u.pengaturan?.waktuMenit || 60} menit`}
                lencana={<Badge variant="siap">Dibuka</Badge>}
                aksi={
                  <Button asChild variant="primary" size="md">
                    <Link href="/dashboard/siswa/ruang-kelas">Buka</Link>
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
