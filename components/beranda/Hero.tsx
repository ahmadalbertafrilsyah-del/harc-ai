import Link from "next/link";
import { DAFTAR_LAYANAN, KONTEN_HERO } from "@/lib/konten/beranda";
import TumpukanDokumen from "@/components/beranda/TumpukanDokumen";

export default function Hero() {
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 lg:pt-16 pb-12 lg:pb-16">
      <div className="lg:grid lg:grid-cols-12 lg:gap-10 lg:items-center">
        {/* Kolom Kiri — Tipografi LCP (tanpa animasi tunda) */}
        <div className="lg:col-span-7">
          <p className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
            {KONTEN_HERO.labelMono}
          </p>

          <h1 className="mt-3 font-ljk-sans font-extrabold text-[38px] sm:text-[52px] lg:text-[60px] leading-[0.98] tracking-[-0.04em] text-[#15171C]">
            {KONTEN_HERO.judulBagian1}{" "}
            <span className="text-[var(--map-ajar)]">{KONTEN_HERO.judulAksen}</span>
          </h1>

          <p className="mt-5 text-[15.5px] sm:text-[16.5px] leading-[1.6] text-[var(--muted)] max-w-[560px]">
            {KONTEN_HERO.subjudul}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Link
              href={KONTEN_HERO.ctaUtama.href}
              className="ljk-btn-primary inline-flex items-center justify-center gap-2 px-6 min-h-[48px] text-[14.5px] group"
            >
              <span>{KONTEN_HERO.ctaUtama.label}</span>
              <span className="font-ljk-mono transition-transform duration-150 group-hover:translate-x-[3px]">
                →
              </span>
            </Link>
            <Link
              href={KONTEN_HERO.ctaSekunder.href}
              className="ljk-btn-secondary inline-flex items-center justify-center px-5 min-h-[48px] text-[14.5px]"
            >
              {KONTEN_HERO.ctaSekunder.label}
            </Link>
          </div>

          {/* Deret 5 label map kecil untuk loncat ke masing-masing bab */}
          <div className="mt-7 flex flex-wrap items-center gap-2">
            {DAFTAR_LAYANAN.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 min-h-[36px] rounded-[6px] bg-[var(--sheet)] border border-[var(--rule)] hover:border-[#15171C] text-[12.5px] font-semibold text-[#15171C] transition-colors"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.warnaVar }}
                />
                <span>{item.labelSingkat}</span>
              </a>
            ))}
          </div>
        </div>

        {/* Kolom Kanan — Tumpukan 5 dokumen */}
        <div className="mt-10 lg:mt-0 lg:col-span-5">
          <TumpukanDokumen />
        </div>
      </div>
    </section>
  );
}
