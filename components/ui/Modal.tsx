"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

type ModalUkuran = "sm" | "md" | "lg" | "xl";

type ModalProps = {
  terbuka: boolean;
  onTutup: () => void;
  judul?: string;
  deskripsi?: string;
  ukuran?: ModalUkuran;
  tampilTutup?: boolean;
  footer?: ReactNode;
  children: ReactNode;
};

const UKURAN_CLASSES: Record<ModalUkuran, string> = {
  sm: "max-w-[440px]",
  md: "max-w-[580px]",
  lg: "max-w-[780px]",
  xl: "max-w-[1020px]",
};

export function Modal({
  terbuka,
  onTutup,
  judul,
  deskripsi,
  ukuran = "md",
  tampilTutup = true,
  footer,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!terbuka) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onTutup();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [terbuka, onTutup]);

  if (!terbuka) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={judul || "Dialog"}
      onClick={onTutup}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${UKURAN_CLASSES[ukuran]} max-h-[90dvh] bg-bg border border-line/80 rounded-[26px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] flex flex-col overflow-hidden`}
      >
        {(judul || tampilTutup) && (
          <div className="px-5 sm:px-6 py-4 border-b border-line flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0">
              {judul && (
                <h2 className="text-[20px] font-extrabold text-ink leading-snug tracking-[-0.02em]">
                  {judul}
                </h2>
              )}
              {deskripsi && (
                <p className="mt-1 text-[14px] text-text-2 leading-relaxed">{deskripsi}</p>
              )}
            </div>
            {tampilTutup && (
              <button
                type="button"
                onClick={onTutup}
                aria-label="Tutup jendela"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-[12px] inline-flex items-center justify-center text-text-2 hover:bg-bg-soft hover:text-ink transition-colors ui-focus shrink-0 cursor-pointer"
              >
                <X size={22} strokeWidth={2.2} />
              </button>
            )}
          </div>
        )}

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0">{children}</div>

        {footer && (
          <div className="px-5 sm:px-6 py-4 border-t border-line bg-bg-soft flex flex-wrap items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default Modal;
