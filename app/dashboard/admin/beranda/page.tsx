"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  collection,
  onSnapshot,
  query,
  orderBy,
  limit,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { StempelStatus, WordmarkLjk } from "@/components/ljk";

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
      <div className="max-w-[1160px] mx-auto space-y-6">
        <div className="h-16 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const engineOnline = statusEngine.toLowerCase() === "online";

  return (
    <main className="max-w-[1160px] mx-auto space-y-6 pb-4">
      {/* Header Ikhtisar Sistem — Tipografi & Garis (Anti AI Slop) */}
      <header className="border-b-[2px] border-[#15171C] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <WordmarkLjk sublabel="IKHTISAR SISTEM ADMIN" />
          <h1 className="mt-2 font-ljk-sans font-extrabold text-[26px] sm:text-[32px] leading-tight tracking-[-0.03em] text-[#15171C]">
            Beranda Server Inti
          </h1>
          <p className="mt-1 text-[13.5px] text-[var(--muted)]">
            Sinkronisasi database aktif · {currentDate}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <StempelStatus
            status={engineOnline ? "dibuka" : "berakhir"}
            label={`MESIN LLM: ${statusEngine.toUpperCase()}`}
          />
          <Link
            href="/dashboard/admin/cbt"
            className="ljk-btn-primary px-4 min-h-[38px] text-[13px] inline-flex items-center gap-1.5"
          >
            <span>Kelola CBT</span>
            <span className="font-ljk-mono">→</span>
          </Link>
        </div>
      </header>

      {/* Banner Pengajuan Akun Pending */}
      {pengajuanPending > 0 && (
        <section className="bg-[var(--ragu)]/65 border border-dashed border-[var(--ragu-line)] rounded-[6px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A4700]">
              PERLU VALIDASI
            </div>
            <p className="mt-0.5 text-[14px] text-[#15171C]">
              Terdapat <strong>{pengajuanPending} pengajuan akun</strong> menunggu persetujuan
              admin.
            </p>
          </div>
          <Link
            href="/dashboard/admin/pengguna"
            className="ljk-btn-primary px-4 min-h-[40px] text-[13px] inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>Tinjau pengajuan</span>
            <span className="font-ljk-mono">→</span>
          </Link>
        </section>
      )}

      {/* 4 Metrik Utama — Kertas & Tipografi Mono (tanpa kotak ikon bulat warna-warni / garis tepi kiri) */}
      <section aria-label="Metrik utama sistem" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 flex flex-col justify-between">
          <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            TOTAL PENDIDIK
          </div>
          <div className="mt-2 font-ljk-mono text-[32px] sm:text-[36px] font-semibold leading-none text-[#15171C] tabular-nums">
            {stats.totalGuru.toLocaleString("id-ID")}
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">Akun guru terdaftar</p>
        </div>

        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 flex flex-col justify-between">
          <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            PESERTA DIDIK
          </div>
          <div className="mt-2 font-ljk-mono text-[32px] sm:text-[36px] font-semibold leading-none text-[#15171C] tabular-nums">
            {stats.totalSiswa.toLocaleString("id-ID")}
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">
            + {stats.totalPesertaCbt.toLocaleString("id-ID")} peserta CBT publik
          </p>
        </div>

        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 flex flex-col justify-between">
          <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
            TOTAL MODUL AJAR
          </div>
          <div className="mt-2 font-ljk-mono text-[32px] sm:text-[36px] font-semibold leading-none text-[#15171C] tabular-nums">
            {stats.totalModul.toLocaleString("id-ID")}
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">Dokumen perangkat ajar</p>
        </div>

        <Link
          href="/dashboard/admin/monitoring"
          className="bg-[var(--sheet)] border-[1.5px] border-[#15171C] rounded-[6px] p-5 flex flex-col justify-between hover:bg-[var(--paper)]/40 transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
              TOKEN AI TERPAKAI
            </span>
            <span className="font-ljk-mono text-[11px] text-[var(--muted)]">LIVE</span>
          </div>
          <div className="mt-2 font-ljk-mono text-[32px] sm:text-[36px] font-semibold leading-none text-[#15171C] tabular-nums">
            {stats.aiTokens.toLocaleString("id-ID")}
          </div>
          <p className="mt-2 text-[12.5px] text-[var(--muted)]">
            {stats.totalRequest > 0
              ? `${stats.totalRequest.toLocaleString("id-ID")} permintaan AI tercatat`
              : "Pemakaian otomatis bertambah setiap panggilan AI"}
          </p>
        </Link>
      </section>

      {/* Log Aktivitas & Status Layanan Inti */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Log Aktivitas AI Terbaru */}
        <section className="lg:col-span-8 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-hidden">
          <header className="px-5 py-3.5 border-b border-[var(--rule)] flex items-center justify-between gap-3">
            <span className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
              LOG AKTIVITAS AI TERBARU
            </span>
            <Link
              href="/dashboard/admin/logs"
              className="text-[12.5px] font-semibold text-[var(--link)] hover:underline underline-offset-4"
            >
              Lihat semua →
            </Link>
          </header>

          {aktivitasTerbaru.length === 0 ? (
            <div className="py-12 text-center text-[13.5px] text-[var(--muted)]">
              Belum ada aktivitas AI terekam.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--rule)]">
              {aktivitasTerbaru.map((log) => {
                const sukses =
                  log.status?.toLowerCase() === "sukses" || !log.status;
                const jam = log.timestamp?.toDate
                  ? log.timestamp
                      .toDate()
                      .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
                      .replace(":", ".")
                  : "Baru saja";

                return (
                  <li
                    key={log.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[var(--paper)]/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold text-[#15171C] truncate">
                        {log.aksi || "Permintaan AI"}
                      </div>
                      <div className="text-[12px] text-[var(--muted)] mt-0.5 truncate">
                        Oleh: {log.pengguna || "Sistem"}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-ljk-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                          sukses
                            ? "border-[var(--link)] text-[var(--link)]"
                            : "border-[var(--ljk-danger)]/50 text-[var(--ljk-danger)]"
                        }`}
                      >
                        {sukses ? "SUKSES" : "GALAT"}
                      </span>
                      <span className="font-ljk-mono text-[11.5px] text-[var(--muted)]">
                        {jam}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Status Layanan Inti & Akses Cepat */}
        <aside className="lg:col-span-4 space-y-4">
          <section className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-hidden">
            <header className="px-5 py-3.5 border-b border-[var(--rule)]">
              <span className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                STATUS LAYANAN INTI
              </span>
            </header>
            <div className="divide-y divide-[var(--rule)] px-5 text-[13.5px]">
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="font-medium text-[#15171C]">Firebase Firestore</span>
                <span className="font-ljk-mono text-[10.5px] font-semibold text-[var(--link)]">
                  TERHUBUNG
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="font-medium text-[#15171C]">Mesin LLM Utama</span>
                <span
                  className={`font-ljk-mono text-[10.5px] font-semibold uppercase ${
                    engineOnline ? "text-[var(--link)]" : "text-[var(--ljk-danger)]"
                  }`}
                >
                  {statusEngine}
                </span>
              </div>
              <div className="py-3.5 flex items-center justify-between gap-2">
                <span className="font-medium text-[#15171C]">Modul CBT Publik</span>
                <span className="font-ljk-mono text-[10.5px] font-semibold text-[var(--link)]">
                  AKTIF
                </span>
              </div>
            </div>
          </section>

          <section className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 space-y-2.5">
            <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">
              AKSES CEPAT
            </div>
            <div className="flex flex-col divide-y divide-[var(--rule)] text-[13.5px] font-semibold text-[#15171C]">
              <Link
                href="/dashboard/admin/cbt"
                className="py-2.5 flex items-center justify-between hover:text-[var(--ljk-ink)]"
              >
                <span>Kelas &amp; Ujian CBT</span>
                <span className="font-ljk-mono text-[12px] text-[var(--muted)]">→</span>
              </Link>
              <Link
                href="/dashboard/admin/pengguna"
                className="py-2.5 flex items-center justify-between hover:text-[var(--ljk-ink)]"
              >
                <span>Manajemen Pengguna</span>
                <span className="font-ljk-mono text-[12px] text-[var(--muted)]">→</span>
              </Link>
              <Link
                href="/dashboard/admin/monitoring"
                className="py-2.5 flex items-center justify-between hover:text-[var(--ljk-ink)]"
              >
                <span>Monitoring Token AI</span>
                <span className="font-ljk-mono text-[12px] text-[var(--muted)]">→</span>
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
