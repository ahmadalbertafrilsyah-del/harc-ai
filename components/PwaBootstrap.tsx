"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing, X } from "lucide-react";
import {
  kirimNotifikasiPwa,
  mintaIzinNotifikasi,
  tampilkanNotifikasi,
} from "@/lib/notifikasiPwa";

const KUNCI_TUNDA = "harc-notif-tunda";

/** Mendaftarkan service worker PWA serta menawarkan aktivasi notifikasi pada aplikasi terinstal. */
export default function PwaBootstrap() {
  const pathname = usePathname();
  const [tampilPrompt, setTampilPrompt] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    // updateViaCache "none": sw.js selalu diambil dari server, tidak dari cache HTTP,
    // sehingga versi baru setelah deploy langsung terpasang.
    navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});

    const periksaVersiBaru = () => {
      if (!navigator.onLine) return;
      navigator.serviceWorker.getRegistration()
        .then((reg) => reg?.update())
        .catch(() => {});
    };

    // Segarkan salinan halaman offline (dan permainannya) sekali per sesi, saat online.
    navigator.serviceWorker.ready
      .then((reg) => {
        periksaVersiBaru();
        if (!navigator.onLine) return;
        if (sessionStorage.getItem("harc-offline-segar") === "1") return;
        sessionStorage.setItem("harc-offline-segar", "1");
        reg.active?.postMessage({ type: "segarkan-offline" });
      })
      .catch(() => {});

    window.addEventListener("online", periksaVersiBaru);
    return () => window.removeEventListener("online", periksaVersiBaru);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!pathname?.startsWith("/dashboard") || document.querySelector("[data-halaman-offline]")) {
      setTampilPrompt(false);
      return;
    }
    if (!("Notification" in window) || Notification.permission !== "default") {
      setTampilPrompt(false);
      return;
    }
    try {
      if (localStorage.getItem(KUNCI_TUNDA) === "1") return;
    } catch {
      /* abaikan */
    }

    const timer = window.setTimeout(() => setTampilPrompt(true), 1200);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const aktifkan = async () => {
    const hasil = await mintaIzinNotifikasi();
    setTampilPrompt(false);
    if (hasil === "granted") {
      tampilkanNotifikasi({
        tipe: "sukses",
        judul: "Notifikasi aplikasi aktif",
        pesan:
          "Kamu akan menerima pemberitahuan asesmen, validasi modul, dan pembaruan penting langsung di HP.",
      });
      void kirimNotifikasiPwa({
        judul: "Notifikasi HARC-AI Aktif",
        isi: "Pemberitahuan tugas, asesmen, dan validasi perangkat ajar siap diterima.",
        url: pathname || "/dashboard",
      });
    } else if (hasil === "denied") {
      tampilkanNotifikasi({
        tipe: "error",
        judul: "Izin notifikasi ditolak",
        pesan:
          "Aktifkan izin notifikasi melalui pengaturan situs/aplikasi di browser HP bila ingin menerimanya.",
      });
    }
  };

  const tunda = () => {
    setTampilPrompt(false);
    try {
      localStorage.setItem(KUNCI_TUNDA, "1");
    } catch {
      /* abaikan */
    }
  };

  if (!tampilPrompt) return null;

  return (
    <div className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px)+0.5rem)] md:bottom-5 inset-x-3 md:left-auto md:right-5 md:w-full max-w-sm mx-auto md:mx-0 z-50">
      <div className="bg-bg text-ink border border-line-strong rounded-2xl shadow-lg p-3.5 flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-mint text-brand flex items-center justify-center shrink-0">
          <BellRing size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-tight">
            Aktifkan notifikasi aplikasi
          </p>
          <p className="text-[13px] text-text-2 mt-0.5 leading-snug">
            Terima info asesmen baru &amp; validasi modul langsung di HP.
          </p>
        </div>
        <button
          type="button"
          onClick={aktifkan}
          className="px-3.5 py-2 min-h-[38px] rounded-[10px] bg-primary hover:bg-primary-hover text-white text-[13px] font-bold shrink-0 transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          Aktifkan
        </button>
        <button
          type="button"
          onClick={tunda}
          className="p-1.5 text-text-2 hover:text-ink rounded-lg shrink-0"
          aria-label="Nanti saja"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
