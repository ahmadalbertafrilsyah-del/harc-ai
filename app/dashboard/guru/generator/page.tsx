"use client";

export const maxDuration = 240;

import { PageHeader } from "@/components/ui";
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BookOpen, Settings, FileText, Bot, Loader2, History, FileDown,
  Printer, Coins, Link2, Trash2, CalendarDays, X, FileSpreadsheet, Cloud,
  Stamp, CheckCircle2, CloudOff, ImageIcon, AlertTriangle, ExternalLink, Shapes,
  Pencil, Library, Zap, Users2, Sparkles, FilePlus2
} from "lucide-react";
import Link from "next/link";

import { db } from "@/lib/firebase";
import { arsipkanKeMasterDokumen, tandaiDihapusGuru } from "@/lib/arsipMaster";
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp, doc, updateDoc, deleteDoc, where } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";

import KopSurat from "@/components/KopSurat";
import EditorDokumen from "@/components/EditorDokumen";
import PerbaikiFileAI, { type HasilPerbaikan } from "@/components/generator/PerbaikiFileAI";
import { OverlayProses } from "@/components/Memuat";
import { useKopLembaga, kopTerisi } from "@/lib/kop";
import {
  bersihkanSvg, hitungPenandaGambar, instruksiDiagramSVG, instruksiIlustrasiRaster,
  lengkapiGambarRaster, perluDiagram, type ProgresGambar,
} from "@/lib/gambarAjar";
import { formatMatematikaDanArab } from "@/lib/formatKontenAkademik";
import {
  cariBank, kontribusiBank, tandaiDipakai, terapkanIdentitas, type EntriBank,
} from "@/lib/bankBersama";


type StatusSimpan = "kosong" | "menyimpan" | "tersimpan" | "gagal";

