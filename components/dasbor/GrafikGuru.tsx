"use client";

import { useState, type ReactNode } from "react";

/* ==========================================================================
   Komponen grafik ringan untuk beranda dasbor (HTML/CSS biasa, tanpa pustaka).
   - Satu warna (hijau merek) untuk ukuran; penekanan lewat kontras, bukan warna acak.
   - Setiap grafik punya tabel tersembunyi untuk pembaca layar.
   ========================================================================== */

export function KartuGrafik({
  judul,
  keterangan,
  aksi,
  className = "",
  children,
}: {
  judul: string;
  keterangan?: string;
  aksi?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`rounded-[22px] border border-line/80 bg-bg p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)] ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-[17px] font-extrabold text-ink leading-snug">{judul}</h2>
          {keterangan && <p className="mt-0.5 text-[13.5px] text-text-2 leading-snug">{keterangan}</p>}
        </div>
        {aksi && <div className="shrink-0">{aksi}</div>}
      </div>
      {children}
    </section>
  );
}

export function KartuStat({
  label,
  nilai,
  satuan,
  keterangan,
  ikon,
  mint = false,
}: {
  label: string;
  nilai: string | number;
  satuan?: string;
  keterangan?: string;
  ikon: ReactNode;
  mint?: boolean;
}) {
  return (
    <div
      className={`rounded-[22px] border p-4 sm:p-5 flex flex-col justify-between gap-3 min-h-[128px] shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)] ${
        mint ? "border-primary/25 bg-mint" : "border-line/80 bg-bg"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13.5px] font-bold text-text-2">{label}</span>
        <span className="w-9 h-9 rounded-[12px] bg-mint text-brand flex items-center justify-center shrink-0">
          {ikon}
        </span>
      </div>
      <div>
        <div className="flex items-baseline gap-1.5">
          <span className="tabular-angka text-[34px] sm:text-[38px] font-extrabold text-ink leading-none tracking-[-0.03em]">
            {nilai}
          </span>
          {satuan && <span className="text-[14px] font-bold text-text-2">{satuan}</span>}
        </div>
        {keterangan && <p className="mt-1.5 text-[13px] text-text-2 leading-snug">{keterangan}</p>}
      </div>
    </div>
  );
}

export function KosongGrafik({ pesan }: { pesan: string }) {
  return (
    <div className="rounded-[16px] border border-dashed border-line-strong bg-bg-soft/60 px-4 py-10 text-center text-[14px] text-text-2 leading-relaxed">
      {pesan}
    </div>
  );
}

/* ---------------------------- Kolom per minggu ---------------------------- */

export type TitikMingguan = { label: string; jumlah: number; rentang: string };

