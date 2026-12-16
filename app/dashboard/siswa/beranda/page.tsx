"use client";

import {
  BookOpen, Target, Sparkles, TrendingUp, ArrowRight, Activity,
  ClipboardList, Award, CalendarDays, ChevronRight, Trophy, Zap, type LucideIcon,
} from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import { db } from "@/lib/firebase";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, where, doc } from "firebase/firestore";
import Link from "next/link";
import { MemuatHalaman } from "@/components/Memuat";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";

function sapaan() {
  const j = new Date().getHours();
  if (j < 11) return "Selamat pagi";
  if (j < 15) return "Selamat siang";
  if (j < 18) return "Selamat sore";
  return "Selamat malam";
}

type Kelas = { id: string; nama?: string; mapel?: string; guruId?: string };
type Riwayat = { id: string; idUjian?: string; judulUjian?: string; kelas?: string; nilai?: number; timestamp?: any };
type Ujian = { id: string; kelasId?: string; pengaturan?: { judul?: string; jenisUjian?: string; waktuMenit?: number } };

const waktuMs = (t: any) => {
  try {
    if (!t) return 0;
    if (typeof t.toMillis === "function") return t.toMillis();
    if (t.seconds) return t.seconds * 1000;
    if (typeof t === "number") return t;
  } catch { /* abaikan */ }
  return 0;
};

