"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Menu, X } from "lucide-react";
import { WordmarkLjk } from "@/components/ljk";
import { DAFTAR_LAYANAN } from "@/lib/konten/beranda";
import { useScrollSpy } from "@/components/beranda/useScrollSpy";

const IDS_BAB = DAFTAR_LAYANAN.map((l) => l.id);

export default function HeaderBeranda() {
  const [scrolled, setScrolled] = useState(false);
  const [dropdownBuka, setDropdownBuka] = useState(false);
  const [menuHpBuka, setMenuHpBuka] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const babAktif = useScrollSpy(IDS_BAB);
  const infoBabAktif = DAFTAR_LAYANAN.find((l) => l.id === babAktif);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownBuka(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownBuka(false);
        setMenuHpBuka(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  return (
    <>
      <header
        className={`pt-safe sticky top-0 z-40 bg-[var(--paper)] transition-[border-color,box-shadow] duration-150 ${
          scrolled
            ? "border-b border-[var(--rule)] shadow-[0_6px_18px_-14px_rgba(21,23,28,0.22)]"
            : "border-b border-transparent"
        }`}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Kiri: Wordmark + penanda bab aktif saat scroll (lg+) */}
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0">
              <WordmarkLjk sublabel="MAHATMA ACADEMY" />
            </Link>
            {scrolled && infoBabAktif && (
              <span className="hidden xl:inline-flex items-center gap-2 pl-4 border-l border-[var(--rule)] font-ljk-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--muted)] truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: infoBabAktif.warnaVar }}
                />
                {infoBabAktif.nomorBab} · {infoBabAktif.labelSingkat}
              </span>
            )}
          </div>

          {/* Tengah: Navigasi Desktop (lg+) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-7 text-[14px] font-semibold text-[#15171C]"
          >
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-expanded={dropdownBuka}
                onClick={() => setDropdownBuka((v) => !v)}
                className="inline-flex items-center gap-1.5 py-2 hover:text-[var(--ljk-ink)] transition-colors"
              >
                <span>Layanan</span>
                <ChevronDown
                  size={15}
                  strokeWidth={2}
                  className={`transition-transform duration-150 ${
                    dropdownBuka ? "rotate-180" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {dropdownBuka && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute left-0 top-full mt-2 w-[360px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_16px_32px_-16px_rgba(21,23,28,0.22)] p-2 z-50"
                  >
                    {DAFTAR_LAYANAN.map((item) => {
                      const aktif = babAktif === item.id;
                      return (
                        <a
                          key={item.id}
                          href={`#${item.id}`}
                          onClick={() => setDropdownBuka(false)}
                          className={`flex items-start gap-3 px-3 py-2.5 rounded-[5px] transition-colors ${
                            aktif ? "bg-[var(--paper)]" : "hover:bg-[var(--paper)]/70"
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: item.warnaVar }}
                          />
                          <span className="min-w-0">
                            <span className="block text-[13.5px] font-bold text-[#15171C]">
                              {item.labelSingkat}
                            </span>
                            <span className="block text-[12px] font-normal text-[var(--muted)] leading-snug mt-0.5">
                              {item.ringkasDropdown}
                            </span>
                          </span>
                        </a>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <a
              href="#untuk-lembaga"
              className="py-2 hover:text-[var(--ljk-ink)] transition-colors"
            >
              Untuk Lembaga
            </a>
            <a href="#prinsip" className="py-2 hover:text-[var(--ljk-ink)] transition-colors">
              Panduan
            </a>
          </nav>

          {/* Kanan: Desktop/Tablet */}
          <div className="hidden md:flex items-center gap-4 shrink-0">
            <Link
              href="/cbt"
              className="text-[14px] font-semibold text-[#15171C] hover:text-[var(--ljk-ink)] transition-colors py-2"
            >
              Masuk CBT
            </Link>
            <Link
              href="/login"
              className="ljk-btn-primary inline-flex items-center justify-center px-4 min-h-[40px] text-[13.5px]"
            >
              Masuk Portal
            </Link>
          </div>

          {/* Kanan: HP (< md) */}
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="ljk-btn-primary inline-flex items-center justify-center px-3.5 min-h-[38px] text-[13px]"
            >
              Masuk
            </Link>
            <button
              type="button"
              onClick={() => setMenuHpBuka(true)}
              aria-label="Buka menu navigasi"
              className="w-[40px] h-[40px] inline-flex items-center justify-center rounded-[8px] border border-[var(--rule)] bg-[var(--sheet)] text-[#15171C]"
            >
              <Menu size={19} strokeWidth={2} />
            </button>
          </div>
        </div>
      </header>

      {/* Lembar Bawah Menu HP */}
      <AnimatePresence>
        {menuHpBuka && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMenuHpBuka(false)}
            className="md:hidden fixed inset-0 z-50 bg-[#15171C]/50 flex items-end"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[82dvh] bg-[var(--sheet)] rounded-t-[10px] border-t border-[var(--rule)] flex flex-col overflow-hidden pb-safe"
            >
              <div className="px-5 py-3.5 border-b border-[var(--rule)] flex items-center justify-between">
                <WordmarkLjk sublabel="NAVIGASI" />
                <button
                  type="button"
                  onClick={() => setMenuHpBuka(false)}
                  aria-label="Tutup menu navigasi"
                  className="p-2 text-[#15171C]"
                >
                  <X size={19} strokeWidth={2} />
                </button>
              </div>

              <div className="p-4 overflow-y-auto space-y-5">
                <div>
                  <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] px-2 mb-2">
                    LIMA LAYANAN HARC-AI
                  </div>
                  <div className="divide-y divide-[var(--rule)] border-t border-b border-[var(--rule)]">
                    {DAFTAR_LAYANAN.map((item) => (
                      <a
                        key={item.id}
                        href={`#${item.id}`}
                        onClick={() => setMenuHpBuka(false)}
                        className="flex items-start gap-3 py-3 px-2"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: item.warnaVar }}
                        />
                        <span>
                          <span className="block text-[14.5px] font-bold text-[#15171C]">
                            {item.labelSingkat}
                          </span>
                          <span className="block text-[12.5px] text-[var(--muted)] mt-0.5">
                            {item.ringkasDropdown}
                          </span>
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2.5">
                  <a
                    href="#untuk-lembaga"
                    onClick={() => setMenuHpBuka(false)}
                    className="px-3 py-2.5 text-[14px] font-semibold text-[#15171C] border border-[var(--rule)] rounded-[8px]"
                  >
                    Untuk Lembaga →
                  </a>
                  <Link
                    href="/cbt"
                    onClick={() => setMenuHpBuka(false)}
                    className="ljk-btn-secondary w-full min-h-[46px] inline-flex items-center justify-center text-[14.5px]"
                  >
                    Masuk CBT Peserta
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMenuHpBuka(false)}
                    className="ljk-btn-primary w-full min-h-[46px] inline-flex items-center justify-center text-[14.5px]"
                  >
                    Masuk Portal Sekolah
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
