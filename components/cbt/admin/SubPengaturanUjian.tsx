"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { Check, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  PENGATURAN_UJIAN_DEFAULT,
  type KelasCbt,
  type PengaturanUjianCbt,
  type PesertaCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";
import TabPantauCbt from "@/components/cbt/admin/TabPantauCbt";
import TabPengaturanCbt from "@/components/cbt/admin/TabPengaturanCbt";

export default function SubPengaturanUjian({
  kelas,
  ujianKelas,
  pesertaList,
}: {
  kelas: KelasCbt;
  ujianKelas: UjianCbt[];
  pesertaList: PesertaCbt[];
}) {
  const [ujianId, setUjianId] = useState<string>(ujianKelas[0]?.id || "");
  const [judul, setJudul] = useState("");
  const [jenis, setJenis] = useState("Ujian CBT");
  const [petunjuk, setPetunjuk] = useState("");
  const [pengaturan, setPengaturan] = useState<PengaturanUjianCbt>(PENGATURAN_UJIAN_DEFAULT);
  const [menyimpan, setMenyimpan] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  const ujianAktif = ujianKelas.find((u) => u.id === ujianId) || null;

  useEffect(() => {
    if (!ujianId && ujianKelas[0]?.id) {
      setUjianId(ujianKelas[0].id);
    } else if (ujianId && !ujianKelas.some((u) => u.id === ujianId)) {
      setUjianId(ujianKelas[0]?.id || "");
    }
  }, [ujianId, ujianKelas]);

  useEffect(() => {
    if (!ujianAktif) return;
    setJudul(ujianAktif.judul || "");
    setJenis(ujianAktif.jenis || "Ujian CBT");
    setPetunjuk(ujianAktif.petunjuk || "");
    setPengaturan({
      ...PENGATURAN_UJIAN_DEFAULT,
      ...(ujianAktif.pengaturan || {}),
    });
  }, [ujianAktif]);

  const simpanUjian = async (e: FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) return;
    setMenyimpan(true);
    setTersimpan(false);
    try {
      const payload = {
        kelasId: kelas.id,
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

      if (ujianAktif) {
        await updateDoc(doc(db, "cbt_ujian", ujianAktif.id), payload);
      } else {
        const ref = await addDoc(collection(db, "cbt_ujian"), {
          ...payload,
          jumlahSoal: 0,
          remidiDiizinkan: [],
          dibuatPada: serverTimestamp(),
        });
        setUjianId(ref.id);
      }
      setTersimpan(true);
      setTimeout(() => setTersimpan(false), 2500);
    } finally {
      setMenyimpan(false);
    }
  };

  const tambahUjianBaru = async () => {
    const ref = await addDoc(collection(db, "cbt_ujian"), {
      kelasId: kelas.id,
      judul: `Ujian CBT ${ujianKelas.length + 1}`,
      jenis: "Ujian CBT",
      petunjuk: "",
      pengaturan: { ...PENGATURAN_UJIAN_DEFAULT },
      jumlahSoal: 0,
      remidiDiizinkan: [],
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    });
    setUjianId(ref.id);
  };

  const hapusUjianAktif = async () => {
    if (!ujianAktif) return;
    if (!window.confirm(`Hapus paket ujian "${ujianAktif.judul}"?`)) return;
    await deleteDoc(doc(db, "cbt_ujian", ujianAktif.id));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            SUB 04 · PENGATURAN UJIAN CBT
          </p>
          <h2 className=" font-extrabold text-[20px] text-[#15171C]">
            Atur jadwal, durasi, keamanan &amp; pemantauan sesi
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {ujianKelas.length > 0 && (
            <select
              value={ujianId}
              onChange={(e) => setUjianId(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] w-auto min-w-[200px] focus:bg-bg"
            >
              {ujianKelas.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.judul}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void tambahUjianBaru()}
            className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[42px] text-[13px] inline-flex items-center gap-1.5 hover:border-primary/60"
          >
            <Plus size={14} />
            <span>Tambah ujian</span>
          </button>
        </div>
      </div>

      {/* Form Pengaturan Paket Ujian */}
      <form
        onSubmit={simpanUjian}
        className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              placeholder="Ujian CBT / Seleksi / Tryout"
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
            placeholder="Petunjuk sebelum peserta memulai ujian"
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2 min-h-[72px] focus:bg-bg"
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
                setPengaturan({ ...pengaturan, batasPelanggaran: Number(e.target.value) || 3 })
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
                onChange={(e) => setPengaturan({ ...pengaturan, [key]: e.target.checked })}
                className="w-4 h-4 accent-[#15171C]"
              />
              <span>{label}</span>
            </label>
          ))}
        </div>

        <div className="pt-2 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            {ujianAktif && (
              <button
                type="button"
                onClick={() => void hapusUjianAktif()}
                className="px-3 py-2 rounded-[6px] border border-[var(--ui-danger)]/40 text-[var(--ui-danger)] text-[12.5px] font-semibold inline-flex items-center gap-1 hover:bg-[#FEF2F2]"
              >
                <Trash2 size={13} />
                <span>Hapus ujian</span>
              </button>
            )}
            {tersimpan && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ui-brand)]">
                <Check size={15} /> Tersimpan.
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-6 min-h-[44px] text-[14px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            {menyimpan ? "Menyimpan..." : "Simpan pengaturan ujian"}
          </button>
        </div>
      </form>

      {/* Pemantauan Sesi Langsung untuk kelas ini */}
      {ujianKelas.length > 0 && (
        <div className="pt-4 border-t border-[var(--ui-line)]">
          <TabPantauCbt
            ujianList={ujianKelas}
            kelasList={[kelas]}
            pesertaList={pesertaList}
          />
        </div>
      )}

      {/* Pengumuman & Kontak Panitia Global */}
      <div className="pt-4 border-t border-[var(--ui-line)]">
        <TabPengaturanCbt />
      </div>
    </div>
  );
}
