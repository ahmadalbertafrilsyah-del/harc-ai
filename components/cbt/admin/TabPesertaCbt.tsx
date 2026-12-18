"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import * as XLSX from "xlsx";
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import {
  Check,
  Copy,
  FileSpreadsheet,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { db } from "@/lib/firebase";
import {
  normalisasiEmail,
  type KelasCbt,
  type PesertaCbt,
  type WhitelistCbt,
} from "@/lib/cbtTypes";

type BarisMentah = Record<string, string>;

export default function TabPesertaCbt({
  kelasList,
  whitelistList,
  pesertaList,
}: {
  kelasList: KelasCbt[];
  whitelistList: WhitelistCbt[];
  pesertaList: PesertaCbt[];
}) {
  // Pencarian & filter tabel
  const [cari, setCari] = useState("");
  const [filterKelas, setFilterKelas] = useState("semua");
  const [filterStatus, setFilterStatus] = useState<
    "semua" | "belum" | "sudah" | "nonaktif"
  >("semua");

  // Impor CSV/XLSX atau Google Sheets CSV
  const [tautanCsv, setTautanCsv] = useState("");
  const [sedangSync, setSedangSync] = useState(false);
  const [kolomHeader, setKolomHeader] = useState<string[]>([]);
  const [barisImpor, setBarisImpor] = useState<BarisMentah[]>([]);
  const [kolomEmail, setKolomEmail] = useState("");
  const [kolomNama, setKolomNama] = useState("");
  const [kelasTargetImpor, setKelasTargetImpor] = useState("");
  const [sedangSimpanImpor, setSedangSimpanImpor] = useState(false);
  const [laporanImpor, setLaporanImpor] = useState<string>("");

  // Tambah manual 1 email
  const [emailManual, setEmailManual] = useState("");
  const [namaManual, setNamaManual] = useState("");
  const [kelasManual, setKelasManual] = useState("");

  // Aksi baris peserta
  const [tautanReset, setTautanReset] = useState<{ email: string; link: string } | null>(null);
  const [salinReset, setSalinReset] = useState(false);
  const [prosesAksi, setProsesAksi] = useState<string | null>(null);

  const muatDariWorkbook = (wb: XLSX.WorkBook) => {
    const firstName = wb.SheetNames[0];
    if (!firstName) return;
    const sheet = wb.Sheets[firstName];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
    });
    if (rows.length === 0) {
      setLaporanImpor("File tidak berisi baris data.");
      return;
    }

    const headers = Object.keys(rows[0]);
    const cleanRows: BarisMentah[] = rows.map((r) => {
      const obj: BarisMentah = {};
      headers.forEach((h) => {
        obj[h] = String(r[h] ?? "").trim();
      });
      return obj;
    });

    setKolomHeader(headers);
    setBarisImpor(cleanRows);
    setLaporanImpor("");

    // Deteksi otomatis kolom Email dan Nama
    const guessEmail =
      headers.find((h) => /email|e-mail|surel/i.test(h)) || headers[0] || "";
    const guessNama =
      headers.find((h) => /nama|name|peserta/i.test(h) && h !== guessEmail) ||
      headers[1] ||
      "";
    setKolomEmail(guessEmail);
    setKolomNama(guessNama);
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    muatDariWorkbook(wb);
    e.target.value = "";
  };

  const handleSyncSheets = async () => {
    if (!tautanCsv.trim()) return;
    setSedangSync(true);
    setLaporanImpor("");
    try {
      const token = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/cbt/admin/sync-sheets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: tautanCsv.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLaporanImpor(json?.error || "Gagal sinkronisasi tautan CSV.");
        return;
      }
      const wb = XLSX.read(json.csvText, { type: "string" });
      muatDariWorkbook(wb);
    } finally {
      setSedangSync(false);
    }
  };

  const pratinjauImpor = useMemo(() => {
    if (!kolomEmail || barisImpor.length === 0) return [];
    const seen = new Set<string>();
    const existing = new Set(whitelistList.map((w) => w.id));

    return barisImpor.map((r, idx) => {
      const email = normalisasiEmail(r[kolomEmail]);
      const nama = kolomNama ? String(r[kolomNama] || "").trim() : "";
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      const duplikat = seen.has(email) || existing.has(email);
      if (valid) seen.add(email);
      return { idx: idx + 1, email, nama, valid, duplikat, mentah: r };
    });
  }, [barisImpor, kolomEmail, kolomNama, whitelistList]);

  const simpanImpor = async () => {
    const validBaru = pratinjauImpor.filter((p) => p.valid && !p.duplikat);
    const jmlDuplikat = pratinjauImpor.filter((p) => p.valid && p.duplikat).length;
    const jmlGagal = pratinjauImpor.filter((p) => !p.valid).length;

    if (validBaru.length === 0) {
      setLaporanImpor(
        `Tidak ada email baru untuk disimpan (${jmlDuplikat} duplikat, ${jmlGagal} tidak valid).`
      );
      return;
    }

    setSedangSimpanImpor(true);
    try {
      // Firestore batch maksimal 500 operasi per commit
      for (let i = 0; i < validBaru.length; i += 400) {
        const chunk = validBaru.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          batch.set(
            doc(db, "cbt_whitelist", item.email),
            {
              email: item.email,
              nama: item.nama,
              sumber: "google_form",
              kelasIds: kelasTargetImpor ? [kelasTargetImpor] : [],
              dataFormulir: item.mentah,
              sudahDaftar: false,
              uid: null,
              diimporPada: serverTimestamp(),
            },
            { merge: true }
          );
        });
        await batch.commit();
      }

      setLaporanImpor(
        `Impor selesai: ${validBaru.length} email ditambahkan, ${jmlDuplikat} duplikat dilewati, ${jmlGagal} baris tidak valid.`
      );
      setBarisImpor([]);
      setKolomHeader([]);
    } finally {
      setSedangSimpanImpor(false);
    }
  };

  const tambahManual = async () => {
    const email = normalisasiEmail(emailManual);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    await setDoc(
      doc(db, "cbt_whitelist", email),
      {
        email,
        nama: namaManual.trim(),
        sumber: "manual",
        kelasIds: kelasManual ? [kelasManual] : [],
        sudahDaftar: false,
        uid: null,
        diimporPada: serverTimestamp(),
      },
      { merge: true }
    );
    setEmailManual("");
    setNamaManual("");
  };

  const petaPesertaByUid = useMemo(
    () => new Map(pesertaList.map((p) => [p.uid, p])),
    [pesertaList]
  );

  const daftarGabungan = useMemo(() => {
    const rows = whitelistList.map((w) => {
      const p = w.uid ? petaPesertaByUid.get(w.uid) : undefined;
      const status: "belum" | "sudah" | "nonaktif" = !w.sudahDaftar
        ? "belum"
        : p && p.aktif === false
          ? "nonaktif"
          : "sudah";
      const kelasIds = Array.from(
        new Set([...(w.kelasIds || []), ...(p?.kelasIds || [])])
      );
      return {
        email: w.email || w.id,
        nama: p?.nama || w.nama || "—",
        uid: w.uid || p?.uid || null,
        status,
        kelasIds,
      };
    });

    // Sertakan peserta yang tidak ada di whitelist (jika ada)
    const emailSet = new Set(rows.map((r) => r.email));
    pesertaList.forEach((p) => {
      if (!emailSet.has(p.email)) {
        rows.push({
          email: p.email,
          nama: p.nama,
          uid: p.uid,
          status: p.aktif === false ? "nonaktif" : "sudah",
          kelasIds: p.kelasIds || [],
        });
      }
    });

    const q = cari.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus !== "semua" && r.status !== filterStatus) return false;
      if (filterKelas !== "semua" && !r.kelasIds.includes(filterKelas)) return false;
      if (q && !r.email.includes(q) && !r.nama.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [whitelistList, pesertaList, petaPesertaByUid, cari, filterKelas, filterStatus]);

  const mintaResetSandi = async (email: string) => {
    setProsesAksi(`reset_${email}`);
    try {
      const token = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/cbt/admin/peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "reset_sandi", email }),
      });
      const json = await res.json();
      if (res.ok && json.link) {
        setTautanReset({ email, link: json.link });
        setSalinReset(false);
      }
    } finally {
      setProsesAksi(null);
    }
  };

  const toggleAktifPeserta = async (uid: string, aktifBaru: boolean) => {
    setProsesAksi(`aktif_${uid}`);
    try {
      const token = await getAuth().currentUser?.getIdToken();
      await fetch("/api/cbt/admin/peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "toggle_aktif", uid, aktif: aktifBaru }),
      });
    } finally {
      setProsesAksi(null);
    }
  };

  const hapusWhitelist = async (email: string) => {
    await deleteDoc(doc(db, "cbt_whitelist", email));
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--ui-line)] pb-4">
        <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
          PESERTA &amp; GOOGLE FORMULIR
        </p>
        <h2 className=" font-extrabold text-[22px] text-[#15171C]">
          Impor whitelist &amp; kelola akun peserta
        </h2>
      </div>

      {/* Panel Impor CSV/XLSX & Google Sheets */}
      <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Unggah file CSV/XLSX */}
          <div className="space-y-2">
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              IMPOR DARI FILE EXCEL / CSV
            </div>
            <p className="text-[13px] text-[var(--text-2)]">
              Unduh respons Google Formulir sebagai .xlsx atau .csv, lalu unggah di sini untuk
              memetakan kolom email dan nama.
            </p>
            <label className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] inline-flex items-center gap-2 cursor-pointer hover:border-primary/60">
              <FileSpreadsheet size={16} />
              <span>Pilih file CSV / XLSX</span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleUploadFile}
                className="hidden"
              />
            </label>
          </div>

          {/* Sinkronisasi Tautan CSV Google Sheets */}
          <div className="space-y-2">
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              SINKRONKAN TAUTAN CSV GOOGLE SHEETS
            </div>
            <p className="text-[13px] text-[var(--text-2)]">
              Di Google Sheets: File → Bagikan → Publikasikan ke web → format CSV.
            </p>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Link2
                  size={15}
                  className="absolute left-3 top-1/2 [transform:translateY(-50%)] text-[var(--text-2)]"
                />
                <input
                  type="url"
                  value={tautanCsv}
                  onChange={(e) => setTautanCsv(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv"
                  className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none pl-9 focus:bg-bg"
                />
              </div>
              <button
                type="button"
                disabled={sedangSync || !tautanCsv.trim()}
                onClick={() => void handleSyncSheets()}
                className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[46px] text-[13px] inline-flex items-center gap-1.5 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
              >
                {sedangSync ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <RefreshCw size={15} />
                )}
                <span>Sinkronkan</span>
              </button>
            </div>
          </div>
        </div>

        {/* Pemetaan Kolom & Pratinjau Impor */}
        {barisImpor.length > 0 && (
          <div className="pt-4 border-t border-[var(--ui-line)] space-y-4">
            <div className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[#15171C]">
              PEMETAAN KOLOM ({barisImpor.length} BARIS DITEMUKAN)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[12.5px] font-semibold text-[#15171C] mb-1">
                  Kolom Email *
                </label>
                <select
                  value={kolomEmail}
                  onChange={(e) => setKolomEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
                >
                  {kolomHeader.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#15171C] mb-1">
                  Kolom Nama
                </label>
                <select
                  value={kolomNama}
                  onChange={(e) => setKolomNama(e.target.value)}
                  className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
                >
                  <option value="">(Tidak ada)</option>
                  {kolomHeader.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold text-[#15171C] mb-1">
                  Ikat ke kelas (opsional)
                </label>
                <select
                  value={kelasTargetImpor}
                  onChange={(e) => setKelasTargetImpor(e.target.value)}
                  className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
                >
                  <option value="">Umum (semua kelas terbuka)</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama} ({k.kode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-h-[220px] overflow-y-auto border border-[var(--ui-line)] rounded-[6px]">
              <table className="w-full text-left text-[12.5px]">
                <thead className="bg-[var(--bg-soft)] border-b border-[var(--ui-line)] tabular-angka text-[10px] uppercase">
                  <tr>
                    <th className="py-2 px-3">#</th>
                    <th className="py-2 px-3">Email (dinormalisasi)</th>
                    <th className="py-2 px-3">Nama</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-line)]">
                  {pratinjauImpor.slice(0, 50).map((p) => (
                    <tr key={p.idx}>
                      <td className="py-1.5 px-3 tabular-angka text-[var(--text-2)]">{p.idx}</td>
                      <td className="py-1.5 px-3 tabular-angka">{p.email || "—"}</td>
                      <td className="py-1.5 px-3">{p.nama || "—"}</td>
                      <td className="py-1.5 px-3 tabular-angka text-[11px]">
                        {!p.valid ? (
                          <span className="text-[var(--ui-danger)]">TIDAK VALID</span>
                        ) : p.duplikat ? (
                          <span className="text-[var(--text-2)]">DUPLIKAT</span>
                        ) : (
                          <span className="text-[var(--ui-brand)]">SIAP IMPOR</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[13px] text-[var(--text-2)]">
                Siap impor:{" "}
                <strong className="text-[#15171C]">
                  {pratinjauImpor.filter((p) => p.valid && !p.duplikat).length}
                </strong>{" "}
                · Duplikat: {pratinjauImpor.filter((p) => p.valid && p.duplikat).length} · Tidak
                valid: {pratinjauImpor.filter((p) => !p.valid).length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBarisImpor([]);
                    setKolomHeader([]);
                  }}
                  className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[40px] text-[13px] hover:border-primary/60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={sedangSimpanImpor}
                  onClick={() => void simpanImpor()}
                  className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[40px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
                >
                  {sedangSimpanImpor ? "Menyimpan..." : "Simpan ke whitelist"}
                </button>
              </div>
            </div>
          </div>
        )}

        {laporanImpor && (
          <div className="px-3.5 py-2.5 rounded-[6px] bg-[var(--mint)] text-[var(--ui-brand)] text-[13px]">
            {laporanImpor}
          </div>
        )}

        {/* Tambah 1 email manual */}
        <div className="pt-4 border-t border-[var(--ui-line)]">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--text-2)] mb-2">
            TAMBAH SATU EMAIL MANUAL
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="email"
              value={emailManual}
              onChange={(e) => setEmailManual(e.target.value)}
              placeholder="email@peserta.com"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none sm:col-span-4 focus:bg-bg"
            />
            <input
              type="text"
              value={namaManual}
              onChange={(e) => setNamaManual(e.target.value)}
              placeholder="Nama peserta"
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none sm:col-span-3 focus:bg-bg"
            />
            <select
              value={kelasManual}
              onChange={(e) => setKelasManual(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none sm:col-span-3 focus:bg-bg"
            >
              <option value="">Kelas (opsional)</option>
              {kelasList.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void tambahManual()}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 sm:col-span-2 min-h-[46px] text-[13px] inline-flex items-center justify-center gap-1 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              <Plus size={15} />
              <span>Tambah</span>
            </button>
          </div>
        </div>
      </div>

      {/* Kotak Tautan Reset Sandi */}
      {tautanReset && (
        <div className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              TAUTAN RESET KATA SANDI · {tautanReset.email}
            </div>
            <p className="mt-1 tabular-angka text-[12px] text-[var(--text-2)] truncate">
              {tautanReset.link}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(tautanReset.link);
              setSalinReset(true);
            }}
            className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[38px] text-[12.5px] inline-flex items-center gap-1.5 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            {salinReset ? <Check size={14} /> : <Copy size={14} />}
            <span>{salinReset ? "Tautan tersalin" : "Salin tautan"}</span>
          </button>
        </div>
      )}

      {/* Filter & Tabel Daftar Peserta */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-6">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 [transform:translateY(-50%)] text-[var(--text-2)]"
            />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama atau email peserta..."
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none pl-10 focus:bg-bg"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(e) =>
              setFilterStatus(e.target.value as "semua" | "belum" | "sudah" | "nonaktif")
            }
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none sm:col-span-3 focus:bg-bg"
          >
            <option value="semua">Semua status</option>
            <option value="sudah">Sudah daftar</option>
            <option value="belum">Belum daftar</option>
            <option value="nonaktif">Nonaktif</option>
          </select>
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none sm:col-span-3 focus:bg-bg"
          >
            <option value="semua">Semua kelas</option>
            {kelasList.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-line)]">
              {daftarGabungan.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[var(--text-2)]">
                    Tidak ada peserta yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                daftarGabungan.map((r) => (
                  <tr key={r.email} className="hover:bg-[var(--bg-soft)]/35">
                    <td className="py-3 px-4 font-semibold text-[#15171C]">{r.nama}</td>
                    <td className="py-3 px-3 tabular-angka text-[12px] text-[var(--text-2)]">
                      {r.email}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`tabular-angka text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                          r.status === "sudah"
                            ? "border-[var(--primary)] text-[var(--primary)] bg-[var(--mint)]/40"
                            : r.status === "nonaktif"
                              ? "border-[var(--ui-danger)]/50 text-[var(--ui-danger)]"
                              : "border-[var(--line-strong)] text-[var(--text-2)]"
                        }`}
                      >
                        {r.status === "sudah"
                          ? "SUDAH DAFTAR"
                          : r.status === "nonaktif"
                            ? "NONAKTIF"
                            : "BELUM DAFTAR"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {r.uid && (
                          <>
                            <button
                              type="button"
                              disabled={prosesAksi === `reset_${r.email}`}
                              onClick={() => void mintaResetSandi(r.email)}
                              title="Buat tautan reset kata sandi"
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              <KeyRound size={12} />
                              <span>Reset sandi</span>
                            </button>
                            <button
                              type="button"
                              disabled={prosesAksi === `aktif_${r.uid}`}
                              onClick={() =>
                                void toggleAktifPeserta(r.uid!, r.status === "nonaktif")
                              }
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              {r.status === "nonaktif" ? (
                                <>
                                  <UserCheck size={12} />
                                  <span>Aktifkan</span>
                                </>
                              ) : (
                                <>
                                  <UserX size={12} />
                                  <span>Nonaktifkan</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                        {!r.uid && (
                          <button
                            type="button"
                            onClick={() => void hapusWhitelist(r.email)}
                            className="p-1.5 rounded-[6px] border border-[var(--ui-line)] text-[var(--ui-danger)] hover:bg-[#FEF2F2]"
                            aria-label={`Hapus ${r.email}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
