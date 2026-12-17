"use client";

import Link from "next/link";
import { Brand, Button } from "@/components/ui";

export default function HeaderBeranda() {
  return (
    <header className="sticky top-0 z-40 pt-safe bg-bg/95 backdrop-blur-sm border-b border-line">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-[64px] sm:h-[72px] flex items-center justify-between gap-3">
        <Link href="/" className="ui-focus rounded-[10px] min-w-0 flex-1 overflow-hidden">
          <Brand ukuran="sm" />
        </Link>

        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
          <nav
            aria-label="Navigasi beranda"
            className="hidden md:flex items-center gap-6 text-[16px] font-bold text-ink"
          >
            <a href="#panduan" className="py-2 hover:text-brand transition-colors ui-focus rounded-[8px]">
              Panduan
            </a>
            <a href="#kontak" className="hidden lg:inline py-2 hover:text-brand transition-colors ui-focus rounded-[8px]">
              Kontak
            </a>
          </nav>

          <Button asChild variant="primary" size="md" className="!min-h-[42px] !px-4 !text-[14px] sm:!min-h-[48px] sm:!px-5 sm:!text-[15px]">
            <Link href="/login">Masuk</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