export default function BerandaSiswa() {
  const [isLoading, setIsLoading] = useState(true);
  const [profil, setProfil] = useState<any>({});
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [riwayat, setRiwayat] = useState<Riwayat[]>([]);
  const [semuaUjian, setSemuaUjian] = useState<Ujian[]>([]);
  const [waktuSapaan] = useState(sapaan);
  const jumlahTugasAwalRef = useRef<number | null>(null);

  // Profil & kelas yang diikuti
  useEffect(() => {
    let unsubProfil: (() => void) | undefined;
    let unsubKelas: (() => void) | undefined;
    let unsubRiwayat: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(getAuth(), (user) => {
      unsubProfil?.(); unsubProfil = undefined;
      unsubKelas?.(); unsubKelas = undefined;
      unsubRiwayat?.(); unsubRiwayat = undefined;
      if (!user) { setIsLoading(false); return; }

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (snap) => {
        if (snap.exists()) setProfil(snap.data());
      });

      unsubKelas = onSnapshot(
        query(collection(db, "manajemen_kelas"), where("peserta", "array-contains", user.uid)),
        (snap) => {
          setKelas(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Kelas)));
          setIsLoading(false);
        }
      );

      unsubRiwayat = onSnapshot(
        query(collection(db, "jawaban_siswa"), where("uid", "==", user.uid)),
        (snap) => setRiwayat(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Riwayat)))
      );
    });
    return () => { unsubAuth(); unsubProfil?.(); unsubKelas?.(); unsubRiwayat?.(); };
  }, []);

  // Asesmen di seluruh kelas yang diikuti (untuk menghitung tugas aktif)
  useEffect(() => {
    const ids = kelas.map((k) => k.id).slice(0, 10); // batas Firestore untuk "in"
    if (ids.length === 0) { setSemuaUjian([]); return; }
    const unsub = onSnapshot(
      query(collection(db, "bank_soal"), where("kelasId", "in", ids)),
      (snap) => setSemuaUjian(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Ujian)))
    );
    return () => unsub();
  }, [kelas]);

  const idSelesai = useMemo(() => new Set(riwayat.map((r) => r.idUjian)), [riwayat]);

  const rataRata = useMemo(() => {
    const nilai = riwayat.map((r) => Number(r.nilai)).filter((n) => !Number.isNaN(n));
    if (nilai.length === 0) return null;
    return Math.round(nilai.reduce((a, b) => a + b, 0) / nilai.length);
  }, [riwayat]);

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

  const riwayatTerbaru = useMemo(
    () => [...riwayat].sort((a, b) => waktuMs(b.timestamp) - waktuMs(a.timestamp)).slice(0, 4),
    [riwayat]
  );

  const namaKelasById = useMemo(() => {
    const m = new Map<string, string>();
    kelas.forEach((k) => m.set(k.id, k.nama || "Kelas"));
    return m;
  }, [kelas]);

  if (isLoading) {
    return <MemuatHalaman label="Memuat Portal Belajar..." subLabel="Menyiapkan kelas dan asesmen aktif" />;
  }

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5 pb-2">
      {/* ============== KOP BERANDA SISWA ============== */}
      <header className="pb-5 border-b-2 border-[#15171C] flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
        <div className="min-w-0 lg:max-w-2xl">
          <p className="font-ljk-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold">
            Portal Pelajar · {profil.kelas || "Kelas belum diatur"}
          </p>
          <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#15171C] tracking-tight mt-1 leading-tight break-words">
            {waktuSapaan}, {profil.nama || "Pelajar"}
          </h1>
          <p className="text-sm text-[var(--muted)] leading-relaxed mt-1">
            {tugasAktif.length > 0 ? (
              <>
                Terdapat <strong className="text-[#15171C] font-semibold">{tugasAktif.length} asesmen</strong> yang menantimu.
                Selesaikan untuk menambah wawasan dan poin belajarmu.
              </>
            ) : (
              <>Semua asesmen telah kamu selesaikan. Teruslah menjaga semangat belajar yang baik.</>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2 mt-4">
            <Link
              href="/dashboard/siswa/ruang-kelas"
              className="ljk-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <BookOpen size={14} className="shrink-0" /> Ruang Kelas
            </Link>
            <Link
              href="/dashboard/siswa/latihan"
              className="ljk-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Trophy size={14} className="shrink-0" /> Arena Latihan
            </Link>
            <Link
              href="/dashboard/siswa/raport"
              className="px-3.5 py-2 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] text-xs font-semibold text-[#15171C] hover:border-[#15171C] transition-colors inline-flex items-center gap-1.5"
            >
              <Award size={14} className="shrink-0" /> Lihat Raport
            </Link>
          </div>
        </div>

        {/* Kartu XP & Gelar Prestasi */}
        {(() => {
          const xp = Number(profil.xpPoints) || 0;
          const tier =
            xp >= 1500 ? { nama: "Maestro HARC", target: 2500 }
            : xp >= 800 ? { nama: "Juara Utama", target: 1500 }
            : xp >= 400 ? { nama: "Bintang Kelas", target: 800 }
            : xp >= 150 ? { nama: "Penjelajah Ilmu", target: 400 }
            : { nama: "Pelajar Pemula", target: 150 };
          const persen = Math.min(100, Math.round((xp / tier.target) * 100));
          return (
            <div className="shrink-0 w-full lg:w-[230px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-ljk-mono text-[10px] uppercase tracking-[0.1em] text-[var(--muted)]">{tier.nama}</span>
                <Sparkles size={13} className="text-[var(--ljk-ink)]" />
              </div>
              <p className="font-ljk-mono text-2xl font-bold text-[#15171C] tabular-nums leading-none mt-2">
                {xp}<span className="text-xs font-normal text-[var(--muted)] ml-1">XP</span>
              </p>
              <div className="w-full h-1.5 rounded-full bg-[var(--paper)] border border-[var(--rule)] overflow-hidden mt-3">
                <div className="h-full bg-[#15171C] transition-all duration-500" style={{ width: `${persen}%` }} />
              </div>
              <p className="font-ljk-mono text-[10px] text-[var(--muted)] mt-1.5">Target naik level: {tier.target} XP</p>
            </div>
          );
        })()}
      </header>

      {/* Strip Arena Latihan */}
      <Link
        href="/dashboard/siswa/latihan"
        className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-5 rounded-[6px] bg-[var(--sheet)] border border-[var(--rule)] hover:border-[#15171C] transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <Zap size={18} className="text-[var(--ljk-ink)] shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#15171C] truncate">
              Tingkatkan Skormu di Arena Latihan Mandiri
            </p>
            <p className="text-xs text-[var(--muted)] truncate mt-0.5">
              Kerjakan kuis interaktif AI dengan pembahasan instan &amp; raih peringkat teratas sekolah.
            </p>
          </div>
        </div>
        <span className="font-ljk-mono text-[11px] uppercase tracking-[0.08em] font-semibold text-[#15171C] inline-flex items-center gap-1 shrink-0 group-hover:text-[var(--link)]">
          Buka Arena <ArrowRight size={13} />
        </span>
      </Link>

      {/* ============== STATISTIK ============== */}
      <section aria-label="Ringkasan belajar" className="grid grid-cols-1 sm:grid-cols-3 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] divide-y sm:divide-y-0 sm:divide-x divide-[var(--rule)] overflow-hidden">
        <StatCard title="Kelas Diikuti" value={kelas.length} icon={BookOpen} info="Terdaftar" />
        <StatCard
          title="Tugas Aktif" value={tugasAktif.length} icon={Target}
          info={tugasAktif.length === 0 ? "Tuntas" : "Perlu dikerjakan"} highlight={tugasAktif.length > 0}
        />
        <StatCard
          title="Rata-rata Nilai" value={rataRata === null ? "—" : rataRata} icon={TrendingUp}
          info={rataRata === null ? "Belum ada" : rataRata >= 75 ? "Sangat baik" : "Terus tingkatkan"}
        />
      </section>

      {/* ============== KONTEN UTAMA ============== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Tugas mendatang */}
        <section className="lg:col-span-2 bg-[var(--sheet)] rounded-[6px] border border-[var(--rule)] flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--rule)] flex justify-between items-center gap-2">
            <div>
              <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Jadwal</p>
              <h2 className="text-sm font-bold text-[#15171C] flex items-center gap-1.5 mt-0.5">
                <ClipboardList size={15} className="text-[var(--muted)]" /> Asesmen yang Perlu Dikerjakan
              </h2>
            </div>
            <span className="font-ljk-mono text-[11px] font-semibold px-2 py-0.5 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] text-[#15171C] shrink-0">
              {tugasAktif.length} aktif
            </span>
          </div>

          <div className="divide-y divide-[var(--rule)]">
            {tugasAktif.length > 0 ? (
              tugasAktif.slice(0, 5).map((u) => (
                <Link
                  key={u.id}
                  href="/dashboard/siswa/ruang-kelas"
                  className="flex items-center gap-3 px-5 py-3.5 hover:bg-[var(--paper)]/60 transition-colors group"
                >
                  <Activity size={16} className="text-[var(--muted)] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-[#15171C] text-sm truncate">{u.pengaturan?.judul || "Asesmen"}</h3>
                    <p className="font-ljk-mono text-[11px] text-[var(--muted)] truncate mt-0.5">
                      {namaKelasById.get(u.kelasId || "") || "Kelas"} · {u.pengaturan?.jenisUjian || "Tugas"} · {u.pengaturan?.waktuMenit || 60} menit
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-[var(--muted)] group-hover:text-[#15171C] shrink-0 transition-colors" />
                </Link>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                <Award size={24} className="text-[var(--link)] mb-2" />
                <p className="text-xs font-bold text-[#15171C]">Tidak ada asesmen tertunda</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">Semua tugas sudah kamu selesaikan. Kerja bagus!</p>
              </div>
            )}
          </div>
        </section>

        {/* Aktivitas terakhir */}
        <section className="bg-[var(--sheet)] rounded-[6px] border border-[var(--rule)] flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--rule)]">
            <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Hasil</p>
            <h2 className="text-sm font-bold text-[#15171C] flex items-center gap-1.5 mt-0.5">
              <CalendarDays size={15} className="text-[var(--muted)]" /> Nilai Terbaru
            </h2>
          </div>

          <div className="divide-y divide-[var(--rule)] flex-1">
            {riwayatTerbaru.length > 0 ? (
              riwayatTerbaru.map((r) => {
                const n = Math.round(Number(r.nilai) || 0);
                const warna = n >= 75 ? "text-[var(--ok-fg)]" : n >= 60 ? "text-[#8A5A0B]" : "text-[var(--ljk-danger)]";
                return (
                  <div key={r.id} className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--paper)]/60 transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#15171C] text-xs sm:text-[13px] truncate">{r.judulUjian || "Asesmen"}</p>
                      <p className="font-ljk-mono text-[10px] text-[var(--muted)] truncate mt-0.5">{r.kelas || "Umum"}</p>
                    </div>
                    <span className={`font-ljk-mono text-lg font-bold tabular-nums shrink-0 ${warna}`}>{n}</span>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                <Award size={24} className="text-[var(--muted)] opacity-50 mb-2" />
                <p className="text-xs font-bold text-[#15171C]">Belum ada nilai</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">Selesaikan asesmen untuk melihat hasilnya.</p>
              </div>
            )}
          </div>
          <Link
            href="/dashboard/siswa/raport"
            className="border-t border-[var(--rule)] px-5 py-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-[#15171C] hover:bg-[var(--paper)] transition-colors"
          >
            Lihat semua di Raport <ArrowRight size={13} />
          </Link>
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------- UI ---------------------------------- */

function StatCard({
  title, value, icon: Icon, info, highlight,
}: {
  title: string; value: number | string; icon: LucideIcon;
  info: string; highlight?: boolean;
}) {
  return (
    <div className="p-4 sm:p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2">
        <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] truncate">{title}</span>
        <Icon size={14} className={highlight ? "text-[var(--ljk-ink)] shrink-0" : "text-[var(--muted)] shrink-0"} />
      </div>
      <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums leading-none mt-3 ${highlight ? "text-[var(--ljk-ink)]" : "text-[#15171C]"}`}>
        {value}
      </p>
      <p className="font-ljk-mono text-[10px] text-[var(--muted)] mt-2 truncate">{info}</p>
    </div>
  );
}
