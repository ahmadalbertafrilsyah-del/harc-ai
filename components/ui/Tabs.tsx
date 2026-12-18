"use client";

import type { ReactNode } from "react";

export type TabItem<T extends string = string> = {
  id: T;
  label: string;
  jumlah?: number | string;
  ikon?: ReactNode;
};

type TabsProps<T extends string = string> = {
  items: Array<TabItem<T>>;
  aktif: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  className?: string;
};

export function Tabs<T extends string = string>({
  items,
  aktif,
  onChange,
  ariaLabel = "Pilihan tab",
  className = "",
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-[18px] bg-white/70 border border-line/80 w-fit max-w-full ${className}`}
    >
      {items.map((item) => {
        const terpilih = item.id === aktif;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={terpilih}
            onClick={() => onChange(item.id)}
            className={`min-h-[44px] px-4 rounded-[14px] text-[15px] inline-flex items-center gap-2 whitespace-nowrap border transition-colors ui-focus cursor-pointer shrink-0 ${
              terpilih
                ? "bg-white border-line/80 text-brand font-extrabold shadow-[0_2px_8px_-2px_rgba(16,40,28,0.18)]"
                : "bg-transparent border-transparent text-text-2 hover:bg-white/80 hover:text-ink font-semibold"
            }`}
          >
            {item.ikon}
            <span>{item.label}</span>
            {item.jumlah !== undefined && (
              <span
                className={`tabular-angka rounded-full px-2 py-0.5 text-[13px] font-bold leading-none ${
                  terpilih ? "bg-primary text-white" : "bg-bg-soft text-text-2"
                }`}
              >
                {item.jumlah}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default Tabs;
