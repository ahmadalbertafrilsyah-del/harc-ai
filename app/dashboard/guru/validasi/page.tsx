"use client";

import { PageHeader } from "@/components/ui";
import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search, Clock, CheckCircle2, XCircle, Eye, X, Calendar, BookOpen,
  Loader2, Pencil, Cloud, FileDown, Printer, Stamp, Inbox, FileSpreadsheet,
} from "lucide-react";

import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, doc, updateDoc, serverTimestamp, where, getDoc } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";

import KopSurat from "@/components/KopSurat";
import EditorDokumen from "@/components/EditorDokumen";
import { MemuatHalaman } from "@/components/Memuat";
import { useKopLembaga, kopTerisi } from "@/lib/kop";
import { bersihkanSvg } from "@/lib/gambarAjar";


interface Dokumen {
  id: string;
  userId: string;
  tipe: string;
  mapel: string;
  kelas: string;
  fase?: string;
  topik: string;
  materi: string;
  tahunPelajaran?: string;
  createdAt: any;
  statusValidasi?: "menunggu" | "disetujui" | "ditolak";
  konten: string;
  kontenHtml?: string;
  feedback?: string;
}

type Tab = "antrean" | "disetujui" | "ditolak";

const TIPE_LANSKAP = ["PROMES", "PROTA", "ATP", "Kisi-kisi Ujian"];

