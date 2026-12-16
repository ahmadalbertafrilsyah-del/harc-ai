"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DEMO_KISI_KISI } from "@/lib/konten/beranda";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function DemoKisiKisi({ putaran }: { putaran: number }) {
  const kurangi = useReducedMotion();

  return (
    <div key={putaran} aria-hidden="true" className="space-y-3">
      {/* Lembar Tabel Kisi-kisi */}
      <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_12px_26px_-18px_rgba(21,23,28,0.18)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--rule)] flex items-center justify-between gap-2">
          <span
            className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--map-kisi)" }}
          >
            {DEMO_KISI_KISI.judul}
          </span>
          <span className="font-ljk-mono text-[10px] text-[var(--muted)] shrink-0">
            10 SOAL
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left border-collapse text-[12px]">
            <thead>
              <tr className="bg-[var(--paper)]/70 border-b border-[var(--rule)] font-ljk-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--muted)]">
                <th className="py-2 px-3 w-8">No</th>
                <th className="py-2 px-2.5">Tujuan Pembelajaran</th>
                <th className="py-2 px-2.5">Indikator Soal</th>
                <th className="py-2 px-2 text-center">Level</th>
                <th className="py-2 px-2 text-center">Bentuk</th>
                <th className="py-2 px-3 text-right">No. Soal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--rule)]">
              {DEMO_KISI_KISI.baris.map((b, idx) => (
                <motion.tr
                  key={b.no}
                  initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{
                    duration: 0.3,
                    delay: kurangi ? 0 : idx * 0.22,
                    ease: EASE,
                  }}
                  className={idx === 3 ? "hidden sm:table-row" : ""}
                >
                  <td className="py-2.5 px-3 font-ljk-mono text-[11px] text-[var(--muted)]">
                    {b.no}
                  </td>
                  <td className="py-2.5 px-2.5 font-medium text-[#15171C]">{b.tp}</td>
                  <td className="py-2.5 px-2.5 text-[var(--muted)]">{b.indikator}</td>
                  <td className="py-2.5 px-2 text-center">
                    <span
                      className="inline-block font-ljk-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] border"
                      style={{
                        color: "var(--map-kisi)",
                        borderColor: "var(--map-kisi)",
                      }}
                    >
                      {b.level}
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#15171C]">{b.bentuk}</td>
                  <td className="py-2.5 px-3 text-right font-ljk-mono text-[11px] text-[#15171C]">
                    {b.nomorSoal}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Ringkasan sebaran level (memanjang dengan scaleX) */}
        <div className="px-4 py-3 border-t border-[var(--rule)] bg-[var(--paper)]/40 grid grid-cols-3 gap-3">
          {DEMO_KISI_KISI.sebaran.map((s, idx) => (
            <div key={s.label}>
              <div className="flex items-center justify-between font-ljk-mono text-[9.5px] text-[var(--muted)] mb-1">
                <span className="truncate">{s.label}</span>
                <span className="font-semibold text-[#15171C]">{s.persen}%</span>
              </div>
              <div className="h-[5px] w-full bg-[var(--rule)] rounded-full overflow-hidden">
                <motion.div
                  initial={kurangi ? { scaleX: s.rasio } : { scaleX: 0 }}
                  whileInView={{ scaleX: s.rasio }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{
                    duration: 0.45,
                    delay: kurangi ? 0 : 1.0 + idx * 0.1,
                    ease: EASE,
                  }}
                  className="h-full w-full origin-left rounded-full"
                  style={{ backgroundColor: "var(--map-kisi)" }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Panah & Miniatur Turunan Soal PG */}
      <motion.div
        initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.36, delay: kurangi ? 0 : 1.55, ease: EASE }}
        className="flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <div
          className="font-ljk-mono text-[11px] font-semibold shrink-0 px-2"
          style={{ color: "var(--map-kisi)" }}
        >
          → Turunkan jadi soal
        </div>
        <div className="flex-1 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-3.5 text-[12.5px]">
          <div className="flex items-center justify-between font-ljk-mono text-[10px] text-[var(--muted)]">
            <span>{DEMO_KISI_KISI.contohSoal.nomor}</span>
            <span style={{ color: "var(--map-kisi)" }}>
              KUNCI: {DEMO_KISI_KISI.contohSoal.kunci}
            </span>
          </div>
          <p className="mt-1 text-[#15171C] leading-snug">
            {DEMO_KISI_KISI.contohSoal.teks}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11.5px] text-[var(--muted)]">
            {DEMO_KISI_KISI.contohSoal.opsi.map((op) => (
              <span
                key={op}
                className={
                  op.startsWith(`${DEMO_KISI_KISI.contohSoal.kunci}.`)
                    ? "font-semibold text-[#15171C]"
                    : ""
                }
              >
                {op}
              </span>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
