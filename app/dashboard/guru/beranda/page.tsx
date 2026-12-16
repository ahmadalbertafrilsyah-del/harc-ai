"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Users, AlertCircle, FileWarning, Activity,
  CheckCircle2, BookOpen, Calendar,
  BrainCircuit, BarChart4, FileCheck2, ChevronRight,
  type LucideIcon
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

import { db } from "@/lib/firebase";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, doc, deleteDoc, orderBy, where } from "firebase/firestore";
import { MemuatHalaman } from "@/components/Memuat";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";

type AntreanItem = { id: string; nama?: string; kelas?: string; tugas?: string };
type TitikGrafik = { name?: string; nilai?: number; urutanBulan?: number };

/**
 * Sapaan ditentukan sekali saat komponen dibuat, bukan di dalam effect.
 * Aman dari hydration mismatch karena render pertama selalu berupa skeleton.
 */
function sapaanSaatIni() {
  const jam = new Date().getHours();
  if (jam < 11) return "Selamat Pagi";
  if (jam < 15) return "Selamat Siang";
  if (jam < 18) return "Selamat Sore";
  return "Selamat Malam";
}

export default function BerandaGuru() {
  const [isLoading, setIsLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [guruNama, setGuruNama] = useState("");
  const [guruFoto, setGuruFoto] = useState("");
  const [guruSpesialisasi, setGuruSpesialisasi] = useState("");
  const [waktuSapaan] = useState(sapaanSaatIni);
  const [npsnGuru, setNpsnGuru] = useState("");
  const [namaInstansi, setNamaInstansi] = useState("");

  const [stats, setStats] = useState({ siswaAktif: 0, totalKelas: 0, rataRataKelas: 0 });
  const [antrean, setAntrean] = useState<AntreanItem[]>([]);
  const [dataStatistik, setDataStatistik] = useState<TitikGrafik[]>([]);
  const jumlahAntreanAwalRef = useRef<number | null>(null);

  // Pantau sesi login
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(getAuth(), (user) => {
      setUid(user ? user.uid : null);
      if (!user) setIsLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Data milik guru yang sedang login
  useEffect(() => {
    if (!uid) return;

    const unsubProfil = onSnapshot(doc(db, "users", uid), (docSnap) => {
      if (!docSnap.exists()) return;
      const data = docSnap.data();
      setGuruNama(data.nama || "Pendidik");
      setGuruFoto(data.fotoUrl || "");
      setGuruSpesialisasi(data.spesialisasi || "");
      setNpsnGuru(data.npsn || "");
      if (!data.npsn) setNamaInstansi(data.instansi || "");
      setStats((prev) => ({ ...prev, rataRataKelas: data.rataRataKelas || 0 }));
    });

    const unsubKelas = onSnapshot(
      query(collection(db, "manajemen_kelas"), where("guruId", "==", uid)),
      (kelasSnap) => setStats((prev) => ({ ...prev, totalKelas: kelasSnap.size }))
    );

    const unsubAntrean = onSnapshot(
      query(collection(db, "antrean_validasi"), orderBy("timestamp", "desc")),
      (snapshot) => {
        const daftar = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        if (jumlahAntreanAwalRef.current !== null && daftar.length > jumlahAntreanAwalRef.current) {
          void kirimNotifikasiPwa({
            judul: "Tugas Baru Menunggu Tinjauan",
            isi: `Ada ${daftar.length} berkas pada antrean evaluasi Anda.`,
            url: "/dashboard/guru/beranda",
          });
        }
        jumlahAntreanAwalRef.current = daftar.length;
        setAntrean(daftar);
      }
    );

    const unsubGrafik = onSnapshot(
      query(collection(db, "grafik_nilai"), orderBy("urutanBulan", "asc")),
      (snapshot) => {
        setDataStatistik(snapshot.docs.map((d) => d.data() as TitikGrafik));
        setIsLoading(false);
      }
    );

    return () => { unsubProfil(); unsubKelas(); unsubAntrean(); unsubGrafik(); };
  }, [uid]);

  // Data lembaga: hanya dipasang ulang saat NPSN berubah, bukan tiap profil ter-update
  useEffect(() => {
    if (!npsnGuru) return;

    const unsubLembaga = onSnapshot(
      query(collection(db, "users"), where("role", "==", "lembaga"), where("npsn", "==", npsnGuru)),
      (lembagaSnap) => {
        if (!lembagaSnap.empty) {
          const dataLembaga = lembagaSnap.docs[0].data();
          setNamaInstansi(dataLembaga.namaLembaga || dataLembaga.namaInstansi || "");
        } else {
          setNamaInstansi(`NPSN: ${npsnGuru}`);
        }
      }
    );

    const unsubSiswa = onSnapshot(
      query(collection(db, "users"), where("role", "==", "siswa"), where("npsn", "==", npsnGuru)),
      (siswaSnap) => setStats((prev) => ({ ...prev, siswaAktif: siswaSnap.size }))
    );

    return () => { unsubLembaga(); unsubSiswa(); };
  }, [npsnGuru]);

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

  if (isLoading) return <MemuatHalaman label="Memuat Portal Guru..." subLabel="Menyelaraskan data kelas dan analitik" />;

  return (
    <div className="max-w-6xl mx-auto w-full space-y-5 pb-2">
      {/* ============== KOP BERANDA GURU ============== */}
      <header className="pb-5 border-b-2 border-[#15171C] flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
        <div className="flex items-start gap-4 min-w-0">
          <Link
            href="/dashboard/guru/profil"
            title="Lihat & ubah foto profil"
            className="shrink-0 w-14 h-14 rounded-[6px] overflow-hidden bg-[#15171C] border border-[var(--rule)] flex items-center justify-center text-[#F4F2EC] text-lg font-bold hover:opacity-90 transition-opacity"
          >
            {guruFoto ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={guruFoto} alt={guruNama || "Profil Guru"} className="w-full h-full object-cover" />
            ) : (
              (guruNama || "G").charAt(0).toUpperCase()
            )}
          </Link>
          <div className="min-w-0">
            <p className="font-ljk-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold truncate">
              Portal Pendidik · {namaInstansi ? `${namaInstansi}${npsnGuru ? ` (${npsnGuru})` : ""}` : "Instansi Belum Terhubung"}
            </p>
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#15171C] tracking-tight mt-1 leading-tight break-words">
              {waktuSapaan}, {guruNama}
            </h1>
            <p className="text-sm text-[var(--muted)] mt-1 leading-relaxed">
              {guruSpesialisasi ? `${guruSpesialisasi} · ` : ""}
              {antrean.length > 0 ? (
                <>
                  Terdapat <strong className="text-[#15171C] font-semibold">{antrean.length} tugas</strong> menunggu evaluasi hari ini.
                </>
              ) : (
                <>Tidak ada tugas yang menunggu evaluasi. Selamat mengajar hari ini.</>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-ljk-mono text-[11px] uppercase tracking-[0.08em] text-[var(--muted)]">
            <Calendar size={13} /> Tahun Ajaran Ganjil 2026/2027
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/dashboard/guru/generator"
              className="ljk-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <BookOpen size={14} /> Buat Modul
            </Link>
            <Link
              href="/dashboard/guru/asesmen"
              className="ljk-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <BrainCircuit size={14} /> Soal CBT
            </Link>
            <Link
              href="/dashboard/guru/kelas"
              className="px-3.5 py-2 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] text-xs font-semibold text-[#15171C] hover:border-[#15171C] transition-colors inline-flex items-center gap-1.5"
            >
              <Users size={14} /> Kelas &amp; Prestasi
            </Link>
          </div>
        </div>
      </header>

      {/* ============== STATISTIK ============== */}
      <section aria-label="Ringkasan akademik" className="grid grid-cols-2 lg:grid-cols-4 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] divide-y lg:divide-y-0 divide-x divide-[var(--rule)] overflow-hidden">
        <StatCard title="Total Siswa" value={stats.siswaAktif} icon={Users} trend={npsnGuru || "Global"} />
        <StatCard title="Total Kelas" value={stats.totalKelas} icon={BookOpen} trend="Aktif" />
        <StatCard title="Tugas Tertunda" value={antrean.length} icon={AlertCircle} highlight={antrean.length > 0} trend={antrean.length === 0 ? "Tuntas" : "Perlu Tinjauan"} />
        <StatCard title="Rata-rata Nilai" value={stats.rataRataKelas} icon={Activity} trend="Akademik" />
      </section>

      {/* ============== AKSI CEPAT (MOBILE & TABLET) ============== */}
      <nav aria-label="Akses cepat" className="lg:hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <QuickAction href="/dashboard/guru/generator" icon={BookOpen} label="Bahan Ajar" />
          <QuickAction href="/dashboard/guru/asesmen" icon={BrainCircuit} label="Asesmen" />
          <QuickAction href="/dashboard/guru/validasi" icon={FileCheck2} label="Validasi" />
          <QuickAction href="/dashboard/guru/analitik" icon={BarChart4} label="Analitik" />
        </div>
      </nav>

      {/* ============== KONTEN UTAMA ============== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Grafik performa */}
        <section className="lg:col-span-2 bg-[var(--sheet)] rounded-[6px] border border-[var(--rule)] p-5 flex flex-col">
          <div className="flex flex-wrap justify-between items-start gap-2 pb-4 mb-4 border-b border-[var(--rule)]">
            <div className="min-w-0">
              <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Analitik Semester</p>
              <h2 className="text-base font-bold text-[#15171C] mt-0.5">Tren Performa Akademik</h2>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] font-ljk-mono text-[10px] uppercase tracking-[0.06em] text-[#15171C] shrink-0">
              <span className="w-2 h-2 rounded-full bg-[var(--link)]" aria-hidden="true" /> Nilai Rata-rata
            </span>
          </div>

          <div className="flex-1 w-full h-[220px] sm:h-[260px] lg:h-[300px]">
            {dataStatistik.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dataStatistik} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorNilai" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0E6F67" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#0E6F67" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E0D7" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#5E6470" }} dy={8} interval="preserveStartEnd" minTickGap={12} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: "#5E6470" }} width={38} />
                  <Tooltip
                    cursor={{ stroke: "#D9D5CB", strokeWidth: 1 }}
                    contentStyle={{ borderRadius: "6px", border: "1px solid #D9D5CB", backgroundColor: "#FFFDF8", boxShadow: "none", padding: "8px 12px", fontSize: "12px" }}
                  />
                  <Area type="monotone" dataKey="nilai" name="Rata-rata Nilai" stroke="#0E6F67" strokeWidth={2} fillOpacity={1} fill="url(#colorNilai)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center px-4 bg-[var(--paper)] rounded-[4px] border border-dashed border-[var(--rule)]">
                <Activity size={24} className="text-[var(--muted)] mb-2" />
                <p className="text-xs font-bold text-[#15171C]">Belum ada data analitik</p>
                <p className="text-[11px] text-[var(--muted)] mt-0.5">Data muncul setelah penilaian semester berjalan.</p>
              </div>
            )}
          </div>
        </section>

        {/* Antrean tinjauan */}
        <section className="bg-[var(--sheet)] rounded-[6px] border border-[var(--rule)] flex flex-col overflow-hidden lg:max-h-[420px]">
          <div className="px-5 py-3.5 border-b border-[var(--rule)] flex justify-between items-center gap-2">
            <div>
              <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Antrean</p>
              <h2 className="text-sm font-bold text-[#15171C] flex items-center gap-1.5 mt-0.5">
                <FileWarning size={14} className="text-[var(--muted)]" /> Tinjauan Tugas
              </h2>
            </div>
            <span className="font-ljk-mono text-[11px] font-semibold px-2 py-0.5 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] text-[#15171C] shrink-0">
              {antrean.length} berkas
            </span>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-[var(--rule)] max-h-[60vh] lg:max-h-none">
            <AnimatePresence initial={false}>
              {antrean.length > 0 ? (
                antrean.map((item) => (
                  <motion.article
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16 }}
                    className="p-4 space-y-2 hover:bg-[var(--paper)]/60 transition-colors"
                  >
                    <div className="flex justify-between items-center gap-2">
                      <h3 className="font-bold text-[#15171C] text-xs sm:text-[13px] truncate">{item.nama}</h3>
                      <span className="font-ljk-mono px-1.5 py-0.5 bg-[var(--paper)] text-[var(--muted)] border border-[var(--rule)] rounded-[4px] text-[10px] uppercase shrink-0">
                        {item.kelas}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--muted)] line-clamp-2">{item.tugas}</p>
                    <button
                      type="button"
                      onClick={() => handlePeriksaCepat(item.id)}
                      className="w-full py-2 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] hover:border-[#15171C] text-[#15171C] text-xs font-semibold transition-colors flex justify-center items-center gap-1.5"
                    >
                      <CheckCircle2 size={13} /> Tandai Selesai
                    </button>
                  </motion.article>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center px-4">
                  <CheckCircle2 size={24} className="text-[var(--link)] mb-2" />
                  <p className="text-xs font-bold text-[#15171C]">Semua Tugas Tuntas</p>
                  <p className="text-[11px] text-[var(--muted)] mt-0.5">Tidak ada antrean tinjauan saat ini.</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------------------------------- UI ---------------------------------- */

function StatCard({
  title, value, icon: Icon, highlight, trend,
}: {
  title: string; value: number | string; icon: LucideIcon;
  highlight?: boolean; trend: string;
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
      <p className="font-ljk-mono text-[10px] text-[var(--muted)] mt-2 truncate">{trend}</p>
    </div>
  );
}

function QuickAction({ href, icon: Icon, label }: { href: string; icon: LucideIcon; label: string }) {
  return (
    <Link
      href={href}
      className="min-h-[44px] flex items-center justify-between gap-2 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] px-3 py-2 text-xs font-semibold text-[#15171C] hover:border-[#15171C] transition-colors min-w-0"
    >
      <span className="flex items-center gap-2 min-w-0">
        <Icon size={14} className="text-[var(--muted)] shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <ChevronRight size={14} className="text-[var(--muted)] shrink-0" />
    </Link>
  );
}
