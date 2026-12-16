"use client";

import { X } from "lucide-react";
import { soalKeHtml } from "@/lib/soal";
import { BacaanBergaris } from "@/components/ljk";

export type ItemWacana = {
  teks: string;
  nomor: number[];
};

export default function ModalWacana({
  terbuka,
  daftar,
  onTutup,
}: {
  terbuka: boolean;
  daftar: ItemWacana[];
  onTutup: () => void;
}) {
  if (!terbuka) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#15171C]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Jendela baca wacana"
    >
      <div className="w-full max-w-[680px] max-h-[85dvh] bg-[var(--paper)] border border-[var(--rule)] rounded-[6px] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-[var(--sheet)] border-b border-[var(--rule)] flex items-center justify-between gap-3">
          <div>
            <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
              JENDELA BACA
            </div>
            <h2 className="font-ljk-sans font-bold text-[16px] text-[#15171C]">
              Teks &amp; Wacana Ujian
            </h2>
          </div>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup jendela baca"
            className="p-2 rounded-[8px] border border-[var(--rule)] hover:border-[#15171C] text-[#15171C]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar">
          {daftar.map((w, idx) => {
            const rentang =
              w.nomor.length === 1
                ? `SOAL ${w.nomor[0]}`
                : `SOAL ${w.nomor[0]}–${w.nomor[w.nomor.length - 1]}`;
            return (
              <BacaanBergaris
                key={idx}
                label={`BACAAN ${idx + 1} · ${rentang}`}
                html={soalKeHtml(w.teks)}
              />
            );
          })}
        </div>

        <div className="px-5 py-3 bg-[var(--sheet)] border-t border-[var(--rule)] flex justify-end">
          <button
            type="button"
            onClick={onTutup}
            className="ljk-btn-primary px-5 min-h-[42px] text-[14px]"
          >
            Kembali ke soal
          </button>
        </div>
      </div>
    </div>
  );
}
