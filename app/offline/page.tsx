"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, WifiOff } from "lucide-react";
import { Brand, Button } from "@/components/ui";
import PermainanOffline from "@/components/offline/PermainanOffline";

/**
 * Halaman cadangan yang disajikan service worker ketika pengguna membuka halaman
 * tanpa koneksi. Begitu online kembali, halaman tujuan semula dibuka otomatis.
 */

/**
 * Kembali ke halaman yang semula dituju. Service worker menitipkan alamatnya di
 * window.__harcUrlAsal karena Next.js mengganti alamat bilah browser menjadi /offline.
 */
function bukaHalamanTujuan() {
  const asal = (window as unknown as { __harcUrlAsal?: string }).__harcUrlAsal;
  if (asal) window.location.replace(asal);
  else if (window.location.pathname === "/offline") window.location.replace("/");
  else window.location.reload();
}

export default function HalamanOffline() {
  const [kembaliOnline, setKembaliOnline] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const keOnline = () => {
      if (timer !== undefined) return; // sudah dijadwalkan
      setKembaliOnline(true);
      timer = window.setTimeout(bukaHalamanTujuan, 1200);
    };
    const keOffline = () => {
      window.clearTimeout(timer);
      timer = undefined;
      setKembaliOnline(false);
    };
    window.addEventListener("online", keOnline);
    window.addEventListener("offline", keOffline);

    // Event "online" kadang tidak terpicu (mis. Wi-Fi tersambung tetapi belum ada internet).
    // Periksa berkala dengan permintaan ringan.
    const cek = window.setInterval(async () => {
      if (!navigator.onLine) return;
      try {
        const res = await fetch(`/manifest.webmanifest?cek=${Date.now()}`, { cache: "no-store" });
        if (res.ok) keOnline();
      } catch {
        /* masih offline */
      }
    }, 5000);

    return () => {
      window.removeEventListener("online", keOnline);
      window.removeEventListener("offline", keOffline);
      window.clearTimeout(timer);
      window.clearInterval(cek);
    };
  }, []);

  return (
    <main
      data-halaman-offline
      className="min-h-[100dvh] bg-bg-soft flex items-center justify-center px-4 py-8 text-ink"
    >
      <div className="w-full max-w-2xl rounded-3xl border border-line bg-bg shadow-sm p-5 sm:p-7 harc-loader-masuk">
        <div className="flex items-center justify-between gap-3">
          <Brand />
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-bold ${
              kembaliOnline
                ? "bg-primary text-white"
                : "bg-ragu-bg text-ragu-ink border border-ragu-line"
            }`}
          >
            {kembaliOnline ? <CheckCircle2 size={14} /> : <WifiOff size={14} />}
            {kembaliOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="mt-5">
          <h1 className="text-[20px] sm:text-[22px] font-extrabold text-ink leading-tight">
            {kembaliOnline ? "Tersambung kembali! Membuka halamanmu…" : "Koneksi internet terputus"}
          </h1>
          <p className="mt-1 text-[14px] text-text-2 leading-relaxed">
            {kembaliOnline
              ? "Sebentar, HARC-AI sedang melanjutkan ke halaman yang kamu buka."
              : "Halaman akan terbuka otomatis saat koneksi kembali. Sambil menunggu, ayo main Pelari Ilmu!"}
          </p>
        </div>

        <div className="mt-5">
          <PermainanOffline dijeda={kembaliOnline} />
        </div>

        <div className="mt-5">
          <Button type="button" fullWidth variant="secondary" onClick={bukaHalamanTujuan}>
            <RefreshCw size={17} className={kembaliOnline ? "animate-spin" : ""} />
            <span>Coba muat ulang sekarang</span>
          </Button>
        </div>
      </div>
    </main>
  );
}
