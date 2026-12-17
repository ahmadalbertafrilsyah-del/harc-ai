"use client";

import { WifiOff, RefreshCw } from "lucide-react";
import { Brand, Button, Card } from "@/components/ui";

export default function HalamanOffline() {
  return (
    <main className="min-h-[100dvh] bg-bg-soft flex items-center justify-center px-4 py-10 text-ink">
      <Card padding="lg" className="max-w-md w-full text-center space-y-5 shadow-sm">
        <div className="flex items-center justify-center">
          <Brand />
        </div>

        <div className="w-14 h-14 mx-auto rounded-2xl bg-ragu-bg border border-ragu-line text-ragu-ink flex items-center justify-center">
          <WifiOff size={26} />
        </div>

        <div className="space-y-2">
          <h1 className="text-[22px] font-extrabold text-ink">
            Koneksi internet terputus
          </h1>
          <p className="text-[15px] text-text-2 leading-relaxed">
            HARC-AI memerlukan koneksi internet untuk menyinkronkan perangkat
            ajar, soal CBT, dan nilai terbaru Anda.
          </p>
        </div>

        <Button
          type="button"
          fullWidth
          onClick={() => window.location.reload()}
        >
          <RefreshCw size={17} />
          <span>Coba muat ulang</span>
        </Button>
      </Card>
    </main>
  );
}