export default function StatusKoleksiGuru() {
  const [activeTab, setActiveTab] = useState<Tab>("antrean");
  const [cari, setCari] = useState("");
  const [dokumen, setDokumen] = useState<Dokumen[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [npsn, setNpsn] = useState("");

  const [dipilih, setDipilih] = useState<Dokumen | null>(null);
  const [editorBuka, setEditorBuka] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [isExportingGoogle, setIsExportingGoogle] = useState(false);
  const [googleType, setGoogleType] = useState<"Docs" | "Sheets" | null>(null);

  const previewRef = useRef<HTMLDivElement>(null);
  const { kop } = useKopLembaga(npsn);

  useEffect(() => {
    const unsub = onAuthStateChanged(getAuth(), async (user) => {
      if (!user) { setIsLoading(false); return; }
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) setNpsn(snap.data().npsn || snap.data().instansi || "");

      const q = query(collection(db, "modul_ajar"), where("userId", "==", user.uid), orderBy("createdAt", "desc"));
      const unsubDocs = onSnapshot(q, (s) => {
        setDokumen(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Dokumen));
        setIsLoading(false);
      });
      return () => unsubDocs();
    });
    return () => unsub();
  }, []);

  const hitung = (tab: Tab) =>
    dokumen.filter((d) => {
      const st = d.statusValidasi || "menunggu";
      return tab === "antrean" ? st === "menunggu" : st === tab;
    }).length;

  const terfilter = dokumen.filter((d) => {
    const st = d.statusValidasi || "menunggu";
    const cocokTab = activeTab === "antrean" ? st === "menunggu" : st === activeTab;
    const c = cari.toLowerCase();
    const cocokCari = !c || (d.mapel || "").toLowerCase().includes(c) || (d.tipe || "").toLowerCase().includes(c) || (d.materi || d.topik || "").toLowerCase().includes(c);
    return cocokTab && cocokCari;
  });

  const isLanskap = dipilih ? TIPE_LANSKAP.includes(dipilih.tipe) : false;

  const simpanEdit = async (html: string) => {
    if (!dipilih) return;
    setMenyimpan(true);
    try {
      const statusBaru = dipilih.statusValidasi === "ditolak" ? "menunggu" : dipilih.statusValidasi || "menunggu";
      await updateDoc(doc(db, "modul_ajar", dipilih.id), {
        kontenHtml: html,
        statusValidasi: statusBaru,
        lastEditedAt: serverTimestamp(),
      });
      setDipilih({ ...dipilih, kontenHtml: html, statusValidasi: statusBaru });
      setEditorBuka(false);
      if (statusBaru === "menunggu") setActiveTab("antrean");
    } catch {
      alert("Gagal menyimpan perubahan.");
    } finally {
      setMenyimpan(false);
    }
  };

  const exportGoogle = async (type: "Docs" | "Sheets") => {
    if (!previewRef.current) return;
    setIsExportingGoogle(true);
    setGoogleType(type);
    try {
      const html = `<div style="font-family:'Times New Roman',serif;font-size:12pt;line-height:1.5">${previewRef.current.innerHTML}</div>`;
      await navigator.clipboard.write([new window.ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }) })]);
      setTimeout(() => {
        setIsExportingGoogle(false);
        setGoogleType(null);
        alert(`✅ Format tersalin. Tekan CTRL + V pada lembar Google ${type}.`);
        window.open(type === "Docs" ? "https://docs.new" : "https://sheets.new", "_blank");
      }, 1500);
    } catch {
      setIsExportingGoogle(false);
      setGoogleType(null);
      alert("Browser tidak mendukung penyalinan otomatis. Gunakan tombol Word.");
    }
  };

  const unduhWord = () => {
    if (!previewRef.current) return;
    const isi = previewRef.current.innerHTML;
    const header = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'><head><meta charset='utf-8'><title>Dokumen</title><style>@page WordSection1{size:${isLanskap ? "841.9pt 595.3pt" : "595.3pt 841.9pt"};margin:2.54cm}div.WordSection1{page:WordSection1}body,p,li,td,th,h1,h2,h3,h4,div{font-family:'Times New Roman',serif!important;font-size:11pt!important;color:black!important;line-height:1.5;text-align:justify}h1{font-size:14pt!important;font-weight:bold!important;text-align:center;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin:10pt 0;border:1pt solid black!important}td,th{border:1pt solid black!important;padding:4pt 8pt;vertical-align:top}th{background:#f2f2f2;font-weight:bold!important;text-align:center}img,svg{max-width:100%;height:auto}.kop-surat table,.kop-surat td,.header-table td,.header-table th,.sig-table td,.sig-table th{border:none!important}</style></head><body><div class="WordSection1">${isi}</div></body></html>`;
    const a = document.createElement("a");
    document.body.appendChild(a);
    a.href = "data:application/vnd.ms-word;charset=utf-8," + encodeURIComponent(header);
    a.download = `${dipilih?.tipe || "Dokumen"}_${dipilih?.mapel || ""}.doc`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    a.click();
    document.body.removeChild(a);
  };

  const cetakPDF = () => {
    if (!previewRef.current) return;
    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:absolute;top:-9999px;left:-9999px;width:210mm;height:100vh";
    document.body.appendChild(iframe);
    iframe.contentWindow?.document.open();
    iframe.contentWindow?.document.write(`<html><head><title>Cetak</title><style>@page{size:A4 ${isLanskap ? "landscape" : "portrait"};margin:1.6cm}body{font-family:'Times New Roman',serif!important;font-size:11pt!important;line-height:1.5!important;color:#000;text-align:justify}h1{text-align:center;font-size:14pt;font-weight:bold;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin:1rem 0;border:1pt solid #000}th,td{border:1pt solid #000;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f2f2f2;font-weight:bold;text-align:center}tr{page-break-inside:avoid}img,svg{max-width:100%;height:auto}.kop-surat table,.kop-surat td,.header-table td,.header-table th,.sig-table td,.sig-table th{border:none!important}</style></head><body>${previewRef.current.innerHTML}</body></html>`);
    iframe.contentWindow?.document.close();
    setTimeout(() => { iframe.contentWindow?.focus(); iframe.contentWindow?.print(); setTimeout(() => document.body.removeChild(iframe), 1000); }, 500);
  };

  const tglTeks = (t: any) =>
    t?.seconds ? new Date(t.seconds * 1000).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "—";

  if (isLoading) return <MemuatHalaman label="Memuat koleksi dokumen..." />;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="max-w-7xl mx-auto w-full space-y-4 md:space-y-5 pb-4">
      <PageHeader
        judul={"Koleksi & Status Dokumen"}
        deskripsi={<>Pantau status perangkat ajar Anda, revisi kapan saja dengan editor seperti Word, dan ekspor ke Word/PDF/Google.</>}
        aksi={
          <>
        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="absolute left-3 top-1/2 [transform:translateY(-50%)] text-text-2" size={16} />
          <input
            type="text"
            placeholder="Cari mapel, tipe, atau materi..."
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            className="w-full min-h-[42px] pl-9 pr-3 bg-bg-soft/60 border border-line-strong rounded-[14px] text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 focus:bg-bg "
          />
        </div>
          </>
        }
      />

      {/* RINGKASAN */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <KartuStat ikon={Clock} label="Ditinjau" nilai={hitung("antrean")} nuansa="amber" />
        <KartuStat ikon={CheckCircle2} label="Disetujui" nilai={hitung("disetujui")} nuansa="emerald" />
        <KartuStat ikon={XCircle} label="Perlu Revisi" nilai={hitung("ditolak")} nuansa="rose" />
      </div>

      {/* TABS */}
      <nav className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-line">
          {([["antrean", "Sedang Ditinjau", Clock], ["disetujui", "Disetujui", CheckCircle2], ["ditolak", "Perlu Revisi", XCircle]] as const).map(([id, label, Ikon]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`shrink-0 min-h-[44px] px-3.5 text-[12px] font-bold flex items-center gap-1.5 border-b-2 transition-colors ${
                activeTab === id ? "border-primary text-role-blue-ink" : "border-transparent text-text-2 hover:text-ink"
              }`}
            >
              <Ikon size={15} /> {label}
              <span className="bg-bg-soft text-text-2 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{hitung(id)}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* DAFTAR */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <AnimatePresence mode="popLayout">
          {terfilter.length > 0 ? (
            terfilter.map((d) => (
              <motion.article
                layout
                key={d.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-bg border border-line/80 rounded-[20px] p-4 hover:shadow-md hover:border-primary/50 transition-all flex flex-col shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]"
              >
                <div className="flex justify-between items-start gap-2 mb-2.5">
                  <span className="bg-bg-soft text-ink text-[10px] font-bold px-2 py-1 rounded-md border border-line truncate">{d.tipe}</span>
                  <LencanaStatus status={d.statusValidasi} />
                </div>
                <h3 className="font-bold text-ink text-[14px] leading-snug line-clamp-2 mb-3 flex-1">
                  {d.materi || d.topik || "Dokumen Tanpa Judul"}
                </h3>
                <div className="space-y-1.5 pt-3 border-t border-line">
                  <p className="text-[11px] text-text-2 flex items-center gap-1.5"><BookOpen size={12} className="text-text-2" /> {d.mapel} {d.kelas && `• ${d.kelas}`}</p>
                  <p className="text-[10px] text-text-2 flex items-center gap-1.5"><Calendar size={12} /> {tglTeks(d.createdAt)}</p>
                </div>
                <button
                  onClick={() => setDipilih(d)}
                  className="mt-3.5 w-full min-h-[42px] bg-bg-soft hover:bg-role-blue-bg text-role-blue-ink border border-line hover:border-line-strong rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2"
                >
                  <Eye size={14} /> Tinjau & Revisi
                </button>
              </motion.article>
            ))
          ) : (
            <div className="col-span-full py-16 flex flex-col items-center justify-center text-center">
              <Inbox size={44} className="mb-3 text-text-2" />
              <h3 className="text-sm font-bold text-text-2">Tidak ada dokumen</h3>
              <p className="text-[12px] text-text-2 mt-1">Belum ada dokumen pada kategori ini.</p>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* MODAL TINJAUAN */}
      <AnimatePresence>
        {dipilih && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink/50 backdrop-blur-sm sm:p-4">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              className="bg-bg w-full sm:max-w-6xl h-[92dvh] sm:h-[90dvh] rounded-t-[26px] sm:rounded-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] flex flex-col overflow-hidden"
            >
              {/* Header modal */}
              <div className="flex justify-between items-center gap-2 p-3 sm:p-4 border-b border-line bg-bg-soft shrink-0">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-ink flex items-center gap-2 truncate">
                    <BookOpen size={17} className="text-role-blue-ink shrink-0" /> {dipilih.materi || dipilih.topik || "Dokumen"}
                  </h3>
                  <p className="text-[11px] text-text-2 mt-0.5">{dipilih.tipe} • {dipilih.mapel} {dipilih.kelas}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setEditorBuka(true)}
                    className="min-h-[38px] px-3.5 bg-primary hover:bg-primary-hover text-white rounded-lg text-[12px] font-bold flex items-center gap-1.5 transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                  >
                    <Pencil size={14} /> Revisi
                  </button>
                  <button onClick={() => setDipilih(null)} aria-label="Tutup" className="min-h-[38px] w-10 flex items-center justify-center text-text-2 hover:text-danger bg-bg border border-line rounded-lg">
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                {/* Preview */}
                <div className="flex-1 min-h-[42dvh] lg:min-h-0 overflow-y-auto custom-scrollbar bg-bg-soft p-2.5 sm:p-6">
                  <div
                    ref={previewRef}
                    className={`bg-bg shadow-lg border border-line-strong rounded-xl sm:rounded p-3.5 sm:p-8 md:p-12 mx-auto w-full overflow-hidden ${isLanskap ? "" : "max-w-4xl"}`}
                  >
                    <div className="markdown-body w-full max-w-full">
                      <style>{gayaPreview}</style>
                      {dipilih.kontenHtml ? (
                        <div dangerouslySetInnerHTML={{ __html: bersihkanSvg(dipilih.kontenHtml) }} />
                      ) : (
                        <>
                          {kopTerisi(kop) && (
                            <KopSurat kop={kop} judulDokumen={dipilih.tipe?.toUpperCase()} subJudul={`${dipilih.mapel}${dipilih.kelas ? ` — ${dipilih.kelas}` : ""}`} />
                          )}
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            rehypePlugins={[rehypeRaw]}
                            components={{
                              table: ({ ...props }) => <div className={isLanskap ? "w-full overflow-x-auto" : "table-wrapper"}><table {...props} /></div>,
                              /* eslint-disable-next-line @next/next/no-img-element */
                              img: ({ ...props }) => <img {...props} alt={props.alt || ""} loading="lazy" />,
                            }}
                          >
                            {bersihkanSvg(dipilih.konten || "").replace(/<br\s*\/?>(\n)?/gi, "\n")}
                          </ReactMarkdown>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sisi info */}
                <aside className="w-full max-h-[38dvh] lg:max-h-none lg:w-[320px] bg-bg border-t lg:border-t-0 lg:border-l border-line flex flex-col shrink-0">
                  <div className="p-4 sm:p-5 flex-1 overflow-y-auto custom-scrollbar space-y-5">
                    <div className={`p-3.5 rounded-xl border ${
                      dipilih.statusValidasi === "disetujui" ? "bg-mint border-primary/30" :
                      dipilih.statusValidasi === "ditolak" ? "bg-danger-bg border-danger/30" : "bg-gold-soft border-gold/40"
                    }`}>
                      <p className={`text-[11px] font-bold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
                        dipilih.statusValidasi === "disetujui" ? "text-brand" :
                        dipilih.statusValidasi === "ditolak" ? "text-danger" : "text-gold-ink"
                      }`}>
                        {dipilih.statusValidasi === "ditolak" ? <XCircle size={14} /> : dipilih.statusValidasi === "disetujui" ? <CheckCircle2 size={14} /> : <Clock size={14} />}
                        {dipilih.statusValidasi === "ditolak" ? "Perlu Revisi" : dipilih.statusValidasi || "Menunggu Tinjauan"}
                      </p>
                      <div className="text-[12px] text-ink leading-relaxed bg-white/70 p-2.5 rounded-lg border border-white/60">
                        <span className="font-bold block mb-1">Catatan Validator:</span>
                        {dipilih.feedback ? <span className="italic">&ldquo;{dipilih.feedback}&rdquo;</span> : <span className="text-text-2">Belum ada catatan.</span>}
                      </div>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold text-text-2 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <Stamp size={13} /> Ekspor Dokumen
                      </p>
                      <div className="space-y-2">
                        {isLanskap ? (
                          <TombolAksi onClick={() => exportGoogle("Sheets")} ikon={FileSpreadsheet} label="Edit di Google Sheets" nuansa="emerald" />
                        ) : (
                          <TombolAksi onClick={() => exportGoogle("Docs")} ikon={Cloud} label="Edit di Google Docs" nuansa="blue" />
                        )}
                        <TombolAksi onClick={unduhWord} ikon={FileDown} label="Unduh Word (.doc)" />
                        <TombolAksi onClick={cetakPDF} ikon={Printer} label="Cetak / Simpan PDF" />
                      </div>
                    </div>

                    <div className="text-[11px] text-text-2 leading-relaxed bg-bg-soft p-3.5 rounded-xl border border-line">
                      Tekan <span className="font-bold text-ink">Revisi</span> untuk menyunting dokumen seperti di Word: format teks, tabel, gambar, dan perbaikan sebagian dengan AI. Dokumen yang direvisi dari status &ldquo;Perlu Revisi&rdquo; otomatis diajukan ulang.
                    </div>
                  </div>
                </aside>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* OVERLAY EKSPOR GOOGLE */}
      <AnimatePresence>
        {isExportingGoogle && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-white/85 backdrop-blur-sm p-4">
            <div className="flex flex-col items-center text-center p-6 bg-bg shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] rounded-[22px] border border-line/80 max-w-sm">
              <Loader2 size={40} className={`animate-spin mb-4 ${googleType === "Docs" ? "text-role-blue-ink" : "text-primary"}`} />
              <h3 className={`font-bold text-base text-ink`}>Menyiapkan Format...</h3>
              <p className="text-xs text-text-2 mt-2">Menyalin dokumen ke memori untuk ditempel ke Google {googleType}.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EDITOR WYSIWYG */}
      {dipilih && (
        <EditorDokumen
          buka={editorBuka}
          htmlAwal={editorBuka ? (previewRef.current?.innerHTML || "").replace(/<style[\s\S]*?<\/style>/gi, "") : ""}
          judul={`Revisi ${dipilih.tipe}`}
          menyimpan={menyimpan}
          gambarMapel={dipilih.mapel}
          gambarJenjang={dipilih.kelas}
          onTutup={() => setEditorBuka(false)}
          onSimpan={simpanEdit}
        />
      )}
    </motion.div>
  );
}

/* ---------------------------------- UI ---------------------------------- */

const gayaPreview = `
  .markdown-body { font-family: 'Times New Roman', Times, serif; font-size: 11.5px; line-height: 1.5; color: #000; text-align: left; max-width: 100%; overflow-wrap: break-word; word-break: normal; }
  @media (min-width: 640px) { .markdown-body { font-size: 13px; line-height: 1.6; } }
  @media (min-width: 768px) { .markdown-body { font-size: 12pt; text-align: justify; } }
  .markdown-body p { margin-bottom: .65rem; }
  .markdown-body table { width: 100%; border-collapse: collapse; margin: .85rem 0; }
  .markdown-body th, .markdown-body td { border: 1pt solid #000; padding: 4px 5px; text-align: left; vertical-align: top; overflow-wrap: break-word; word-break: normal; font-size: 10.5px; line-height: 1.4; }
  @media (min-width: 640px) { .markdown-body th, .markdown-body td { padding: 6px 10px; font-size: inherit; line-height: 1.55; } }
  .markdown-body th { background: #f2f2f2; font-weight: bold; text-align: center; }
  .markdown-body h1 { text-align: center; font-size: 13px; font-weight: bold; margin-bottom: .85rem; text-transform: uppercase; }
  .markdown-body h2 { font-weight: bold; font-size: 12px; margin: 1rem 0 .45rem; text-transform: uppercase; }
  .markdown-body h3 { font-weight: bold; font-size: 11.5px; margin: .85rem 0 .35rem; }
  @media (min-width: 640px) {
    .markdown-body h1 { font-size: 1.2em; margin-bottom: 1.2rem; }
    .markdown-body h2 { font-size: 1.06em; margin: 1.2rem 0 .5rem; }
    .markdown-body h3 { font-size: 1em; margin: 1rem 0 .4rem; }
  }
  .markdown-body ul, .markdown-body ol { padding-left: 16px; margin-bottom: .85rem; }
  @media (min-width: 640px) { .markdown-body ul, .markdown-body ol { padding-left: 22px; margin-bottom: 1rem; } }
  .markdown-body li { margin-bottom: .3rem; }
  .markdown-body img, .markdown-body svg { max-width: 100%; height: auto; display: block; margin: 10px auto; }
  .table-wrapper { overflow-x: auto; -webkit-overflow-scrolling: touch; width: 100%; max-width: 100%; margin-bottom: 1rem; }
  .kop-surat table, .kop-surat td, .header-table td, .header-table th, .sig-table td, .sig-table th { border: none !important; }
`;

function KartuStat({ ikon: Ikon, label, nilai, nuansa }: { ikon: any; label: string; nilai: number; nuansa: "amber" | "emerald" | "rose" }) {
  const gaya = {
    amber: "bg-gold-soft text-gold-ink border-gold/40",
    emerald: "bg-mint text-primary border-primary/30",
    rose: "bg-danger-bg text-danger border-danger/30",
  }[nuansa];
  return (
    <div className="bg-bg border border-line/80 rounded-[22px] p-2.5 sm:p-4 flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-3 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <span className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border shrink-0 ${gaya}`}>
        <Ikon size={17} />
      </span>
      <div className="min-w-0 w-full">
        <p className="text-lg sm:text-xl font-black text-ink leading-none tabular-nums">{nilai}</p>
        <p className="text-[10px] sm:text-[11px] font-bold text-text-2 uppercase tracking-wider mt-1 truncate">{label}</p>
      </div>
    </div>
  );
}

function LencanaStatus({ status }: { status?: string }) {
  if (status === "disetujui") return <span className="bg-mint text-brand text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1 shrink-0"><CheckCircle2 size={11} /> Disetujui</span>;
  if (status === "ditolak") return <span className="bg-danger-bg text-danger text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1 shrink-0"><XCircle size={11} /> Revisi</span>;
  return <span className="bg-gold-soft text-gold-ink text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1 shrink-0"><Clock size={11} /> Menunggu</span>;
}

function TombolAksi({ onClick, ikon: Ikon, label, nuansa = "netral" }: { onClick: () => void; ikon: any; label: string; nuansa?: "netral" | "blue" | "emerald" }) {
  const gaya = {
    netral: "bg-bg hover:bg-bg-soft text-ink border-line-strong",
    blue: "bg-role-blue-bg hover:bg-role-blue-bg text-role-blue-ink border-line-strong",
    emerald: "bg-mint hover:bg-mint text-brand border-primary/30",
  }[nuansa];
  return (
    <button onClick={onClick} className={`w-full min-h-[44px] px-3 rounded-xl text-[12px] font-bold flex items-center justify-center gap-2 border transition-colors ${gaya}`}>
      <Ikon size={15} /> {label}
    </button>
  );
}
