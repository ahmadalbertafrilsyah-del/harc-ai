"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CornerDownLeft, Search, type LucideIcon } from "lucide-react";

export type ItemPalet = {
  nama: string;
  href: string;
  ikon: LucideIcon;
  grup: string;
};

type Props = {
  terbuka: boolean;
  onTutup: () => void;
  items: ItemPalet[];
};

function normal(t: string) {
  return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export default function PaletPerintah({ terbuka, onTutup, items }: Props) {
  const router = useRouter();
  const [kata, setKata] = useState("");
  const [pilih, setPilih] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const daftarRef = useRef<HTMLDivElement>(null);

  const hasil = useMemo(() => {
    const q = normal(kata.trim());
    if (!q) return items;
    return items.filter((i) => normal(`${i.nama} ${i.grup}`).includes(q));
  }, [kata, items]);

  useEffect(() => {
    if (terbuka) {
      setKata("");
      setPilih(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [terbuka]);

  useEffect(() => setPilih(0), [kata]);

  useEffect(() => {
    daftarRef.current
      ?.querySelector<HTMLElement>(`[data-indeks="${pilih}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [pilih]);

  const buka = (item?: ItemPalet) => {
    if (!item) return;
    onTutup();
    router.push(item.href);
  };

  // kelompokkan per grup, tapi indeks tetap urut global
  const grupUrut: Array<{ grup: string; isi: Array<{ item: ItemPalet; i: number }> }> = [];
  hasil.forEach((item, i) => {
    let g = grupUrut.find((x) => x.grup === item.grup);
    if (!g) grupUrut.push((g = { grup: item.grup, isi: [] }));
    g.isi.push({ item, i });
  });

  return (
    <AnimatePresence>
      {terbuka && (
        <motion.div
          className="fixed inset-0 z-[60] bg-ink/40 backdrop-blur-sm flex items-start justify-center p-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onTutup();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Cari menu"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="w-full max-w-[560px] bg-bg rounded-[24px] border border-line/80 shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 sm:px-5 border-b border-line">
              <Search size={20} strokeWidth={2.2} className="text-text-2 shrink-0" />
              <input
                ref={inputRef}
                value={kata}
                onChange={(e) => setKata(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setPilih((p) => (hasil.length ? (p + 1) % hasil.length : 0));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setPilih((p) => (hasil.length ? (p - 1 + hasil.length) % hasil.length : 0));
                  } else if (e.key === "Enter") {
                    e.preventDefault();
                    buka(hasil[pilih]);
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    onTutup();
                  }
                }}
                placeholder="Cari menu atau halaman…"
                aria-label="Kata kunci"
                className="flex-1 min-w-0 h-[58px] bg-transparent text-[16px] text-ink placeholder:text-text-2/70 outline-none"
              />
              <kbd className="hidden sm:inline-flex items-center rounded-[8px] border border-line bg-bg-soft px-2 py-1 text-[12px] font-bold text-text-2">
                Esc
              </kbd>
            </div>

            <div ref={daftarRef} className="max-h-[min(60vh,420px)] overflow-y-auto no-scrollbar p-2">
              {hasil.length === 0 ? (
                <p className="px-4 py-10 text-center text-[15px] text-text-2">
                  Tidak ada menu yang cocok dengan “{kata}”.
                </p>
              ) : (
                grupUrut.map((g) => (
                  <div key={g.grup} className="mb-1">
                    <div className="px-3 pt-2 pb-1 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-text-2/80">
                      {g.grup}
                    </div>
                    {g.isi.map(({ item, i }) => {
                      const Ikon = item.ikon;
                      const aktif = i === pilih;
                      return (
                        <button
                          key={item.href + item.nama}
                          type="button"
                          data-indeks={i}
                          onMouseMove={() => setPilih(i)}
                          onClick={() => buka(item)}
                          className={`w-full min-h-[48px] px-3 rounded-[14px] flex items-center gap-3 text-left text-[15px] transition-colors cursor-pointer ${
                            aktif ? "bg-mint text-brand font-extrabold" : "text-ink font-semibold"
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-[11px] flex items-center justify-center shrink-0 ${
                              aktif ? "bg-primary text-white" : "bg-bg-soft text-text-2"
                            }`}
                          >
                            <Ikon size={18} strokeWidth={2.2} />
                          </span>
                          <span className="flex-1 truncate">{item.nama}</span>
                          {aktif && <CornerDownLeft size={16} strokeWidth={2.2} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            <div className="hidden sm:flex items-center gap-4 px-5 py-2.5 border-t border-line bg-bg-soft text-[12.5px] font-semibold text-text-2">
              <span>↑ ↓ pilih</span>
              <span>Enter buka</span>
              <span>Esc tutup</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
