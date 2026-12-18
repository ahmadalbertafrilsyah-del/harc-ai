"use client";

import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSlotHeader } from "@/components/layout/SlotHeader";

type PageHeaderProps = {
  judul: string;
  deskripsi?: ReactNode;
  aksi?: ReactNode;
  className?: string;
  /** Tampilkan aksi juga di HP (di bawah header). Matikan bila halaman punya versi HP sendiri. */
  aksiHp?: boolean;
};

export function PageHeader({ judul, deskripsi, aksi, className = "", aksiHp = true }: PageHeaderProps) {
  const slot = useSlotHeader();
  const daftar = slot?.daftar;

  useEffect(() => {
    if (daftar) return daftar();
  }, [daftar]);

  // Di dalam dasbor: judul & aksi tampil di header atas.
  if (slot?.elJudul) {
    return (
      <>
        {createPortal(
          <div className="min-w-0">
            <h1 className="text-[18px] md:text-[21px] lg:text-[23px] font-extrabold text-ink leading-tight tracking-[-0.02em] truncate">
              {judul}
            </h1>
            {deskripsi && (
              <p className="hidden sm:block mt-0.5 text-[13px] lg:text-[14px] text-text-2 truncate">
                {deskripsi}
              </p>
            )}
          </div>,
          slot.elJudul
        )}
        {aksi && slot.elAksi && createPortal(aksi, slot.elAksi)}
        {aksi && aksiHp && (
          <div className={`md:hidden flex items-center gap-2.5 flex-wrap ${className}`}>{aksi}</div>
        )}
      </>
    );
  }

  return (
    <header
      className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1 ${className}`}
    >
      <div className="min-w-0">
        <h1 className="text-[26px] md:text-[32px] lg:text-[34px] font-extrabold text-ink leading-[1.15] tracking-[-0.025em]">
          {judul}
        </h1>
        {deskripsi && (
          <p className="mt-1.5 text-[16px] text-text-2 leading-relaxed">{deskripsi}</p>
        )}
      </div>
      {aksi && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{aksi}</div>}
    </header>
  );
}

export default PageHeader;
