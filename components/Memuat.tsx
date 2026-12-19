"use client";

import { Loader2 } from "lucide-react";

/** Lencana logo resmi dari /public/logo.png untuk header & sidebar. */
export function LogoBrand({
  size = 40,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-xl bg-bg p-0.5 border border-line shrink-0 overflow-hidden ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Logo Mahatma Academy HARC-AI"
        loading="eager"
        decoding="sync"
        className="w-full h-full object-contain scale-[1.06]"
      />
    </span>
  );
}

/**
 * Medali logo beranimasi untuk loading & overlay proses:
 * cincin gradien hijau-emas berputar, busur emas berlawanan arah, gelombang riak,
 * titik orbit, dan emblem yang "bernapas". Hormat pada prefers-reduced-motion.
 */
function MedaliLogoAnimasi({ ukuran = "md" }: { ukuran?: "sm" | "md" | "lg" }) {
  const px = { sm: 72, md: 112, lg: 136 }[ukuran];

  return (
    <div
      className="harc-loader relative flex items-center justify-center select-none"
      style={{ width: px, height: px }}
      aria-hidden="true"
    >
      {/* Gelombang riak */}
      <span className="harc-loader-riak" />
      <span className="harc-loader-riak" style={{ animationDelay: "1.1s" }} />

      {/* Cincin gradien utama */}
      <span className="harc-loader-cincin" />

      {/* Busur emas berlawanan arah */}
      <span className="harc-loader-busur" />

      {/* Titik orbit */}
      <span className="harc-loader-orbit">
        <span className="harc-loader-titik bg-gold text-gold" />
      </span>
      <span className="harc-loader-orbit harc-loader-orbit-balik">
        <span className="harc-loader-titik bg-primary text-primary" />
      </span>

      {/* Medali emblem */}
      <span className="harc-loader-medali">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/emblem-256.png"
          alt=""
          loading="eager"
          decoding="sync"
          className="w-full h-full object-contain scale-[1.08]"
        />
      </span>
    </div>
  );
}

/** Bilah progres tak tentu bergradien hijau-emas. */
function BilahMemuat({ lebar = "w-40" }: { lebar?: string }) {
  return (
    <div
      className={`mt-5 ${lebar} h-1.5 rounded-full bg-line overflow-hidden relative`}
      aria-hidden="true"
    >
      <span className="harc-loader-bilah" />
    </div>
  );
}

/** Label dengan tiga titik yang muncul bergantian. */
function LabelBerdenyut({ teks }: { teks: string }) {
  const dasar = teks.replace(/\.{2,}\s*$/, "");
  const adaTitik = dasar !== teks;
  return (
    <span className="harc-loader-label">
      {dasar}
      {adaTitik && (
        <span className="harc-loader-titik-teks">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      )}
    </span>
  );
}

/** Spinner kecil sebaris dengan label opsional. */
export function Spinner({
  label,
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 text-text-2 ${className}`}>
      <Loader2 size={16} className="animate-spin text-primary" />
      {label && <span className="text-[14px] font-semibold">{label}</span>}
    </span>
  );
}

/** Pemuatan satu halaman penuh dengan logo HARC-AI. */
export function MemuatHalaman({
  label = "Memuat...",
  subLabel,
  className = "",
}: {
  label?: string;
  subLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={`harc-loader-masuk w-full min-h-[65dvh] flex flex-col items-center justify-center px-4 text-center ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <MedaliLogoAnimasi ukuran="md" />
      <p className="mt-6 text-[16px] font-bold text-ink tracking-tight">
        <LabelBerdenyut teks={label} />
      </p>
      {subLabel && (
        <p className="text-[14px] text-text-2 mt-1 max-w-xs">{subLabel}</p>
      )}
      <BilahMemuat lebar="w-36" />
    </div>
  );
}

/** Baris-baris kerangka konten. */
export function Kerangka({
  baris = 3,
  className = "",
}: {
  baris?: number;
  className?: string;
}) {
  return (
    <div
      className={`animate-pulse space-y-2.5 ${className}`}
      role="status"
      aria-label="Memuat"
    >
      {Array.from({ length: baris }).map((_, i) => (
        <div
          key={i}
          className="h-3.5 rounded-full bg-line"
          style={{ width: `${90 - (i % 3) * 18}%` }}
        />
      ))}
    </div>
  );
}

/** Kartu kerangka untuk grid. */
export function KerangkaKartu({
  jumlah = 3,
  tinggi = 132,
}: {
  jumlah?: number;
  tinggi?: number;
}) {
  return (
    <>
      {Array.from({ length: jumlah }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl bg-line/70 animate-pulse"
          style={{ height: tinggi }}
        />
      ))}
    </>
  );
}

/** Overlay proses di atas kanvas dokumen. */
export function OverlayProses({
  judul,
  keterangan,
  progres,
}: {
  judul: string;
  keterangan?: string;
  progres?: { selesai: number; total: number } | null;
}) {
  const persen =
    progres && progres.total > 0
      ? Math.round((progres.selesai / progres.total) * 100)
      : null;
  return (
    <div className="harc-loader-masuk absolute inset-0 z-10 flex flex-col items-center justify-center bg-bg/95 backdrop-blur-sm px-6 text-center">
      <MedaliLogoAnimasi ukuran="md" />
      <p className="mt-6 font-bold text-ink text-[16px]">
        <LabelBerdenyut teks={judul} />
      </p>
      {keterangan && (
        <p className="text-[14px] text-text-2 mt-1.5 max-w-sm leading-relaxed">
          {keterangan}
        </p>
      )}
      {persen !== null ? (
        <div className="mt-5 w-52">
          <div className="h-2 rounded-full bg-line overflow-hidden">
            <div
              className="harc-loader-progres h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${persen}%` }}
            />
          </div>
          <p className="mt-1.5 text-[12px] font-bold text-primary tabular-nums">{persen}%</p>
        </div>
      ) : (
        <BilahMemuat lebar="w-40" />
      )}
    </div>
  );
}

/** Tiga titik "sedang mengetik". */
export function TitikMengetik({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex gap-1.5 items-center ${className}`}
      aria-label="Asisten sedang mengetik"
    >
      {[0, 0.2, 0.4].map((d) => (
        <span
          key={d}
          className="w-1.5 h-1.5 bg-text-2 rounded-full animate-bounce"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
    </span>
  );
}
