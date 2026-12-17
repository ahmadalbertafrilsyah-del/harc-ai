"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BookOpen,
  ClipboardCheck,
  Database,
  Users,
} from "lucide-react";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  ActionTile,
  Badge,
  Button,
  Card,
  EmptyState,
  ListRow,
  PageHeader,
  Spinner,
} from "@/components/ui";

type LogAktivitas = {
  id: string;
  aksi?: string;
  pengguna?: string;
  status?: string;
  timestamp?: { toDate?: () => Date };
};

export default function BerandaAdmin() {
  const [isLoading, setIsLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState("");

  const [stats, setStats] = useState({
    totalGuru: 0,
    totalSiswa: 0,
    totalModul: 0,
    totalPesertaCbt: 0,
    aiTokens: 0,
    totalRequest: 0,
  });

  const [aktivitasTerbaru, setAktivitasTerbaru] = useState<LogAktivitas[]>([]);
  const [pengajuanPending, setPengajuanPending] = useState(0);
  const [statusEngine, setStatusEngine] = useState("Online");

  useEffect(() => {
    setCurrentDate(
      new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    );

    const unsubs: Array<() => void> = [];

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubs.forEach((u) => u());
      unsubs.length = 0;

      if (!user) {
        setIsLoading(false);
        return;
      }

      const handleError = (label: string) => (error: { code?: string }) => {
        console.warn(`Gagal memuat ${label}:`, error?.code || error);
        setIsLoading(false);
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, "users"), where("role", "==", "guru")),
          (snap) => setStats((p) => ({ ...p, totalGuru: snap.size })),
          handleError("data guru")
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "users"), where("role", "==", "siswa")),
          (snap) => setStats((p) => ({ ...p, totalSiswa: snap.size })),
          handleError("data siswa")
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "cbt_peserta"),
          (snap) => setStats((p) => ({ ...p, totalPesertaCbt: snap.size })),
          handleError("peserta cbt")
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "pengajuan_akun"), where("status", "==", "pending")),
          (snap) => setPengajuanPending(snap.size),
          handleError("data pengajuan")
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "modul_ajar"),
          (snap) => setStats((p) => ({ ...p, totalModul: snap.size })),
          handleError("data modul")
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, "ai_monitoring", "token_stats"),
          (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              setStats((p) => ({
                ...p,
                aiTokens: Number(data.tokenTerpakai) || 0,
                totalRequest: Number(data.totalRequest) || 0,
              }));
              if (data.statusEngine) setStatusEngine(String(data.statusEngine));
            }
          },
          handleError("statistik token")
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, "ai_logs"), orderBy("timestamp", "desc"), limit(6)),
          (snap) => {
            setAktivitasTerbaru(
              snap.docs.map((d) => ({ id: d.id, ...d.data() }) as LogAktivitas)
            );
            setIsLoading(false);
          },
          handleError("log aktivitas")
        )
      );
    });

    return () => {
      unsubAuth();
      unsubs.forEach((u) => u());
    };
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-[1120px] mx-auto py-16 flex justify-center">
        <Spinner label="Memuat ringkasan sistem..." />
      </div>
    );
  }

  const engineOnline = statusEngine.toLowerCase() === "online";

  return (
    <main className="max-w-[1120px] mx-auto w-full space-y-7 pb-6">
      <PageHeader
        judul="Beranda Admin"
        deskripsi={currentDate ? `Ringkasan sistem · ${currentDate}` : "Ringkasan sistem HARC-AI"}
        aksi={
          <>
            <Badge variant={engineOnline ? "siap" : "bahaya"}>
              Layanan AI: {statusEngine}
            </Badge>
            <Button asChild variant="primary" size="md">
              <Link href="/dashboard/admin/cbt">Kelola CBT</Link>
            </Button>
          </>
        }
      />

      {pengajuanPending > 0 && (
        <ListRow
          judul={`${pengajuanPending} pengajuan akun menunggu persetujuan`}
          keterangan="Periksa dan aktifkan akun guru, siswa, atau lembaga yang baru mendaftar."
          lencana={<Badge variant="penting">Penting</Badge>}
          aksi={
            <Button asChild variant="primary" size="md">
              <Link href="/dashboard/admin/pengguna">Periksa</Link>
            </Button>
          }
        />
      )}

      {/* 4 Metrik Utama */}
      <section aria-label="Ringkasan angka sistem" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="text-[14px] font-bold text-text-2">Total Guru</div>
          <div className="mt-2 tabular-angka text-[32px] font-extrabold text-ink leading-none">
            {stats.totalGuru.toLocaleString("id-ID")}
          </div>
          <p className="mt-1.5 text-[14px] text-text-2">Akun pendidik terdaftar</p>
        </Card>

        <Card padding="md">
          <div className="text-[14px] font-bold text-text-2">Total Siswa</div>
          <div className="mt-2 tabular-angka text-[32px] font-extrabold text-ink leading-none">
            {stats.totalSiswa.toLocaleString("id-ID")}
          </div>
          <p className="mt-1.5 text-[14px] text-text-2">
            + {stats.totalPesertaCbt.toLocaleString("id-ID")} peserta CBT
          </p>
        </Card>

        <Card padding="md">
          <div className="text-[14px] font-bold text-text-2">Bahan Ajar</div>
          <div className="mt-2 tabular-angka text-[32px] font-extrabold text-ink leading-none">
            {stats.totalModul.toLocaleString("id-ID")}
          </div>
          <p className="mt-1.5 text-[14px] text-text-2">Dokumen tersimpan</p>
        </Card>

        <Card padding="md" className="bg-gold-soft/60 border-gold/40">
          <div className="text-[14px] font-bold text-gold-ink">Token AI Terpakai</div>
          <div className="mt-2 tabular-angka text-[32px] font-extrabold text-ink leading-none">
            {stats.aiTokens.toLocaleString("id-ID")}
          </div>
          <p className="mt-1.5 text-[14px] text-gold-ink">
            {stats.totalRequest.toLocaleString("id-ID")} permintaan
          </p>
        </Card>
      </section>

      {/* 4 Aksi Cepat Admin */}
      <section aria-label="Aksi cepat admin" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <ActionTile
          href="/dashboard/admin/cbt"
          warna="hijau"
          ikon={<ClipboardCheck size={26} strokeWidth={2.2} />}
          judul="Kelola CBT"
          keterangan="Kelas, soal, dan pantau ujian"
        />
        <ActionTile
          href="/dashboard/admin/pengguna"
          warna="biru"
          ikon={<Users size={26} strokeWidth={2.2} />}
          judul="Pengguna"
          keterangan="Setujui dan kelola akun"
        />
        <ActionTile
          href="/dashboard/admin/master-data"
          warna="oranye"
          ikon={<Database size={26} strokeWidth={2.2} />}
          judul="Master Data"
          keterangan="Arsip dokumen & soal"
        />
        <ActionTile
          href="/dashboard/admin/monitoring"
          warna="ungu"
          ikon={<Activity size={26} strokeWidth={2.2} />}
          judul="Monitoring AI"
          keterangan="Pemakaian token & layanan"
        />
      </section>

      {/* Aktivitas Terbaru */}
      <section aria-label="Aktivitas terbaru" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
            Aktivitas terbaru
          </h2>
          <Button asChild variant="secondary" size="md">
            <Link href="/dashboard/admin/logs">Lihat semua</Link>
          </Button>
        </div>

        {aktivitasTerbaru.length === 0 ? (
          <EmptyState
            ikon={<BookOpen size={26} strokeWidth={2.2} />}
            judul="Belum ada aktivitas terbaru."
            deskripsi="Catatan pemakaian sistem akan muncul di sini secara otomatis."
          />
        ) : (
          <div className="space-y-2.5">
            {aktivitasTerbaru.map((log) => {
              const tgl = log.timestamp?.toDate?.();
              const waktuLabel = tgl
                ? tgl.toLocaleString("id-ID", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Baru saja";
              return (
                <ListRow
                  key={log.id}
                  judul={log.aksi || "Aktivitas sistem"}
                  keterangan={`${log.pengguna || "Sistem"} · ${waktuLabel}`}
                  lencana={
                    <Badge variant={log.status === "gagal" ? "bahaya" : "siap"}>
                      {log.status || "Berhasil"}
                    </Badge>
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
