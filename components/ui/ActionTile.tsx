"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export type ActionTileWarna = "hijau" | "biru" | "oranye" | "ungu" | "emas";

type ActionTileProps = {
  judul: string;
  keterangan?: string;
  ikon: ReactNode;
  warna?: ActionTileWarna;
  href?: string;
  onClick?: () => void;
  tampilPanah?: boolean;
  className?: string;
};

const WARNA_IKON: Record<ActionTileWarna, string> = {
  hijau: "bg-mint text-brand",
  biru: "bg-role-blue-bg text-role-blue-ink",
  oranye: "bg-role-orange-bg text-role-orange-ink",
  ungu: "bg-role-purple-bg text-role-purple-ink",
  emas: "bg-gold-soft text-gold-ink",
};

export function ActionTile({
  judul,
  keterangan,
  ikon,
  warna = "hijau",
  href,
  onClick,
  tampilPanah = false,
  className = "",
}: ActionTileProps) {
  const baseClass = `group rounded-[22px] border border-line/80 bg-bg shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)] p-4 sm:p-5 text-left transition-[transform,border-color,background-color] duration-150 hover:[transform:translateY(-2px)] hover:border-primary/50 ui-focus flex flex-col sm:flex-row lg:flex-col items-start gap-3 sm:gap-3.5 cursor-pointer ${className}`;

  const isi = (
    <>
      <div
        className={`w-12 h-12 rounded-[14px] flex items-center justify-center shrink-0 ${WARNA_IKON[warna]}`}
      >
        {ikon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[16px] sm:text-[17px] font-extrabold text-ink leading-snug group-hover:text-brand transition-colors">
          {judul}
        </div>
        {keterangan && (
          <p className="mt-1 text-[14px] text-text-2 leading-snug">{keterangan}</p>
        )}
      </div>
      {tampilPanah && (
        <ChevronRight
          size={20}
          strokeWidth={2.2}
          className="text-text-2 group-hover:text-brand shrink-0 self-center hidden sm:block lg:hidden"
        />
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={baseClass}>
        {isi}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} className={baseClass}>
      {isi}
    </button>
  );
}

export default ActionTile;
