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
      className={`flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 ${className}`}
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
            className={`min-h-[44px] px-4 rounded-[12px] text-[15px] inline-flex items-center gap-2 whitespace-nowrap border-2 transition-colors ui-focus cursor-pointer shrink-0 ${
              terpilih
                ? "bg-mint border-primary text-brand font-extrabold"
                : "bg-bg border-line text-text-2 hover:border-line-strong hover:text-ink font-semibold"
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
