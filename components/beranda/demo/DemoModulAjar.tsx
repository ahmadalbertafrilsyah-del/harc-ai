"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DEMO_MODUL_AJAR, REGULASI_RESMI } from "@/lib/konten/beranda";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function DemoModulAjar({ putaran }: { putaran: number }) {
  const kurangi = useReducedMotion();

  return (
    <div
      key={putaran}
      aria-hidden="true"
      className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch"
    >
      {/* Kiri: Form mini terisi otomatis */}
      <div className="sm:col-span-4 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4 flex flex-col justify-between">
        <div>
          <div
            className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] pb-2 border-b border-[var(--rule)]"
            style={{ color: "var(--map-ajar)" }}
          >
            GENERATOR MODUL
          </div>
          <div className="mt-3 space-y-2.5">
            {DEMO_MODUL_AJAR.form.map((f, idx) => (
              <motion.div
                key={f.label}
                initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.28, delay: kurangi ? 0 : idx * 0.14, ease: EASE }}
              >
                <div className="font-ljk-mono text-[9.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  {f.label}
                </div>
                <div className="mt-0.5 px-2.5 py-1.5 rounded-[5px] bg-[var(--paper)] border border-[var(--field)] text-[12px] font-semibold text-[#15171C] truncate">
                  {f.nilai}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={kurangi ? { opacity: 1 } : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.25, delay: kurangi ? 0 : 0.65, ease: EASE }}
          className="mt-4 pt-2.5 border-t border-[var(--rule)] font-ljk-mono text-[10px] text-[var(--map-ajar)] font-semibold"
        >
          ✓ Draf tersusun
        </motion.div>
      </div>

      {/* Kanan: Lembar Modul Ajar terbangun bagian demi bagian */}
      <div className="sm:col-span-8 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_12px_26px_-18px_rgba(21,23,28,0.18)] p-4 sm:p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-2 pb-3 border-b-[1.5px] border-[#15171C]">
            <div>
              <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#15171C]">
                MODUL AJAR · MATEMATIKA VII
              </div>
              <div className="text-[12px] text-[var(--muted)] mt-0.5">
                Pendekatan Pembelajaran Mendalam
              </div>
            </div>
            <span
              className="font-ljk-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] px-2 py-1 rounded-[4px] border shrink-0"
              style={{
                color: "var(--map-ajar)",
                borderColor: "var(--map-ajar)",
              }}
            >
              {REGULASI_RESMI.labelStempel}
            </span>
          </div>

          <div className="mt-3.5 space-y-2.5">
            {DEMO_MODUL_AJAR.bagian.map((bag, idx) => (
              <motion.div
                key={bag.nomor}
                initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{
                  duration: 0.3,
                  delay: kurangi ? 0 : 0.45 + idx * 0.24,
                  ease: EASE,
                }}
                className={`space-y-1.5 ${idx >= 4 ? "hidden sm:block" : ""}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-ljk-mono text-[10.5px] font-semibold text-[#15171C]">
                    <span style={{ color: "var(--map-ajar)" }}>{bag.nomor}.</span> {bag.judul}
                  </span>
                  <span className="text-[10.5px] text-[var(--muted)] truncate hidden sm:inline">
                    {bag.ringkas}
                  </span>
                </div>
                <div className="space-y-1 pl-4">
                  {bag.baris.map((rasio, bIdx) => (
                    <motion.div
                      key={bIdx}
                      initial={kurangi ? { scaleX: rasio } : { scaleX: 0 }}
                      whileInView={{ scaleX: rasio }}
                      viewport={{ once: true, amount: 0.35 }}
                      transition={{
                        duration: 0.36,
                        delay: kurangi ? 0 : 0.55 + idx * 0.24 + bIdx * 0.06,
                        ease: EASE,
                      }}
                      className="h-[5px] w-full origin-left rounded-full bg-[var(--rule)]/85"
                    />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Status tinjauan guru */}
        <motion.div
          initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.3, delay: kurangi ? 0 : 2.1, ease: EASE }}
          className="mt-4 pt-3 border-t border-[var(--rule)] flex items-center justify-between gap-3"
        >
          <span className="font-ljk-mono text-[10.5px] text-[var(--muted)]">
            Status: <strong className="text-[#15171C]">menunggu tinjauan guru</strong>
          </span>
          <span
            className="px-3 py-1 rounded-[6px] text-[11.5px] font-bold text-[var(--paper)]"
            style={{ backgroundColor: "var(--map-ajar)" }}
          >
            Setujui
          </span>
        </motion.div>
      </div>
    </div>
  );
}
