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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--rule)] pb-4">
        <div>
          <p className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            SUB 04 · PENGATURAN UJIAN CBT
          </p>
          <h2 className="font-ljk-sans font-extrabold text-[20px] text-[#15171C]">
            Atur jadwal, durasi, keamanan &amp; pemantauan sesi
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {ujianKelas.length > 0 && (
            <select
              value={ujianId}
              onChange={(e) => setUjianId(e.target.value)}
              className="ljk-input min-h-[42px] w-auto min-w-[200px]"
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
            className="ljk-btn-secondary px-3.5 min-h-[42px] text-[13px] inline-flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Tambah ujian</span>
          </button>
        </div>
      </div>

      {/* Form Pengaturan Paket Ujian */}
      <form
        onSubmit={simpanUjian}
        className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 sm:p-6 space-y-4"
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
              className="ljk-input"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold mb-1">Jenis ujian</label>
            <input
              type="text"
              value={jenis}
              onChange={(e) => setJenis(e.target.value)}
              placeholder="Ujian CBT / Seleksi / Tryout"
              className="ljk-input"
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
            className="ljk-input py-2 min-h-[72px]"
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
              className="ljk-input font-ljk-mono"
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
              className="ljk-input font-ljk-mono"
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
              className="ljk-input text-[13px]"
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
              className="ljk-input text-[13px]"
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
                className="px-3 py-2 rounded-[6px] border border-[var(--ljk-danger)]/40 text-[var(--ljk-danger)] text-[12.5px] font-semibold inline-flex items-center gap-1 hover:bg-[#FEF2F2]"
              >
                <Trash2 size={13} />
                <span>Hapus ujian</span>
              </button>
            )}
            {tersimpan && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--ok-fg)]">
                <Check size={15} /> Tersimpan.
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className="ljk-btn-primary px-6 min-h-[44px] text-[14px]"
          >
            {menyimpan ? "Menyimpan..." : "Simpan pengaturan ujian"}
          </button>
        </div>
      </form>

      {/* Pemantauan Sesi Langsung untuk kelas ini */}
      {ujianKelas.length > 0 && (
        <div className="pt-4 border-t border-[var(--rule)]">
          <TabPantauCbt
            ujianList={ujianKelas}
            kelasList={[kelas]}
            pesertaList={pesertaList}
          />
        </div>
      )}

      {/* Pengumuman & Kontak Panitia Global */}
      <div className="pt-4 border-t border-[var(--rule)]">
        <TabPengaturanCbt />
      </div>
    </div>
  );
}
