"use client";

import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastTipe = "sukses" | "galat" | "peringatan" | "info";

type ToastProps = {
  pesan: string;
  tipe?: ToastTipe;
  onTutup?: () => void;
  className?: string;
};

const GAYA_TOAST: Record<ToastTipe, { box: string; ikon: typeof Info }> = {
  sukses: { box: "bg-mint border-primary text-brand", ikon: CheckCircle2 },
  galat: { box: "bg-danger-bg border-danger text-danger", ikon: AlertCircle },
  peringatan: { box: "bg-warn-bg border-ragu-line text-warn-ink", ikon: AlertCircle },
  info: { box: "bg-bg border-line-strong text-ink", ikon: Info },
};

export function Toast({ pesan, tipe = "info", onTutup, className = "" }: ToastProps) {
  const cfg = GAYA_TOAST[tipe];
  const Ikon = cfg.ikon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-[14px] border-2 px-4 py-3.5 flex items-center gap-3 text-[15px] font-bold ${cfg.box} ${className}`}
    >
      <Ikon size={20} strokeWidth={2.2} className="shrink-0" />
      <span className="flex-1 leading-snug">{pesan}</span>
      {onTutup && (
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup pemberitahuan"
          className="min-w-[36px] min-h-[36px] -mr-1 rounded-[10px] inline-flex items-center justify-center hover:bg-black/5 transition-colors ui-focus cursor-pointer shrink-0"
        >
          <X size={18} strokeWidth={2.2} />
        </button>
      )}
    </div>
  );
}

export default Toast;
