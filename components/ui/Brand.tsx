"use client";

import { useState } from "react";

export type BrandUkuran = "sm" | "md" | "lg";

type BrandProps = {
  ukuran?: BrandUkuran;
  sublabel?: string;
  terang?: boolean;
  className?: string;
};

const UKURAN_CONFIG: Record<
  BrandUkuran,
  { tinggiLogo: string; teksUtama: string; teksSub: string; jarak: string }
> = {
  sm: {
    tinggiLogo: "h-[30px]",
    teksUtama: "text-[17px]",
    teksSub: "text-[13px]",
    jarak: "gap-2.5",
  },
  md: {
    tinggiLogo: "h-[34px]",
    teksUtama: "text-[19px]",
    teksSub: "text-[13px]",
    jarak: "gap-3",
  },
  lg: {
    tinggiLogo: "h-[36px]",
    teksUtama: "text-[21px]",
    teksSub: "text-[14px]",
    jarak: "gap-3",
  },
};

export function Brand({
  ukuran = "md",
  sublabel,
  terang = false,
  className = "",
}: BrandProps) {
  const [srcLogo, setSrcLogo] = useState("/logo-mark.png");
  const cfg = UKURAN_CONFIG[ukuran];

  return (
    <span className={`inline-flex items-center select-none ${cfg.jarak} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={srcLogo}
        alt="Logo HARC-AI Mahatma Academy"
        onError={() => {
          if (srcLogo !== "/logo.png") setSrcLogo("/logo.png");
        }}
        className={`${cfg.tinggiLogo} w-auto object-contain shrink-0`}
      />
      <span className="flex flex-col leading-tight min-w-0">
        <span className="inline-flex items-center gap-2">
          <span
            className={`font-extrabold tracking-[-0.025em] leading-none ${cfg.teksUtama} ${
              terang ? "text-white" : "text-ink"
            }`}
          >
            HARC-AI
          </span>
          {sublabel && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold leading-none ${
                terang
                  ? "bg-white/15 text-white"
                  : "bg-mint text-brand"
              }`}
            >
              {sublabel}
            </span>
          )}
        </span>
        <span
          className={`font-semibold leading-tight mt-0.5 ${cfg.teksSub} ${
            terang ? "text-white/80" : "text-text-2"
          }`}
        >
          Mahatma Academy
        </span>
      </span>
    </span>
  );
}

export default Brand;
