"use client";

import { useEffect, useRef } from "react";
import { ArrowBigDown, ArrowBigUp } from "lucide-react";
import { mulaiPermainan, type KendaliPermainan } from "@/lib/permainanOffline";

/** Kanvas "Pelari Ilmu" beserta tombol sentuh untuk HP. */
export default function PermainanOffline({ dijeda = false }: { dijeda?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const kendaliRef = useRef<KendaliPermainan | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const kendali = mulaiPermainan(canvasRef.current);
    kendaliRef.current = kendali;
    return () => {
      kendali.hentikan();
      kendaliRef.current = null;
    };
  }, []);

  useEffect(() => {
    kendaliRef.current?.jeda(dijeda);
  }, [dijeda]);

  return (
    <div className="w-full">
      <canvas
        ref={canvasRef}
        className="block w-full h-[210px] sm:h-[240px] rounded-2xl border border-line bg-[#FBFAF5] cursor-pointer select-none"
        aria-label="Permainan Pelari Ilmu. Tekan spasi atau ketuk untuk melompat, panah bawah untuk menunduk."
        role="img"
      />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:hidden">
        <button
          type="button"
          className="h-12 rounded-xl border border-line bg-bg font-bold text-ink flex items-center justify-center gap-1.5 active:scale-95 transition"
          onPointerDown={(e) => {
            e.preventDefault();
            kendaliRef.current?.tunduk(true);
          }}
          onPointerUp={() => kendaliRef.current?.tunduk(false)}
          onPointerLeave={() => kendaliRef.current?.tunduk(false)}
        >
          <ArrowBigDown size={20} /> Tunduk
        </button>
        <button
          type="button"
          className="h-12 rounded-xl bg-primary text-white font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
          onPointerDown={(e) => {
            e.preventDefault();
            kendaliRef.current?.lompat();
          }}
        >
          <ArrowBigUp size={20} /> Lompat
        </button>
      </div>
      <p className="hidden sm:block mt-2 text-[12px] text-text-2 text-center">
        <kbd className="px-1.5 py-0.5 rounded border border-line bg-bg font-mono text-[11px]">Spasi</kbd> /{" "}
        <kbd className="px-1.5 py-0.5 rounded border border-line bg-bg font-mono text-[11px]">↑</kbd> lompat ·{" "}
        <kbd className="px-1.5 py-0.5 rounded border border-line bg-bg font-mono text-[11px]">↓</kbd> menunduk ·
        kumpulkan huruf untuk mengeja kata
      </p>
    </div>
  );
}
