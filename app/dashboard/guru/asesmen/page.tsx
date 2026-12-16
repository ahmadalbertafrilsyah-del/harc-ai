"use client";

export const maxDuration = 240;

import { motion, AnimatePresence } from "framer-motion";
import {
  Target, FileQuestion, BarChart4, MessageSquareHeart, BrainCircuit, Loader2,
  Sparkles, Globe, ListOrdered, History, Coins, X, Trash2, FileDown, Printer,
  Cloud, CheckCircle2, BookOpen, Bot, ClipboardList, Plus, ChevronLeft, Users,
  Clock, Eye, ScanLine, Download, Stamp, AlertTriangle, ImageIcon, Shapes,
  CloudOff, GraduationCap, CalendarClock, Pencil, Library, Zap, Users2,
  Upload, FileText, ChevronDown, ChevronUp, Lock, Unlock, RotateCcw,
} from "lucide-react";
import { useState, useEffect, FormEvent, useRef, useMemo, useCallback } from "react";

import { db } from "@/lib/firebase";
import { arsipkanKeMasterDokumen, tandaiDihapusGuru } from "@/lib/arsipMaster";
import {
  collection, addDoc, serverTimestamp, onSnapshot, doc, query, where, orderBy,
  deleteDoc, updateDoc, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";

import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";

import KopSurat from "@/components/KopSurat";
import EditorSoal from "@/components/asesmen/EditorSoal";
import PanelCetak from "@/components/asesmen/PanelCetak";
import PanelKoreksi from "@/components/asesmen/PanelKoreksi";
import ModalDetailJawaban from "@/components/asesmen/ModalDetailJawaban";
import EditorDokumen from "@/components/EditorDokumen";
import { MemuatHalaman, OverlayProses } from "@/components/Memuat";

import { useKopLembaga, kopTerisi } from "@/lib/kop";
import {
  cariBank, kontribusiBank, tandaiDipakai, terapkanIdentitas, type EntriBank,
} from "@/lib/bankBersama";
import {
  parseSoalDariMarkdown, ringkasKomposisi, totalBobot,
  type IdentitasUjian, type Soal,
} from "@/lib/soal";
import {
  bersihkanSvg, hitungPenandaGambar, instruksiDiagramSVG, instruksiIlustrasiRaster,
  lengkapiGambarRaster, perluDiagram, type ProgresGambar,
} from "@/lib/gambarAjar";
import { formatMatematikaDanArab } from "@/lib/formatKontenAkademik";


type Tab = "generator" | "ujian" | "koreksi" | "analisis" | "feedback";
type StatusSimpan = "kosong" | "menyimpan" | "tersimpan" | "gagal";
type KunciJumlahSoal = "pg" | "bs" | "jodoh" | "isian" | "uraian";

const MAKSIMAL_SOAL_PER_INSTRUMEN = 200;
const SOAL_PER_BATCH_AI = 10;

const JENIS_UJIAN_OPSI = [
  "Ulangan Harian",
  "Asesmen Formatif",
  "Sumatif Tengah Semester",
  "Sumatif Akhir Semester",
  "Try Out",
];

function ekstrakJenisUjian(tipe?: string): string {
  const bersih = String(tipe || "").replace(/^Bank Soal:\s*/i, "").trim();
  return JENIS_UJIAN_OPSI.find((j) => j.toLowerCase() === bersih.toLowerCase()) || "";
}

/**
 * Memindahkan seluruh tabel kisi-kisi (dari setiap batch AI) ke satu tabel utuh
 * di bagian paling bawah dokumen, tanpa menyentuh tabel soal JODOHKAN di dalam [SOAL_START]...[SOAL_END].
 */
function satukanKisiKisiKeBawah(markdown: string): string {
  if (!markdown.trim()) return markdown;

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const badanLines: string[] = [];
  let headerKisi = "";
  let separatorKisi = "";
  const barisKisi: string[] = [];

  let dalamSoal = false;
  let i = 0;

  const isHeaderTabelKisi = (baris: string) =>
    /^\s*\|/.test(baris) &&
    /(no\.?\s*soal|indikator\s*soal|aspek\s*kognitif|kompetensi\s*dasar|tingkat\s*kesukaran)/i.test(baris);

  const isSeparatorTabel = (baris: string) =>
    /^\s*\|[\s:-]+(\|[\s:-]+)+\|?\s*$/.test(baris);

  const isHeadingKisi = (baris: string) =>
    /^\s*#{1,4}\s*.*kisi[-\s]?kisi.*$/i.test(baris) ||
    /^\s*\*{2}\s*kisi[-\s]?kisi.*\*{2}\s*$/i.test(baris);

  const isHeadingBagianBatch = (baris: string) =>
    /^\s*#{1,4}\s*Bagian\s+\d+\s*:\s*Soal\s+\d+\s*[-–—]\s*\d+\s*$/i.test(baris);

  while (i < lines.length) {
    const line = lines[i];

    if (/\[SOAL_START\]/i.test(line)) dalamSoal = true;
    if (/\[SOAL_END\]/i.test(line)) {
      badanLines.push(line);
      dalamSoal = false;
      i++;
      continue;
    }

    if (!dalamSoal) {
      if (isHeadingBagianBatch(line)) {
        i++;
        continue;
      }

      if (isHeadingKisi(line)) {
        // Cek apakah diikuti tabel kisi-kisi (boleh ada baris kosong di antaranya)
        let j = i + 1;
        while (j < lines.length && lines[j].trim() === "") j++;
        if (j < lines.length && isHeaderTabelKisi(lines[j])) {
          // Hapus garis pemisah --- tepat di atas heading kisi-kisi bila ada
          while (badanLines.length > 0 && badanLines[badanLines.length - 1].trim() === "") {
            badanLines.pop();
          }
          if (badanLines.length > 0 && /^\s*---+\s*$/.test(badanLines[badanLines.length - 1])) {
            badanLines.pop();
          }
          i = j;
          continue;
        }
      }

      if (isHeaderTabelKisi(line)) {
        if (!headerKisi) headerKisi = line.trim();
        i++;
        if (i < lines.length && isSeparatorTabel(lines[i])) {
          if (!separatorKisi) separatorKisi = lines[i].trim();
          i++;
        }
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          const row = lines[i].trim();
          if (row && !isSeparatorTabel(row) && !isHeaderTabelKisi(row)) {
            barisKisi.push(row);
          }
          i++;
        }
        continue;
      }
    }

    badanLines.push(line);
    i++;
  }

  const badanBersih = badanLines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (barisKisi.length === 0) return badanBersih;

  const sep =
    separatorKisi ||
    headerKisi
      .split("|")
      .map((cell, idx, arr) => (idx === 0 || idx === arr.length - 1 ? "" : "---"))
      .join("|");

  return `${badanBersih}\n\n---\n\n### Kisi-Kisi Instrumen Asesmen\n\n${headerKisi}\n${sep}\n${barisKisi.join("\n")}`;
}

type ButirKisiKisi = {
  nomorSoal: string;
  tipeSoal: string;
  materi: string;
  indikator: string;
  tingkatKesukaran: string;
  poin: number;
};

type HasilKisiKisi = {
  fase: string;
  kelas: string;
  mapel: string;
  kompetensiDasar: string;
  jenisUjian: string;
  tingkatKesulitan: string;
  opsiPG: string;
  jumlah: { pg: number; bs: number; jodoh: number; isian: number; uraian: number };
  totalPoin: number;
  ringkasanKesukaran: string;
  catatanTambahan: string;
  butir: ButirKisiKisi[];
};

const TABS: { id: Tab; label: string; ikon: any }[] = [
  { id: "generator", label: "Generator Soal", ikon: Sparkles },
  { id: "ujian", label: "E-Ujian (CBT)", ikon: ClipboardList },
  { id: "koreksi", label: "Koreksi LJK", ikon: ScanLine },
  { id: "analisis", label: "Analisis Butir", ikon: BarChart4 },
  { id: "feedback", label: "Feedback", ikon: MessageSquareHeart },
];

