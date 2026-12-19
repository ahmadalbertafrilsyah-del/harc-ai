"use client";

import { PageHeader } from "@/components/ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import * as XLSX from "xlsx";
import {
  Check,
  Copy,
  Download,
  Eye,
  FileDown,
  FileSpreadsheet,
  Printer,
  Search,
  X,
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import {
  BOBOT_DEFAULT,
  htmlLembarSoal,
  soalKeHtml,
  type IdentitasUjian,
  type Soal,
  type TipeSoal,
} from "@/lib/soal";
import { KOP_KOSONG, kopTerisi, normalisasiKop, type KopLembaga } from "@/lib/kop";
import KopSurat from "@/components/KopSurat";
import { bersihkanSvg } from "@/lib/gambarAjar";
import { formatMatematikaDanArab } from "@/lib/formatKontenAkademik";

type InfoGuru = {
  nama: string;
  nip: string;
  npsn: string;
};

type ItemMasterDokumen = {
  key: string;
  idSumber: string;
  sumberKoleksi: "modul_ajar" | "bank_soal";
  kategori: "bahan_ajar" | "asesmen";
  judul: string;
  tipe: string;
  mapel: string;
  kelas: string;
  fase: string;
  semester: string;
  tahunPelajaran: string;
  waktuMenit: number;
  hari: string;
  tanggal: string;
  guruId: string;
  namaGuru: string;
  nipGuru: string;
  konten: string;
  kontenHtml: string;
  soal: Array<Record<string, unknown>>;
  dihapusGuru: boolean;
  waktuMs: number;
};

type FilterKategori = "semua" | "bahan_ajar" | "asesmen" | "dihapus";
type FormatUnduh = "word" | "excel" | "pdf";

function ambilMs(ts: unknown): number {
  if (!ts || typeof ts !== "object") return 0;
  const obj = ts as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === "function") return obj.toMillis();
  if (typeof obj.seconds === "number") return obj.seconds * 1000;
  return 0;
}

function normTipeSoal(raw: unknown): TipeSoal {
  const t = String(raw || "").trim().toLowerCase();
  if (t.includes("benar") || t === "bs" || t === "b/s") return "Benar/Salah";
  if (t.includes("jodoh")) return "Jodohkan";
  if (t.includes("isian")) return "Isian Singkat";
  if (t.includes("uraian") || t.includes("esai") || t.includes("essay")) return "Uraian";
  return "PG";
}

function konversiKeSoal(rawList: Array<Record<string, unknown>>): Soal[] {
  return rawList.map((s, idx) => {
    const tipe = normTipeSoal(s.tipe);
    const opsiRaw = Array.isArray(s.opsi) ? s.opsi : [];
    const pasanganRaw = Array.isArray(s.pasangan) ? s.pasangan : [];
    return {
      id: String(s.id || `soal_${idx + 1}`),
      tipe,
      wacana: s.wacana ? String(s.wacana) : undefined,
      pertanyaan: String(s.pertanyaan || ""),
      opsi: opsiRaw.map((o: unknown, oi: number) => {
        const obj = (o || {}) as Record<string, unknown>;
        return {
          id: String(obj.id || String.fromCharCode(65 + oi)),
          teks: String(obj.teks || ""),
        };
      }),
      pasangan: pasanganRaw.map((p: unknown) => {
        const obj = (p || {}) as Record<string, unknown>;
        return {
          kiri: String(obj.kiri || ""),
          kanan: String(obj.kanan || ""),
        };
      }),
      kunci: String(s.kunci || ""),
      panduanAI: String(s.panduanAI || s.pembahasan || ""),
      bobot: Number(s.bobot) || BOBOT_DEFAULT[tipe] || 1,
    };
  });
}

function namaFileAman(bagian: string, ekstensi: string): string {
  const bersih = bagian
    .trim()
    .replace(/[^a-zA-Z0-9.\-_ ]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 80);
  return `${bersih || "Dokumen_HARC_AI"}.${ekstensi}`;
}

function cetakViaIframe(htmlDoc: string, judulFile: string, isLandscape = false) {
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = isLandscape ? "297mm" : "210mm";
  iframe.style.height = "100vh";
  iframe.style.top = "-9999px";
  iframe.style.left = "-9999px";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const docIframe = iframe.contentWindow?.document;
  if (!docIframe) {
    document.body.removeChild(iframe);
    return;
  }

  docIframe.open();
  docIframe.write(htmlDoc);
  docIframe.close();

  const judulAsli = document.title;
  document.title = judulFile;
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      document.title = judulAsli;
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1200);
  }, 450);
}

