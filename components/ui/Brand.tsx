"use client";

export type BrandUkuran = "sm" | "md" | "lg";

type BrandProps = {
  ukuran?: BrandUkuran;
  sublabel?: string;
  terang?: boolean;
  className?: string;
};

const UKURAN_CONFIG: Record<
  BrandUkuran,
  { kotakLogo: string; teksUtama: string; teksSub: string; jarak: string }
> = {
  sm: {
    kotakLogo: "w-[50px] h-[32px]",
    teksUtama: "text-[16px] sm:text-[17px]",
    teksSub: "text-[11.5px] sm:text-[12.5px]",
    jarak: "gap-2",
  },
  md: {
    kotakLogo: "w-[58px] h-[36px]",
    teksUtama: "text-[18px] sm:text-[19px]",
    teksSub: "text-[12.5px] sm:text-[13px]",
    jarak: "gap-2.5",
  },
  lg: {
    kotakLogo: "w-[64px] h-[40px]",
    teksUtama: "text-[20px] sm:text-[21px]",
    teksSub: "text-[13px] sm:text-[14px]",
    jarak: "gap-3",
  },
};

export function Brand({
  ukuran = "md",
  sublabel,
  terang = false,
  className = "",
}: BrandProps) {
  const cfg = UKURAN_CONFIG[ukuran];

  return (
    <span
      className={`inline-flex items-center select-none min-w-0 max-w-full ${cfg.jarak} ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="HARC-AI"
        className={`${cfg.kotakLogo} object-cover shrink-0`}
      />
      <span className="flex flex-col leading-tight min-w-0">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className={`font-extrabold tracking-[-0.025em] leading-none whitespace-nowrap ${cfg.teksUtama} ${
              terang ? "text-white" : "text-ink"
            }`}
          >
            HARC-AI
          </span>
          {sublabel && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11.5px] font-bold leading-none whitespace-nowrap shrink-0 ${
                terang ? "bg-white/15 text-white" : "bg-mint text-brand"
              }`}
            >
              {sublabel}
            </span>
          )}
        </span>
        <span
          className={`font-semibold leading-tight mt-0.5 truncate ${cfg.teksSub} ${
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
