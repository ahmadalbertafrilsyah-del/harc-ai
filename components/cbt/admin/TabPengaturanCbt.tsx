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
      <div className="h-44 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] animate-pulse" />
    );
  }

  return (
    <form onSubmit={simpan} className="max-w-[680px] space-y-6">
      <div className="border-b border-[var(--rule)] pb-4">
        <p className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
          PENGATURAN CBT
        </p>
        <h2 className="font-ljk-sans font-extrabold text-[22px] text-[#15171C]">
          Pengumuman, kontak panitia &amp; tautan formulir
        </h2>
      </div>

      <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div>
          <label className="block text-[13px] font-semibold text-[#15171C] mb-1.5">
            Teks pengumuman (tampil di beranda &amp; halaman masuk CBT)
          </label>
          <textarea
            rows={3}
            value={form.pengumuman}
            onChange={(e) => setForm({ ...form, pengumuman: e.target.value })}
            placeholder="Contoh: Ujian Gelombang 1 dibuka pukul 08.00–15.00 WIB. Pastikan email sama dengan Google Formulir."
            className="ljk-input py-2.5 min-h-[90px]"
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
              className="ljk-input"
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
              className="ljk-input"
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
            className="ljk-input"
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
            className="ljk-input font-ljk-mono"
          />
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          {tersimpan ? (
            <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[var(--ok-fg)]">
              <Check size={16} /> Pengaturan tersimpan.
            </span>
          ) : (
            <span />
          )}

          <button
            type="submit"
            disabled={menyimpan}
            className="ljk-btn-primary px-6 min-h-[44px] text-[14px]"
          >
            {menyimpan ? "Menyimpan..." : "Simpan pengaturan"}
          </button>
        </div>
      </div>
    </form>
  );
}
