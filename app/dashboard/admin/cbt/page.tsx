"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { auth, db } from "@/lib/firebase";
import {
  buatKodeKelas,
  type KelasCbt,
  type PesertaCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";
import SubDatabasePeserta from "@/components/cbt/admin/SubDatabasePeserta";
import SubBankSoalPreview from "@/components/cbt/admin/SubBankSoalPreview";
import TabNilaiCbt from "@/components/cbt/admin/TabNilaiCbt";
import SubPengaturanUjian from "@/components/cbt/admin/SubPengaturanUjian";

type SubHalaman = "database" | "bank-soal" | "nilai" | "pengaturan";

const EMPAT_SUB: Array<{ id: SubHalaman; nomor: string; label: string }> = [
  { id: "database", nomor: "01", label: "Database Peserta" },
  { id: "bank-soal", nomor: "02", label: "Bank Soal & Preview" },
  { id: "nilai", nomor: "03", label: "Nilai Peserta" },
  { id: "pengaturan", nomor: "04", label: "Pengaturan Ujian CBT" },
];

export default function AdminCbtPage() {
  const [authSiap, setAuthSiap] = useState(false);
  const [kelasList, setKelasList] = useState<KelasCbt[]>([]);
  const [pesertaList, setPesertaList] = useState<PesertaCbt[]>([]);
  const [ujianList, setUjianList] = useState<UjianCbt[]>([]);

  const [kelasTerpilihId, setKelasTerpilihId] = useState<string | null>(null);
  const [subHalaman, setSubHalaman] = useState<SubHalaman>("database");

  // Form buat kelas baru
  const [formBuatBuka, setFormBuatBuka] = useState(false);
  const [namaKelas, setNamaKelas] = useState("");
  const [deskripsiKelas, setDeskripsiKelas] = useState("");
  const [kodeKelas, setKodeKelas] = useState(() => buatKodeKelas(6));
  const [menyimpanKelas, setMenyimpanKelas] = useState(false);

  // Pencarian & aksi daftar akun peserta terdaftar
  const [cariAkun, setCariAkun] = useState("");
  const [filterKelasAkun, setFilterKelasAkun] = useState("semua");
  const [prosesAksiAkun, setProsesAksiAkun] = useState<string | null>(null);
  const [tautanReset, setTautanReset] = useState<{ email: string; link: string } | null>(null);
  const [salinReset, setSalinReset] = useState(false);

  const [salinKode, setSalinKode] = useState<string | null>(null);
  const [qrKelas, setQrKelas] = useState<KelasCbt | null>(null);

  // Tunggu Firebase Auth siap terlebih dahulu sebelum memasang onSnapshot
  useEffect(() => {
    let unsubKelas: (() => void) | undefined;
    let unsubPeserta: (() => void) | undefined;
    let unsubUjian: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubKelas?.();
      unsubPeserta?.();
      unsubUjian?.();

      if (!user) {
        setAuthSiap(false);
        return;
      }

      setAuthSiap(true);
      unsubKelas = onSnapshot(
        collection(db, "cbt_kelas"),
        (snap) => {
          setKelasList(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as KelasCbt));
        },
        (err) => console.warn("Snapshot cbt_kelas:", err.code)
      );
      unsubPeserta = onSnapshot(
        collection(db, "cbt_peserta"),
        (snap) => {
          setPesertaList(
            snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as PesertaCbt)
          );
        },
        (err) => console.warn("Snapshot cbt_peserta:", err.code)
      );
      unsubUjian = onSnapshot(
        collection(db, "cbt_ujian"),
        (snap) => {
          setUjianList(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UjianCbt));
        },
        (err) => console.warn("Snapshot cbt_ujian:", err.code)
      );
    });

    return () => {
      unsubAuth();
      unsubKelas?.();
      unsubPeserta?.();
      unsubUjian?.();
    };
  }, []);

  const kelasAktif = kelasList.find((k) => k.id === kelasTerpilihId) || null;
  const ujianKelasAktif = kelasAktif
    ? ujianList.filter((u) => u.kelasId === kelasAktif.id)
    : [];

  const petaKelas = useMemo(
    () => new Map(kelasList.map((k) => [k.id, k])),
    [kelasList]
  );

  // Daftar akun peserta yang sudah mendaftar + kelas yang diikuti
  const akunTersaring = useMemo(() => {
    const q = cariAkun.trim().toLowerCase();
    return pesertaList
      .map((p) => {
        // Gabungkan dari p.kelasIds maupun dari cbt_kelas.peserta agar selalu sinkron
        const kelasDiikutiIds = Array.from(
          new Set([
            ...(Array.isArray(p.kelasIds) ? p.kelasIds : []),
            ...kelasList
              .filter((k) => Array.isArray(k.peserta) && k.peserta.includes(p.uid))
              .map((k) => k.id),
          ])
        );
        return { ...p, kelasDiikutiIds };
      })
      .filter((p) => {
        if (filterKelasAkun === "belum") {
          if (p.kelasDiikutiIds.length > 0) return false;
        } else if (filterKelasAkun !== "semua") {
          if (!p.kelasDiikutiIds.includes(filterKelasAkun)) return false;
        }
        if (q) {
          const cocok =
            p.nama.toLowerCase().includes(q) ||
            p.email.toLowerCase().includes(q) ||
            (p.nisn || "").includes(q) ||
            (p.asalLembaga || "").toLowerCase().includes(q);
          if (!cocok) return false;
        }
        return true;
      })
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }, [pesertaList, kelasList, cariAkun, filterKelasAkun]);

  const buatKelasBaru = async (e: FormEvent) => {
    e.preventDefault();
    if (!namaKelas.trim()) return;
    setMenyimpanKelas(true);
    try {
      const uid = auth.currentUser?.uid || "";
      let kodeUnik = kodeKelas;
      const kodeAda = new Set(kelasList.map((k) => k.kode));
      while (kodeAda.has(kodeUnik)) kodeUnik = buatKodeKelas(6);

      const ref = await addDoc(collection(db, "cbt_kelas"), {
        nama: namaKelas.trim(),
        deskripsi: deskripsiKelas.trim(),
        kode: kodeUnik,
        aktif: true,
        dibuatOleh: uid,
        dibuatPada: serverTimestamp(),
        peserta: [],
        jumlahPeserta: 0,
        whitelistTerikat: true,
      });
      setNamaKelas("");
      setDeskripsiKelas("");
      setKodeKelas(buatKodeKelas(6));
      setFormBuatBuka(false);
      setKelasTerpilihId(ref.id);
      setSubHalaman("database");
    } finally {
      setMenyimpanKelas(false);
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

  const mintaResetSandi = async (email: string) => {
    setProsesAksiAkun(`reset_${email}`);
    try {
      const token = await auth.currentUser?.getIdToken();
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
      setProsesAksiAkun(null);
    }
  };

  const toggleAktifPeserta = async (uid: string, aktifBaru: boolean) => {
    setProsesAksiAkun(`aktif_${uid}`);
    try {
      const token = await auth.currentUser?.getIdToken();
      await fetch("/api/cbt/admin/peserta", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ action: "toggle_aktif", uid, aktif: aktifBaru }),
      });
    } finally {
      setProsesAksiAkun(null);
    }
  };

  if (!authSiap) {
    return (
      <div className="max-w-[1160px] mx-auto w-full py-6">
        <div className="tabular-angka text-[11px] uppercase tracking-[0.14em] text-[var(--text-2)]">
          MEMUAT PUSAT ADMIN CBT...
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto w-full space-y-7 pb-2">
      {/* ================================================================
          TAMPILAN 1: DAFTAR KELAS CBT + DATA AKUN PESERTA TERDAFTAR
      ================================================================ */}
      {!kelasAktif ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-[2px] border-[#15171C] pb-5">
            <div>
              <p className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                ADMIN CBT
              </p>
              <h1 className="mt-1  font-extrabold text-[26px] sm:text-[30px] leading-tight tracking-[-0.03em] text-[#15171C]">
                Kelas &amp; Ujian CBT
              </h1>
              <p className="mt-1 text-[13.5px] text-[var(--text-2)]">
                Buat kelas untuk mendapatkan kode unik 6 karakter, lalu buka kelas untuk mengelola
                Database Peserta (NISN), Bank Soal, Nilai, dan Pengaturan Ujian.
              </p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setKodeKelas(buatKodeKelas(6));
                  setFormBuatBuka(true);
                }}
                className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px] inline-flex items-center gap-1.5"
              >
                <Plus size={16} />
                <span>Buat Kelas CBT</span>
              </button>
            </div>
          </div>

          {formBuatBuka && (
            <form
              onSubmit={buatKelasBaru}
              className="bg-[var(--ui-bg)] border-[1.5px] border-[#15171C] rounded-[6px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="tabular-angka text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  BUAT KELAS CBT BARU
                </span>
                <button type="button" onClick={() => setFormBuatBuka(false)}>
                  <X size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-semibold mb-1">
                    Nama kelas / sesi CBT *
                  </label>
                  <input
                    type="text"
                    required
                    value={namaKelas}
                    onChange={(e) => setNamaKelas(e.target.value)}
                    placeholder="Contoh: Ujian Seleksi Gelombang 1"
                    className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold mb-1">
                    Kode kelas otomatis (6 karakter)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={kodeKelas}
                      className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka font-semibold tracking-[0.2em]"
                    />
                    <button
                      type="button"
                      onClick={() => setKodeKelas(buatKodeKelas(6))}
                      className="inline-flex items-center justify-center rounded-[12px] border border-line-strong bg-bg hover:bg-bg-soft text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3 min-h-[46px] inline-flex items-center gap-1.5 text-[13px] shrink-0"
                    >
                      <RefreshCw size={14} />
                      <span>Acak</span>
                    </button>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1">
                  Deskripsi (opsional)
                </label>
                <input
                  type="text"
                  value={deskripsiKelas}
                  onChange={(e) => setDeskripsiKelas(e.target.value)}
                  placeholder="Keterangan singkat kelas CBT"
                  className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormBuatBuka(false)}
                  className="inline-flex items-center justify-center rounded-[12px] border border-line-strong bg-bg hover:bg-bg-soft text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[42px] text-[13.5px]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={menyimpanKelas}
                  className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[42px] text-[13.5px]"
                >
                  {menyimpanKelas ? "Membuat..." : "Buat kelas & buka"}
                </button>
              </div>
            </form>
          )}

          {/* Grid Kartu Kelas CBT */}
          {kelasList.length === 0 ? (
            <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-10 text-center space-y-2">
              <p className="font-bold text-[16px] text-[#15171C]">Belum ada kelas CBT</p>
              <p className="text-[13.5px] text-[var(--text-2)]">
                Klik <strong>Buat Kelas CBT</strong> di atas untuk membuat kelas dan kode
                bergabung pertama.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {kelasList.map((k) => {
                const jmlUjian = ujianList.filter((u) => u.kelasId === k.id).length;
                const aktif = k.aktif !== false;
                return (
                  <div
                    key={k.id}
                    className={`bg-[var(--ui-bg)] border rounded-[6px] p-5 flex flex-col justify-between gap-4 ${
                      aktif
                        ? "border-[var(--ui-line)]"
                        : "border-dashed border-[var(--line-strong)] opacity-75"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="tabular-angka text-[14px] font-semibold tracking-[0.18em] text-[var(--ui-brand)] bg-[var(--bg-soft)] px-2.5 py-1 rounded-[4px] border border-[var(--ui-line)]">
                          {k.kode}
                        </span>
                        <span className="tabular-angka text-[10px] uppercase tracking-[0.14em] text-[var(--text-2)]">
                          {aktif ? "AKTIF" : "DIARSIPKAN"}
                        </span>
                      </div>
                      <h2 className="mt-3  font-bold text-[18px] text-[#15171C]">
                        {k.nama}
                      </h2>
                      {k.deskripsi && (
                        <p className="mt-1 text-[13px] text-[var(--text-2)]">{k.deskripsi}</p>
                      )}
                      <div className="mt-3 flex items-center gap-4 text-[12.5px] text-[var(--text-2)]">
                        <span className="inline-flex items-center gap-1">
                          <Users size={14} /> {k.peserta?.length ?? k.jumlahPeserta ?? 0} bergabung
                        </span>
                        <span>· {jmlUjian} paket ujian</span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--ui-line)] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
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
                          onClick={() => void toggleArsip(k)}
                          className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] text-[12px] text-[var(--text-2)]"
                        >
                          {aktif ? "Arsip" : "Aktifkan"}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setKelasTerpilihId(k.id);
                          setSubHalaman("database");
                        }}
                        className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[38px] text-[13px]"
                      >
                        Kelola Kelas
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ==============================================================
              SEKSI DATA AKUN PESERTA CBT YANG SUDAH MENDAFTAR
          ============================================================== */}
          <section className="pt-4 border-t-[2px] border-[#15171C] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  AKUN PESERTA CBT TERDAFTAR ({pesertaList.length})
                </p>
                <h2 className=" font-extrabold text-[20px] text-[#15171C]">
                  Data akun yang sudah dibuat &amp; kelas yang diikuti
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
                <div className="relative sm:w-[240px]">
                  <Search
                    size={15}
                    className="absolute left-3.5 top-1/2 [transform:translateY(-50%)] text-[var(--text-2)]"
                  />
                  <input
                    type="text"
                    value={cariAkun}
                    onChange={(e) => setCariAkun(e.target.value)}
                    placeholder="Cari nama, NISN, email..."
                    className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none pl-10 min-h-[42px]"
                  />
                </div>
                <select
                  value={filterKelasAkun}
                  onChange={(e) => setFilterKelasAkun(e.target.value)}
                  className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[42px] sm:w-[210px]"
                >
                  <option value="semua">Semua kelas</option>
                  <option value="belum">Belum gabung kelas</option>
                  {kelasList.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama} ({k.kode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
                  className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[38px] text-[12.5px] inline-flex items-center gap-1.5 shrink-0"
                >
                  {salinReset ? <Check size={14} /> : <Copy size={14} />}
                  <span>{salinReset ? "Tersalin" : "Salin tautan"}</span>
                </button>
              </div>
            )}

            <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
                    <th className="py-3 px-4 w-12">No.</th>
                    <th className="py-3 px-3">Peserta</th>
                    <th className="py-3 px-3">NISN &amp; Asal Lembaga</th>
                    <th className="py-3 px-3">Kelas yang Diikuti</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-line)]">
                  {akunTersaring.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--text-2)]">
                        Belum ada akun peserta CBT yang cocok dengan filter.
                      </td>
                    </tr>
                  ) : (
                    akunTersaring.map((p, idx) => (
                      <tr key={p.uid} className="hover:bg-[var(--bg-soft)]/35">
                        <td className="py-3 px-4 tabular-angka text-[12px] text-[var(--text-2)]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            {p.fotoUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={p.fotoUrl}
                                alt={p.nama}
                                className="w-8 h-8 rounded-full object-cover border border-[var(--ui-line)] shrink-0"
                              />
                            ) : (
                              <span className="w-8 h-8 rounded-full bg-[#15171C] text-[var(--bg-soft)] tabular-angka text-[10.5px] font-semibold inline-flex items-center justify-center shrink-0">
                                {(p.nama || "P").slice(0, 2).toUpperCase()}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-[#15171C] truncate">{p.nama}</div>
                              <div className="tabular-angka text-[11px] text-[var(--text-2)] truncate">
                                {p.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="tabular-angka text-[12.5px] text-[#15171C]">
                            {p.nisn || "—"}
                          </div>
                          <div className="text-[12px] text-[var(--text-2)] truncate max-w-[200px]">
                            {p.asalLembaga || "Belum diisi"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          {p.kelasDiikutiIds.length === 0 ? (
                            <span className="text-[12px] text-[var(--text-2)]">
                              Belum gabung kelas
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {p.kelasDiikutiIds.map((kid) => {
                                const k = petaKelas.get(kid);
                                return (
                                  <button
                                    key={kid}
                                    type="button"
                                    onClick={() => {
                                      setKelasTerpilihId(kid);
                                      setSubHalaman("database");
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] border border-[var(--ui-line)] bg-[var(--bg-soft)] hover:border-[#15171C] text-[11.5px] text-[#15171C]"
                                  >
                                    <span className="tabular-angka font-semibold text-[var(--ui-brand)]">
                                      {k?.kode || kid.slice(0, 6)}
                                    </span>
                                    <span className="truncate max-w-[140px]">
                                      {k?.nama || "Kelas"}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`tabular-angka text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                              p.aktif === false
                                ? "border-[var(--ui-danger)]/50 text-[var(--ui-danger)]"
                                : "border-[var(--primary)] text-[var(--primary)] bg-[var(--mint)]/45"
                            }`}
                          >
                            {p.aktif === false ? "NONAKTIF" : "AKTIF"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={prosesAksiAkun === `reset_${p.email}`}
                              onClick={() => void mintaResetSandi(p.email)}
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              <KeyRound size={12} />
                              <span>Reset</span>
                            </button>
                            <button
                              type="button"
                              disabled={prosesAksiAkun === `aktif_${p.uid}`}
                              onClick={() =>
                                void toggleAktifPeserta(p.uid, p.aktif === false)
                              }
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              {p.aktif === false ? (
                                <>
                                  <UserCheck size={12} />
                                  <span>Aktifkan</span>
                                </>
                              ) : (
                                <>
                                  <UserX size={12} />
                                  <span>Nonaktif</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        /* ================================================================
           TAMPILAN 2: DETAIL KELAS CBT — 4 SUB-HALAMAN
        ================================================================ */
        <>
          <div className="border-b-[2px] border-[#15171C] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => setKelasTerpilihId(null)}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--primary)] hover:underline"
              >
                <ArrowLeft size={14} />
                <span>Semua Kelas CBT</span>
              </button>
              <div className="mt-1.5 flex items-center gap-3 flex-wrap">
                <h1 className=" font-extrabold text-[24px] sm:text-[28px] text-[#15171C]">
                  {kelasAktif.nama}
                </h1>
                <span className="tabular-angka text-[13px] font-semibold tracking-[0.18em] text-[var(--ui-brand)] bg-[var(--ui-bg)] px-2.5 py-1 rounded-[4px] border border-[var(--ui-line)]">
                  {kelasAktif.kode}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void salin(kelasAktif.kode, kelasAktif.id)}
                className="inline-flex items-center justify-center rounded-[12px] border border-line-strong bg-bg hover:bg-bg-soft text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[13px] inline-flex items-center gap-1.5"
              >
                {salinKode === kelasAktif.id ? <Check size={14} /> : <Copy size={14} />}
                <span>{salinKode === kelasAktif.id ? "Kode tersalin" : "Salin kode"}</span>
              </button>
              <button
                type="button"
                onClick={() => setQrKelas(kelasAktif)}
                className="inline-flex items-center justify-center rounded-[12px] border border-line-strong bg-bg hover:bg-bg-soft text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-3.5 min-h-[40px] text-[13px] inline-flex items-center gap-1.5"
              >
                <QrCode size={14} />
                <span>QR</span>
              </button>
            </div>
          </div>

          {/* 4 Sub-halaman Kelas CBT */}
          <div
            role="tablist"
            aria-label="Sub-halaman Kelas CBT"
            className="grid grid-cols-2 lg:grid-cols-4 gap-2"
          >
            {EMPAT_SUB.map((s) => {
              const aktif = subHalaman === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => setSubHalaman(s.id)}
                  className={`text-left px-4 py-3 rounded-[6px] border transition-colors ${
                    aktif
                      ? "bg-[#15171C] border-[#15171C] text-[var(--bg-soft)]"
                      : "bg-[var(--ui-bg)] border-[var(--ui-line)] text-[#15171C] hover:border-[#15171C]"
                  }`}
                >
                  <div
                    className={`tabular-angka text-[10px] uppercase tracking-[0.14em] ${
                      aktif ? "text-[var(--line-strong)]" : "text-[var(--ui-brand)]"
                    }`}
                  >
                    SUB {s.nomor}
                  </div>
                  <div className="mt-0.5 font-bold text-[14px] leading-snug">{s.label}</div>
                </button>
              );
            })}
          </div>

          {subHalaman === "database" && <SubDatabasePeserta kelas={kelasAktif} />}
          {subHalaman === "bank-soal" && (
            <SubBankSoalPreview kelas={kelasAktif} ujianKelas={ujianKelasAktif} />
          )}
          {subHalaman === "nilai" && <TabNilaiCbt ujianList={ujianKelasAktif} />}
          {subHalaman === "pengaturan" && (
            <SubPengaturanUjian
              kelas={kelasAktif}
              ujianKelas={ujianKelasAktif}
              pesertaList={pesertaList}
            />
          )}
        </>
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
            <div className="mt-4 inline-block p-3 bg-white border border-[var(--ui-line)] rounded-[6px]">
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
            <button
              type="button"
              onClick={() => setQrKelas(null)}
              className="mt-5 inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 w-full min-h-[42px] text-[14px]"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
