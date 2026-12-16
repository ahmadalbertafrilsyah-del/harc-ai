import { PRINSIP_KERJA } from "@/lib/konten/beranda";

export default function PitaPrinsip() {
  return (
    <section
      id="prinsip"
      aria-label="Prinsip kerja HARC-AI"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pb-16"
    >
      <div className="border-t-[2px] border-[#15171C] pt-6 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        {PRINSIP_KERJA.map((p) => (
          <div key={p.nomor} className="space-y-1.5">
            <div className="flex items-baseline gap-2.5">
              <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">
                {p.nomor}
              </span>
              <h2 className="font-ljk-sans font-bold text-[15.5px] text-[#15171C]">
                {p.judul}
              </h2>
            </div>
            <p className="text-[13.5px] leading-relaxed text-[var(--muted)] pl-6">
              {p.penjelasan}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
