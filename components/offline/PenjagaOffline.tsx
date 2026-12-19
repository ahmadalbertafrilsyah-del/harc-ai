"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Gamepad2, WifiOff, X } from "lucide-react";
import PermainanOffline from "./PermainanOffline";

/** Jeda sebelum overlay muncul agar gangguan sinyal sesaat tidak memicu layar offline. */
const TUNDA_TAMPIL_MS = 1500;
/** Lama pesan "tersambung kembali" sebelum overlay menghilang. */
const LAMA_PESAN_KEMBALI_MS = 1600;

function sedangUjian(pathname: string | null): boolean {
  if (typeof document === "undefined") return false;
  return (
    document.documentElement.dataset.ujianAktif === "1" ||
    Boolean(pathname?.startsWith("/cbt/ujian"))
  );
}

/**
 * Dipasang sekali di root layout. Saat koneksi putus, menampilkan layar offline
 * berisi permainan "Pelari Ilmu"; saat koneksi pulih, layar hilang sendiri dan
 * pengguna langsung melanjutkan pekerjaannya (halaman tidak dimuat ulang, isian
 * yang sedang dikerjakan tetap utuh).
 *
 * Selama ujian berlangsung hanya ditampilkan pita kecil agar siswa tidak teralihkan.
 */
export default function PenjagaOffline() {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);
  const [kembaliOnline, setKembaliOnline] = useState(false);
  const [diciutkan, setDiciutkan] = useState(false);
  const [halamanOffline, setHalamanOffline] = useState(false);
  const timerTampil = useRef<number | undefined>(undefined);
  const timerKembali = useRef<number | undefined>(undefined);
  const offlineRef = useRef(false);

  useEffect(() => {
    // Halaman /offline (fallback service worker) sudah punya permainannya sendiri.
    setHalamanOffline(Boolean(document.querySelector("[data-halaman-offline]")));
  }, [pathname]);

  useEffect(() => {
    const keOffline = () => {
      window.clearTimeout(timerKembali.current);
      window.clearTimeout(timerTampil.current);
      timerTampil.current = window.setTimeout(() => {
        if (navigator.onLine) return;
        offlineRef.current = true;
        setKembaliOnline(false);
        setDiciutkan(false);
        setOffline(true);
      }, TUNDA_TAMPIL_MS);
    };

    const keOnline = () => {
      window.clearTimeout(timerTampil.current);
      if (!offlineRef.current) return;
      setKembaliOnline(true);
      window.clearTimeout(timerKembali.current);
      timerKembali.current = window.setTimeout(() => {
        offlineRef.current = false;
        setOffline(false);
        setKembaliOnline(false);
      }, LAMA_PESAN_KEMBALI_MS);
    };

    if (!navigator.onLine) keOffline();
    window.addEventListener("offline", keOffline);
    window.addEventListener("online", keOnline);
    return () => {
      window.removeEventListener("offline", keOffline);
      window.removeEventListener("online", keOnline);
      window.clearTimeout(timerTampil.current);
      window.clearTimeout(timerKembali.current);
    };
  }, []);

  if (!offline || halamanOffline) return null;

  // ---------- Mode ujian / diciutkan: pita kecil saja ----------
  if (sedangUjian(pathname) || diciutkan) {
    const ujian = sedangUjian(pathname);
    return (
      <div
        className="fixed left-1/2 -translate-x-1/2 bottom-[max(16px,env(safe-area-inset-bottom))] z-[120] harc-loader-masuk"
        role="status"
        aria-live="polite"
      >
        <div
          className={`flex items-center gap-2.5 rounded-full pl-3.5 pr-2 py-2 shadow-lg border text-[13px] font-semibold ${
            kembaliOnline
              ? "bg-primary text-white border-primary"
              : "bg-ink text-white border-ink"
          }`}
        >
          {kembaliOnline ? <CheckCircle2 size={16} /> : <WifiOff size={16} className="animate-pulse" />}
          <span>
            {kembaliOnline
              ? "Tersambung kembali"
              : ujian
              ? "Koneksi terputus — tetap kerjakan, menyambung otomatis"
              : "Kamu sedang offline"}
          </span>
          {!ujian && !kembaliOnline && (
            <button
              type="button"
              onClick={() => setDiciutkan(false)}
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-white/15 hover:bg-white/25 px-2.5 py-1 text-[12px]"
            >
              <Gamepad2 size={14} /> Main
            </button>
          )}
        </div>
      </div>
    );
  }

  // ---------- Layar offline penuh dengan permainan ----------
  return (
    <div
      className="fixed inset-0 z-[120] bg-bg/90 backdrop-blur-md flex items-center justify-center p-4 harc-loader-masuk"
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-offline"
    >
      <div className="relative w-full max-w-2xl rounded-3xl border border-line bg-bg shadow-2xl p-5 sm:p-7">
        {!kembaliOnline && (
          <button
            type="button"
            onClick={() => setDiciutkan(true)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full border border-line flex items-center justify-center text-text-2 hover:text-ink hover:bg-bg-soft"
            aria-label="Tutup dan lanjut bekerja offline"
          >
            <X size={18} />
          </button>
        )}

        <div className="flex items-center gap-3 pr-10">
          <span
            className={`relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-colors ${
              kembaliOnline ? "bg-primary text-white" : "bg-ragu-bg text-ragu-ink border border-ragu-line"
            }`}
          >
            {kembaliOnline ? <CheckCircle2 size={22} /> : <WifiOff size={22} />}
            {!kembaliOnline && (
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-gold">
                <span className="absolute inset-0 rounded-full bg-gold animate-ping" />
              </span>
            )}
          </span>
          <div>
            <h2 id="judul-offline" className="text-[18px] sm:text-[20px] font-extrabold text-ink leading-tight">
              {kembaliOnline ? "Tersambung kembali!" : "Ups, kamu sedang offline"}
            </h2>
            <p className="text-[13px] sm:text-[14px] text-text-2" role="status" aria-live="polite">
              {kembaliOnline
                ? "Melanjutkan pekerjaanmu…"
                : "Pekerjaanmu aman. Sambil menunggu, ayo main Pelari Ilmu!"}
            </p>
          </div>
        </div>

        <div className={`mt-5 transition-opacity duration-300 ${kembaliOnline ? "opacity-40" : "opacity-100"}`}>
          <PermainanOffline dijeda={kembaliOnline} />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-[12px] text-text-2">
          <span className="inline-flex items-center gap-2">
            <span className="relative flex w-2.5 h-2.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                  kembaliOnline ? "bg-primary" : "bg-gold"
                }`}
              />
              <span
                className={`relative inline-flex rounded-full w-2.5 h-2.5 ${kembaliOnline ? "bg-primary" : "bg-gold"}`}
              />
            </span>
            {kembaliOnline ? "Online" : "Menunggu koneksi… otomatis lanjut saat online"}
          </span>
          {!kembaliOnline && (
            <button
              type="button"
              onClick={() => setDiciutkan(true)}
              className="font-semibold text-primary hover:underline"
            >
              Lanjut bekerja offline
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
