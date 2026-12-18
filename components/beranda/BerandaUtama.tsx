"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { doc, getDoc } from "firebase/firestore";
import { ArrowRight, Check, MessageCircle } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  BERANDA_HERO,
  KONTAK_WHATSAPP,
  PENUTUP_BERANDA,
  TIGA_LANGKAH,
} from "@/lib/konten/beranda";

function bersihkanNomorWa(mentah: string): string {
  const angka = String(mentah || "").replace(/\D/g, "");
  if (!angka) return "";
  if (angka.startsWith("0")) return `62${angka.slice(1)}`;
  return angka;
}

export default function BerandaUtama() {
  const kurangiGerak = useReducedMotion();
  const [nomorWa, setNomorWa] = useState(KONTAK_WHATSAPP);

  useEffect(() => {
    let aktif = true;
    const muatKontak = async () => {
      try {
        const snap = await getDoc(doc(db, "sistem_stats", "pengaturan_global"));
        if (aktif && snap.exists()) {
          const wa = bersihkanNomorWa(String(snap.data()?.adminWhatsApp || ""));
          if (wa) {
            setNomorWa(wa);
            return;
          }
        }
      } catch {
        /* fallback ke pengaturan CBT */
      }

      try {
        const res = await fetch("/api/cbt/pengaturan");
        if (res.ok) {
          const data = await res.json();
          const wa = bersihkanNomorWa(String(data?.kontakPanitia || ""));
          if (aktif && wa) setNomorWa(wa);
        }
      } catch {
        /* pakai konstanta KONTAK_WHATSAPP */
      }
    };
    void muatKontak();
    return () => {
      aktif = false;
    };
  }, []);

  const tautanWa = `https://wa.me/${nomorWa}?text=${encodeURIComponent(
    PENUTUP_BERANDA.pesanWa
  )}`;

  const animMasuk = kurangiGerak
    ? {}
    : {
        initial: { opacity: 0, y: 12 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.2 },
        transition: { duration: 0.25, ease: "easeOut" as const },
      };

  return (
    <main className="flex-1 bg-bg text-ink">
      {/* BAGIAN 1 — SLOGAN & TOMBOL */}
      <section className="px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-8 sm:pb-12">
        <div className="relative max-w-[1160px] mx-auto overflow-hidden rounded-[24px] sm:rounded-[32px] bg-[#0E2B1C] text-white">
          {/* Cahaya & pola latar */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-primary/50 blur-[110px]" />
            <div className="absolute -bottom-40 -right-20 w-[440px] h-[440px] rounded-full bg-gold/25 blur-[120px]" />
            <div
              className="absolute inset-0 opacity-[0.07]"
              style={{
                backgroundImage:
                  "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
                backgroundSize: "44px 44px",
                maskImage: "radial-gradient(ellipse at 30% 40%, #000 20%, transparent 75%)",
                WebkitMaskImage: "radial-gradient(ellipse at 30% 40%, #000 20%, transparent 75%)",
              }}
            />
          </div>

          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center px-5 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-20">
            <div className="lg:col-span-7">
              <h1 className="mt-5 text-[32px] min-[400px]:text-[36px] sm:text-[48px] lg:text-[58px] font-extrabold leading-[1.08] tracking-[-0.03em]">
                {BERANDA_HERO.judulAwal}
                <motion.span
                  initial={kurangiGerak ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: kurangiGerak ? 0 : 0.5, ease: "easeOut" }}
                  className="text-mark"
                >
                  {BERANDA_HERO.judulSorot}
                </motion.span>
              </h1>

              <p className="mt-4 sm:mt-5 text-[16px] sm:text-[18px] leading-relaxed text-white/75 max-w-[540px]">
                {BERANDA_HERO.subjudul}
              </p>

              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  href={BERANDA_HERO.ctaUtama.href}
                  className="min-h-[52px] px-7 rounded-full bg-white text-brand hover:bg-mint font-extrabold text-[16px] inline-flex items-center justify-center gap-2 transition-colors ui-focus active:[transform:translateY(1px)]"
                >
                  {BERANDA_HERO.ctaUtama.label}
                  <ArrowRight size={19} strokeWidth={2.4} />
                </Link>
                <Link
                  href={BERANDA_HERO.ctaSekunder.href}
                  className="min-h-[52px] px-7 rounded-full border border-white/30 text-white hover:bg-white/10 font-bold text-[16px] inline-flex items-center justify-center transition-colors ui-focus active:[transform:translateY(1px)]"
                >
                  {BERANDA_HERO.ctaSekunder.label}
                </Link>
              </div>
            </div>

            {/* Kartu contoh hasil (kaca) */}
            <div className="hidden lg:block lg:col-span-5" aria-hidden="true">
              <div className="rounded-[24px] border border-white/15 bg-white/10 backdrop-blur-md p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.5)]">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/15">
                  <span className="text-[16px] font-extrabold">{BERANDA_HERO.contoh.judul}</span>
                  <span className="rounded-full bg-mark text-gold-ink text-[12.5px] font-extrabold px-3 py-1">
                    {BERANDA_HERO.contoh.status}
                  </span>
                </div>

                <ul className="mt-4 space-y-3">
                  {BERANDA_HERO.contoh.bagian.map((item) => (
                    <li key={item} className="flex items-center gap-3 text-[15px] font-semibold text-white/95">
                      <span className="w-7 h-7 rounded-full bg-white/15 text-mark inline-flex items-center justify-center shrink-0">
                        <Check size={16} strokeWidth={2.6} />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 pt-4 border-t border-white/15 grid grid-cols-2 gap-3 select-none">
                  <div className="min-h-[44px] rounded-full bg-white text-brand font-extrabold text-[14px] flex items-center justify-center">
                    {BERANDA_HERO.contoh.aksi1}
                  </div>
                  <div className="min-h-[44px] rounded-full border border-white/30 text-white font-bold text-[14px] flex items-center justify-center">
                    {BERANDA_HERO.contoh.aksi2}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 3 — SEMUDAH TIGA LANGKAH */}
      <motion.section id="panduan" {...animMasuk} className="scroll-mt-20 py-10 sm:py-14 lg:py-16 bg-bg">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
          <h2 className="lg:col-span-4 text-[24px] sm:text-[30px] lg:text-[32px] font-extrabold leading-tight tracking-[-0.025em] text-ink">
            Semudah tiga langkah
          </h2>

          <ol className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 lg:gap-5">
            {TIGA_LANGKAH.map((step) => (
              <li
                key={step.nomor}
                className="flex flex-row sm:flex-col items-start gap-4 sm:gap-3 rounded-[16px] bg-white border border-line p-4 sm:p-5"
              >
                <span className="tabular-angka w-10 h-10 rounded-full bg-primary text-white text-[17px] font-extrabold inline-flex items-center justify-center shrink-0">
                  {step.nomor}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[17px] sm:text-[18px] font-extrabold text-ink leading-snug">
                    {step.judul}
                  </h3>
                  <p className="mt-1 text-[14px] sm:text-[15px] text-text-2 leading-relaxed">
                    {step.keterangan}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </motion.section>

      {/* BAGIAN 4 — PENUTUP */}
      <motion.footer id="kontak" {...animMasuk} className="scroll-mt-20 bg-brand text-white py-10 sm:py-12">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="max-w-[640px]">
              <h2 className="text-[22px] sm:text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-white">
                {PENUTUP_BERANDA.judul}
              </h2>
              <p className="mt-2 text-[15px] sm:text-[16px] text-white/90 leading-relaxed">
                {PENUTUP_BERANDA.keterangan}
              </p>
            </div>

            <a
              href={tautanWa}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[52px] px-6 rounded-[12px] bg-white text-brand hover:bg-mint font-extrabold text-[16px] inline-flex items-center justify-center gap-2.5 transition-colors ui-focus active:[transform:translateY(1px)] w-full sm:w-auto shrink-0"
            >
              <MessageCircle size={21} strokeWidth={2.2} />
              <span>{PENUTUP_BERANDA.tombol}</span>
            </a>
          </div>

          <div className="w-full pt-5 mt-6 sm:mt-8 border-t border-white/20 text-[13px] sm:text-[14px] font-semibold text-white/80">
            {PENUTUP_BERANDA.hakCipta}
          </div>
        </div>
      </motion.footer>
    </main>
  );
}