export function GrafikMingguan({
  data,
  satuan = "dokumen",
}: {
  data: TitikMingguan[];
  satuan?: string;
}) {
  const [aktif, setAktif] = useState<number | null>(null);
  const maks = Math.max(1, ...data.map((d) => d.jumlah));
  // sumbu dibulatkan ke atas agar garis bantu berupa bilangan bulat
  const puncak = maks <= 4 ? 4 : Math.ceil(maks / 4) * 4;
  const garisUnik = Array.from(new Set([puncak, Math.round(puncak / 2), 0]));
  const terakhir = data.length - 1;

  return (
    <div>
      <div className="flex gap-3">
        {/* sumbu Y */}
        <div className="flex flex-col justify-between h-[180px] pb-0 text-[12px] font-semibold text-text-2 tabular-angka text-right w-6 shrink-0" aria-hidden="true">
          {garisUnik.map((v) => (
            <span key={v} className="leading-none -translate-y-[1px]">
              {v}
            </span>
          ))}
        </div>

        <div className="relative flex-1 min-w-0">
          {/* garis bantu */}
          <div className="absolute inset-x-0 top-0 h-[180px] flex flex-col justify-between pointer-events-none" aria-hidden="true">
            {garisUnik.map((v) => (
              <div key={v} className="border-t border-line" />
            ))}
          </div>

          {/* kolom */}
          <div className="relative h-[180px] flex items-end gap-2 sm:gap-3" onMouseLeave={() => setAktif(null)}>
            {data.map((d, i) => {
              const tinggi = d.jumlah === 0 ? 0 : Math.max(6, (d.jumlah / puncak) * 180);
              const sorot = i === aktif;
              const sekarang = i === terakhir;
              return (
                <div
                  key={i}
                  className="relative flex-1 h-full flex items-end justify-center cursor-default"
                  onMouseEnter={() => setAktif(i)}
                  onFocus={() => setAktif(i)}
                  onBlur={() => setAktif(null)}
                  tabIndex={0}
                  aria-label={`${d.rentang}: ${d.jumlah} ${satuan}`}
                >
                  {/* area sentuh seluruh tinggi kolom */}
                  <span
                    className={`block w-full max-w-[34px] rounded-t-[6px] transition-[background-color,opacity] duration-150 ${
                      sekarang || sorot ? "bg-primary" : "bg-primary/45"
                    }`}
                    style={{ height: tinggi }}
                  />
                  {(sekarang || sorot) && d.jumlah > 0 && (
                    <span
                      className="absolute left-1/2 -translate-x-1/2 text-[12.5px] font-extrabold text-ink tabular-angka whitespace-nowrap"
                      style={{ bottom: tinggi + 4 }}
                    >
                      {d.jumlah}
                    </span>
                  )}
                  {sorot && (
                    <div
                      role="tooltip"
                      className={`absolute z-10 px-3 py-2 rounded-[12px] bg-ink text-white text-[12.5px] leading-snug shadow-lg whitespace-nowrap pointer-events-none ${
                        i < 2 ? "left-0" : i > data.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                      style={{ bottom: tinggi + 26 }}
                    >
                      <span className="block font-bold">{d.rentang}</span>
                      <span className="block tabular-angka">
                        {d.jumlah} {satuan}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* sumbu X */}
          <div className="flex gap-2 sm:gap-3 mt-2" aria-hidden="true">
            {data.map((d, i) => (
              <span
                key={i}
                className={`flex-1 text-center text-[11.5px] sm:text-[12px] leading-tight ${
                  i === terakhir ? "font-extrabold text-ink" : "font-semibold text-text-2"
                }`}
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>Jumlah {satuan} per minggu</caption>
        <thead>
          <tr>
            <th>Minggu</th>
            <th>Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <td>{d.rentang}</td>
              <td>{d.jumlah}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------- Batang mendatar peringkat ------------------------ */

export type BatangItem = { nama: string; nilai: number; catatan?: string };

export function BatangMendatar({
  data,
  maks = 100,
  satuan = "",
}: {
  data: BatangItem[];
  maks?: number;
  satuan?: string;
}) {
  return (
    <div>
      <ul className="space-y-3.5">
        {data.map((d, i) => (
          <li key={d.nama + i} className="group">
            <div className="flex items-baseline justify-between gap-3 mb-1.5">
              <span className="text-[14px] font-bold text-ink truncate">{d.nama}</span>
              <span className="tabular-angka text-[14px] font-extrabold text-ink shrink-0">
                {d.nilai}
                {satuan}
              </span>
            </div>
            <div className="h-[10px] rounded-full bg-mint overflow-hidden">
              <div
                className="h-full rounded-r-full bg-primary transition-[width] duration-500"
                style={{ width: `${Math.max(2, Math.min(100, (d.nilai / maks) * 100))}%` }}
              />
            </div>
            {d.catatan && <p className="mt-1 text-[12.5px] text-text-2">{d.catatan}</p>}
          </li>
        ))}
      </ul>
      <table className="sr-only">
        <thead>
          <tr>
            <th>Nama</th>
            <th>Nilai</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}>
              <td>{d.nama}</td>
              <td>{d.nilai}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------- Bilah bersegmen ---------------------------- */

export type SegmenItem = { label: string; jumlah: number; warna: string; ikon?: ReactNode; ket?: string };

export function BilahSegmen({ bagian }: { bagian: SegmenItem[] }) {
  const total = bagian.reduce((a, b) => a + b.jumlah, 0);
  const [aktif, setAktif] = useState<number | null>(null);

  return (
    <div>
      <div className="flex h-[14px] gap-[2px] rounded-full overflow-hidden" role="img" aria-label={bagian.map((b) => `${b.label} ${b.jumlah}`).join(", ")}>
        {bagian.map((b, i) =>
          b.jumlah > 0 ? (
            <span
              key={b.label}
              onMouseEnter={() => setAktif(i)}
              onMouseLeave={() => setAktif(null)}
              className="h-full transition-opacity"
              style={{
                width: `${(b.jumlah / Math.max(1, total)) * 100}%`,
                background: b.warna,
                opacity: aktif === null || aktif === i ? 1 : 0.45,
              }}
            />
          ) : null
        )}
      </div>

      <ul className="mt-5 space-y-3">
        {bagian.map((b, i) => {
          const persen = total > 0 ? Math.round((b.jumlah / total) * 100) : 0;
          return (
            <li
              key={b.label}
              onMouseEnter={() => setAktif(i)}
              onMouseLeave={() => setAktif(null)}
              className="flex items-center gap-3"
            >
              <span className="w-3 h-3 rounded-[4px] shrink-0" style={{ background: b.warna }} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-bold text-ink leading-snug">{b.label}</span>
                {b.ket && <span className="block text-[12.5px] text-text-2 leading-snug">{b.ket}</span>}
              </span>
              <span className="tabular-angka text-[15px] font-extrabold text-ink">{b.jumlah}</span>
              <span className="tabular-angka text-[13px] font-semibold text-text-2 w-10 text-right">{persen}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
