"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot } from "firebase/firestore";
import { Check, Copy, Eye, Search, X } from "lucide-react";
import { auth, db } from "@/lib/firebase";
import { soalKeHtml } from "@/lib/soal";
import { WordmarkLjk } from "@/components/ljk";

type ItemMasterDokumen = {
  key: string;
  idSumber: string;
  sumberKoleksi: "modul_ajar" | "bank_soal";
  kategori: "bahan_ajar" | "asesmen";
  judul: string;
  tipe: string;
  mapel: string;
  kelas: string;
  guruId: string;
  namaGuru: string;
  konten: string;
  kontenHtml: string;
  soal: Array<{
    id?: string;
    tipe?: string;
    pertanyaan?: string;
    opsi?: Array<{ id: string; teks: string }>;
    kunci?: string;
  }>;
  dihapusGuru: boolean;
  waktuMs: number;
};

type FilterKategori = "semua" | "bahan_ajar" | "asesmen" | "dihapus";

function ambilMs(ts: unknown): number {
  if (!ts || typeof ts !== "object") return 0;
  const obj = ts as { toMillis?: () => number; seconds?: number };
  if (typeof obj.toMillis === "function") return obj.toMillis();
  if (typeof obj.seconds === "number") return obj.seconds * 1000;
  return 0;
}