export default function MasterDataArsipAdmin() {
  const [memuat, setMemuat] = useState(true);
  const [arsipMaster, setArsipMaster] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [modulAktif, setModulAktif] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [bankAktif, setBankAktif] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [petaGuru, setPetaGuru] = useState<Map<string, InfoGuru>>(new Map());
  const [petaKopByNpsn, setPetaKopByNpsn] = useState<Map<string, KopLembaga>>(new Map());

  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<FilterKategori>("semua");
  const [dokumenBuka, setDokumenBuka] = useState<ItemMasterDokumen | null>(null);
  const [sertakanKunci, setSertakanKunci] = useState(true);
  const [tersalin, setTersalin] = useState(false);
  const [menuUnduhKey, setMenuUnduhKey] = useState<string | null>(null);
  const [pendingExport, setPendingExport] = useState<FormatUnduh | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubs.forEach((u) => u());
      unsubs.length = 0;

      if (!user) {
        setMemuat(false);
        return;
      }

      unsubs.push(
        onSnapshot(
          collection(db, "users"),
          (snap) => {
            const guruMap = new Map<string, InfoGuru>();
            const kopMap = new Map<string, KopLembaga>();

            snap.docs.forEach((d) => {
              const data = d.data();
              guruMap.set(d.id, {
                nama: String(data.nama || data.email || d.id),
                nip: String(data.nip || ""),
                npsn: String(data.npsn || data.instansi || "").trim(),
              });

              if (data.role === "lembaga") {
                const tersimpan = normalisasiKop(data.kop as Partial<KopLembaga>);
                const npsn = String(data.npsn || tersimpan.npsn || "").trim();
                const kopLengkap: KopLembaga = {
                  ...tersimpan,
                  namaLembaga:
                    tersimpan.namaLembaga ||
                    String(data.namaLembaga || data.namaInstansi || ""),
                  npsn: tersimpan.npsn || npsn,
                };
                if (npsn) kopMap.set(npsn, kopLengkap);
                if (kopLengkap.namaLembaga) {
                  kopMap.set(kopLengkap.namaLembaga.trim().toLowerCase(), kopLengkap);
                }
              }
            });

            setPetaGuru(guruMap);
            setPetaKopByNpsn(kopMap);
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "master_dokumen"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(d.id, d.data()));
            setArsipMaster(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "modul_ajar"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(`modul_ajar_${d.id}`, { _id: d.id, ...d.data() }));
            setModulAktif(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "bank_soal"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(`bank_soal_${d.id}`, { _id: d.id, ...d.data() }));
            setBankAktif(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );
    });

    return () => {
      unsubAuth();
      unsubs.forEach((u) => u());
    };
  }, []);

  // Tutup dropdown unduh saat klik di luar
  useEffect(() => {
    if (!menuUnduhKey) return;
    const tutup = () => setMenuUnduhKey(null);
    window.addEventListener("click", tutup);
    return () => window.removeEventListener("click", tutup);
  }, [menuUnduhKey]);

  const ambilKopDokumen = useCallback(
    (dok: ItemMasterDokumen): KopLembaga => {
      const infoGuru = petaGuru.get(dok.guruId);
      const npsn = infoGuru?.npsn || "";
      if (npsn) {
        const langsung = petaKopByNpsn.get(npsn) || petaKopByNpsn.get(npsn.toLowerCase());
        if (langsung) return langsung;
      }
      return KOP_KOSONG;
    },
    [petaGuru, petaKopByNpsn]
  );

  // Gabungkan master_dokumen + modul_ajar + bank_soal (deduplikasi per key)
  const semuaDokumen = useMemo<ItemMasterDokumen[]>(() => {
    const gabung = new Map<string, ItemMasterDokumen>();

    // 1. Masukkan dari modul_ajar aktif
    modulAktif.forEach((d, key) => {
      const tipe = String(d.tipe || "Modul Ajar");
      const isAsesmen = /asesmen|bank soal|kisi|soal/i.test(tipe);
      const guruId = String(d.userId || "");
      const infoGuru = petaGuru.get(guruId);
      gabung.set(key, {
        key,
        idSumber: String(d._id || ""),
        sumberKoleksi: "modul_ajar",
        kategori: isAsesmen ? "asesmen" : "bahan_ajar",
        judul: String(d.materi || d.topik || d.judul || tipe),
        tipe,
        mapel: String(d.mapel || ""),
        kelas: String(d.kelas || d.fase || ""),
        fase: String(d.fase || ""),
        semester: String(d.semester || ""),
        tahunPelajaran: String(d.tahunPelajaran || ""),
        waktuMenit: 60,
        hari: "",
        tanggal: "",
        guruId,
        namaGuru: infoGuru?.nama || String(d.namaGuru || "Guru"),
        nipGuru: String(d.nipGuru || infoGuru?.nip || ""),
        konten: String(d.konten || ""),
        kontenHtml: String(d.kontenHtml || ""),
        soal: [],
        dihapusGuru: false,
        waktuMs: ambilMs(d.diperbaruiPada) || ambilMs(d.createdAt),
      });
    });

    // 2. Masukkan dari bank_soal aktif
    bankAktif.forEach((d, key) => {
      const peng = (d.pengaturan || {}) as Record<string, unknown>;
      const guruId = String(d.guruId || "");
      const infoGuru = petaGuru.get(guruId);
      gabung.set(key, {
        key,
        idSumber: String(d._id || ""),
        sumberKoleksi: "bank_soal",
        kategori: "asesmen",
        judul: String(peng.judul || d.judul || "Paket Soal CBT"),
        tipe: String(peng.jenisUjian || "Bank Soal CBT"),
        mapel: String(peng.mapel || d.mapel || ""),
        kelas: String(peng.kelas || ""),
        fase: "",
        semester: "",
        tahunPelajaran: "",
        waktuMenit: Number(peng.waktuMenit) || 60,
        hari: String(peng.hari || ""),
        tanggal: String(peng.tanggal || ""),
        guruId,
        namaGuru: infoGuru?.nama || "Guru",
        nipGuru: infoGuru?.nip || "",
        konten: "",
        kontenHtml: "",
        soal: Array.isArray(d.soal) ? (d.soal as Array<Record<string, unknown>>) : [],
        dihapusGuru: false,
        waktuMs: ambilMs(d.timestamp),
      });
    });

    // 3. Timpa / tambahkan dari arsip permanen master_dokumen (termasuk yang sudah dihapus guru!)
    arsipMaster.forEach((d, key) => {
      const masihAktif = modulAktif.has(key) || bankAktif.has(key);
      const guruId = String(d.guruId || "");
      const infoGuru = petaGuru.get(guruId);
      const existing = gabung.get(key);
      gabung.set(key, {
        key,
        idSumber: String(d.idSumber || existing?.idSumber || key),
        sumberKoleksi: d.sumberKoleksi === "bank_soal" ? "bank_soal" : "modul_ajar",
        kategori: d.kategori === "asesmen" ? "asesmen" : "bahan_ajar",
        judul: String(d.judul || existing?.judul || "Dokumen Arsip"),
        tipe: String(d.tipe || existing?.tipe || "Dokumen"),
        mapel: String(d.mapel || existing?.mapel || ""),
        kelas: String(d.kelas || d.fase || existing?.kelas || ""),
        fase: String(d.fase || existing?.fase || ""),
        semester: existing?.semester || "",
        tahunPelajaran: existing?.tahunPelajaran || "",
        waktuMenit: existing?.waktuMenit || 60,
        hari: existing?.hari || "",
        tanggal: existing?.tanggal || "",
        guruId,
        namaGuru:
          String(d.namaGuru || "") || infoGuru?.nama || existing?.namaGuru || "Guru",
        nipGuru: existing?.nipGuru || infoGuru?.nip || "",
        konten: String(d.konten || existing?.konten || ""),
        kontenHtml: String(d.kontenHtml || existing?.kontenHtml || ""),
        soal: Array.isArray(d.soal)
          ? (d.soal as Array<Record<string, unknown>>)
          : existing?.soal || [],
        dihapusGuru: Boolean(d.dihapusGuru) || !masihAktif,
        waktuMs:
          ambilMs(d.diperbaruiPada) || ambilMs(d.dihapusPada) || existing?.waktuMs || 0,
      });
    });

    return Array.from(gabung.values()).sort((a, b) => b.waktuMs - a.waktuMs);
  }, [arsipMaster, modulAktif, bankAktif, petaGuru]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaDokumen.filter((d) => {
      if (filter === "bahan_ajar" && d.kategori !== "bahan_ajar") return false;
      if (filter === "asesmen" && d.kategori !== "asesmen") return false;
      if (filter === "dihapus" && !d.dihapusGuru) return false;
      if (q) {
        const cocok =
          d.judul.toLowerCase().includes(q) ||
          d.tipe.toLowerCase().includes(q) ||
          d.mapel.toLowerCase().includes(q) ||
          d.namaGuru.toLowerCase().includes(q);
        if (!cocok) return false;
      }
      return true;
    });
  }, [semuaDokumen, cari, filter]);

  const hitungBahanAjar = semuaDokumen.filter((d) => d.kategori === "bahan_ajar").length;
  const hitungAsesmen = semuaDokumen.filter((d) => d.kategori === "asesmen").length;
  const hitungDihapus = semuaDokumen.filter((d) => d.dihapusGuru).length;

  /* ========================================================================
     FUNGSI UNDUH WORD / EXCEL / PDF — MENGIKUTI FORMAT & KOP DOKUMEN ASAL
     ======================================================================== */

  const buatIdentitasUjian = (dok: ItemMasterDokumen): IdentitasUjian => ({
    judul: dok.judul,
    mapel: dok.mapel || "-",
    kelas: dok.kelas || "-",
    waktuMenit: dok.waktuMenit || 60,
    jenisUjian: dok.tipe || "UJIAN",
    hari: dok.hari || "",
    tanggal: dok.tanggal || "",
  });

  const unduhBankSoal = useCallback(
    (dok: ItemMasterDokumen, format: FormatUnduh, pakaiKunci: boolean) => {
      const soalTerstruktur = konversiKeSoal(dok.soal);
      const kop = ambilKopDokumen(dok);
      const identitas = buatIdentitasUjian(dok);
      const baseName = `${dok.tipe}_${dok.mapel || dok.judul}`;

      if (format === "excel") {
        const headerInfo: Array<Array<string | number>> = [];
        if (kop.naungan) headerInfo.push([kop.naungan.toUpperCase()]);
        if (kop.namaLembaga) headerInfo.push([kop.namaLembaga.toUpperCase()]);
        headerInfo.push([`NASKAH SOAL ${(identitas.jenisUjian || "UJIAN").toUpperCase()} — ${dok.judul}`]);
        headerInfo.push([
          `Mata Pelajaran: ${dok.mapel || "-"}`,
          `Kelas: ${dok.kelas || "-"}`,
          `Guru Penyusun: ${dok.namaGuru}`,
          `Alokasi Waktu: ${identitas.waktuMenit} Menit`,
        ]);
        headerInfo.push([]);
        headerInfo.push([
          "No",
          "Tipe",
          "Wacana",
          "Pertanyaan",
          "Opsi A",
          "Opsi B",
          "Opsi C",
          "Opsi D",
          "Opsi E",
          "Pasangan",
          ...(pakaiKunci ? ["Kunci", "Pembahasan"] : []),
          "Bobot",
        ]);

        soalTerstruktur.forEach((s, idx) => {
          const getOpsi = (id: string) =>
            s.opsi.find((o) => o.id.toUpperCase() === id)?.teks || "";
          const pasStr = s.pasangan.map((p) => `${p.kiri}=${p.kanan}`).join("; ");
          headerInfo.push([
            idx + 1,
            s.tipe,
            s.wacana || "",
            s.pertanyaan,
            getOpsi("A"),
            getOpsi("B"),
            getOpsi("C"),
            getOpsi("D"),
            getOpsi("E"),
            pasStr,
            ...(pakaiKunci ? [s.kunci || "", s.panduanAI || ""] : []),
            s.bobot,
          ]);
        });

        const ws = XLSX.utils.aoa_to_sheet(headerInfo);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "NaskahSoal");
        XLSX.writeFile(wb, namaFileAman(baseName, "xlsx"));
        return;
      }

      const htmlNaskah = htmlLembarSoal(soalTerstruktur, identitas, kop, {
        sertakanKunci: pakaiKunci,
      });

      if (format === "pdf") {
        cetakViaIframe(htmlNaskah, namaFileAman(baseName, "pdf").replace(/\.pdf$/, ""), false);
        return;
      }

      // Word (.doc) mempertahankan KOP resmi & seluruh pemilahan naskah soal asal
      const bodyMatch = htmlNaskah.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
      const styleMatch = htmlNaskah.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
      const isiBody = bodyMatch ? bodyMatch[1] : htmlNaskah;
      const cssAsal = styleMatch ? styleMatch[1] : "";

      const wordHtml = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${dok.judul}</title><style>@page WordSection1 { size: 595.3pt 841.9pt; mso-page-orientation: portrait; margin: 1.8cm; } div.WordSection1 { page: WordSection1; } ${cssAsal} .kop-surat table,.kop-surat td{border:none!important;padding:2pt!important}</style></head><body><div class="WordSection1">${isiBody}</div></body></html>`;
      const blob = new Blob(["\ufeff", wordHtml], { type: "application/msword;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = namaFileAman(baseName, "doc");
      a.click();
      URL.revokeObjectURL(url);
    },
    [ambilKopDokumen]
  );

  const unduhModulDariPreview = useCallback(
    (dok: ItemMasterDokumen, format: FormatUnduh) => {
      if (!previewRef.current) return;
      const isLandscape =
        dok.tipe === "PROMES" || dok.tipe === "PROTA" || dok.tipe === "ATP";
      const baseName = `${dok.tipe}_${dok.mapel || dok.judul}`;

      if (format === "excel") {
        const html = previewRef.current.innerHTML.replace(/class="markdown-body"/g, "");
        const excelTemplate = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><style>body{font-family:Arial,sans-serif;font-size:11pt}table{border-collapse:collapse;width:100%}th,td{border:1px solid black;padding:5px;vertical-align:top}th{background-color:#f2f2f2;font-weight:bold;text-align:center}.kop-surat table,.kop-surat td,.header-table td,.header-table th{border:none!important;font-weight:bold}.sig-table td,.sig-table th{border:none!important}</style></head><body>${html}</body></html>`;
        const url = URL.createObjectURL(
          new Blob(["\ufeff", excelTemplate], { type: "application/vnd.ms-excel;charset=utf-8" })
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = namaFileAman(baseName, "xls");
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      if (format === "word") {
        const printNode = previewRef.current.cloneNode(true) as HTMLElement;
        printNode.querySelectorAll("style").forEach((el) => el.remove());
        printNode.querySelectorAll("table").forEach((table) => {
          if (table.classList.contains("sig-table") || table.classList.contains("header-table"))
            return;
          table.querySelectorAll("th").forEach((th) => {
            const text = th.innerText.trim().toLowerCase();
            if (text === "no" || text === "no.") th.style.width = "3%";
            else if (/tema|materi|tujuan|elemen|capaian/.test(text)) th.style.width = "25%";
            else if (/skor|nilai/.test(text)) th.style.width = "15%";
          });
        });

        const printHtml = printNode.innerHTML.replace(/class="markdown-body"/g, "");
        const cssOrientation = `@page WordSection1 { size: ${
          isLandscape ? "841.9pt 595.3pt" : "595.3pt 841.9pt"
        }; mso-page-orientation: ${
          isLandscape ? "landscape" : "portrait"
        }; margin: 2.54cm; } div.WordSection1 { page: WordSection1; }`;
        const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>${dok.judul}</title><style>${cssOrientation} body,p,li,td,th,h1,h2,h3,h4,div{font-family:'Times New Roman',serif!important;font-size:11pt!important;color:black!important;line-height:1.5;text-align:justify}h1{font-size:14pt!important;font-weight:bold!important;margin-bottom:12pt;text-align:center;text-transform:uppercase}h2,h3{font-size:12pt!important;font-weight:bold!important;margin-top:12pt;margin-bottom:6pt;text-align:left}table{width:100%;border-collapse:collapse;margin-top:10pt;margin-bottom:15pt;border:1pt solid black!important;word-wrap:break-word}table.promes-table{font-size:8pt!important}table.promes-table th,table.promes-table td{padding:2pt!important}td,th{border:1pt solid black!important;padding:4pt 8pt;vertical-align:top;text-align:left}th{background-color:#f2f2f2;font-weight:bold!important;text-align:center}p{margin-bottom:10pt}li{margin-bottom:6pt;text-align:justify}ul{list-style-type:disc}ul ul{list-style-type:circle}ul ul ul{list-style-type:square}ol{list-style-type:decimal}ol ol,ul ol{list-style-type:lower-alpha}ol ol ol{list-style-type:lower-roman}li{display:list-item}h4,h5,h6{font-weight:bold}img{max-width:320px;height:auto;display:block;margin:10pt auto}svg{max-width:100%;height:auto}.kop-surat table,.kop-surat td,.header-table,.header-table td,.header-table th{border:none!important;padding:2pt!important}.sig-table,.sig-table td,.sig-table th,.sig-table tr{border:none!important}.teks-arab{font-family:'LPMQ Isep Misbah','LPMQ IsepMisbah','Naskhi','Noto Naskh Arabic','Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}.teks-arab-blok{display:block;direction:rtl;text-align:justify!important;text-align-last:right;margin:4pt 0}</style></head><body><div class="WordSection1">${printHtml}</div></body></html>`;
        const blob = new Blob(["\ufeff", header], { type: "application/msword;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = namaFileAman(baseName, "doc");
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      // PDF via hidden iframe (identik dengan generator guru)
      const printContent = previewRef.current.innerHTML;
      const htmlPdf = `<html><head><title>${dok.judul}</title><style>@page{size:A4 ${
        isLandscape ? "landscape" : "portrait"
      };margin:1.5cm}body{font-family:'Times New Roman',serif!important;font-size:11pt!important;line-height:1.5!important;color:#000;text-align:justify}h1{text-align:center;font-size:14pt;margin-bottom:1.5rem;font-weight:bold;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-top:1rem;margin-bottom:1.5rem;border:1pt solid #000;word-wrap:break-word}table.promes-table{font-size:9px!important}table.promes-table th,table.promes-table td{padding:4px!important}th,td{border:1pt solid #000;padding:6px 8px;text-align:left;vertical-align:top}th{background-color:#f1f5f9;font-weight:bold;text-align:center}tr{page-break-inside:avoid}h2,h3,h4{page-break-after:avoid;margin-top:1rem;margin-bottom:.5rem;font-weight:bold;text-align:left}ul,ol{margin-left:20px;margin-bottom:10px}li{margin-bottom:6px;text-align:justify}ul{list-style-type:disc}ul ul{list-style-type:circle}ul ul ul{list-style-type:square}ol{list-style-type:decimal}ol ol,ul ol{list-style-type:lower-alpha}ol ol ol{list-style-type:lower-roman}li{display:list-item}h4,h5,h6{font-weight:bold}p{margin-bottom:10px}img{max-width:320px;height:auto;display:block;margin:10px auto;page-break-inside:avoid}svg{max-width:100%;height:auto;page-break-inside:avoid}.kop-surat table,.kop-surat td,.header-table td,.header-table th{border:none!important;padding:4px}.sig-table,.sig-table td,.sig-table th,.sig-table tr{border:none!important;padding:4px;vertical-align:top}.teks-arab{font-family:'LPMQ Isep Misbah','LPMQ IsepMisbah','Naskhi','Noto Naskh Arabic','Traditional Arabic','Amiri',serif!important;font-size:16pt!important;line-height:2!important;direction:rtl;unicode-bidi:isolate}.teks-arab-blok{display:block;direction:rtl;text-align:justify!important;text-align-last:right;margin:4pt 0}</style></head><body>${printContent}</body></html>`;
      cetakViaIframe(htmlPdf, namaFileAman(baseName, "pdf").replace(/\.pdf$/, ""), isLandscape);
    },
    []
  );

  // Jalankan unduh tertunda setelah modal pratinjau modul_ajar ter-render
  useEffect(() => {
    if (!pendingExport || !dokumenBuka || dokumenBuka.soal.length > 0) return;
    const t = window.setTimeout(() => {
      unduhModulDariPreview(dokumenBuka, pendingExport);
      setPendingExport(null);
    }, 150);
    return () => window.clearTimeout(t);
  }, [pendingExport, dokumenBuka, unduhModulDariPreview]);

  const handleUnduhCepat = (dok: ItemMasterDokumen, format: FormatUnduh) => {
    setMenuUnduhKey(null);
    if (dok.soal.length > 0) {
      unduhBankSoal(dok, format, sertakanKunci);
      return;
    }
    setDokumenBuka(dok);
    setTersalin(false);
    setPendingExport(format);
  };

  const handleUnduhDariModal = (format: FormatUnduh) => {
    if (!dokumenBuka) return;
    if (dokumenBuka.soal.length > 0) {
      unduhBankSoal(dokumenBuka, format, sertakanKunci);
    } else {
      unduhModulDariPreview(dokumenBuka, format);
    }
  };

  const salinIsi = async (dok: ItemMasterDokumen) => {
    const teks =
      dok.konten ||
      dok.soal
        .map((s, i) => `${i + 1}. ${String(s.pertanyaan || "")}\nKunci: ${String(s.kunci || "-")}`)
        .join("\n\n");
    try {
      await navigator.clipboard.writeText(teks);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1800);
    } catch {
      /* abaikan */
    }
  };

  const kopDokumenBuka = useMemo(
    () => (dokumenBuka ? ambilKopDokumen(dokumenBuka) : KOP_KOSONG),
    [dokumenBuka, ambilKopDokumen]
  );

  const isLandscapeBuka = Boolean(
    dokumenBuka &&
      (dokumenBuka.tipe === "PROMES" ||
        dokumenBuka.tipe === "PROTA" ||
        dokumenBuka.tipe === "ATP")
  );

  const judulCetakBuka = dokumenBuka
    ? isLandscapeBuka
      ? `PROGRAM ${dokumenBuka.tipe === "PROMES" ? "SEMESTER" : dokumenBuka.tipe === "PROTA" ? "TAHUNAN" : "ATP"}`
      : dokumenBuka.tipe.toUpperCase()
    : "";

  const sanitasiKontenBuka = useMemo(
    () => (dokumenBuka?.konten ? formatMatematikaDanArab(bersihkanSvg(dokumenBuka.konten)) : ""),
    [dokumenBuka]
  );

  return (
    <main className="max-w-[1160px] mx-auto space-y-6 pb-6">
      <PageHeader
        judul={"Master Data Dokumen & Soal"}
        deskripsi={<>Seluruh bahan ajar dan soal asesmen yang pernah dihasilkan guru tersimpan permanen di
          sini, lengkap dengan KOP lembaga asal dan siap diunduh dalam format Word, Excel, maupun
          PDF.</>}
      />

      {/* Ringkasan 4 Angka */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--text-2)]">
            TOTAL DOKUMEN
          </div>
          <div className="mt-2 tabular-angka text-[30px] font-semibold leading-none text-[#15171C]">
            {semuaDokumen.length}
          </div>
        </div>
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5">
          <div className="text-[13px] font-semibold text-brand">
            Bahan ajar
          </div>
          <div className="mt-2 tabular-angka text-[30px] font-semibold leading-none text-[#15171C]">
            {hitungBahanAjar}
          </div>
        </div>
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5">
          <div className="text-[13px] font-semibold text-role-blue-ink">
            Soal asesmen
          </div>
          <div className="mt-2 tabular-angka text-[30px] font-semibold leading-none text-[#15171C]">
            {hitungAsesmen}
          </div>
        </div>
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            DIHAPUS GURU (ARSIP)
          </div>
          <div className="mt-2 tabular-angka text-[30px] font-semibold leading-none text-[var(--ui-brand)]">
            {hitungDihapus}
          </div>
        </div>
      </section>

      {/* Filter & Pencarian */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "semua", label: "Semua", n: semuaDokumen.length },
              { id: "bahan_ajar", label: "Bahan Ajar", n: hitungBahanAjar },
              { id: "asesmen", label: "Soal Asesmen", n: hitungAsesmen },
              { id: "dihapus", label: "Dihapus Guru", n: hitungDihapus },
            ] as Array<{ id: FilterKategori; label: string; n: number }>
          ).map((t) => {
            const aktif = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 min-h-[38px] rounded-[6px] border text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                  aktif
                    ? "bg-[#15171C] border-[#15171C] text-[var(--bg-soft)]"
                    : "bg-[var(--ui-bg)] border-[var(--ui-line)] text-[var(--text-2)] hover:text-[#15171C]"
                }`}
              >
                {t.label} <span className="tabular-angka text-[11px] opacity-80 ml-0.5">{t.n}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 [transform:translateY(-50%)] text-[var(--text-2)]"
          />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari judul, mapel, guru..."
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none pl-10 min-h-[42px] focus:bg-bg"
          />
        </div>
      </div>

      {/* Tabel Arsip Dokumen */}
      <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
        {memuat ? (
          <div className="p-8 text-center text-[13.5px] text-[var(--text-2)]">
            Memuat arsip master dokumen...
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
                <th className="py-3 px-4 w-12">No.</th>
                <th className="py-3 px-3">Judul &amp; Jenis</th>
                <th className="py-3 px-3">Mapel / Kelas</th>
                <th className="py-3 px-3">Guru Penyusun</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-line)]">
              {tersaring.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[var(--text-2)]">
                    Belum ada dokumen yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                tersaring.map((dok, idx) => {
                  const menuTerbuka = menuUnduhKey === dok.key;
                  const kop = ambilKopDokumen(dok);
                  return (
                    <tr key={dok.key} className="hover:bg-[var(--bg-soft)]/35">
                      <td className="py-3 px-4 tabular-angka text-[12px] text-[var(--text-2)]">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[#15171C] max-w-[320px] truncate">
                          {dok.judul}
                        </div>
                        <div className="tabular-angka text-[10.5px] uppercase tracking-[0.1em] text-[var(--text-2)] mt-0.5">
                          {dok.kategori === "asesmen" ? "ASESMEN" : "BAHAN AJAR"} · {dok.tipe}
                          {dok.soal.length > 0 ? ` · ${dok.soal.length} SOAL` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[13px] text-[var(--text-2)]">
                        <div className="text-[#15171C] font-medium">{dok.mapel || "—"}</div>
                        <div className="text-[12px]">{dok.kelas || "—"}</div>
                      </td>
                      <td className="py-3 px-3 text-[13px] text-[#15171C]">
                        <div>{dok.namaGuru}</div>
                        {kop.namaLembaga && (
                          <div className="text-[11px] text-[var(--text-2)] truncate max-w-[190px]">
                            {kop.namaLembaga}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`tabular-angka text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border whitespace-nowrap ${
                            dok.dihapusGuru
                              ? "border-[var(--line-strong)] text-[var(--ui-brand)]"
                              : "border-[var(--primary)] text-[var(--primary)] bg-[var(--mint)]/45"
                          }`}
                        >
                          {dok.dihapusGuru ? "ARSIP (DIHAPUS GURU)" : "AKTIF DI GURU"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            onClick={() => {
                              setDokumenBuka(dok);
                              setTersalin(false);
                              setMenuUnduhKey(null);
                            }}
                            className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                          >
                            <Eye size={13} />
                            <span>Lihat</span>
                          </button>

                          <div className="relative inline-block">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setMenuUnduhKey(menuTerbuka ? null : dok.key);
                              }}
                              className="px-2.5 py-1.5 rounded-[6px] border border-[#15171C] bg-[#15171C] text-[var(--bg-soft)] hover:bg-[#2A2D34] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              <Download size={13} />
                              <span>Unduh</span>
                            </button>

                            {menuTerbuka && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-0 top-full mt-1.5 w-44 bg-[var(--ui-bg)] border border-[#15171C] rounded-[6px] shadow-lg py-1 z-40 text-left"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleUnduhCepat(dok, "word")}
                                  className="w-full px-3 py-2 text-[12.5px] font-semibold text-[#15171C] hover:bg-[var(--bg-soft)] flex items-center gap-2"
                                >
                                  <FileDown size={14} className="text-role-blue-ink shrink-0" />
                                  <span>Word (.doc)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUnduhCepat(dok, "excel")}
                                  className="w-full px-3 py-2 text-[12.5px] font-semibold text-[#15171C] hover:bg-[var(--bg-soft)] flex items-center gap-2"
                                >
                                  <FileSpreadsheet size={14} className="text-brand shrink-0" />
                                  <span>
                                    Excel ({dok.soal.length > 0 ? ".xlsx" : ".xls"})
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleUnduhCepat(dok, "pdf")}
                                  className="w-full px-3 py-2 text-[12.5px] font-semibold text-[#15171C] hover:bg-[var(--bg-soft)] flex items-center gap-2"
                                >
                                  <Printer size={14} className="text-[var(--ui-brand)] shrink-0" />
                                  <span>Cetak / PDF</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Pratinjau Isi Dokumen (Dengan KOP Lembaga Asal & Toolbar Unduh) */}
      {dokumenBuka && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setDokumenBuka(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              isLandscapeBuka ? "max-w-[1040px]" : "max-w-[840px]"
            } max-h-[90dvh] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] flex flex-col overflow-hidden`}
          >
            {/* Header Modal */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--ui-line)] flex items-start justify-between gap-3 bg-[var(--ui-bg)]">
              <div className="min-w-0">
                <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  {dokumenBuka.tipe} · {dokumenBuka.namaGuru}
                  {kopDokumenBuka.namaLembaga ? ` · ${kopDokumenBuka.namaLembaga}` : ""}
                  {dokumenBuka.dihapusGuru ? " · DIHAPUS GURU (ARSIP)" : ""}
                </div>
                <h2 className="mt-0.5 font-bold text-[17px] sm:text-[18px] text-[#15171C] truncate">
                  {dokumenBuka.judul}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDokumenBuka(null)}
                className="p-1.5 text-[var(--text-2)] hover:text-[#15171C] shrink-0"
                aria-label="Tutup pratinjau"
              >
                <X size={18} />
              </button>
            </div>

            {/* Toolbar Unduh Word / Excel / PDF */}
            <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/70 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleUnduhDariModal("word")}
                  className="px-3 py-1.5 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1.5 text-[#15171C]"
                >
                  <FileDown size={14} className="text-role-blue-ink" />
                  <span>Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUnduhDariModal("excel")}
                  className="px-3 py-1.5 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1.5 text-[#15171C]"
                >
                  <FileSpreadsheet size={14} className="text-brand" />
                  <span>Excel ({dokumenBuka.soal.length > 0 ? ".xlsx" : ".xls"})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUnduhDariModal("pdf")}
                  className="px-3 py-1.5 rounded-[6px] border border-[#15171C] bg-[#15171C] text-[var(--bg-soft)] hover:bg-[#2A2D34] text-[12px] font-semibold inline-flex items-center gap-1.5"
                >
                  <Printer size={14} />
                  <span>Cetak / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => void salinIsi(dokumenBuka)}
                  className="px-3 py-1.5 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1.5 text-[#15171C]"
                >
                  {tersalin ? <Check size={13} /> : <Copy size={13} />}
                  <span>{tersalin ? "Tersalin" : "Salin teks"}</span>
                </button>
              </div>

              {dokumenBuka.soal.length > 0 && (
                <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#15171C] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sertakanKunci}
                    onChange={(e) => setSertakanKunci(e.target.checked)}
                    className="w-3.5 h-3.5 accent-[#15171C]"
                  />
                  <span>Sertakan kunci jawaban</span>
                </label>
              )}
            </div>

            {/* Area Isi Dokumen Berkop */}
            <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar bg-[var(--bg-soft)]/45">
              {dokumenBuka.soal.length > 0 ? (
                <div className="bg-bg border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-7 space-y-4 text-[14px] leading-relaxed text-[#15171C]">
                  {kopTerisi(kopDokumenBuka) && (
                    <KopSurat
                      kop={kopDokumenBuka}
                      judulDokumen={`NASKAH SOAL ${(dokumenBuka.tipe || "UJIAN").toUpperCase()}`}
                      subJudul={dokumenBuka.judul}
                    />
                  )}

                  {konversiKeSoal(dokumenBuka.soal).map((s, i) => (
                    <div
                      key={s.id || i}
                      className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/35 space-y-2"
                    >
                      <div className="tabular-angka text-[11px] font-semibold text-[var(--ui-brand)]">
                        SOAL {i + 1} · {s.tipe.toUpperCase()} · BOBOT {s.bobot}
                      </div>
                      {s.wacana && (
                        <div
                          className="p-3 rounded-[4px] border border-[var(--ui-line)] bg-bg text-[13.5px] leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: soalKeHtml(s.wacana) }}
                        />
                      )}
                      <div
                        className="[&_svg]:max-w-full"
                        dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                      />
                      {s.opsi.length > 0 && (
                        <ul className="pl-4 space-y-1 text-[13.5px]">
                          {s.opsi.map((op) => (
                            <li key={op.id}>
                              <strong>{op.id}.</strong>{" "}
                              <span dangerouslySetInnerHTML={{ __html: soalKeHtml(op.teks) }} />
                            </li>
                          ))}
                        </ul>
                      )}
                      {s.pasangan.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[13px] pt-1">
                          {s.pasangan.map((p, pi) => (
                            <div
                              key={pi}
                              className="px-2.5 py-1.5 rounded border border-[var(--ui-line)] bg-bg flex items-center justify-between gap-2"
                            >
                              <span>{p.kiri}</span>
                              <span className="tabular-angka text-[var(--ui-brand)]">→</span>
                              <span className="font-semibold">{p.kanan}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {sertakanKunci && (
                        <div className="tabular-angka text-[12px] text-[var(--ui-brand)]">
                          KUNCI: {s.kunci || s.panduanAI || "—"}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-bg border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-8 mx-auto w-full overflow-x-auto">
                  <div ref={previewRef} className="pdf-container w-full max-w-full">
                    <style>{`
                      .pdf-container { font-family: 'Times New Roman', Times, serif !important; font-size: 12pt; line-height: 1.55 !important; color: #000; max-width: 100%; overflow-wrap: break-word; }
                      .markdown-body { max-width: 100%; overflow-wrap: break-word; }
                      .markdown-body p { margin-bottom: .75rem; text-align: justify; }
                      .markdown-body table { width: 100%; border-collapse: collapse; margin-top: .75rem; margin-bottom: 1.15rem; }
                      .markdown-body table.promes-table { font-size: 9pt !important; }
                      .markdown-body th, .markdown-body td { border: 1pt solid #000; padding: 5px 8px; text-align: left; vertical-align: top; }
                      .markdown-body th { background-color: #f8fafc; font-weight: bold; text-align: center; }
                      .markdown-body h1 { font-size: 14pt; font-weight: bold; text-align: center; margin-bottom: 1rem; text-transform: uppercase; }
                      .markdown-body h2 { font-size: 12.5pt; margin-top: 1.1rem; margin-bottom: .45rem; font-weight: bold; text-transform: uppercase; }
                      .markdown-body h3 { font-size: 12pt; margin-top: .9rem; margin-bottom: .35rem; font-weight: bold; }
                      .markdown-body ul, .markdown-body ol { padding-left: 22px; margin-bottom: .9rem; }
                      .markdown-body li { margin-bottom: .3rem; }
                      .markdown-body img { max-width: 320px; height: auto; display: block; margin: 10px auto; }
                      .markdown-body svg { max-width: 100%; height: auto; display: block; margin: 10px auto; }
                      .sig-table { width: 100%; table-layout: fixed; }
                      .sig-table, .sig-table td, .sig-table th, .sig-table tr { border: none !important; padding: 4px; vertical-align: top; }
                      .kop-surat table, .kop-surat td, .header-table td, .header-table th { border: none !important; }
                    `}</style>

                    {dokumenBuka.kontenHtml ? (
                      <>
                        {kopTerisi(kopDokumenBuka) &&
                          !/class=["'][^"']*kop-surat/.test(dokumenBuka.kontenHtml) && (
                            <KopSurat
                              kop={kopDokumenBuka}
                              judulDokumen={judulCetakBuka}
                              subJudul={`${dokumenBuka.mapel}${
                                dokumenBuka.kelas ? ` — ${dokumenBuka.kelas}` : ""
                              }${
                                dokumenBuka.tahunPelajaran || kopDokumenBuka.tahunPelajaran
                                  ? ` — T.P. ${
                                      dokumenBuka.tahunPelajaran || kopDokumenBuka.tahunPelajaran
                                    }`
                                  : ""
                              }`}
                            />
                          )}
                        <div
                          className="markdown-body"
                          dangerouslySetInnerHTML={{
                            __html: bersihkanSvg(dokumenBuka.kontenHtml),
                          }}
                        />
                      </>
                    ) : (
                      <>
                        {kopTerisi(kopDokumenBuka) && (
                          <KopSurat
                            kop={kopDokumenBuka}
                            judulDokumen={judulCetakBuka}
                            subJudul={`${dokumenBuka.mapel}${
                              dokumenBuka.kelas ? ` — ${dokumenBuka.kelas}` : ""
                            }${
                              dokumenBuka.tahunPelajaran || kopDokumenBuka.tahunPelajaran
                                ? ` — T.P. ${
                                    dokumenBuka.tahunPelajaran || kopDokumenBuka.tahunPelajaran
                                  }`
                                : ""
                            }`}
                          />
                        )}

                        {isLandscapeBuka && (
                          <table
                            className="header-table"
                            style={{
                              width: "100%",
                              borderCollapse: "collapse",
                              marginBottom: "10px",
                              border: "none",
                            }}
                          >
                            <tbody>
                              <tr>
                                <td style={{ border: "none", width: "18%" }}>Mata Pelajaran</td>
                                <td style={{ border: "none", width: "2%" }}>:</td>
                                <td style={{ border: "none", width: "30%" }}>
                                  {dokumenBuka.mapel || "........................"}
                                </td>
                                <td style={{ border: "none", width: "18%" }}>Fase / Kelas</td>
                                <td style={{ border: "none", width: "2%" }}>:</td>
                                <td style={{ border: "none" }}>
                                  {dokumenBuka.fase || "-"} / {dokumenBuka.kelas || "-"}
                                </td>
                              </tr>
                              <tr>
                                <td style={{ border: "none" }}>Semester</td>
                                <td style={{ border: "none" }}>:</td>
                                <td style={{ border: "none" }}>
                                  {dokumenBuka.semester || kopDokumenBuka.semester || "Ganjil"}
                                </td>
                                <td style={{ border: "none" }}>Tahun Pelajaran</td>
                                <td style={{ border: "none" }}>:</td>
                                <td style={{ border: "none" }}>
                                  {dokumenBuka.tahunPelajaran ||
                                    kopDokumenBuka.tahunPelajaran ||
                                    "........................"}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        )}

                        <div className="markdown-body">
                          {sanitasiKontenBuka ? (
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              rehypePlugins={[rehypeRaw]}
                              components={{
                                table: ({ ...props }) => (
                                  <div className="w-full overflow-x-auto">
                                    <table
                                      className={isLandscapeBuka ? "promes-table" : ""}
                                      {...props}
                                    />
                                  </div>
                                ),
                                img: ({ src, alt, ...props }) => {
                                  if (!src || (typeof src === "string" && !src.trim())) return null;
                                  return (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img {...props} src={src} alt={alt || ""} loading="lazy" />
                                  );
                                },
                              }}
                            >
                              {sanitasiKontenBuka}
                            </ReactMarkdown>
                          ) : (
                            <p>(Konten dokumen kosong)</p>
                          )}
                        </div>

                        {(dokumenBuka.namaGuru || kopDokumenBuka.namaKepala) && (
                          <table
                            className="sig-table"
                            style={{
                              width: "100%",
                              borderCollapse: "collapse",
                              marginTop: "3rem",
                              pageBreakInside: "avoid",
                              border: "none",
                            }}
                          >
                            <tbody>
                              <tr>
                                <td style={{ width: "50%", border: "none" }} />
                                <td
                                  style={{
                                    width: "50%",
                                    border: "none",
                                    textAlign: "center",
                                  }}
                                >
                                  {kopDokumenBuka.kota || "........................"},{" "}
                                  {new Date().toLocaleDateString("id-ID", {
                                    day: "numeric",
                                    month: "long",
                                    year: "numeric",
                                  })}
                                </td>
                              </tr>
                              <tr>
                                <td
                                  colSpan={2}
                                  style={{
                                    border: "none",
                                    textAlign: "center",
                                    paddingTop: 10,
                                    paddingBottom: 20,
                                  }}
                                >
                                  Mengetahui,
                                </td>
                              </tr>
                              <tr>
                                <td style={{ border: "none", textAlign: "center" }}>
                                  {kopDokumenBuka.jabatanKepala || "Kepala Sekolah"}
                                </td>
                                <td style={{ border: "none", textAlign: "center" }}>
                                  Guru Penyusun
                                </td>
                              </tr>
                              <tr>
                                <td style={{ border: "none", height: 70 }} />
                                <td style={{ border: "none", height: 70 }} />
                              </tr>
                              <tr>
                                <td style={{ border: "none", textAlign: "center" }}>
                                  <strong>
                                    <u>
                                      {kopDokumenBuka.namaKepala ||
                                        "..................................."}
                                    </u>
                                  </strong>
                                  <br />
                                  NIP. {kopDokumenBuka.nipKepala || "............................"}
                                </td>
                                <td style={{ border: "none", textAlign: "center" }}>
                                  <strong>
                                    <u>
                                      {dokumenBuka.namaGuru ||
                                        "..................................."}
                                    </u>
                                  </strong>
                                  <br />
                                  NIP. {dokumenBuka.nipGuru || "............................"}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
