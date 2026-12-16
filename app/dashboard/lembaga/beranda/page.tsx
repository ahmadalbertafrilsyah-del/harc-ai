"use client";

import {
  Users, GraduationCap, BookOpen, Activity, ArrowRight,
  CheckCircle2, Clock, AlertTriangle, FileText, FileCheck2, BellRing
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, where, doc } from "firebase/firestore";
import Link from "next/link";
import { MemuatHalaman } from "@/components/Memuat";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";

export default function LembagaBeranda() {
  const [isLoading, setIsLoading] = useState(true);
  const [namaInstansi, setNamaInstansi] = useState("");
  const [currentDate, setCurrentDate] = useState("");
  
  const [stats, setStats] = useState({
    totalGuru: 0,
    totalSiswa: 0,
    totalModul: 0,
    menungguValidasi: 0
  });

  const [logAktivitas, setLogAktivitas] = useState<any[]>([]);
  const menungguAwalRef = useRef<number | null>(null);

  useEffect(() => {
    // Tanggal untuk Aksesibilitas Screen Reader
    const dateOptions: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    setCurrentDate(new Date().toLocaleDateString('id-ID', dateOptions));

    const waktuMs = (m: any) => {
      const t = m.createdAt || m.timestamp; // generator menulis createdAt
      if (!t) return 0;
      if (typeof t.toMillis === "function") return t.toMillis();
      if (t.seconds) return t.seconds * 1000;
      return typeof t === "number" ? t : 0;
    };

    const auth = getAuth();
    let unsubProfil: (() => void) | undefined;
    let unsubGuru: (() => void) | undefined;
    let unsubSiswa: (() => void) | undefined;
    let unsubModulTrigger: (() => void) | undefined;
    let unsubModul: (() => void) | undefined;

    const bersihkanListenerData = () => {
      unsubGuru?.(); unsubGuru = undefined;
      unsubSiswa?.(); unsubSiswa = undefined;
      unsubModulTrigger?.(); unsubModulTrigger = undefined;
      unsubModul?.(); unsubModul = undefined;
    };

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubProfil?.();
      unsubProfil = undefined;
      bersihkanListenerData();

      if (!user) {
        setNamaInstansi("");
        setStats({ totalGuru: 0, totalSiswa: 0, totalModul: 0, menungguValidasi: 0 });
        setLogAktivitas([]);
        setIsLoading(false);
        return;
      }

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (docSnap: any) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        const npsn = data.npsn || data.instansi;
        const namaLembaga = data.namaLembaga || data.namaInstansi || `NPSN: ${npsn}`;

        setNamaInstansi(namaLembaga);

        // Bersihkan listener data lama sebelum membuat yang baru (mencegah kebocoran)
        bersihkanListenerData();

        if (npsn) {
          // 1. Hitung Total Guru
          const qGuru = query(collection(db, "users"), where("role", "==", "guru"), where("npsn", "==", npsn));
          unsubGuru = onSnapshot(qGuru, (snap) => setStats(prev => ({ ...prev, totalGuru: snap.size })));

          // 2. Hitung Total Siswa
          const qSiswa = query(collection(db, "users"), where("role", "==", "siswa"), where("npsn", "==", npsn));
          unsubSiswa = onSnapshot(qSiswa, (snap) => setStats(prev => ({ ...prev, totalSiswa: snap.size })));

          // 3. Data Modul & Aktivitas Guru
          unsubModulTrigger = onSnapshot(qGuru, (guruSnap) => {
            const guruIds = guruSnap.docs.map(g => g.id);
            const guruMap = new Map(guruSnap.docs.map(g => [g.id, g.data().nama]));

            // Bersihkan listener modul sebelumnya agar tidak menumpuk (mencegah kebocoran)
            unsubModul?.(); unsubModul = undefined;

            if (guruIds.length > 0) {
              // Karena Firebase 'in' max 10, untuk skala R&D kita filter di Client Side
              unsubModul = onSnapshot(collection(db, "modul_ajar"), (modulSnap) => {
                const modulSekolahIni = modulSnap.docs
                  .map(d => ({ id: d.id, ...d.data() } as any))
                  .filter(m => guruIds.includes(m.userId));

                const menunggu = modulSekolahIni.filter(m => m.statusValidasi === "menunggu").length;
                if (menungguAwalRef.current !== null && menunggu > menungguAwalRef.current) {
                  void kirimNotifikasiPwa({
                    judul: "Perangkat Ajar Baru Menunggu ACC",
                    isi: `Terdapat ${menunggu} perangkat pembelajaran menunggu validasi Anda.`,
                    url: "/dashboard/lembaga/bahan-ajar",
                  });
                }
                menungguAwalRef.current = menunggu;

                setStats(prev => ({
                  ...prev,
                  totalModul: modulSekolahIni.length,
                  menungguValidasi: menunggu
                }));

                // Generate Log Aktivitas Guru (Pembuatan Modul Ajar)
                const logGuru = modulSekolahIni.map(m => ({
                  id: m.id,
                  tipe: 'guru',
                  aktor: guruMap.get(m.userId) || "Guru",
                  aksi: `Membuat Modul Ajar: ${m.mapel || m.topik}`,
                  waktu: waktuMs(m),
                  status: m.statusValidasi
                }));

                setLogAktivitas(logGuru.sort((a, b) => b.waktu - a.waktu).slice(0, 5));
                setIsLoading(false);
              });
            } else {
              setIsLoading(false);
            }
          });
        } else {
          setIsLoading(false);
        }
      });
    });

    return () => { unsubscribeAuth(); unsubProfil?.(); bersihkanListenerData(); };
  }, []);

  if (isLoading) {
    return <MemuatHalaman label="Memuat Ekosistem..." subLabel="Mengambil data dari database instansi" />;
  }

  return (
    <main className="max-w-6xl mx-auto space-y-5 pb-2">
      {/* Kop Utama */}
      <header className="pb-5 border-b-2 border-[#15171C] flex flex-col md:flex-row md:items-end justify-between gap-4" tabIndex={0}>
        <div className="min-w-0">
          <p className="font-ljk-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold">
            Portal Lembaga · Pusat Komando Institusi
          </p>
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#15171C] tracking-tight mt-1 break-words">
            Dasbor {namaInstansi}
          </h1>
          <p className="text-sm text-[var(--muted)] max-w-2xl leading-relaxed mt-1">
            Pantau aktivitas pendidik, sebaran siswa, dan kualitas bahan ajar secara terpusat.
          </p>
        </div>
        <div className="shrink-0 md:text-right">
          <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Tanggal Sistem</p>
          <p className="font-ljk-mono text-xs font-semibold text-[#15171C] mt-0.5">{currentDate}</p>
        </div>
      </header>

      {/* Notifikasi Tindakan Cepat */}
      {stats.menungguValidasi > 0 && (
        <section
          aria-labelledby="alert-validasi"
          className="bg-[var(--ragu)]/50 border border-[var(--ragu-line)] rounded-[6px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-start gap-3 min-w-0">
            <BellRing size={18} className="text-[#8A5A0B] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="alert-validasi" className="text-sm font-bold text-[#15171C]">
                Tindakan Diperlukan: Validasi Dokumen
              </h2>
              <p className="text-xs sm:text-sm text-[var(--muted)] mt-0.5">
                Terdapat <strong className="text-[#15171C] font-semibold">{stats.menungguValidasi}</strong> modul / bahan ajar menunggu persetujuan (ACC) sebelum bisa diakses siswa.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/lembaga/bahan-ajar"
            className="ljk-btn-primary px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
            aria-label={`Tinjau ${stats.menungguValidasi} dokumen sekarang`}
          >
            <FileCheck2 size={15} aria-hidden="true" /> Tinjau Sekarang
          </Link>
        </section>
      )}

      {/* Kartu Metrik - Datar & Simetris */}
      <section aria-label="Metrik Utama Institusi" className="grid grid-cols-1 sm:grid-cols-3 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule)] overflow-hidden">
        <article className="p-5 flex flex-col justify-between" tabIndex={0}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Pendidik</span>
              <Users size={15} className="text-[var(--muted)]" aria-hidden="true" />
            </div>
            <h2 className="text-3xl font-extrabold text-[#15171C] tabular-nums mt-3 leading-none">
              <span className="sr-only">Total pendidik terdaftar adalah </span>{stats.totalGuru}
            </h2>
            <p className="text-xs text-[var(--muted)] mt-2">Guru terdaftar di institusi ini</p>
          </div>
          <Link
            href="/dashboard/lembaga/guru"
            className="mt-4 pt-3 border-t border-[var(--rule)] flex items-center justify-between text-xs font-semibold text-[#15171C] hover:text-[var(--link)] transition-colors"
            aria-label="Buka halaman kelola data guru"
          >
            Kelola Guru <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>

        <article className="p-5 flex flex-col justify-between" tabIndex={0}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Siswa</span>
              <GraduationCap size={15} className="text-[var(--muted)]" aria-hidden="true" />
            </div>
            <h2 className="text-3xl font-extrabold text-[#15171C] tabular-nums mt-3 leading-none">
              <span className="sr-only">Total siswa terdaftar adalah </span>{stats.totalSiswa}
            </h2>
            <p className="text-xs text-[var(--muted)] mt-2">Peserta didik aktif tersinkronisasi</p>
          </div>
          <Link
            href="/dashboard/lembaga/siswa"
            className="mt-4 pt-3 border-t border-[var(--rule)] flex items-center justify-between text-xs font-semibold text-[#15171C] hover:text-[var(--link)] transition-colors"
            aria-label="Buka halaman kelola data siswa"
          >
            Kelola Siswa <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>

        <article className="p-5 flex flex-col justify-between" tabIndex={0}>
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Dokumen</span>
              <BookOpen size={15} className="text-[var(--muted)]" aria-hidden="true" />
            </div>
            <h2 className="text-3xl font-extrabold text-[#15171C] tabular-nums mt-3 leading-none">
              <span className="sr-only">Total dokumen bahan ajar adalah </span>{stats.totalModul}
            </h2>
            <p className="text-xs text-[var(--muted)] mt-2">Bahan ajar &amp; soal digenerate AI</p>
          </div>
          <Link
            href="/dashboard/lembaga/bahan-ajar"
            className="mt-4 pt-3 border-t border-[var(--rule)] flex items-center justify-between text-xs font-semibold text-[#15171C] hover:text-[var(--link)] transition-colors"
            aria-label="Buka halaman tinjauan dokumen"
          >
            Tinjau Dokumen <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>
      </section>

      {/* Bagian Log Aktivitas */}
      <section aria-labelledby="log-heading" className="bg-[var(--sheet)] rounded-[6px] border border-[var(--rule)] flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-[var(--rule)] flex justify-between items-center">
          <div>
            <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Riwayat Terbaru</p>
            <h2 id="log-heading" className="text-base font-bold text-[#15171C] flex items-center gap-2 mt-0.5">
              <Activity size={16} className="text-[var(--muted)] shrink-0" aria-hidden="true" /> Log Aktivitas Ekosistem
            </h2>
          </div>
        </header>

        <div>
          {logAktivitas.length > 0 ? (
            <ul className="divide-y divide-[var(--rule)]" role="list">
              {logAktivitas.map((log: any, idx: number) => (
                <li
                  key={log.id || idx}
                  className="px-5 py-3.5 hover:bg-[var(--paper)]/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 outline-none"
                  tabIndex={0}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true">
                      {log.tipe === "guru" ? <FileText size={15} /> : <Users size={15} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#15171C] break-words">{log.aksi}</p>
                      <p className="text-xs text-[var(--muted)] mt-0.5">
                        Oleh <strong className="text-[#15171C] font-medium">{log.aktor}</strong> ·{" "}
                        <span className="font-ljk-mono text-[11px]">
                          {log.waktu
                            ? `${new Date(log.waktu).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })} ${new Date(log.waktu).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} WIB`
                            : "Baru saja"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 pl-7 sm:pl-0" aria-hidden="true">
                    {log.status === "disetujui" ? (
                      <span className="font-ljk-mono text-[10px] uppercase tracking-[0.06em] font-semibold text-[var(--ok-fg)] bg-[var(--ok-bg)] px-2 py-0.5 rounded-[4px] border border-[var(--ok-fg)]/20 inline-flex items-center gap-1">
                        <CheckCircle2 size={11} /> Disetujui
                      </span>
                    ) : log.status === "menunggu" ? (
                      <span className="font-ljk-mono text-[10px] uppercase tracking-[0.06em] font-semibold text-[#8A5A0B] bg-[var(--ragu)] px-2 py-0.5 rounded-[4px] border border-[var(--ragu-line)] inline-flex items-center gap-1">
                        <Clock size={11} /> Menunggu
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center justify-center min-h-[200px] text-[var(--muted)] px-4">
              <AlertTriangle size={28} className="mb-3 opacity-40" aria-hidden="true" />
              <p className="text-sm font-bold text-[#15171C]">Belum ada aktivitas terekam.</p>
              <p className="text-xs mt-1 text-center max-w-sm">Riwayat pembuatan modul ajar oleh guru dan pendaftaran siswa akan muncul di sini.</p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}