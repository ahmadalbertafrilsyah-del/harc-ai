"use client";

import { DAFTAR_LAYANAN } from "@/lib/konten/beranda";
import { useScrollSpy } from "@/components/beranda/useScrollSpy";

const IDS = DAFTAR_LAYANAN.map((l) => l.id);

/**
 * Chip map yang menempel di bawah header khusus HP (< md)
 * untuk loncat antarbab layanan dengan indikator aktif mengikuti scroll.
 */
export default function ChipBabHP() {
  const aktif = useScrollSpy(IDS, IDS[0]);

  return (
    <div className="md:hidden sticky top-16 z-30 bg-[var(--paper)]/95 border-y border-[var(--rule)]">
      <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
        {DAFTAR_LAYANAN.map((item) => {
          const isAktif = aktif === item.id;
          return (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-[6px] border text-[12px] font-semibold transition-colors ${
                isAktif
                  ? "bg-[#15171C] border-[#15171C] text-[var(--paper)]"
                  : "bg-[var(--sheet)] border-[var(--rule)] text-[#15171C]"
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{
                  backgroundColor: isAktif ? "var(--paper)" : item.warnaVar,
                }}
              />
              <span>{item.labelSingkat}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
