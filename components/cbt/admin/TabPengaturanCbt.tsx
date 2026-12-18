"use client";

import { useEffect, useState, type FormEvent } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { Check } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  PENGATURAN_UMUM_CBT_DEFAULT,
  type PengaturanUmumCbt,
} from "@/lib/cbtTypes";

export default function TabPengaturanCbt() {
  const [form, setForm] = useState<PengaturanUmumCbt>(PENGATURAN_UMUM_CBT_DEFAULT);
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  useEffect(() => {
    getDoc(doc(db, "cbt_pengaturan", "umum"))
      .then((snap) => {
        if (snap.exists()) {
          setForm({
            ...PENGATURAN_UMUM_CBT_DEFAULT,
            ...(snap.data() as Partial<PengaturanUmumCbt>),
          });
        }
      })
      .finally(() => setMemuat(false));
  }, []);

  const simpan = async (e: FormEvent) => {
    e.preventDefault();
    setMenyimpan(true);
    setTersimpan(false);
    try {
      await setDoc(
        doc(db, "cbt_pengaturan", "umum"),
        {
          pengumuman: form.pengumuman.trim(),
          kontakPanitia: form.kontakPanitia.trim(),
          emailPanitia: form.emailPanitia.trim(),
          tautanFormulir: form.tautanFormulir.trim(),
          batasPelanggaranDefault: Math.max(1, Number(form.batasPelanggaranDefault) || 3),
          diperbaruiPada: serverTimestamp(),
        },
        { merge: true }
      );
      setTersimpan(true);
      setTimeout(() => setTersimpan(false), 3000);
    } finally {
      setMenyimpan(false);
    }
  };

  if (memuat) {
    return (
      <div className="h-44 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] animate-pulse" />
    );
  }

  return (
    <form onSubmit={simpan} className="max-w-[680px] space-y-6">
      <div className="border-b border-[var(--ui-line)] pb-4">
        <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
          PENGATURAN CBT
        </p>
        <h2 className=" font-extrabold text-[22px] text-[#15171C]">
          Pengumuman, kontak panitia &amp; tautan formulir
        </h2>
      </div>

      <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
            Teks pengumuman (tampil di beranda &amp; halaman masuk CBT)
          </label>
          <textarea
            rows={3}
            value={form.pengumuman}
            onChange={(e) => setForm({ ...form, pengumuman: e.target.value })}
            placeholder="Contoh: Ujian Gelombang 1 dibuka pukul 08.00–15.00 WIB. Pastikan email sama dengan Google Formulir."
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none py-2.5 min-h-[90px] focus:bg-bg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
              WhatsApp / Telepon panitia
            </label>
            <input
              type="text"
              value={form.kontakPanitia}
              onChange={(e) => setForm({ ...form, kontakPanitia: e.target.value })}
              placeholder="0812-xxxx-xxxx"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
              Email panitia
            </label>
            <input
              type="email"
              value={form.emailPanitia}
              onChange={(e) => setForm({ ...form, emailPanitia: e.target.value })}
              placeholder="panitia@mahatma.id"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
            />
          </div>
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
            Tautan Google Formulir pendaftaran peserta
          </label>
          <input
            type="url"
            value={form.tautanFormulir}
            onChange={(e) => setForm({ ...form, tautanFormulir: e.target.value })}
            placeholder="https://forms.gle/..."
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
          />
        </div>

        <div className="max-w-[220px]">
          <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
            Batas pelanggaran default
          </label>
          <input
            type="number"
            min={1}
            max={10}
            value={form.batasPelanggaranDefault}
            onChange={(e) =>
              setForm({
                ...form,
                batasPelanggaranDefault: Math.max(1, Number(e.target.value) || 3),
              })
            }
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka focus:bg-bg"
          />
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          {tersimpan ? (
            <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--ui-brand)]">
              <Check size={16} /> Pengaturan tersimpan.
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={menyimpan}
            className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-6 min-h-[44px] text-[14px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            {menyimpan ? "Menyimpan..." : "Simpan pengaturan"}
          </button>
        </div>
      </div>
    </form>
  );
}
