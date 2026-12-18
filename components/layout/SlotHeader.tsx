"use client";

import { createContext, useContext } from "react";

/**
 * Slot header dasbor: AppShell menyediakan elemen tujuan,
 * PageHeader memindahkan judul & tombol aksinya ke sana lewat portal.
 */
export type SlotHeaderValue = {
  elJudul: HTMLElement | null;
  elAksi: HTMLElement | null;
  daftar: () => () => void;
};

export const SlotHeaderContext = createContext<SlotHeaderValue | null>(null);

export function useSlotHeader() {
  return useContext(SlotHeaderContext);
}
