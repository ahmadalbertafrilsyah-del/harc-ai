"use client";

import { useRef, useState, type DragEvent } from "react";
import { getAuth } from "firebase/auth";
import {
  AlertTriangle,
  FileText,
  Loader2,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";

const BATAS_BYTE = 4 * 1024 * 1024;
const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const FOKUS = [
  { id: "kelengkapan", label: "Lengkapi komponen yang kurang", ket: "Tambah bagian wajib yang belum ada" },
  { id: "kurikulum", label: "Selaraskan dengan kurikulum", ket: "Istilah, CP, TP, dan profil sesuai regulasi" },
  { id: "kegiatan", label: "Perkaya kegiatan pembelajaran", ket: "Langkah lebih aktif dan bermakna" },
  { id: "asesmen", label: "Perkuat asesmen & rubrik", ket: "Diagnostik, formatif, sumatif" },
  { id: "hots", label: "Naikkan ke HOTS", ket: "Pertanyaan dan tugas tingkat tinggi" },
  { id: "bahasa", label: "Perbaiki bahasa", ket: "Ejaan, tanda baca, tata bahasa" },
  { id: "format", label: "Rapikan format & tabel", ket: "Judul, penomoran, tabel konsisten" },
] as const;

const FOKUS_AWAL = ["kelengkapan", "kurikulum", "bahasa"];

export type HasilPerbaikan = {
  konten: string;
  catatan: string[];
  judul: string;
  tipe: string;
  mapel: string;
  tokenDipakai: number;
};

type Props = {
  sumber: string;
  onSumber: (v: string) => void;
  tipe: string;
  onTipe: (v: string) => void;
  opsiTipe: string[];
  mapel: string;
  onMapel: (v: string) => void;
  aiTokens: number;
  sibuk: boolean;
  onMulai: () => void;
  onSelesai: (h: HasilPerbaikan) => void;
  onGagal: () => void;
};

function formatUkuran(b: number) {
  return b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export default function PerbaikiFileAI({
  sumber,
  onSumber,
  tipe,
  onTipe,
  opsiTipe,
  mapel,
  onMapel,
  aiTokens,
  sibuk,
  onMulai,
  onSelesai,
  onGagal,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [seret, setSeret] = useState(false);
  const [fokus, setFokus] = useState<string[]>(FOKUS_AWAL);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState("");

  const pilihFile = (f: File | undefined | null) => {
    if (!f) return;
    const nama = f.name.toLowerCase();
    const didukung = /\.(docx|pdf|png|jpe?g|webp|txt|md)$/.test(nama);
    if (nama.endsWith(".doc")) {
      setGalat("Format .doc lama belum bisa dibaca. Simpan ulang sebagai .docx atau PDF, lalu unggah lagi.");
      return;
    }
    if (!didukung) {
      setGalat("Format belum didukung. Gunakan DOCX, PDF, gambar (PNG/JPG/WEBP), atau TXT.");
      return;
    }
    if (f.size > BATAS_BYTE) {
      setGalat(`Ukuran berkas ${formatUkuran(f.size)} melebihi batas 4 MB. Kecilkan atau pecah dokumennya.`);
      return;
    }
    setGalat("");
    setFile(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setSeret(false);
    if (sibuk) return;
    pilihFile(e.dataTransfer.files?.[0]);
  };

  const toggleFokus = (id: string) =>
    setFokus((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const kirim = async () => {
    if (!file || sibuk) return;
    if (aiTokens <= 0) {
      setGalat("Sisa Token AI Anda habis.");
      return;
    }
    if (fokus.length === 0 && !catatan.trim()) {
      setGalat("Pilih minimal satu butir perbaikan atau tulis catatan untuk AI.");
      return;
    }

    setGalat("");
    onMulai();
    try {
      const nama = file.name.toLowerCase();
      const payload: Record<string, unknown> = {
        fileName: file.name,
        jenis: tipe,
        sumber,
        mapel,
        fokus,
        catatan,
      };

      if (/\.(txt|md)$/.test(nama)) {
        payload.fileText = await file.text();
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.onerror = () => reject(new Error("Gagal membaca berkas."));
          r.readAsDataURL(file);
        });
        payload.fileBase64 = dataUrl.split(",")[1] || "";
        payload.mimeType = nama.endsWith(".docx")
          ? MIME_DOCX
          : nama.endsWith(".pdf")
            ? "application/pdf"
            : file.type || (nama.endsWith(".png") ? "image/png" : "image/jpeg");
      }

      const idToken = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/perbaiki-dokumen", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify(payload),
      });

      let data: any = {};
      try {
        data = await res.json();
      } catch {
        /* respons bukan JSON (mis. batas ukuran server) */
      }
      if (!res.ok) {
        throw new Error(
          data.error ||
            (res.status === 413
              ? "Berkas terlalu besar untuk diproses."
              : "Gagal memperbaiki dokumen. Coba lagi.")
        );
      }

      onSelesai({
        konten: data.hasil as string,
        catatan: (data.catatan as string[]) || [],
        judul: file.name.replace(/\.[^.]+$/, ""),
        tipe,
        mapel,
        tokenDipakai: Number(data.tokenDipakai) || 0,
      });
    } catch (e: any) {
      setGalat(e?.message || "Gagal memperbaiki dokumen.");
      onGagal();
    }
  };

  const kelasKolom =
    "w-full min-h-[44px] px-3.5 rounded-[14px] bg-bg-soft/60 focus:bg-bg text-ink text-[14px] border border-line-strong focus:border-primary outline-none transition-colors";

  return (
    <section className="bg-bg rounded-[22px] border border-line/80 overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <div className="px-4 sm:px-5 py-3.5 border-b border-line bg-bg-soft flex items-center gap-2">
        <Sparkles size={17} className="text-brand" />
        <h2 className="text-sm font-bold text-ink uppercase tracking-wide">Perbaiki File Saya dengan AI</h2>
      </div>

      <div className="p-4 sm:p-5 md:p-6 space-y-5 md:space-y-6">
        {/* 1. Unggah */}
        <div>
          <p className="block text-[11px] font-bold text-text-2 uppercase tracking-widest mb-2.5">
            1. Unggah perangkat ajar Anda
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
            className="hidden"
            onChange={(e) => {
              pilihFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />

          {file ? (
            <div className="flex items-center gap-3.5 rounded-[18px] border border-primary/40 bg-mint/60 p-4">
              <span className="w-12 h-12 rounded-[14px] bg-primary text-white flex items-center justify-center shrink-0">
                <FileText size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-ink text-[15px] truncate">{file.name}</p>
                <p className="text-[13px] text-text-2">{formatUkuran(file.size)} · siap diperbaiki</p>
              </div>
              <button
                type="button"
                onClick={() => setFile(null)}
                disabled={sibuk}
                aria-label="Ganti berkas"
                className="min-w-[40px] min-h-[40px] rounded-[12px] border border-line bg-bg text-text-2 hover:text-danger hover:border-danger/40 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setSeret(true);
              }}
              onDragLeave={() => setSeret(false)}
              onDrop={onDrop}
              className={`w-full rounded-[20px] border-2 border-dashed px-4 py-9 sm:py-11 text-center transition-colors cursor-pointer flex flex-col items-center gap-2.5 ${
                seret ? "border-primary bg-mint" : "border-line-strong bg-bg-soft/60 hover:border-primary/60 hover:bg-mint/40"
              }`}
            >
              <span className="w-14 h-14 rounded-[16px] bg-mint text-brand flex items-center justify-center">
                <UploadCloud size={28} />
              </span>
              <span className="text-[16px] font-extrabold text-ink">
                Tarik berkas ke sini, atau <span className="text-brand underline underline-offset-4">pilih dari perangkat</span>
              </span>
              <span className="text-[13px] text-text-2">Word (.docx), PDF, foto/scan, atau teks · maksimal 4 MB</span>
            </button>
          )}
        </div>

        {/* 2. Identitas singkat */}
        <div>
          <p className="block text-[11px] font-bold text-text-2 uppercase tracking-widest mb-2.5">2. Tentang dokumen ini</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="block text-[12px] font-bold text-text-2 mb-1.5">Jenis dokumen</span>
              <select value={tipe} onChange={(e) => onTipe(e.target.value)} className={kelasKolom} disabled={sibuk}>
                {opsiTipe.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-[12px] font-bold text-text-2 mb-1.5">Standar kurikulum acuan</span>
              <select value={sumber} onChange={(e) => onSumber(e.target.value)} className={kelasKolom} disabled={sibuk}>
                <option value="Kemendikdasmen (SK BSKAP 046/H/KR/2025)">Kemendikdasmen — Pembelajaran Mendalam (SK BSKAP 046/H/KR/2025)</option>
                <option value="Kemendikdasmen (SK BSKAP 32/2024)">Kemendikdasmen — Kurikulum Merdeka (SK BSKAP 032/H/KR/2024)</option>
                <option value="Kementerian Agama (KMA 1503/2025)">Kementerian Agama — Madrasah (KMA 1503/2025: P5RA & KBC)</option>
              </select>
            </label>
            <label className="block sm:col-span-3">
              <span className="block text-[12px] font-bold text-text-2 mb-1.5">Mata pelajaran (opsional, AI akan membaca dari berkas)</span>
              <input
                type="text"
                value={mapel}
                onChange={(e) => onMapel(e.target.value)}
                placeholder="Cth: Matematika / IPAS / Fikih"
                className={kelasKolom}
                disabled={sibuk}
              />
            </label>
          </div>
        </div>

        {/* 3. Butir perbaikan */}
        <div>
          <p className="block text-[11px] font-bold text-text-2 uppercase tracking-widest mb-2.5">3. Apa yang perlu diperbaiki?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {FOKUS.map((f) => {
              const aktif = fokus.includes(f.id);
              return (
                <label
                  key={f.id}
                  className={`flex items-start gap-3 rounded-[16px] border p-3.5 cursor-pointer transition-colors ${
                    aktif ? "border-primary bg-mint/60" : "border-line bg-bg hover:border-primary/40"
                  } ${sibuk ? "pointer-events-none opacity-60" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={aktif}
                    onChange={() => toggleFokus(f.id)}
                    className="mt-0.5 w-[18px] h-[18px] accent-[var(--primary)] shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-extrabold text-ink leading-snug">{f.label}</span>
                    <span className="block text-[12.5px] text-text-2 leading-snug mt-0.5">{f.ket}</span>
                  </span>
                </label>
              );
            })}
          </div>

          <label className="block mt-3.5">
            <span className="block text-[12px] font-bold text-text-2 mb-1.5">Catatan khusus untuk AI (opsional)</span>
            <textarea
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={sibuk}
              maxLength={1500}
              placeholder="Cth: Ubah model pembelajaran menjadi Problem Based Learning, kurangi kegiatan jadi 2 pertemuan, tambahkan diferensiasi untuk siswa yang kesulitan membaca."
              className={`${kelasKolom} py-3 leading-relaxed resize-y`}
            />
          </label>
        </div>

        {galat && (
          <div role="alert" className="flex items-start gap-2.5 rounded-[14px] bg-danger-bg text-danger px-4 py-3 text-[14px] font-semibold">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span>{galat}</span>
          </div>
        )}

        <button
          type="button"
          onClick={kirim}
          disabled={!file || sibuk}
          className="w-full min-h-[52px] rounded-[14px] bg-primary hover:bg-primary-hover text-white font-extrabold text-[15px] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          {sibuk ? (
            <>
              <Loader2 size={20} className="animate-spin" /> Memperbaiki Dokumen...
            </>
          ) : (
            <>
              <Sparkles size={20} /> Perbaiki dengan AI
            </>
          )}
        </button>
        <p className="text-[12.5px] text-text-2 text-center leading-relaxed">
          Isi asli Anda dipertahankan; AI hanya memperbaiki sesuai butir yang dipilih. Hasilnya bisa diedit, diunduh, dan
          tersimpan otomatis di Koleksi. Pemakaian token mengikuti panjang dokumen.
        </p>
      </div>
    </section>
  );
}
