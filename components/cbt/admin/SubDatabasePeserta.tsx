"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import * as XLSX from "xlsx";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import { Download, FileSpreadsheet, Plus, Search, Trash2 } from "lucide-react";
import {
  normalisasiEmail,
  type DatabasePesertaKelasCbt,
  type KelasCbt,
} from "@/lib/cbtTypes";

export default function SubDatabasePeserta({ kelas }: { kelas: KelasCbt }) {
  const [daftar, setDaftar] = useState<DatabasePesertaKelasCbt[]>([]);
  const [cari, setCari] = useState("");

  // Form tambah manual
  const [nama, setNama] = useState("");
  const [nisn, setNisn] = useState("");
  const [email, setEmail] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  // Import Excel
  const [pratinjau, setPratinjau] = useState<
    Array<{ no: number; nama: string; nisn: string; email: string; valid: boolean; catatan?: string }>
  >([]);
  const [sedangImpor, setSedangImpor] = useState(false);
  const [laporan, setLaporan] = useState("");
  const [galat, setGalat] = useState("");

  const ambilToken = async () => {
    const user = getAuth().currentUser;
    if (!user) throw new Error("Sesi admin tidak ditemukan. Silakan muat ulang halaman.");
    return user.getIdToken();
  };

  const muatDaftar = useCallback(async () => {
    try {
      const user = getAuth().currentUser;
      if (!user) return;
      const token = await user.getIdToken();
      const res = await fetch(
        `/api/cbt/admin/database-peserta?kelasId=${encodeURIComponent(kelas.id)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json.data)) {
        setDaftar(json.data as DatabasePesertaKelasCbt[]);
      }
    } catch (err) {
      console.warn("Gagal memuat database_peserta:", err);
    }
  }, [kelas.id]);

  useEffect(() => {
    const unsub = onAuthStateChanged(getAuth(), (user) => {
      if (user) void muatDaftar();
    });
    return () => unsub();
  }, [muatDaftar]);

  const tambahSatu = async (e: FormEvent) => {
    e.preventDefault();
    const nisnBersih = nisn.replace(/\D/g, "").slice(0, 20);
    if (nama.trim().length < 2 || nisnBersih.length < 4) return;

    setMenyimpan(true);
    setLaporan("");
    setGalat("");
    try {
      const token = await ambilToken();
      const res = await fetch("/api/cbt/admin/database-peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kelasId: kelas.id,
          nama: nama.trim(),
          nisn: nisnBersih,
          email: normalisasiEmail(email),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(json?.error || "Gagal menambahkan peserta.");
        return;
      }
      setNama("");
      setNisn("");
      setEmail("");
      setLaporan(`NISN ${nisnBersih} berhasil ditambahkan ke database kelas.`);
      await muatDaftar();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menambahkan peserta.");
    } finally {
      setMenyimpan(false);
    }
  };

  const unduhTemplate = () => {
    const contoh = [
      { "Nama Lengkap": "Ahmad Albert Afrilsyah", NISN: "0091234567", Email: "ahmad@gmail.com" },
      { "Nama Lengkap": "Siti Rahmawati", NISN: "0097654321", Email: "siti@gmail.com" },
    ];
    const ws = XLSX.utils.json_to_sheet(contoh);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DatabasePeserta");
    XLSX.writeFile(wb, `template-peserta-${kelas.kode}.xlsx`);
  };

  const handleUploadExcel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLaporan("");
    setGalat("");
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });

    const hasil = rows.map((r, i) => {
      const keys = Object.keys(r);
      const kNama = keys.find((k) => /nama|name/i.test(k)) || keys[0];
      const kNisn = keys.find((k) => /nisn|induk|nomor/i.test(k)) || keys[1];
      const kEmail = keys.find((k) => /email|e-mail|surel/i.test(k)) || keys[2];

      const namaVal = String(r[kNama] ?? "").trim();
      const nisnVal = String(r[kNisn] ?? "").replace(/\D/g, "").slice(0, 20);
      const emailVal = normalisasiEmail(String(r[kEmail] ?? ""));

      let valid = true;
      let catatan = "";
      if (nisnVal.length < 4) {
        valid = false;
        catatan = "NISN kosong / tidak valid";
      } else if (namaVal.length < 2) {
        valid = false;
        catatan = "Nama kosong";
      }

      return { no: i + 1, nama: namaVal, nisn: nisnVal, email: emailVal, valid, catatan };
    });

    setPratinjau(hasil);
    e.target.value = "";
  };

  const simpanImpor = async () => {
    const validRows = pratinjau.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setSedangImpor(true);
    setGalat("");
    try {
      const token = await ambilToken();
      const res = await fetch("/api/cbt/admin/database-peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kelasId: kelas.id,
          items: validRows.map((item) => ({
            nama: item.nama,
            nisn: item.nisn,
            email: item.email,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(json?.error || "Gagal mengimpor peserta.");
        return;
      }
      const gagal = pratinjau.length - validRows.length;
      setLaporan(
        `Impor selesai: ${validRows.length} peserta masuk ke database kelas${gagal > 0 ? `, ${gagal} baris dilewati` : ""}.`
      );
      setPratinjau([]);
      await muatDaftar();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal mengimpor peserta.");
    } finally {
      setSedangImpor(false);
    }
  };

  const hapusBaris = async (id: string) => {
    setGalat("");
    try {
      const token = await ambilToken();
      const res = await fetch("/api/cbt/admin/database-peserta", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kelasId: kelas.id, nisn: id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGalat(json?.error || "Gagal menghapus peserta.");
        return;
      }
      setDaftar((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setGalat(err instanceof Error ? err.message : "Gagal menghapus peserta.");
    }
  };

  const daftarTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return daftar;
    return daftar.filter(
      (d) =>
        d.nama.toLowerCase().includes(q) ||
        d.nisn.includes(q) ||
        d.email.toLowerCase().includes(q)
    );
  }, [daftar, cari]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            SUB 01 · DATABASE PESERTA KELAS
          </p>
          <h2 className=" font-extrabold text-[20px] text-[#15171C]">
            Daftar NISN yang diizinkan bergabung
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={unduhTemplate}
            className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[12.5px] inline-flex items-center gap-1.5 hover:border-primary/60"
          >
            <Download size={14} />
            <span>Template Excel</span>
          </button>
          <label className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[40px] text-[12.5px] inline-flex items-center gap-1.5 cursor-pointer shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]">
            <FileSpreadsheet size={14} />
            <span>Import Excel</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleUploadExcel}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {laporan && (
        <div className="px-4 py-2.5 rounded-[6px] bg-[var(--mint)] text-[var(--ui-brand)] text-[13px]">
          {laporan}
        </div>
      )}

      {galat && (
        <div className="px-4 py-2.5 rounded-[6px] border border-[var(--ui-danger)]/35 bg-[#FEF2F2] text-[var(--ui-danger)] text-[13px]">
          {galat}
        </div>
      )}

      {/* Pratinjau Import Excel */}
      {pratinjau.length > 0 && (
        <div className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              PRATINJAU IMPORT EXCEL ({pratinjau.filter((p) => p.valid).length} VALID /{" "}
              {pratinjau.length} BARIS)
            </span>
          </div>
          <div className="max-h-[220px] overflow-y-auto border border-[var(--ui-line)] rounded-[6px]">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-[var(--bg-soft)] border-b border-[var(--ui-line)] tabular-angka text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">No</th>
                  <th className="py-2 px-3">Nama Lengkap</th>
                  <th className="py-2 px-3">NISN</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-line)]">
                {pratinjau.slice(0, 60).map((p) => (
                  <tr key={p.no}>
                    <td className="py-1.5 px-3 tabular-angka">{p.no}</td>
                    <td className="py-1.5 px-3">{p.nama || "—"}</td>
                    <td className="py-1.5 px-3 tabular-angka">{p.nisn || "—"}</td>
                    <td className="py-1.5 px-3 tabular-angka text-[var(--text-2)]">
                      {p.email || "—"}
                    </td>
                    <td className="py-1.5 px-3 tabular-angka text-[10.5px]">
                      {p.valid ? (
                        <span className="text-[var(--ui-brand)]">SIAP IMPOR</span>
                      ) : (
                        <span className="text-[var(--ui-danger)]">{p.catatan}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPratinjau([])}
              className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[38px] text-[13px] hover:border-primary/60"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={sedangImpor || pratinjau.filter((p) => p.valid).length === 0}
              onClick={() => void simpanImpor()}
              className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[38px] text-[13px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              {sedangImpor ? "Menyimpan..." : "Simpan ke database kelas"}
            </button>
          </div>
        </div>
      )}

      {/* Tambah Manual 1 Baris */}
      <form
        onSubmit={tambahSatu}
        className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
      >
        <div className="sm:col-span-4">
          <label className="block text-[12px] font-semibold text-[#15171C] mb-1">
            Nama Lengkap *
          </label>
          <input
            type="text"
            required
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Nama peserta"
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] focus:bg-bg"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[12px] font-semibold text-[#15171C] mb-1">
            NISN *
          </label>
          <input
            type="text"
            inputMode="numeric"
            required
            value={nisn}
            onChange={(e) => setNisn(e.target.value.replace(/\D/g, "").slice(0, 20))}
            placeholder="0091234567"
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] tabular-angka focus:bg-bg"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="block text-[12px] font-semibold text-[#15171C] mb-1">
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="peserta@gmail.com"
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] focus:bg-bg"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={menyimpan}
            className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 w-full min-h-[42px] text-[13px] inline-flex items-center justify-center gap-1 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            <Plus size={14} />
            <span>Tambah</span>
          </button>
        </div>
      </form>

      {/* Pencarian & Tabel Database Peserta */}
      <div className="space-y-3">
        <div className="relative max-w-[360px]">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 [transform:translateY(-50%)] text-[var(--text-2)]"
          />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari Nama, NISN, atau Email..."
            className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none pl-10 min-h-[42px] focus:bg-bg"
          />
        </div>

        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
                <th className="py-3 px-4 w-14">No.</th>
                <th className="py-3 px-3">Nama Lengkap</th>
                <th className="py-3 px-3">NISN</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ui-line)]">
              {daftarTersaring.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[var(--text-2)]">
                    Belum ada data peserta di kelas ini. Tambahkan manual atau klik{" "}
                    <strong>Import Excel</strong>.
                  </td>
                </tr>
              ) : (
                daftarTersaring.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-soft)]/35">
                    <td className="py-3 px-4 tabular-angka text-[12px] text-[var(--text-2)]">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-semibold text-[#15171C]">{item.nama}</td>
                    <td className="py-3 px-3 tabular-angka text-[13px] text-[#15171C]">
                      {item.nisn}
                    </td>
                    <td className="py-3 px-3 tabular-angka text-[12px] text-[var(--text-2)]">
                      {item.email || "—"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`tabular-angka text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                          item.sudahGabung
                            ? "border-[var(--primary)] text-[var(--primary)] bg-[var(--mint)]/45"
                            : "border-[var(--line-strong)] text-[var(--text-2)]"
                        }`}
                      >
                        {item.sudahGabung ? "SUDAH GABUNG" : "TERDAFTAR"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void hapusBaris(item.id)}
                        aria-label={`Hapus ${item.nama}`}
                        className="p-1.5 rounded-[6px] border border-[var(--ui-line)] text-[var(--ui-danger)] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 size={14} />
                      </button>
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
