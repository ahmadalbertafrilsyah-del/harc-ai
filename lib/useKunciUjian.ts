"use client";

/**
 * Penguncian layar selama E-Ujian (CBT) siswa — HP, tablet, maupun laptop.
 *
 * Browser tidak mengizinkan halaman web memblokir total perpindahan aplikasi
 * atau tab, jadi strateginya: CEGAH yang bisa dicegah, DETEKSI sisanya, lalu
 * TINDAK secara konsisten.
 *
 *  - Cegah : layar penuh, klik kanan, salin/tempel, seleksi teks, pintasan
 *            keyboard umum (DevTools, cetak, simpan, cari), tombol kembali,
 *            dan konfirmasi saat menutup/memuat ulang halaman.
 *  - Deteksi: pindah tab/aplikasi (visibilitychange), pindah jendela atau
 *            split-screen (blur), dan keluar dari layar penuh.
 *  - Tindak: setiap pelanggaran dicatat, layar ujian dikunci sampai siswa
 *            kembali, dan setelah batas tercapai jawaban dikumpulkan otomatis.
 *            Seluruh catatan ikut tersimpan agar guru bisa meninjaunya.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type JenisPelanggaran = "pindah-tab" | "pindah-jendela" | "keluar-layar-penuh";

export type CatatanPelanggaran = { jenis: JenisPelanggaran; waktu: string };

export const LABEL_PELANGGARAN: Record<JenisPelanggaran, string> = {
  "pindah-tab": "Meninggalkan halaman ujian (pindah tab / aplikasi)",
  "pindah-jendela": "Berpindah ke jendela atau layar lain",
  "keluar-layar-penuh": "Keluar dari mode layar penuh",
};

type Opsi = {
  aktif: boolean;
  /** Pelanggaran ke-N yang memicu pengumpulan otomatis. */
  batas?: number;
  onBatasTercapai: () => void;
};

const JEDA_ANTAR_PELANGGARAN_MS = 1500;

function elemenLayarPenuh(): Element | null {
  const d = document as any;
  return document.fullscreenElement || d.webkitFullscreenElement || null;
}

export function dukungLayarPenuh(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.documentElement as any;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

/** Harus dipanggil langsung dari aksi pengguna (klik), aturan browser. */
export async function masukLayarPenuh(): Promise<boolean> {
  if (!dukungLayarPenuh() || elemenLayarPenuh()) return Boolean(elemenLayarPenuh());
  const el = document.documentElement as any;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: "hide" });
    else await el.webkitRequestFullscreen();
    // Kunci orientasi bila didukung (Android); diabaikan bila tidak.
    try { await (screen.orientation as any)?.lock?.("portrait"); } catch { /* tidak didukung */ }
    return true;
  } catch {
    return false;
  }
}

export async function keluarLayarPenuh(): Promise<void> {
  if (!elemenLayarPenuh()) return;
  const d = document as any;
  try {
    if (document.exitFullscreen) await document.exitFullscreen();
    else await d.webkitExitFullscreen?.();
  } catch { /* abaikan */ }
}