export default function ModulAsesmenGuru() {
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("generator");
  const [userUid, setUserUid] = useState<string | null>(null);
  const [userName, setUserName] = useState("Pendidik");
  const [aiTokens, setAiTokens] = useState(0);
  const [npsnGuru, setNpsnGuru] = useState("");

  const { kop, lembagaDitemukan } = useKopLembaga(npsnGuru);

  /* ------------------------- GENERATOR SOAL ------------------------- */
  const [isGenerating, setIsGenerating] = useState(false);
  const [progresSoal, setProgresSoal] = useState("");
  const [docId, setDocId] = useState("");
  const [hasil, setHasil] = useState("");
  const [kontenHtml, setKontenHtml] = useState("");
  const [statusSimpan, setStatusSimpan] = useState<StatusSimpan>("kosong");
  const [editorBuka, setEditorBuka] = useState(false);
  const [bankHasil, setBankHasil] = useState<(EntriBank & { skor?: number })[]>([]);
  const [bankModal, setBankModal] = useState(false);
  const [bankMemeriksa, setBankMemeriksa] = useState(false);
  const [progresGambar, setProgresGambar] = useState<ProgresGambar | null>(null);
  const [catatanGambar, setCatatanGambar] = useState<string[]>([]);

  const [formData, setFormData] = useState({
    mapel: "", fase: "", kelas: "", kompetensiDasar: "",
    jenisUjian: "Ulangan Harian", tingkatKesulitan: "Campuran (Proporsional)",
  });
  const [opsiPG, setOpsiPG] = useState("A - D (4 Opsi)");
  const [jumlah, setJumlah] = useState({ pg: "10", bs: "0", jodoh: "0", isian: "0", uraian: "5" });
  const [pakaiDiagram, setPakaiDiagram] = useState(false);
  const [pakaiIlustrasi, setPakaiIlustrasi] = useState(false);
  const [kisiKisiFile, setKisiKisiFile] = useState<{ nama: string; ukuran: number } | null>(null);
  const [kisiKisiData, setKisiKisiData] = useState<HasilKisiKisi | null>(null);
  const [sedangBacaKisi, setSedangBacaKisi] = useState(false);
  const [kisiKisiError, setKisiKisiError] = useState("");
  const [lihatDetailKisi, setLihatDetailKisi] = useState(false);
  const kisiInputRef = useRef<HTMLInputElement>(null);

  const [showKoleksi, setShowKoleksi] = useState(false);
  const [riwayatAsesmen, setRiwayatAsesmen] = useState<any[]>([]);
  const [modulAjarList, setModulAjarList] = useState<any[]>([]);
  const [showModulModal, setShowModulModal] = useState(false);

  /* --------------------------- E-UJIAN CBT -------------------------- */
  const [kelasList, setKelasList] = useState<any[]>([]);
  const [kelasAktifId, setKelasAktifId] = useState("");
  const [ujianList, setUjianList] = useState<any[]>([]);
  const [ujianAktifId, setUjianAktifId] = useState("");
  const [soalEdit, setSoalEdit] = useState<Soal[]>([]);
  const [statusSoal, setStatusSoal] = useState<StatusSimpan>("kosong");
  const [subTabUjian, setSubTabUjian] = useState<"soal" | "cetak" | "hasil">("soal");
  const [showModalUjian, setShowModalUjian] = useState(false);
  const [hasilPeserta, setHasilPeserta] = useState<any[]>([]);
  const [daftarSiswa, setDaftarSiswa] = useState<any[]>([]);

  const [formUjian, setFormUjian] = useState({
    judul: "", jenisUjian: "Ulangan Harian", waktuMenit: 60,
    waktuMulai: "", waktuSelesai: "", sumberSoal: "manual", koleksiId: "",
    dibuka: true, hanyaSekali: true, izinkanBantuanAI: true,
  });

  /* ------------------------ ANALISIS & FEEDBACK --------------------- */
  const [analisisInput, setAnalisisInput] = useState("");
  const [analisisHasil, setAnalisisHasil] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [feedbackData, setFeedbackData] = useState({ nama: "", nilai: "", catatan: "" });
  const [feedbackHasil, setFeedbackHasil] = useState("");
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);

  const [isExportingGoogle, setIsExportingGoogle] = useState(false);
  const [googleExportType, setGoogleExportType] = useState<"Docs" | "Sheets" | null>(null);

  const pdfRef = useRef<HTMLDivElement>(null);
  const kontenTersimpanRef = useRef("");
  const soalTersimpanRef = useRef("");
  const metaRef = useRef<any>({});

  const mapelPerluDiagram = perluDiagram(formData.mapel);
  const kelasAktif = kelasList.find((k) => k.id === kelasAktifId) || null;
  const ujianAktif = ujianList.find((u) => u.id === ujianAktifId) || null;

  /* ----------------------------- MUAT DATA -------------------------- */

  useEffect(() => {
    let unsubProfil: (() => void) | undefined;
    let unsubRiwayat: (() => void) | undefined;
    let unsubKelas: (() => void) | undefined;
    const unsub = onAuthStateChanged(getAuth(), (user) => {
      unsubProfil?.(); unsubProfil = undefined;
      unsubRiwayat?.(); unsubRiwayat = undefined;
      unsubKelas?.(); unsubKelas = undefined;
      if (!user) { window.location.href = "/login"; return; }
      setUserUid(user.uid);

      unsubProfil = onSnapshot(doc(db, "users", user.uid), (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setUserName(data.nama || "Pendidik");
        setAiTokens(data.aiTokens || 0);
        setNpsnGuru(data.npsn || data.instansi || "");
      });

      const qRiwayat = query(
        collection(db, "modul_ajar"),
        where("userId", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      unsubRiwayat = onSnapshot(qRiwayat, (snapshot) => {
        const semua = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as any);
        setRiwayatAsesmen(semua.filter((d) => /Asesmen|Bank Soal|Kisi/.test(String(d.tipe || ""))));
        setModulAjarList(semua.filter((d) => /Modul Ajar|Bahan Ajar|LKPD|RPP/.test(String(d.tipe || ""))));
        setIsLoading(false);
      });

      unsubKelas = onSnapshot(
        query(collection(db, "manajemen_kelas"), where("guruId", "==", user.uid)),
        (snap) => {
          const daftar = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as any);
          setKelasList(daftar);
          setKelasAktifId((prev) => prev || daftar[0]?.id || "");
        }
      );
    });
    return () => { unsub(); unsubProfil?.(); unsubRiwayat?.(); unsubKelas?.(); };
  }, []);

  // Daftar ujian mengikuti kelas terpilih.
  useEffect(() => {
    if (!kelasAktifId) { setUjianList([]); return; }
    const unsub = onSnapshot(
      query(collection(db, "bank_soal"), where("kelasId", "==", kelasAktifId)),
      (snap) => setUjianList(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as any))
    );
    return () => unsub();
  }, [kelasAktifId]);

  // Peserta didik pada kelas terpilih, untuk pencocokan nama saat koreksi.
  useEffect(() => {
    if (!npsnGuru) { setDaftarSiswa([]); return; }
    const unsub = onSnapshot(
      query(collection(db, "users"), where("role", "==", "siswa"), where("npsn", "==", npsnGuru)),
      (snap) => {
        const semua = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as any);
        setDaftarSiswa(
          kelasAktif
            ? semua.filter((s) => kelasAktif.peserta?.includes(s.id) || s.kelas === kelasAktif.nama)
            : semua
        );
      }
    );
    return () => unsub();
  }, [npsnGuru, kelasAktifId, kelasAktif]);

  // Hasil pengerjaan peserta untuk ujian yang sedang dibuka.
  useEffect(() => {
    if (!ujianAktifId) { setHasilPeserta([]); return; }
    const unsub = onSnapshot(
      query(collection(db, "jawaban_siswa"), where("idUjian", "==", ujianAktifId)),
      (snap) => setHasilPeserta(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as any))
    );
    return () => unsub();
  }, [ujianAktifId]);

  // Butir soal dimuat saat ujian dibuka.
  useEffect(() => {
    if (!ujianAktif) { setSoalEdit([]); soalTersimpanRef.current = ""; setStatusSoal("kosong"); return; }
    const daftar: Soal[] = ujianAktif.soal || [];
    setSoalEdit(daftar);
    soalTersimpanRef.current = JSON.stringify(daftar);
    setStatusSoal("tersimpan");
  }, [ujianAktifId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setPakaiDiagram(mapelPerluDiagram), [mapelPerluDiagram]);

  useEffect(() => {
    metaRef.current = {
      mapel: formData.mapel,
      kelas: formData.kelas,
      fase: formData.fase,
      topik: formData.kompetensiDasar,
      tipe: `Bank Soal: ${formData.jenisUjian}`,
      npsn: npsnGuru,
      namaSekolah: kop.namaLembaga,
    };
  }, [formData, npsnGuru, kop.namaLembaga]);

  /* ------------------------- SIMPAN OTOMATIS ------------------------ */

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
        const ref = await addDoc(collection(db, "modul_ajar"), {
          userId: uid, ...muatan, statusValidasi: "menunggu", createdAt: serverTimestamp(),
        });
        targetId = ref.id;
        setDocId(ref.id);
      }
      void arsipkanKeMasterDokumen({
        idSumber: targetId,
        sumberKoleksi: "modul_ajar",
        kategori: "asesmen",
        judul: String(metaRef.current.materi || metaRef.current.tipe || "Naskah Asesmen"),
        tipe: String(metaRef.current.tipe || "Soal Asesmen"),
        mapel: String(metaRef.current.mapel || ""),
        kelas: String(metaRef.current.kelas || ""),
        fase: String(metaRef.current.fase || ""),
        guruId: uid,
        namaGuru: userName || "",
        konten,
        kontenHtml: html || "",
      });
      kontenTersimpanRef.current = konten + "\u0000" + (html || "");
      setStatusSimpan("tersimpan");
    } catch (error) {
      console.error("Gagal menyimpan otomatis:", error);
      setStatusSimpan("gagal");
    }
  }, [docId]);

  useEffect(() => {
    if (!hasil) return;
    if (hasil + "\u0000" + kontenHtml === kontenTersimpanRef.current) return;
    const timer = setTimeout(() => { void simpanOtomatis(hasil, kontenHtml); }, 1200);
    return () => clearTimeout(timer);
  }, [hasil, kontenHtml, simpanOtomatis]);

  // Butir soal ujian juga tersimpan sendiri, tanpa tombol simpan.
  useEffect(() => {
    if (!ujianAktifId) return;
    const cetakan = JSON.stringify(soalEdit);
    if (cetakan === soalTersimpanRef.current) return;

    setStatusSoal("menyimpan");
    const timer = setTimeout(async () => {
      try {
        await updateDoc(doc(db, "bank_soal", ujianAktifId), {
          soal: soalEdit,
          totalSkor: totalBobot(soalEdit),
          diperbaruiPada: serverTimestamp(),
        });
        soalTersimpanRef.current = cetakan;
        setStatusSoal("tersimpan");
      } catch (error) {
        console.error("Gagal menyimpan butir soal:", error);
        setStatusSoal("gagal");
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [soalEdit, ujianAktifId]);

  /* --------------------------- AKSI AI ------------------------------ */

  const identitasKu = () => ({
    namaGuru: userName, namaSekolah: kop.namaLembaga, kota: kop.kota, tahunPelajaran: kop.tahunPelajaran,
  });

  const handleUploadKisiKisi = async (file: File) => {
    if (!userUid) return;
    if (aiTokens <= 0) return setKisiKisiError("Sisa Token AI Anda habis.");

    const maxBytes = 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      return setKisiKisiError("Ukuran file kisi-kisi maksimal 10 MB.");
    }

    const namaLower = file.name.toLowerCase();
    const isTeks =
      file.type.startsWith("text/") ||
      /\.(txt|csv|md|json)$/i.test(namaLower);
    const isMediaDidukung =
      file.type === "application/pdf" ||
      file.type.startsWith("image/") ||
      /\.(pdf|png|jpe?g|webp)$/i.test(namaLower);

    if (!isTeks && !isMediaDidukung) {
      return setKisiKisiError(
        "Format belum didukung. Gunakan PDF, Gambar (PNG/JPG/WEBP), CSV, atau TXT."
      );
    }

    setKisiKisiError("");
    setSedangBacaKisi(true);

    try {
      const payload: {
        fileName: string;
        mimeType?: string;
        fileBase64?: string;
        fileText?: string;
      } = { fileName: file.name };

      if (isTeks) {
        payload.fileText = await file.text();
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("Gagal membaca berkas."));
          reader.readAsDataURL(file);
        });
        payload.fileBase64 = dataUrl.split(",")[1] || "";
        payload.mimeType =
          file.type || (namaLower.endsWith(".pdf") ? "application/pdf" : "image/png");
      }

      const idToken = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/baca-kisi-kisi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data: HasilKisiKisi & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membaca kisi-kisi.");

      setKisiKisiFile({ nama: file.name, ukuran: file.size });
      setKisiKisiData(data);
      setLihatDetailKisi(false);

      // Sesuaikan otomatis isian parameter asesmen dan komposisi soal
      setFormData((prev) => ({
        ...prev,
        fase: data.fase || prev.fase,
        kelas: data.kelas || prev.kelas,
        mapel: data.mapel || prev.mapel,
        kompetensiDasar: data.kompetensiDasar || prev.kompetensiDasar,
        jenisUjian: data.jenisUjian || prev.jenisUjian,
        tingkatKesulitan: data.tingkatKesulitan || prev.tingkatKesulitan,
      }));

      if (data.opsiPG) setOpsiPG(data.opsiPG);

      const totalJumlah =
        (data.jumlah?.pg || 0) +
        (data.jumlah?.bs || 0) +
        (data.jumlah?.jodoh || 0) +
        (data.jumlah?.isian || 0) +
        (data.jumlah?.uraian || 0);

      if (totalJumlah > 0) {
        setJumlah({
          pg: String(data.jumlah.pg || 0),
          bs: String(data.jumlah.bs || 0),
          jodoh: String(data.jumlah.jodoh || 0),
          isian: String(data.jumlah.isian || 0),
          uraian: String(data.jumlah.uraian || 0),
        });
      }
    } catch (err: any) {
      setKisiKisiError(err?.message || "Gagal memproses file kisi-kisi.");
    } finally {
      setSedangBacaKisi(false);
      if (kisiInputRef.current) kisiInputRef.current.value = "";
    }
  };

  const hapusKisiKisi = () => {
    setKisiKisiFile(null);
    setKisiKisiData(null);
    setKisiKisiError("");
    setLihatDetailKisi(false);
    if (kisiInputRef.current) kisiInputRef.current.value = "";
  };

  // Sebelum menghabiskan token, tawarkan instrumen serupa dari Bank Bersama.
  const mulaiGenerateAI = async (e: FormEvent) => {
    e.preventDefault();
    if (!userUid) return;
    const jumlahSoalInput = Object.values(jumlah).map(Number);
    if (jumlahSoalInput.some((nilai) => !Number.isInteger(nilai) || nilai < 0)) {
      return alert("Jumlah soal harus berupa bilangan bulat nol atau lebih.");
    }
    const totalSoalInput = jumlahSoalInput.reduce((total, nilai) => total + nilai, 0);
    if (totalSoalInput === 0) return alert("Jumlah minimal salah satu jenis soal harus lebih dari 0.");
    if (totalSoalInput > MAKSIMAL_SOAL_PER_INSTRUMEN) {
      return alert(`Jumlah total soal maksimal ${MAKSIMAL_SOAL_PER_INSTRUMEN} per instrumen.`);
    }
    if (!formData.mapel || !formData.kompetensiDasar) return alert("Lengkapi Mata Pelajaran dan Kompetensi Dasar / Topik.");

    if (kisiKisiData) {
      await generateSoalSekarang();
      return;
    }

    setBankMemeriksa(true);
    const cocok = await cariBank({ tipe: "Asesmen", mapel: formData.mapel, materi: formData.kompetensiDasar });
    setBankMemeriksa(false);
    if (cocok.length > 0) { setBankHasil(cocok); setBankModal(true); return; }
    await generateSoalSekarang();
  };

  const muatDariBankSoal = (entri: EntriBank) => {
    const konten = terapkanIdentitas(entri.konten, identitasKu());
    setBankModal(false);
    setHasil(konten);
    setKontenHtml("");
    setDocId("");
    setCatatanGambar([]);
    kontenTersimpanRef.current = "";
    setStatusSimpan("kosong");
    void tandaiDipakai(entri.id);
  };

  const handleGenerateAI = async (e: FormEvent) => {
    e.preventDefault();
    await mulaiGenerateAI(e);
  };

  const generateSoalSekarang = async () => {
    setBankModal(false);
    if (!userUid) return;
    if (aiTokens <= 0) return alert("Sisa Token AI Anda habis.");

    const jumlahSoalInput = Object.values(jumlah).map(Number);
    if (jumlahSoalInput.some((nilai) => !Number.isInteger(nilai) || nilai < 0)) {
      return alert("Jumlah soal harus berupa bilangan bulat nol atau lebih.");
    }
    const totalSoalInput = jumlahSoalInput.reduce((total, nilai) => total + nilai, 0);
    if (totalSoalInput === 0) return alert("Jumlah minimal salah satu jenis soal harus lebih dari 0.");
    if (totalSoalInput > MAKSIMAL_SOAL_PER_INSTRUMEN) {
      return alert(`Jumlah total soal maksimal ${MAKSIMAL_SOAL_PER_INSTRUMEN} per instrumen.`);
    }

    setIsGenerating(true);
    setProgresSoal("");
    setHasil("");
    setKontenHtml("");
    setDocId("");
    setCatatanGambar([]);
    setStatusSimpan("kosong");
    kontenTersimpanRef.current = "";

    const jumlahPerJenis: Record<KunciJumlahSoal, number> = {
      pg: Number(jumlah.pg),
      bs: Number(jumlah.bs),
      jodoh: Number(jumlah.jodoh),
      isian: Number(jumlah.isian),
      uraian: Number(jumlah.uraian),
    };
    const totalSoalTarget = Object.values(jumlahPerJenis).reduce((total, nilai) => total + nilai, 0);
    const jenisSoal: { kunci: KunciJumlahSoal; total: number }[] = [
      { kunci: "pg", total: jumlahPerJenis.pg },
      { kunci: "bs", total: jumlahPerJenis.bs },
      { kunci: "jodoh", total: jumlahPerJenis.jodoh },
      { kunci: "isian", total: jumlahPerJenis.isian },
      { kunci: "uraian", total: jumlahPerJenis.uraian },
    ];
    const urutanJenis = jenisSoal.flatMap(({ kunci, total }) =>
      Array.from({ length: total }, () => kunci)
    );
    const ukuranBatch = pakaiDiagram ? Math.floor(SOAL_PER_BATCH_AI / 2) : SOAL_PER_BATCH_AI;
    const batches: {
      nomorMulai: number;
      nomorAkhir: number;
      jumlah: Record<KunciJumlahSoal, number>;
    }[] = [];

    for (let offset = 0; offset < totalSoalTarget; offset += ukuranBatch) {
      const jenisBatch = urutanJenis.slice(offset, offset + ukuranBatch);
      const jumlahBatch: Record<KunciJumlahSoal, number> = {
        pg: 0,
        bs: 0,
        jodoh: 0,
        isian: 0,
        uraian: 0,
      };
      jenisBatch.forEach((kunci) => {
        jumlahBatch[kunci]++;
      });
      batches.push({
        nomorMulai: offset + 1,
        nomorAkhir: offset + jenisBatch.length,
        jumlah: jumlahBatch,
      });
    }

    let soalSelesai = 0;
    const hasilBagian: string[] = [];

    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      if (!idToken) throw new Error("Sesi login tidak valid. Silakan login ulang.");

      for (const [indeksBatch, batch] of batches.entries()) {
        const { pg: nPg, bs: nBs, jodoh: nJodoh, isian: nIsian, uraian: nUraian } = batch.jumlah;
        const jumlahDalamBatch = batch.nomorAkhir - batch.nomorMulai + 1;
        const komposisiBatch: string[] = [];
        if (nPg > 0) komposisiBatch.push(`${nPg} soal PG (${opsiPG})`);
        if (nBs > 0) komposisiBatch.push(`${nBs} soal BS (Benar/Salah)`);
        if (nJodoh > 0) komposisiBatch.push(`${nJodoh} soal JODOHKAN (Menjodohkan)`);
        if (nIsian > 0) komposisiBatch.push(`${nIsian} soal ISIAN (Isian Singkat)`);
        if (nUraian > 0) komposisiBatch.push(`${nUraian} soal URAIAN (Esai)`);

        const komposisiTotal = jenisSoal
          .filter(({ total }) => total > 0)
          .map(({ kunci, total }) => `${total} ${kunci.toUpperCase()}`)
          .join(", ");
        let systemPrompt = `Anda adalah Evaluator Akademik Ahli di Indonesia.\n`;
        systemPrompt += `Buat bagian ${indeksBatch + 1} dari ${batches.length} untuk satu instrumen asesmen yang terdiri dari total ${totalSoalTarget} soal.\n`;
        systemPrompt += `Pada bagian ini, buat TEPAT ${jumlahDalamBatch} soal nomor ${batch.nomorMulai} sampai ${batch.nomorAkhir}, sesuai komposisi: ${komposisiBatch.join(", ")}. Jangan membuat soal di luar bagian ini.\n`;
        systemPrompt += `Format mutlak agar dapat dibaca parser aplikasi:\n`;
        systemPrompt += `1. Setiap soal WAJIB dibungkus [SOAL_START] di awal dan [SOAL_END] di akhir.\n`;
        systemPrompt += `2. Tepat di bawah [SOAL_START], WAJIB ada [TIPE:jenis] sesuai komposisi bagian ini.\n`;
        systemPrompt += `3. WAJIB sertakan [KUNCI:jawaban] tepat sebelum [SOAL_END].\n`;
        systemPrompt += `4. Jangan gunakan Markdown Table untuk daftar soal, KECUALI tipe JODOHKAN yang wajib memakai tabel Markdown.\n`;
        systemPrompt += `5. Nomori soal berurutan hanya dari ${batch.nomorMulai} sampai ${batch.nomorAkhir}. Jangan menyingkat atau melewati nomor.\n`;
        systemPrompt += `6. Jika satu bacaan/stimulus dipakai beberapa soal, bungkus dengan [WACANA_START:${batch.nomorMulai}-${batch.nomorAkhir}] ... [WACANA_END] sebelum soal pertama yang memakainya.\n`;
        systemPrompt += `Contoh format di bawah hanya contoh, bukan soal yang diminta; jangan menyalin teks atau nomor contohnya.\n\n`;

        if (nPg > 0) {
          const contohOpsi = opsiPG.includes("5 Opsi")
            ? `- A. Jakarta\n- B. Bali\n- C. Papua\n- D. Maluku\n- E. Kalimantan`
            : `- A. Jakarta\n- B. Bali\n- C. Papua\n- D. Maluku`;
          systemPrompt += `CONTOH PG (WAJIB ${opsiPG}):\n[SOAL_START]\n[TIPE:PG]\n1. Apa ibu kota Indonesia?\n${contohOpsi}\n[KUNCI:A]\n[SOAL_END]\n\n`;
        }
        if (nBs > 0) {
          systemPrompt += `CONTOH BS:\n[SOAL_START]\n[TIPE:BS]\n2. Matahari terbit dari barat.\n[KUNCI:Salah]\n[SOAL_END]\n\n`;
        }
        if (nJodoh > 0) {
          systemPrompt += `CONTOH JODOHKAN:\n[SOAL_START]\n[TIPE:JODOHKAN]\n3. Pasangkanlah pernyataan berikut!\n| Pernyataan (Kiri) | Pasangan (Kanan) |\n|---|---|\n| Sapi | Mamalia |\n| Ayam | Unggas |\n[KUNCI:Sapi=Mamalia | Ayam=Unggas]\n[SOAL_END]\n\n`;
        }
        if (nIsian > 0) {
          systemPrompt += `CONTOH ISIAN:\n[SOAL_START]\n[TIPE:ISIAN]\n4. Ibu kota Provinsi Jawa Barat adalah ....\n[KUNCI:Bandung]\n[SOAL_END]\nPENTING: [KUNCI:...] harus berisi jawaban singkat dan eksak.\n\n`;
        }
        if (nUraian > 0) {
          systemPrompt += `CONTOH URAIAN:\n[SOAL_START]\n[TIPE:URAIAN]\n5. Jelaskan makna proklamasi!\n[KUNCI:Kemerdekaan bangsa dari penjajahan]\n[SOAL_END]\n\n`;
        }

        if (pakaiDiagram) systemPrompt += `${instruksiDiagramSVG(formData.mapel)}\nSVG ditulis di dalam badan soal, di antara [TIPE:...] dan [KUNCI:...]. Jangan ada baris kosong di dalam tag <svg>...</svg>.\n\n`;
        if (pakaiIlustrasi) systemPrompt += `${instruksiIlustrasiRaster()}\n\n`;

        systemPrompt += `IDENTITAS INSTRUMEN:\nJenis Ujian: ${formData.jenisUjian}\nMata Pelajaran: ${formData.mapel}\nFase/Kelas: ${formData.fase}/${formData.kelas}\nMateri/CP/TP: ${formData.kompetensiDasar}\n`;
        systemPrompt += `KOMPOSISI KESELURUHAN: tepat ${totalSoalTarget} soal (${komposisiTotal}).\n`;
        systemPrompt += `KOMPOSISI BAGIAN INI: tepat ${jumlahDalamBatch} soal (${komposisiBatch.join(", ")}).\n`;
        systemPrompt += `- Untuk PG, setiap soal WAJIB memiliki opsi persis ${opsiPG}.\n`;
        systemPrompt += `TINGKAT KESULITAN: ${formData.tingkatKesulitan}.\n\n`;

        if (kisiKisiData) {
          const kisiKisiBagian = kisiKisiData.butir.filter((butir) => {
            const nomor = butir.nomorSoal.match(/\d+/g)?.map(Number) || [];
            return (
              nomor.length === 0 ||
              (Math.max(...nomor) >= batch.nomorMulai && Math.min(...nomor) <= batch.nomorAkhir)
            );
          });
          const daftarButir = kisiKisiBagian
            .map(
              (b) =>
                `- No. ${b.nomorSoal} | Tipe: ${b.tipeSoal} | Materi: ${b.materi} | Indikator: ${b.indikator} | Kesukaran: ${b.tingkatKesukaran} | Poin/Bobot: ${b.poin}`
            )
            .join("\n");

          systemPrompt += `ATURAN WAJIB KISI-KISI (${kisiKisiFile?.nama || "Kisi-Kisi"}), khusus nomor ${batch.nomorMulai}-${batch.nomorAkhir}:\n`;
          if (kisiKisiData.ringkasanKesukaran) {
            systemPrompt += `- Sebaran Tingkat Kesukaran: ${kisiKisiData.ringkasanKesukaran}\n`;
          }
          if (kisiKisiData.catatanTambahan) {
            systemPrompt += `- Catatan Khusus: ${kisiKisiData.catatanTambahan}\n`;
          }
          if (daftarButir) systemPrompt += `Rincian butir untuk bagian ini:\n${daftarButir}\n`;
          systemPrompt += `Setiap soal wajib memuat [BOBOT:angka] dan [KESUKARAN:tingkat] sesuai kisi-kisi.\n`;
        }

        systemPrompt += `Di bagian paling bawah, buat tabel kisi-kisi hanya untuk soal nomor ${batch.nomorMulai}-${batch.nomorAkhir}, dengan kolom: No. Soal, No. KD, Kompetensi Dasar, Bentuk Soal, Materi/Topik, Indikator Soal, Aspek Kognitif, Sumber, Level, Tingkat Kesukaran, dan Poin/Bobot.\n`;
        systemPrompt += `Isi No. KD, Kompetensi Dasar, Sumber, dan Level berdasarkan informasi pada identitas atau kisi-kisi yang diberikan; jangan mengarang, isi "-" bila tidak tersedia. Tentukan Aspek Kognitif sesuai tuntutan soal (misalnya C1-C6).`;

        setProgresSoal(
          `Menyusun bagian ${indeksBatch + 1} dari ${batches.length} (soal ${batch.nomorMulai}-${batch.nomorAkhir})`
        );
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            model: "gemini-2.5-pro",
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: "Buat bagian asesmen ini sesuai format dan jumlah yang diminta." },
            ],
          }),
        });
        const responseText = await response.text();
        let data: {
          choices?: { message?: { content?: string } }[];
          error?: string | { message?: string };
          usage?: { total_tokens?: number };
        };
        try {
          data = JSON.parse(responseText);
        } catch {
          if (!response.ok) {
            throw new Error(`Layanan AI gagal (HTTP ${response.status}). Silakan coba lagi.`);
          }
          throw new Error("Respons dari layanan AI tidak valid. Silakan coba lagi.");
        }

        const pesanError =
          typeof data.error === "string" ? data.error : data.error?.message;
        if (!response.ok) {
          throw new Error(pesanError || `Layanan AI gagal (HTTP ${response.status}).`);
        }
        const kontenBagian = data.choices?.[0]?.message?.content?.trim();
        if (!kontenBagian) throw new Error(pesanError || "Gagal mendapatkan respons AI.");
        const jumlahSoalBagian = parseSoalDariMarkdown(kontenBagian).length;
        if (jumlahSoalBagian !== jumlahDalamBatch) {
          throw new Error(
            `Bagian ${indeksBatch + 1} menghasilkan ${jumlahSoalBagian} dari ${jumlahDalamBatch} soal yang diminta.`
          );
        }

        hasilBagian.push(kontenBagian);
        soalSelesai += jumlahDalamBatch;
        setHasil(satukanKisiKisiKeBawah(hasilBagian.join("\n\n")));

        if (data.usage?.total_tokens && data.usage.total_tokens > 0) {
          await addDoc(collection(db, "ai_logs"), {
            aksi: `Generate Asesmen ${formData.jenisUjian}`, pengguna: userName, role: "guru",
            status: "Sukses", tokenDipakai: data.usage.total_tokens, timestamp: serverTimestamp(),
          });
        }
      }

      let konten = satukanKisiKisiKeBawah(hasilBagian.join("\n\n"));
      if (pakaiIlustrasi && hitungPenandaGambar(konten).length > 0) {
        const hasilGambar = await lengkapiGambarRaster(konten, {
          mapel: formData.mapel,
          jenjang: `${formData.fase} / ${formData.kelas}`,
          onProgres: setProgresGambar,
        });
        setProgresGambar(null);
        setHasil(hasilGambar.konten);
        konten = hasilGambar.konten;
        if (hasilGambar.pesanGagal.length) setCatatanGambar(hasilGambar.pesanGagal);
      }

      // Sumbangkan ke Bank Bersama (identitas dibuang) agar guru lain hemat token.
      void kontribusiBank({
        tipe: "Asesmen", mapel: formData.mapel, fase: formData.fase, kelas: formData.kelas,
        topik: formData.kompetensiDasar, materi: formData.kompetensiDasar, konten, identitas: identitasKu(),
      });
    } catch (error: unknown) {
      const pesan = error instanceof Error ? error.message : "Terjadi kesalahan saat membuat soal.";
      if (soalSelesai > 0) {
        alert(`Generate terhenti setelah ${soalSelesai} dari ${totalSoalTarget} soal. Hasil bagian yang selesai tetap tersedia.\n\n${pesan}`);
      } else {
        alert(`Terjadi kesalahan: ${pesan}`);
      }
    } finally {
      setIsGenerating(false);
      setProgresSoal("");
      setProgresGambar(null);
    }
  };

  const handleAnalisisAI = async (e: FormEvent) => {
    e.preventDefault();
    if (!analisisInput || aiTokens <= 0) return;
    setIsAnalyzing(true);
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          model: "gemini-2.5-pro",
          messages: [{ role: "user", content: `Bertindaklah sebagai ahli evaluasi pendidikan. Analisis data butir soal berikut dan berikan evaluasi tingkat kesukaran, daya pembeda, serta rekomendasi tindak lanjut yang spesifik:\n\n${analisisInput}` }],
        }),
      });
      const data = await res.json();
      setAnalisisHasil(data.choices?.[0]?.message?.content || "Tidak ada hasil analisis.");
    } catch {
      alert("Terjadi kesalahan saat menganalisis data.");
    }
    setIsAnalyzing(false);
  };

  const handleFeedbackAI = async (e: FormEvent) => {
    e.preventDefault();
    if (aiTokens <= 0) return;
    setIsGeneratingFeedback(true);
    try {
      const idToken = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          model: "gemini-2.5-pro",
          messages: [{ role: "user", content: `Buatkan feedback rapor formatif yang memotivasi, personal, dan konstruktif (pendekatan Kurikulum Merdeka) untuk siswa berikut:\nNama: ${feedbackData.nama}\nNilai: ${feedbackData.nilai}\nCatatan Guru: ${feedbackData.catatan}\n\nGunakan bahasa positif, apresiatif, dan berikan saran perbaikan yang jelas.` }],
        }),
      });
      const data = await res.json();
      setFeedbackHasil(data.choices?.[0]?.message?.content || "Tidak ada hasil.");
    } catch {
      alert("Terjadi kesalahan saat membuat feedback.");
    }
    setIsGeneratingFeedback(false);
  };

  /* ---------------------------- UJIAN CBT --------------------------- */

  const buatUjian = async () => {
    if (!kelasAktifId || !userUid) return alert("Pilih kelas terlebih dahulu.");
    if (!formUjian.judul.trim()) return alert("Judul ujian wajib diisi.");

    let soalAwal: Soal[] = [];
    if (formUjian.sumberSoal === "koleksi" && formUjian.koleksiId) {
      const koleksi = riwayatAsesmen.find((k) => k.id === formUjian.koleksiId);
      soalAwal = parseSoalDariMarkdown(koleksi?.konten || "");
      if (soalAwal.length === 0) {
        if (!confirm("Tidak ada butir soal yang terbaca dari koleksi tersebut. Lanjutkan dengan naskah kosong?")) return;
      }
    }

    try {
      const ref = await addDoc(collection(db, "bank_soal"), {
        kelasId: kelasAktifId,
        guruId: userUid,
        npsn: npsnGuru || "",
        pengaturan: {
          judul: formUjian.judul.trim(),
          jenisUjian: formUjian.jenisUjian,
          waktuMenit: Number(formUjian.waktuMenit) || 60,
          waktuMulai: formUjian.waktuMulai,
          waktuSelesai: formUjian.waktuSelesai,
          opsiPG,
          dibuka: formUjian.dibuka,
          hanyaSekali: formUjian.hanyaSekali,
          izinkanBantuanAI: formUjian.izinkanBantuanAI,
        },
        remidiDiizinkan: [],
        soal: soalAwal,
        totalSkor: totalBobot(soalAwal),
        timestamp: serverTimestamp(),
      });
      if (userUid) {
        void arsipkanKeMasterDokumen({
          idSumber: ref.id,
          sumberKoleksi: "bank_soal",
          kategori: "asesmen",
          judul: formUjian.judul.trim(),
          tipe: formUjian.jenisUjian || "Bank Soal CBT",
          guruId: userUid,
          namaGuru: userName || "",
          soal: soalAwal,
        });
      }
      setShowModalUjian(false);
      setFormUjian({ judul: "", jenisUjian: "Ulangan Harian", waktuMenit: 60, waktuMulai: "", waktuSelesai: "", sumberSoal: "manual", koleksiId: "", dibuka: true, hanyaSekali: true, izinkanBantuanAI: true });
      setUjianAktifId(ref.id);
      setSubTabUjian("soal");
    } catch (error) {
      console.error("Gagal membuat ujian:", error);
      alert("Gagal membuat ujian.");
    }
  };

  const hapusUjian = async (id: string) => {
    if (!confirm("Hapus ujian ini beserta seluruh butir soalnya?")) return;
    await deleteDoc(doc(db, "bank_soal", id));
    void tandaiDihapusGuru("bank_soal", id);
    if (ujianAktifId === id) setUjianAktifId("");
  };

  const toggleStatusUjian = async (id: string, dibukaSaatIni: boolean) => {
    try {
      await updateDoc(doc(db, "bank_soal", id), { "pengaturan.dibuka": !dibukaSaatIni });
    } catch {
      alert("Gagal mengubah status akses ujian.");
    }
  };

  const toggleHanyaSekali = async (id: string, saatIni: boolean) => {
    try {
      await updateDoc(doc(db, "bank_soal", id), { "pengaturan.hanyaSekali": !saatIni });
    } catch {
      alert("Gagal mengubah pengaturan batas pengerjaan.");
    }
  };

  const toggleIzinkanAI = async (id: string, saatIni: boolean) => {
    try {
      await updateDoc(doc(db, "bank_soal", id), { "pengaturan.izinkanBantuanAI": !saatIni });
    } catch {
      alert("Gagal mengubah izin bantuan AI.");
    }
  };

  const aturRemidiSiswa = async (ujianId: string, siswaUid: string, izinkan: boolean) => {
    if (!siswaUid) return;
    try {
      await updateDoc(doc(db, "bank_soal", ujianId), {
        remidiDiizinkan: izinkan ? arrayUnion(siswaUid) : arrayRemove(siswaUid),
      });
    } catch {
      alert("Gagal memperbarui izin remidi.");
    }
  };

  const bukaRemidiMassal = async (ujianId: string, daftarUid: string[]) => {
    const unik = Array.from(new Set(daftarUid.filter(Boolean)));
    if (unik.length === 0) return alert("Tidak ada siswa yang memenuhi kriteria remidi.");
    try {
      await updateDoc(doc(db, "bank_soal", ujianId), {
        remidiDiizinkan: arrayUnion(...unik),
      });
    } catch {
      alert("Gagal membuka remidi massal.");
    }
  };

  const simpanNilaiManual = async (
    hasilId: string,
    skorManual: Record<string, number>,
    skor: number,
    skorMaks: number,
    nilai: number
  ) => {
    try {
      await updateDoc(doc(db, "jawaban_siswa", hasilId), {
        skorManual,
        skor,
        skorMaks,
        nilai,
      });
    } catch {
      alert("Gagal menyimpan penilaian manual.");
    }
  };

  const identitasUjian: IdentitasUjian = useMemo(
    () => ({
      judul: ujianAktif?.pengaturan?.judul || "Naskah Ujian",
      mapel: kelasAktif?.mapel || formData.mapel || "-",
      kelas: kelasAktif?.nama || formData.kelas || "-",
      waktuMenit: ujianAktif?.pengaturan?.waktuMenit || 60,
      jenisUjian: ujianAktif?.pengaturan?.jenisUjian || "Ujian",
      tanggal: ujianAktif?.pengaturan?.waktuMulai
        ? new Date(ujianAktif.pengaturan.waktuMulai).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
        : "",
    }),
    [ujianAktif, kelasAktif, formData.mapel, formData.kelas]
  );

  /* ----------------------------- EKSPOR ----------------------------- */

  const handleExportToGoogle = async (type: "Docs" | "Sheets") => {
    if (!pdfRef.current) return;
    setIsExportingGoogle(true);
    setGoogleExportType(type);
    try {
      const html = `<div style="font-family:'Times New Roman',serif;font-size:12pt;line-height:1.5">${pdfRef.current.innerHTML}</div>`;
      await navigator.clipboard.write([new window.ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }) })]);
      setTimeout(() => {
        setIsExportingGoogle(false);
        setGoogleExportType(null);
        alert(`✅ Format dokumen tersalin.\nTekan CTRL + V pada lembar kosong Google ${type}.`);
        window.open(type === "Docs" ? "https://docs.new" : "https://sheets.new", "_blank");
      }, 1500);
    } catch {
      setIsExportingGoogle(false);
      setGoogleExportType(null);
      alert("Browser tidak mendukung penyalinan otomatis. Gunakan tombol Word.");
    }
  };

  const handleDownloadWord = () => {
    if (!pdfRef.current) return;
    const printHtml = pdfRef.current.innerHTML.replace(/class="markdown-body"/g, "");
    const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Asesmen</title><style>@page WordSection1{size:595.3pt 841.9pt;margin:2.54cm}div.WordSection1{page:WordSection1}body,p,li,td,th,h1,h2,h3,h4,div{font-family:'Times New Roman',Times,serif!important;font-size:12pt!important;color:black!important;line-height:1.5;text-align:justify}h1{font-size:14pt!important;font-weight:bold!important;margin-bottom:12pt;text-align:center;text-transform:uppercase}h2,h3{font-size:12pt!important;font-weight:bold!important;margin-top:12pt;margin-bottom:6pt;text-align:left;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-top:12pt;margin-bottom:15pt;border:1pt solid black!important;word-wrap:break-word}td,th{border:1pt solid black!important;padding:6pt 8pt;vertical-align:top;text-align:left}th{background-color:#f2f2f2;font-weight:bold!important;text-align:center}p{margin-bottom:10pt}ul,ol{margin-left:20pt;margin-bottom:10pt}li{margin-bottom:6pt;text-align:justify}img,svg{max-width:100%;height:auto}.kop-surat table,.kop-surat td,.header-table td,.header-table th{border:none!important}.teks-arab{font-family:'Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}</style></head><body><div class="WordSection1">${printHtml}</div></body></html>`;
    const a = document.createElement("a");
    document.body.appendChild(a);
    a.href = "data:application/vnd.ms-word;charset=utf-8," + encodeURIComponent(header);
    a.download = `Asesmen_${formData.mapel || "Dokumen"}.doc`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    a.click();
    document.body.removeChild(a);
  };

  const handlePrintPDF = () => {
    if (!pdfRef.current) return;
    const printContent = pdfRef.current.innerHTML;
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:absolute;top:-9999px;left:-9999px;width:210mm;height:100vh";
    document.body.appendChild(iframe);
    iframe.contentWindow?.document.open();
    iframe.contentWindow?.document.write(`<html><head><title>Cetak PDF</title><style>@page{size:A4 portrait;margin:2cm}body{font-family:'Times New Roman',Times,serif!important;font-size:12pt!important;line-height:1.5!important;color:#000;text-align:justify}h1{text-align:center;font-size:14pt;margin-bottom:1.5rem;font-weight:bold;text-transform:uppercase}h2{font-size:12pt;margin-top:1.5rem;margin-bottom:.5rem;font-weight:bold;text-transform:uppercase;text-align:left}h3{font-size:12pt;margin-top:1rem;margin-bottom:.5rem;font-weight:bold;text-align:left}table{width:100%;border-collapse:collapse;margin-top:1rem;margin-bottom:1.5rem;border:1pt solid #000;word-wrap:break-word}th,td{border:1pt solid #000;padding:6px 8px;text-align:left;vertical-align:top}th{background-color:#f2f2f2;font-weight:bold;text-align:center}tr{page-break-inside:avoid}ul,ol{margin-left:20px;margin-bottom:10px}li{margin-bottom:6px;text-align:justify}p{margin-bottom:10px}img,svg{max-width:100%;height:auto;page-break-inside:avoid}.kop-surat table,.kop-surat td,.header-table td,.header-table th{border:none!important}.teks-arab{font-family:'Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}</style></head><body>${printContent}</body></html>`);
    iframe.contentWindow?.document.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 500);
  };

  const sanitasiHasil = formatMatematikaDanArab(
    satukanKisiKisiKeBawah(bersihkanSvg(hasil))
      .replace(/\[WACANA_START(?::[^\]]*)?\]\n?/gi, "")
      .replace(/\[WACANA_END\]\n?/gi, "")
      .replace(/\[SOAL_START\]\n?/gi, "")
      .replace(/\[SOAL_END\]\n?/gi, "")
      .replace(/\[TIPE:(.*?)\]\n?/gi, "**Tipe Soal:** $1\n\n")
      .replace(/\[BOBOT:(.*?)\]\n?/gi, "**Poin/Bobot:** $1\n\n")
      .replace(/\[KESUKARAN:(.*?)\]\n?/gi, "**Tingkat Kesukaran:** $1\n\n")
      .replace(/\[KUNCI:([\s\S]*?)\]\n?/gi, "\n> **Kunci Jawaban:** $1\n\n")
      .replace(/^(\d+)\.\s+/gm, "**$1.** ")
  );

  if (isLoading) return <MemuatHalaman label="Memuat Pusat Asesmen..." />;

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-7xl mx-auto w-full space-y-4 md:space-y-5 pb-4"
    >
      <AnimatePresence>
        {isExportingGoogle && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-white/85 backdrop-blur-sm p-4">
            <div className="flex flex-col items-center text-center p-6 bg-white shadow-2xl rounded-2xl border border-slate-200 max-w-sm">
              <Loader2 size={40} className={`animate-spin mb-4 ${googleExportType === "Docs" ? "text-blue-500" : "text-emerald-500"}`} />
              <h3 className={`font-bold text-base text-slate-800`}>Menyiapkan Format...</h3>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ModalKoleksi
        buka={showKoleksi}
        judul="Koleksi Asesmen Saya"
        daftar={riwayatAsesmen}
        docIdAktif={docId}
        onTutup={() => setShowKoleksi(false)}
        onPilih={(r) => {
          const jenis = ekstrakJenisUjian(r.tipe);
          setFormData((prev) => ({
            ...prev,
            mapel: r.mapel || prev.mapel,
            kelas: r.kelas || prev.kelas,
            kompetensiDasar: r.topik || prev.kompetensiDasar,
            jenisUjian: jenis || prev.jenisUjian,
          }));
          setHasil(r.konten || "");
          setKontenHtml(r.kontenHtml || "");
          kontenTersimpanRef.current = (r.konten || "") + "\u0000" + (r.kontenHtml || "");
          setStatusSimpan("tersimpan");
          setDocId(r.id);
          setShowKoleksi(false);
          setActiveTab("generator");
        }}
        onHapus={async (id) => {
          if (!confirm("Hapus dokumen asesmen ini?")) return;
          await deleteDoc(doc(db, "modul_ajar", id));
          void tandaiDihapusGuru("modul_ajar", id);
          if (docId === id) { setHasil(""); setDocId(""); setStatusSimpan("kosong"); }
        }}
      />

      <ModalKoleksi
        buka={showModulModal}
        judul="Ambil Data dari Modul Ajar"
        daftar={modulAjarList}
        docIdAktif=""
        onTutup={() => setShowModulModal(false)}
        onPilih={(m) => {
          setFormData((prev) => ({ ...prev, mapel: m.mapel || "", kelas: m.kelas || "", fase: m.fase || prev.fase, kompetensiDasar: m.topik || m.materi || "" }));
          setShowModulModal(false);
        }}
      />

      {/* HEADER */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <h1 className={`text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 flex items-center gap-2`}>
            <Target className="text-blue-600 shrink-0" size={24} /> Pusat Asesmen
          </h1>
          <p className="text-slate-500 text-[12px] sm:text-sm mt-1.5 leading-relaxed">
            Menyusun kisi-kisi & bank soal, menyelenggarakan E-Ujian (CBT), mencetak naskah dan LJK, hingga koreksi.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <button onClick={() => setShowKoleksi(true)} className="flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 px-3.5 rounded-xl text-xs font-bold shadow-sm transition-colors">
            <History size={14} /> Koleksi
          </button>
          <div className="flex-1 sm:flex-none min-h-[40px] flex items-center justify-center gap-2 bg-amber-50 border border-amber-200 text-amber-700 px-3.5 rounded-xl text-xs font-bold shadow-sm">
            <Coins size={14} className="text-amber-500" /> {aiTokens.toLocaleString("id-ID")}
          </div>
        </div>
      </header>

      <StatusKop kop={kop} npsn={npsnGuru} lembagaDitemukan={lembagaDitemukan} />

      {/* TAB BAR */}
      <nav aria-label="Bagian asesmen" className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200">
          {TABS.map(({ id, label, ikon: Ikon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`shrink-0 min-h-[44px] px-3.5 text-[12px] font-bold flex items-center gap-1.5 border-b-2 transition-colors ${
                activeTab === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              <Ikon size={15} /> {label}
            </button>
          ))}
        </div>
      </nav>

      {/* ---------------------- TAB: GENERATOR ---------------------- */}
      {activeTab === "generator" && (
        <div className="space-y-4 md:space-y-5">
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
              <h2 className={`text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2`}>
                <FileQuestion size={17} className="text-slate-600" /> Parameter Asesmen
              </h2>
              <button type="button" onClick={() => setShowModulModal(true)} className="min-h-[38px] flex items-center gap-1.5 px-3 bg-white text-slate-700 hover:text-blue-700 hover:border-blue-200 rounded-lg text-[11px] font-bold border border-slate-200 transition-colors">
                <BookOpen size={14} /> Ambil dari Modul Ajar
              </button>
            </div>

            <form onSubmit={handleGenerateAI} className="p-4 sm:p-5 md:p-6 space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                <div className="bg-slate-50/80 p-4 sm:p-5 rounded-xl border border-slate-200 space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <Bidang label="Fase / Kelas">
                      <input type="text" required placeholder="Cth: Fase D / VII" value={formData.fase} onChange={(e) => setFormData({ ...formData, fase: e.target.value })} className={gayaInput} />
                    </Bidang>
                    <Bidang label="Kelas">
                      <input type="text" placeholder="Cth: VII A" value={formData.kelas} onChange={(e) => setFormData({ ...formData, kelas: e.target.value })} className={gayaInput} />
                    </Bidang>
                  </div>
                  <Bidang label="Mata Pelajaran">
                    <input type="text" required placeholder="Cth: Matematika" value={formData.mapel} onChange={(e) => setFormData({ ...formData, mapel: e.target.value })} className={gayaInput} />
                  </Bidang>
                  <Bidang label="Capaian / Tujuan Pembelajaran / Topik">
                    <textarea required rows={3} placeholder="Materi, TP, atau CP yang akan diujikan..." value={formData.kompetensiDasar} onChange={(e) => setFormData({ ...formData, kompetensiDasar: e.target.value })} className={`${gayaInput} py-2.5 resize-y`} />
                  </Bidang>

                  <div className="pt-1">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                        <FileText size={13} className="text-blue-600" /> Upload File Kisi-Kisi <span className="text-[10px] font-medium text-slate-400">(Opsional)</span>
                      </span>
                      {kisiKisiFile && (
                        <button type="button" onClick={hapusKisiKisi} className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1">
                          <X size={12} /> Hapus
                        </button>
                      )}
                    </div>

                    <input
                      ref={kisiInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.md"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUploadKisiKisi(file);
                      }}
                    />

                    {!kisiKisiData ? (
                      <button
                        type="button"
                        disabled={sedangBacaKisi}
                        onClick={() => kisiInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const file = e.dataTransfer.files?.[0];
                          if (file && !sedangBacaKisi) void handleUploadKisiKisi(file);
                        }}
                        className="w-full px-3.5 py-3 border-2 border-dashed border-slate-300 hover:border-blue-400 bg-white hover:bg-blue-50/40 rounded-xl transition-colors flex flex-col items-center justify-center text-center gap-1 disabled:opacity-60"
                      >
                        {sedangBacaKisi ? (
                          <>
                            <Loader2 size={18} className="animate-spin text-blue-600" />
                            <span className="text-[12px] font-bold text-blue-700">Membaca kisi-kisi & menyesuaikan isian...</span>
                          </>
                        ) : (
                          <>
                            <Upload size={17} className="text-slate-500" />
                            <span className="text-[12px] font-bold text-slate-700">Pilih atau seret file kisi-kisi ke sini</span>
                            <span className="text-[10px] text-slate-400">PDF, Gambar/Foto, CSV, atau TXT (maks. 10 MB) — isian, poin & kesukaran otomatis menyesuaikan</span>
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-[12px] font-bold text-slate-800 truncate">{kisiKisiFile?.nama}</p>
                              <p className="text-[10px] text-emerald-700 font-medium">
                                {kisiKisiData.butir.length} entri kisi-kisi • Total Poin: {kisiKisiData.totalPoin}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => kisiInputRef.current?.click()}
                            className="shrink-0 text-[11px] font-bold text-blue-600 hover:text-blue-700 px-2 py-1 rounded-lg bg-blue-50"
                          >
                            Ganti
                          </button>
                        </div>

                        {kisiKisiData.ringkasanKesukaran && (
                          <p className="text-[11px] text-slate-600 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-100">
                            <span className="font-bold text-slate-700">Kesukaran:</span> {kisiKisiData.ringkasanKesukaran}
                          </p>
                        )}

                        {kisiKisiData.butir.length > 0 && (
                          <div>
                            <button
                              type="button"
                              onClick={() => setLihatDetailKisi((v) => !v)}
                              className="text-[11px] font-bold text-slate-600 hover:text-blue-700 flex items-center gap-1"
                            >
                              {lihatDetailKisi ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              {lihatDetailKisi ? "Sembunyikan rincian kisi-kisi" : `Lihat ${kisiKisiData.butir.length} rincian butir kisi-kisi`}
                            </button>
                            {lihatDetailKisi && (
                              <div className="mt-2 max-h-44 overflow-y-auto border border-slate-200 rounded-lg">
                                <table className="w-full text-[10px] text-left">
                                  <thead className="bg-slate-50 text-slate-600 sticky top-0">
                                    <tr>
                                      <th className="px-2 py-1.5 font-bold">No</th>
                                      <th className="px-2 py-1.5 font-bold">Tipe</th>
                                      <th className="px-2 py-1.5 font-bold">Indikator</th>
                                      <th className="px-2 py-1.5 font-bold">Kesukaran</th>
                                      <th className="px-2 py-1.5 font-bold text-right">Poin</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {kisiKisiData.butir.map((b, i) => (
                                      <tr key={i} className="text-slate-700">
                                        <td className="px-2 py-1 font-semibold">{b.nomorSoal}</td>
                                        <td className="px-2 py-1">{b.tipeSoal}</td>
                                        <td className="px-2 py-1 max-w-[160px] truncate" title={b.indikator}>{b.indikator || b.materi}</td>
                                        <td className="px-2 py-1">{b.tingkatKesukaran}</td>
                                        <td className="px-2 py-1 text-right font-bold">{b.poin}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {kisiKisiError && (
                      <p className="mt-1.5 text-[11px] font-medium text-rose-600 flex items-center gap-1">
                        <AlertTriangle size={12} className="shrink-0" /> {kisiKisiError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="bg-[var(--paper)] p-4 sm:p-5 rounded-[6px] border border-[var(--rule)] space-y-2.5">
                    <p className="font-ljk-mono text-[11px] font-bold text-[#15171C] uppercase tracking-[0.12em] flex items-center gap-1.5">
                      <ImageIcon size={13} /> Gambar pada Soal
                    </p>
                    <SaklarOpsi aktif={pakaiDiagram} onUbah={setPakaiDiagram} ikon={Shapes} judul="Diagram presisi (SVG)" keterangan="Bangun datar, garis bilangan, grafik. Tajam saat naskah dicetak." disarankan={mapelPerluDiagram} />
                    <SaklarOpsi aktif={pakaiIlustrasi} onUbah={setPakaiIlustrasi} ikon={ImageIcon} judul="Ilustrasi kontekstual (AI)" keterangan="Gambar situasi untuk soal cerita. Memakai token tambahan." />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <p className="text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <ListOrdered size={14} /> Komposisi Instrumen Soal
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                  <Bidang label="Jenis Ujian">
                    <select value={formData.jenisUjian} onChange={(e) => setFormData({ ...formData, jenisUjian: e.target.value })} className={gayaInput}>
                      <option>Ulangan Harian</option><option>Asesmen Formatif</option>
                      <option>Sumatif Tengah Semester</option><option>Sumatif Akhir Semester</option><option>Try Out</option>
                    </select>
                  </Bidang>
                  <Bidang label="Tingkat Kesulitan">
                    <select value={formData.tingkatKesulitan} onChange={(e) => setFormData({ ...formData, tingkatKesulitan: e.target.value })} className={gayaInput}>
                      <option>Campuran (Proporsional)</option><option>HOTS (Tingkat Tinggi)</option><option>MOTS (Tingkat Sedang)</option>
                    </select>
                  </Bidang>
                  <Bidang label="Opsi Pilihan Ganda">
                    <select value={opsiPG} onChange={(e) => setOpsiPG(e.target.value)} className={gayaInput}>
                      <option>A - D (4 Opsi)</option><option>A - E (5 Opsi)</option>
                    </select>
                  </Bidang>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:gap-2 bg-slate-50 p-2.5 sm:p-3 rounded-xl border border-slate-200">
                  {([
                    ["pg", "PG"], ["bs", "B/S"], ["jodoh", "Jodoh"], ["isian", "Isian"], ["uraian", "Esai"],
                  ] as const).map(([kunci, label]) => (
                    <div key={kunci} className="text-center min-w-0">
                      <label className="block text-[10px] font-bold text-slate-600 mb-1.5 truncate">{label}</label>
                      <input
                        type="number" min="0" max={MAKSIMAL_SOAL_PER_INSTRUMEN} step="1" inputMode="numeric"
                        value={jumlah[kunci]}
                        onChange={(e) => setJumlah({ ...jumlah, [kunci]: e.target.value })}
                        className="w-full min-h-[42px] px-1 text-center border border-slate-300 rounded-lg text-[13px] font-bold outline-none focus:border-blue-500 bg-white"
                      />
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-slate-500 text-right">
                  Maksimal {MAKSIMAL_SOAL_PER_INSTRUMEN} soal total per instrumen. Generate banyak soal akan diproses bertahap.
                </p>
              </div>

              <button type="submit" disabled={isGenerating || bankMemeriksa} className="w-full min-h-[52px] bg-slate-900 hover:bg-blue-700 text-white rounded-xl text-sm font-black tracking-wider uppercase flex items-center justify-center gap-2 transition-colors shadow-md disabled:opacity-50 active:scale-[0.98]">
                {(isGenerating || bankMemeriksa) ? <Loader2 size={19} className="animate-spin" /> : <BrainCircuit size={19} />}
                {bankMemeriksa ? "Memeriksa Bank Bersama..." : isGenerating ? progresSoal || "Menyusun Butir Soal..." : "Generate Instrumen Asesmen"}
              </button>
              <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
                <Library size={12} /> Bank Bersama diperiksa dulu — jika cocok, muat tanpa token lalu revisi seperlunya.
              </p>
            </form>
          </section>

          {/* KANVAS */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen size={18} className="text-slate-600 shrink-0" />
                <div className="min-w-0">
                  <h2 className={`font-bold text-slate-800 text-sm uppercase tracking-wide`}>Kanvas Tinjauan</h2>
                  <IndikatorSimpan status={statusSimpan} />
                </div>
              </div>
              {hasil && (
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full lg:w-auto">
                  <TombolEkspor onClick={handleDownloadWord} ikon={FileDown} label="Word" />
                  <TombolEkspor onClick={() => handleExportToGoogle("Docs")} ikon={Cloud} label="G-Docs" nuansa="blue" />
                  <TombolEkspor onClick={handlePrintPDF} ikon={Printer} label="Cetak PDF" />
                  <TombolEkspor
                    onClick={() => {
                      const parsed = parseSoalDariMarkdown(hasil);
                      if (parsed.length === 0) return alert("Tidak ada butir soal yang terbaca dari dokumen ini.");
                      if (!kelasAktifId) return alert("Buat atau pilih kelas terlebih dahulu pada tab E-Ujian.");
                      setFormUjian((p) => ({
                        ...p,
                        judul: [
                          formData.jenisUjian,
                          [formData.mapel, formData.kelas ? `Kelas ${formData.kelas}` : ""].filter(Boolean).join(" "),
                        ]
                          .filter(Boolean)
                          .join(" — "),
                        jenisUjian: formData.jenisUjian,
                        sumberSoal: "koleksi",
                        koleksiId: docId,
                      }));
                      setActiveTab("ujian");
                      setShowModalUjian(true);
                    }}
                    ikon={ClipboardList}
                    label="Jadikan E-Ujian"
                    nuansa="emerald"
                  />
                  <button
                    onClick={() => setEditorBuka(true)}
                    className="col-span-2 sm:col-span-1 shrink-0 min-h-[40px] px-3.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border shadow-sm bg-slate-900 hover:bg-slate-800 text-white border-slate-900"
                  >
                    <Pencil size={15} /> Edit Dokumen
                  </button>
                </div>
              )}
            </div>

            {catatanGambar.length > 0 && (
              <div className="mx-4 mt-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                <p className="font-bold flex items-center gap-1.5 mb-1"><AlertTriangle size={13} /> Sebagian ilustrasi gagal dibuat</p>
                <ul className="list-disc pl-4 space-y-0.5">{catatanGambar.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </div>
            )}

            <div className="bg-slate-100 p-2 sm:p-5 md:p-8 relative min-h-[360px]">
              {isGenerating ? (
                <OverlayProses
                  judul={progresGambar ? "Membuat Ilustrasi..." : progresSoal ? "Menyusun Soal..." : "Menyusun Soal & Kisi-Kisi..."}
                  keterangan={progresGambar
                    ? `Gambar ${Math.min(progresGambar.selesai + 1, progresGambar.total)} dari ${progresGambar.total}`
                    : progresSoal || "Memastikan keselarasan sosiokultural pada setiap butir soal."}
                  progres={progresGambar}
                />
              ) : hasil ? (
                <div className="bg-white shadow-lg border border-slate-300 rounded-xl sm:rounded-none p-3.5 sm:p-8 md:p-12 mx-auto w-full max-w-4xl overflow-hidden">
                  <div ref={pdfRef} className="markdown-body w-full max-w-full">
                    <style>{gayaKanvas}</style>
                    {kontenHtml ? (
                      <div dangerouslySetInnerHTML={{ __html: bersihkanSvg(kontenHtml) }} />
                    ) : (<>
                    {kopTerisi(kop) ? (
                      <KopSurat kop={kop} judulDokumen={`INSTRUMEN ASESMEN — ${formData.jenisUjian.toUpperCase()}`} subJudul={`${formData.mapel} • Fase/Kelas ${formData.fase}/${formData.kelas}`} />
                    ) : (
                      <div style={{ textAlign: "center", marginBottom: "24pt" }}>
                        <h1 style={{ fontSize: "14pt", fontWeight: "bold", textTransform: "uppercase", margin: "0 0 4pt" }}>DOKUMEN INSTRUMEN ASESMEN</h1>
                        <p style={{ fontSize: "12pt", margin: 0, fontWeight: "bold" }}>{formData.jenisUjian} — {formData.mapel}</p>
                        <p style={{ fontSize: "12pt", margin: 0 }}>Fase / Kelas: {formData.fase} / {formData.kelas}</p>
                      </div>
                    )}
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeRaw]}
                      urlTransform={(url) => (url.startsWith("data:image/") ? url : defaultUrlTransform(url))}
                      components={{
                        table: ({ ...props }) => <div className="table-wrapper"><table {...props} /></div>,
                        /* eslint-disable-next-line @next/next/no-img-element */
                        img: ({ ...props }) => {
                          if (!props.src) return null;
                          return <img {...props} alt={props.alt || ""} loading="lazy" />;
                        },
                      }}
                    >
                      {sanitasiHasil}
                    </ReactMarkdown>
                    </>)}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-14 sm:py-20">
                  <Globe size={40} className="mb-4 text-slate-300" />
                  <p className="text-sm font-bold text-slate-600 uppercase tracking-widest">Kanvas Kosong</p>
                  <p className="text-[12px] sm:text-sm text-slate-500 mt-2 max-w-sm leading-relaxed px-4">
                    Tentukan parameter di atas. Hasilnya tersimpan otomatis dan dapat langsung dijadikan naskah E-Ujian.
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ----------------------- TAB: E-UJIAN ----------------------- */}
      {activeTab === "ujian" && (
        <div className="space-y-4">
          <PemilihKelas kelasList={kelasList} kelasAktifId={kelasAktifId} onPilih={(id) => { setKelasAktifId(id); setUjianAktifId(""); }} />

          {!kelasAktifId ? (
            <KotakKosong ikon={GraduationCap} judul="Belum ada kelas" pesan="Buat kelas terlebih dahulu di menu Kelas, lalu kembali ke sini untuk menyusun E-Ujian." />
          ) : !ujianAktif ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12px] font-bold text-slate-700">
                  {ujianList.length} ujian pada {kelasAktif?.nama}
                </p>
                <button onClick={() => setShowModalUjian(true)} className="min-h-[42px] px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors active:scale-[0.98]">
                  <Plus size={15} /> Ujian Baru
                </button>
              </div>

              {ujianList.length === 0 ? (
                <KotakKosong ikon={ClipboardList} judul="Belum ada ujian" pesan="Buat ujian baru, lalu susun butir soal secara manual atau tarik dari koleksi hasil generate AI." />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {ujianList.map((u) => (
                    <KartuUjian
                      key={u.id}
                      ujian={u}
                      onBuka={() => { setUjianAktifId(u.id); setSubTabUjian("soal"); }}
                      onHapus={() => hapusUjian(u.id)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
                <button onClick={() => setUjianAktifId("")} className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mb-2.5">
                  <ChevronLeft size={14} /> Kembali ke daftar ujian
                </button>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className={`text-base sm:text-lg font-bold text-slate-900 leading-tight`}>
                      {ujianAktif.pengaturan?.judul}
                    </h2>
                    <p className="text-[11px] text-blue-700 font-bold uppercase tracking-wider mt-0.5">{ujianAktif.pengaturan?.jenisUjian}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void toggleStatusUjian(ujianAktif.id, ujianAktif.pengaturan?.dibuka !== false)}
                      className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition-colors ${
                        ujianAktif.pengaturan?.dibuka !== false
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                          : "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                      }`}
                    >
                      {ujianAktif.pengaturan?.dibuka !== false ? <Unlock size={13} /> : <Lock size={13} />}
                      {ujianAktif.pengaturan?.dibuka !== false ? "Ujian Dibuka" : "Ujian Ditutup"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleHanyaSekali(ujianAktif.id, ujianAktif.pengaturan?.hanyaSekali !== false)}
                      className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition-colors ${
                        ujianAktif.pengaturan?.hanyaSekali !== false
                          ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <RotateCcw size={13} />
                      {ujianAktif.pengaturan?.hanyaSekali !== false ? "Hanya 1x Kerjakan" : "Boleh Mengulang"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleIzinkanAI(ujianAktif.id, ujianAktif.pengaturan?.izinkanBantuanAI !== false)}
                      className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition-colors ${
                        ujianAktif.pengaturan?.izinkanBantuanAI !== false
                          ? "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100"
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <Sparkles size={13} />
                      {ujianAktif.pengaturan?.izinkanBantuanAI !== false ? "AI Diizinkan" : "AI Dinonaktifkan"}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <Lencana ikon={Target} teks={`${soalEdit.length} butir`} />
                  <Lencana ikon={Clock} teks={`${ujianAktif.pengaturan?.waktuMenit || 60} menit`} />
                  <Lencana ikon={ListOrdered} teks={`Skor ${totalBobot(soalEdit)}`} />
                  <Lencana ikon={Users} teks={`${hasilPeserta.length} peserta`} />
                </div>
                <p className="text-[11px] text-slate-500 mt-2.5">{ringkasKomposisi(soalEdit)}</p>
                <div className="mt-2"><IndikatorSimpan status={statusSoal} labelKosong="Ujian belum berisi soal" /></div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200">
                {([["soal", "Butir Soal"], ["cetak", "Naskah & LJK"], ["hasil", "Hasil Peserta"]] as const).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => setSubTabUjian(id)}
                    className={`shrink-0 min-h-[42px] px-3.5 text-[12px] font-bold border-b-2 transition-colors ${
                      subTabUjian === id ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {subTabUjian === "soal" && (
                <EditorSoal soal={soalEdit} onUbah={setSoalEdit} jumlahOpsiPG={String(ujianAktif.pengaturan?.opsiPG || opsiPG).includes("5") ? 5 : 4} />
              )}

              {subTabUjian === "cetak" && (
                <PanelCetak
                  soal={soalEdit}
                  identitas={identitasUjian}
                  kop={kop}
                  qrData={JSON.stringify({ uId: ujianAktif.id, kId: kelasAktifId })}
                />
              )}

              {subTabUjian === "hasil" && (
                <TabelHasil
                  hasil={hasilPeserta}
                  ujian={ujianAktif}
                  soal={soalEdit}
                  onAturRemidi={(siswaUid, izinkan) => void aturRemidiSiswa(ujianAktif.id, siswaUid, izinkan)}
                  onRemidiMassal={(daftarUid) => void bukaRemidiMassal(ujianAktif.id, daftarUid)}
                  onSimpanNilaiManual={simpanNilaiManual}
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* ----------------------- TAB: KOREKSI ----------------------- */}
      {activeTab === "koreksi" && (
        <div className="space-y-4">
          <PemilihKelas kelasList={kelasList} kelasAktifId={kelasAktifId} onPilih={(id) => { setKelasAktifId(id); setUjianAktifId(""); }} />

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Ujian yang Dikoreksi</label>
            <select value={ujianAktifId} onChange={(e) => setUjianAktifId(e.target.value)} className={gayaInput}>
              <option value="">Pilih ujian</option>
              {ujianList.map((u) => (
                <option key={u.id} value={u.id}>{u.pengaturan?.judul} ({u.soal?.length || 0} butir)</option>
              ))}
            </select>
          </div>

          {!ujianAktif ? (
            <KotakKosong ikon={ScanLine} judul="Pilih ujian terlebih dahulu" pesan="Pemindai membutuhkan kunci jawaban dari naskah ujian untuk menghitung nilai." />
          ) : soalEdit.length === 0 ? (
            <KotakKosong ikon={AlertTriangle} judul="Ujian belum berisi soal" pesan="Lengkapi butir soal beserta kuncinya pada tab E-Ujian sebelum melakukan koreksi." />
          ) : (
            <PanelKoreksi
              ujianId={ujianAktif.id}
              judulUjian={ujianAktif.pengaturan?.judul || ""}
              kelasNama={kelasAktif?.nama || ""}
              soal={soalEdit}
              daftarSiswa={daftarSiswa.map((s) => ({ id: s.id, nama: s.nama || "Tanpa nama", nisn: s.nisn }))}
            />
          )}
        </div>
      )}

      {/* ----------------------- TAB: ANALISIS ---------------------- */}
      {activeTab === "analisis" && (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2.5 mb-5 border-b border-slate-100 pb-3">
            <BarChart4 size={19} className="text-blue-600" />
            <h2 className={`text-sm sm:text-base font-bold text-slate-800 uppercase tracking-wide`}>
              Analisis Butir Soal & Daya Pembeda
            </h2>
          </div>

          <form onSubmit={handleAnalisisAI} className="space-y-3 max-w-4xl">
            <Bidang label="Data Evaluasi Butir Soal">
              <textarea
                required rows={7} value={analisisInput} onChange={(e) => setAnalisisInput(e.target.value)}
                placeholder="Tempelkan data soal, persentase jawaban benar, atau distribusi opsi jawaban siswa..."
                className={`${gayaInput} py-3 resize-y`}
              />
            </Bidang>
            <button type="submit" disabled={isAnalyzing} className="w-full sm:w-auto min-h-[46px] px-5 bg-slate-900 hover:bg-blue-700 text-white rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition-colors shadow-md disabled:opacity-60">
              {isAnalyzing ? <Loader2 size={17} className="animate-spin" /> : <Sparkles size={17} />} Mulai Analisis AI
            </button>
          </form>

          {analisisHasil && (
            <div className="mt-6 p-4 sm:p-5 bg-blue-50/50 border border-blue-200 rounded-xl prose prose-sm max-w-none">
              <h3 className="text-blue-800 font-bold mb-3 flex items-center gap-2 text-[13px]"><CheckCircle2 size={16} /> Hasil Analisis</h3>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{analisisHasil}</ReactMarkdown>
            </div>
          )}
        </section>
      )}

      {/* ----------------------- TAB: FEEDBACK ---------------------- */}
      {activeTab === "feedback" && (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center gap-2.5 mb-5 border-b border-slate-100 pb-3">
            <MessageSquareHeart size={19} className="text-rose-600" />
            <h2 className={`text-sm sm:text-base font-bold text-slate-800 uppercase tracking-wide`}>
              Generator Evaluasi Formatif
            </h2>
          </div>

          <form onSubmit={handleFeedbackAI} className="space-y-4 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Bidang label="Nama Siswa">
                <input type="text" required value={feedbackData.nama} onChange={(e) => setFeedbackData({ ...feedbackData, nama: e.target.value })} placeholder="Cth: Ahmad Albert" className={gayaInput} />
              </Bidang>
              <Bidang label="Nilai / Capaian">
                <input type="text" required value={feedbackData.nilai} onChange={(e) => setFeedbackData({ ...feedbackData, nilai: e.target.value })} placeholder="Cth: 85 (Berkembang Sesuai Harapan)" className={gayaInput} />
              </Bidang>
            </div>
            <Bidang label="Catatan Perkembangan (Observasi Guru)">
              <textarea required rows={4} value={feedbackData.catatan} onChange={(e) => setFeedbackData({ ...feedbackData, catatan: e.target.value })} placeholder="Cth: Aktif dalam diskusi, empati tinggi, namun kurang teliti pada numerasi dasar..." className={`${gayaInput} py-3 resize-y`} />
            </Bidang>
            <button type="submit" disabled={isGeneratingFeedback} className="w-full sm:w-auto min-h-[46px] px-5 bg-slate-900 hover:bg-rose-600 text-white rounded-xl text-[13px] font-bold flex items-center justify-center gap-2 transition-colors shadow-md disabled:opacity-60">
              {isGeneratingFeedback ? <Loader2 size={17} className="animate-spin" /> : <Bot size={17} />} Susun Narasi Feedback
            </button>
          </form>

          {feedbackHasil && (
            <div className="mt-6 p-4 sm:p-5 bg-rose-50/50 border border-rose-200 rounded-xl prose prose-sm max-w-none">
              <h3 className="text-rose-800 font-bold mb-3 flex items-center gap-2 text-[13px]"><CheckCircle2 size={16} /> Narasi Rapor Evaluasi</h3>
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{feedbackHasil}</ReactMarkdown>
            </div>
          )}
        </section>
      )}

      {/* MODAL BUAT UJIAN */}
      <AnimatePresence>
        {showModalUjian && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm sm:p-4">
            <motion.div
              initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
              className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden"
            >
              <div className="flex justify-between items-center p-4 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><ClipboardList size={16} className="text-blue-600" /> Ujian Baru</h3>
                <button onClick={() => setShowModalUjian(false)} aria-label="Tutup" className="text-slate-400 hover:text-rose-600 bg-white p-2 rounded-lg border border-slate-200"><X size={15} /></button>
              </div>

              <div className="p-4 space-y-3.5 overflow-y-auto custom-scrollbar">
                <Bidang label="Judul Ujian">
                  <input type="text" value={formUjian.judul} onChange={(e) => setFormUjian({ ...formUjian, judul: e.target.value })} placeholder="Cth: Sumatif Bab 3 — Bangun Ruang" className={gayaInput} />
                </Bidang>
                <div className="grid grid-cols-2 gap-3">
                  <Bidang label="Jenis">
                    <select value={formUjian.jenisUjian} onChange={(e) => setFormUjian({ ...formUjian, jenisUjian: e.target.value })} className={gayaInput}>
                      <option>Ulangan Harian</option><option>Asesmen Formatif</option>
                      <option>Sumatif Tengah Semester</option><option>Sumatif Akhir Semester</option><option>Try Out</option>
                    </select>
                  </Bidang>
                  <Bidang label="Durasi (menit)">
                    <input type="number" min={5} inputMode="numeric" value={formUjian.waktuMenit} onChange={(e) => setFormUjian({ ...formUjian, waktuMenit: Number(e.target.value) })} className={gayaInput} />
                  </Bidang>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Bidang label="Mulai">
                    <input type="datetime-local" value={formUjian.waktuMulai} onChange={(e) => setFormUjian({ ...formUjian, waktuMulai: e.target.value })} className={gayaInput} />
                  </Bidang>
                  <Bidang label="Selesai">
                    <input type="datetime-local" value={formUjian.waktuSelesai} onChange={(e) => setFormUjian({ ...formUjian, waktuSelesai: e.target.value })} className={gayaInput} />
                  </Bidang>
                </div>

                <Bidang label="Sumber Butir Soal">
                  <select value={formUjian.sumberSoal} onChange={(e) => setFormUjian({ ...formUjian, sumberSoal: e.target.value })} className={gayaInput}>
                    <option value="manual">Susun manual</option>
                    <option value="koleksi">Tarik dari Koleksi Asesmen AI</option>
                  </select>
                </Bidang>

                {formUjian.sumberSoal === "koleksi" && (
                  <Bidang label="Pilih Koleksi">
                    <select
                      value={formUjian.koleksiId}
                      onChange={(e) => {
                        const id = e.target.value;
                        const dipilih = riwayatAsesmen.find((r) => r.id === id);
                        const jenis = ekstrakJenisUjian(dipilih?.tipe);
                        setFormUjian((prev) => {
                          const jenisBaru = jenis || prev.jenisUjian;
                          const labelMapelKelas = [
                            dipilih?.mapel,
                            dipilih?.kelas ? `Kelas ${dipilih.kelas}` : "",
                          ]
                            .filter(Boolean)
                            .join(" ");
                          return {
                            ...prev,
                            koleksiId: id,
                            jenisUjian: jenisBaru,
                            judul: prev.judul.trim()
                              ? prev.judul
                              : [jenisBaru, labelMapelKelas].filter(Boolean).join(" — "),
                          };
                        });
                      }}
                      className={gayaInput}
                    >
                      <option value="">Pilih dokumen asesmen</option>
                      {riwayatAsesmen.map((r) => (
                        <option key={r.id} value={r.id}>
                          {[r.mapel || "Tanpa Mapel", r.kelas ? `Kelas ${r.kelas}` : ""].filter(Boolean).join(" — ")}
                        </option>
                      ))}
                    </select>
                  </Bidang>
                )}

                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Keamanan & Akses Pengerjaan</p>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-slate-800">Langsung Buka Ujian untuk Siswa</p>
                      <p className="text-[10px] text-slate-500">Matikan jika soal masih disiapkan (status Ditutup).</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formUjian.dibuka}
                      onChange={(e) => setFormUjian({ ...formUjian, dibuka: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-slate-800">Hanya Dikerjakan 1 Kali</p>
                      <p className="text-[10px] text-slate-500">Siswa tidak bisa mengulang, kecuali dibuka remidi oleh guru (nilai lama tetap tercatat).</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formUjian.hanyaSekali}
                      onChange={(e) => setFormUjian({ ...formUjian, hanyaSekali: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded shrink-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-slate-800">Izinkan Bantuan AI (Petunjuk)</p>
                      <p className="text-[10px] text-slate-500">Jika aktif, siswa dapat meminta petunjuk AI dengan memotong saldo token AI milik akun siswa.</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={formUjian.izinkanBantuanAI}
                      onChange={(e) => setFormUjian({ ...formUjian, izinkanBantuanAI: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded shrink-0"
                    />
                  </label>
                </div>
              </div>

              <div className="p-4 border-t border-slate-200 bg-slate-50 flex gap-2">
                <button onClick={() => setShowModalUjian(false)} className="flex-1 min-h-[46px] bg-white border border-slate-300 text-slate-700 rounded-xl text-[12px] font-bold hover:bg-slate-100 transition-colors">
                  Batal
                </button>
                <button onClick={buatUjian} className="flex-1 min-h-[46px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[12px] font-bold transition-colors active:scale-[0.98]">
                  Buat Ujian
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL BANK BERSAMA */}
      <ModalBank
        buka={bankModal}
        hasil={bankHasil}
        onTutup={() => setBankModal(false)}
        onMuat={muatDariBankSoal}
        onGenerate={generateSoalSekarang}
      />

      {/* EDITOR WYSIWYG */}
      <EditorDokumen
        buka={editorBuka}
        htmlAwal={editorBuka ? (pdfRef.current?.innerHTML || "").replace(/<style[\s\S]*?<\/style>/gi, "") : ""}
        judul="Edit Instrumen Asesmen"
        gambarMapel={formData.mapel}
        gambarJenjang={`${formData.fase} / ${formData.kelas}`}
        onTutup={() => setEditorBuka(false)}
        onSimpan={(html) => { setKontenHtml(html); setEditorBuka(false); }}
      />
    </motion.main>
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
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85dvh] overflow-hidden"
          >
            <div className="p-4 border-b border-slate-200 bg-gradient-to-br from-emerald-50 to-white flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0"><Library size={18} /></span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-800">Ditemukan di Bank Bersama</h3>
                  <p className="text-[11px] text-slate-500">Muat tanpa token, lalu revisi sebagian saja.</p>
                </div>
              </div>
              <button onClick={onTutup} aria-label="Tutup" className="text-slate-400 hover:text-rose-600 bg-white p-2 rounded-lg border border-slate-200"><X size={15} /></button>
            </div>
            <div className="p-3 overflow-y-auto custom-scrollbar flex-1 space-y-2">
              {hasil.map((e) => (
                <button key={e.id} onClick={() => onMuat(e)} className="w-full text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/40 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-bold text-slate-800 line-clamp-1">{e.materi || e.topik}</span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded shrink-0">{Math.round((e.skor ?? 0) * 100)}% cocok</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-slate-500">
                    <span>{e.mapel} {e.kelas}</span>
                    <span className="flex items-center gap-1"><Users2 size={11} /> {e.dipakai || 0}x</span>
                    {e.tervalidasi && <span className="text-emerald-600 font-bold flex items-center gap-0.5"><CheckCircle2 size={11} /> tervalidasi</span>}
                  </div>
                </button>
              ))}
            </div>
            <div className="p-3 border-t border-slate-200 bg-slate-50">
              <button onClick={onGenerate} className="w-full min-h-[46px] bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-[12px] font-bold flex items-center justify-center gap-2 transition-colors">
                <Zap size={15} /> Tetap Generate Baru dengan AI (pakai token)
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* ================================ UI ================================ */

const gayaInput =
  "w-full min-h-[44px] px-3 bg-white border border-slate-300 rounded-xl text-[13px] font-medium text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all";

const gayaKanvas = `
  .markdown-body { font-family: 'Times New Roman', Times, serif !important; font-size: 11.5px; line-height: 1.5 !important; color: #000; text-align: left; max-width: 100%; overflow-wrap: break-word; word-break: normal; }
  @media (min-width: 640px) { .markdown-body { font-size: 13px; line-height: 1.55 !important; } }
  @media (min-width: 768px) { .markdown-body { font-size: 12pt; text-align: justify; } }
  .markdown-body p { margin-bottom: 6pt; }
  @media (min-width: 640px) { .markdown-body p { margin-bottom: 8pt; } }
  .markdown-body table { width: 100%; border-collapse: collapse; margin-top: 10pt; margin-bottom: 10pt; }
  .markdown-body th, .markdown-body td { border: 1pt solid #000; padding: 4px 5px; text-align: left; vertical-align: top; overflow-wrap: break-word; word-break: normal; font-size: 10.5px; line-height: 1.4; }
  @media (min-width: 640px) { .markdown-body th, .markdown-body td { padding: 6pt 8pt; font-size: 11pt; line-height: 1.5; } }
  .markdown-body th { background-color: #f2f2f2; font-weight: bold; text-align: center; }
  .markdown-body tr { page-break-inside: avoid; }
  .markdown-body h1 { font-size: 13px; font-weight: bold; text-align: center; margin-bottom: 10pt; text-transform: uppercase; }
  .markdown-body h2 { font-size: 12px; margin-top: 12pt; margin-bottom: 6pt; font-weight: bold; text-transform: uppercase; text-align: left; }
  .markdown-body h3 { font-size: 11.5px; margin-top: 9pt; margin-bottom: 4pt; font-weight: bold; text-align: left; }
  @media (min-width: 640px) {
    .markdown-body h1 { font-size: 1.16em; margin-bottom: 14pt; }
    .markdown-body h2 { font-size: 1.06em; margin-top: 14pt; margin-bottom: 7pt; }
    .markdown-body h3 { font-size: 1em; margin-top: 11pt; margin-bottom: 5pt; }
  }
  .markdown-body ul, .markdown-body ol { padding-left: 16px; margin-bottom: 9pt; margin-top: 3pt; }
  @media (min-width: 640px) { .markdown-body ul, .markdown-body ol { padding-left: 22pt; margin-bottom: 11pt; } }
  .markdown-body li { margin-bottom: 3pt; }
  .markdown-body blockquote { border-left: 4px solid #3b82f6; background-color: #eff6ff; padding: 8px 14px; margin-bottom: 14px; font-style: italic; color: #1e3a8a; border-radius: 4px; }
  .markdown-body img, .markdown-body svg { max-width: 100%; height: auto; display: block; margin: 10px auto; page-break-inside: avoid; }
  .table-wrapper { overflow-x: auto; -webkit-overflow-scrolling: touch; width: 100%; max-width: 100%; margin-bottom: 10pt; }
  .kop-surat table, .kop-surat td { border: none !important; }
`;

function Bidang({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold text-slate-600">{label}</label>
      {children}
    </div>
  );
}

function Lencana({ ikon: Ikon, teks }: { ikon: any; teks: string }) {
  return (
    <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-50 px-2 py-1 rounded-lg border border-slate-200">
      <Ikon size={12} /> {teks}
    </span>
  );
}

function IndikatorSimpan({ status, labelKosong = "Belum ada dokumen" }: { status: StatusSimpan; labelKosong?: string }) {
  if (status === "kosong") {
    return <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">{labelKosong}</p>;
  }
  const peta = {
    menyimpan: { ikon: <Loader2 size={11} className="animate-spin" />, teks: "Menyimpan...", warna: "text-slate-500" },
    tersimpan: { ikon: <CheckCircle2 size={11} />, teks: "Tersimpan otomatis", warna: "text-emerald-600" },
    gagal: { ikon: <CloudOff size={11} />, teks: "Gagal menyimpan — periksa koneksi", warna: "text-rose-600" },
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
    netral: "bg-white hover:bg-slate-100 text-slate-700 border-slate-300",
    blue: "bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200",
    emerald: "bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200",
  }[nuansa];
  return (
    <button onClick={onClick} className={`shrink-0 min-h-[40px] px-3.5 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border shadow-sm ${gaya}`}>
      <Ikon size={15} /> {label}
    </button>
  );
}

function SaklarOpsi({
  aktif, onUbah, ikon: Ikon, judul, keterangan, disarankan,
}: { aktif: boolean; onUbah: (v: boolean) => void; ikon: any; judul: string; keterangan: string; disarankan?: boolean }) {
  return (
    <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${aktif ? "bg-white border-blue-300" : "bg-white/60 border-slate-200 hover:bg-white"}`}>
      <input type="checkbox" checked={aktif} onChange={(e) => onUbah(e.target.checked)} className="mt-0.5 w-4 h-4 text-blue-600 rounded cursor-pointer shrink-0" />
      <div className="min-w-0">
        <p className="text-[12px] font-bold text-slate-800 flex items-center gap-1.5 flex-wrap">
          <Ikon size={13} className="text-blue-600" /> {judul}
          {disarankan && <span className="text-[9px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">Disarankan</span>}
        </p>
        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{keterangan}</p>
      </div>
    </label>
  );
}

function PemilihKelas({
  kelasList, kelasAktifId, onPilih,
}: { kelasList: any[]; kelasAktifId: string; onPilih: (id: string) => void }) {
  if (kelasList.length === 0) return null;
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">Kelas</label>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {kelasList.map((k) => (
          <button
            key={k.id}
            onClick={() => onPilih(k.id)}
            className={`shrink-0 min-h-[42px] px-3.5 rounded-xl text-[12px] font-bold border transition-colors ${
              kelasAktifId === k.id ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300 text-slate-700 hover:border-blue-400"
            }`}
          >
            {k.nama}
            <span className={`block text-[10px] font-semibold ${kelasAktifId === k.id ? "text-blue-100" : "text-slate-400"}`}>{k.mapel}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function KartuUjian({ ujian, onBuka, onHapus }: { ujian: any; onBuka: () => void; onHapus: () => void }) {
  const jumlahSoal = ujian.soal?.length || 0;
  const dibuka = ujian.pengaturan?.dibuka !== false;
  const hanyaSekali = ujian.pengaturan?.hanyaSekali !== false;
  const izinkanAI = ujian.pengaturan?.izinkanBantuanAI !== false;
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1">
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${dibuka ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}`}>
              {dibuka ? "Dibuka" : "Ditutup"}
            </span>
            {hanyaSekali && (
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                1x Kerjakan
              </span>
            )}
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${izinkanAI ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-slate-50 text-slate-400 border-slate-200"}`}>
              {izinkanAI ? "AI Aktif" : "Tanpa AI"}
            </span>
          </div>
          <h3 className="font-bold text-slate-900 text-[13px] leading-snug line-clamp-2">{ujian.pengaturan?.judul || "Tanpa Judul"}</h3>
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mt-0.5">{ujian.pengaturan?.jenisUjian}</p>
        </div>
        <button onClick={onHapus} aria-label="Hapus ujian" className="shrink-0 text-slate-300 hover:text-rose-500 p-1"><Trash2 size={15} /></button>
      </div>

      <div className="flex flex-wrap gap-1.5 my-3">
        <Lencana ikon={Target} teks={`${jumlahSoal} butir`} />
        <Lencana ikon={Clock} teks={`${ujian.pengaturan?.waktuMenit || 60} mnt`} />
        {ujian.pengaturan?.waktuMulai && (
          <Lencana ikon={CalendarClock} teks={new Date(ujian.pengaturan.waktuMulai).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })} />
        )}
      </div>

      <p className="text-[11px] text-slate-500 mb-3 line-clamp-1">{ringkasKomposisi(ujian.soal || [])}</p>

      <button onClick={onBuka} className="mt-auto w-full min-h-[42px] bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 rounded-xl text-[12px] font-bold flex items-center justify-center gap-1.5 transition-colors">
        <Eye size={14} /> Buka Ujian
      </button>
    </div>
  );
}

function TabelHasil({
  hasil,
  ujian,
  soal,
  onAturRemidi,
  onRemidiMassal,
  onSimpanNilaiManual,
}: {
  hasil: any[];
  ujian?: any;
  soal?: Soal[];
  onAturRemidi?: (siswaUid: string, izinkan: boolean) => void;
  onRemidiMassal?: (daftarUid: string[]) => void;
  onSimpanNilaiManual?: (
    hasilId: string,
    skorManual: Record<string, number>,
    skor: number,
    skorMaks: number,
    nilai: number
  ) => Promise<void>;
}) {
  const [detailTerpilihId, setDetailTerpilihId] = useState<string | null>(null);

  if (hasil.length === 0) {
    return <KotakKosong ikon={Users} judul="Belum ada hasil" pesan="Hasil muncul setelah peserta mengerjakan daring atau setelah LJK luring dikoreksi." />;
  }

  const daftarSoal: Soal[] = Array.isArray(soal) && soal.length > 0 ? soal : Array.isArray(ujian?.soal) ? ujian.soal : [];

  const remidiDiizinkan: string[] = Array.isArray(ujian?.remidiDiizinkan) ? ujian.remidiDiizinkan : [];
  const hanyaSekali = ujian?.pengaturan?.hanyaSekali !== false;

  // Urutkan per siswa & waktu agar nomor percobaan dan perkembangan nilai terlihat jelas
  const urut = [...hasil].sort((a, b) => {
    const tA = a.timestamp?.toMillis?.() ?? 0;
    const tB = b.timestamp?.toMillis?.() ?? 0;
    return tA - tB;
  });

  const riwayatPerSiswa = new Map<string, any[]>();
  urut.forEach((h) => {
    const k = h.uid || h.siswaId || h.nama || h.id;
    const arr = riwayatPerSiswa.get(k) || [];
    arr.push(h);
    riwayatPerSiswa.set(k, arr);
  });

  const diperkaya = urut.map((h) => {
    const k = h.uid || h.siswaId || h.nama || h.id;
    const list = riwayatPerSiswa.get(k) || [h];
    const idx = list.indexOf(h);
    const percobaanKe = h.percobaanKe || idx + 1;
    const nilaiSebelumnya = idx > 0 ? list[idx - 1]?.nilai : null;
    const selisih = nilaiSebelumnya !== null && typeof h.nilai === "number" ? h.nilai - nilaiSebelumnya : null;
    const adalahTerbaru = idx === list.length - 1;
    return { ...h, percobaanKe, selisih, adalahTerbaru, siswaKey: h.uid || h.siswaId || "" };
  });

  const kandidatRemidiUid = Array.from(
    new Set(
      diperkaya
        .filter((h) => h.adalahTerbaru && h.siswaKey && (h.nilai ?? 0) < 75 && !remidiDiizinkan.includes(h.siswaKey))
        .map((h) => h.siswaKey)
    )
  );

  const unduhCsv = () => {
    const baris = [
      ["No", "Nama", "NISN", "Percobaan", "Skor", "Skor Maks", "Nilai", "Pelanggaran", "Sumber"].join(","),
      ...diperkaya.map((h, i) => [
        i + 1,
        `"${h.nama || ""}"`,
        `="${h.nisn || ""}"`,
        h.percobaanKe > 1 ? `Remidi #${h.percobaanKe - 1}` : "Utama",
        h.skor ?? "",
        h.skorMaks ?? "",
        h.nilai ?? "",
        h.metadataAnalitik?.jumlahPelanggaran ?? 0,
        `"${h.sumber || "Daring"}"`,
      ].join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + baris], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "Hasil_Ujian.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const rerata = Math.round(hasil.reduce((t, h) => t + (h.nilai || 0), 0) / hasil.length);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-bold text-slate-700">{riwayatPerSiswa.size} siswa ({hasil.length} percobaan) • rata-rata {rerata}</p>
        <div className="flex flex-wrap items-center gap-2">
          {hanyaSekali && onRemidiMassal && kandidatRemidiUid.length > 0 && (
            <button
              type="button"
              onClick={() => onRemidiMassal(kandidatRemidiUid)}
              className="min-h-[40px] px-3.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-bold text-amber-800 hover:bg-amber-100 flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw size={14} /> Buka Remidi Nilai &lt; 75 ({kandidatRemidiUid.length})
            </button>
          )}
          <button onClick={unduhCsv} className="min-h-[40px] px-3.5 bg-white border border-slate-300 rounded-xl text-[11px] font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-colors">
            <Download size={14} /> Unduh CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-[12px] min-w-[640px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {["No", "Nama", "Percobaan", "Skor", "Nilai", "Pelanggaran", "Sumber", "Jawaban", "Remidi"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-bold text-slate-600 uppercase text-[10px] tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {diperkaya.map((h, i) => {
                const jmlPelanggaran = h.metadataAnalitik?.jumlahPelanggaran || 0;
                const autoPelanggaran = Boolean(h.metadataAnalitik?.dikumpulkanOtomatisKarenaPelanggaran);
                const rincianPelanggaran = Array.isArray(h.metadataAnalitik?.riwayatPelanggaran)
                  ? h.metadataAnalitik.riwayatPelanggaran.map((p: any) => `${p.jenis} (${new Date(p.waktu).toLocaleTimeString("id-ID")})`).join(", ")
                  : "";
                const sedangRemidi = h.siswaKey ? remidiDiizinkan.includes(h.siswaKey) : false;
                return (
                <tr key={h.id} className="hover:bg-slate-50/60">
                  <td className="px-3 py-2.5 text-slate-500">{i + 1}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{h.nama || "—"}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${h.percobaanKe > 1 ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-slate-100 text-slate-600 border-slate-200"}`}>
                      {h.percobaanKe > 1 ? `Remidi #${h.percobaanKe - 1}` : "Utama"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{h.skor ?? "—"} / {h.skorMaks ?? "—"}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-bold ${(h.nilai || 0) >= 75 ? "text-emerald-600" : (h.nilai || 0) >= 60 ? "text-amber-600" : "text-rose-600"}`}>
                        {h.nilai ?? "—"}
                      </span>
                      {h.selisih !== null && (
                        <span className={`text-[10px] font-bold ${h.selisih >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                          ({h.selisih >= 0 ? `+${h.selisih}` : h.selisih})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5" title={rincianPelanggaran || "Tidak ada pelanggaran"}>
                    {jmlPelanggaran > 0 ? (
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${autoPelanggaran ? "bg-rose-50 text-rose-700 border-rose-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                        {jmlPelanggaran}x {autoPelanggaran ? "(Auto-kumpul)" : ""}
                      </span>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-semibold">Bersih</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-slate-500 text-[11px]">{h.sumber || "Daring"}</td>
                  <td className="px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setDetailTerpilihId(h.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                      title="Lihat rincian jawaban & isian siswa"
                    >
                      <Eye size={12} /> Lihat
                    </button>
                  </td>
                  <td className="px-3 py-2.5">
                    {hanyaSekali && h.adalahTerbaru && h.siswaKey && onAturRemidi ? (
                      sedangRemidi ? (
                        <button
                          type="button"
                          onClick={() => onAturRemidi(h.siswaKey, false)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-[10px] font-bold transition-colors"
                          title="Klik untuk membatalkan izin remidi"
                        >
                          Remidi Dibuka
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAturRemidi(h.siswaKey, true)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 text-[10px] font-bold transition-colors"
                        >
                          Buka Remidi
                        </button>
                      )
                    ) : (
                      <span className="text-[10px] text-slate-400">—</span>
                    )}
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {detailTerpilihId && (() => {
        const terpilih = diperkaya.find((h) => h.id === detailTerpilihId);
        if (!terpilih) return null;
        return (
          <ModalDetailJawaban
            hasil={terpilih}
            soal={daftarSoal}
            onTutup={() => setDetailTerpilihId(null)}
            onSimpanNilai={onSimpanNilaiManual}
          />
        );
      })()}
    </div>
  );
}

function KotakKosong({ ikon: Ikon, judul, pesan }: { ikon: any; judul: string; pesan: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 px-6 text-center">
      <Ikon size={30} className="mx-auto text-slate-300 mb-2.5" />
      <p className="text-[13px] font-bold text-slate-700">{judul}</p>
      <p className="text-[11px] text-slate-500 mt-1 max-w-sm mx-auto leading-relaxed">{pesan}</p>
    </div>
  );
}

function ModalKoleksi({
  buka, judul, daftar, docIdAktif, onTutup, onPilih, onHapus,
}: {
  buka: boolean; judul: string; daftar: any[]; docIdAktif: string;
  onTutup: () => void; onPilih: (r: any) => void; onHapus?: (id: string) => void;
}) {
  return (
    <AnimatePresence>
      {buka && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
            className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[85dvh] overflow-hidden"
          >
            <div className="flex justify-between items-center p-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><History size={16} className="text-blue-600" /> {judul}</h3>
              <button onClick={onTutup} aria-label="Tutup" className="text-slate-400 hover:text-rose-600 bg-white p-2 rounded-lg border border-slate-200"><X size={15} /></button>
            </div>
            <div className="p-4 overflow-y-auto custom-scrollbar flex-1 bg-slate-50/40">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {daftar.length > 0 ? (
                  daftar.map((r) => (
                    <div
                      key={r.id}
                      onClick={() => onPilih(r)}
                      className={`flex flex-col p-3.5 rounded-xl border cursor-pointer transition-all ${
                        docIdAktif === r.id ? "bg-blue-50 border-blue-300" : "bg-white border-slate-200 hover:border-blue-300"
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 truncate">{r.tipe}</span>
                        {onHapus && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onHapus(r.id); }}
                            aria-label="Hapus"
                            className="text-slate-300 hover:text-rose-500 p-1 shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <span className="font-bold text-slate-800 text-[13px] leading-snug truncate">
                        {[r.mapel || "Tanpa Mapel", r.kelas ? `Kelas ${r.kelas}` : ""].filter(Boolean).join(" — ")}
                      </span>
                      <span className="text-[11px] text-slate-500 mt-2 border-t border-slate-100 pt-2 line-clamp-2">
                        {r.topik || r.materi || "Tanpa Keterangan"}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <FileQuestion size={36} className="mx-auto text-slate-300 mb-3" />
                    <p className="text-sm text-slate-500 font-medium">Belum ada dokumen tersimpan.</p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function StatusKop({ kop, npsn, lembagaDitemukan }: { kop: any; npsn: string; lembagaDitemukan: boolean }) {
  if (!npsn) {
    return (
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] sm:text-xs text-amber-800">
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">NPSN belum terisi pada profil Anda.</span> Naskah soal dan LJK akan dicetak tanpa kop lembaga.
        </p>
      </div>
    );
  }
  if (!lembagaDitemukan || !kop.namaLembaga) {
    return (
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] sm:text-xs text-amber-800">
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">Kop lembaga NPSN {npsn} belum disiapkan.</span> Minta admin lembaga mengisi menu Kop Surat pada dashboard lembaga.
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-start sm:items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] sm:text-xs text-emerald-800">
      <Stamp size={15} className="shrink-0 mt-0.5 sm:mt-0" />
      <p className="leading-relaxed">
        Kop resmi <span className="font-bold">{kop.namaLembaga}</span> terpasang otomatis pada naskah soal, kunci jawaban, dan LJK.
      </p>
    </div>
  );
}
