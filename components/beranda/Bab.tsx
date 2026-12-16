"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import type { ItemLayanan } from "@/lib/konten/beranda";

function renderJudulBeraksen(judul: string, kataAksen: string | undefined, warnaVar: string) {
  if (!kataAksen || !judul.includes(kataAksen)) return judul;
  const idx = judul.indexOf(kataAksen);
  const sebelum = judul.slice(0, idx);
  const sesudah = judul.slice(idx + kataAksen.length);
  return (
    <>
      {sebelum}
      <span style={{ color: warnaVar }}>{kataAksen}</span>
      {sesudah}
    </>
  );
}

export default function Bab({
  layanan,
  demoDiKiri = false,
  renderDemo,
}: {
  layanan: ItemLayanan;
  demoDiKiri?: boolean;
  renderDemo: (putaran: number) => ReactNode;
}) {
  const [putaran, setPutaran] = useState(0);

  return (
    <section
      id={layanan.id}
      className="scroll-mt-[116px] md:scroll-mt-[84px] border-t border-[var(--rule)] py-12 sm:py-16 lg:py-20"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Kolom Teks */}
          <div
            className={`lg:col-span-5 space-y-5 ${
              demoDiKiri ? "lg:order-2" : "lg:order-1"
            }`}
          >
            <div className="inline-flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: layanan.warnaVar }}
              />
              <span
                className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.15em]"
                style={{ color: layanan.warnaVar }}
              >
                {layanan.labelBab}
              </span>
            </div>

            <h2 className="font-ljk-sans font-extrabold text-[30px] sm:text-[36px] lg:text-[40px] leading-[1.03] tracking-[-0.035em] text-[#15171C]">
              {renderJudulBeraksen(layanan.judul, layanan.kataAksen, layanan.warnaVar)}
            </h2>

            <p className="text-[15px] leading-[1.65] text-[var(--muted)]">
              {layanan.deskripsi}
            </p>

            <ul className="border-t border-[var(--rule)] divide-y divide-[var(--rule)]">
              {layanan.poin.map((teks, i) => (
                <li
                  key={i}
                  className="py-2.5 flex items-baseline gap-3 text-[13.5px] leading-snug text-[#15171C]"
                >
                  <span
                    className="font-ljk-mono text-[10.5px] font-semibold shrink-0"
                    style={{ color: layanan.warnaVar }}
                  >
                    0{i + 1}
                  </span>
                  <span>{teks}</span>
                </li>
              ))}
            </ul>

            <div className="pt-1 flex flex-wrap items-center gap-4">
              <Link
                href={layanan.tautanUtama.href}
                className="inline-flex items-center gap-1.5 text-[14.5px] font-bold text-[#15171C] hover:underline underline-offset-4 group min-h-[40px]"
              >
                <span>{layanan.tautanUtama.label}</span>
                <span
                  className="font-ljk-mono transition-transform duration-150 group-hover:translate-x-[3px]"
                  style={{ color: layanan.warnaVar }}
                >
                  →
                </span>
              </Link>

              {layanan.tautanSekunder && (
                <Link
                  href={layanan.tautanSekunder.href}
                  className="inline-flex items-center text-[14px] font-semibold text-[var(--muted)] hover:text-[#15171C] underline-offset-4 hover:underline min-h-[40px]"
                >
                  {layanan.tautanSekunder.label}
                </Link>
              )}
            </div>
          </div>

          {/* Kolom Demo Dokumen */}
          <div
            className={`lg:col-span-7 ${
              demoDiKiri ? "lg:order-1" : "lg:order-2"
            }`}
          >
            <div role="img" aria-label={layanan.ariaDemo}>
              {renderDemo(putaran)}
            </div>
            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => setPutaran((p) => p + 1)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] text-[12px] font-ljk-mono font-medium text-[var(--muted)] hover:text-[#15171C] rounded-[6px] transition-colors"
              >
                <RotateCcw size={13} strokeWidth={2} />
                <span>Putar ulang</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
