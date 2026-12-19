"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Key, Plus, Loader2, Users, CheckCircle2, ChevronLeft, ChevronRight,
  ArrowRight, Activity, Clock, Target, Send, Lightbulb, Sparkles, Flag, Trophy, XCircle,
  ShieldAlert, Maximize, Lock, RotateCcw, LayoutGrid, X,
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, where, doc, getDoc, getDocs, updateDoc, arrayUnion, arrayRemove, increment, addDoc, serverTimestamp } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { MemuatHalaman } from "@/components/Memuat";
import { useKunciUjian, LABEL_PELANGGARAN, dukungLayarPenuh } from "@/lib/useKunciUjian";
import { soalKeHtml } from "@/lib/soal";
import { wacanaBersih } from "@/lib/kisiKisi";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";


/** Pelanggaran ke-N (pindah layar/tab/aplikasi) memicu pengumpulan otomatis. */
const BATAS_PELANGGARAN = 3;

/**
 * Pengacakan deterministik untuk opsi lajur kanan soal menjodohkan.
 * Berbasis benih dari id soal agar urutan pilihan TIDAK berubah setiap render
 * (mis. saat timer berdetak), sehingga siswa tidak kebingungan.
 */
function acakStabil<T>(arr: T[], benihTeks: string): T[] {
  let benih = 2166136261;
  for (let i = 0; i < benihTeks.length; i++) {
    benih ^= benihTeks.charCodeAt(i);
    benih = Math.imul(benih, 16777619);
  }
  const acak = () => {
    benih |= 0;
    benih = (benih + 0x6d2b79f5) | 0;
    let t = Math.imul(benih ^ (benih >>> 15), 1 | benih);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const hasil = [...arr];
  for (let i = hasil.length - 1; i > 0; i--) {
    const j = Math.floor(acak() * (i + 1));
    [hasil[i], hasil[j]] = [hasil[j], hasil[i]];
  }
  return hasil;
}

export default function RuangKelasSiswa() {
  const [isLoading, setIsLoading] = useState(true);
  const [kelasSaya, setKelasSaya] = useState<any[]>([]);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [profilSiswa, setProfilSiswa] = useState<any>({});

  const [kodeKelas, setKodeKelas] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  // State Detail Kelas
  const [activeClass, setActiveClass] = useState<any | null>(null);
  const [activeTabDetail, setActiveTabDetail] = useState<'materi' | 'asesmen'>('materi');
  const [daftarMateri, setDaftarMateri] = useState<any[]>([]);
  const [daftarUjian, setDaftarUjian] = useState<any[]>([]);
  const [materiTerbuka, setMateriTerbuka] = useState<any | null>(null);

  // ==========================================
  // STATE E-UJIAN (CBT) SISWA
  // ==========================================
  const [ujianAktif, setUjianAktif] = useState<any | null>(null);
  const [ujianAkanDimulai, setUjianAkanDimulai] = useState<any | null>(null);
  const [riwayatJawabanSaya, setRiwayatJawabanSaya] = useState<any[]>([]);
  const [jawaban, setJawaban] = useState<Record<string, any>>({});
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [isTimeUp, setIsTimeUp] = useState(false);
  const [isSubmittingUjian, setIsSubmittingUjian] = useState(false);

  // Bantuan AI dalam ujian (menentukan Status Kemandirian)
  const [modelAI, setModelAI] = useState("gemini-2.5-flash");
  const [jumlahBantuanAI, setJumlahBantuanAI] = useState(0);
  const [hintMap, setHintMap] = useState<Record<string, string>>({});
  const [hintLoading, setHintLoading] = useState<string | null>(null);
  const [raguMap, setRaguMap] = useState<Record<string, boolean>>({});
  const [modeFokus, setModeFokus] = useState(false);
  const [indeksFokus, setIndeksFokus] = useState(0);
  const [panelNomorBuka, setPanelNomorBuka] = useState(false);
  const [wacanaModalBuka, setWacanaModalBuka] = useState(false);
  const [wacanaTerpilih, setWacanaTerpilih] = useState<string | null>(null);
  const [konfirmasiKumpul, setKonfirmasiKumpul] = useState(false);
  const [hasilSelesai, setHasilSelesai] = useState<{
    ujian: any;
    jawaban: Record<string, any>;
    nilai: number;
    benar: number;
    salah: number;
    uraianCount: number;
    xpDidapat: number;
    waktuMnt: number;
    kemandirian: string;
    autoSubmit: boolean;
    karenaPelanggaran?: boolean;
  } | null>(null);

  // Inisialisasi Data Kelas
  useEffect(() => {
    const auth = getAuth();
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUserUid(user.uid);
        // Model AI aktif untuk fitur bantuan dalam ujian
        getDoc(doc(db, "ai_monitoring", "api_config")).then((snap) => {
          if (snap.exists()) {
            const d = snap.data();
            const models = d.availableModels
              ? d.availableModels.split(",").map((m: string) => m.split("=")[0].trim()).filter(Boolean)
              : [String(d.modelName || "gemini-2.5-flash").split("=")[0].trim()];
            if (models[0]) setModelAI(models[0]);
          }
        }).catch(() => {});
        const unsubProfil = onSnapshot(doc(db, "users", user.uid), (snap) => {
          if (snap.exists()) setProfilSiswa(snap.data());
        });
        const qKelas = query(collection(db, "manajemen_kelas"), where("peserta", "array-contains", user.uid));
        const unsubKelas = onSnapshot(qKelas, (snapshot) => {
          setKelasSaya(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
          setIsLoading(false);
        });
        const qJawaban = query(collection(db, "jawaban_siswa"), where("uid", "==", user.uid));
        const unsubJawaban = onSnapshot(qJawaban, (snapshot) => {
          setRiwayatJawabanSaya(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        });
        return () => { unsubKelas(); unsubProfil(); unsubJawaban(); };
      }
    });
    return () => unsubscribeAuth();
  }, []);

  // Fetch Materi & Ujian Saat Kelas Dipilih
  useEffect(() => {
    if (activeClass) {
      const qMateri = query(collection(db, "modul_ajar"), where("userId", "==", activeClass.guruId), where("mapel", "==", activeClass.mapel), where("statusValidasi", "==", "disetujui"));
      const unsubMateri = onSnapshot(qMateri, (snapshot) => setDaftarMateri(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));
      
      const qUjian = query(collection(db, "bank_soal"), where("kelasId", "==", activeClass.id));
      const unsubUjian = onSnapshot(qUjian, (snapshot) => setDaftarUjian(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))));

      return () => { unsubMateri(); unsubUjian(); };
    }
  }, [activeClass]);

  // Opsi lajur kanan (menjodohkan) diacak sekali per ujian — stabil selama pengerjaan.
  const petaOpsiJodohkan = useMemo(() => {
    const peta: Record<string, string[]> = {};
    if (!ujianAktif?.soal) return peta;
    ujianAktif.soal.forEach((soal: any) => {
      if (soal.tipe === "Jodohkan" && Array.isArray(soal.pasangan)) {
        peta[soal.id] = acakStabil(soal.pasangan.map((p: any) => p.kanan), soal.id || "jodohkan");
      }
    });
    return peta;
  }, [ujianAktif]);

  // Progres pengerjaan (jumlah soal terjawab)
  const progresUjian = useMemo(() => {
    const soal = ujianAktif?.soal || [];
    const total = soal.length;
    let terisi = 0;
    soal.forEach((s: any) => {
      const j = jawaban[s.id];
      if (s.tipe === "Jodohkan") {
        const n = s.pasangan?.length || 0;
        if (j && n > 0 && Object.keys(j).length === n) terisi++;
      } else if (j !== undefined && j !== null && String(j).trim() !== "") {
        terisi++;
      }
    });
    return { total, terisi, persen: total ? Math.round((terisi / total) * 100) : 0 };
  }, [ujianAktif, jawaban]);

  // Kumpulan soal cerita / wacana unik beserta nomor soal yang merujuknya
  const daftarWacana = useMemo(() => {
    const map = new Map<string, { teks: string; nomor: number[] }>();
    (ujianAktif?.soal || []).forEach((s: any, idx: number) => {
      const w = String(s?.wacana || "").trim();
      if (!w) return;
      const ada = map.get(w);
      if (ada) {
        ada.nomor.push(idx + 1);
      } else {
        map.set(w, { teks: w, nomor: [idx + 1] });
      }
    });
    return Array.from(map.values());
  }, [ujianAktif?.soal]);

  // ==========================================
  // LOGIKA TIMER & UJIAN
  // ==========================================
  const submitUjianRef = useRef<(autoSubmit?: boolean) => void>(() => {});

  // Penguncian layar: deteksi pindah tab/aplikasi/jendela & keluar layar penuh.
  const kunci = useKunciUjian({
    aktif: Boolean(ujianAktif),
    batas: BATAS_PELANGGARAN,
    onBatasTercapai: () => submitUjianRef.current(true),
  });

  useEffect(() => {
    if (!ujianAktif || isTimeUp || isSubmittingUjian || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsTimeUp(true);
          submitUjianRef.current(true); // Otomatis Kumpul Saat Waktu Habis
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [ujianAktif, isTimeUp, isSubmittingUjian, timeLeft]);

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const statusAksesUjian = useCallback((ujian: any) => {
    const percobaan = riwayatJawabanSaya
      .filter((j) => j.idUjian === ujian.id)
      .sort((a, b) => (a.timestamp?.toMillis?.() ?? 0) - (b.timestamp?.toMillis?.() ?? 0));

    const dibuka = ujian.pengaturan?.dibuka !== false;
    const hanyaSekali = ujian.pengaturan?.hanyaSekali !== false;
    const remidiAktif = Boolean(
      userUid && Array.isArray(ujian.remidiDiizinkan) && ujian.remidiDiizinkan.includes(userUid)
    );
    const mulaiMs = ujian.pengaturan?.waktuMulai ? new Date(ujian.pengaturan.waktuMulai).getTime() : 0;
    const selesaiMs = ujian.pengaturan?.waktuSelesai ? new Date(ujian.pengaturan.waktuSelesai).getTime() : 0;
    const sekarang = Date.now();

    if (!dibuka) {
      return { bisaKerjakan: false, status: "Belum Dibuka", labelTombol: "Ujian Belum Dibuka", percobaan, remidiAktif };
    }
    if (mulaiMs && sekarang < mulaiMs) {
      return { bisaKerjakan: false, status: "Terjadwal", labelTombol: "Belum Dimulai", percobaan, remidiAktif };
    }
    if (selesaiMs && sekarang > selesaiMs && !remidiAktif) {
      return { bisaKerjakan: false, status: "Waktu Berakhir", labelTombol: "Waktu Berakhir", percobaan, remidiAktif };
    }
    if (hanyaSekali && percobaan.length > 0 && !remidiAktif) {
      return { bisaKerjakan: false, status: "Sudah Dikerjakan", labelTombol: "Sudah Dikerjakan", percobaan, remidiAktif };
    }
    if (percobaan.length > 0 && remidiAktif) {
      return { bisaKerjakan: true, status: "Remidi Dibuka", labelTombol: `Mulai Remidi (Ke-${percobaan.length + 1})`, percobaan, remidiAktif };
    }
    return {
      bisaKerjakan: true,
      status: "Dibuka",
      labelTombol: percobaan.length > 0 ? "Kerjakan Ulang" : "Mulai Kerjakan",
      percobaan,
      remidiAktif,
    };
  }, [riwayatJawabanSaya, userUid]);

  const mulaiUjian = (ujian: any) => {
    const akses = statusAksesUjian(ujian);
    if (!akses.bisaKerjakan) {
      setUjianAkanDimulai(null);
      return alert(`Ujian tidak dapat dibuka (${akses.status}).`);
    }
    setUjianAkanDimulai(null);
    // Dipanggil langsung dari klik agar browser mengizinkan layar penuh.
    void kunci.mulai();
    // Kisi-kisi adalah dokumen guru: buang dari wacana sebelum ditampilkan ke siswa.
    setUjianAktif({
      ...ujian,
      soal: (ujian.soal || []).map((s: any) => ({ ...s, wacana: wacanaBersih(s?.wacana) })),
    });
    setTimeLeft((ujian.pengaturan?.waktuMenit || 60) * 60);
    setJawaban({});
    setIsTimeUp(false);
    setJumlahBantuanAI(0);
    setHintMap({});
    setHintLoading(null);
    setRaguMap({});
    setIndeksFokus(0);
    setKonfirmasiKumpul(false);
    setHasilSelesai(null);
  };

  // Meminta PETUNJUK (bukan jawaban) dari AI. Setiap permintaan menambah
  // hitungan bantuan yang memengaruhi Status Kemandirian pada analitik guru.
  const mintaBantuanAI = async (soal: any) => {
    if (hintLoading) return;
    setHintLoading(soal.id);
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      const response = await fetch("/api/petunjuk-ujian", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          model: modelAI,
          ujianId: ujianAktif?.id,
          soal: {
            tipe: soal.tipe,
            pertanyaan: soal.pertanyaan,
            opsi: soal.opsi || [],
          },
        }),
      });
      const data = await response.json();
      if (response.ok && data?.petunjuk) {
        setHintMap((prev) => ({ ...prev, [soal.id]: data.petunjuk }));
        setJumlahBantuanAI((prev) => prev + 1);
      } else {
        setHintMap((prev) => ({ ...prev, [soal.id]: data?.error || "Petunjuk belum tersedia. Coba lagi sebentar." }));
      }
    } catch {
      setHintMap((prev) => ({ ...prev, [soal.id]: "Gagal memuat petunjuk. Periksa koneksi internetmu." }));
    } finally {
      setHintLoading(null);
    }
  };

  const handleJawabanChange = (soalId: string, value: any) => {
    setJawaban(prev => ({ ...prev, [soalId]: value }));
  };

  const handleJodohkanChange = (soalId: string, kiri: string, kananValue: string) => {
    setJawaban(prev => {
      const existingJodohkan = prev[soalId] || {};
      return { ...prev, [soalId]: { ...existingJodohkan, [kiri]: kananValue } };
    });
  };

  const submitUjian = useCallback(async (autoSubmit = false) => {
    setKonfirmasiKumpul(false);
    setIsSubmittingUjian(true);

    try {
      let totalSkor = 0;
      let maxSkor = 0;
      let benar = 0;
      let salah = 0;

      ujianAktif.soal.forEach((soal: any) => {
        const jawabSiswa = jawaban[soal.id];
        
        // Auto-Grading PG & Benar/Salah
        if (soal.tipe === "PG" || soal.tipe === "Benar/Salah") {
          maxSkor += 1;
          if (jawabSiswa && jawabSiswa === soal.kunci) {
            totalSkor += 1; benar += 1;
          } else { salah += 1; }
        } 
        // Auto-Grading Jodohkan (Parsial)
        else if (soal.tipe === "Jodohkan" && soal.pasangan) {
          soal.pasangan.forEach((pas: any) => {
            maxSkor += 1;
            if (jawabSiswa && jawabSiswa[pas.kiri] === pas.kanan) {
              totalSkor += 1; benar += 1;
            } else { salah += 1; }
          });
        }
        // Auto-Grading Isian Singkat bila kunci tersedia (normalisasi spasi & huruf)
        else if (soal.tipe === "Isian Singkat" && (soal.kunci || "").trim() !== "") {
          maxSkor += 1;
          const norm = (s: string) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
          // Kunci boleh berisi beberapa alternatif dipisah "/" atau ";"
          const alternatif = String(soal.kunci).split(/[/;]/).map((a) => norm(a));
          if (jawabSiswa && alternatif.includes(norm(jawabSiswa))) {
            totalSkor += 1; benar += 1;
          } else { salah += 1; }
        }
        // Uraian (dan Isian tanpa kunci) dinilai manual oleh Guru nanti
      });

      const nilaiAkhirCBT = maxSkor > 0 ? Math.round((totalSkor / maxSkor) * 100) : 0;
      const waktuMnt = Math.max(1, Math.round(((ujianAktif.pengaturan.waktuMenit * 60) - timeLeft) / 60));
      const kemandirian = jumlahBantuanAI === 0 ? "Mandiri" : jumlahBantuanAI <= 2 ? "Berkembang" : "Perlu Pendampingan";
      const xpDidapat = Math.max(10, Math.round(nilaiAkhirCBT * 0.5) + (jumlahBantuanAI === 0 ? 15 : 0));
      const uraianCount = (ujianAktif.soal || []).filter((s: any) => s.tipe === "Uraian" || (s.tipe === "Isian Singkat" && !(s.kunci || "").trim())).length;

      const jumlahSebelumnya = riwayatJawabanSaya.filter((j) => j.idUjian === ujianAktif.id).length;
      const percobaanKe = jumlahSebelumnya + 1;

      await addDoc(collection(db, "jawaban_siswa"), {
        uid: userUid,
        siswaId: userUid,
        nama: profilSiswa.nama || "",
        nisn: profilSiswa.nisn || "",
        idUjian: ujianAktif.id,
        judulUjian: ujianAktif.pengaturan.judul,
        kelas: activeClass.nama,
        percobaanKe,
        isRemidi: percobaanKe > 1,
        jawabanMentah: jawaban,
        jawaban: jawaban,
        nilai: nilaiAkhirCBT,
        skor: totalSkor,
        skorMaks: maxSkor,
        benar: benar,
        salah: salah,
        sumber: "CBT daring",
        status: "Selesai",
        timestamp: serverTimestamp(),
        metadataAnalitik: {
          waktuSelesaiMnt: waktuMnt,
          totalBantuanAI: jumlahBantuanAI,
          jumlahBantuanAI,
          statusKemandirian: kemandirian,
          jumlahPelanggaran: kunci.pelanggaranRef.current.length,
          riwayatPelanggaran: kunci.pelanggaranRef.current,
          dikumpulkanOtomatisKarenaPelanggaran:
            autoSubmit && kunci.pelanggaranRef.current.length >= BATAS_PELANGGARAN,
        }
      });

      if (userUid) {
        try {
          await updateDoc(doc(db, "users", userUid), { xpPoints: increment(xpDidapat) });
        } catch { /* abaikan jika update XP gagal */ }

        if (Array.isArray(ujianAktif.remidiDiizinkan) && ujianAktif.remidiDiizinkan.includes(userUid)) {
          try {
            await updateDoc(doc(db, "bank_soal", ujianAktif.id), {
              remidiDiizinkan: arrayRemove(userUid),
            });
          } catch { /* abaikan jika gagal mencabut token remidi */ }
        }
      }

      setHasilSelesai({
        ujian: ujianAktif,
        jawaban: { ...jawaban },
        nilai: nilaiAkhirCBT,
        benar,
        salah,
        uraianCount,
        xpDidapat,
        waktuMnt,
        kemandirian,
        autoSubmit,
        karenaPelanggaran: autoSubmit && kunci.pelanggaranRef.current.length >= BATAS_PELANGGARAN,
      });
      setUjianAktif(null);
    } catch (error) {
      console.error("Gagal mengirim jawaban:", error);
      kunci.tanpaPengawasan(() => alert("Terjadi kesalahan jaringan. Coba klik kumpulkan lagi."));
    } finally {
      setIsSubmittingUjian(false);
    }
  }, [activeClass, jawaban, jumlahBantuanAI, kunci, profilSiswa.nama, profilSiswa.nisn, riwayatJawabanSaya, timeLeft, ujianAktif, userUid]);

  useEffect(() => {
    submitUjianRef.current = submitUjian;
  }, [submitUjian]);

  const handleGabungKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodeKelas || !userUid) return;
    setIsJoining(true);

    try {
      const qCari = query(collection(db, "manajemen_kelas"), where("kode", "==", kodeKelas));
      const querySnapshot = await getDocs(qCari);

      if (querySnapshot.empty) { alert("Kode kelas tidak ditemukan."); setIsJoining(false); return; }
      const kelasDoc = querySnapshot.docs[0];
      const kelasData = kelasDoc.data();

      if (kelasData.peserta && kelasData.peserta.includes(userUid)) { alert("Anda sudah bergabung!"); setKodeKelas(""); setIsJoining(false); return; }

      await updateDoc(doc(db, "manajemen_kelas", kelasDoc.id), { peserta: arrayUnion(userUid), siswa: increment(1) });
      alert(`Berhasil bergabung ke kelas ${kelasData.nama}!`);
      setKodeKelas("");
    } catch { alert("Terjadi kesalahan sistem."); } finally { setIsJoining(false); }
  };

  if (isLoading) return <MemuatHalaman label="Memuat Ruang Kelas..." />;

  // ==========================================
  // TAMPILAN 3B: HASIL & PEMBAHASAN UJIAN INTERAKTIF
  // ==========================================
  if (hasilSelesai) {
    const soalTotal = hasilSelesai.ujian?.soal || [];
    const nilai = hasilSelesai.nilai;
    const predikat =
      nilai >= 85 ? "Sangat Baik — Istimewa"
      : nilai >= 75 ? "Tuntas — Kompeten"
      : "Perlu Latihan Lanjutan";

    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="max-w-3xl mx-auto space-y-5 pb-6">
        <section className="relative overflow-hidden rounded-2xl bg-primary    text-white p-6 sm:p-8 shadow-xl text-center space-y-4">
          <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-gold blur-3xl" aria-hidden="true" />
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-mint">
              <Trophy size={14} className="text-gold-ink" /> {hasilSelesai.autoSubmit ? (hasilSelesai.karenaPelanggaran ? "Batas Pelanggaran — Otomatis Dikumpulkan" : "Waktu Habis — Otomatis Dikumpulkan") : "Ujian Selesai Dikumpulkan"}
            </span>
            <h1 className={`text-xl sm:text-2xl font-bold`}>{hasilSelesai.ujian?.pengaturan?.judul}</h1>

            <div className="w-24 h-24 mx-auto rounded-full bg-bg text-brand flex flex-col items-center justify-center shadow-lg ring-4 ring-primary/20">
              <span className={`text-3xl font-black leading-none tabular-nums`}>{nilai}</span>
              <span className="text-[9px] font-extrabold uppercase tracking-widest text-text-2 mt-1">Nilai CBT</span>
            </div>

            <p className="text-sm font-bold text-mint">{predikat}</p>
            <div className="inline-flex items-center gap-2 bg-gold border border-gold/40 text-amber-200 px-4 py-1.5 rounded-full text-xs font-black">
              <Sparkles size={14} className="text-gold-ink" /> +{hasilSelesai.xpDidapat} XP Prestasi Diperoleh
            </div>
          </div>
        </section>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-bg p-3.5 rounded-[22px] border border-line/80 text-center shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
            <p className="text-lg font-black text-primary tabular-nums">{hasilSelesai.benar}</p>
            <p className="text-[10px] font-bold text-text-2 uppercase">Jawaban Benar</p>
          </div>
          <div className="bg-bg p-3.5 rounded-[22px] border border-line/80 text-center shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
            <p className="text-lg font-black text-danger tabular-nums">{hasilSelesai.salah}</p>
            <p className="text-[10px] font-bold text-text-2 uppercase">Belum Tepat</p>
          </div>
          <div className="bg-bg p-3.5 rounded-[22px] border border-line/80 text-center shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
            <p className="text-lg font-black text-role-blue-ink tabular-nums">{hasilSelesai.waktuMnt} mnt</p>
            <p className="text-[10px] font-bold text-text-2 uppercase">Durasi</p>
          </div>
          <div className="bg-bg p-3.5 rounded-[22px] border border-line/80 text-center shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
            <p className="text-xs sm:text-sm font-black text-ink mt-1 truncate">{hasilSelesai.kemandirian}</p>
            <p className="text-[10px] font-bold text-text-2 uppercase mt-0.5">Kemandirian</p>
          </div>
        </div>

        {hasilSelesai.uraianCount > 0 && (
          <div className="p-3.5 rounded-xl bg-role-blue-bg border border-line-strong text-xs text-role-blue-ink font-medium">
            Terdapat <strong>{hasilSelesai.uraianCount} soal uraian/isian terbuka</strong> yang akan diperiksa oleh guru untuk nilai akhir di Raport.
          </div>
        )}

        {/* Tinjauan Kunci Jawaban */}
        <section className="bg-bg rounded-[22px] border border-line/80 p-4 sm:p-5 space-y-3 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
          <h2 className={`text-sm sm:text-base font-bold text-ink`}>Tinjauan Jawabanmu</h2>
          <div className="space-y-2.5">
            {soalTotal.map((s: any, idx: number) => {
              const j = hasilSelesai.jawaban[s.id];
              const isObj = s.tipe === "PG" || s.tipe === "Benar/Salah";
              const benar = isObj ? j === s.kunci : null;
              return (
                <div key={s.id || idx} className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                  benar === true ? "bg-mint border-primary/30"
                  : benar === false ? "bg-danger-bg border-danger/30"
                  : "bg-bg-soft border-line"
                }`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-ink">Soal {idx + 1} ({s.tipe})</span>
                    {benar === true && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-brand"><CheckCircle2 size={12} /> Benar</span>}
                    {benar === false && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-danger"><XCircle size={12} /> Salah</span>}
                  </div>
                  {s.tipe !== "Jodohkan" && (
                    <p className="text-[11.5px] text-text-2">
                      Jawabanmu: <strong className="text-ink">{j || "—"}</strong>
                      {s.kunci ? <> • Kunci: <strong className="text-brand">{s.kunci}</strong></> : null}
                    </p>
                  )}
                  {s.pembahasan && (
                    <p className="text-[11px] text-text-2 bg-white/80 p-2 rounded-lg border border-line">
                      <strong>Pembahasan:</strong> {s.pembahasan}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setHasilSelesai(null)}
            className="min-h-[48px] bg-bg hover:bg-mint/50 border border-line-strong text-ink rounded-[14px] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors hover:border-primary/60"
          >
            <ChevronLeft size={16} /> Kembali ke Ruang Kelas
          </button>
          <Link
            href="/dashboard/siswa/latihan"
            className="min-h-[48px] bg-primary hover:bg-primary-hover text-white rounded-[14px] text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            <Trophy size={16} /> Latihan Mandiri di Arena
          </Link>
        </div>
      </motion.div>
    );
  }

  // ==========================================
  // TAMPILAN 3: MODE E-UJIAN (CBT) AKTIF
  // ==========================================
  if (ujianAktif) {
    const daftarSoal = ujianAktif.soal || [];
    const soalDitampilkan = modeFokus ? daftarSoal.slice(indeksFokus, indeksFokus + 1) : daftarSoal;

    const cekTerisi = (s: any) =>
      s.tipe === "Jodohkan"
        ? Boolean(jawaban[s.id] && Object.keys(jawaban[s.id]).length === s.pasangan?.length)
        : Boolean(jawaban[s.id] !== undefined && jawaban[s.id] !== null && String(jawaban[s.id]).trim() !== "");

    return (
      <div
        className="fixed inset-0 z-[60] flex flex-col bg-bg-soft select-none [-webkit-touch-callout:none] [&_input]:select-text [&_textarea]:select-text pt-safe"
        onContextMenu={(e) => e.preventDefault()}
      >

        {/* Kunci layar saat siswa meninggalkan halaman ujian */}
        {kunci.terkunci && !isSubmittingUjian && (
          <div className="absolute inset-0 z-[80] bg-ink backdrop-blur-sm flex items-center justify-center p-5 text-center" role="alertdialog" aria-modal="true">
            <div className="max-w-sm w-full">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-danger text-danger flex items-center justify-center mb-4">
                <ShieldAlert size={28} />
              </div>
              <h2 className="text-lg font-bold text-white">Pelanggaran Terdeteksi</h2>
              <p className="text-sm text-text-2 mt-1.5">{LABEL_PELANGGARAN[kunci.terkunci.jenis]}.</p>
              <p className="mt-4 text-[13px] text-white">
                Pelanggaran <b className="text-danger">{kunci.pelanggaran.length}</b> dari {kunci.batas}.{" "}
                {kunci.sisaKesempatan > 0
                  ? <>Sisa <b className="text-gold-ink">{kunci.sisaKesempatan}</b> kali lagi sebelum jawaban dikumpulkan otomatis.</>
                  : <>Jawabanmu sedang dikumpulkan otomatis.</>}
              </p>
              <p className="mt-2 text-[11px] text-text-2">Catatan ini dilaporkan kepada guru. Waktu ujian tetap berjalan.</p>
              {kunci.sisaKesempatan > 0 && (
                <button
                  type="button"
                  onClick={() => void kunci.kembaliKeUjian()}
                  className="mt-5 w-full min-h-[48px] rounded-xl bg-bg text-ink text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <Maximize size={16} /> Kembali ke Ujian
                </button>
              )}
            </div>
          </div>
        )}

        {/* Header CBT Tetap */}
        <header className="shrink-0 bg-bg border-b border-line  px-3 sm:px-4 md:px-8 py-2.5 sm:py-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 bg-primary text-white rounded-xl flex items-center justify-center shadow-md shrink-0">
                <Target size={18} />
              </div>
              <div className="min-w-0">
                <h1 className={`font-bold text-ink text-sm sm:text-base md:text-lg leading-tight truncate`}>{ujianAktif.pengaturan.judul}</h1>
                <p className="text-[9px] sm:text-[10px] text-text-2 font-bold uppercase tracking-wider truncate">{ujianAktif.pengaturan.jenisUjian}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className={`flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl border ${timeLeft < 300 ? 'bg-danger-bg border-danger/30 text-danger animate-pulse' : 'bg-bg-soft border-line text-ink '}`}>
                <Clock size={16} className="shrink-0" />
                <span className="font-mono font-bold text-base sm:text-lg md:text-xl tracking-wider tabular-nums">{formatTime(timeLeft)}</span>
              </div>

              <button
                onClick={() => setKonfirmasiKumpul(true)}
                disabled={isSubmittingUjian || isTimeUp}
                className="bg-primary hover:bg-primary-hover text-white px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-[14px] text-sm font-bold flex items-center gap-2 shadow-md transition-all active:scale-95 disabled:opacity-50 shrink-0"
              >
                {isSubmittingUjian ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                <span className="hidden sm:inline">Kumpulkan</span>
              </button>
            </div>
          </div>

          {/* Bilah progres + Navigator Soal */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-[140px]">
              <div className="flex-1 h-1.5 rounded-full bg-bg-soft overflow-hidden">
                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${progresUjian.persen}%` }} />
              </div>
              <span className="text-[10px] sm:text-[11px] font-bold text-text-2 tabular-nums shrink-0">
                {progresUjian.terisi}/{progresUjian.total}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {kunci.pelanggaran.length > 0 && (
                <span
                  title="Jumlah pelanggaran (pindah layar/tab/aplikasi)"
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-danger bg-danger-bg border border-danger/30 px-2 py-0.5 rounded-full"
                >
                  <ShieldAlert size={11} /> {kunci.pelanggaran.length}/{kunci.batas}
                </span>
              )}
              {jumlahBantuanAI > 0 && (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gold-ink bg-gold-soft border border-gold/40 px-2 py-0.5 rounded-full">
                  <Sparkles size={11} /> {jumlahBantuanAI}
                </span>
              )}
              {daftarWacana.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setWacanaTerpilih(null);
                    setWacanaModalBuka(true);
                  }}
                  className="text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg border bg-role-blue-bg text-role-blue-ink border-line-strong hover:bg-role-blue-bg flex items-center gap-1 transition-colors"
                >
                  <BookOpen size={12} /> Soal Cerita ({daftarWacana.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => setPanelNomorBuka(true)}
                className="lg:hidden text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg border bg-bg text-ink border-line-strong hover:bg-mint/50 flex items-center gap-1 hover:border-primary/60"
              >
                <LayoutGrid size={12} /> No. Soal
              </button>
              <button
                type="button"
                onClick={() => setModeFokus((v) => !v)}
                className={`text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors ${
                  modeFokus ? "bg-primary text-white border-primary" : "bg-bg-soft text-text-2 border-line hover:bg-bg-soft"
                }`}
              >
                {modeFokus ? "Mode: 1 Soal" : "Mode: Semua Soal"}
              </button>
            </div>
          </div>
        </header>

        {/* Area Utama CBT: Soal (Kiri) + Panel Nomor 5 Kolom (Kanan di Desktop) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Kanvas Soal */}
          <main className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-7 lg:p-8 pb-10">
            <div className="max-w-3xl mx-auto space-y-4 md:space-y-5">
            {soalDitampilkan.map((soal: any, loopIdx: number) => {
              const index = modeFokus ? indeksFokus : loopIdx;
              const opsiKananAcak = soal.tipe === "Jodohkan" ? (petaOpsiJodohkan[soal.id] || []) : [];
              const terisi = cekTerisi(soal);
              const ragu = Boolean(raguMap[soal.id]);

              return (
                <motion.div
                  id={`soal-card-${index}`}
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(loopIdx * 0.04, 0.25) }}
                  key={soal.id}
                  className="bg-bg p-4 sm:p-5 md:p-6 rounded-[22px] border border-line/80 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]"
                >
                  <div className="flex items-center justify-between gap-2 mb-4 border-b border-line pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-xl bg-primary text-white font-black text-sm flex items-center justify-center ">
                        {index + 1}
                      </span>
                      <span className="text-[10px] font-bold text-text-2 uppercase tracking-widest bg-bg-soft border border-line px-2 py-0.5 rounded-md">
                        {soal.tipe}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRaguMap((prev) => ({ ...prev, [soal.id]: !prev[soal.id] }))}
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border transition-colors ${
                          ragu ? "bg-gold-soft border-gold/40 text-gold-ink" : "bg-bg-soft border-line text-text-2 hover:bg-gold-soft"
                        }`}
                      >
                        <Flag size={11} /> {ragu ? "Ragu-ragu" : "Tandai"}
                      </button>
                      {terisi && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-primary bg-mint border border-primary/30 px-2 py-1 rounded-full">
                          <CheckCircle2 size={12} /> Terisi
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Wacana / Teks Bacaan (jika soal merujuk ke bacaan/paragraf) */}
                  {soal.wacana && (
                    <div className="mb-4 p-4 rounded-xl bg-bg-soft border border-line text-[13.5px] sm:text-[14px] text-ink leading-relaxed break-words [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-2.5 [&_svg]:mx-auto [&_svg]:block">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-role-blue-ink flex items-center gap-1.5">
                          <BookOpen size={12} /> Wacana / Soal Cerita
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setWacanaTerpilih(String(soal.wacana).trim());
                            setWacanaModalBuka(true);
                          }}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-bg border border-line-strong text-role-blue-ink hover:bg-role-blue-bg transition-colors"
                        >
                          Buka Jendela Baca
                        </button>
                      </div>
                      <div dangerouslySetInnerHTML={{ __html: soalKeHtml(soal.wacana) }} />
                    </div>
                  )}

                  {/* Render Pertanyaan (mendukung gambar SVG dari guru/AI) */}
                  <div
                    className="text-[15px] md:text-base text-ink leading-relaxed font-medium mb-5 break-words [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-3 [&_svg]:mx-auto [&_svg]:block [&_svg]:rounded-lg [&_svg]:border [&_svg]:border-line [&_svg]:bg-bg-soft [&_svg]:p-2"
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(soal.pertanyaan) }}
                  />

                  {/* LOGIKA INPUT BERDASARKAN TIPE */}
                  {soal.tipe === "PG" && (
                    <div className="space-y-2.5">
                      {soal.opsi?.map((opt: any) => {
                        const terpilih = jawaban[soal.id] === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleJawabanChange(soal.id, terpilih ? "" : opt.id)}
                            className={`w-full flex items-center gap-3 p-3 sm:p-3.5 rounded-xl border text-left transition-all active:scale-[0.99] ${
                              terpilih ? "border-primary bg-role-blue-bg " : "border-line bg-bg hover:border-line-strong hover:bg-bg-soft"
                            }`}
                          >
                            <span className={`shrink-0 w-7 h-7 rounded-full border-2 text-xs font-bold flex items-center justify-center transition-colors ${
                              terpilih ? "border-primary bg-primary text-white" : "border-line-strong text-text-2"
                            }`}>
                              {opt.id}
                            </span>
                            <span
                              className="text-sm md:text-[15px] text-ink flex-1 leading-snug [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-1.5"
                              dangerouslySetInnerHTML={{ __html: soalKeHtml(opt.teks) }}
                            />
                            {terpilih && <CheckCircle2 size={16} className="text-role-blue-ink shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {soal.tipe === "Benar/Salah" && (
                    <div className="grid grid-cols-2 gap-3">
                      {["Benar", "Salah"].map((opt) => {
                        const terpilih = jawaban[soal.id] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleJawabanChange(soal.id, terpilih ? "" : opt)}
                            className={`flex items-center justify-center gap-2 p-3.5 rounded-xl border-2 font-bold text-base transition-all active:scale-[0.98] ${
                              terpilih
                                ? opt === "Benar" ? "bg-mint border-primary text-brand" : "bg-danger-bg border-danger/30 text-danger"
                                : "bg-bg border-line hover:bg-bg-soft text-text-2"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {soal.tipe === "Jodohkan" && (
                    <div className="space-y-4 bg-bg-soft p-4 rounded-xl border border-line">
                      <p className="text-[11px] font-bold text-role-blue-ink uppercase tracking-widest flex items-center gap-1.5"><BookOpen size={14}/> Pasangkan setiap pernyataan dengan pilihan yang tepat</p>

                      {/* Referensi pilihan (lajur kanan) berlabel huruf */}
                      <div className="rounded-xl border border-line bg-bg p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-text-2 mb-2">Pilihan Jawaban</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                          {opsiKananAcak.map((kananOpt: string, kIdx: number) => (
                            <div key={kIdx} className="flex items-start gap-2">
                              <span className="mt-0.5 shrink-0 w-5 h-5 rounded-md bg-role-blue-bg border border-line-strong text-role-blue-ink font-bold text-[10px] flex items-center justify-center">
                                {String.fromCharCode(65 + kIdx)}
                              </span>
                              <span className="text-[13px] text-ink leading-snug">{kananOpt}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Pernyataan (lajur kiri) + pemilih huruf */}
                      <div className="space-y-2.5">
                        {soal.pasangan?.map((pas: any, pIdx: number) => {
                          const dipilih = jawaban[soal.id]?.[pas.kiri] || "";
                          return (
                            <div key={pIdx} className="flex items-center gap-2 sm:gap-3 bg-bg p-2.5 sm:p-3 rounded-xl border border-line ">
                              <span className="shrink-0 w-6 h-6 rounded-lg bg-bg-soft text-text-2 font-bold text-[11px] flex items-center justify-center">{pIdx + 1}</span>
                              <div className="flex-1 text-[13px] sm:text-[13.5px] font-semibold text-ink leading-snug min-w-0 break-words">{pas.kiri}</div>
                              <select
                                value={dipilih}
                                onChange={(e) => handleJodohkanChange(soal.id, pas.kiri, e.target.value)}
                                aria-label={`Pasangan untuk pernyataan ${pIdx + 1}`}
                                className={`shrink-0 w-[72px] sm:w-[88px] p-2 sm:p-2.5 bg-bg border text-sm font-bold rounded-lg outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer transition-colors ${
                                  dipilih ? "border-primary text-role-blue-ink bg-role-blue-bg" : "border-line-strong text-text-2"
                                }`}
                              >
                                <option value="">—</option>
                                {opsiKananAcak.map((kananOpt: string, kIdx: number) => (
                                  <option key={kIdx} value={kananOpt}>{String.fromCharCode(65 + kIdx)}</option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {(soal.tipe === "Isian Singkat" || soal.tipe === "Uraian") && (
                    <div>
                      <textarea
                        value={jawaban[soal.id] || ""}
                        onChange={(e) => handleJawabanChange(soal.id, e.target.value)}
                        placeholder={soal.tipe === "Isian Singkat" ? "Ketik jawaban singkatmu di sini..." : "Ketik jawaban uraianmu secara rinci di sini..."}
                        className={`w-full p-4 bg-bg-soft border border-line-strong rounded-[14px] text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary/20 transition-all resize-none shadow-inner ${soal.tipe === "Uraian" ? "h-40" : "h-16"}`}
                      />
                    </div>
                  )}

                  {/* Bantuan AI (petunjuk, bukan jawaban) — hanya tampil bila diizinkan guru */}
                  {ujianAktif.pengaturan?.izinkanBantuanAI !== false && (
                    <div className="mt-5 pt-4 border-t border-dashed border-line">
                      {hintMap[soal.id] && (
                        <div className="mb-3 flex items-start gap-2.5 p-3 rounded-xl bg-gold-soft border border-gold/40">
                          <Lightbulb size={16} className="text-gold-ink shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-gold-ink uppercase tracking-wide mb-0.5">Petunjuk AI</p>
                            <p className="text-[12.5px] text-gold-ink leading-relaxed">{hintMap[soal.id]}</p>
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => mintaBantuanAI(soal)}
                          disabled={hintLoading === soal.id || (profilSiswa.aiTokens ?? 0) <= 0}
                          className="inline-flex items-center gap-1.5 text-[12px] font-bold text-role-blue-ink bg-role-blue-bg hover:bg-role-blue-bg border border-line-strong px-3 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                        >
                          {hintLoading === soal.id
                            ? <><Loader2 size={14} className="animate-spin" /> Meminta petunjuk…</>
                            : <><Sparkles size={14} /> {hintMap[soal.id] ? "Minta petunjuk lain" : "Minta Bantuan AI"}</>}
                        </button>
                        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${(profilSiswa.aiTokens ?? 0) > 0 ? "bg-bg-soft text-text-2 border-line" : "bg-danger-bg text-danger border-danger/30"}`}>
                          Token AI kamu: {(profilSiswa.aiTokens ?? 0).toLocaleString("id-ID")}
                        </span>
                      </div>
                      <p className="text-[10px] text-text-2 mt-1.5">
                        Bantuan AI memberi petunjuk (bukan jawaban), memotong token AI akunmu, dan tercatat pada status kemandirian.
                      </p>
                    </div>
                  )}
                </motion.div>
              );
            })}

            {modeFokus && daftarSoal.length > 1 && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={indeksFokus === 0}
                  onClick={() => setIndeksFokus((i) => Math.max(0, i - 1))}
                  className="min-h-[44px] px-4 rounded-xl bg-bg border border-line-strong text-ink text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                >
                  <ChevronLeft size={15} /> Sebelumnya
                </button>
                <span className="text-xs font-bold text-text-2 tabular-nums">
                  {indeksFokus + 1} / {daftarSoal.length}
                </span>
                <button
                  type="button"
                  disabled={indeksFokus + 1 >= daftarSoal.length}
                  onClick={() => setIndeksFokus((i) => Math.min(daftarSoal.length - 1, i + 1))}
                  className="min-h-[44px] px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                >
                  Selanjutnya <ChevronRight size={15} />
                </button>
              </div>
            )}
            </div>
          </main>

          {/* Panel Kanan Desktop: Grid Nomor Soal 5 per baris */}
          <aside className="hidden lg:flex lg:w-[276px] xl:w-[300px] shrink-0 flex-col bg-bg border-l border-line">
            <div className="px-4 py-3.5 border-b border-line flex items-center justify-between">
              <div>
                <h2 className="text-xs font-bold text-ink uppercase tracking-wider">Nomor Soal</h2>
                <p className="text-[11px] text-text-2 mt-0.5 tabular-nums">{progresUjian.terisi} dari {progresUjian.total} terjawab</p>
              </div>
              <span className="text-xs font-bold text-role-blue-ink bg-role-blue-bg border border-line-strong px-2 py-0.5 rounded-lg tabular-nums">
                {progresUjian.persen}%
              </span>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4">
              <div className="grid grid-cols-5 gap-2">
                {daftarSoal.map((s: any, idx: number) => {
                  const terisi = cekTerisi(s);
                  const ragu = Boolean(raguMap[s.id]);
                  const aktif = modeFokus && indeksFokus === idx;
                  return (
                    <button
                      key={s.id || idx}
                      type="button"
                      onClick={() => {
                        if (modeFokus) {
                          setIndeksFokus(idx);
                        } else {
                          document.getElementById(`soal-card-${idx}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                        }
                      }}
                      className={`h-10 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                        aktif ? "ring-2 ring-primary/20 ring-offset-1 " : ""
                      }${
                        ragu ? "bg-gold-soft border-gold/40 text-gold-ink"
                        : terisi ? "bg-primary border-primary text-white "
                        : "bg-bg-soft border-line text-text-2 hover:border-primary hover:bg-role-blue-bg"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 border-t border-line bg-bg-soft grid grid-cols-3 gap-1.5 text-[10px] font-semibold text-text-2">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-primary shrink-0" /> Dijawab</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-gold shrink-0" /> Tandai</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-line border border-line-strong shrink-0" /> Belum</span>
            </div>
          </aside>
        </div>

        {/* Drawer Grid Nomor Soal 5 per baris untuk HP / Tablet */}
        <AnimatePresence>
          {panelNomorBuka && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setPanelNomorBuka(false)}
              className="lg:hidden fixed inset-0 z-[75] bg-ink/50 backdrop-blur-sm flex items-end justify-center"
            >
              <motion.div
                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 28, stiffness: 260 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-bg w-full max-w-md rounded-t-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] max-h-[75dvh] flex flex-col pb-safe"
              >
                <div className="px-4 py-3.5 border-b border-line flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-ink">Navigasi Nomor Soal</h3>
                    <p className="text-[11px] text-text-2 tabular-nums">{progresUjian.terisi} dari {progresUjian.total} terjawab</p>
                  </div>
                  <button type="button" onClick={() => setPanelNomorBuka(false)} aria-label="Tutup" className="p-2 rounded-lg bg-bg-soft text-text-2">
                    <X size={16} />
                  </button>
                </div>

                <div className="p-4 overflow-y-auto custom-scrollbar">
                  <div className="grid grid-cols-5 gap-2">
                    {daftarSoal.map((s: any, idx: number) => {
                      const terisi = cekTerisi(s);
                      const ragu = Boolean(raguMap[s.id]);
                      const aktif = modeFokus && indeksFokus === idx;
                      return (
                        <button
                          key={s.id || idx}
                          type="button"
                          onClick={() => {
                            setPanelNomorBuka(false);
                            if (modeFokus) {
                              setIndeksFokus(idx);
                            } else {
                              setTimeout(() => {
                                document.getElementById(`soal-card-${idx}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                              }, 80);
                            }
                          }}
                          className={`h-11 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                            aktif ? "ring-2 ring-primary/20 ring-offset-1 " : ""
                          }${
                            ragu ? "bg-gold-soft border-gold/40 text-gold-ink"
                            : terisi ? "bg-primary border-primary text-white"
                            : "bg-bg-soft border-line text-text-2"
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-line bg-bg-soft flex items-center justify-around text-[11px] font-semibold text-text-2">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary" /> Dijawab</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gold" /> Tandai</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-line border border-line-strong" /> Belum</span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modal Soal Cerita / Wacana (dapat dibuka kapan saja selama ujian) */}
        <AnimatePresence>
          {wacanaModalBuka && daftarWacana.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setWacanaModalBuka(false)}
              className="fixed inset-0 z-[76] bg-ink/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
              role="dialog"
              aria-modal="true"
              aria-label="Soal Cerita / Wacana"
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-bg w-full max-w-2xl max-h-[85dvh] rounded-[22px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] border border-line/80 flex flex-col overflow-hidden"
              >
                <div className="px-4 sm:px-5 py-3.5 border-b border-line bg-bg-soft flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen size={17} className="text-role-blue-ink shrink-0" />
                    <div>
                      <h3 className="text-sm font-bold text-ink">Soal Cerita / Wacana</h3>
                      <p className="text-[11px] text-text-2">
                        Baca teks di bawah ini untuk menjawab butir soal terkait
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWacanaModalBuka(false)}
                    aria-label="Tutup jendela soal cerita"
                    className="p-2 rounded-xl bg-bg border border-line text-text-2 hover:bg-bg-soft"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-4 bg-bg-soft">
                  {(wacanaTerpilih
                    ? daftarWacana.filter((w) => w.teks === wacanaTerpilih)
                    : daftarWacana
                  ).map((w, idx) => (
                    <div key={idx} className="bg-bg rounded-xl border border-line p-4  space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
                        <span className="text-[11px] font-bold text-role-blue-ink bg-role-blue-bg border border-line-strong px-2.5 py-0.5 rounded-full">
                          Untuk Soal No. {w.nomor.join(", ")}
                        </span>
                        {wacanaTerpilih && daftarWacana.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setWacanaTerpilih(null)}
                            className="text-[11px] font-semibold text-role-blue-ink hover:underline"
                          >
                            Lihat semua soal cerita ({daftarWacana.length})
                          </button>
                        )}
                      </div>
                      <div
                        className="text-[13.5px] sm:text-[14.5px] text-ink leading-relaxed break-words [&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-2.5 [&_svg]:mx-auto [&_svg]:block [&_svg]:rounded-lg [&_svg]:border [&_svg]:border-line [&_svg]:bg-bg-soft [&_svg]:p-2"
                        dangerouslySetInnerHTML={{ __html: soalKeHtml(w.teks) }}
                      />
                    </div>
                  ))}
                </div>

                <div className="px-4 sm:px-5 py-3 border-t border-line bg-bg flex justify-end">
                  <button
                    type="button"
                    onClick={() => setWacanaModalBuka(false)}
                    className="min-h-[38px] px-4 rounded-[14px] bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                  >
                    Kembali ke Soal
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="sm:hidden shrink-0 p-3 pb-safe bg-bg border-t border-line shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.1)]">
          <button onClick={() => setKonfirmasiKumpul(true)} disabled={isSubmittingUjian || isTimeUp} className="w-full bg-primary hover:bg-primary-hover text-white py-3.5 rounded-[14px] font-bold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50">
            {isSubmittingUjian ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} {isSubmittingUjian ? "Mengirim Jawaban..." : "Kumpulkan Ujian Sekarang"}
          </button>
        </div>

        {/* Modal Konfirmasi Kumpul Ujian (Interaktif di Tengah Layar) */}
        <AnimatePresence>
          {konfirmasiKumpul && !isSubmittingUjian && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setKonfirmasiKumpul(false)}
              className="fixed inset-0 z-[85] bg-ink/50 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.92, y: 12 }}
                transition={{ type: "spring", damping: 24, stiffness: 280 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-bg w-full max-w-md rounded-[22px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] border border-line/80 overflow-hidden"
              >
                <div className="p-5 sm:p-6 text-center">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-primary   text-white flex items-center justify-center shadow-lg  mb-3.5">
                    <Send size={24} />
                  </div>
                  <h3 className={`text-lg sm:text-xl font-bold text-ink`}>
                    Siap Mengumpulkan Jawaban?
                  </h3>
                  <p className="text-xs sm:text-[13px] text-text-2 mt-1.5 leading-relaxed">
                    Kerja bagus{profilSiswa.nama ? `, ${profilSiswa.nama.split(" ")[0]}` : ""}! Pastikan semua jawaban sudah diperiksa dengan teliti karena setelah dikumpulkan tidak dapat diubah lagi.
                  </p>

                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div className="p-2.5 rounded-xl bg-mint border border-primary/30">
                      <p className="text-[10px] font-bold text-brand uppercase">Terjawab</p>
                      <p className="text-base font-extrabold text-brand tabular-nums mt-0.5">
                        {progresUjian.terisi}/{progresUjian.total}
                      </p>
                    </div>
                    <div className={`p-2.5 rounded-xl border ${progresUjian.total - progresUjian.terisi > 0 ? "bg-gold-soft border-gold/40" : "bg-bg-soft border-line"}`}>
                      <p className={`text-[10px] font-bold uppercase ${progresUjian.total - progresUjian.terisi > 0 ? "text-gold-ink" : "text-text-2"}`}>Kosong</p>
                      <p className={`text-base font-extrabold tabular-nums mt-0.5 ${progresUjian.total - progresUjian.terisi > 0 ? "text-gold-ink" : "text-ink"}`}>
                        {progresUjian.total - progresUjian.terisi}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-role-blue-bg border border-line-strong">
                      <p className="text-[10px] font-bold text-role-blue-ink uppercase">Sisa Waktu</p>
                      <p className="text-base font-extrabold text-role-blue-ink font-mono tabular-nums mt-0.5">
                        {formatTime(timeLeft)}
                      </p>
                    </div>
                  </div>

                  {Object.values(raguMap).filter(Boolean).length > 0 && (
                    <p className="mt-3 text-[11px] font-semibold text-gold-ink bg-gold-soft border border-gold/40 rounded-xl px-3 py-2">
                      Masih ada {Object.values(raguMap).filter(Boolean).length} soal yang ditandai ragu-ragu.
                    </p>
                  )}

                  <div className="mt-5 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setKonfirmasiKumpul(false)}
                      className="flex-1 min-h-[46px] rounded-[14px] border border-line-strong bg-bg text-ink text-xs sm:text-sm font-bold hover:bg-mint/50 transition-colors hover:border-primary/60"
                    >
                      Periksa Lagi
                    </button>
                    <button
                      type="button"
                      onClick={() => void submitUjian(false)}
                      className="flex-[1.3] min-h-[46px] rounded-[14px] bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all"
                    >
                      <CheckCircle2 size={16} /> Ya, Kumpulkan
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ==========================================
  // TAMPILAN 2: DETAIL KELAS
  // ==========================================
  if (activeClass) {
    return (
      <>
      <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="max-w-6xl mx-auto space-y-5 md:space-y-6 pb-4 relative">
        <button onClick={() => { setActiveClass(null); setMateriTerbuka(null); }} className="flex items-center gap-2 text-text-2 hover:text-primary transition-colors text-xs sm:text-sm font-bold bg-bg px-3.5 sm:px-4 py-2 rounded-xl  border border-line w-fit">
          <ChevronLeft size={16} /> Kembali ke Daftar Kelas
        </button>

        <div className="min-h-[7rem] md:h-40 bg-primary   rounded-2xl p-5 sm:p-6 md:p-8 flex flex-col justify-end relative overflow-hidden shadow-md">
          <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
          <div className="relative z-10 min-w-0">
            <h1 className={`text-xl sm:text-2xl md:text-4xl font-bold text-white mb-1 truncate`}>{activeClass.nama}</h1>
            <p className="text-mint font-medium text-xs sm:text-sm flex items-center gap-2 truncate"><BookOpen size={14} className="shrink-0"/> {activeClass.mapel}</p>
          </div>
        </div>

        {/* Tab Kontrol Kelas */}
        <div className="flex gap-1.5 border-b border-line overflow-x-auto no-scrollbar">
          <button onClick={() => setActiveTabDetail('materi')} className={`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 sm:px-5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${activeTabDetail === 'materi' ? 'border-primary text-brand bg-mint' : 'border-transparent text-text-2 hover:bg-bg-soft'}`}>
            <BookOpen size={15}/> Materi Pelajaran
          </button>
          <button onClick={() => setActiveTabDetail('asesmen')} className={`shrink-0 whitespace-nowrap flex items-center gap-2 px-4 sm:px-5 py-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${activeTabDetail === 'asesmen' ? 'border-primary text-role-blue-ink bg-role-blue-bg' : 'border-transparent text-text-2 hover:bg-bg-soft'}`}>
            <Activity size={15}/> Tugas & Asesmen <span className="bg-role-blue-bg text-role-blue-ink py-0.5 px-2 rounded-full text-[10px] ml-0.5">{daftarUjian.length}</span>
          </button>
        </div>

        {activeTabDetail === 'materi' ? (
          <div className="flex flex-col lg:flex-row gap-6">
            <div className={`${materiTerbuka ? 'hidden lg:flex' : 'flex'} w-full lg:w-1/3 flex-col gap-4`}>
              <div className="bg-bg rounded-[22px] border border-line/80 p-2 h-auto lg:h-[500px] overflow-y-auto custom-scrollbar shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
                {daftarMateri.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {daftarMateri.map((materi) => (
                      <button key={materi.id} onClick={() => setMateriTerbuka(materi)} className={`text-left p-4 rounded-xl transition-all border-l-4 ${materiTerbuka?.id === materi.id ? 'bg-mint border-primary ' : 'bg-bg border-transparent hover:bg-bg-soft'}`}>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider mb-2 inline-block bg-mint text-brand">{materi.tipe}</span>
                        <h4 className="font-bold text-ink text-sm line-clamp-2">{materi.materi || materi.topik}</h4>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 opacity-70">
                    <BookOpen size={32} className="text-text-2 mb-3" />
                    <p className="text-sm font-bold text-text-2">Belum Ada Materi</p>
                  </div>
                )}
              </div>
            </div>

            <div className="w-full lg:w-2/3">
              {materiTerbuka ? (
                <div className="bg-bg rounded-2xl  border border-line overflow-hidden flex flex-col h-[65dvh] lg:h-[calc(100dvh-250px)]">
                  <div className="p-3.5 sm:p-4 md:p-5 border-b border-line bg-bg-soft flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button onClick={() => setMateriTerbuka(null)} className="lg:hidden p-1.5 bg-bg border border-line rounded-lg text-text-2 shrink-0"><ChevronLeft size={16}/></button>
                      <h3 className="font-bold text-ink text-sm md:text-base truncate">{materiTerbuka.materi || materiTerbuka.topik}</h3>
                    </div>
                    <Link
                      href="/dashboard/siswa/asisten"
                      className="shrink-0 inline-flex items-center gap-1.5 bg-primary hover:bg-primary-hover text-white text-[11px] font-bold px-3 py-1.5 rounded-lg transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                    >
                      <Sparkles size={12} /> Tanya AI
                    </Link>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 sm:p-5 md:p-8 custom-scrollbar bg-bg">
                    <div className="markdown-body max-w-none">
                      <style>{`.markdown-body { font-family: 'Times New Roman', serif; font-size: 12.5px; line-height: 1.55; color: #1e293b; text-align: left; overflow-wrap: break-word; } @media (min-width: 640px) { .markdown-body { font-size: 14px; line-height: 1.6; text-align: justify; } } .markdown-body table { width: 100%; border-collapse: collapse; margin: 10px 0; } .markdown-body th, .markdown-body td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 11px; text-align: left; }`}</style>
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{materiTerbuka.konten.replace(/<br\s*\/?>/gi, '\n\n')}</ReactMarkdown>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="hidden lg:flex flex-col items-center justify-center bg-bg rounded-2xl  border border-dashed border-line-strong h-full p-10 text-center opacity-70">
                  <div className="w-16 h-16 bg-bg-soft rounded-full flex items-center justify-center mb-4"><BookOpen size={32} className="text-text-2"/></div>
                  <h3 className="font-bold text-ink text-lg">Area Baca Materi</h3>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {daftarUjian.length > 0 ? (
              daftarUjian.map(ujian => {
                const akses = statusAksesUjian(ujian);
                return (
                <div key={ujian.id} className="bg-bg rounded-[20px] border border-line/80 p-6 flex flex-col hover:border-primary/50 transition-colors group shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
                  <div className="flex justify-between items-start gap-2 mb-3">
                    <span className="text-[10px] font-bold bg-role-blue-bg text-role-blue-ink px-2.5 py-1 rounded-md uppercase tracking-wider">{ujian.pengaturan?.jenisUjian || "Tugas"}</span>
                    <span className="flex items-center gap-1 text-xs font-bold text-text-2 shrink-0"><Clock size={12}/> {ujian.pengaturan?.waktuMenit || 60} Min</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 mb-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      akses.status === "Remidi Dibuka"
                        ? "bg-gold-soft text-gold-ink border-gold/40"
                        : akses.status === "Dibuka"
                        ? "bg-mint text-brand border-primary/30"
                        : akses.status === "Sudah Dikerjakan"
                        ? "bg-bg-soft text-text-2 border-line"
                        : "bg-danger-bg text-danger border-danger/30"
                    }`}>
                      {akses.status}
                    </span>
                    {ujian.pengaturan?.hanyaSekali !== false && (
                      <span className="text-[10px] font-semibold text-text-2 bg-bg-soft border border-line px-2 py-0.5 rounded-full">
                        1x Pengerjaan
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-ink text-lg mb-2">{ujian.pengaturan?.judul}</h3>
                  <p className="text-xs text-text-2 mb-4 flex items-center gap-1.5"><Target size={14}/> {ujian.soal?.length || 0} Butir Soal Evaluasi</p>

                  {akses.percobaan.length > 0 && (
                    <div className="mb-4 p-2.5 rounded-xl bg-bg-soft border border-line text-[11px] text-text-2">
                      <span className="font-bold text-ink">Riwayat Nilai: </span>
                      {akses.percobaan.map((p, idx) => (
                        <span key={p.id}>
                          {idx > 0 && " → "}
                          <b className={p.nilai >= 75 ? "text-primary" : "text-gold-ink"}>{p.nilai}</b>
                        </span>
                      ))}
                    </div>
                  )}

                  {akses.bisaKerjakan ? (
                    <button onClick={() => setUjianAkanDimulai(ujian)} className={`mt-auto w-full py-3 text-white rounded-xl text-sm font-bold flex justify-center items-center gap-2 transition-all active:scale-95 ${akses.remidiAktif ? "bg-gold hover:bg-gold-ink" : "bg-primary hover:bg-primary-hover"}`}>
                      {akses.remidiAktif ? <RotateCcw size={16} /> : null}
                      {akses.labelTombol} <ArrowRight size={16}/>
                    </button>
                  ) : (
                    <button type="button" disabled className="mt-auto w-full py-3 bg-bg-soft text-text-2 border border-line rounded-xl text-sm font-bold flex justify-center items-center gap-2 cursor-not-allowed">
                      <Lock size={15} /> {akses.labelTombol}
                    </button>
                  )}
                </div>
                );
              })
            ) : (
              <div className="col-span-full text-center py-20 bg-bg rounded-2xl border border-dashed border-line-strong opacity-80">
                <Activity size={48} className="mx-auto text-text-2 mb-4" />
                <h3 className="font-bold text-ink">Belum Ada Tugas</h3>
                <p className="text-sm text-text-2 mt-1">Guru belum memberikan tugas atau asesmen untuk kelas ini.</p>
              </div>
            )}
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {ujianAkanDimulai && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-sm sm:p-4"
          >
            <motion.div
              initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}
              className="bg-bg w-full sm:max-w-md rounded-t-[26px] sm:rounded-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] max-h-[90dvh] overflow-y-auto pb-safe"
            >
              <div className="p-5 sm:p-6">
                <div className="w-12 h-12 rounded-2xl bg-role-blue-bg text-role-blue-ink flex items-center justify-center mb-3">
                  <ShieldAlert size={24} />
                </div>
                <h3 className={`text-lg font-bold text-ink leading-tight`}>
                  {ujianAkanDimulai.pengaturan?.judul || "Ujian"}
                </h3>
                <p className="text-xs text-text-2 mt-1">
                  {ujianAkanDimulai.soal?.length || 0} soal • {ujianAkanDimulai.pengaturan?.waktuMenit || 60} menit
                </p>

                <div className="mt-4 rounded-xl border border-gold/40 bg-gold-soft p-3.5">
                  <p className="text-[12px] font-bold text-gold-ink mb-2">Aturan Mode Ujian</p>
                  <ul className="space-y-1.5 text-[12px] text-gold-ink leading-relaxed list-disc pl-4">
                    <li>Ujian dibuka dalam <b>layar penuh</b>. Jangan keluar dari layar penuh.</li>
                    <li><b>Dilarang</b> pindah tab, membuka aplikasi lain, split-screen, atau berpindah jendela/layar.</li>
                    <li>Salin, tempel, dan klik kanan dinonaktifkan.</li>
                    <li>
                      Setiap pelanggaran dicatat dan dilaporkan ke guru. Pada pelanggaran ke-{BATAS_PELANGGARAN},
                      jawaban <b>otomatis dikumpulkan</b>.
                    </li>
                  </ul>
                </div>
                {!dukungLayarPenuh() && (
                  <p className="mt-3 text-[11px] text-text-2">
                    Perangkat ini tidak mendukung layar penuh dari browser, tetapi perpindahan aplikasi/tab tetap dipantau.
                  </p>
                )}

                <div className="mt-5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setUjianAkanDimulai(null)}
                    className="flex-1 min-h-[46px] rounded-[14px] border border-line-strong bg-bg text-ink text-sm font-bold hover:bg-mint/50 hover:border-primary/60"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={() => mulaiUjian(ujianAkanDimulai)}
                    className="flex-[1.4] min-h-[46px] rounded-[14px] bg-primary hover:bg-primary-hover text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                  >
                    <Maximize size={16} /> Saya Mengerti, Mulai
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      </>
    );
  }

  // ==========================================
  // TAMPILAN 1: DAFTAR KELAS (HOME SISWA)
  // ==========================================
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto space-y-6 md:space-y-8 pb-4">
      <section className="relative overflow-hidden rounded-2xl md:rounded-2xl bg-primary from-[#064e3b]   text-white shadow-lg  border border-primary">
        <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-primary blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:22px_22px]" aria-hidden="true" />

        <div className="relative z-10 p-5 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-mint text-[10px] sm:text-[11px] font-bold tracking-wide backdrop-blur-sm">
              <BookOpen size={12} className="text-primary" /> {kelasSaya.length} Kelas Terdaftar
            </span>
            <h1 className={`text-2xl md:text-3xl font-bold text-white mt-3 leading-tight`}>Ruang Kelas Saya</h1>
            <p className="text-mint/85 text-[12.5px] sm:text-sm mt-2 max-w-lg leading-relaxed">
              Akses materi pelajaran serta kerjakan asesmen dari guru Anda. Masukkan kode kelas untuk bergabung ke kelas baru.
            </p>
          </div>

          <form onSubmit={handleGabungKelas} className="flex items-center w-full lg:w-auto bg-white/10 p-1.5 rounded-xl border border-white/20  backdrop-blur-sm focus-within:border-primary/30 focus-within:bg-white/15 transition-all shrink-0">
            <div className="pl-3 pr-2 text-mint"><Key size={18} /></div>
            <input type="text" placeholder="Kode 6 Digit" value={kodeKelas} onChange={(e) => setKodeKelas(e.target.value.toUpperCase())} required maxLength={6} className="w-full lg:w-32 bg-transparent border-none outline-none text-sm font-bold font-mono tracking-widest text-white placeholder:text-mint/60 placeholder:tracking-normal placeholder:font-sans" />
            <button type="submit" disabled={isJoining} className="bg-bg text-brand hover:bg-mint px-4 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-70 active:scale-95">
              {isJoining ? <Loader2 size={16} className="animate-spin"/> : <Plus size={16}/>} Gabung
            </button>
          </form>
        </div>
      </section>

      <AnimatePresence>
        {kelasSaya.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {kelasSaya.map((kelas) => (
              <motion.div key={kelas.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-bg border border-line/80 rounded-[20px] overflow-hidden hover:shadow-md hover:border-primary/30 transition-all group cursor-pointer shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]" onClick={() => setActiveClass(kelas)}>
                <div className="h-24 bg-primary   p-5 flex flex-col justify-end relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                  <h3 className={`text-xl font-bold text-white relative z-10`}>{kelas.nama}</h3>
                </div>
                <div className="p-5 relative">
                  <div className="absolute -top-6 right-5 w-12 h-12 bg-bg rounded-full flex items-center justify-center shadow-md border border-line text-primary"><BookOpen size={20}/></div>
                  <p className="text-sm font-bold text-ink">{kelas.mapel}</p>
                  <p className="text-xs text-text-2 mt-1 flex items-center gap-1.5"><Users size={14}/> {kelas.siswa} Teman Sekelas</p>
                  
                  <div className="mt-5 pt-4 border-t border-line flex justify-between items-center group-hover:border-primary/30 transition-colors">
                    <span className="text-[10px] font-bold bg-mint text-brand px-2 py-1 rounded border border-primary/30 flex items-center gap-1"><CheckCircle2 size={12}/> Terdaftar</span>
                    <span className="text-xs font-bold text-primary flex items-center gap-1">Buka Kelas <ArrowRight size={14}/></span>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-bg rounded-2xl border border-dashed border-line-strong">
            <BookOpen size={48} className="mx-auto text-text-2 mb-4" />
            <h3 className="font-bold text-ink">Belum Ada Kelas</h3>
            <p className="text-sm text-text-2 mt-1 max-w-sm mx-auto">Anda belum bergabung ke kelas manapun. Mintalah kode akses kepada guru Anda.</p>
          </div>
        )}
      </AnimatePresence>

    </motion.div>
  );
}