"use client";

import { useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { Check, Copy, Plus, QrCode, RefreshCw, Trash2, Users, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { buatKodeKelas, type KelasCbt, type PesertaCbt } from "@/lib/cbtTypes";

export default function TabKelasCbt({
  kelasList,
  pesertaList,
}: {
  kelasList: KelasCbt[];
  pesertaList: PesertaCbt[];
}) {
  const [formBuka, setFormBuka] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nama, setNama] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [kode, setKode] = useState(() => buatKodeKelas(6));
  const [whitelistTerikat, setWhitelistTerikat] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);

  const [salinKode, setSalinKode] = useState<string | null>(null);
  const [qrKelas, setQrKelas] = useState<KelasCbt | null>(null);
  const [pesertaModalKelas, setPesertaModalKelas] = useState<KelasCbt | null>(null);
  const [sedangKeluarkan, setSedangKeluarkan] = useState<string | null>(null);

  const bukaBuatBaru = () => {
    setEditId(null);
    setNama("");
    setDeskripsi("");
    setKode(buatKodeKelas(6));
    setWhitelistTerikat(false);
    setFormBuka(true);
  };

  const bukaEdit = (k: KelasCbt) => {
    setEditId(k.id);
    setNama(k.nama);
    setDeskripsi(k.deskripsi || "");
    setKode(k.kode);
    setWhitelistTerikat(Boolean(k.whitelistTerikat));
    setFormBuka(true);
  };

  const simpanKelas = async (e: FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    setMenyimpan(true);
    try {
      const uid = getAuth().currentUser?.uid || "";
      if (editId) {
        await updateDoc(doc(db, "cbt_kelas", editId), {
          nama: nama.trim(),
          deskripsi: deskripsi.trim(),
          whitelistTerikat,
        });
      } else {
        let kodeUnik = kode;
        const kodeAda = new Set(kelasList.map((k) => k.kode));
        while (kodeAda.has(kodeUnik)) kodeUnik = buatKodeKelas(6);

        await addDoc(collection(db, "cbt_kelas"), {
          nama: nama.trim(),
          deskripsi: deskripsi.trim(),
          kode: kodeUnik,
          aktif: true,
          dibuatOleh: uid,
          dibuatPada: serverTimestamp(),
          peserta: [],
          jumlahPeserta: 0,
          whitelistTerikat,
        });
      }
      setFormBuka(false);
    } finally {
      setMenyimpan(false);
    }
  };

  const toggleArsip = async (k: KelasCbt) => {
    await updateDoc(doc(db, "cbt_kelas", k.id), {
      aktif: k.aktif === false ? true : false,
    });
  };

  const salin = async (teks: string, id: string) => {
    try {
      await navigator.clipboard.writeText(teks);
      setSalinKode(id);
      setTimeout(() => setSalinKode(null), 1800);
    } catch {
      /* abaikan */
    }
  };

  const keluarkanPeserta = async (kelasId: string, uid: string) => {
    setSedangKeluarkan(uid);
    try {
      const token = await getAuth().currentUser?.getIdToken();
      await fetch("/api/cbt/admin/peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "keluarkan_kelas", kelasId, uid }),
      });
    } finally {
      setSedangKeluarkan(null);
    }
  };

  const petaPeserta = new Map(pesertaList.map((p) => [p.uid, p]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            KELAS CBT
          </p>
          <h2 className=" font-extrabold text-[22px] text-[#15171C]">
            Kelola kelas &amp; kode bergabung
          </h2>
        </div>
        <button
          type="button"
          onClick={bukaBuatBaru}
          className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] inline-flex items-center justify-center gap-2 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          <Plus size={16} />
          <span>Buat kelas CBT</span>
        </button>
      </div>

      {/* Form Buat/Edit Kelas */}
      {formBuka && (
        <form
          onSubmit={simpanKelas}
          className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              {editId ? "UBAH KELAS CBT" : "KELAS CBT BARU"}
            </span>
            <button
              type="button"
              onClick={() => setFormBuka(false)}
              className="p-1 text-[var(--text-2)] hover:text-[#15171C]"
              aria-label="Tutup form"
            >
              <X size={18} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-semibold text-[#15171C] mb-1">
                Nama kelas / gelombang
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Tes Potensi Akademik — Gelombang 1"
                className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
              />
            </div>

            {!editId && (
              <div>
                <label className="block text-[13px] font-semibold text-[#15171C] mb-1">
                  Kode kelas (6 karakter)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={kode}
                    className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka font-semibold tracking-[0.2em] uppercase focus:bg-bg"
                  />
                  <button
                    type="button"
                    onClick={() => setKode(buatKodeKelas(6))}
                    className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[46px] inline-flex items-center gap-1.5 text-[13px] shrink-0 hover:border-primary/60"
                    title="Buat kode acak baru"
                  >
                    <RefreshCw size={15} />
                    <span>Acak</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-[#15171C] mb-1">
              Deskripsi singkat (opsional)
            </label>
            <input
              type="text"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Keterangan jadwal atau sasaran peserta"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
            />
          </div>

          <label className="flex items-start gap-2.5 text-[13.5px] text-[#15171C] cursor-pointer">
            <input
              type="checkbox"
              checked={whitelistTerikat}
              onChange={(e) => setWhitelistTerikat(e.target.checked)}
              className="mt-1 w-4 h-4 accent-[#15171C]"
            />
            <span>
              <strong>Batasi hanya email whitelist kelas ini</strong> — bila dicentang, peserta
              harus memiliki ID kelas ini pada data impor Google Formulirnya untuk bisa bergabung.
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormBuka(false)}
              className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] hover:border-primary/60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={menyimpan}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[42px] text-[13.5px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              {menyimpan ? "Menyimpan..." : editId ? "Simpan perubahan" : "Simpan kelas"}
            </button>
          </div>
        </form>
      )}

      {/* Daftar Kelas */}
      {kelasList.length === 0 ? (
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-8 text-center text-[14px] text-[var(--text-2)]">
          Belum ada kelas CBT. Klik <strong>Buat kelas CBT</strong> untuk memulai.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {kelasList.map((k) => {
            const aktif = k.aktif !== false;
            return (
              <div
                key={k.id}
                className={`bg-[var(--ui-bg)] border rounded-[6px] p-5 flex flex-col justify-between gap-4 ${
                  aktif ? "border-[var(--ui-line)]" : "border-dashed border-[var(--line-strong)] opacity-75"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-angka text-[13px] font-semibold tracking-[0.16em] text-[var(--ui-brand)] bg-[var(--bg-soft)] px-2.5 py-1 rounded-[4px] border border-[var(--ui-line)]">
                      {k.kode}
                    </span>
                    <span className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--text-2)]">
                      {aktif ? "AKTIF" : "DIARSIPKAN"}
                      {k.whitelistTerikat ? " · WHITELIST TERIKAT" : ""}
                    </span>
                  </div>

                  <h3 className="mt-3  font-bold text-[17px] text-[#15171C]">
                    {k.nama}
                  </h3>
                  {k.deskripsi && (
                    <p className="mt-1 text-[13px] text-[var(--text-2)]">{k.deskripsi}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[var(--ui-line)] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPesertaModalKelas(k)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#15171C] hover:text-[var(--primary)]"
                  >
                    <Users size={15} />
                    <span>{k.peserta?.length ?? k.jumlahPeserta ?? 0} peserta</span>
                  </button>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => void salin(k.kode, k.id)}
                      className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                    >
                      {salinKode === k.id ? <Check size={13} /> : <Copy size={13} />}
                      <span>{salinKode === k.id ? "Tersalin" : "Salin kode"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrKelas(k)}
                      className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                    >
                      <QrCode size={13} />
                      <span>QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => bukaEdit(k)}
                      className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleArsip(k)}
                      className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] text-[var(--text-2)] hover:text-[#15171C]"
                    >
                      {aktif ? "Arsipkan" : "Aktifkan"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal QR Code Kelas */}
      {qrKelas && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setQrKelas(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-6 text-center"
          >
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              QR GABUNG KELAS CBT
            </div>
            <h3 className="mt-1 font-bold text-[17px] text-[#15171C]">{qrKelas.nama}</h3>
            <div className="mt-4 inline-block p-3 bg-bg border border-[var(--ui-line)] rounded-[6px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                  `${typeof window !== "undefined" ? window.location.origin : "https://harc-ai.mahatma.id"}/cbt?kode=${qrKelas.kode}`
                )}`}
                alt={`QR kode kelas ${qrKelas.kode}`}
                width={200}
                height={200}
              />
            </div>
            <div className="mt-3 tabular-angka text-[24px] font-semibold tracking-[0.22em] text-[#15171C]">
              {qrKelas.kode}
            </div>
            <p className="mt-1 text-[12.5px] text-[var(--text-2)]">
              Pindai QR atau ketik kode di halaman CBT peserta.
            </p>
            <button
              type="button"
              onClick={() => setQrKelas(null)}
              className="mt-5 inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 w-full min-h-[42px] text-[14px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Modal Daftar Peserta Kelas */}
      {pesertaModalKelas && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setPesertaModalKelas(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] max-h-[80dvh] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--ui-line)] flex items-center justify-between">
              <div>
                <div className="tabular-angka text-[10.5px] uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  PESERTA KELAS · {pesertaModalKelas.kode}
                </div>
                <h3 className="font-bold text-[16px] text-[#15171C]">
                  {pesertaModalKelas.nama}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPesertaModalKelas(null)}
                className="p-1.5 text-[var(--text-2)] hover:text-[#15171C]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[var(--ui-line)]">
              {(pesertaModalKelas.peserta || []).length === 0 ? (
                <p className="py-6 text-center text-[13.5px] text-[var(--text-2)]">
                  Belum ada peserta yang bergabung ke kelas ini.
                </p>
              ) : (
                (pesertaModalKelas.peserta || []).map((uid) => {
                  const p = petaPeserta.get(uid);
                  return (
                    <div
                      key={uid}
                      className="py-2.5 flex items-center justify-between gap-3 text-[13.5px]"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#15171C] truncate">
                          {p?.nama || uid}
                        </div>
                        <div className="tabular-angka text-[11.5px] text-[var(--text-2)] truncate">
                          {p?.email || "—"}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={sedangKeluarkan === uid}
                        onClick={() => void keluarkanPeserta(pesertaModalKelas.id, uid)}
                        className="px-2.5 py-1 rounded-[6px] border border-[var(--ui-danger)]/40 text-[var(--ui-danger)] text-[12px] font-semibold hover:bg-[#FEF2F2] inline-flex items-center gap-1 shrink-0"
                      >
                        <Trash2 size={13} />
                        <span>Keluarkan</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
