"use client";

import Link from "next/link";
import { DAFTAR_LAYANAN } from "@/lib/konten/beranda";
import { useScrollSpy } from "@/components/beranda/useScrollSpy";

const IDS_BAB = DAFTAR_LAYANAN.map((l) => l.id);

/**
 * Bottom navigation khusus HP (< md): Beranda · Layanan · CBT · Masuk
 * dengan indikator aktif berupa bulatan LJK kecil.
 */
export default function NavBawahHP() {
  const babAktif = useScrollSpy(IDS_BAB);
  const sedangDiLayanan = Boolean(babAktif);

  return (
    <nav
      aria-label="Navigasi bawah"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--sheet)] border-t border-[var(--rule)] pb-safe"
    >
      <div className="grid grid-cols-4 h-[62px]">
        <a
          href="#"
          className="flex flex-col items-center justify-center gap-1.5 min-h-[44px]"
        >
          <span
            className={`w-3.5 h-3.5 rounded-full border-[1.5px] transition-colors ${
              !sedangDiLayanan
                ? "bg-[var(--graphite)] border-[var(--graphite)]"
                : "border-[var(--ljk-line)] bg-transparent"
            }`}
          />
          <span
            className={`text-[11px] ${
              !sedangDiLayanan ? "font-bold text-[#15171C]" : "font-medium text-[var(--muted)]"
            }`}
          >
            Beranda
          </span>
        </a>

        <a
          href="#perangkat-ajar"
          className="flex flex-col items-center justify-center gap-1.5 min-h-[44px]"
        >
          <span
            className={`w-3.5 h-3.5 rounded-full border-[1.5px] transition-colors ${
              sedangDiLayanan
                ? "bg-[var(--graphite)] border-[var(--graphite)]"
                : "border-[var(--ljk-line)] bg-transparent"
            }`}
          />
          <span
            className={`text-[11px] ${
              sedangDiLayanan ? "font-bold text-[#15171C]" : "font-medium text-[var(--muted)]"
            }`}
          >
            Layanan
          </span>
        </a>

        <Link
          href="/cbt"
          className="flex flex-col items-center justify-center gap-1.5 min-h-[44px]"
        >
          <span className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[var(--ljk-line)] bg-transparent" />
          <span className="text-[11px] font-medium text-[var(--muted)]">CBT</span>
        </Link>

        <Link
          href="/login"
          className="flex flex-col items-center justify-center gap-1.5 min-h-[44px]"
        >
          <span className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[var(--ljk-line)] bg-transparent" />
          <span className="text-[11px] font-medium text-[var(--muted)]">Masuk</span>
        </Link>
      </div>
    </nav>
  );
}
