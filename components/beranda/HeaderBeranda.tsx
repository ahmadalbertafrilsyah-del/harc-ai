"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useScroll, useSpring } from "framer-motion";
import { Brand, Button } from "@/components/ui";

const TAUTAN = [
  { label: "Panduan", href: "#panduan" },
  { label: "Kontak", href: "#kontak" },
];

export default function HeaderBeranda() {
  const { scrollYProgress } = useScroll();
  const skala = useSpring(scrollYProgress, { stiffness: 140, damping: 24, mass: 0.2 });
  const [turun, setTurun] = useState(false);

  useEffect(() => {
    const cek = () => setTurun(window.scrollY > 8);
    cek();
    window.addEventListener("scroll", cek, { passive: true });
    return () => window.removeEventListener("scroll", cek);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 pt-safe transition-[background-color,box-shadow,border-color] duration-200 border-b ${
        turun
          ? "bg-white/80 backdrop-blur-md border-line shadow-[0_8px_24px_-16px_rgba(20,60,40,0.35)]"
          : "bg-white border-transparent"
      }`}
    >
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-[60px] sm:h-[68px] flex items-center justify-between gap-3">
        <Link href="/" className="ui-focus rounded-[10px] min-w-0 flex-1 overflow-hidden">
          <Brand ukuran="sm" />
        </Link>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <nav aria-label="Navigasi beranda" className="hidden md:flex items-center gap-1">
            {TAUTAN.map((t) => (
              <a
                key={t.href}
                href={t.href}
                className="px-3.5 py-2 rounded-full text-[15px] font-bold text-text-2 hover:text-brand hover:bg-mint transition-colors ui-focus"
              >
                {t.label}
              </a>
            ))}
          </nav>

          <Button
            asChild
            variant="primary"
            size="md"
            className="!rounded-full !min-h-[40px] !px-5 !text-[14px] sm:!min-h-[44px] sm:!px-6 sm:!text-[15px]"
          >
            <Link href="/login">Masuk</Link>
          </Button>
        </div>
      </div>

      <motion.div
        aria-hidden="true"
        style={{ scaleX: skala, transformOrigin: "left" }}
        className="absolute left-0 right-0 bottom-[-1px] h-[3px] bg-primary"
      />
    </header>
  );
}
