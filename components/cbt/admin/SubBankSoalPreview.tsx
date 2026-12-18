"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  FileUp,
  PenLine,
  Plus,
  Printer,
  Trash2,
  X,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { KOP_KOSONG } from "@/lib/kop";
import {
  cetakHtml,
  htmlLembarSoal,
  htmlLJK,
  kelompokkanSoal,
  soalKeHtml,
  type Soal as SoalCetak,
} from "@/lib/soal";
import {
  PENGATURAN_UJIAN_DEFAULT,
  type KelasCbt,
  type SoalAdminCbt,
  type TipeSoalCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

function normTipe(raw: string): TipeSoalCbt {
  const t = String(raw || "").trim().toLowerCase();
  if (t.includes("benar") || t === "bs" || t === "b/s") return "Benar/Salah";
  if (t.includes("jodoh")) return "Jodohkan";
  if (t.includes("isian")) return "Isian Singkat";
  if (t.includes("uraian") || t.includes("esai") || t.includes("essay")) return "Uraian";
  return "PG";
}

function buatSoalKosong(tipe: TipeSoalCbt, urutan: number): SoalAdminCbt {
  return {
    id: `soal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipe,
    pertanyaan: "",
    wacana: "",
    opsi: tipe === "PG" ? ["A", "B", "C", "D"].map((id) => ({ id, teks: "" })) : [],
    pasangan: tipe === "Jodohkan" ? [{ kiri: "", kanan: "" }, { kiri: "", kanan: "" }] : [],
    kunci: tipe === "PG" ? "A" : tipe === "Benar/Salah" ? "Benar" : "",
    pembahasan: "",
    urutan,
    bobot: tipe === "Uraian" ? 5 : tipe === "Jodohkan" || tipe === "Isian Singkat" ? 2 : 1,
  };
}

export default function SubBankSoalPreview({
  kelas,
  ujianKelas,
}: {
  kelas: KelasCbt;
  ujianKelas: UjianCbt[];
}) {
  const [ujianId, setUjianId] = useState<string>(ujianKelas[0]?.id || "");
  const [mode, setMode] = useState<"preview" | "editor">("preview");
  const [tampilKunciPreview, setTampilKunciPreview] = useState(true);

  const [soalList, setSoalList] = useState<SoalAdminCbt[]>([]);
  const [memuat, setMemuat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");

  // Modal ambil dari Bank Soal Umum (bank_soal)
  const [modalBank, setModalBank] = useState(false);
  const [daftarBankUmum, setDaftarBankUmum] = useState<
    Array<{ id: string; judul: string; mapel: string; jumlah: number; soal: unknown[] }>
  >([]);

  // Buat paket ujian cepat jika kelas belum punya ujian
  const [judulBaru, setJudulBaru] = useState("");
  const [sedangBuatUjian, setSedangBuatUjian] = useState(false);

  useEffect(() => {
    if (!ujianId && ujianKelas[0]?.id) {
      setUjianId(ujianKelas[0].id);
    } else if (ujianId && !ujianKelas.some((u) => u.id === ujianId)) {
      setUjianId(ujianKelas[0]?.id || "");
    }
  }, [ujianId, ujianKelas]);

  const ujianAktif = ujianKelas.find((u) => u.id === ujianId) || null;

  useEffect(() => {
    if (!ujianId) {
      setSoalList([]);
      return;
    }
    let batal = false;
    const muat = async () => {
      setMemuat(true);
      try {
        const uRef = doc(db, "cbt_ujian", ujianId);
        const [sSnap, kSnap] = await Promise.all([
          getDocs(query(collection(uRef, "soal"), orderBy("urutan", "asc"))),
          getDocs(collection(uRef, "kunci")),
        ]);
        if (batal) return;
        const petaK = new Map<string, Record<string, unknown>>();
        kSnap.docs.forEach((d) => petaK.set(d.id, d.data()));
        setSoalList(
          sSnap.docs.map((d, idx) => {
            const s = d.data();
            const k = petaK.get(d.id) || {};
            return {
              id: d.id,
              tipe: (s.tipe || "PG") as TipeSoalCbt,
              pertanyaan: String(s.pertanyaan || ""),
              wacana: String(s.wacana || ""),
              opsi: Array.isArray(s.opsi) ? s.opsi : [],
              pasangan: Array.isArray(k.pasangan)
                ? (k.pasangan as Array<{ kiri: string; kanan: string }>)
                : [],
              kunci: String(k.kunci || ""),
              pembahasan: String(k.pembahasan || ""),
              urutan: Number(s.urutan ?? idx + 1),
              bobot: Number(s.bobot || 1),
            };
          })
        );
      } finally {
        if (!batal) setMemuat(false);
      }
    };
    void muat();
    return () => {
      batal = true;
    };
  }, [ujianId]);

  const buatUjianCepat = async () => {
    if (!judulBaru.trim()) return;
    setSedangBuatUjian(true);
    try {
      const ref = await addDoc(collection(db, "cbt_ujian"), {
        kelasId: kelas.id,
        judul: judulBaru.trim(),
        jenis: "Ujian CBT",
        petunjuk: "",
        pengaturan: { ...PENGATURAN_UJIAN_DEFAULT },
        jumlahSoal: 0,
        remidiDiizinkan: [],
        dibuatPada: serverTimestamp(),
        diperbaruiPada: serverTimestamp(),
      });
      setJudulBaru("");
      setUjianId(ref.id);
    } finally {
      setSedangBuatUjian(false);
    }
  };

  const simpanSemuaSoal = async (daftar: SoalAdminCbt[]) => {
    if (!ujianId) return;
    setMenyimpan(true);
    setPesan("");
    try {
      const uRef = doc(db, "cbt_ujian", ujianId);
      const [oldSoal, oldKunci] = await Promise.all([
        getDocs(collection(uRef, "soal")),
        getDocs(collection(uRef, "kunci")),
      ]);
      const keepIds = new Set(daftar.map((s) => s.id));

      // Kumpulkan operasi agar aman terhadap batas 500 operasi per writeBatch Firestore
      type Op =
        | { tipe: "delete"; ref: ReturnType<typeof doc> }
        | { tipe: "set"; ref: ReturnType<typeof doc>; data: Record<string, unknown> };

      const ops: Op[] = [];
      oldSoal.docs.forEach((d) => {
        if (!keepIds.has(d.id)) ops.push({ tipe: "delete", ref: d.ref });
      });
      oldKunci.docs.forEach((d) => {
        if (!keepIds.has(d.id)) ops.push({ tipe: "delete", ref: d.ref });
      });

      daftar.forEach((s, idx) => {
        const urutan = idx + 1;
        const pas = (s.pasangan || []).filter((p) => p.kiri.trim() || p.kanan.trim());
        ops.push({
          tipe: "set",
          ref: doc(uRef, "soal", s.id),
          data: {
            tipe: s.tipe,
            pertanyaan: s.pertanyaan,
            wacana: s.wacana?.trim() || "",
            opsi: s.tipe === "PG" ? s.opsi : [],
            ...(s.tipe === "Jodohkan"
              ? { pasanganKiri: pas.map((p) => p.kiri), pasanganKanan: pas.map((p) => p.kanan) }
              : {}),
            urutan,
            bobot: Number(s.bobot) || 1,
          },
        });
        ops.push({
          tipe: "set",
          ref: doc(uRef, "kunci", s.id),
          data: {
            kunci: s.kunci || "",
            ...(s.tipe === "Jodohkan" ? { pasangan: pas } : {}),
            pembahasan: s.pembahasan || "",
          },
        });
      });

      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((op) => {
          if (op.tipe === "delete") batch.delete(op.ref);
          else batch.set(op.ref, op.data);
        });
        if (i + 400 >= ops.length) {
          batch.update(uRef, {
            jumlahSoal: daftar.length,
            diperbaruiPada: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      if (ops.length === 0) {
        const batch = writeBatch(db);
        batch.update(uRef, {
          jumlahSoal: 0,
          diperbaruiPada: serverTimestamp(),
        });
        await batch.commit();
      }

      setSoalList(daftar.map((s, i) => ({ ...s, urutan: i + 1 })));
      setPesan(
        daftar.length === 0
          ? "Seluruh soal pada paket ujian ini telah dihapus."
          : `${daftar.length} butir soal berhasil disimpan (soal & kunci terpisah aman).`
      );
    } finally {
      setMenyimpan(false);
    }
  };

  const hapusSemuaSoal = async () => {
    if (soalList.length === 0 || menyimpan) return;
    const yakin = window.confirm(
      `Hapus seluruh ${soalList.length} butir soal dari paket "${ujianAktif?.judul || "ini"}"? Tindakan ini tidak bisa dibatalkan.`
    );
    if (!yakin) return;
    await simpanSemuaSoal([]);
  };

  const bukaBankUmum = async () => {
    setModalBank(true);
    const snap = await getDocs(collection(db, "bank_soal"));
    setDaftarBankUmum(
      snap.docs.map((d) => {
        const data = d.data();
        const arr = Array.isArray(data.soal) ? data.soal : [];
        return {
          id: d.id,
          judul: String(data.pengaturan?.judul || data.judul || d.id),
          mapel: String(data.pengaturan?.mapel || data.mapel || "Umum"),
          jumlah: arr.length,
          soal: arr,
        };
      })
    );
  };

  const ambilDariBankUmum = async (soalArr: unknown[], modeAmbil: "ganti" | "tambah" = "ganti") => {
    const dasarUrutan = modeAmbil === "tambah" ? soalList.length : 0;
    const baru: SoalAdminCbt[] = soalArr.map((raw, i) => {
      const s = (raw || {}) as Record<string, unknown>;
      return {
        id: `soal_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        tipe: normTipe(String(s.tipe || "PG")),
        pertanyaan: String(s.pertanyaan || ""),
        wacana: String(s.wacana || ""),
        opsi: Array.isArray(s.opsi) ? (s.opsi as Array<{ id: string; teks: string }>) : [],
        pasangan: Array.isArray(s.pasangan)
          ? (s.pasangan as Array<{ kiri: string; kanan: string }>)
          : [],
        kunci: String(s.kunci || ""),
        pembahasan: String(s.panduanAI || s.pembahasan || ""),
        urutan: dasarUrutan + i + 1,
        bobot: Number(s.bobot || 1),
      };
    });
    const hasilAkhir = modeAmbil === "tambah" ? [...soalList, ...baru] : baru;
    setModalBank(false);
    await simpanSemuaSoal(hasilAkhir);
  };

  const unduhTemplateExcel = () => {
    const contoh = [
      {
        tipe: "PG",
        pertanyaan: "Berapakah hasil dari 150.000 dikurangi diskon 20%?",
        wacana: "",
        opsiA: "Rp110.000",
        opsiB: "Rp120.000",
        opsiC: "Rp125.000",
        opsiD: "Rp130.000",
        opsiE: "",
        kunci: "B",
        pasangan: "",
        pembahasan: "Diskon 20% adalah 30.000 sehingga harga bayar Rp120.000.",
        bobot: 1,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(contoh);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "SoalCBT");
    XLSX.writeFile(wb, "template-soal-cbt.xlsx");
  };

  const handleUploadExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[wb.SheetNames[0]],
      { defval: "" }
    );
    const baru: SoalAdminCbt[] = [];
    rows.forEach((r, i) => {
      const tipe = normTipe(String(r.tipe ?? r.Tipe ?? "PG"));
      const pertanyaan = String(r.pertanyaan ?? r.Pertanyaan ?? "").trim();
      if (!pertanyaan) return;
      const opsi: Array<{ id: string; teks: string }> = [];
      if (tipe === "PG") {
        (["A", "B", "C", "D", "E"] as const).forEach((h) => {
          const val = String(r[`opsi${h}`] ?? r[`Opsi${h}`] ?? "").trim();
          if (val) opsi.push({ id: h, teks: val });
        });
      }
      const pasangan: Array<{ kiri: string; kanan: string }> = [];
      if (tipe === "Jodohkan") {
        String(r.pasangan ?? r.Pasangan ?? "")
          .split(/[;\n]/)
          .map((x) => x.trim())
          .filter(Boolean)
          .forEach((pair) => {
            const [kiri, kanan] = pair.split("=").map((s) => s.trim());
            if (kiri && kanan) pasangan.push({ kiri, kanan });
          });
      }
      baru.push({
        id: `soal_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        tipe,
        pertanyaan,
        wacana: String(r.wacana ?? r.Wacana ?? "").trim(),
        opsi,
        pasangan,
        kunci: String(r.kunci ?? r.Kunci ?? "").trim(),
        pembahasan: String(r.pembahasan ?? r.Pembahasan ?? "").trim(),
        urutan: soalList.length + baru.length + 1,
        bobot: Number(r.bobot ?? r.Bobot ?? 1) || 1,
      });
    });
    e.target.value = "";
    if (baru.length > 0) await simpanSemuaSoal([...soalList, ...baru]);
  };

  // Konversi ke format lib/soal.ts agar preview & cetak identik dengan dashboard guru/asesmen
  const soalFormatAsesmen = useMemo<SoalCetak[]>(
    () =>
      soalList.map((s) => ({
        id: s.id,
        tipe: s.tipe,
        wacana: s.wacana,
        pertanyaan: s.pertanyaan,
        opsi: s.opsi,
        pasangan: s.pasangan,
        kunci: s.kunci,
        panduanAI: s.pembahasan || "",
        bobot: s.bobot,
      })),
    [soalList]
  );

  const kelompokPreview = useMemo(
    () => kelompokkanSoal(soalFormatAsesmen),
    [soalFormatAsesmen]
  );

  const kopCbt = { ...KOP_KOSONG, namaLembaga: "Mahatma Academy — HARC-AI" };

  const cetakNaskah = () => {
    if (!ujianAktif) return;
    const html = htmlLembarSoal(
      soalFormatAsesmen,
      {
        judul: ujianAktif.judul,
        mapel: ujianAktif.jenis || "Ujian CBT",
        kelas: kelas.nama,
        waktuMenit: ujianAktif.pengaturan?.waktuMenit || 60,
        jenisUjian: ujianAktif.jenis || "UJIAN CBT",
      },
      kopCbt,
      { sertakanKunci: tampilKunciPreview }
    );
    cetakHtml(html);
  };

  const cetakLjk = () => {
    if (!ujianAktif) return;
    const html = htmlLJK(
      "bulatan",
      soalFormatAsesmen,
      {
        judul: ujianAktif.judul,
        mapel: ujianAktif.jenis || "Ujian CBT",
        kelas: kelas.nama,
        waktuMenit: ujianAktif.pengaturan?.waktuMenit || 60,
      },
      kopCbt
    );
    cetakHtml(html);
  };

  const geser = (idx: number, arah: -1 | 1) => {
    const t = idx + arah;
    if (t < 0 || t >= soalList.length) return;
    const c = [...soalList];
    [c[idx], c[t]] = [c[t], c[idx]];
    setSoalList(c);
  };

  return (
    <div className="space-y-6">
      {/* Header & Pilih Paket Ujian */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            SUB 02 · BANK SOAL &amp; PREVIEW UJIAN
          </p>
          <h2 className=" font-extrabold text-[20px] text-[#15171C]">
            Ambil dari bank soal umum &amp; pratinjau naskah
          </h2>
        </div>

        {ujianKelas.length > 0 && (
          <div className="flex items-end gap-2.5 flex-wrap">
            <div className="w-full sm:w-[260px]">
              <label className="block tabular-angka text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)] mb-1">
                PAKET UJIAN DI KELAS INI
              </label>
              <select
                value={ujianId}
                onChange={(e) => setUjianId(e.target.value)}
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] focus:bg-bg"
              >
                {ujianKelas.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.judul} ({u.jumlahSoal || 0} soal)
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void bukaBankUmum()}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13px] inline-flex items-center gap-1.5 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              <Copy size={14} />
              <span>Ambil dari Bank Soal Umum</span>
            </button>
          </div>
        )}
      </div>

      {/* Jika kelas belum punya paket ujian */}
      {ujianKelas.length === 0 ? (
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-6 space-y-4">
          <p className="font-semibold text-[15px] text-[#15171C]">
            Kelas ini belum memiliki paket ujian CBT. Buat paket ujian pertama:
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 max-w-[540px]">
            <input
              type="text"
              value={judulBaru}
              onChange={(e) => setJudulBaru(e.target.value)}
              placeholder="Contoh: Tes Potensi Akademik — Gelombang 1"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none flex-1 focus:bg-bg"
            />
            <button
              type="button"
              disabled={sedangBuatUjian || !judulBaru.trim()}
              onClick={() => void buatUjianCepat()}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[46px] text-[14px] inline-flex items-center justify-center gap-1.5 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              <Plus size={15} />
              <span>Buat paket ujian</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Toolbar Mode Preview / Editor + Upload Excel / Cetak */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center border border-[var(--ui-line)] rounded-[8px] bg-[var(--ui-bg)] p-0.5 text-[13px]">
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`px-3.5 py-1.5 rounded-[6px] font-semibold inline-flex items-center gap-1.5 ${
                  mode === "preview"
                    ? "bg-[#15171C] text-[var(--bg-soft)]"
                    : "text-[var(--text-2)] hover:text-[#15171C]"
                }`}
              >
                <Eye size={14} />
                <span>Pratinjau Naskah ({soalList.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMode("editor")}
                className={`px-3.5 py-1.5 rounded-[6px] font-semibold inline-flex items-center gap-1.5 ${
                  mode === "editor"
                    ? "bg-[#15171C] text-[var(--bg-soft)]"
                    : "text-[var(--text-2)] hover:text-[#15171C]"
                }`}
              >
                <PenLine size={14} />
                <span>Editor Soal</span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={unduhTemplateExcel}
                className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[38px] text-[12px] inline-flex items-center gap-1.5 hover:border-primary/60"
              >
                <Download size={13} />
                <span>Template Excel</span>
              </button>
              <label className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[38px] text-[12px] inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/60">
                <FileUp size={13} />
                <span>Unggah Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleUploadExcel}
                  className="hidden"
                />
              </label>
              {soalList.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={cetakNaskah}
                    className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[38px] text-[12px] inline-flex items-center gap-1.5 hover:border-primary/60"
                  >
                    <Printer size={13} />
                    <span>Cetak Soal</span>
                  </button>
                  <button
                    type="button"
                    onClick={cetakLjk}
                    className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[38px] text-[12px] inline-flex items-center gap-1.5 hover:border-primary/60"
                  >
                    <Printer size={13} />
                    <span>Cetak LJK</span>
                  </button>
                  <button
                    type="button"
                    disabled={menyimpan}
                    onClick={() => void hapusSemuaSoal()}
                    className="px-3 min-h-[38px] rounded-[6px] border border-[var(--ui-danger)]/40 bg-[#FEF2F2] text-[var(--ui-danger)] hover:bg-[#FEE2E2] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    <span>Hapus Semua</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {pesan && (
            <div className="px-4 py-2.5 rounded-[6px] bg-[var(--mint)] text-[var(--ui-brand)] text-[13px]">
              {pesan}
            </div>
          )}

          {memuat ? (
            <div className="h-44 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] animate-pulse" />
          ) : mode === "preview" ? (
            /* ============================================================
               PRATINJAU NASKAH SOAL (MIRIP DASHBOARD GURU/ASESMEN)
            ============================================================ */
            <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-7 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-[2px] border-[#15171C] pb-4">
                <div>
                  <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                    PRATINJAU NASKAH CBT · {kelas.nama} ({kelas.kode})
                  </div>
                  <h3 className="mt-1  font-extrabold text-[22px] text-[#15171C]">
                    {ujianAktif?.judul}
                  </h3>
                  <p className="text-[13px] text-[var(--text-2)] mt-0.5">
                    {soalList.length} butir soal · Alokasi{" "}
                    {ujianAktif?.pengaturan?.waktuMenit || 60} menit
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-[13px] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tampilKunciPreview}
                    onChange={(e) => setTampilKunciPreview(e.target.checked)}
                    className="w-4 h-4 accent-[#15171C]"
                  />
                  <span>Tampilkan kunci jawaban</span>
                </label>
              </div>

              {kelompokPreview.length === 0 ? (
                <div className="py-10 text-center text-[14px] text-[var(--text-2)] space-y-3">
                  <p>Belum ada butir soal pada paket ujian ini.</p>
                  <button
                    type="button"
                    onClick={() => void bukaBankUmum()}
                    className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[42px] text-[13.5px] inline-flex items-center gap-2 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                  >
                    <Copy size={14} />
                    <span>Ambil dari Bank Soal Umum</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-8">
                  {kelompokPreview.map((kel) => (
                    <div key={kel.tipe} className="space-y-4">
                      <div className="border-b border-[var(--ui-line)] pb-2">
                        <div className="tabular-angka text-[12px] font-semibold uppercase tracking-[0.12em] text-[#15171C]">
                          {kel.romawi}. {kel.label.toUpperCase()} (Nomor {kel.nomorAwal}–
                          {kel.nomorAwal + kel.soal.length - 1} · Total bobot {kel.totalBobot})
                        </div>
                        <p className="text-[12.5px] italic text-[var(--text-2)] mt-0.5">
                          {kel.petunjuk}
                        </p>
                      </div>

                      <div className="space-y-5">
                        {kel.soal.map((s, idx) => {
                          const nomor = kel.nomorAwal + idx;
                          return (
                            <div
                              key={s.id}
                              className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/30 space-y-3"
                            >
                              {s.wacana && (
                                <div className="rounded-xl border border-line bg-bg p-3.5 space-y-1.5">
                                  <div className="text-[13px] font-bold text-brand">
                                    Bacaan untuk soal {nomor}
                                  </div>
                                  <div
                                    className="text-[14px] text-ink leading-relaxed [&_svg]:max-w-full"
                                    dangerouslySetInnerHTML={{ __html: soalKeHtml(s.wacana) }}
                                  />
                                </div>
                              )}
                              <div className="flex items-start gap-2.5 text-[15px] text-[#15171C]">
                                <span className="tabular-angka font-semibold text-[var(--ui-brand)] shrink-0">
                                  {nomor}.
                                </span>
                                <div
                                  className="flex-1 leading-relaxed [&_svg]:max-w-full"
                                  dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                                />
                              </div>

                              {s.tipe === "PG" && s.opsi.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6">
                                  {s.opsi.map((op) => {
                                    const benar = tampilKunciPreview && s.kunci === op.id;
                                    return (
                                      <div
                                        key={op.id}
                                        className={`flex items-center gap-2.5 px-3 py-2 rounded-[6px] border text-[14px] ${
                                          benar
                                            ? "border-[var(--ui-brand)] bg-[var(--mint)]/50 font-semibold"
                                            : "border-[var(--ui-line)] bg-[var(--ui-bg)]"
                                        }`}
                                      >
                                        <span
                                          className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-[13px] font-bold shrink-0 ${
                                            benar
                                              ? "bg-primary text-white"
                                              : "border border-line-strong bg-bg-soft text-ink"
                                          }`}
                                        >
                                          {op.id}
                                        </span>
                                        <span
                                          dangerouslySetInnerHTML={{ __html: soalKeHtml(op.teks) }}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              {s.tipe === "Jodohkan" && s.pasangan.length > 0 && (
                                <div className="pl-6 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13.5px]">
                                  {s.pasangan.map((p, pi) => (
                                    <div
                                      key={pi}
                                      className="px-3 py-2 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] flex items-center justify-between gap-2"
                                    >
                                      <span>{p.kiri}</span>
                                      <span className="tabular-angka text-[var(--ui-brand)]">→</span>
                                      <span className="font-semibold">{p.kanan}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {tampilKunciPreview && s.tipe !== "PG" && s.tipe !== "Jodohkan" && (
                                <div className="pl-6 text-[13px] tabular-angka text-[var(--ui-brand)]">
                                  KUNCI: {s.kunci || "(Dinilai manual admin)"}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* ============================================================
               EDITOR MANUAL SOAL
            ============================================================ */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    ["PG", "Benar/Salah", "Jodohkan", "Isian Singkat", "Uraian"] as TipeSoalCbt[]
                  ).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setSoalList((prev) => [...prev, buatSoalKosong(t, prev.length + 1)])
                      }
                      className="px-3 py-1.5 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] hover:border-[#15171C] text-[12.5px] font-semibold"
                    >
                      + {t}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={menyimpan}
                  onClick={() => void simpanSemuaSoal(soalList)}
                  className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[40px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                >
                  {menyimpan ? "Menyimpan..." : `Simpan semua soal (${soalList.length})`}
                </button>
              </div>

              {soalList.map((s, idx) => (
                <div
                  key={s.id}
                  className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-[var(--ui-line)] pb-2">
                    <span className="tabular-angka text-[13px] font-semibold text-[var(--ui-brand)]">
                      #{idx + 1} · {s.tipe.toUpperCase()}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => geser(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] disabled:opacity-35"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => geser(idx, 1)}
                        disabled={idx === soalList.length - 1}
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] disabled:opacity-35"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSoalList((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] text-[var(--ui-danger)]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={s.pertanyaan}
                    onChange={(e) =>
                      setSoalList((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, pertanyaan: e.target.value } : x
                        )
                      )
                    }
                    placeholder="Tulis pertanyaan soal..."
                    className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2 min-h-[64px] text-[14px] focus:bg-bg"
                  />

                  {s.tipe === "PG" && (
                    <div className="space-y-2">
                      {s.opsi.map((op, opIdx) => (
                        <div key={op.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSoalList((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, kunci: op.id } : x))
                              )
                            }
                            className={`w-8 h-8 rounded-full tabular-angka text-[11px] font-semibold border-[1.5px] shrink-0 ${
                              s.kunci === op.id
                                ? "bg-[var(--ui-ink)] border-[var(--ui-ink)] text-white"
                                : "border-[var(--line-strong)] text-[var(--ui-brand)]"
                            }`}
                          >
                            {op.id}
                          </button>
                          <input
                            type="text"
                            value={op.teks}
                            onChange={(e) =>
                              setSoalList((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        opsi: x.opsi.map((o, oi) =>
                                          oi === opIdx ? { ...o, teks: e.target.value } : o
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={`Opsi ${op.id}`}
                            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[38px] text-[13.5px] focus:bg-bg"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {s.tipe !== "PG" && s.tipe !== "Jodohkan" && (
                    <input
                      type="text"
                      value={s.kunci}
                      onChange={(e) =>
                        setSoalList((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, kunci: e.target.value } : x))
                        )
                      }
                      placeholder={
                        s.tipe === "Benar/Salah"
                          ? "Benar atau Salah"
                          : "Kunci jawaban (kosongkan untuk koreksi manual)"
                      }
                      className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[38px] text-[13px] focus:bg-bg"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modal Pilih dari Bank Soal Umum */}
      {modalBank && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setModalBank(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[580px] max-h-[82dvh] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--ui-line)] flex items-center justify-between">
              <div>
                <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  BANK SOAL UMUM PORTAL
                </div>
                <h3 className="font-bold text-[16px] text-[#15171C]">
                  Pilih paket soal untuk dimasukkan ke ujian CBT
                </h3>
              </div>
              <button type="button" onClick={() => setModalBank(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[var(--ui-line)]">
              {daftarBankUmum.length === 0 ? (
                <p className="py-6 text-center text-[13.5px] text-[var(--text-2)]">
                  Belum ada soal di koleksi bank_soal.
                </p>
              ) : (
                daftarBankUmum.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 flex items-center justify-between gap-3 text-[13.5px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#15171C] truncate">{b.judul}</div>
                      <div className="tabular-angka text-[11px] text-[var(--text-2)]">
                        {b.mapel} · {b.jumlah} butir soal
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={b.jumlah === 0 || menyimpan}
                        onClick={() => void ambilDariBankUmum(b.soal, "ganti")}
                        className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[36px] text-[12px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                        title="Mengganti seluruh soal yang ada pada paket ujian ini"
                      >
                        {soalList.length > 0 ? "Ganti soal" : "Gunakan paket"}
                      </button>
                      {soalList.length > 0 && (
                        <button
                          type="button"
                          disabled={b.jumlah === 0 || menyimpan}
                          onClick={() => void ambilDariBankUmum(b.soal, "tambah")}
                          className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[36px] text-[12px] hover:border-primary/60"
                          title="Menambahkan soal dari paket ini ke akhir daftar soal yang sudah ada"
                        >
                          + Tambah
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
