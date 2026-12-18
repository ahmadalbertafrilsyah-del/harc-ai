"use client";

import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

type SheetProps = {
  terbuka: boolean;
  onTutup: () => void;
  judul?: string;
  children: ReactNode;
};

export function Sheet({ terbuka, onTutup, judul, children }: SheetProps) {
  const kurangiGerak = useReducedMotion();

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

  return (
    <AnimatePresence>
      {terbuka && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: kurangiGerak ? 0.01 : 0.18 }}
          className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-end justify-center lg:justify-start lg:p-3"
          role="dialog"
          aria-modal="true"
          aria-label={judul || "Lembar menu"}
          onClick={onTutup}
        >
          <motion.div
            initial={kurangiGerak ? { y: 0 } : { y: "100%" }}
            animate={{ y: 0 }}
            exit={kurangiGerak ? { y: 0 } : { y: "100%" }}
            transition={{ duration: kurangiGerak ? 0.01 : 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[600px] lg:max-w-[380px] max-h-[85dvh] lg:max-h-[calc(100dvh-24px)] bg-bg rounded-t-[26px] lg:rounded-[26px] border-t border-x lg:border border-line flex flex-col overflow-hidden pb-safe lg:pb-0 lg:shadow-xl"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0 lg:hidden" aria-hidden="true">
              <span className="w-10 h-1.5 rounded-full bg-line-strong" />
            </div>

            <div className="px-5 py-3 border-b border-line flex items-center justify-between gap-3 shrink-0">
              <h2 className="text-[18px] font-extrabold text-ink truncate">
                {judul || "Menu"}
              </h2>
              <button
                type="button"
                onClick={onTutup}
                aria-label="Tutup lembar"
                className="min-w-[44px] min-h-[44px] -mr-2 rounded-[12px] inline-flex items-center justify-center text-text-2 hover:bg-bg-soft hover:text-ink transition-colors ui-focus cursor-pointer"
              >
                <X size={22} strokeWidth={2.2} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto flex-1 min-h-0">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default Sheet;
