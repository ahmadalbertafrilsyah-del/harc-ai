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

/** Medali logo sederhana tanpa gradien untuk loading & overlay proses. */
function MedaliLogoAnimasi({ ukuran = "md" }: { ukuran?: "sm" | "md" | "lg" }) {
  const dim = {
    sm: { box: "w-16 h-16", medali: "w-12 h-12 p-1" },
    md: { box: "w-24 h-24", medali: "w-16 h-16 p-1.5" },
    lg: { box: "w-28 h-28", medali: "w-20 h-20 p-2" },
  }[ukuran];

  return (
    <div className={`relative ${dim.box} flex items-center justify-center select-none`}>
      <span
        className="absolute inset-0 rounded-full border border-line border-t-primary harc-orbit-slow"
        aria-hidden="true"
      />
      <span
        className={`relative ${dim.medali} rounded-[22px] bg-bg border border-line/80 flex items-center justify-center overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="HARC-AI"
          loading="eager"
          decoding="sync"
          className="w-full h-full object-contain scale-[1.06]"
        />
      </span>
    </div>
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
      className={`w-full min-h-[65dvh] flex flex-col items-center justify-center px-4 text-center ${className}`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <MedaliLogoAnimasi ukuran="md" />
      <p className="mt-5 text-[16px] font-bold text-ink tracking-tight">{label}</p>
      {subLabel && (
        <p className="text-[14px] text-text-2 mt-1 max-w-xs">{subLabel}</p>
      )}
      <div
        className="mt-4 w-36 h-1.5 rounded-full bg-line overflow-hidden relative"
        aria-hidden="true"
      >
        <span className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary harc-shimmer" />
      </div>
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
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-bg/95 px-6 text-center">
      <MedaliLogoAnimasi ukuran="md" />
      <p className="mt-5 font-bold text-ink text-[16px]">{judul}</p>
      {keterangan && (
        <p className="text-[14px] text-text-2 mt-1.5 max-w-sm leading-relaxed">
          {keterangan}
        </p>
      )}
      {persen !== null ? (
        <div className="w-52 h-2 rounded-full bg-line overflow-hidden mt-4">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${persen}%` }}
          />
        </div>
      ) : (
        <div
          className="mt-4 w-40 h-2 rounded-full bg-line overflow-hidden relative"
          aria-hidden="true"
        >
          <span className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary harc-shimmer" />
        </div>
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
