"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { doc, getDoc } from "firebase/firestore";
import {
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  ClipboardCheck,
  GraduationCap,
  MessageCircle,
} from "lucide-react";
import { db } from "@/lib/firebase";
import {
  BERANDA_HERO,
  DAFTAR_PERAN_MASUK,
  KONTAK_WHATSAPP,
  PENUTUP_BERANDA,
  TIGA_LANGKAH,
  type PeranMasukItem,
} from "@/lib/konten/beranda";
import { Badge, Button } from "@/components/ui";

function bersihkanNomorWa(mentah: string): string {
  const angka = String(mentah || "").replace(/\D/g, "");
  if (!angka) return "";
  if (angka.startsWith("0")) return `62${angka.slice(1)}`;
  return angka;
}

const IKON_PERAN: Record<
  PeranMasukItem["id"],
  { ikon: typeof BookOpen; kotak: string }
> = {
  guru: { ikon: BookOpen, kotak: "bg-mint text-brand" },
  siswa: { ikon: GraduationCap, kotak: "bg-role-blue-bg text-role-blue-ink" },
  lembaga: { ikon: Building2, kotak: "bg-role-orange-bg text-role-orange-ink" },
  cbt: { ikon: ClipboardCheck, kotak: "bg-white/20 text-white" },
};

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
      <section className="py-8 sm:py-16 lg:py-20">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7">
            <h1 className="text-[36px] sm:text-[56px] lg:text-[64px] font-extrabold leading-[1.06] tracking-[-0.03em] text-ink">
              {BERANDA_HERO.judulAwal}
              <span className="relative inline-block">
                <motion.span
                  aria-hidden="true"
                  initial={kurangiGerak ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: kurangiGerak ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "left" }}
                  className="absolute inset-0 ui-stabilo pointer-events-none"
                />
                <span className="relative">{BERANDA_HERO.judulSorot}</span>
              </span>
            </h1>

            <p className="mt-5 text-[17px] sm:text-[19px] leading-relaxed text-text-2 max-w-[560px]">
              {BERANDA_HERO.subjudul}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <Button asChild variant="primary" size="lg" className="w-full sm:w-auto">
                <Link href={BERANDA_HERO.ctaUtama.href}>{BERANDA_HERO.ctaUtama.label}</Link>
              </Button>
              <Button asChild variant="secondary-ink" size="lg" className="w-full sm:w-auto">
                <Link href={BERANDA_HERO.ctaSekunder.href}>{BERANDA_HERO.ctaSekunder.label}</Link>
              </Button>
            </div>
          </div>

          {/* Kartu Contoh Hasil (Peraga khusus Laptop) */}
          <div className="hidden lg:block lg:col-span-5" aria-hidden="true">
            <div className="rounded-[18px] border border-line bg-bg p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-line">
                <span className="text-[17px] font-extrabold text-ink">
                  {BERANDA_HERO.contoh.judul}
                </span>
                <Badge variant="siap">{BERANDA_HERO.contoh.status}</Badge>
              </div>

              <ul className="mt-4 space-y-3">
                {BERANDA_HERO.contoh.bagian.map((item) => (
                  <li key={item} className="flex items-center gap-3 text-[16px] font-semibold text-ink">
                    <span className="w-7 h-7 rounded-full bg-mint text-brand inline-flex items-center justify-center shrink-0">
                      <Check size={16} strokeWidth={2.6} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 pt-4 border-t border-line grid grid-cols-2 gap-3 select-none pointer-events-none">
                <div className="min-h-[46px] rounded-[12px] bg-primary text-white font-extrabold text-[14px] flex items-center justify-center">
                  {BERANDA_HERO.contoh.aksi1}
                </div>
                <div className="min-h-[46px] rounded-[12px] bg-bg border-2 border-line-strong text-ink font-bold text-[14px] flex items-center justify-center">
                  {BERANDA_HERO.contoh.aksi2}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAGIAN 2 — MASUK SEBAGAI */}
      <motion.section {...animMasuk} className="bg-mint py-14 sm:py-16">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.025em] text-ink">
            Masuk sebagai
          </h2>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {DAFTAR_PERAN_MASUK.map((item) => {
              const cfg = IKON_PERAN[item.id];
              const Ikon = cfg.ikon;
              const sorot = Boolean(item.sorot);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`group rounded-[16px] p-4 sm:p-5 border transition-colors duration-150 ui-focus flex flex-row lg:flex-col items-center lg:items-start gap-3.5 lg:gap-4 ${
                    sorot
                      ? "bg-primary border-primary text-white hover:bg-primary-hover"
                      : "bg-bg border-line text-ink hover:border-primary"
                  }`}
                >
                  <span
                    className={`w-12 h-12 rounded-[12px] inline-flex items-center justify-center shrink-0 ${cfg.kotak}`}
                  >
                    <Ikon size={24} strokeWidth={2.2} />
                  </span>

                  <div className="min-w-0 flex-1 lg:flex-none">
                    <div
                      className={`text-[17px] font-extrabold leading-snug ${
                        sorot ? "text-white" : "text-ink"
                      }`}
                    >
                      {item.judul}
                    </div>
                    <p
                      className={`mt-0.5 text-[14px] leading-snug ${
                        sorot ? "text-white/90" : "text-text-2"
                      }`}
                    >
                      {item.keterangan}
                    </p>
                  </div>

                  <span
                    className={`hidden lg:inline-flex items-center gap-1 text-[16px] font-extrabold mt-1 ${
                      sorot ? "text-white" : "text-brand"
                    }`}
                  >
                    {item.id === "cbt" ? "Masuk CBT" : "Masuk"}
                    <ChevronRight size={18} strokeWidth={2.4} aria-hidden="true" />
                  </span>

                  <ChevronRight
                    size={22}
                    strokeWidth={2.2}
                    className={`lg:hidden shrink-0 ${sorot ? "text-white" : "text-text-2"}`}
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </motion.section>

      {/* BAGIAN 3 — SEMUDAH TIGA LANGKAH */}
      <motion.section id="panduan" {...animMasuk} className="scroll-mt-20 py-12 sm:py-16 bg-bg">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <h2 className="lg:col-span-4 text-[26px] sm:text-[32px] font-extrabold leading-tight tracking-[-0.025em] text-ink">
            Semudah tiga langkah
          </h2>

          <ol className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            {TIGA_LANGKAH.map((step) => (
              <li key={step.nomor} className="flex flex-col items-start gap-2">
                <span className="tabular-angka w-10 h-10 rounded-full bg-primary text-white text-[17px] font-extrabold inline-flex items-center justify-center shrink-0">
                  {step.nomor}
                </span>
                <h3 className="text-[19px] font-extrabold text-ink leading-snug">
                  {step.judul}
                </h3>
                <p className="text-[15px] text-text-2 leading-relaxed">
                  {step.keterangan}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </motion.section>

      {/* BAGIAN 4 — PENUTUP */}
      <motion.footer id="kontak" {...animMasuk} className="scroll-mt-20 bg-brand text-white py-12 sm:py-14">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div className="max-w-[640px]">
              <h2 className="text-[26px] sm:text-[30px] font-extrabold leading-tight tracking-[-0.025em] text-white">
                {PENUTUP_BERANDA.judul}
              </h2>
              <p className="mt-2 text-[16px] text-white/90 leading-relaxed">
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

          <div className="w-full pt-6 mt-8 border-t border-white/20 text-[14px] font-semibold text-white/80">
            {PENUTUP_BERANDA.hakCipta}
          </div>
        </div>
      </motion.footer>
    </main>
  );
}
