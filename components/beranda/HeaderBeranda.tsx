"use client";

import Link from "next/link";
import { Brand, Button } from "@/components/ui";

export default function HeaderBeranda() {
  return (
    <header className="sticky top-0 z-40 pt-safe bg-bg/95 backdrop-blur-sm border-b border-line">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-4">
        <Link href="/" className="ui-focus rounded-[10px]">
          <Brand ukuran="sm" />
        </Link>

        <div className="flex items-center gap-6">
          <nav
            aria-label="Navigasi beranda"
            className="hidden lg:flex items-center gap-6 text-[16px] font-bold text-ink"
          >
            <a href="#panduan" className="py-2 hover:text-brand transition-colors ui-focus rounded-[8px]">
              Panduan
            </a>
            <a href="#kontak" className="py-2 hover:text-brand transition-colors ui-focus rounded-[8px]">
              Kontak
            </a>
          </nav>

          <Button asChild variant="primary" size="md">
            <Link href="/login">Masuk</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
