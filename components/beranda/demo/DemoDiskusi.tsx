"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DEMO_DISKUSI } from "@/lib/konten/beranda";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function DemoDiskusi({ putaran }: { putaran: number }) {
  const kurangi = useReducedMotion();

  return (
    <div
      key={putaran}
      aria-hidden="true"
      className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_12px_26px_-18px_rgba(21,23,28,0.18)] overflow-hidden"
    >
      {/* Header Buku Tulis */}
      <div className="px-4 sm:px-5 py-3 border-b border-[var(--rule)] flex items-center justify-between bg-[var(--sheet)]">
        <span
          className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
          style={{ color: "var(--map-diskusi)" }}
        >
          {DEMO_DISKUSI.judul}
        </span>
        <span className="font-ljk-mono text-[10px] text-[var(--muted)]">
          BIMBINGAN BERTAHAP
        </span>
      </div>

      {/* Halaman buku tulis bergaris + margin merah di kiri */}
      <div className="relative ljk-kertas-bergaris pl-9 sm:pl-12 pr-4 sm:pr-6 py-4 space-y-3.5">
        {/* Garis margin merah tipis di kiri */}
        <span
          className="absolute top-0 bottom-0 left-6 sm:left-8 w-px bg-[var(--ljk-line)]/70"
          aria-hidden="true"
        />

        {DEMO_DISKUSI.pesan.map((p, idx) => {
          const isAsisten = p.pengirim === "asisten";
          return (
            <motion.div
              key={idx}
              initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{
                duration: 0.34,
                delay: kurangi ? 0 : idx * 0.55,
                ease: EASE,
              }}
              className={`rounded-[6px] px-3.5 py-2.5 text-[13.5px] leading-[22px] max-w-[92%] ${
                isAsisten
                  ? "bg-[var(--sheet)] border border-[var(--rule)] mr-auto"
                  : "bg-[var(--paper)] border border-[var(--field)] ml-auto"
              }`}
            >
              <div
                className="font-ljk-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] mb-0.5"
                style={{
                  color: isAsisten ? "var(--map-diskusi)" : "var(--muted)",
                }}
              >
                {isAsisten ? "ASISTEN PEMBELAJARAN" : "SISWA"}
              </div>
              <p className="text-[#15171C]">{p.teks}</p>
            </motion.div>
          );
        })}

        {/* Indikator jeda berpikir singkat yang meredup setelah percakapan selesai */}
        <motion.div
          initial={kurangi ? { opacity: 1 } : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.3, delay: kurangi ? 0 : 2.25, ease: EASE }}
          className="pt-1 flex items-center justify-between text-[11px] font-ljk-mono text-[var(--muted)]"
        >
          <span>Petunjuk diberikan tanpa membocorkan jawaban akhir.</span>
        </motion.div>
      </div>
    </div>
  );
}