export default function GeneratorBahanAjar() {
  const [userUid, setUserUid] = useState<string | null>(null);
  const [userName, setUserName] = useState("Pendidik");
  const [aiTokens, setAiTokens] = useState(0);
  const [npsnGuru, setNpsnGuru] = useState("");

  // Kop lembaga otomatis mengikuti NPSN guru.
  const { kop, lembagaDitemukan } = useKopLembaga(npsnGuru);

  const [sumber, setSumber] = useState("Kemendikdasmen (SK BSKAP 046/H/KR/2025)");
  const [tipe, setTipe] = useState("Modul Ajar");
  const [fase, setFase] = useState("");
  const [kelas, setKelas] = useState("");
  const [mapel, setMapel] = useState("");
  const [topik, setTopik] = useState("");
  const [capaianPembelajaran, setCapaianPembelajaran] = useState("");
  const [materi, setMateri] = useState("");

  // Identitas guru penyusun (milik guru, bukan lembaga).
  const [namaGuru, setNamaGuru] = useState("");
  const [nipGuru, setNipGuru] = useState("");
  const [tahunPelajaran, setTahunPelajaran] = useState("");
  const [semester, setSemester] = useState("Ganjil");

  const [metode, setMetode] = useState("");
  const [alokasiWaktu, setAlokasiWaktu] = useState("");
  const [profilPelajar, setProfilPelajar] = useState("");
  const [targetSiswa, setTargetSiswa] = useState("Peserta Didik Reguler (Umum)");
  const [jpPerMinggu, setJpPerMinggu] = useState("");
  const [pekanEfektif, setPekanEfektif] = useState("");

  // Gambar
  const [pakaiDiagram, setPakaiDiagram] = useState(true);
  const [pakaiIlustrasi, setPakaiIlustrasi] = useState(false);
  const [progresGambar, setProgresGambar] = useState<ProgresGambar | null>(null);
  const [catatanGambar, setCatatanGambar] = useState<string[]>([]);

  // Mode kerja: buat dokumen baru, atau perbaiki file milik guru dengan AI.
  const [mode, setMode] = useState<"baru" | "perbaiki">("baru");
  const [catatanPerbaikan, setCatatanPerbaikan] = useState<string[]>([]);
  const [infoPerbaikan, setInfoPerbaikan] = useState<{ judul: string; token: number } | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [hasil, setHasil] = useState("");
  const [kontenHtml, setKontenHtml] = useState("");
  const [docId, setDocId] = useState("");
  const [statusSimpan, setStatusSimpan] = useState<StatusSimpan>("kosong");
  const [dokumenTerakhir, setDokumenTerakhir] = useState("");
  const [gunakanKonteks, setGunakanKonteks] = useState(false);

  // Editor WYSIWYG & Bank Bersama
  const [editorBuka, setEditorBuka] = useState(false);
  const [bankHasil, setBankHasil] = useState<(EntriBank & { skor?: number })[]>([]);
  const [bankModal, setBankModal] = useState(false);
  const [bankMemeriksa, setBankMemeriksa] = useState(false);

  const [isExportingGoogle, setIsExportingGoogle] = useState(false);
  const [googleExportType, setGoogleExportType] = useState<"Docs" | "Sheets" | null>(null);

  const [showKoleksi, setShowKoleksi] = useState(false);
  const [riwayatModul, setRiwayatModul] = useState<any[]>([]);

  const pdfRef = useRef<HTMLDivElement>(null);
  /** Konten yang sudah benar-benar tersimpan, pembanding untuk auto-save. */
  const kontenTersimpanRef = useRef("");
  /** Metadata terbaru, agar auto-save tidak memakai nilai closure yang basi. */
  const metaRef = useRef<any>({});

  const isLandscape = tipe === "PROMES" || tipe === "PROTA" || tipe === "ATP";
  const isKemenag = sumber.includes("Agama") || sumber.includes("KMA");
  const isSkTerbaru = sumber.includes("046/H/KR/2025");
  const mapelPerluDiagram = perluDiagram(mapel);

  const profilLulusan2025: string[] = [
    "Semua 8 Dimensi Profil Lulusan",
    "Keimanan & Ketakwaan terhadap Tuhan YME",
    "Kewargaan",
    "Penalaran Kritis",
    "Kreativitas",
    "Kolaborasi",
    "Kemandirian",
    "Kesehatan",
    "Komunikasi",
  ];
  const p5Kemendikbud: string[] = [
    "Semua Dimensi P5",
    "Beriman, Bertakwa & Berakhlak Mulia",
    "Berkebinekaan Global",
    "Bergotong Royong",
    "Mandiri",
    "Bernalar Kritis",
    "Kreatif",
  ];
  const p5Kemenag: string[] = [
    "Semua Nilai P5RA & Panca Cinta (KBC)",
    "PPRA: Berkeadaban (Ta'addub)",
    "PPRA: Keteladanan (Qudwah)",
    "PPRA: Kewarganegaraan (Muwathanah)",
    "PPRA: Mengambil Jalan Tengah (Tawassuth)",
    "PPRA: Berimbang (Tawazun)",
    "PPRA: Lurus dan Tegas (I'tidal)",
    "PPRA: Kesetaraan (Musawah)",
    "PPRA: Musyawarah (Syura)",
    "PPRA: Toleransi (Tasamuh)",
    "PPRA: Dinamis & Inovatif (Tathawwur wa Ibtikar)",
    "Panca Cinta: Cinta Allah & Rasul-Nya",
    "Panca Cinta: Cinta Ilmu",
    "Panca Cinta: Cinta Lingkungan",
    "Panca Cinta: Cinta Diri & Sesama Manusia",
    "Panca Cinta: Cinta Tanah Air",
  ];

  const daftarKarakter = isKemenag
    ? p5Kemenag
    : isSkTerbaru
      ? profilLulusan2025
      : p5Kemendikbud;

  const labelFase: Record<string, string> = {
    "Fase PAUD": "Fase Fondasi (PAUD / TK / RA)",
    "Fase A": "Fase A (SD / MI — Kelas 1–2)",
    "Fase B": "Fase B (SD / MI — Kelas 3–4)",
    "Fase C": "Fase C (SD / MI — Kelas 5–6)",
    "Fase D": "Fase D (SMP / MTs — Kelas 7–9)",
    "Fase E": "Fase E (SMA / MA / SMK — Kelas 10)",
    "Fase F": "Fase F (SMA / MA / SMK — Kelas 11–12)",
  };

  const opsiKelas: Record<string, string[]> = {
    "Fase PAUD": ["Kelompok A (TK/RA)", "Kelompok B (TK/RA)"],
    "Fase A": ["Kelas 1", "Kelas 2"],
    "Fase B": ["Kelas 3", "Kelas 4"],
    "Fase C": ["Kelas 5", "Kelas 6"],
    "Fase D": ["Kelas 7", "Kelas 8", "Kelas 9"],
    "Fase E": ["Kelas 10"],
    "Fase F": ["Kelas 11", "Kelas 12"],
  };

  const opsiTipeDokumen = ["Modul Ajar", "RPP", "ATP", "PROMES", "PROTA", "LKPD", "Bahan Bacaan Siswa", "Rubrik Penilaian"];

  useEffect(() => {
    let unsubProfil: (() => void) | undefined;
    let unsubRiwayat: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(getAuth(), (user) => {
      unsubProfil?.(); unsubProfil = undefined;
      unsubRiwayat?.(); unsubRiwayat = undefined;
      if (!user) return;
      setUserUid(user.uid);

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();
        setUserName(data.nama || "Pendidik");
        setNamaGuru((prev) => prev || data.nama || "");
        setNipGuru((prev) => prev || data.nip || "");
        setAiTokens(data.aiTokens || 0);
        setNpsnGuru(data.npsn || data.instansi || "");
      });

      const qRiwayat = query(
        collection(db, "modul_ajar"),
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      unsubRiwayat = onSnapshot(qRiwayat, (snapshot) => {
        setRiwayatModul(
          snapshot.docs
            .map((d) => ({ id: d.id, ...d.data() }) as any)
            .filter((d) => !String(d.tipe || "").match(/Asesmen|Bank Soal|Kisi/))
        );
      });
    });
    return () => { unsubscribeAuth(); unsubProfil?.(); unsubRiwayat?.(); };
  }, []);

  // Tahun pelajaran & semester mengikuti setelan lembaga bila guru belum mengubahnya.
  useEffect(() => {
    if (kop.tahunPelajaran) setTahunPelajaran((prev) => prev || kop.tahunPelajaran);
    if (kop.semester) setSemester((prev) => prev || kop.semester);
  }, [kop.tahunPelajaran, kop.semester]);

  // Diagram hanya relevan untuk mapel eksakta; jangan memaksakan pada mapel lain.
  useEffect(() => setPakaiDiagram(mapelPerluDiagram), [mapelPerluDiagram]);

  useEffect(() => {
    metaRef.current = {
      sumber, tipe, fase, kelas, mapel, topik, materi, namaGuru, nipGuru,
      tahunPelajaran, semester, npsn: npsnGuru,
      namaSekolah: kop.namaLembaga, kotaSekolah: kop.kota,
      namaKepsek: kop.namaKepala, nipKepsek: kop.nipKepala,
    };
  }, [sumber, tipe, fase, kelas, mapel, topik, materi, namaGuru, nipGuru, tahunPelajaran, semester, npsnGuru, kop]);

  /* ------------------------- SIMPAN OTOMATIS ------------------------- */

  const simpanOtomatis = useCallback(async (konten: string, html: string) => {
    const uid = getAuth().currentUser?.uid;
    if (!uid || !konten) return;

    setStatusSimpan("menyimpan");
    try {
      const muatan = { konten, kontenHtml: html || "", ...metaRef.current, diperbaruiPada: serverTimestamp() };
      let targetId = docId;
      if (docId) {
        await updateDoc(doc(db, "modul_ajar", docId), muatan);
      } else {
        const docRef = await addDoc(collection(db, "modul_ajar"), {
          userId: uid,
          ...muatan,
          statusValidasi: "menunggu",
          createdAt: serverTimestamp(),
        });
        targetId = docRef.id;
        setDocId(docRef.id);
      }
      void arsipkanKeMasterDokumen({
        idSumber: targetId,
        sumberKoleksi: "modul_ajar",
        kategori: "bahan_ajar",
        judul: String(metaRef.current.materi || metaRef.current.topik || metaRef.current.tipe || "Bahan Ajar"),
        tipe: String(metaRef.current.tipe || "Modul Ajar"),
        mapel: String(metaRef.current.mapel || ""),
        kelas: String(metaRef.current.kelas || ""),
        fase: String(metaRef.current.fase || ""),
        guruId: uid,
        namaGuru: namaGuru || "",
        konten,
        kontenHtml: html || "",
      });
      kontenTersimpanRef.current = konten + "\u0000" + (html || "");
      setStatusSimpan("tersimpan");
    } catch (error) {
      console.error("Gagal menyimpan otomatis:", error);
      setStatusSimpan("gagal");
    }
  }, [docId, namaGuru]);

  // Setiap perubahan konten/hasil-edit disimpan sendiri setelah jeda singkat —
  // guru tidak perlu menekan tombol simpan sama sekali.
  useEffect(() => {
    if (!hasil) return;
    if (hasil + "\u0000" + kontenHtml === kontenTersimpanRef.current) return;
    const timer = setTimeout(() => { void simpanOtomatis(hasil, kontenHtml); }, 1200);
    return () => clearTimeout(timer);
  }, [hasil, kontenHtml, simpanOtomatis]);

  /* ---------------------------- BANK BERSAMA ---------------------------- */

  // Sebelum menghabiskan token, tawarkan perangkat serupa dari Bank Bersama.
  const mulaiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userUid) { alert("Sesi Anda tidak valid. Silakan login ulang."); return; }
    if (!materi || !fase || !kelas || !mapel) { alert("Mohon lengkapi Fase, Kelas, Mata Pelajaran, dan Materi Spesifik."); return; }

    setBankMemeriksa(true);
    const cocok = await cariBank({ tipe, mapel, materi, topik });
    setBankMemeriksa(false);

    if (cocok.length > 0) {
      setBankHasil(cocok);
      setBankModal(true);
      return;
    }
    await generateSekarang();
  };

  const identitasKu = () => ({
    namaGuru, namaSekolah: kop.namaLembaga, kota: kop.kota, tahunPelajaran,
  });

  const muatDariBank = async (entri: EntriBank) => {
    const konten = terapkanIdentitas(entri.konten, identitasKu());
    setBankModal(false);
    setHasil(konten);
    setDokumenTerakhir(konten);
    setKontenHtml("");
    setDocId("");
    setCatatanGambar([]);
    kontenTersimpanRef.current = "";
    setStatusSimpan("kosong");
    void tandaiDipakai(entri.id);
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 150);
  };

  /* ---------------------------- GENERATE ---------------------------- */

  const generateSekarang = async () => {
    setBankModal(false);
    if (!userUid) return;
    if (aiTokens <= 0) { alert("Sisa Token AI Anda habis."); return; }

    setIsGenerating(true);
    setHasil("");
    setCatatanPerbaikan([]);
    setInfoPerbaikan(null);
    setKontenHtml("");
    setDocId("");
    setCatatanGambar([]);
    setStatusSimpan("kosong");
    kontenTersimpanRef.current = "";
    const startTime = Date.now();

    let sistemPrompt = `Anda adalah Ahli Penyusun Kurikulum Pendidikan Nasional Indonesia. Buatlah dokumen menggunakan format Markdown (tabel, bold, list) yang sangat rapi dan terstruktur secara formal.\n`;
    sistemPrompt += `ATURAN FORMAT JARAK & TABEL MUTLAK:\n`;
    sistemPrompt += `1. Setiap Sub-bab atau Judul Poin WAJIB diberi baris baru (ENTER dua kali) sebelum menuliskan isinya di area teks biasa.\n`;
    sistemPrompt += `2. KHUSUS DI DALAM SEL TABEL: Anda DILARANG KERAS menggunakan ENTER atau karakter \\n. Untuk daftar bernomor atau baris baru di dalam SATU SEL TABEL, WAJIB MENGGUNAKAN tag HTML <br/>.\n`;
    sistemPrompt += `Contoh penulisan di dalam tabel yang benar: 1. Berdoa<br/>2. Apersepsi<br/>3. Motivasi.\n`;
    sistemPrompt += `3. JANGAN membuat kop surat, kepala sekolah, atau kolom tanda tangan — sistem sudah menambahkannya secara otomatis.\n`;
    sistemPrompt += `4. PENOMORAN HIERARKIS WAJIB & KONSISTEN di seluruh dokumen:\n`;
    sistemPrompt += `   - Bagian utama memakai heading "## " dengan huruf kapital berurutan, mis. "## A. INFORMASI UMUM", "## B. KOMPONEN INTI", "## C. LAMPIRAN".\n`;
    sistemPrompt += `   - Sub-bagian memakai heading "### " dengan angka berurutan per bagian, mis. "### 1. Identitas Modul", "### 2. Kompetensi Awal", "### 3. Sarana & Prasarana". JANGAN menulis sub-bagian sebagai teks biasa tanpa nomor.\n`;
    sistemPrompt += `   - Rincian isi memakai daftar Markdown asli: daftar bernomor "1. ", "2. " untuk urutan/langkah, dan "- " untuk poin. Sub-poin diindentasi 3 spasi (di bawah daftar bernomor) atau 2 spasi (di bawah poin "- ").\n`;
    sistemPrompt += `   - JANGAN memakai simbol "•", "➤", atau "a)" sebagai pengganti daftar Markdown, dan jangan menyisipkan paragraf tanpa indentasi di tengah daftar bernomor (agar nomor tidak terputus/ulang dari 1).\n`;

    if (pakaiDiagram) sistemPrompt += `\n${instruksiDiagramSVG(mapel)}\n`;
    if (pakaiIlustrasi) sistemPrompt += `\n${instruksiIlustrasiRaster()}\n`;

    if (isSkTerbaru) {
      sistemPrompt += `PENTING: Rujuk pada regulasi terbaru Kemendikdasmen **SK BSKAP No. 046/H/KR/2025** tentang Capaian Pembelajaran serta **Permendikdasmen No. 13 Tahun 2025** dengan pendekatan Pembelajaran Mendalam (Deep Learning: Berkesadaran/Mindful, Bermakna/Meaningful, Menggembirakan/Joyful) dan **8 Dimensi Profil Lulusan** (Keimanan & Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi).\n`;
    } else if (sumber.includes("BSKAP")) {
      sistemPrompt += `PENTING: Rujuk pada SK BSKAP No. 032/H/KR/2024 tentang Capaian Pembelajaran (CP) Kurikulum Merdeka dan 6 Dimensi Profil Pelajar Pancasila (P5).\n`;
    } else {
      sistemPrompt += `PENTING: Rujuk pada regulasi terbaru Kementerian Agama **KMA No. 1503 Tahun 2025** (penyempurnaan KMA 450/2024) tentang Implementasi Kurikulum Madrasah (RA/MI/MTs/MA/MAK) dengan pendekatan Pembelajaran Mendalam (Deep Learning), penguatan **P5RA** (10 Nilai Rahmatan lil 'Alamin), dan **Kurikulum Berbasis Cinta / Panca Cinta** (Cinta Allah & Rasul-Nya, Cinta Ilmu, Cinta Lingkungan, Cinta Diri & Sesama, Cinta Tanah Air).\n`;
    }

    const labelProfilKarakter = isKemenag
      ? "P5RA & Kurikulum Berbasis Cinta (Panca Cinta)"
      : isSkTerbaru
        ? "Dimensi Profil Lulusan (8 Dimensi)"
        : "Profil Pelajar Pancasila (P5)";

    let topikKirim = `Buatlah dokumen **${tipe}**.\n\n`;
    if (topik.trim()) topikKirim += `Elemen CP / Topik: ${topik.trim()}\n`;
    if (capaianPembelajaran.trim()) topikKirim += `Capaian Pembelajaran (CP) Acuan Guru:\n"""\n${capaianPembelajaran.trim()}\n"""\n\n`;

    if (tipe === "Modul Ajar") {
      topikKirim += `STRUKTUR WAJIB MODUL AJAR:\n`;
      topikKirim += `1. INFORMASI UMUM. Buatlah TABEL Identitas Modul berisi kolom Komponen dan Keterangan dengan data:\n`;
      topikKirim += `   - Penyusun: ${namaGuru || "(Nama Guru Penyusun)"}\n`;
      topikKirim += `   - Satuan Pendidikan / Madrasah: ${kop.namaLembaga || "(Nama Sekolah/Madrasah)"}\n`;
      topikKirim += `   - Tahun Pelajaran: ${tahunPelajaran || "(Tahun Pelajaran)"}\n`;
      topikKirim += `   - Jenjang / Fase / Kelas: ${labelFase[fase] || fase} / ${kelas} (Semester ${semester})\n`;
      topikKirim += `   - Mata Pelajaran: ${mapel}\n`;
      if (topik.trim()) topikKirim += `   - Elemen CP / Topik: ${topik.trim()}\n`;
      topikKirim += `   - Materi Pokok: ${materi}\n`;
      topikKirim += `   - Alokasi Waktu: ${alokasiWaktu || "(Isi alokasi waktu & jumlah pertemuan yang sesuai)"}\n\n`;
      topikKirim += `Lanjutkan Informasi Umum dengan sub-judul: Kompetensi Awal (Asesmen Diagnostik Awal), ${labelProfilKarakter} (${profilPelajar || "Sesuaikan dengan materi"}), Sarana & Prasarana (termasuk pemanfaatan digital), Target Peserta Didik (${targetSiswa}), dan Model/Pendekatan Pembelajaran (${metode || "Pembelajaran Mendalam (Deep Learning)"}).\n`;
      topikKirim += `2. KOMPONEN INTI: Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP) & Kriteria Ketercapaian Tujuan Pembelajaran (KKTP), Pemahaman Bermakna, Pertanyaan Pemantik, TABEL Kegiatan Pembelajaran (kolom: Tahapan | Aktivitas Pembelajaran [mencerminkan prinsip Berkesadaran/Mindful, Bermakna/Meaningful, Menggembirakan/Joyful dengan pengalaman Memahami, Mengaplikasi, Merefleksi] | Alokasi Waktu), Asesmen Pembelajaran (Awal/Diagnostik, Formatif/Proses, Sumatif/Akhir), serta Pengayaan & Remedial.\n`;
      topikKirim += `Peringatan: Pada Tabel Kegiatan Pembelajaran, HANYA gunakan <br/> sebagai pemisah baris di dalam sel!\n`;
      topikKirim += `3. LAMPIRAN (LKPD ringkas, Instrumen & Rubrik Penilaian KKTP, Bahan Bacaan Guru & Peserta Didik, Glosarium, Daftar Pustaka).\n`;
    } else if (tipe === "PROTA") {
      topikKirim += `STRUKTUR WAJIB PROGRAM TAHUNAN (PROTA):\n`;
      topikKirim += `**IDENTITAS PROTA**\n- Satuan Pendidikan: ${kop.namaLembaga || "(Nama Sekolah/Madrasah)"}\n- Mata Pelajaran: ${mapel}\n- Fase / Kelas: ${labelFase[fase] || fase} / ${kelas}\n- Tahun Pelajaran: ${tahunPelajaran || "2026/2027"} (Mencakup Semester Ganjil & Semester Genap)\n- Alokasi Jam Pelajaran: ${jpPerMinggu || "Sesuaikan struktur kurikulum per minggu"}\n\n`;
      topikKirim += `Buatlah: (a) Rekapitulasi Minggu Efektif & Total JP dalam 1 Tahun Pelajaran (Semester Ganjil + Semester Genap + Kokurikuler ${isKemenag ? "P5RA" : "Kokurikuler/P5"}), lalu (b) TABEL Program Tahunan.\n`;
      topikKirim += `Kolom Tabel WAJIB: No | Semester | Elemen CP / Topik | Alur Tujuan Pembelajaran (ATP) & Materi Pokok | Alokasi Waktu (JP) | Keterangan.\n`;
      topikKirim += `Pastikan materi pada Semester Ganjil dan Semester Genap terdistribusi proporsional sesuai fokus materi "${materi}" dan CP fase terkait.\n`;
    } else if (tipe === "PROMES") {
      const bulanGanjil = "Jul 1|Jul 2|Jul 3|Jul 4|Jul 5|Agu 1|Agu 2|Agu 3|Agu 4|Agu 5|Sep 1|Sep 2|Sep 3|Sep 4|Sep 5|Okt 1|Okt 2|Okt 3|Okt 4|Okt 5|Nov 1|Nov 2|Nov 3|Nov 4|Nov 5|Des 1|Des 2|Des 3|Des 4|Des 5";
      const bulanGenap = "Jan 1|Jan 2|Jan 3|Jan 4|Jan 5|Feb 1|Feb 2|Feb 3|Feb 4|Feb 5|Mar 1|Mar 2|Mar 3|Mar 4|Mar 5|Apr 1|Apr 2|Apr 3|Apr 4|Apr 5|Mei 1|Mei 2|Mei 3|Mei 4|Mei 5|Jun 1|Jun 2|Jun 3|Jun 4|Jun 5";
      const kalender = semester === "Ganjil" ? bulanGanjil : bulanGenap;
      topikKirim += `STRUKTUR WAJIB PROGRAM SEMESTER (PROMES):\n`;
      topikKirim += `**IDENTITAS PROMES**\n- Mata Pelajaran: ${mapel} | Fase / Kelas: ${labelFase[fase] || fase} / ${kelas}\n- Tahun Pelajaran: ${tahunPelajaran || "2026/2027"} | Semester: ${semester}\n- Alokasi JP/Minggu: ${jpPerMinggu || "Sesuaikan struktur kurikulum"} | Target Pekan Efektif: ${pekanEfektif || "18 Minggu Efektif"}\n\n`;
      topikKirim += `Buatlah ringkasan perhitungan pekan efektif vs pekan tidak efektif (MPLS/PTS/PAS/SAS/Libur), lalu Judul "MATRIKS PROGRAM SEMESTER (${semester.toUpperCase()})", dan TABEL Matriks.\n`;
      topikKirim += `Kolom Tabel WAJIB PERSIS: No | ATP / Materi Pokok | Sub-Materi / Pertemuan | JP | ${kalender}\n`;
      topikKirim += `Isi sel matriks dengan tanda centang (✓) pada minggu efektif sesuai pembagian JP.\n`;
    } else {
      topikKirim += `**IDENTITAS DOKUMEN**\n- Satuan Pendidikan: ${kop.namaLembaga || "(Nama Sekolah/Madrasah)"}\n- Mata Pelajaran: ${mapel}\n- Fase / Kelas: ${labelFase[fase] || fase} / ${kelas}\n- Tahun Pelajaran: ${tahunPelajaran || "2026/2027"} (Semester ${semester})\n- Materi Pokok: ${materi}\n`;
      if (alokasiWaktu.trim()) topikKirim += `- Alokasi Waktu: ${alokasiWaktu.trim()}\n`;
      topikKirim += `\n`;
      if (tipe === "RPP") {
        topikKirim += `STRUKTUR WAJIB RPP (Permendikbudristek 16/2022 & Pendekatan Pembelajaran Mendalam):\n1. Identitas & Target Peserta Didik (${targetSiswa})\n2. Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP), KKTP, serta penguatan ${labelProfilKarakter} (${profilPelajar || "Sesuaikan"})\n3. Tabel Langkah Pembelajaran (kolom: Tahap [Pendahuluan, Inti ${metode ? `(${metode})` : "(Mindful, Meaningful, Joyful)"}, Penutup & Refleksi] | Deskripsi Kegiatan Guru & Peserta Didik | Alokasi Waktu)\n4. Asesmen Pembelajaran (Diagnostik Awal, Formatif Proses, Sumatif Akhir + Rubrik Penilaian ringkas).\n`;
      } else if (tipe === "ATP") {
        topikKirim += `STRUKTUR WAJIB ALUR TUJUAN PEMBELAJARAN (ATP):\nAlokasi Referensi: ${jpPerMinggu || "Sesuaikan JP/Minggu"}.\nBuatlah TABEL Alur Tujuan Pembelajaran dengan kolom: No | Elemen CP | Capaian Pembelajaran (Ringkas) | Kode & Rumusan Tujuan Pembelajaran (TP) | Ruang Lingkup Materi | Alokasi Waktu (JP) | ${labelProfilKarakter} | Rencana Asesmen.\n`;
      } else if (tipe === "LKPD") {
        topikKirim += `STRUKTUR WAJIB LKPD:\nJudul LKPD, Identitas Peserta Didik (Nama, Kelas, Kelompok, Tanggal — sediakan titik-titik isian), Petunjuk Belajar, Tujuan Pembelajaran, Alat & Bahan, Langkah Kerja / Eksplorasi (Sistematis), TABEL Pengamatan/Aktivitas (No | Aspek | Hasil Pengamatan [Biarkan Kosong]), Pertanyaan Analisis (HOTS), Refleksi & Kesimpulan, serta Kolom Nilai/Paraf Guru.\n`;
        if (pakaiDiagram) topikKirim += `LKPD ini WAJIB memuat minimal satu diagram SVG yang harus diamati atau dilengkapi peserta didik.\n`;
      } else if (tipe === "Bahan Bacaan Siswa") {
        topikKirim += `STRUKTUR WAJIB:\nJudul Materi, Tujuan Pembelajaran, Peta Konsep (Bulleted List), Uraian Materi Kontekstual (mendukung pemahaman mendalam & contoh nyata), Rangkuman, Glosarium Singkat, dan Latihan Mandiri / Refleksi.\n`;
      } else if (tipe === "Rubrik Penilaian") {
        topikKirim += `STRUKTUR WAJIB RUBRIK PENILAIAN (KKTP):\nIdentitas Tugas/Asesmen & Kriteria Ketercapaian Tujuan Pembelajaran (KKTP), lalu TABEL Rubrik Penilaian 4 Skala dengan kolom: Aspek / Kriteria Penilaian | Skor 4 (Mahir / Sangat Berkembang) | Skor 3 (Cakap / Berkembang Sesuai Harapan) | Skor 2 (Layak / Mulai Berkembang) | Skor 1 (Perlu Bimbingan), diikuti Pedoman Penskoran & Tindak Lanjut (Remedial/Pengayaan).\n`;
      }
    }

    if (gunakanKonteks && dokumenTerakhir) {
      topikKirim += `\n\n[KONTEKS SINKRONISASI]:\nSelaraskan materi pada dokumen ini dengan referensi berikut:\n"""\n${dokumenTerakhir.substring(0, 2000)}\n"""\n`;
    }

    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          model: "gemini-2.5-pro",
          messages: [{ role: "system", content: sistemPrompt }, { role: "user", content: topikKirim }],
        }),
      });
      const data = await response.json();

      if (!data.choices?.length) throw new Error(data.error || "Respons AI kosong atau API Key belum diset.");

      let konten = data.choices[0].message.content as string;
      const tokenUsed = data.usage?.total_tokens || 0;

      setHasil(konten);
      setDokumenTerakhir(konten);

      if (tokenUsed > 0) {
        await addDoc(collection(db, "ai_logs"), {
          aksi: `Generate ${tipe}`, pengguna: userName, role: "guru", status: "Sukses",
          latensi: Date.now() - startTime, tokenDipakai: tokenUsed, timestamp: serverTimestamp(),
        });
      }

      // Ilustrasi raster dibuat setelah teks selesai agar guru tidak menunggu dua kali.
      if (pakaiIlustrasi && hitungPenandaGambar(konten).length > 0) {
        const hasilGambar = await lengkapiGambarRaster(konten, {
          mapel, jenjang: `${fase} / ${kelas}`,
          onProgres: (p) => setProgresGambar(p),
        });
        setProgresGambar(null);
        setHasil(hasilGambar.konten);
        setDokumenTerakhir(hasilGambar.konten);
        konten = hasilGambar.konten;
        if (hasilGambar.pesanGagal.length) setCatatanGambar(hasilGambar.pesanGagal);
      }

      // Sumbangkan ke Bank Bersama (identitas dibuang) agar guru lain hemat token.
      void kontribusiBank({
        tipe, mapel, fase, kelas, topik, materi, konten, identitas: identitasKu(),
      });
    } catch (error: any) {
      alert("Gagal memproses AI: " + error.message);
    } finally {
      setIsGenerating(false);
      setProgresGambar(null);
    }
  };

  /* ------------------------ PERBAIKI FILE GURU ------------------------ */

  const mulaiPerbaikan = () => {
    setIsGenerating(true);
    setHasil("");
    setKontenHtml("");
    setDocId("");
    setCatatanGambar([]);
    setCatatanPerbaikan([]);
    setInfoPerbaikan(null);
    setStatusSimpan("kosong");
    kontenTersimpanRef.current = "";
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 150);
  };

  const selesaiPerbaikan = (h: HasilPerbaikan) => {
    // Judul koleksi diambil dari nama berkas bila materi belum diisi.
    setMateri((prev) => prev || h.judul);
    setTipe(h.tipe);
    setHasil(h.konten);
    setDokumenTerakhir(h.konten);
    setCatatanPerbaikan(h.catatan);
    setInfoPerbaikan({ judul: h.judul, token: h.tokenDipakai });
    setIsGenerating(false);
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 150);
  };

  const gagalPerbaikan = () => setIsGenerating(false);

  const handleOpenRiwayat = (riwayat: any) => {
    setTipe(riwayat.tipe || "Modul Ajar");
    setTopik(riwayat.topik || "");
    setMateri(riwayat.materi || "");
    setMapel(riwayat.mapel || "");
    setFase(riwayat.fase || "");
    setKelas(riwayat.kelas || "");
    setHasil(riwayat.konten || "");
    setCatatanPerbaikan([]);
    setInfoPerbaikan(null);
    setKontenHtml(riwayat.kontenHtml || "");
    setDocId(riwayat.id);
    setDokumenTerakhir(riwayat.konten || "");
    kontenTersimpanRef.current = (riwayat.konten || "") + "\u0000" + (riwayat.kontenHtml || "");
    setStatusSimpan("tersimpan");
    setShowKoleksi(false);
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 100);
  };

  const hapusRiwayat = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Yakin ingin menghapus dokumen ini dari koleksi?")) return;
    await deleteDoc(doc(db, "modul_ajar", id));
    void tandaiDihapusGuru("modul_ajar", id);
    if (docId === id) {
      setHasil(""); setKontenHtml(""); setDocId(""); kontenTersimpanRef.current = ""; setStatusSimpan("kosong");
    }
  };

  /* ----------------------------- EKSPOR ----------------------------- */

  const handleExportToGoogle = async (type: "Docs" | "Sheets") => {
    if (!pdfRef.current) return;
    setIsExportingGoogle(true);
    setGoogleExportType(type);
    try {
      const formattedHtml = `<div style="font-family: 'Times New Roman', serif; font-size: 12pt; line-height: 1.5;">${pdfRef.current.innerHTML}</div>`;
      const blobHtml = new Blob([formattedHtml], { type: "text/html" });
      await navigator.clipboard.write([new window.ClipboardItem({ "text/html": blobHtml })]);
      setTimeout(() => {
        setIsExportingGoogle(false);
        setGoogleExportType(null);
        alert(`✅ BERHASIL!\n\nFormat dokumen telah tersalin ke memori perangkat.\nSilakan tekan CTRL + V pada lembar kosong Google ${type}.`);
        window.open(type === "Docs" ? "https://docs.new" : "https://sheets.new", "_blank");
      }, 1500);
    } catch {
      setIsExportingGoogle(false);
      setGoogleExportType(null);
      alert("Browser Anda tidak mendukung penyalinan otomatis. Gunakan tombol 'Word'.");
    }
  };

  const handleDownloadExcel = () => {
    if (!pdfRef.current) return;
    const html = pdfRef.current.innerHTML.replace(/class="markdown-body"/g, "");
    const excelTemplate = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid black;padding:5px;vertical-align:top}th{background-color:#f2f2f2;font-weight:bold;text-align:center}.header-table td,.header-table th{border:none!important;font-weight:bold}.sig-table td,.sig-table th{border:none!important}</style></head><body>${html}</body></html>`;
    const url = URL.createObjectURL(new Blob([excelTemplate], { type: "application/vnd.ms-excel" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tipe}_${mapel || "Dokumen"}.xls`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadWord = () => {
    if (!pdfRef.current) return;
    const printNode = pdfRef.current.cloneNode(true) as HTMLElement;

    printNode.querySelectorAll("table").forEach((table) => {
      if (table.classList.contains("sig-table") || table.classList.contains("header-table")) return;
      table.querySelectorAll("th").forEach((th) => {
        const text = th.innerText.trim().toLowerCase();
        if (text === "no" || text === "no.") th.style.width = "3%";
        else if (/tema|materi|tujuan|elemen|capaian/.test(text)) th.style.width = "25%";
        else if (/skor|nilai/.test(text)) th.style.width = "15%";
      });
    });

    const printHtml = printNode.innerHTML.replace(/class="markdown-body"/g, "");
    const cssOrientation = `@page WordSection1 { size: ${isLandscape ? "841.9pt 595.3pt" : "595.3pt 841.9pt"}; mso-page-orientation: ${isLandscape ? "landscape" : "portrait"}; margin: 2.54cm; } div.WordSection1 { page: WordSection1; }`;
    const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Dokumen</title><style>${cssOrientation} body,p,li,td,th,h1,h2,h3,h4,div{font-family:'Times New Roman',serif!important;font-size:11pt!important;color:black!important;line-height:1.5;text-align:justify}h1{font-size:14pt!important;font-weight:bold!important;margin-bottom:12pt;text-align:center;text-transform:uppercase}h2,h3{font-size:12pt!important;font-weight:bold!important;margin-top:12pt;margin-bottom:6pt;text-align:left}table{width:100%;border-collapse:collapse;margin-top:10pt;margin-bottom:15pt;border:1pt solid black!important;word-wrap:break-word}table.promes-table{font-size:8pt!important}table.promes-table th,table.promes-table td{padding:2pt!important}td,th{border:1pt solid black!important;padding:4pt 8pt;vertical-align:top;text-align:left}th{background-color:#f2f2f2;font-weight:bold!important;text-align:center}p{margin-bottom:10pt}li{margin-bottom:6pt;text-align:justify}ul{list-style-type:disc}ul ul{list-style-type:circle}ul ul ul{list-style-type:square}ol{list-style-type:decimal}ol ol,ul ol{list-style-type:lower-alpha}ol ol ol{list-style-type:lower-roman}li{display:list-item}h4,h5,h6{font-weight:bold}img{max-width:320px;height:auto;display:block;margin:10pt auto}svg{max-width:100%;height:auto}.kop-surat table,.kop-surat td,.header-table,.header-table td,.header-table th{border:none!important;padding:2pt!important}.sig-table,.sig-table td,.sig-table th,.sig-table tr{border:none!important}.teks-arab{font-family:'LPMQ Isep Misbah','LPMQ IsepMisbah','Naskhi','Noto Naskh Arabic','Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}.teks-arab-blok{display:block;direction:rtl;text-align:justify!important;text-align-last:right;margin:4pt 0}</style></head><body><div class="WordSection1">${printHtml}</div></body></html>`;
    const a = document.createElement("a");
    document.body.appendChild(a);
    a.href = "data:application/vnd.ms-word;charset=utf-8," + encodeURIComponent(header);
    a.download = `${tipe}_${mapel || "Dokumen"}.doc`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintPDF = () => {
    if (!pdfRef.current) return;
    const printContent = pdfRef.current.innerHTML;
    const iframe = document.createElement("iframe");
    iframe.style.position = "absolute";
    iframe.style.top = "-9999px";
    iframe.style.left = "-9999px";
    iframe.style.width = isLandscape ? "297mm" : "210mm";
    iframe.style.height = "100vh";
    document.body.appendChild(iframe);
    iframe.contentWindow?.document.open();
    iframe.contentWindow?.document.write(`<html><head><title>Cetak PDF</title><style>@page{size:A4 ${isLandscape ? "landscape" : "portrait"};margin:1.5cm}body{font-family:'Times New Roman',serif!important;font-size:11pt!important;line-height:1.5!important;color:#000;text-align:justify}h1{text-align:center;font-size:14pt;margin-bottom:1.5rem;font-weight:bold;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-top:1rem;margin-bottom:1.5rem;border:1pt solid #000;word-wrap:break-word}table.promes-table{font-size:9px!important}table.promes-table th,table.promes-table td{padding:4px!important}th,td{border:1pt solid #000;padding:6px 8px;text-align:left;vertical-align:top}th{background-color:#f1f5f9;font-weight:bold;text-align:center}tr{page-break-inside:avoid}h2,h3,h4{page-break-after:avoid;margin-top:1rem;margin-bottom:.5rem;font-weight:bold;text-align:left}ul,ol{margin-left:20px;margin-bottom:10px}li{margin-bottom:6px;text-align:justify}ul{list-style-type:disc}ul ul{list-style-type:circle}ul ul ul{list-style-type:square}ol{list-style-type:decimal}ol ol,ul ol{list-style-type:lower-alpha}ol ol ol{list-style-type:lower-roman}li{display:list-item}h4,h5,h6{font-weight:bold}p{margin-bottom:10px}img{max-width:320px;height:auto;display:block;margin:10px auto;page-break-inside:avoid}svg{max-width:100%;height:auto;page-break-inside:avoid}.kop-surat table,.kop-surat td,.header-table td,.header-table th{border:none!important;padding:4px}.sig-table,.sig-table td,.sig-table th,.sig-table tr{border:none!important;padding:4px;vertical-align:top}.teks-arab{font-family:'LPMQ Isep Misbah','LPMQ IsepMisbah','Naskhi','Noto Naskh Arabic','Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}.teks-arab-blok{display:block;direction:rtl;text-align:justify!important;text-align-last:right;margin:4pt 0}</style></head><body>${printContent}</body></html>`);
    iframe.contentWindow?.document.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 500);
  };

  const sanitasiHasil = formatMatematikaDanArab(bersihkanSvg(hasil));
  const judulDokumenCetak = isLandscape
    ? `PROGRAM ${tipe === "PROMES" ? "SEMESTER" : "TAHUNAN"}`
    : tipe.toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full max-w-6xl mx-auto space-y-4 md:space-y-5 pb-4"
    >
      <AnimatePresence>
        {isExportingGoogle && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-white/85 backdrop-blur-sm p-4">
            <div className="flex flex-col items-center text-center p-6 sm:p-8 bg-bg shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] rounded-[22px] border border-line/80 max-w-sm">
              <div className="w-16 h-16 relative flex items-center justify-center mb-4">
                <Loader2 size={44} className={`${googleExportType === "Docs" ? "text-role-blue-ink" : "text-primary"} animate-spin absolute`} />
                <Cloud size={20} className={googleExportType === "Docs" ? "text-role-blue-ink" : "text-primary"} />
              </div>
              <h3 className={`font-bold text-base sm:text-lg text-ink`}>Menyiapkan Format Dokumen</h3>
              <p className="text-xs text-text-2 mt-2">Menyalin tabel dan struktur teks ke memori perangkat.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PageHeader
        judul={"Generator Perangkat Ajar"}
        deskripsi={<>Modul Ajar, RPP, LKPD, dan dokumen pedagogi lain. Soal & kisi-kisi ada di menu Asesmen.</>}
        aksi={
          <>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            onClick={() => setShowKoleksi(true)}
            className="flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-2 bg-bg border border-line-strong text-ink hover:bg-mint/50 px-3.5 rounded-[14px] text-xs font-bold transition-colors hover:border-primary/60"
          >
            <History size={14} /> Koleksi
          </button>
          <div className="flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-2 bg-gold-soft border border-gold/40 text-gold-ink px-3.5 rounded-xl text-xs font-bold ">
            <Coins size={14} className="text-gold-ink" /> {aiTokens.toLocaleString("id-ID")}
          </div>
        </div>
          </>
        }
      />

      {/* STATUS KOP LEMBAGA */}
      <StatusKop kop={kop} npsn={npsnGuru} lembagaDitemukan={lembagaDitemukan} />

      {/* KOLEKSI */}
      <AnimatePresence>
        {showKoleksi && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-sm sm:p-4">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-bg w-full sm:max-w-2xl rounded-t-[26px] sm:rounded-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] flex flex-col max-h-[85dvh] overflow-hidden"
            >
              <div className="flex justify-between items-center p-4 sm:p-5 border-b border-line bg-bg-soft">
                <h3 className="text-sm sm:text-base font-bold text-ink flex items-center gap-2">
                  <History size={17} className="text-role-blue-ink" /> Koleksi Dokumen Saya
                </h3>
                <button onClick={() => setShowKoleksi(false)} aria-label="Tutup" className="text-text-2 hover:text-danger bg-bg p-2 rounded-lg border border-line">
                  <X size={16} />
                </button>
              </div>
              <div className="p-4 sm:p-5 overflow-y-auto custom-scrollbar flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {riwayatModul.length > 0 ? (
                    riwayatModul.map((riwayat) => (
                      <div
                        key={riwayat.id}
                        onClick={() => handleOpenRiwayat(riwayat)}
                        className={`flex flex-col p-3.5 rounded-xl border transition-all cursor-pointer ${
                          docId === riwayat.id ? "bg-role-blue-bg border-line-strong" : "bg-bg border-line hover:border-line-strong"
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2 mb-2">
                          <span className="text-[10px] font-bold text-text-2 bg-bg-soft px-2 py-0.5 rounded border border-line truncate">{riwayat.tipe}</span>
                          <button onClick={(e) => hapusRiwayat(e, riwayat.id)} aria-label="Hapus dokumen" className="text-text-2 hover:text-danger p-1 shrink-0">
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <span className="font-bold text-ink text-[13px] leading-snug line-clamp-2">{riwayat.materi || riwayat.topik || "Dokumen Tanpa Judul"}</span>
                        <span className="text-[11px] text-text-2 mt-2.5 border-t border-line pt-2 truncate">{riwayat.mapel} • {riwayat.kelas}</span>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-full text-center py-12">
                      <FileText size={36} className="mx-auto text-text-2 mb-3" />
                      <p className="text-sm text-text-2 font-medium">Belum ada dokumen tersimpan.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PENGALIH MODE */}
      <div role="tablist" aria-label="Mode generator" className="grid grid-cols-2 gap-1.5 p-1.5 rounded-[20px] bg-white/70 border border-line/80">
        {([
          { id: "baru", label: "Buat Baru", ket: "Susun dokumen dari parameter", ikon: FilePlus2 },
          { id: "perbaiki", label: "Perbaiki File Saya", ket: "Unggah file, AI yang memperbaiki", ikon: Sparkles },
        ] as const).map((m) => {
          const aktif = mode === m.id;
          const Ikon = m.ikon;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={aktif}
              disabled={isGenerating}
              onClick={() => setMode(m.id)}
              className={`min-h-[56px] px-3 sm:px-4 rounded-[15px] flex items-center justify-center sm:justify-start gap-3 text-left transition-colors cursor-pointer disabled:cursor-not-allowed ${
                aktif ? "bg-primary text-white shadow-[0_8px_18px_-10px_rgba(43,122,75,0.8)]" : "text-text-2 hover:bg-mint/60"
              }`}
            >
              <Ikon size={20} strokeWidth={2.2} className="shrink-0" />
              <span className="min-w-0">
                <span className="block text-[14px] sm:text-[15px] font-extrabold leading-tight">{m.label}</span>
                <span className={`hidden sm:block text-[12.5px] leading-tight mt-0.5 ${aktif ? "text-white/80" : "text-text-2"}`}>{m.ket}</span>
              </span>
            </button>
          );
        })}
      </div>

      {mode === "perbaiki" && (
        <PerbaikiFileAI
          sumber={sumber}
          onSumber={setSumber}
          tipe={tipe}
          onTipe={setTipe}
          opsiTipe={opsiTipeDokumen}
          mapel={mapel}
          onMapel={setMapel}
          aiTokens={aiTokens}
          sibuk={isGenerating}
          onMulai={mulaiPerbaikan}
          onSelesai={selesaiPerbaikan}
          onGagal={gagalPerbaikan}
        />
      )}

      {/* FORM PARAMETER */}
      {mode === "baru" && (
      <section className="bg-bg rounded-[22px] border border-line/80 overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line bg-bg-soft flex items-center gap-2">
          <Settings size={17} className="text-text-2" />
          <h2 className={`text-sm font-bold text-ink uppercase tracking-wide`}>Parameter Dokumen</h2>
        </div>

        <form onSubmit={mulaiGenerate} className="p-4 sm:p-5 md:p-6 space-y-5 md:space-y-6">
          {/* Jenis dokumen */}
          <div>
            <label className="block text-[11px] font-bold text-text-2 uppercase tracking-widest mb-2.5">1. Jenis Dokumen</label>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible">
              {opsiTipeDokumen.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setTipe(item)}
                  className={`shrink-0 min-h-[40px] py-2 px-3.5 text-xs font-bold rounded-xl transition-colors border ${
                    tipe === item ? "bg-ink text-white border-ink" : "bg-bg text-text-2 border-line-strong hover:border-line-strong"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
            {/* Kurikulum & materi */}
            <div className="bg-bg-soft p-4 sm:p-5 rounded-xl border border-line space-y-4">
              <p className="text-[11px] font-bold text-text-2 uppercase tracking-widest border-b border-line pb-2">
                2. Kurikulum & Materi
              </p>

              <Bidang label="Standar Kurikulum">
                <select value={sumber} onChange={(e) => { setSumber(e.target.value); setProfilPelajar(""); }} className={kelasInput}>
                  <option value="Kemendikdasmen (SK BSKAP 046/H/KR/2025)">Kemendikdasmen — Pembelajaran Mendalam (SK BSKAP 046/H/KR/2025)</option>
                  <option value="Kemendikdasmen (SK BSKAP 32/2024)">Kemendikdasmen — Kurikulum Merdeka (SK BSKAP 032/H/KR/2024)</option>
                  <option value="Kementerian Agama (KMA 1503/2025)">Kementerian Agama — Madrasah (KMA 1503/2025: P5RA & KBC)</option>
                </select>
              </Bidang>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Bidang label="Fase / Jenjang">
                  <select value={fase} onChange={(e) => { setFase(e.target.value); setKelas(""); }} required className={kelasInput}>
                    <option value="">Pilih Fase</option>
                    {Object.keys(opsiKelas).map((f) => <option key={f} value={f}>{labelFase[f] || f}</option>)}
                  </select>
                </Bidang>
                <Bidang label="Kelas / Kelompok">
                  <select value={kelas} onChange={(e) => setKelas(e.target.value)} disabled={!fase} required className={`${kelasInput} disabled:bg-bg-soft disabled:text-text-2`}>
                    <option value="">Pilih Kelas</option>
                    {fase && opsiKelas[fase]?.map((k) => <option key={k} value={k}>{k}</option>)}
                  </select>
                </Bidang>
              </div>

              <Bidang label="Mata Pelajaran">
                <input type="text" value={mapel} onChange={(e) => setMapel(e.target.value)} placeholder="Cth: Matematika / IPAS / Fikih / Akidah Akhlak" required className={kelasInput} />
              </Bidang>
              <Bidang label="Elemen CP / Topik (opsional)">
                <input type="text" value={topik} onChange={(e) => setTopik(e.target.value)} placeholder="Cth: Bilangan / Fikih Ibadah / Pemahaman Konsep" className={kelasInput} />
              </Bidang>
              <Bidang label="Capaian Pembelajaran (CP) Acuan (opsional)">
                <textarea
                  rows={2}
                  value={capaianPembelajaran}
                  onChange={(e) => setCapaianPembelajaran(e.target.value)}
                  placeholder="Tempel rumusan CP resmi jika ada, atau kosongkan agar dirujuk otomatis sesuai SK BSKAP / KMA..."
                  className="w-full px-3 py-2 bg-bg border border-line-strong rounded-xl text-[12.5px] font-medium text-ink outline-none focus:border-ink transition-colors resize-y"
                />
              </Bidang>
              <Bidang label="Materi Pokok / Tujuan Pembelajaran">
                <input type="text" value={materi} onChange={(e) => setMateri(e.target.value)} placeholder="Cth: Luas dan Keliling Segitiga / Thaharah dan Wudhu" required className={kelasInput} />
              </Bidang>
            </div>

            {/* Identitas & gambar */}
            <div className="flex flex-col gap-4 md:gap-5">
              <div className="bg-bg-soft p-4 sm:p-5 rounded-xl border border-line space-y-4">
                <p className="text-[11px] font-bold text-text-2 uppercase tracking-widest border-b border-line pb-2">
                  3. Identitas Penyusun
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Bidang label="Nama Guru">
                    <input type="text" value={namaGuru} onChange={(e) => setNamaGuru(e.target.value)} className={kelasInput} />
                  </Bidang>
                  <Bidang label="NIP / NUPTK / NPK">
                    <input type="text" value={nipGuru} onChange={(e) => setNipGuru(e.target.value)} placeholder="Opsional jika belum ada" className={`${kelasInput} font-mono`} />
                  </Bidang>
                  <Bidang label="Tahun Pelajaran">
                    <input type="text" value={tahunPelajaran} onChange={(e) => setTahunPelajaran(e.target.value)} placeholder="2026/2027" className={kelasInput} />
                  </Bidang>
                  <Bidang label="Semester">
                    {tipe === "PROTA" ? (
                      <div className={`${kelasInput} flex items-center bg-bg-soft text-text-2 text-xs`}>
                        1 Tahun Penuh (Ganjil &amp; Genap)
                      </div>
                    ) : (
                      <select value={semester} onChange={(e) => setSemester(e.target.value)} className={kelasInput}>
                        <option value="Ganjil">Ganjil</option>
                        <option value="Genap">Genap</option>
                      </select>
                    )}
                  </Bidang>
                </div>
                <p className="text-[11px] text-text-2 leading-relaxed">
                  Nama sekolah/madrasah, kepala lembaga, dan kota penandatanganan diambil otomatis dari Kop Lembaga.
                </p>
              </div>

              {/* Gambar & diagram */}
              <div className="bg-role-blue-bg p-4 sm:p-5 rounded-xl border border-line-strong space-y-3">
                <p className="text-[11px] font-bold text-role-blue-ink uppercase tracking-widest border-b border-line-strong pb-2 flex items-center gap-1.5">
                  <ImageIcon size={13} /> 4. Gambar & Diagram
                </p>

                <SaklarOpsi
                  aktif={pakaiDiagram}
                  onUbah={setPakaiDiagram}
                  ikon={Shapes}
                  judul="Diagram presisi (SVG)"
                  keterangan="Bangun datar/ruang, garis bilangan, bidang koordinat, grafik. Tajam saat dicetak."
                  disarankan={mapelPerluDiagram}
                />
                <SaklarOpsi
                  aktif={pakaiIlustrasi}
                  onUbah={setPakaiIlustrasi}
                  ikon={ImageIcon}
                  judul="Ilustrasi kontekstual (AI)"
                  keterangan="Gambar situasi nyata pendukung soal cerita. Memakai token tambahan per gambar."
                />
              </div>

              <AnimatePresence mode="popLayout">
                {(tipe === "Modul Ajar" || tipe === "RPP") && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 sm:p-5 bg-mint border border-primary/30 rounded-xl space-y-3 overflow-hidden"
                  >
                    <p className="text-[11px] font-bold text-brand uppercase tracking-widest border-b border-primary/30 pb-2">5. Pengaturan Pembelajaran</p>
                    <Bidang label="Model / Pendekatan Pembelajaran">
                      <select value={metode} onChange={(e) => setMetode(e.target.value)} className={kelasInput}>
                        <option value="">Rekomendasi AI (Pembelajaran Mendalam)</option>
                        <option value="Pembelajaran Mendalam (Deep Learning: Mindful, Meaningful, Joyful)">Pembelajaran Mendalam (Deep Learning)</option>
                        <option value="Problem Based Learning (PBL)">Problem Based Learning (PBL)</option>
                        <option value="Project Based Learning (PjBL)">Project Based Learning (PjBL)</option>
                        <option value="Inquiry Learning">Inquiry Learning</option>
                        <option value="Discovery Learning">Discovery Learning</option>
                        <option value="Pembelajaran Berdiferensiasi">Pembelajaran Berdiferensiasi</option>
                        <option value="Teaching at the Right Level (TaRL)">Teaching at the Right Level (TaRL)</option>
                        <option value="Cooperative Learning">Cooperative Learning</option>
                      </select>
                    </Bidang>
                    <Bidang label={isKemenag ? "Fokus Nilai P5RA & Panca Cinta" : isSkTerbaru ? "Fokus 8 Dimensi Profil Lulusan" : "Fokus Dimensi P5"}>
                      <select value={profilPelajar} onChange={(e) => setProfilPelajar(e.target.value)} className={kelasInput}>
                        <option value="">Pilih Fokus (opsional)</option>
                        {daftarKarakter.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    </Bidang>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Bidang label="Target Peserta Didik">
                        <select value={targetSiswa} onChange={(e) => setTargetSiswa(e.target.value)} className={kelasInput}>
                          <option value="Peserta Didik Reguler (Umum)">Reguler / Umum</option>
                          <option value="Berdiferensiasi (Reguler, Kesulitan Belajar, Berpencapaian Tinggi)">Berdiferensiasi (3 Tingkat)</option>
                          <option value="Pendidikan Inklusif">Pendidikan Inklusif</option>
                        </select>
                      </Bidang>
                      <Bidang label="Alokasi Waktu">
                        <input type="text" value={alokasiWaktu} onChange={(e) => setAlokasiWaktu(e.target.value)} placeholder="Cth: 2 JP × 45 Menit (1 Pertemuan)" className={kelasInput} />
                      </Bidang>
                    </div>
                  </motion.div>
                )}

                {(tipe === "PROMES" || tipe === "PROTA" || tipe === "ATP") && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 sm:p-5 bg-mint border border-primary/30 rounded-xl space-y-3 overflow-hidden"
                  >
                    <p className="text-[11px] font-bold text-brand uppercase tracking-widest border-b border-primary/30 pb-2 flex items-center gap-1.5">
                      <CalendarDays size={13} /> 5. Pengaturan Kaldik &amp; Alokasi JP
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Bidang label="Alokasi JP per Minggu">
                        <input
                          type="text"
                          value={jpPerMinggu}
                          onChange={(e) => setJpPerMinggu(e.target.value)}
                          placeholder="Cth: 4 JP / Minggu"
                          className={kelasInput}
                        />
                      </Bidang>
                      {tipe === "PROMES" && (
                        <Bidang label="Target Pekan Efektif">
                          <input
                            type="text"
                            value={pekanEfektif}
                            onChange={(e) => setPekanEfektif(e.target.value)}
                            placeholder="Cth: 18 Minggu Efektif"
                            className={kelasInput}
                          />
                        </Bidang>
                      )}
                    </div>
                    <p className="text-[11px] text-text-2 leading-relaxed">
                      {tipe === "PROTA"
                        ? "Disusun untuk 1 Tahun Pelajaran penuh (Semester Ganjil + Genap) beserta rekapitulasi jam efektif & kokurikuler."
                        : tipe === "PROMES"
                          ? "Matriks distribusi minggu efektif per semester disusun otomatis dalam orientasi lanskap."
                          : "Alur Tujuan Pembelajaran diurutkan secara logis per elemen CP dalam tabel lanskap."}
                    </p>
                  </motion.div>
                )}

                {(tipe === "LKPD" || tipe === "Rubrik Penilaian" || tipe === "Bahan Bacaan Siswa") && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-4 sm:p-5 bg-mint border border-primary/30 rounded-xl space-y-3 overflow-hidden"
                  >
                    <p className="text-[11px] font-bold text-brand uppercase tracking-widest border-b border-primary/30 pb-2">
                      5. Pengaturan Tambahan ({tipe})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Bidang label="Alokasi Waktu (opsional)">
                        <input
                          type="text"
                          value={alokasiWaktu}
                          onChange={(e) => setAlokasiWaktu(e.target.value)}
                          placeholder="Cth: 1 × 45 Menit"
                          className={kelasInput}
                        />
                      </Bidang>
                      <Bidang label={isKemenag ? "Nilai P5RA / Panca Cinta" : isSkTerbaru ? "Dimensi Profil Lulusan" : "Dimensi P5"}>
                        <select value={profilPelajar} onChange={(e) => setProfilPelajar(e.target.value)} className={kelasInput}>
                          <option value="">Sesuaikan Otomatis</option>
                          {daftarKarakter.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                      </Bidang>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {dokumenTerakhir && (
            <label className="flex items-start gap-3 p-4 bg-bg-soft rounded-xl border border-line cursor-pointer hover:bg-bg-soft transition-colors">
              <input type="checkbox" checked={gunakanKonteks} onChange={(e) => setGunakanKonteks(e.target.checked)} className="mt-0.5 w-5 h-5 text-ink rounded border-line-strong cursor-pointer" />
              <div>
                <p className="text-[13px] font-bold text-ink flex items-center gap-2"><Link2 size={15} /> Selaraskan dengan Dokumen Sebelumnya</p>
                <p className="text-[11px] text-text-2 mt-1 leading-relaxed">Agar materi nyambung dengan dokumen yang baru saja dibuat.</p>
              </div>
            </label>
          )}

          <button
            type="submit"
            disabled={isGenerating || bankMemeriksa}
            className={`w-full min-h-[52px] rounded-xl text-sm font-black tracking-wider uppercase text-white transition-colors shadow-md flex items-center justify-center gap-2 active:scale-[0.98] ${
              isGenerating || bankMemeriksa ? "bg-text-2 cursor-not-allowed" : "bg-ink hover:bg-ink"
            }`}
          >
            {bankMemeriksa ? <><Loader2 size={20} className="animate-spin" /> Memeriksa Bank Bersama...</>
              : isGenerating ? <><Loader2 size={20} className="animate-spin" /> Menyusun Dokumen...</>
              : <><Bot size={20} /> Generate Dokumen AI</>}
          </button>
          <p className="text-[11px] text-text-2 text-center flex items-center justify-center gap-1.5">
            <Library size={12} /> Sistem memeriksa Bank Bersama dulu — jika ada yang cocok, Anda bisa memuatnya tanpa token.
          </p>
        </form>
      </section>
      )}

      {/* KANVAS HASIL */}
      <section className="bg-bg rounded-[22px] border border-line/80 flex flex-col overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
        <div className="px-4 sm:px-5 py-3.5 border-b border-line bg-bg-soft flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen size={18} className="text-text-2 shrink-0" />
            <div className="min-w-0">
              <h2 className={`font-bold text-ink text-sm uppercase tracking-wide`}>Kanvas Tinjauan</h2>
              <IndikatorSimpan status={statusSimpan} />
            </div>
          </div>

          {hasil && (
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full lg:w-auto">
              {isLandscape ? (
                <>
                  <TombolEkspor onClick={handleDownloadExcel} ikon={FileSpreadsheet} label="Excel" />
                  <TombolEkspor onClick={() => handleExportToGoogle("Sheets")} ikon={Cloud} label="G-Sheets" nuansa="emerald" />
                </>
              ) : (
                <>
                  <TombolEkspor onClick={handleDownloadWord} ikon={FileDown} label="Word" />
                  <TombolEkspor onClick={() => handleExportToGoogle("Docs")} ikon={Cloud} label="G-Docs" nuansa="blue" />
                </>
              )}
              <TombolEkspor onClick={handlePrintPDF} ikon={Printer} label="Cetak PDF" />
              <button
                onClick={() => setEditorBuka(true)}
                className="shrink-0 min-h-[40px] px-3.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border  bg-ink hover:bg-ink text-white border-ink"
              >
                <Pencil size={15} /> Edit Dokumen
              </button>
            </div>
          )}
        </div>

        {infoPerbaikan && !isGenerating && (
          <div className="mx-4 mt-4 p-4 rounded-[18px] bg-mint border border-primary/30 text-brand">
            <p className="font-extrabold text-[14px] flex items-center gap-2 mb-1.5">
              <Sparkles size={16} /> Hasil perbaikan “{infoPerbaikan.judul}”
              {infoPerbaikan.token > 0 && (
                <span className="ml-auto text-[12px] font-bold text-text-2 tabular-angka">
                  {infoPerbaikan.token.toLocaleString("id-ID")} token terpakai
                </span>
              )}
            </p>
            {catatanPerbaikan.length > 0 ? (
              <ul className="list-disc pl-5 space-y-1 text-[13.5px] text-ink leading-relaxed">
                {catatanPerbaikan.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            ) : (
              <p className="text-[13.5px] text-ink">Dokumen sudah diperbaiki. Periksa kembali sebelum dipakai.</p>
            )}
            <p className="mt-2 text-[12.5px] text-text-2">Selalu baca ulang hasilnya, lalu sunting lewat tombol Edit Dokumen bila perlu.</p>
          </div>
        )}

        {catatanGambar.length > 0 && (
          <div className="mx-4 mt-4 p-3 rounded-xl bg-gold-soft border border-gold/40 text-[11px] text-gold-ink">
            <p className="font-bold flex items-center gap-1.5 mb-1"><AlertTriangle size={13} /> Sebagian ilustrasi gagal dibuat</p>
            <ul className="list-disc pl-4 space-y-0.5">
              {catatanGambar.map((p, i) => <li key={i}>{p}</li>)}
            </ul>
          </div>
        )}

        <div className="bg-bg-soft p-2 sm:p-5 md:p-8 relative min-h-[360px]">
          {isGenerating ? (
            <OverlayProses
              judul={progresGambar ? "Membuat Ilustrasi..." : mode === "perbaiki" ? "Memperbaiki Dokumen..." : "Menyusun Dokumen..."}
              keterangan={progresGambar
                ? `Gambar ${Math.min(progresGambar.selesai + 1, progresGambar.total)} dari ${progresGambar.total}${progresGambar.deskripsi ? `: ${progresGambar.deskripsi}` : ""}`
                : mode === "perbaiki" ? "Membaca dan memperbaiki perangkat ajar Anda" : `Mengkalibrasi standar ${sumber.split(" ")[0]}`}
              progres={progresGambar}
            />
          ) : hasil ? (
            <div className={`bg-bg shadow-lg border border-line-strong rounded-xl sm:rounded-none p-3.5 sm:p-8 md:p-12 mx-auto w-full overflow-hidden ${isLandscape ? "" : "max-w-4xl"}`}>
              <div ref={pdfRef} className="pdf-container w-full max-w-full">
                <style>{`
                  .pdf-container { font-family: 'Times New Roman', Times, serif !important; font-size: 11.5px; line-height: 1.5 !important; color: #000; max-width: 100%; overflow-wrap: break-word; }
                  @media (min-width: 640px) { .pdf-container { font-size: 13px; line-height: 1.6 !important; } }
                  @media (min-width: 768px) { .pdf-container { font-size: 12pt; } }
                  .markdown-body { max-width: 100%; overflow-wrap: break-word; word-break: normal; }
                  .markdown-body p { margin-bottom: .65rem; text-align: left; }
                  @media (min-width: 640px) { .markdown-body p { margin-bottom: .8rem; text-align: justify; } }
                  .markdown-body table { width: 100%; border-collapse: collapse; margin-top: .75rem; margin-bottom: 1.15rem; }
                  .markdown-body table.promes-table { font-size: 9pt !important; }
                  @media (max-width: 767px) { .markdown-body table.promes-table { display: block; width: 100%; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; } }
                  .markdown-body th, .markdown-body td { border: 1pt solid #000; padding: 4px 5px; text-align: left; vertical-align: top; overflow-wrap: break-word; word-break: normal; font-size: 10.5px; line-height: 1.4; }
                  @media (min-width: 640px) { .markdown-body th, .markdown-body td { padding: 6px 10px; font-size: inherit; line-height: 1.55; } }
                  .markdown-body th { background-color: #f8fafc; font-weight: bold; text-align: center; }
                  .markdown-body tr { page-break-inside: avoid; }
                  .markdown-body h1 { font-size: 13px; font-weight: bold; text-align: center; margin-bottom: .85rem; text-transform: uppercase; }
                  .markdown-body h2 { font-size: 12px; margin-top: 1rem; margin-bottom: .4rem; font-weight: bold; text-transform: uppercase; }
                  .markdown-body h3 { font-size: 11.5px; margin-top: .8rem; margin-bottom: .3rem; font-weight: bold; }
                  @media (min-width: 640px) {
                    .markdown-body h1 { font-size: 1.2em; margin-bottom: 1.1rem; }
                    .markdown-body h2 { font-size: 1.08em; margin-top: 1.3rem; margin-bottom: .5rem; }
                    .markdown-body h3 { font-size: 1em; margin-top: 1rem; margin-bottom: .4rem; }
                  }
                  .markdown-body ul, .markdown-body ol { padding-left: 16px; margin-bottom: .8rem; margin-top: .35rem; }
                  @media (min-width: 640px) { .markdown-body ul, .markdown-body ol { padding-left: 22px; margin-bottom: 1rem; text-align: justify; } }
                  .markdown-body li { margin-bottom: .3rem; }
                  .markdown-body img { max-width: 100%; width: min(320px, 100%); height: auto; display: block; margin: 10px auto; page-break-inside: avoid; }
                  .markdown-body svg { max-width: 100%; height: auto; display: block; margin: 10px auto; page-break-inside: avoid; }
                  .table-wrapper { overflow-x: auto; -webkit-overflow-scrolling: touch; width: 100%; max-width: 100%; margin-bottom: 1.15rem; }
                  .sig-table { width: 100%; table-layout: fixed; }
                  .sig-table, .sig-table td, .sig-table th, .sig-table tr { border: none !important; padding: 3px; vertical-align: top; font-size: 10.5px; overflow-wrap: break-word; word-break: normal; }
                  @media (min-width: 640px) { .sig-table td, .sig-table th { padding: 4px; font-size: inherit; } }
                  .kop-surat table, .kop-surat td, .header-table td, .header-table th { border: none !important; }
                  .pdf-container [contenteditable] { outline: none; }
                `}</style>

                {kontenHtml ? (
                  <div className="markdown-body" dangerouslySetInnerHTML={{ __html: bersihkanSvg(kontenHtml) }} />
                ) : (<>
                {kopTerisi(kop) && (
                  <KopSurat
                    kop={kop}
                    judulDokumen={judulDokumenCetak}
                    subJudul={`${mapel}${kelas ? ` — ${kelas}` : ""}${tahunPelajaran ? ` — T.P. ${tahunPelajaran}` : ""}`}
                  />
                )}

                {isLandscape && (
                  <table className="header-table" style={{ width: "100%", borderCollapse: "collapse", marginBottom: "10px", border: "none" }}>
                    <tbody>
                      <tr>
                        <td style={{ border: "none", width: "18%" }}>Mata Pelajaran</td>
                        <td style={{ border: "none", width: "2%" }}>:</td>
                        <td style={{ border: "none", width: "30%" }}>{mapel || "........................"}</td>
                        <td style={{ border: "none", width: "18%" }}>Fase / Kelas</td>
                        <td style={{ border: "none", width: "2%" }}>:</td>
                        <td style={{ border: "none" }}>{fase} / {kelas}</td>
                      </tr>
                      <tr>
                        <td style={{ border: "none" }}>Semester</td>
                        <td style={{ border: "none" }}>:</td>
                        <td style={{ border: "none" }}>{semester}</td>
                        <td style={{ border: "none" }}>Tahun Pelajaran</td>
                        <td style={{ border: "none" }}>:</td>
                        <td style={{ border: "none" }}>{tahunPelajaran || "........................"}</td>
                      </tr>
                    </tbody>
                  </table>
                )}

                <div className="markdown-body">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    rehypePlugins={[rehypeRaw]}
                    components={{
                      table: ({ ...props }) => (
                        <div className={isLandscape ? "w-full overflow-x-auto" : "table-wrapper"}>
                          <table className={isLandscape ? "promes-table" : ""} {...props} />
                        </div>
                      ),
                      th: ({ children, ...props }) => {
                        const text = String(children).toLowerCase().trim();
                        let width = "auto";
                        let whiteSpace = "normal";
                        if (isLandscape) {
                          if (text === "no" || text === "no.") width = "3%";
                          else if (text.includes("tema")) width = "15%";
                          else if (text.includes("sub-tema")) width = "15%";
                          else if (text.includes("jp")) width = "3%";
                          else if (/materi|tujuan|elemen|capaian/.test(text)) width = "25%";
                          else whiteSpace = "nowrap";
                        } else if (text === "no" || text === "no.") {
                          whiteSpace = "nowrap";
                        }
                        return (
                          <th
                            style={isLandscape ? { width, whiteSpace: whiteSpace as any, padding: "4px 2px" } : { whiteSpace: whiteSpace as any }}
                            {...props}
                          >
                            {children}
                          </th>
                        );
                      },
                      td: ({ children, ...props }) => (
                        <td style={isLandscape ? { padding: "4px 2px", fontSize: "9pt" } : undefined} {...props}>{children}</td>
                      ),
                      /* eslint-disable-next-line @next/next/no-img-element */
                      img: ({ ...props }) => <img {...props} alt={props.alt || ""} loading="lazy" />,
                    }}
                  >
                    {sanitasiHasil}
                  </ReactMarkdown>
                </div>

                {/* Kolom tanda tangan — kepala sekolah diambil dari kop lembaga */}
                {(namaGuru || kop.namaKepala) && (
                  <table className="sig-table" style={{ width: "100%", borderCollapse: "collapse", marginTop: "3rem", pageBreakInside: "avoid", border: "none" }}>
                    <tbody>
                      <tr>
                        <td style={{ width: "50%", border: "none" }} />
                        <td style={{ width: "50%", border: "none", textAlign: "center" }}>
                          {kop.kota || "........................"}, {new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}
                        </td>
                      </tr>
                      <tr><td colSpan={2} style={{ border: "none", textAlign: "center", paddingTop: 10, paddingBottom: 20 }}>Mengetahui,</td></tr>
                      <tr>
                        <td style={{ border: "none", textAlign: "center" }}>{kop.jabatanKepala || "Kepala Sekolah"}</td>
                        <td style={{ border: "none", textAlign: "center" }}>Guru Penyusun</td>
                      </tr>
                      <tr><td style={{ border: "none", height: 70 }} /><td style={{ border: "none", height: 70 }} /></tr>
                      <tr>
                        <td style={{ border: "none", textAlign: "center" }}>
                          <strong><u>{kop.namaKepala || "..................................."}</u></strong><br />NIP. {kop.nipKepala || "............................"}
                        </td>
                        <td style={{ border: "none", textAlign: "center" }}>
                          <strong><u>{namaGuru || "..................................."}</u></strong><br />NIP. {nipGuru || "............................"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                )}
                </>)}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-14 sm:py-20">
              <div className="w-16 h-16 bg-bg border border-line-strong rounded-2xl flex items-center justify-center mb-4 ">
                <FileText size={28} className="text-text-2" />
              </div>
              <h3 className="font-bold text-ink text-sm sm:text-base uppercase tracking-widest mb-2">Area Tinjau Dokumen</h3>
              <p className="text-[12px] sm:text-sm max-w-md text-text-2 leading-relaxed px-4">
                Dokumen hasil generate tampil di sini lengkap dengan kop lembaga, siap diunduh Word/PDF/Excel — dan tersimpan otomatis.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* MODAL BANK BERSAMA */}
      <ModalBank
        buka={bankModal}
        hasil={bankHasil}
        onTutup={() => setBankModal(false)}
        onMuat={muatDariBank}
        onGenerate={generateSekarang}
      />

      {/* EDITOR WYSIWYG */}
      <EditorDokumen
        buka={editorBuka}
        htmlAwal={editorBuka ? (pdfRef.current?.innerHTML || "").replace(/<style[\s\S]*?<\/style>/gi, "") : ""}
        judul={`Edit ${tipe}`}
        gambarMapel={mapel}
        gambarJenjang={`${fase} / ${kelas}`}
        onTutup={() => setEditorBuka(false)}
        onSimpan={(html) => { setKontenHtml(html); setEditorBuka(false); }}
      />
    </motion.div>
  );
}

function ModalBank({
  buka, hasil, onTutup, onMuat, onGenerate,
}: {
  buka: boolean; hasil: (EntriBank & { skor?: number })[];
  onTutup: () => void; onMuat: (e: EntriBank) => void; onGenerate: () => void;
}) {
  return (
    <AnimatePresence>
      {buka && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-sm sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            className="bg-bg w-full sm:max-w-lg rounded-t-[26px] sm:rounded-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] flex flex-col max-h-[85dvh] overflow-hidden"
          >
            <div className="p-4 border-b border-line bg-primary  ">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-mint text-brand flex items-center justify-center shrink-0"><Library size={18} /></span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-ink">Ditemukan di Bank Bersama</h3>
                    <p className="text-[11px] text-text-2">Muat tanpa token, lalu revisi sebagian saja.</p>
                  </div>
                </div>
                <button onClick={onTutup} aria-label="Tutup" className="text-text-2 hover:text-danger bg-bg p-2 rounded-lg border border-line"><X size={15} /></button>
              </div>
            </div>

            <div className="p-3 overflow-y-auto custom-scrollbar flex-1 space-y-2">
              {hasil.map((e) => (
                <button
                  key={e.id}
                  onClick={() => onMuat(e)}
                  className="w-full text-left p-3 rounded-xl border border-line bg-bg hover:border-primary hover:bg-mint transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-ink line-clamp-1">{e.materi || e.topik}</span>
                    <span className="text-[10px] font-bold text-brand bg-mint px-1.5 py-0.5 rounded shrink-0">
                      {Math.round((e.skor ?? 0) * 100)}% cocok
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-text-2">
                    <span>{e.tipe}</span>
                    <span>•</span>
                    <span>{e.mapel} {e.kelas}</span>
                    <span className="flex items-center gap-1"><Users2 size={11} /> {e.dipakai || 0}x dipakai</span>
                    {e.tervalidasi && <span className="text-primary font-bold flex items-center gap-0.5"><CheckCircle2 size={11} /> tervalidasi</span>}
                  </div>
                </button>
              ))}
            </div>

            <div className="p-3 border-t border-line bg-bg-soft">
              <button
                onClick={onGenerate}
                className="w-full min-h-[46px] bg-ink hover:bg-ink text-white rounded-xl text-[12px] font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Zap size={15} /> Tetap Generate Baru dengan AI (pakai token)
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ---------------------------------- UI ---------------------------------- */

const kelasInput =
  "w-full min-h-[44px] px-3 bg-bg border border-line-strong rounded-xl text-[13px] font-medium text-ink outline-none focus:border-ink focus:ring-2 focus:ring-line-strong transition-all";

function Bidang({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-text-2">{label}</label>
      {children}
    </div>
  );
}

function IndikatorSimpan({ status }: { status: StatusSimpan }) {
  if (status === "kosong") {
    return <p className="text-[10px] text-text-2 font-bold uppercase tracking-widest mt-0.5">Belum ada dokumen</p>;
  }
  const peta = {
    menyimpan: { ikon: <Loader2 size={11} className="animate-spin" />, teks: "Menyimpan...", warna: "text-text-2" },
    tersimpan: { ikon: <CheckCircle2 size={11} />, teks: "Tersimpan otomatis", warna: "text-primary" },
    gagal: { ikon: <CloudOff size={11} />, teks: "Gagal menyimpan — periksa koneksi", warna: "text-danger" },
  }[status];
  return (
    <p className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 flex items-center gap-1 ${peta.warna}`}>
      {peta.ikon} {peta.teks}
    </p>
  );
}

function TombolEkspor({
  onClick, ikon: Ikon, label, nuansa = "netral",
}: { onClick: () => void; ikon: any; label: string; nuansa?: "netral" | "blue" | "emerald" }) {
  const gaya = {
    netral: "bg-bg hover:bg-bg-soft text-ink border-line-strong",
    blue: "bg-role-blue-bg hover:bg-role-blue-bg text-role-blue-ink border-line-strong",
    emerald: "bg-mint hover:bg-mint text-brand border-primary/30",
  }[nuansa];
  return (
    <button onClick={onClick} className={`shrink-0 min-h-[40px] px-3.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border  ${gaya}`}>
      <Ikon size={15} /> {label}
    </button>
  );
}

function SaklarOpsi({
  aktif, onUbah, ikon: Ikon, judul, keterangan, disarankan,
}: {
  aktif: boolean; onUbah: (v: boolean) => void; ikon: any;
  judul: string; keterangan: string; disarankan?: boolean;
}) {
  return (
    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${aktif ? "bg-bg border-line-strong" : "bg-white/60 border-line hover:bg-bg"}`}>
      <input type="checkbox" checked={aktif} onChange={(e) => onUbah(e.target.checked)} className="mt-0.5 w-4 h-4 text-role-blue-ink rounded cursor-pointer shrink-0" />
      <div className="min-w-0">
        <p className="text-[12px] font-bold text-ink flex items-center gap-1.5 flex-wrap">
          <Ikon size={13} className="text-role-blue-ink" /> {judul}
          {disarankan && <span className="text-[9px] font-bold bg-role-blue-bg text-role-blue-ink px-1.5 py-0.5 rounded">Disarankan</span>}
        </p>
        <p className="text-[11px] text-text-2 mt-0.5 leading-relaxed">{keterangan}</p>
      </div>
    </label>
  );
}

function StatusKop({ kop, npsn, lembagaDitemukan }: { kop: any; npsn: string; lembagaDitemukan: boolean }) {
  if (!npsn) {
    return (
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-gold-soft border border-gold/40 text-[11px] sm:text-xs text-gold-ink">
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">NPSN belum terisi pada profil Anda.</span> Dokumen akan dicetak tanpa kop lembaga.
          Lengkapi NPSN di menu Profil agar kop resmi sekolah terpasang otomatis.
        </p>
      </div>
    );
  }

  if (!lembagaDitemukan || !kop.namaLembaga) {
    return (
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-gold-soft border border-gold/40 text-[11px] sm:text-xs text-gold-ink">
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">Kop lembaga NPSN {npsn} belum disiapkan.</span> Minta admin lembaga mengisi menu
          <span className="font-bold"> Kop Surat</span> pada dashboard lembaga, lalu kop akan muncul otomatis di sini.
        </p>
      </div>
    );
  }

  return (
    <div className="flex items-start sm:items-center gap-2.5 p-3 rounded-xl bg-mint border border-primary/30 text-[11px] sm:text-xs text-brand">
      <Stamp size={15} className="shrink-0 mt-0.5 sm:mt-0" />
      <p className="leading-relaxed min-w-0 flex-1">
        Kop resmi <span className="font-bold">{kop.namaLembaga}</span> (NPSN {kop.npsn || npsn}) terpasang otomatis pada setiap dokumen.
      </p>
      <Link
        href="/dashboard/guru/profil"
        className="hidden sm:flex items-center gap-1 text-[11px] font-bold text-brand hover:text-brand shrink-0"
      >
        Profil <ExternalLink size={11} />
      </Link>
    </div>
  );
}
