"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { SURAT_LEMBAGA } from "@/lib/konten/beranda";

export default function SuratLembaga() {
  const kurangiGerak = useReducedMotion();
  const [kontakPanitia, setKontakPanitia] = useState("");
  const [emailPanitia, setEmailPanitia] = useState("");

  useEffect(() => {
    fetch("/api/cbt/pengaturan")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.kontakPanitia) setKontakPanitia(String(d.kontakPanitia));
        if (d?.emailPanitia) setEmailPanitia(String(d.emailPanitia));
      })
      .catch(() => {});
  }, []);

  return (
    <section
      id="untuk-lembaga"
      className="scroll-mt-[116px] md:scroll-mt-[84px] border-t border-[var(--rule)] py-14 sm:py-20"
    >
      <div className="max-w-[820px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_14px_30px_-18px_rgba(21,23,28,0.18)] p-6 sm:p-10 overflow-hidden">
          {/* Kop Surat Ringkas */}
          <div className="border-b-[2px] border-[#15171C] pb-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5">
            <span className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#15171C]">
              {SURAT_LEMBAGA.kopAtas}
            </span>
            <span className="font-ljk-mono text-[11px] text-[var(--muted)]">
              {SURAT_LEMBAGA.nomor}
            </span>
          </div>

          {/* Perihal */}
          <div className="mt-6 grid grid-cols-12 gap-2 text-[14px] border-b border-[var(--rule)] pb-4">
            <span className="col-span-3 sm:col-span-2 font-ljk-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)] pt-0.5">
              PERIHAL
            </span>
            <h2 className="col-span-9 sm:col-span-10 font-ljk-sans font-extrabold text-[20px] sm:text-[24px] leading-snug tracking-[-0.025em] text-[#15171C]">
              {SURAT_LEMBAGA.perihal}
            </h2>
          </div>

          {/* Isi Surat */}
          <div className="mt-5 space-y-4 text-[15px] leading-[1.7] text-[#15171C] max-w-[620px]">
            <p>{SURAT_LEMBAGA.paragraf1}</p>
            <p className="text-[var(--muted)]">{SURAT_LEMBAGA.paragraf2}</p>
          </div>

          {/* Tombol & Kontak */}
          <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-4">
            <Link
              href={SURAT_LEMBAGA.ctaHref}
              className="ljk-btn-primary inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-[14.5px] group"
            >
              <span>{SURAT_LEMBAGA.ctaLabel}</span>
              <span className="font-ljk-mono transition-transform duration-150 group-hover:translate-x-[3px]">
                →
              </span>
            </Link>

            {(kontakPanitia || emailPanitia) && (
              <div className="text-[13px] text-[var(--muted)] leading-snug">
                {kontakPanitia && (
                  <div>
                    Kontak:{" "}
                    <strong className="font-ljk-mono text-[#15171C]">{kontakPanitia}</strong>
                  </div>
                )}
                {emailPanitia && (
                  <div>
                    Email:{" "}
                    <a
                      href={`mailto:${emailPanitia}`}
                      className="font-semibold text-[var(--link)] hover:underline"
                    >
                      {emailPanitia}
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Stempel Bulat MAHATMA ACADEMY — dicap saat masuk viewport */}
          <motion.div
            aria-hidden="true"
            initial={kurangiGerak ? { opacity: 0.9, scale: 1, rotate: -8 } : { opacity: 0, scale: 1.32, rotate: -14 }}
            whileInView={{ opacity: 0.9, scale: 1, rotate: -8 }}
            viewport={{ once: true, amount: 0.45 }}
            transition={{ duration: 0.36, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="hidden sm:flex absolute right-8 bottom-7 w-[104px] h-[104px] rounded-full border-[2px] border-[var(--ljk-ink)]/75 items-center justify-center p-2 pointer-events-none select-none"
          >
            <div className="w-full h-full rounded-full border border-dashed border-[var(--ljk-ink)]/65 flex flex-col items-center justify-center text-center px-1">
              <span className="font-ljk-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)] leading-tight">
                {SURAT_LEMBAGA.stempel}
              </span>
              <span className="mt-1 h-px w-8 bg-[var(--ljk-ink)]/50" />
              <span className="mt-1 font-ljk-mono text-[8px] uppercase tracking-[0.12em] text-[var(--ljk-ink)]">
                HARC-AI
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
