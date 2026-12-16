"use client";

import { Loader2 } from "lucide-react";

export default function ModalKonfirmasi({
  terbuka,
  totalSoal,
  terisi,
  ragu,
  sedangKumpul,
  onBatal,
  onKumpul,
}: {
  terbuka: boolean;
  totalSoal: number;
  terisi: number;
  ragu: number;
  sedangKumpul: boolean;
  onBatal: () => void;
  onKumpul: () => void;
}) {
  if (!terbuka) return null;
  const kosong = Math.max(0, totalSoal - terisi);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi pengumpulan jawaban"
    >
      <div className="w-full max-w-[420px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6">
        <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
          KONFIRMASI KUMPUL
        </div>
        <h2 className="mt-1.5 font-ljk-sans font-extrabold text-[22px] leading-tight tracking-[-0.02em] text-[#15171C]">
          Kumpulkan lembar jawaban?
        </h2>
        <p className="mt-2 text-[14px] text-[var(--muted)] leading-relaxed">
          Setelah dikumpulkan, jawaban tidak dapat diubah lagi. Periksa ringkasan di bawah ini.
        </p>

        <div className="mt-5 grid grid-cols-3 border border-[var(--rule)] rounded-[6px] divide-x divide-[var(--rule)] bg-[var(--paper)]/50 text-center">
          <div className="py-3 px-2">
            <div className="font-ljk-mono text-[22px] font-semibold text-[#15171C]">
              {terisi}
            </div>
            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mt-0.5">
              Terisi
            </div>
          </div>
          <div className="py-3 px-2">
            <div className="font-ljk-mono text-[22px] font-semibold text-[#8A5200]">
              {ragu}
            </div>
            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mt-0.5">
              Ragu
            </div>
          </div>
          <div className="py-3 px-2">
            <div
              className={`font-ljk-mono text-[22px] font-semibold ${
                kosong > 0 ? "text-[var(--ljk-danger)]" : "text-[#15171C]"
              }`}
            >
              {kosong}
            </div>
            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mt-0.5">
              Kosong
            </div>
          </div>
        </div>

        {(kosong > 0 || ragu > 0) && (
          <p className="mt-3.5 text-[13px] text-[var(--ljk-danger)] leading-snug">
            Masih ada {kosong > 0 ? `${kosong} soal kosong` : ""}
            {kosong > 0 && ragu > 0 ? " dan " : ""}
            {ragu > 0 ? `${ragu} soal ditandai ragu` : ""}.
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={sedangKumpul}
            onClick={onBatal}
            className="ljk-btn-secondary px-4 min-h-[44px] text-[14px]"
          >
            Periksa lagi
          </button>
          <button
            type="button"
            disabled={sedangKumpul}
            onClick={onKumpul}
            className="ljk-btn-primary px-5 min-h-[44px] text-[14px] inline-flex items-center gap-2"
          >
            {sedangKumpul ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Mengumpulkan...</span>
              </>
            ) : (
              <span>Ya, kumpulkan</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
