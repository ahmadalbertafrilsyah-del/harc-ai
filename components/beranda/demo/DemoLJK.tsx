"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DEMO_LJK } from "@/lib/konten/beranda";
import { LembarKertas } from "@/components/ljk";

const EASE = [0.22, 1, 0.36, 1] as const;
const OPSI = ["A", "B", "C", "D", "E"];

export default function DemoLJK({ putaran }: { putaran: number }) {
  const kurangi = useReducedMotion();

  return (
    <div key={putaran} aria-hidden="true" className="relative pb-6">
      <LembarKertas tandaTepi jumlahTanda={9} miring={0.6} className="w-full">
        <div className="p-4 sm:p-6 pl-3 sm:pl-4">
          <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
            <span className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
              LEMBAR JAWABAN KOMPUTER
            </span>
            <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
              HARC-AI / CBT
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-ljk-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-1.5">
                KODE KELAS
              </div>
              <div className="flex items-center gap-1">
                {DEMO_LJK.kodeKelas.map((h, i) => (
                  <span
                    key={i}
                    className="w-7 h-8 rounded-[4px] border border-[var(--field)] bg-[var(--sheet)] font-ljk-mono text-[12.5px] font-semibold text-[#15171C] inline-flex items-center justify-center"
                  >
                    {h}
                  </span>
                ))}
              </div>
            </div>
            <div className="hidden sm:block flex-1 max-w-[180px]">
              <div className="font-ljk-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-1.5">
                MODE UJIAN
              </div>
              <div className="font-ljk-mono text-[11px] font-semibold text-[#15171C] border-b border-dashed border-[var(--field)] pb-1">
                Layar terkunci · 0/3
              </div>
            </div>
          </div>

          {/* Grid Bulatan dengan efek arsir pensil (scale 0.6 -> 1 + opacity) */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
            {DEMO_LJK.baris.map((b, idx) => (
              <div key={b.no} className="flex items-center gap-2">
                <span className="font-ljk-mono text-[11px] text-[var(--muted)] w-4 text-right">
                  {b.no}
                </span>
                <div className="flex items-center gap-1.5">
                  {OPSI.map((h) => {
                    const terpilih = b.terisi === h;
                    return (
                      <span
                        key={h}
                        className="relative w-[24px] h-[24px] rounded-full border-[1.25px] border-[var(--ljk-line)] font-ljk-mono text-[10px] font-semibold text-[var(--ljk-ink)] inline-flex items-center justify-center overflow-hidden"
                      >
                        <span>{h}</span>
                        {terpilih && (
                          <motion.span
                            initial={
                              kurangi
                                ? { scale: 1, opacity: 1 }
                                : { scale: 0.6, opacity: 0 }
                            }
                            whileInView={{ scale: 1, opacity: 1 }}
                            viewport={{ once: true, amount: 0.35 }}
                            transition={{
                              duration: 0.22,
                              delay: kurangi ? 0 : 0.25 + idx * 0.26,
                              ease: EASE,
                            }}
                            className="absolute inset-0 rounded-full bg-[var(--graphite)]"
                          />
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </LembarKertas>

      {/* Label tersimpan otomatis muncul di akhir */}
      <motion.div
        initial={kurangi ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.3, delay: kurangi ? 0 : 1.9, ease: EASE }}
        className="absolute right-2 bottom-0 bg-[#15171C] text-[var(--paper)] px-4 py-2 rounded-[8px] shadow-md flex items-center gap-3 text-[12px]"
      >
        <span className="inline-flex items-center gap-2 font-medium">
          <span className="w-2 h-2 rounded-full bg-[#34D399]" />
          Jawaban tersimpan
        </span>
        <span className="font-ljk-mono text-[11.5px] text-[#B8BCC6]">47:12 tersisa</span>
      </motion.div>
    </div>
  );
}