export default function MasterDataArsipAdmin() {
  const [memuat, setMemuat] = useState(true);
  const [arsipMaster, setArsipMaster] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [modulAktif, setModulAktif] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [bankAktif, setBankAktif] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [petaGuru, setPetaGuru] = useState<Map<string, string>>(new Map());

  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<FilterKategori>("semua");
  const [dokumenBuka, setDokumenBuka] = useState<ItemMasterDokumen | null>(null);
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    const unsubs: Array<() => void> = [];

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubs.forEach((u) => u());
      unsubs.length = 0;

      if (!user) {
        setMemuat(false);
        return;
      }

      unsubs.push(
        onSnapshot(
          collection(db, "users"),
          (snap) => {
            const m = new Map<string, string>();
            snap.docs.forEach((d) => {
              const data = d.data();
              m.set(d.id, String(data.nama || data.email || d.id));
            });
            setPetaGuru(m);
          },
          () => {}
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "master_dokumen"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(d.id, d.data()));
            setArsipMaster(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "modul_ajar"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(`modul_ajar_${d.id}`, { _id: d.id, ...d.data() }));
            setModulAktif(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );

      unsubs.push(
        onSnapshot(
          collection(db, "bank_soal"),
          (snap) => {
            const m = new Map<string, Record<string, unknown>>();
            snap.docs.forEach((d) => m.set(`bank_soal_${d.id}`, { _id: d.id, ...d.data() }));
            setBankAktif(m);
            setMemuat(false);
          },
          () => setMemuat(false)
        )
      );
    });

    return () => {
      unsubAuth();
      unsubs.forEach((u) => u());
    };
  }, []);

  // Gabungkan master_dokumen + modul_ajar + bank_soal (deduplikasi per key)
  const semuaDokumen = useMemo<ItemMasterDokumen[]>(() => {
    const gabung = new Map<string, ItemMasterDokumen>();

    // 1. Masukkan dari modul_ajar aktif
    modulAktif.forEach((d, key) => {
      const tipe = String(d.tipe || "Modul Ajar");
      const isAsesmen = /asesmen|bank soal|kisi|soal/i.test(tipe);
      const guruId = String(d.userId || "");
      gabung.set(key, {
        key,
        idSumber: String(d._id || ""),
        sumberKoleksi: "modul_ajar",
        kategori: isAsesmen ? "asesmen" : "bahan_ajar",
        judul: String(d.materi || d.topik || d.judul || tipe),
        tipe,
        mapel: String(d.mapel || ""),
        kelas: String(d.kelas || d.fase || ""),
        guruId,
        namaGuru: petaGuru.get(guruId) || String(d.namaGuru || "Guru"),
        konten: String(d.konten || ""),
        kontenHtml: String(d.kontenHtml || ""),
        soal: [],
        dihapusGuru: false,
        waktuMs: ambilMs(d.diperbaruiPada) || ambilMs(d.createdAt),
      });
    });

    // 2. Masukkan dari bank_soal aktif
    bankAktif.forEach((d, key) => {
      const peng = (d.pengaturan || {}) as Record<string, unknown>;
      const guruId = String(d.guruId || "");
      gabung.set(key, {
        key,
        idSumber: String(d._id || ""),
        sumberKoleksi: "bank_soal",
        kategori: "asesmen",
        judul: String(peng.judul || d.judul || "Paket Soal CBT"),
        tipe: String(peng.jenisUjian || "Bank Soal CBT"),
        mapel: String(peng.mapel || d.mapel || ""),
        kelas: String(peng.kelas || ""),
        guruId,
        namaGuru: petaGuru.get(guruId) || "Guru",
        konten: "",
        kontenHtml: "",
        soal: Array.isArray(d.soal) ? d.soal : [],
        dihapusGuru: false,
        waktuMs: ambilMs(d.timestamp),
      });
    });

    // 3. Timpa / tambahkan dari arsip permanen master_dokumen (termasuk yang sudah dihapus guru!)
    arsipMaster.forEach((d, key) => {
      const masihAktif = modulAktif.has(key) || bankAktif.has(key);
      const guruId = String(d.guruId || "");
      const existing = gabung.get(key);
      gabung.set(key, {
        key,
        idSumber: String(d.idSumber || existing?.idSumber || key),
        sumberKoleksi:
          d.sumberKoleksi === "bank_soal" ? "bank_soal" : "modul_ajar",
        kategori: d.kategori === "asesmen" ? "asesmen" : "bahan_ajar",
        judul: String(d.judul || existing?.judul || "Dokumen Arsip"),
        tipe: String(d.tipe || existing?.tipe || "Dokumen"),
        mapel: String(d.mapel || existing?.mapel || ""),
        kelas: String(d.kelas || d.fase || existing?.kelas || ""),
        guruId,
        namaGuru:
          String(d.namaGuru || "") || petaGuru.get(guruId) || existing?.namaGuru || "Guru",
        konten: String(d.konten || existing?.konten || ""),
        kontenHtml: String(d.kontenHtml || existing?.kontenHtml || ""),
        soal: Array.isArray(d.soal) ? d.soal : existing?.soal || [],
        dihapusGuru: Boolean(d.dihapusGuru) || !masihAktif,
        waktuMs:
          ambilMs(d.diperbaruiPada) || ambilMs(d.dihapusPada) || existing?.waktuMs || 0,
      });
    });

    return Array.from(gabung.values()).sort((a, b) => b.waktuMs - a.waktuMs);
  }, [arsipMaster, modulAktif, bankAktif, petaGuru]);

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaDokumen.filter((d) => {
      if (filter === "bahan_ajar" && d.kategori !== "bahan_ajar") return false;
      if (filter === "asesmen" && d.kategori !== "asesmen") return false;
      if (filter === "dihapus" && !d.dihapusGuru) return false;
      if (q) {
        const cocok =
          d.judul.toLowerCase().includes(q) ||
          d.tipe.toLowerCase().includes(q) ||
          d.mapel.toLowerCase().includes(q) ||
          d.namaGuru.toLowerCase().includes(q);
        if (!cocok) return false;
      }
      return true;
    });
  }, [semuaDokumen, cari, filter]);

  const hitungBahanAjar = semuaDokumen.filter((d) => d.kategori === "bahan_ajar").length;
  const hitungAsesmen = semuaDokumen.filter((d) => d.kategori === "asesmen").length;
  const hitungDihapus = semuaDokumen.filter((d) => d.dihapusGuru).length;

  const salinIsi = async (dok: ItemMasterDokumen) => {
    const teks =
      dok.konten ||
      dok.soal
        .map((s, i) => `${i + 1}. ${s.pertanyaan || ""}\nKunci: ${s.kunci || "-"}`)
        .join("\n\n");
    try {
      await navigator.clipboard.writeText(teks);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1800);
    } catch {
      /* abaikan */
    }
  };

  return (
    <main className="max-w-[1160px] mx-auto space-y-6 pb-6">
      {/* Header */}
      <header className="border-b-[2px] border-[#15171C] pb-5">
        <WordmarkLjk sublabel="ARSIP PERMANEN HASIL GENERATE" />
        <h1 className="mt-2 font-ljk-sans font-extrabold text-[26px] sm:text-[30px] leading-tight tracking-[-0.03em] text-[#15171C]">
          Master Data Dokumen &amp; Soal
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--muted)]">
          Seluruh bahan ajar dan soal asesmen yang pernah dihasilkan guru tersimpan permanen di
          sini, meskipun guru sudah menghapusnya dari dashboard masing-masing.
        </p>
      </header>

      {/* Ringkasan 4 Angka */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4 sm:p-5">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
            TOTAL DOKUMEN
          </div>
          <div className="mt-2 font-ljk-mono text-[30px] font-semibold leading-none text-[#15171C]">
            {semuaDokumen.length}
          </div>
        </div>
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4 sm:p-5">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--map-ajar)]">
            BAHAN AJAR
          </div>
          <div className="mt-2 font-ljk-mono text-[30px] font-semibold leading-none text-[#15171C]">
            {hitungBahanAjar}
          </div>
        </div>
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4 sm:p-5">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--map-kisi)]">
            SOAL ASESMEN
          </div>
          <div className="mt-2 font-ljk-mono text-[30px] font-semibold leading-none text-[#15171C]">
            {hitungAsesmen}
          </div>
        </div>
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4 sm:p-5">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            DIHAPUS GURU (ARSIP)
          </div>
          <div className="mt-2 font-ljk-mono text-[30px] font-semibold leading-none text-[var(--ljk-ink)]">
            {hitungDihapus}
          </div>
        </div>
      </section>

      {/* Filter & Pencarian */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "semua", label: "Semua", n: semuaDokumen.length },
              { id: "bahan_ajar", label: "Bahan Ajar", n: hitungBahanAjar },
              { id: "asesmen", label: "Soal Asesmen", n: hitungAsesmen },
              { id: "dihapus", label: "Dihapus Guru", n: hitungDihapus },
            ] as Array<{ id: FilterKategori; label: string; n: number }>
          ).map((t) => {
            const aktif = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 min-h-[38px] rounded-[6px] border text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                  aktif
                    ? "bg-[#15171C] border-[#15171C] text-[var(--paper)]"
                    : "bg-[var(--sheet)] border-[var(--rule)] text-[var(--muted)] hover:text-[#15171C]"
                }`}
              >
                {t.label} <span className="font-ljk-mono text-[11px] opacity-80 ml-0.5">{t.n}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-[280px]">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
          />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari judul, mapel, guru..."
            className="ljk-input pl-10 min-h-[42px]"
          />
        </div>
      </div>

      {/* Tabel Arsip Dokumen */}
      <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-x-auto">
        {memuat ? (
          <div className="p-8 text-center text-[13.5px] text-[var(--muted)]">
            Memuat arsip master dokumen...
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[13.5px]">
            <thead>
              <tr className="border-b border-[var(--rule)] bg-[var(--paper)]/55 font-ljk-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
                <th className="py-3 px-4 w-12">No.</th>
                <th className="py-3 px-3">Judul &amp; Jenis</th>
                <th className="py-3 px-3">Mapel / Kelas</th>
                <th className="py-3 px-3">Guru Penyusun</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Isi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule)]">
              {tersaring.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[var(--muted)]">
                    Belum ada dokumen yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                tersaring.map((dok, idx) => (
                  <tr key={dok.key} className="hover:bg-[var(--paper)]/35">
                    <td className="py-3 px-4 font-ljk-mono text-[12px] text-[var(--muted)]">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-[#15171C] max-w-[320px] truncate">
                        {dok.judul}
                      </div>
                      <div className="font-ljk-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--muted)] mt-0.5">
                        {dok.kategori === "asesmen" ? "ASESMEN" : "BAHAN AJAR"} · {dok.tipe}
                        {dok.soal.length > 0 ? ` · ${dok.soal.length} SOAL` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[13px] text-[var(--muted)]">
                      <div className="text-[#15171C] font-medium">{dok.mapel || "—"}</div>
                      <div className="text-[12px]">{dok.kelas || "—"}</div>
                    </td>
                    <td className="py-3 px-3 text-[13px] text-[#15171C]">{dok.namaGuru}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-ljk-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border whitespace-nowrap ${
                          dok.dihapusGuru
                            ? "border-[var(--ljk-line)] text-[var(--ljk-ink)]"
                            : "border-[var(--link)] text-[var(--link)] bg-[var(--ok-bg)]/45"
                        }`}
                      >
                        {dok.dihapusGuru ? "ARSIP (DIHAPUS GURU)" : "AKTIF DI GURU"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setDokumenBuka(dok);
                          setTersalin(false);
                        }}
                        className="px-3 py-1.5 rounded-[6px] border border-[var(--rule)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                      >
                        <Eye size={13} />
                        <span>Lihat</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Pratinjau Isi Dokumen */}
      {dokumenBuka && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setDokumenBuka(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[780px] max-h-[86dvh] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--rule)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                  {dokumenBuka.tipe} · {dokumenBuka.namaGuru}
                  {dokumenBuka.dihapusGuru ? " · DIHAPUS GURU (ARSIP)" : ""}
                </div>
                <h2 className="mt-0.5 font-bold text-[18px] text-[#15171C] truncate">
                  {dokumenBuka.judul}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void salinIsi(dokumenBuka)}
                  className="px-3 py-1.5 rounded-[6px] border border-[var(--rule)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                >
                  {tersalin ? <Check size={13} /> : <Copy size={13} />}
                  <span>{tersalin ? "Tersalin" : "Salin teks"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDokumenBuka(null)}
                  className="p-1.5 text-[var(--muted)] hover:text-[#15171C]"
                  aria-label="Tutup pratinjau"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto custom-scrollbar space-y-4 text-[14px] leading-relaxed text-[#15171C]">
              {dokumenBuka.soal.length > 0 ? (
                dokumenBuka.soal.map((s, i) => (
                  <div
                    key={s.id || i}
                    className="p-4 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)]/40 space-y-2"
                  >
                    <div className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">
                      SOAL {i + 1} · {(s.tipe || "PG").toUpperCase()}
                    </div>
                    <div
                      className="[&_svg]:max-w-full"
                      dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan || "") }}
                    />
                    {Array.isArray(s.opsi) && s.opsi.length > 0 && (
                      <ul className="pl-4 space-y-1 text-[13.5px]">
                        {s.opsi.map((op) => (
                          <li key={op.id}>
                            <strong>{op.id}.</strong> {op.teks}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="font-ljk-mono text-[12px] text-[var(--ok-fg)]">
                      KUNCI: {s.kunci || "—"}
                    </div>
                  </div>
                ))
              ) : dokumenBuka.kontenHtml ? (
                <div
                  className="prose prose-sm max-w-none"
                  dangerouslySetInnerHTML={{ __html: dokumenBuka.kontenHtml }}
                />
              ) : (
                <pre className="whitespace-pre-wrap font-ljk-sans text-[14px] leading-relaxed">
                  {dokumenBuka.konten || "(Konten dokumen kosong)"}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
