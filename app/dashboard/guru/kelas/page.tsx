"use client";

import React, { useState, useEffect, useMemo, FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Plus, Loader2, Key, ArrowLeft, CheckCircle2, X,
  Save, Trash2, ArrowDownToLine, SlidersHorizontal, Trophy, Target, Award, Sparkles,
} from "lucide-react";
import { Teachers } from "next/font/google";
import { db } from "@/lib/firebase"; 
import { collection, onSnapshot, query, addDoc, serverTimestamp, doc, where, getDoc, setDoc } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { MemuatHalaman } from "@/components/Memuat";
import { tampilkanNotifikasi } from "@/lib/notifikasiPwa";

const teachersFont = Teachers({ subsets: ["latin"], weight: ["400", "600", "700"], display: "swap" });

export default function ManajemenKelas() {
  const [isLoading, setIsLoading] = useState(true);
  const [kelasData, setKelasData] = useState<any[]>([]);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [guruNpsn, setGuruNpsn] = useState<string>("");
  const [daftarSiswaGlobal, setDaftarSiswaGlobal] = useState<any[]>([]);
  const [daftarSiswaPeserta, setDaftarSiswaPeserta] = useState<any[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newClass, setNewClass] = useState({ nama: "", mapel: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedClass, setSelectedClass] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<"siswa" | "prestasi" | "rekap">("siswa");

  // === STATE PRESTASI & ASESMEN KELAS ===
  const [ujianKelas, setUjianKelas] = useState<any[]>([]);
  const [jawabanKelas, setJawabanKelas] = useState<any[]>([]);

  // === STATE REKAP NILAI ===
  const [kkm, setKkm] = useState(75); 
  const [nilai, setNilai] = useState<Record<string, Record<string, number>>>({});
  const [isPengaturanNilaiOpen, setIsPengaturanNilaiOpen] = useState(false);
  const [indikatorNilai, setIndikatorNilai] = useState([{ id: "harian", nama: "N. Harian", bobot: 40 }, { id: "pts", nama: "N. PTS", bobot: 30 }, { id: "pas", nama: "N. PAS", bobot: 30 }, { id: "praktik", nama: "Praktik", bobot: 0 } ]);
  const [isSubmittingRekap, setIsSubmittingRekap] = useState(false);
  const [statusPesanRekap, setStatusPesanRekap] = useState<{tipe: "sukses"|"error", teks: string} | null>(null);


  // === 1. TARIK DATA AWAL ===
  useEffect(() => {
    const auth = getAuth();
    let unsubProfil: (() => void) | undefined;
    let unsubKelas: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubProfil?.(); unsubProfil = undefined;
      unsubKelas?.(); unsubKelas = undefined;
      if (user) {
        setUserUid(user.uid);
        unsubProfil = onSnapshot(doc(db, "users", user.uid), (docSnap) => { if(docSnap.exists()){ setGuruNpsn(docSnap.data().npsn || docSnap.data().instansi || ""); }});
        unsubKelas = onSnapshot(query(collection(db, "manajemen_kelas"), where("guruId", "==", user.uid)), (snapshot) => {
          setKelasData(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
          setIsLoading(false);
        });
      } else {
        setIsLoading(false);
      }
    });
    return () => { unsubscribeAuth(); unsubProfil?.(); unsubKelas?.(); };
  }, []);

  useEffect(() => {
    if (!guruNpsn) return;
    const unsub = onSnapshot(
      query(collection(db, "users"), where("role", "==", "siswa"), where("npsn", "==", guruNpsn)),
      (snap) => setDaftarSiswaGlobal(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    );
    return () => unsub();
  }, [guruNpsn]);

  const realClassData = selectedClass ? (kelasData.find(k => k.id === selectedClass.id) || selectedClass) : null;
  const pesertaIdsKey = Array.isArray(realClassData?.peserta) ? realClassData.peserta.join(",") : "";

  // Ambil profil siswa langsung berdasarkan daftar UID peserta di kelas (tidak bergantung pada kesamaan NPSN)
  useEffect(() => {
    const ids: string[] = Array.isArray(realClassData?.peserta) ? realClassData.peserta.filter(Boolean) : [];
    if (ids.length === 0) {
      setDaftarSiswaPeserta([]);
      return;
    }
    let batal = false;
    Promise.all(
      ids.map(async (uid) => {
        try {
          const snap = await getDoc(doc(db, "users", uid));
          if (snap.exists()) return { id: snap.id, ...snap.data() };
        } catch { /* abaikan jika tidak terbaca */ }
        return null;
      })
    ).then((hasil) => {
      if (!batal) setDaftarSiswaPeserta(hasil.filter(Boolean));
    });
    return () => { batal = true; };
  }, [pesertaIdsKey]);

  const siswaKelasAsli = useMemo(() => {
    if (!realClassData) return [];
    const peta = new Map<string, any>();

    daftarSiswaPeserta.forEach((s) => peta.set(s.id, s));

    daftarSiswaGlobal.forEach((s) => {
      if ((realClassData.peserta?.includes(s.id) || s.kelas === realClassData.nama) && !peta.has(s.id)) {
        peta.set(s.id, s);
      }
    });

    // Fallback: bila siswa sudah pernah mengirim jawaban di kelas ini namun dokumen user belum termuat
    jawabanKelas.forEach((j) => {
      const uid = j.uid || j.siswaId;
      if (uid && !peta.has(uid)) {
        peta.set(uid, {
          id: uid,
          nama: j.nama || "Siswa",
          nisn: j.nisn || "-",
          email: "-",
        });
      }
    });

    return Array.from(peta.values()).sort((a, b) =>
      String(a.nama || "").localeCompare(String(b.nama || ""), "id")
    );
  }, [realClassData, daftarSiswaPeserta, daftarSiswaGlobal, jawabanKelas]);

  // === 2. FETCH REKAP NILAI & PRESTASI ASESMEN ===
  useEffect(() => {
    const fetchRekapNilai = async () => {
      if (!selectedClass) return;
      try {
        const rekapSnap = await getDoc(doc(db, "rekap_nilai", selectedClass.id));
        let currentNilai: Record<string, Record<string, number>> = {};
        if (rekapSnap.exists()) {
          const dataServer = rekapSnap.data();
          if (dataServer.kkm) setKkm(dataServer.kkm);
          if (dataServer.indikator) setIndikatorNilai(dataServer.indikator);
          if (dataServer.dataNilai) { currentNilai = dataServer.dataNilai; }
        }
        siswaKelasAsli.forEach(s => { if(!currentNilai[s.id]) currentNilai[s.id] = {}; });
        setNilai(currentNilai);
      } catch {}
    };
    fetchRekapNilai();
  }, [selectedClass, siswaKelasAsli]);

  useEffect(() => {
    if (!selectedClass) { setUjianKelas([]); setJawabanKelas([]); return; }
    const unsubUjian = onSnapshot(
      query(collection(db, "bank_soal"), where("kelasId", "==", selectedClass.id)),
      (snap) => setUjianKelas(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const unsubJawaban = onSnapshot(
      query(collection(db, "jawaban_siswa"), where("kelas", "==", selectedClass.nama)),
      (snap) => setJawabanKelas(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    return () => { unsubUjian(); unsubJawaban(); };
  }, [selectedClass]);

  // ==========================================
  // SEMUA FUNCTION HANDLERS
  // ==========================================

  const handleBuatKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.nama || !newClass.mapel || !userUid) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, "manajemen_kelas"), { nama: newClass.nama, mapel: newClass.mapel, npsn: guruNpsn || "", kode: Math.floor(100000 + Math.random() * 900000).toString(), siswa: 0, peserta: [], status: "Aktif", guruId: userUid, timestamp: serverTimestamp() });
      setIsModalOpen(false); setNewClass({ nama: "", mapel: "" });
      tampilkanNotifikasi({ tipe: "sukses", judul: "Kelas Dibuat", pesan: `Kelas ${newClass.nama} siap digunakan.` });
    } catch {} finally { setIsSubmitting(false); }
  };

  const handleUbahNilai = (idSiswa: string, idIndikator: string, value: string) => {
    let numValue = parseInt(value) || 0;
    if (numValue > 100) numValue = 100; if (numValue < 0) numValue = 0;
    setNilai(prev => ({ ...prev, [idSiswa]: { ...(prev[idSiswa] || {}), [idIndikator]: numValue } }));
  };

  const hitungNilaiAkhir = (dataN: Record<string, number>) => {
    let total = 0;
    indikatorNilai.forEach(ind => { if (ind.bobot > 0) total += (dataN[ind.id] || 0) * (ind.bobot / 100); });
    return Math.round(total);
  };

  const handleSimpanRekap = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmittingRekap(true); setStatusPesanRekap(null);
    try {
      await setDoc(doc(db, "rekap_nilai", selectedClass.id), { guruId: userUid, kelasId: selectedClass.id, kkm: kkm, indikator: indikatorNilai, dataNilai: nilai, terakhirDiperbarui: serverTimestamp() }, { merge: true });
      setStatusPesanRekap({ tipe: "sukses", teks: "Rekap Nilai berhasil disimpan." }); setTimeout(() => setStatusPesanRekap(null), 3000);
      tampilkanNotifikasi({ tipe: "sukses", judul: "Buku Nilai Tersimpan", pesan: "Rekap nilai dan bobot indikator kelas berhasil diperbarui." });
    } catch { setStatusPesanRekap({ tipe: "error", teks: "Gagal menyimpan rekap nilai. Periksa koneksi." }); } finally { setIsSubmittingRekap(false); }
  };

  const handleDownloadExcel = () => {
    if (siswaKelasAsli.length === 0) return alert("Belum ada siswa di kelas ini.");
    const headers = ["No", "NISN", "Nama Siswa", ...indikatorNilai.map(i => `${i.nama} (${i.bobot}%)`), "Nilai Akhir Kognitif", "Status"];
    const rows = siswaKelasAsli.map((s, idx) => {
      const dataN = nilai[s.id] || {};
      const na = hitungNilaiAkhir(dataN);
      const rowNilai = indikatorNilai.map(ind => dataN[ind.id] || 0);
      return [idx + 1, `="${s.nisn || '-'}"`, `"${s.nama}"`, ...rowNilai, na, na >= kkm ? "Tuntas" : "Remedial"].join(",");
    });
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
    const link = document.createElement("a"); link.setAttribute("href", encodeURI(csvContent)); link.setAttribute("download", `Rekap_Nilai_${selectedClass.nama}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const handleDownloadCSVSiswa = () => {
    if (siswaKelasAsli.length === 0) return alert("Tidak ada data siswa untuk diunduh.");
    const headers = ["No", "Nama Lengkap", "NISN", "Email", "Status"];
    const csvRows = [headers.join(","), ...siswaKelasAsli.map((s, i) => [i + 1, `"${s.nama}"`, `="${s.nisn}"`, `"${s.email}"`, "Aktif"].join(","))];
    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join("\n");
    const link = document.createElement("a"); link.setAttribute("href", encodeURI(csvContent)); link.setAttribute("download", `Data_Siswa_${selectedClass.nama}.csv`);
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  const handleTambahIndikator = () => setIndikatorNilai([...indikatorNilai, { id: `ind_${Date.now()}`, nama: "Indikator Baru", bobot: 0 }]);
  const handleHapusIndikator = (id: string) => setIndikatorNilai(indikatorNilai.filter(i => i.id !== id));

  // === FITUR OFFLINE: CETAK KARTU ISYARAT (PLICKERS) ===
  const handlePrintKartuPlickers = (siswa: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return alert("Izinkan pop-up browser.");
    const qrTokenUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=SISWA_${siswa.id}_${siswa.nama}`;
    const html = `
      <html><head><title>Kartu Isyarat - ${siswa.nama}</title><style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 30px; color: black; }
        .card-box { border: 4px dashed #333; padding: 40px; display: inline-block; border-radius: 20px; background: #fff; }
        h1 { font-size: 22px; margin-bottom: 5px; text-transform: uppercase; }
        p { font-size: 13px; color: #555; margin-bottom: 20px; }
        .instruction { margin-top: 20px; font-weight: bold; font-size: 13px; background: #f0f0f0; padding: 10px; border-radius: 8px; }
      </style></head><body>
        <div class="card-box">
          <h1>KARTU JAWABAN</h1>
          <p>Nama: <b>${siswa.nama}</b> | NISN: ${siswa.nisn || '-'}</p>
          <img src="${qrTokenUrl}" alt="QR Siswa" />
          <div class="instruction">Putar kartu ke arah atas untuk memilih opsi jawaban (A / B / C / D)</div>
        </div>
      </body></html>
    `;
    printWindow.document.write(html); printWindow.document.close(); printWindow.focus();
    setTimeout(() => { printWindow.print(); }, 800);
  };

  const peringkatPrestasi = useMemo(() => {
    const xpMap = new Map<string, number>();
    const namaMap = new Map<string, string>();
    siswaKelasAsli.forEach((s) => {
      xpMap.set(s.id, Number(s.xpPoints) || 0);
      if (s.nama) namaMap.set(s.id, s.nama);
    });

    const map = new Map<string, { nama: string; totalNilai: number; jumlahUjian: number; bantuan: number; xp: number }>();
    siswaKelasAsli.forEach((s) => {
      map.set(s.id, {
        nama: s.nama || "Siswa",
        totalNilai: 0,
        jumlahUjian: 0,
        bantuan: 0,
        xp: Number(s.xpPoints) || 0,
      });
    });

    jawabanKelas.forEach((j) => {
      const sid = j.uid || j.siswaId || j.nama || j.id;
      const cur = map.get(sid) || {
        nama: namaMap.get(sid) || j.nama || "Siswa",
        totalNilai: 0,
        jumlahUjian: 0,
        bantuan: 0,
        xp: xpMap.get(sid) || 0,
      };
      cur.totalNilai += Number(j.nilai) || 0;
      cur.jumlahUjian += 1;
      cur.bantuan += Number(j.metadataAnalitik?.totalBantuanAI ?? j.metadataAnalitik?.jumlahBantuanAI ?? 0);
      map.set(sid, cur);
    });

    return Array.from(map.entries())
      .map(([id, v]) => ({
        id,
        nama: v.nama,
        xp: v.xp,
        rataRata: v.jumlahUjian ? Math.round(v.totalNilai / v.jumlahUjian) : 0,
        jumlahUjian: v.jumlahUjian,
        status: v.jumlahUjian === 0 ? "Belum Ujian" : v.bantuan === 0 ? "Mandiri" : v.bantuan <= v.jumlahUjian * 2 ? "Berkembang" : "Perlu Pendampingan",
      }))
      .sort((a, b) => b.xp - a.xp || b.rataRata - a.rataRata || b.jumlahUjian - a.jumlahUjian);
  }, [jawabanKelas, siswaKelasAsli]);

  if (isLoading) return <MemuatHalaman label="Memuat Data Kelas..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="max-w-7xl mx-auto space-y-5 pb-4">
      
      {/* TAMPILAN 1: DAFTAR KELAS (HOME) */}
      {!selectedClass && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="min-w-0">
              <h1 className={`text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 ${teachersFont.className}`}>Manajemen Kelas &amp; Prestasi</h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">Kelola peserta didik, pantau prestasi asesmen interaktif, dan buku nilai digital.</p>
            </div>
            <button onClick={() => setIsModalOpen(true)} className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 shrink-0">
              <Plus size={16} /> Buat Kelas Baru
            </button>
          </div>

          <AnimatePresence>
            {kelasData.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {kelasData.map((kelas) => (
                  <motion.div key={kelas.id} whileHover={{ y: -2 }} className="bg-white rounded-2xl shadow-sm border border-slate-200 cursor-pointer p-5 flex flex-col justify-between transition-all" onClick={() => setSelectedClass(kelas)}>
                    <div className="flex justify-between items-start mb-4">
                      <div className="min-w-0 pr-2">
                        <h3 className={`text-lg font-bold text-slate-900 truncate ${teachersFont.className}`}>{kelas.nama}</h3>
                        <p className="text-xs text-slate-400 mt-0.5 truncate">{kelas.mapel}</p>
                      </div>
                      <span className="bg-indigo-50 text-indigo-700 font-mono text-xs font-bold px-2.5 py-1 rounded-xl border border-indigo-100 shrink-0">{kelas.kode}</span>
                    </div>
                    
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1.5"><Users size={14}/> Peserta Didik</span>
                      <span className="font-bold text-slate-800">{kelas.peserta?.length || 0} Siswa</span>
                    </div>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs font-bold text-slate-400">Belum ada kelas yang dibuat.</p>
              </div>
            )}
          </AnimatePresence>
        </>
      )}

      {/* TAMPILAN 2: DETAIL KELAS & TABS */}
      {selectedClass && (
        <>
          <button onClick={() => setSelectedClass(null)} className="inline-flex items-center gap-1.5 text-slate-500 hover:text-blue-600 font-bold text-xs bg-white border border-slate-200 px-3 py-1.5 rounded-xl transition-all shadow-sm">
            <ArrowLeft size={15} /> Kembali ke Daftar Kelas
          </button>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-5 md:p-6 flex flex-col md:flex-row justify-between md:items-center gap-4">
            <div className="min-w-0">
              <h1 className={`text-xl md:text-2xl font-bold text-slate-900 truncate ${teachersFont.className}`}>{realClassData.nama}</h1>
              <p className="text-xs text-slate-400 mt-0.5 truncate">{realClassData.mapel} • {siswaKelasAsli.length} Siswa Terdaftar</p>
            </div>
            <div className="bg-indigo-50 border border-indigo-100 px-4 py-3 rounded-2xl flex items-center justify-between gap-4 shrink-0">
              <div>
                <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">Kode Akses Kelas</p>
                <p className="text-lg font-mono font-bold text-indigo-700 tracking-widest">{realClassData.kode}</p>
              </div>
              <Key size={20} className="text-indigo-300" />
            </div>
          </div>

          <div className="flex gap-2 border-b border-slate-200 overflow-x-auto no-scrollbar pb-0">
            {([
              { id: "siswa", label: "Peserta Didik" },
              { id: "prestasi", label: "Prestasi & Asesmen" },
              { id: "rekap", label: "Buku Nilai" },
            ] as const).map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`min-h-[44px] pb-3 pt-1 px-3.5 text-xs md:text-sm font-bold transition-all relative shrink-0 ${activeTab === tab.id ? "text-indigo-600 font-extrabold" : "text-slate-500 hover:text-slate-700"}`}>
                {tab.label}
                {activeTab === tab.id && <span className="absolute bottom-0 left-0 w-full h-1 bg-indigo-600 rounded-t-full"></span>}
              </button>
            ))}
          </div>

          <div className="bg-white p-4 sm:p-5 md:p-6 rounded-2xl shadow-sm border border-slate-200 min-h-[360px]">
            
            {/* TAB: SISWA */}
            {activeTab === "siswa" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-800 text-sm md:text-base">Database Siswa</h3>
                  <button onClick={handleDownloadCSVSiswa} className="w-full sm:w-auto bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2.5 sm:py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all">
                    <ArrowDownToLine size={14} /> Unduh CSV
                  </button>
                </div>

                {/* Mobile Card View */}
                <div className="block md:hidden space-y-2.5">
                  {siswaKelasAsli.length > 0 ? siswaKelasAsli.map((siswa, idx) => (
                    <div key={siswa.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{idx + 1}. {siswa.nama}</p>
                          <p className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">{siswa.nisn || "-"}</p>
                          <p className="text-[10px] text-slate-400 truncate">{siswa.email || "-"}</p>
                        </div>
                        <span className="text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1 shrink-0">
                          <CheckCircle2 size={11}/> Aktif
                        </span>
                      </div>
                      <button type="button" onClick={() => handlePrintKartuPlickers(siswa)} className="w-full py-2 text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg hover:bg-indigo-100 transition-colors">
                        Cetak Kartu Offline
                      </button>
                    </div>
                  )) : (
                    <div className="text-center py-10 text-xs text-slate-400">Belum ada siswa terdaftar di kelas ini.</div>
                  )}
                </div>

                <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left border-collapse min-w-[500px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold border-b border-slate-200">
                        <th className="px-4 py-3 text-center w-12">No</th>
                        <th className="px-4 py-3">Nama Lengkap</th>
                        <th className="px-4 py-3">NISN / Email</th>
                        <th className="px-4 py-3 text-center w-40">Status & Kartu Offline</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {siswaKelasAsli.length > 0 ? siswaKelasAsli.map((siswa, idx) => (
                        <tr key={siswa.id} className="hover:bg-slate-50/50">
                          <td className="px-4 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
                          <td className="px-4 py-3 font-bold text-slate-800">{siswa.nama}</td>
                          <td className="px-4 py-3">
                            <p className="font-mono text-slate-600">{siswa.nisn || "-"}</p>
                            <p className="text-[10px] text-slate-400">{siswa.email || "-"}</p>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <span className="text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg inline-flex items-center gap-1">
                                <CheckCircle2 size={11}/> Aktif
                              </span>
                              <button type="button" onClick={() => handlePrintKartuPlickers(siswa)} className="text-[9px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-1 rounded-lg hover:bg-indigo-100 transition-colors">
                                Cetak Kartu Offline
                              </button>
                            </div>
                          </td>
                        </tr>
                      )) : (
                        <tr><td colSpan={4} className="text-center py-10 text-slate-400">Belum ada siswa terdaftar di kelas ini.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* TAB: PRESTASI & ASESMEN */}
            {activeTab === "prestasi" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
                <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                  <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 sm:p-4">
                    <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider flex items-center gap-1">
                      <Target size={13} /> Ujian CBT
                    </p>
                    <p className={`text-xl sm:text-2xl font-black text-indigo-900 mt-1 tabular-nums ${teachersFont.className}`}>{ujianKelas.length}</p>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 sm:p-4">
                    <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                      <Award size={13} /> Submisi
                    </p>
                    <p className={`text-xl sm:text-2xl font-black text-emerald-800 mt-1 tabular-nums ${teachersFont.className}`}>{jawabanKelas.length}</p>
                  </div>
                  <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 sm:p-4">
                    <p className="text-[10px] font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1">
                      <Trophy size={13} /> Rata-rata
                    </p>
                    <p className={`text-xl sm:text-2xl font-black text-amber-800 mt-1 tabular-nums ${teachersFont.className}`}>
                      {peringkatPrestasi.length > 0 ? Math.round(peringkatPrestasi.reduce((s, p) => s + p.rataRata, 0) / peringkatPrestasi.length) : 0}
                    </p>
                  </div>
                </div>

                {peringkatPrestasi.length > 0 ? (
                  <div className="space-y-2.5">
                    <h3 className="font-bold text-slate-800 text-xs sm:text-sm uppercase tracking-wider">Peringkat Prestasi Siswa (Berdasarkan XP)</h3>
                    {peringkatPrestasi.map((p, idx) => {
                      const maxXp = Math.max(1, peringkatPrestasi[0]?.xp || 1);
                      const persenXp = p.xp > 0 ? Math.max(6, Math.round((p.xp / maxXp) * 100)) : 0;
                      return (
                      <div key={p.id} className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-colors">
                        <span className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          idx === 0 ? "bg-amber-400 text-amber-950 shadow-sm"
                          : idx === 1 ? "bg-slate-300 text-slate-800"
                          : idx === 2 ? "bg-orange-300 text-orange-950"
                          : "bg-white border border-slate-200 text-slate-500"
                        }`}>
                          #{idx + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-slate-800 truncate">{p.nama}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 max-w-[180px] h-1.5 rounded-full bg-slate-200 overflow-hidden">
                              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500" style={{ width: `${persenXp}%` }} />
                            </div>
                            <span className="text-[10px] text-slate-500 font-semibold">{p.jumlahUjian} ujian • {p.status}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs sm:text-sm font-black tabular-nums">
                            <Sparkles size={13} className="text-amber-500" /> {p.xp.toLocaleString("id-ID")} XP
                          </span>
                          <p className={`text-[11px] font-bold mt-1 tabular-nums ${p.rataRata >= kkm ? "text-emerald-600" : "text-slate-500"}`}>
                            Rata-rata: {p.rataRata}
                          </p>
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                    <Trophy size={32} className="mx-auto text-slate-300 mb-2" />
                    <p className="text-xs font-bold text-slate-600">Belum ada hasil asesmen di kelas ini</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Buat E-Ujian di menu Asesmen agar peringkat prestasi siswa tampil di sini.</p>
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB: REKAP NILAI */}
            {activeTab === "rekap" && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-3 border-b border-slate-100">
                  <h3 className="font-bold text-slate-800 text-sm md:text-base">Buku Nilai Digital</h3>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button type="button" onClick={() => setIsPengaturanNilaiOpen(true)} className="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1">
                      <SlidersHorizontal size={13} /> Indikator & Bobot
                    </button>
                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs">
                      <span className="font-bold text-slate-500 uppercase text-[10px]">KKM:</span>
                      <input type="number" value={kkm} onChange={(e) => setKkm(Number(e.target.value))} className="w-10 bg-white border border-slate-300 rounded text-center font-bold outline-none" />
                    </div>
                    <button type="button" onClick={handleDownloadExcel} className="bg-slate-100 text-slate-700 border border-slate-200 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1">
                      <ArrowDownToLine size={13} /> CSV
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <form onSubmit={handleSimpanRekap}>
                    {/* Mobile Card View Rekap Nilai */}
                    <div className="block md:hidden divide-y divide-slate-100">
                      {siswaKelasAsli.length > 0 ? siswaKelasAsli.map((siswa, idx) => {
                        const dataN = nilai[siswa.id] || {};
                        const nilaiAkhir = hitungNilaiAkhir(dataN);
                        const tuntas = nilaiAkhir >= kkm;
                        return (
                          <div key={siswa.id} className="p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-bold text-slate-800 truncate">{idx + 1}. {siswa.nama}</p>
                              <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black tabular-nums border ${nilaiAkhir > 0 ? (tuntas ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200') : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                                Akhir: {nilaiAkhir}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {indikatorNilai.map(ind => (
                                <div key={ind.id} className="bg-slate-50/70 p-2 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold text-slate-600 truncate">{ind.nama} <span className="text-[9px] text-slate-400">({ind.bobot}%)</span></span>
                                  <input type="number" value={dataN[ind.id] || ""} onChange={(e) => handleUbahNilai(siswa.id, ind.id, e.target.value)} className="w-12 p-1 bg-white border border-slate-300 rounded-md text-center font-bold outline-none focus:border-indigo-400 text-xs shrink-0" />
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }) : (
                        <div className="text-center py-8 text-xs text-slate-400">Belum ada siswa di kelas ini.</div>
                      )}
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[600px] text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-200">
                            <th className="px-3 py-3 text-center w-10">No</th>
                            <th className="px-4 py-3 min-w-[140px]">Nama Siswa</th>
                            {indikatorNilai.map(ind => (
                              <th key={ind.id} className="px-2 py-3 text-center">
                                {ind.nama} <span className="block text-[8px] font-normal text-slate-400">({ind.bobot}%)</span>
                              </th>
                            ))}
                            <th className="px-4 py-3 text-center bg-indigo-50/50 text-indigo-900 border-l">Nilai Akhir</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {siswaKelasAsli.map((siswa, idx) => { 
                            const dataN = nilai[siswa.id] || {}; 
                            const nilaiAkhir = hitungNilaiAkhir(dataN); 
                            const tuntas = nilaiAkhir >= kkm; 
                            return (
                              <tr key={siswa.id} className="hover:bg-slate-50/50">
                                <td className="px-3 py-2 text-center font-bold text-slate-400">{idx + 1}</td>
                                <td className="px-4 py-2 font-bold text-slate-800 truncate">{siswa.nama}</td>
                                {indikatorNilai.map(ind => (
                                  <td key={ind.id} className="px-2 py-2 text-center">
                                    <input type="number" value={dataN[ind.id] || ""} onChange={(e) => handleUbahNilai(siswa.id, ind.id, e.target.value)} className="w-12 mx-auto block p-1 border border-slate-200 rounded-lg text-center font-bold outline-none focus:border-indigo-400 text-xs" />
                                  </td>
                                ))}
                                <td className="px-4 py-2 text-center border-l bg-indigo-50/20">
                                  <span className={`font-black text-sm ${nilaiAkhir > 0 ? (tuntas ? 'text-emerald-600' : 'text-rose-600') : 'text-slate-400'}`}>{nilaiAkhir}</span>
                                </td>
                              </tr>
                            ); 
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      {statusPesanRekap ? (
                        <span className={`text-xs font-bold text-center sm:text-left ${statusPesanRekap.tipe === "sukses" ? "text-emerald-600" : "text-rose-600"}`}>{statusPesanRekap.teks}</span>
                      ) : <span className="hidden sm:inline" />}
                      <button type="submit" disabled={isSubmittingRekap} className="w-full sm:w-auto justify-center bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-50">
                        {isSubmittingRekap ? <Loader2 size={14} className="animate-spin"/> : <Save size={14}/>} Simpan Rekap Nilai
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            )}

          </div>
        </>
      )}

      {/* MODAL BUAT KELAS */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50"><h3 className="font-bold text-slate-800 text-sm">Buat Kelas Baru</h3></div>
              <form onSubmit={handleBuatKelas} className="p-5 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase tracking-wider">Nama Kelas</label>
                  <input type="text" required value={newClass.nama} onChange={(e) => setNewClass({...newClass, nama: e.target.value})} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none text-slate-800 font-medium" placeholder="Contoh: Kelas 7A" />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1 uppercase tracking-wider">Mata Pelajaran</label>
                  <input type="text" required value={newClass.mapel} onChange={(e) => setNewClass({...newClass, mapel: e.target.value})} className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none text-slate-800 font-medium" placeholder="Contoh: Bahasa Indonesia" />
                </div>
                <div className="pt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 font-bold text-slate-500 rounded-xl">Batal</button>
                  <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl shadow-sm">Simpan</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL PENGATURAN BOBOT NILAI */}
      <AnimatePresence>
        {isPengaturanNilaiOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50 shrink-0">
                <h3 className="font-bold text-slate-800 text-sm flex items-center gap-1.5"><SlidersHorizontal size={16} className="text-amber-600"/> Pengaturan Bobot Indikator</h3>
                <button onClick={() => setIsPengaturanNilaiOpen(false)} className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"><X size={18}/></button>
              </div>
              <div className="p-5 overflow-y-auto space-y-3 text-xs">
                {indikatorNilai.map((ind, idx) => (
                  <div key={ind.id} className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    <input type="text" value={ind.nama} onChange={(e) => { const newInd = [...indikatorNilai]; newInd[idx].nama = e.target.value; setIndikatorNilai(newInd); }} className="flex-1 bg-transparent font-bold text-slate-800 outline-none" />
                    <div className="flex items-center gap-1">
                      <input type="number" value={ind.bobot} onChange={(e) => { const newInd = [...indikatorNilai]; newInd[idx].bobot = Number(e.target.value); setIndikatorNilai(newInd); }} className="w-12 bg-white border border-slate-200 rounded-lg text-center font-bold p-1 outline-none" />
                      <span className="text-slate-400 font-bold">%</span>
                    </div>
                    <button type="button" onClick={() => handleHapusIndikator(ind.id)} className="text-slate-400 hover:text-rose-500 p-1"><Trash2 size={15}/></button>
                  </div>
                ))}
                <button type="button" onClick={handleTambahIndikator} className="w-full border-2 border-dashed border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-300 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all">
                  <Plus size={15}/> Tambah Indikator Baru
                </button>
              </div>
              <div className="px-5 py-3 border-t border-slate-100 flex justify-end bg-slate-50 shrink-0">
                <button onClick={() => setIsPengaturanNilaiOpen(false)} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all">Selesai</button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}