export function useKunciUjian({ aktif, batas = 3, onBatasTercapai }: Opsi) {
  const [pelanggaran, setPelanggaran] = useState<CatatanPelanggaran[]>([]);
  const [terkunci, setTerkunci] = useState<CatatanPelanggaran | null>(null);

  const pelanggaranRef = useRef<CatatanPelanggaran[]>([]);
  const terakhirRef = useRef(0);
  const jedaRef = useRef(false);
  const pernahLayarPenuhRef = useRef(false);
  const onBatasRef = useRef(onBatasTercapai);
  useEffect(() => { onBatasRef.current = onBatasTercapai; }, [onBatasTercapai]);

  const catat = useCallback((jenis: JenisPelanggaran) => {
    if (jedaRef.current) return;
    const sekarang = Date.now();
    // blur + visibilitychange biasanya datang beruntun untuk satu kejadian.
    if (sekarang - terakhirRef.current < JEDA_ANTAR_PELANGGARAN_MS) return;
    terakhirRef.current = sekarang;

    const entri: CatatanPelanggaran = { jenis, waktu: new Date().toISOString() };
    const baru = [...pelanggaranRef.current, entri];
    pelanggaranRef.current = baru;
    setPelanggaran(baru);
    setTerkunci(entri);
    if (baru.length === batas) onBatasRef.current();
  }, [batas]);

  /** Bungkus dialog bawaan (confirm/alert) agar tidak terhitung pindah jendela. */
  const tanpaPengawasan = useCallback(<T,>(fn: () => T): T => {
    jedaRef.current = true;
    try {
      return fn();
    } finally {
      setTimeout(() => { jedaRef.current = false; }, 600);
    }
  }, []);

  const mulai = useCallback(async () => {
    pelanggaranRef.current = [];
    terakhirRef.current = 0;
    setPelanggaran([]);
    setTerkunci(null);
    pernahLayarPenuhRef.current = await masukLayarPenuh();
  }, []);

  const kembaliKeUjian = useCallback(async () => {
    if (pernahLayarPenuhRef.current || dukungLayarPenuh()) {
      const ok = await masukLayarPenuh();
      if (ok) pernahLayarPenuhRef.current = true;
    }
    terakhirRef.current = Date.now();
    setTerkunci(null);
  }, []);

  useEffect(() => {
    if (!aktif) return;

    const saatVisibilitas = () => {
      if (document.visibilityState === "hidden") catat("pindah-tab");
    };

    let timerBlur: ReturnType<typeof setTimeout> | undefined;
    const saatBlur = () => {
      clearTimeout(timerBlur);
      // Beri jeda singkat: picker <select> bawaan HP dapat memicu blur palsu.
      timerBlur = setTimeout(() => {
        if (!document.hasFocus() && document.visibilityState === "visible") catat("pindah-jendela");
      }, 400);
    };

    const saatLayarPenuhBerubah = () => {
      if (pernahLayarPenuhRef.current && !elemenLayarPenuh()) catat("keluar-layar-penuh");
    };

    const blokir = (e: Event) => e.preventDefault();

    const saatTombol = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const terlarang =
        k === "f12" ||
        k === "printscreen" ||
        (mod && ["c", "x", "v", "a", "p", "s", "u", "f", "g"].includes(k)) ||
        (mod && e.shiftKey && ["i", "j", "c", "k"].includes(k)) ||
        (e.altKey && k === "tab");
      if (terlarang) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const saatTutup = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    // Penanda global: layar offline hanya menampilkan pita kecil selama ujian.
    document.documentElement.dataset.ujianAktif = "1";

    // Tombol kembali (HP & browser): tetap di halaman ujian.
    history.pushState({ kunciUjian: true }, "", location.href);
    const saatKembali = () => history.pushState({ kunciUjian: true }, "", location.href);

    document.addEventListener("visibilitychange", saatVisibilitas);
    window.addEventListener("blur", saatBlur);
    document.addEventListener("fullscreenchange", saatLayarPenuhBerubah);
    document.addEventListener("webkitfullscreenchange", saatLayarPenuhBerubah);
    document.addEventListener("contextmenu", blokir);
    document.addEventListener("copy", blokir);
    document.addEventListener("cut", blokir);
    document.addEventListener("paste", blokir);
    document.addEventListener("dragstart", blokir);
    document.addEventListener("keydown", saatTombol, true);
    window.addEventListener("beforeunload", saatTutup);
    window.addEventListener("popstate", saatKembali);

    return () => {
      clearTimeout(timerBlur);
      delete document.documentElement.dataset.ujianAktif;
      document.removeEventListener("visibilitychange", saatVisibilitas);
      window.removeEventListener("blur", saatBlur);
      document.removeEventListener("fullscreenchange", saatLayarPenuhBerubah);
      document.removeEventListener("webkitfullscreenchange", saatLayarPenuhBerubah);
      document.removeEventListener("contextmenu", blokir);
      document.removeEventListener("copy", blokir);
      document.removeEventListener("cut", blokir);
      document.removeEventListener("paste", blokir);
      document.removeEventListener("dragstart", blokir);
      document.removeEventListener("keydown", saatTombol, true);
      window.removeEventListener("beforeunload", saatTutup);
      window.removeEventListener("popstate", saatKembali);
    };
  }, [aktif, catat]);

  // Keluar dari layar penuh saat ujian berakhir.
  useEffect(() => {
    if (!aktif) {
      pernahLayarPenuhRef.current = false;
      void keluarLayarPenuh();
    }
  }, [aktif]);

  return {
    pelanggaran,
    pelanggaranRef,
    terkunci,
    sisaKesempatan: Math.max(0, batas - pelanggaran.length),
    batas,
    mulai,
    kembaliKeUjian,
    tanpaPengawasan,
  };
}
