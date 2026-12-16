import Link from "next/link";
import { WordmarkLjk } from "@/components/ljk";
import { DAFTAR_LAYANAN, FOOTER_BERANDA } from "@/lib/konten/beranda";

export default function FooterBeranda() {
  return (
    <footer className="border-t border-[var(--rule)] bg-[var(--sheet)] pb-[84px] md:pb-10 pt-10">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[var(--rule)]">
          <div className="md:col-span-5 space-y-2.5">
            <WordmarkLjk sublabel="MAHATMA ACADEMY" />
            <p className="text-[13.5px] text-[var(--muted)] max-w-[320px] leading-relaxed">
              {FOOTER_BERANDA.tagline}
            </p>
          </div>

          <div className="md:col-span-4">
            <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-3">
              LAYANAN
            </div>
            <ul className="space-y-2 text-[13.5px]">
              {DAFTAR_LAYANAN.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    className="inline-flex items-center gap-2 text-[#15171C] hover:underline underline-offset-4"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: item.warnaVar }}
                    />
                    <span>{item.labelSingkat}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-3">
              AKSES
            </div>
            <ul className="space-y-2 text-[13.5px] text-[#15171C]">
              <li>
                <Link href="/login" className="hover:underline underline-offset-4">
                  Masuk Portal Sekolah
                </Link>
              </li>
              <li>
                <Link href="/cbt" className="hover:underline underline-offset-4">
                  Masuk CBT Peserta
                </Link>
              </li>
              <li>
                <a href="#prinsip" className="hover:underline underline-offset-4">
                  Panduan &amp; Prinsip
                </a>
              </li>
              <li>
                <a href="#untuk-lembaga" className="hover:underline underline-offset-4">
                  Pengajuan Lembaga
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-[var(--muted)]">
          <span>{FOOTER_BERANDA.hakCipta}</span>
          <span className="font-ljk-mono text-[11px]">harc-ai.mahatma.id</span>
        </div>
      </div>
    </footer>
  );
}
