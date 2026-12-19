"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import * as XLSX from "xlsx";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FileUp,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { db } from "@/lib/firebase";
import { soalKeHtml } from "@/lib/soal";
import { wacanaBersih } from "@/lib/kisiKisi";
import {
  PENGATURAN_UJIAN_DEFAULT,
  type KelasCbt,
  type PengaturanUjianCbt,
  type SoalAdminCbt,
  type TipeSoalCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

function buatSoalKosong(tipe: TipeSoalCbt, urutan: number): SoalAdminCbt {
  return {
    id: `soal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipe,
    pertanyaan: "",
    wacana: "",
    opsi:
      tipe === "PG"
        ? ["A", "B", "C", "D"].map((id) => ({ id, teks: "" }))
        : [],
    pasangan:
      tipe === "Jodohkan"
        ? [
            { kiri: "", kanan: "" },
            { kiri: "", kanan: "" },
          ]
        : [],
    kunci: tipe === "PG" ? "A" : tipe === "Benar/Salah" ? "Benar" : "",
    pembahasan: "",
    urutan,
    bobot: tipe === "Uraian" ? 5 : tipe === "Jodohkan" || tipe === "Isian Singkat" ? 2 : 1,
  };
}

function normTipeUpload(raw: string): TipeSoalCbt {
  const t = String(raw || "").trim().toLowerCase();
  if (t.includes("benar") || t === "bs" || t === "b/s") return "Benar/Salah";
  if (t.includes("jodoh")) return "Jodohkan";
  if (t.includes("isian")) return "Isian Singkat";
  if (t.includes("uraian") || t.includes("esai") || t.includes("essay")) return "Uraian";
  return "PG";
}

export default function TabUjianCbt({
  kelasList,
  ujianList,
}: {
  kelasList: KelasCbt[];
  ujianList: UjianCbt[];
}) {
  // Form buat/edit ujian
  const [formUjianBuka, setFormUjianBuka] = useState(false);
  const [editUjianId, setEditUjianId] = useState<string | null>(null);
  const [kelasId, setKelasId] = useState(kelasList[0]?.id || "");
  const [judul, setJudul] = useState("");
  const [jenis, setJenis] = useState("Ujian CBT");
  const [petunjuk, setPetunjuk] = useState("");
  const [pengaturan, setPengaturan] = useState<PengaturanUjianCbt>(PENGATURAN_UJIAN_DEFAULT);
  const [menyimpanUjian, setMenyimpanUjian] = useState(false);

  // Editor soal untuk ujian terpilih
  const [ujianTerpilih, setUjianTerpilih] = useState<UjianCbt | null>(null);
  const [soalList, setSoalList] = useState<SoalAdminCbt[]>([]);
  const [memuatSoal, setMemuatSoal] = useState(false);
  const [menyimpanSoal, setMenyimpanSoal] = useState(false);
  const [pesanSoal, setPesanSoal] = useState("");

  // Pratinjau unggah Excel/CSV
  const [pratinjauUpload, setPratinjauUpload] = useState<{
    soal: SoalAdminCbt[];
    galat: string[];
  } | null>(null);

  // Salin dari bank_soal lama
  const [modalBankLama, setModalBankLama] = useState(false);
  const [daftarBankLama, setDaftarBankLama] = useState<
    Array<{ id: string; judul: string; jumlah: number; soal: unknown[] }>
  >([]);

  useEffect(() => {
    if (!kelasId && kelasList[0]?.id) setKelasId(kelasList[0].id);
  }, [kelasId, kelasList]);

  const bukaBuatUjian = () => {
    setEditUjianId(null);
    setKelasId(kelasList[0]?.id || "");
    setJudul("");
    setJenis("Ujian CBT");
    setPetunjuk("");
    setPengaturan({ ...PENGATURAN_UJIAN_DEFAULT });
    setFormUjianBuka(true);
  };

  const bukaEditUjian = (u: UjianCbt) => {
    setEditUjianId(u.id);
    setKelasId(u.kelasId);
    setJudul(u.judul);
    setJenis(u.jenis || "Ujian CBT");
    setPetunjuk(u.petunjuk || "");
    setPengaturan({ ...PENGATURAN_UJIAN_DEFAULT, ...(u.pengaturan || {}) });
    setFormUjianBuka(true);
  };

  const simpanUjian = async (e: FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !kelasId) return;
    setMenyimpanUjian(true);
    try {
      const payload = {
        kelasId,
        judul: judul.trim(),
        jenis: jenis.trim() || "Ujian CBT",
        petunjuk: petunjuk.trim(),
        pengaturan: {
          ...pengaturan,
          waktuMenit: Math.max(1, Number(pengaturan.waktuMenit) || 60),
          batasPelanggaran: Math.max(1, Number(pengaturan.batasPelanggaran) || 3),
          waktuMulai: pengaturan.waktuMulai || null,
          waktuSelesai: pengaturan.waktuSelesai || null,
        },
        diperbaruiPada: serverTimestamp(),
      };
      if (editUjianId) {
        await updateDoc(doc(db, "cbt_ujian", editUjianId), payload);
      } else {
        await addDoc(collection(db, "cbt_ujian"), {
          ...payload,
          jumlahSoal: 0,
          remidiDiizinkan: [],
          dibuatPada: serverTimestamp(),
        });
      }
      setFormUjianBuka(false);
    } finally {
      setMenyimpanUjian(false);
    }
  };

  const hapusUjian = async (u: UjianCbt) => {
    if (!window.confirm(`Hapus ujian "${u.judul}"?`)) return;
    await deleteDoc(doc(db, "cbt_ujian", u.id));
    if (ujianTerpilih?.id === u.id) setUjianTerpilih(null);
  };

  const bukaKelolaSoal = async (u: UjianCbt) => {
    setUjianTerpilih(u);
    setMemuatSoal(true);
    setPesanSoal("");
    setPratinjauUpload(null);
    try {
      const uRef = doc(db, "cbt_ujian", u.id);
      const [soalSnap, kunciSnap] = await Promise.all([
        getDocs(query(collection(uRef, "soal"), orderBy("urutan", "asc"))),
        getDocs(collection(uRef, "kunci")),
      ]);
      const petaKunci = new Map<string, Record<string, unknown>>();
      kunciSnap.docs.forEach((d) => petaKunci.set(d.id, d.data()));

      const gabungan: SoalAdminCbt[] = soalSnap.docs.map((d, idx) => {
        const s = d.data();
        const k = petaKunci.get(d.id) || {};
        return {
          id: d.id,
          tipe: (s.tipe || "PG") as TipeSoalCbt,
          pertanyaan: String(s.pertanyaan || ""),
          wacana: wacanaBersih(s.wacana),
          opsi: Array.isArray(s.opsi) ? s.opsi : [],
          pasangan: Array.isArray(k.pasangan)
            ? (k.pasangan as Array<{ kiri: string; kanan: string }>)
            : [],
          kunci: String(k.kunci || ""),
          pembahasan: String(k.pembahasan || ""),
          urutan: Number(s.urutan ?? idx + 1),
          bobot: Number(s.bobot || 1),
        };
      });
      setSoalList(gabungan);
    } finally {
      setMemuatSoal(false);
    }
  };

  /** Menyimpan soal ke subkoleksi /soal (tanpa kunci) dan /kunci (khusus admin) secara terpisah. */
  const simpanSemuaSoal = async (daftar: SoalAdminCbt[]) => {
    if (!ujianTerpilih) return;
    setMenyimpanSoal(true);
    setPesanSoal("");
    try {
      const uRef = doc(db, "cbt_ujian", ujianTerpilih.id);
      const [oldSoal, oldKunci] = await Promise.all([
        getDocs(collection(uRef, "soal")),
        getDocs(collection(uRef, "kunci")),
      ]);

      const keepIds = new Set(daftar.map((s) => s.id));
      const batch = writeBatch(db);

      oldSoal.docs.forEach((d) => {
        if (!keepIds.has(d.id)) batch.delete(d.ref);
      });
      oldKunci.docs.forEach((d) => {
        if (!keepIds.has(d.id)) batch.delete(d.ref);
      });

      daftar.forEach((s, idx) => {
        const urutan = idx + 1;
        const pasanganBersih = (s.pasangan || []).filter(
          (p) => p.kiri.trim() || p.kanan.trim()
        );
        // Dokumen /soal — AMAN untuk dibaca peserta (ZERO kunci & pembahasan)
        batch.set(doc(uRef, "soal", s.id), {
          tipe: s.tipe,
          pertanyaan: s.pertanyaan,
          wacana: wacanaBersih(s.wacana),
          opsi: s.tipe === "PG" ? s.opsi : [],
          ...(s.tipe === "Jodohkan"
            ? {
                pasanganKiri: pasanganBersih.map((p) => p.kiri),
                pasanganKanan: pasanganBersih.map((p) => p.kanan),
              }
            : {}),
          urutan,
          bobot: Number(s.bobot) || 1,
        });

        // Dokumen /kunci — HANYA ADMIN
        batch.set(doc(uRef, "kunci", s.id), {
          kunci: s.kunci || "",
          ...(s.tipe === "Jodohkan" ? { pasangan: pasanganBersih } : {}),
          pembahasan: s.pembahasan || "",
        });
      });

      batch.update(uRef, {
        jumlahSoal: daftar.length,
        diperbaruiPada: serverTimestamp(),
      });

      await batch.commit();
      setSoalList(daftar.map((s, i) => ({ ...s, urutan: i + 1 })));
      setPesanSoal(`${daftar.length} butir soal & kunci berhasil disimpan terpisah.`);
    } finally {
      setMenyimpanSoal(false);
    }
  };

  const unduhTemplateSoal = () => {
    const contoh = [
      {
        tipe: "PG",
        pertanyaan: "Berapakah hasil dari 150.000 dikurangi diskon 20%?",
        wacana: "Toko Sinar memberikan diskon 20% untuk semua tas sekolah.",
        opsiA: "Rp110.000",
        opsiB: "Rp120.000",
        opsiC: "Rp125.000",
        opsiD: "Rp130.000",
        opsiE: "",
        kunci: "B",
        pasangan: "",
        pembahasan: "Diskon 20% dari 150.000 adalah 30.000, sehingga harga bayar Rp120.000.",
        bobot: 1,
      },
      {
        tipe: "Benar/Salah",
        pertanyaan: "Air mendidih pada suhu 100 derajat Celsius pada tekanan 1 atm.",
        wacana: "",
        opsiA: "",
        opsiB: "",
        opsiC: "",
        opsiD: "",
        opsiE: "",
        kunci: "Benar",
        pasangan: "",
        pembahasan: "Titik didih normal air pada tekanan 1 atm adalah 100°C.",
        bobot: 1,
      },
      {
        tipe: "Isian Singkat",
        pertanyaan: "Ibu kota Provinsi Jawa Tengah adalah ...",
        wacana: "",
        opsiA: "",
        opsiB: "",
        opsiC: "",
        opsiD: "",
        opsiE: "",
        kunci: "Semarang / Kota Semarang",
        pasangan: "",
        pembahasan: "Multi-kunci dipisahkan dengan tanda / atau ;",
        bobot: 2,
      },
      {
        tipe: "Jodohkan",
        pertanyaan: "Pasangkan negara dengan ibu kotanya.",
        wacana: "",
        opsiA: "",
        opsiB: "",
        opsiC: "",
        opsiD: "",
        opsiE: "",
        kunci: "",
        pasangan: "Indonesia=Jakarta; Jepang=Tokyo; Mesir=Kairo",
        pembahasan: "Format pasangan: Kiri1=Kanan1; Kiri2=Kanan2",
        bobot: 2,
      },
      {
        tipe: "Uraian",
        pertanyaan: "Jelaskan secara singkat manfaat membaca buku setiap hari.",
        wacana: "",
        opsiA: "",
        opsiB: "",
        opsiC: "",
        opsiD: "",
        opsiE: "",
        kunci: "",
        pasangan: "",
        pembahasan: "Dinilai manual oleh pengawas/admin pada tab Nilai & Koreksi.",
        bobot: 5,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(contoh);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "TemplateSoalCBT");
    XLSX.writeFile(wb, "template-soal-cbt-harc-ai.xlsx");
  };

  const handleUploadSoal = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

    const hasil: SoalAdminCbt[] = [];
    const galat: string[] = [];

    rows.forEach((r, i) => {
      const noBaris = i + 2;
      const tipe = normTipeUpload(String(r.tipe ?? r.Tipe ?? "PG"));
      const pertanyaan = String(r.pertanyaan ?? r.Pertanyaan ?? "").trim();
      if (!pertanyaan) {
        galat.push(`Baris ${noBaris}: kolom pertanyaan kosong.`);
        return;
      }

      const wacana = String(r.wacana ?? r.Wacana ?? "").trim();
      const opsi: Array<{ id: string; teks: string }> = [];
      if (tipe === "PG") {
        (["A", "B", "C", "D", "E"] as const).forEach((h) => {
          const val = String(r[`opsi${h}`] ?? r[`Opsi${h}`] ?? "").trim();
          if (val) opsi.push({ id: h, teks: val });
        });
        if (opsi.length < 2) {
          galat.push(`Baris ${noBaris}: soal PG harus memiliki minimal 2 opsi (opsiA, opsiB).`);
          return;
        }
      }

      const pasangan: Array<{ kiri: string; kanan: string }> = [];
      if (tipe === "Jodohkan") {
        const rawPas = String(r.pasangan ?? r.Pasangan ?? "").trim();
        rawPas
          .split(/[;\n]/)
          .map((x) => x.trim())
          .filter(Boolean)
          .forEach((item) => {
            const [kiri, kanan] = item.split("=").map((s) => s.trim());
            if (kiri && kanan) pasangan.push({ kiri, kanan });
          });
        if (pasangan.length < 1) {
          galat.push(`Baris ${noBaris}: soal Jodohkan membutuhkan format Kiri=Kanan; ...`);
          return;
        }
      }

      let kunci = String(r.kunci ?? r.Kunci ?? "").trim();
      if (tipe === "PG") {
        kunci = kunci.replace(/[^A-Ea-e]/g, "").charAt(0).toUpperCase();
        if (!kunci) {
          galat.push(`Baris ${noBaris}: kunci PG kosong atau bukan huruf A–E.`);
          return;
        }
      } else if (tipe === "Benar/Salah") {
        kunci = kunci.toLowerCase().startsWith("s") ? "Salah" : "Benar";
      }

      const pembahasan = String(r.pembahasan ?? r.Pembahasan ?? "").trim();
      const bobotNum = Number(r.bobot ?? r.Bobot ?? 0);
      const bobot = Number.isFinite(bobotNum) && bobotNum > 0 ? bobotNum : 1;

      hasil.push({
        id: `soal_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        tipe,
        pertanyaan,
        wacana,
        opsi,
        pasangan,
        kunci,
        pembahasan,
        urutan: soalList.length + hasil.length + 1,
        bobot,
      });
    });

    setPratinjauUpload({ soal: hasil, galat });
    e.target.value = "";
  };

  const bukaSalinBankSoal = async () => {
    setModalBankLama(true);
    const snap = await getDocs(collection(db, "bank_soal"));
    setDaftarBankLama(
      snap.docs.map((d) => {
        const data = d.data();
        const soalArr = Array.isArray(data.soal) ? data.soal : [];
        return {
          id: d.id,
          judul: String(data.pengaturan?.judul || data.judul || d.id),
          jumlah: soalArr.length,
          soal: soalArr,
        };
      })
    );
  };

  const salinDariBank = (soalArr: unknown[]) => {
    const baru: SoalAdminCbt[] = soalArr.map((raw, i) => {
      const s = (raw || {}) as Record<string, unknown>;
      const tipe = normTipeUpload(String(s.tipe || "PG"));
      return {
        id: `soal_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        tipe,
        pertanyaan: String(s.pertanyaan || ""),
        wacana: String(s.wacana || ""),
        opsi: Array.isArray(s.opsi)
          ? (s.opsi as Array<{ id: string; teks: string }>)
          : [],
        pasangan: Array.isArray(s.pasangan)
          ? (s.pasangan as Array<{ kiri: string; kanan: string }>)
          : [],
        kunci: String(s.kunci || ""),
        pembahasan: String(s.panduanAI || ""),
        urutan: soalList.length + i + 1,
        bobot: Number(s.bobot || 1),
      };
    });
    setSoalList((prev) => [...prev, ...baru]);
    setModalBankLama(false);
    setPesanSoal(`${baru.length} soal disalin ke draft. Klik "Simpan semua soal" untuk menerbitkan.`);
  };

  const geserSoal = (idx: number, arah: -1 | 1) => {
    const target = idx + arah;
    if (target < 0 || target >= soalList.length) return;
    const copy = [...soalList];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    setSoalList(copy);
  };

  const petaKelas = new Map(kelasList.map((k) => [k.id, k]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            BANK SOAL &amp; UJIAN
          </p>
          <h2 className=" font-extrabold text-[22px] text-[#15171C]">
            Atur jadwal ujian &amp; butir soal
          </h2>
        </div>
        <button
          type="button"
          onClick={bukaBuatUjian}
          disabled={kelasList.length === 0}
          className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] inline-flex items-center justify-center gap-2 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          <Plus size={16} />
          <span>Buat ujian CBT</span>
        </button>
      </div>

      {/* Form Buat / Edit Ujian */}
      {formUjianBuka && (
        <form
          onSubmit={simpanUjian}
          className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              {editUjianId ? "UBAH PENGATURAN UJIAN" : "UJIAN CBT BARU"}
            </span>
            <button
              type="button"
              onClick={() => setFormUjianBuka(false)}
              className="p-1 text-[var(--text-2)] hover:text-[#15171C]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[13px] font-semibold mb-1">Kelas CBT *</label>
              <select
                required
                value={kelasId}
                onChange={(e) => setKelasId(e.target.value)}
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
              >
                {kelasList.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama} ({k.kode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-semibold mb-1">Judul ujian *</label>
              <input
                type="text"
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Tes Potensi Akademik — Gelombang 1"
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
              />
            </div>
            <div>
              <label className="block text-[13px] font-semibold mb-1">Jenis ujian</label>
              <input
                type="text"
                value={jenis}
                onChange={(e) => setJenis(e.target.value)}
                placeholder="Seleksi / Tryout / Ujian Akhir"
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
              />
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold mb-1">Petunjuk pengerjaan</label>
            <textarea
              rows={2}
              value={petunjuk}
              onChange={(e) => setPetunjuk(e.target.value)}
              placeholder="Petunjuk khusus untuk peserta sebelum memulai ujian"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2 min-h-[70px] focus:bg-bg"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">Durasi (menit)</label>
              <input
                type="number"
                min={1}
                value={pengaturan.waktuMenit}
                onChange={(e) =>
                  setPengaturan({ ...pengaturan, waktuMenit: Number(e.target.value) || 60 })
                }
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka focus:bg-bg"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">Batas pelanggaran</label>
              <input
                type="number"
                min={1}
                max={10}
                value={pengaturan.batasPelanggaran}
                onChange={(e) =>
                  setPengaturan({
                    ...pengaturan,
                    batasPelanggaran: Number(e.target.value) || 3,
                  })
                }
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka focus:bg-bg"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">Jadwal mulai</label>
              <input
                type="datetime-local"
                value={pengaturan.waktuMulai || ""}
                onChange={(e) =>
                  setPengaturan({ ...pengaturan, waktuMulai: e.target.value || null })
                }
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none text-[13px] focus:bg-bg"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-semibold mb-1">Jadwal selesai</label>
              <input
                type="datetime-local"
                value={pengaturan.waktuSelesai || ""}
                onChange={(e) =>
                  setPengaturan({ ...pengaturan, waktuSelesai: e.target.value || null })
                }
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none text-[13px] focus:bg-bg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-[13px]">
            {(
              [
                ["dibuka", "Ujian dibuka"],
                ["hanyaSekali", "Hanya sekali kerjakan"],
                ["acakSoal", "Acak urutan soal"],
                ["acakOpsi", "Acak opsi PG"],
                ["tampilkanNilai", "Tampilkan nilai"],
                ["tampilkanPembahasan", "Tampilkan pembahasan"],
                ["modeLayarPenuh", "Wajib layar penuh"],
              ] as Array<[keyof PengaturanUjianCbt, string]>
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(pengaturan[key])}
                  onChange={(e) =>
                    setPengaturan({ ...pengaturan, [key]: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#15171C]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormUjianBuka(false)}
              className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] hover:border-primary/60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={menyimpanUjian}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[42px] text-[13.5px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              {menyimpanUjian ? "Menyimpan..." : "Simpan ujian"}
            </button>
          </div>
        </form>
      )}

      {/* Daftar Ujian */}
      {!ujianTerpilih ? (
        ujianList.length === 0 ? (
          <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-8 text-center text-[14px] text-[var(--text-2)]">
            {kelasList.length === 0
              ? "Buat kelas CBT terlebih dahulu sebelum membuat ujian."
              : "Belum ada ujian CBT. Klik Buat ujian CBT untuk memulai."}
          </div>
        ) : (
          <div className="space-y-3">
            {ujianList.map((u) => {
              const k = petaKelas.get(u.kelasId);
              return (
                <div
                  key={u.id}
                  className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="tabular-angka text-[10.5px] uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                      {k ? `${k.nama} (${k.kode})` : "KELAS"} ·{" "}
                      {u.pengaturan?.dibuka !== false ? "DIBUKA" : "DITUTUP"}
                    </div>
                    <h3 className="mt-1 font-bold text-[17px] text-[#15171C]">{u.judul}</h3>
                    <p className="mt-0.5 text-[13px] text-[var(--text-2)]">
                      {u.jumlahSoal || 0} soal · {u.pengaturan?.waktuMenit || 60} menit · batas{" "}
                      {u.pengaturan?.batasPelanggaran || 3} pelanggaran
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => void bukaKelolaSoal(u)}
                      className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[38px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                    >
                      Kelola soal ({u.jumlahSoal || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => bukaEditUjian(u)}
                      className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[38px] text-[13px] hover:border-primary/60"
                    >
                      Pengaturan
                    </button>
                    <button
                      type="button"
                      onClick={() => void hapusUjian(u)}
                      className="p-2 rounded-[8px] border border-[var(--ui-line)] text-[var(--ui-danger)] hover:bg-[#FEF2F2]"
                      aria-label={`Hapus ${u.judul}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* ==============================================================
           EDITOR SOAL & UNGGAH TEMPLATE UNTUK UJIAN TERPILIH
        ============================================================== */
        <div className="space-y-5">
          <div className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => setUjianTerpilih(null)}
                className="text-[13px] font-semibold text-[var(--primary)] hover:underline"
              >
                ← Kembali ke daftar ujian
              </button>
              <h3 className="mt-1 font-extrabold text-[20px] text-[#15171C]">
                {ujianTerpilih.judul}
              </h3>
              <p className="text-[12.5px] text-[var(--text-2)]">
                Soal disimpan ke <code className="tabular-angka">/soal</code> dan kunci ke{" "}
                <code className="tabular-angka">/kunci</code> (hanya admin).
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={unduhTemplateSoal}
                className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[12.5px] inline-flex items-center gap-1.5 hover:border-primary/60"
              >
                <Download size={14} />
                <span>Unduh template</span>
              </button>
              <label className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/60">
                <FileUp size={14} />
                <span>Unggah Excel/CSV</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleUploadSoal}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => void bukaSalinBankSoal()}
                className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[12.5px] inline-flex items-center gap-1.5 hover:border-primary/60"
              >
                <Copy size={14} />
                <span>Salin bank_soal</span>
              </button>
              <button
                type="button"
                disabled={menyimpanSoal}
                onClick={() => void simpanSemuaSoal(soalList)}
                className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[40px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
              >
                {menyimpanSoal ? "Menyimpan..." : `Simpan semua soal (${soalList.length})`}
              </button>
            </div>
          </div>

          {pesanSoal && (
            <div className="px-4 py-2.5 rounded-[6px] bg-[var(--mint)] text-[var(--ui-brand)] text-[13.5px]">
              {pesanSoal}
            </div>
          )}

          {/* Pratinjau Hasil Unggah Excel/CSV */}
          {pratinjauUpload && (
            <div className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  PRATINJAU UNGGAH SOAL ({pratinjauUpload.soal.length} VALID,{" "}
                  {pratinjauUpload.galat.length} GALAT)
                </span>
                <button
                  type="button"
                  onClick={() => setPratinjauUpload(null)}
                  className="p-1 text-[var(--text-2)]"
                >
                  <X size={16} />
                </button>
              </div>

              {pratinjauUpload.galat.length > 0 && (
                <ul className="p-3 rounded-[6px] bg-[#FEF2F2] border border-[var(--ui-danger)]/30 text-[12.5px] text-[var(--ui-danger)] space-y-1 list-disc pl-5">
                  {pratinjauUpload.galat.map((g, idx) => (
                    <li key={idx}>{g}</li>
                  ))}
                </ul>
              )}

              <div className="max-h-[260px] overflow-y-auto divide-y divide-[var(--ui-line)] border border-[var(--ui-line)] rounded-[6px] p-3">
                {pratinjauUpload.soal.map((s, idx) => (
                  <div key={s.id} className="py-2.5 text-[13px] space-y-1">
                    <div className="tabular-angka text-[10.5px] text-[var(--ui-brand)]">
                      #{idx + 1} · {s.tipe.toUpperCase()} · KUNCI: {s.kunci || "(manual/pasangan)"} ·
                      BOBOT {s.bobot}
                    </div>
                    <div
                      className="text-[#15171C]"
                      dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPratinjauUpload(null)}
                  className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[40px] text-[13px] hover:border-primary/60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={pratinjauUpload.soal.length === 0}
                  onClick={() => {
                    const gabungan = [...soalList, ...pratinjauUpload.soal];
                    setPratinjauUpload(null);
                    void simpanSemuaSoal(gabungan);
                  }}
                  className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[40px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                >
                  Tambahkan &amp; simpan {pratinjauUpload.soal.length} soal
                </button>
              </div>
            </div>
          )}

          {/* Tombol Tambah Soal Manual */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)] mr-1">
              TAMBAH MANUAL:
            </span>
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

          {/* Daftar Editor Butir Soal */}
          {memuatSoal ? (
            <div className="h-40 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] animate-pulse" />
          ) : soalList.length === 0 ? (
            <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-8 text-center text-[14px] text-[var(--text-2)]">
              Belum ada butir soal. Unggah dari template Excel/CSV, salin dari bank_soal, atau
              tambah manual di atas.
            </div>
          ) : (
            <div className="space-y-4">
              {soalList.map((s, idx) => (
                <div
                  key={s.id}
                  className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[var(--ui-line)] pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="tabular-angka font-semibold text-[16px] text-[var(--ui-brand)]">
                        #{idx + 1}
                      </span>
                      <span className="tabular-angka text-[10.5px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-[4px] border border-[var(--ui-line)]">
                        {s.tipe}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[12px] text-[var(--text-2)] inline-flex items-center gap-1 mr-2">
                        Bobot
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={s.bobot}
                          onChange={(e) => {
                            const val = Number(e.target.value) || 1;
                            setSoalList((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, bobot: val } : x))
                            );
                          }}
                          className="w-16 px-2 py-1 border border-[var(--line-strong)] rounded-[6px] tabular-angka text-[12px] text-center"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => geserSoal(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] disabled:opacity-35"
                        aria-label="Geser naik"
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => geserSoal(idx, 1)}
                        disabled={idx === soalList.length - 1}
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] disabled:opacity-35"
                        aria-label="Geser turun"
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSoalList((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] text-[var(--ui-danger)] hover:bg-[#FEF2F2]"
                        aria-label="Hapus soal"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--text-2)] mb-1">
                      Wacana / bacaan (opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={s.wacana || ""}
                      onChange={(e) =>
                        setSoalList((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, wacana: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Kosongkan jika soal tidak memiliki bacaan"
                      className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2 min-h-[60px] text-[13.5px] focus:bg-bg"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-semibold text-[#15171C] mb-1">
                      Pertanyaan (mendukung teks &amp; inline SVG)
                    </label>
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
                      className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2 min-h-[66px] text-[14px] focus:bg-bg"
                    />
                  </div>

                  {s.tipe === "PG" && (
                    <div className="space-y-2">
                      {s.opsi.map((op, opIdx) => (
                        <div key={op.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSoalList((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, kunci: op.id } : x
                                )
                              )
                            }
                            title="Jadikan kunci jawaban"
                            className={`w-9 h-9 rounded-full tabular-angka text-[12px] font-semibold border-[1.5px] shrink-0 ${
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
                            placeholder={`Teks opsi ${op.id}`}
                            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[40px] text-[13.5px] focus:bg-bg"
                          />
                        </div>
                      ))}
                      {s.opsi.length < 5 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextHuruf = ["A", "B", "C", "D", "E"][s.opsi.length];
                            if (!nextHuruf) return;
                            setSoalList((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, opsi: [...x.opsi, { id: nextHuruf, teks: "" }] }
                                  : x
                              )
                            );
                          }}
                          className="text-[12px] font-semibold text-[var(--primary)] hover:underline"
                        >
                          + Tambah opsi E
                        </button>
                      )}
                    </div>
                  )}

                  {s.tipe === "Benar/Salah" && (
                    <div className="flex items-center gap-3 text-[13px]">
                      <span className="font-semibold">Kunci:</span>
                      {(["Benar", "Salah"] as const).map((k) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            setSoalList((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, kunci: k } : x))
                            )
                          }
                          className={`px-3.5 py-1.5 rounded-[6px] border font-semibold ${
                            s.kunci === k
                              ? "bg-[#15171C] text-white border-[#15171C]"
                              : "border-[var(--ui-line)]"
                          }`}
                        >
                          {k}
                        </button>
                      ))}
                    </div>
                  )}

                  {s.tipe === "Jodohkan" && (
                    <div className="space-y-2">
                      {s.pasangan.map((p, pIdx) => (
                        <div key={pIdx} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={p.kiri}
                            onChange={(e) =>
                              setSoalList((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        pasangan: x.pasangan.map((pp, pi) =>
                                          pi === pIdx ? { ...pp, kiri: e.target.value } : pp
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={`Lajur kiri #${pIdx + 1}`}
                            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[40px] text-[13.5px] focus:bg-bg"
                          />
                          <input
                            type="text"
                            value={p.kanan}
                            onChange={(e) =>
                              setSoalList((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        pasangan: x.pasangan.map((pp, pi) =>
                                          pi === pIdx ? { ...pp, kanan: e.target.value } : pp
                                        ),
                                      }
                                    : x
                                )
                              )
                            }
                            placeholder={`Pasangan kanan #${pIdx + 1}`}
                            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[40px] text-[13.5px] focus:bg-bg"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setSoalList((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, pasangan: [...x.pasangan, { kiri: "", kanan: "" }] }
                                : x
                            )
                          )
                        }
                        className="text-[12px] font-semibold text-[var(--primary)] hover:underline"
                      >
                        + Tambah pasangan
                      </button>
                    </div>
                  )}

                  {s.tipe === "Isian Singkat" && (
                    <div>
                      <label className="block text-[12px] font-semibold mb-1">
                        Kunci jawaban (pisah multi-kunci dengan / atau ; — kosongkan untuk koreksi
                        manual)
                      </label>
                      <input
                        type="text"
                        value={s.kunci}
                        onChange={(e) =>
                          setSoalList((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, kunci: e.target.value } : x
                            )
                          )
                        }
                        className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[40px] text-[13.5px] focus:bg-bg"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-[12px] font-semibold text-[var(--text-2)] mb-1">
                      Pembahasan (opsional, tampil jika diizinkan admin)
                    </label>
                    <input
                      type="text"
                      value={s.pembahasan || ""}
                      onChange={(e) =>
                        setSoalList((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, pembahasan: e.target.value } : x
                          )
                        )
                      }
                      className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[40px] text-[13px] focus:bg-bg"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal Salin dari bank_soal portal */}
      {modalBankLama && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setModalBankLama(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] max-h-[80dvh] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--ui-line)] flex items-center justify-between">
              <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                SALIN DARI BANK_SOAL PORTAL
              </span>
              <button type="button" onClick={() => setModalBankLama(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[var(--ui-line)]">
              {daftarBankLama.length === 0 ? (
                <p className="py-6 text-center text-[13.5px] text-[var(--text-2)]">
                  Tidak ada dokumen pada koleksi bank_soal.
                </p>
              ) : (
                daftarBankLama.map((b) => (
                  <div
                    key={b.id}
                    className="py-3 flex items-center justify-between gap-3 text-[13.5px]"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#15171C] truncate">{b.judul}</div>
                      <div className="tabular-angka text-[11px] text-[var(--text-2)]">
                        {b.jumlah} butir soal
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={b.jumlah === 0}
                      onClick={() => salinDariBank(b.soal)}
                      className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[36px] text-[12.5px] shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                    >
                      Salin soal
                    </button>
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
