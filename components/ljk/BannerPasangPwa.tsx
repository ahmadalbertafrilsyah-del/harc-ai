"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const KUNCI_TUTUP = "harc-pwa-install-dismissed";

export default function BannerPasangPwa() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosManual, setIsIosManual] = useState(false);
  const [ditutup, setDitutup] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const sudahStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (sudahStandalone) return;

    try {
      if (localStorage.getItem(KUNCI_TUTUP) === "1") return;
    } catch {
      /* abaikan */
    }

    const ua = window.navigator.userAgent || "";
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    if (isIos && isSafari) {
      setIsIosManual(true);
      setDitutup(false);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsIosManual(false);
      setDitutup(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const tutup = () => {
    setDitutup(true);
    try {
      localStorage.setItem(KUNCI_TUTUP, "1");
    } catch {
      /* abaikan */
    }
  };

  const pasang = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDitutup(true);
    }
    setDeferredPrompt(null);
  };

  if (ditutup || (!deferredPrompt && !isIosManual)) return null;

  return (
    <div className="border-b border-[var(--rule)] bg-[var(--sheet)]">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 text-[13px] text-[#15171C]">
          {isIosManual ? (
            <>
              <Share size={16} strokeWidth={2} className="text-[var(--ljk-ink)] shrink-0" />
              <p className="truncate sm:whitespace-normal">
                Pasang <strong>HARC-AI</strong> di layar utama: ketuk{" "}
                <span className="font-semibold">Bagikan</span> lalu{" "}
                <span className="font-semibold">Tambah ke Layar Utama</span>.
              </p>
            </>
          ) : (
            <>
              <Download size={16} strokeWidth={2} className="text-[var(--ljk-ink)] shrink-0" />
              <p className="truncate sm:whitespace-normal">
                Pasang aplikasi <strong>HARC-AI</strong> agar akses ujian CBT lebih cepat di perangkatmu.
              </p>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={pasang}
              className="ljk-btn-primary px-3 py-1.5 text-[12px] min-h-[34px]"
            >
              Pasang
            </button>
          )}
          <button
            type="button"
            onClick={tutup}
            aria-label="Tutup banner pasang aplikasi"
            className="p-1.5 text-[var(--muted)] hover:text-[#15171C] rounded-[6px]"
          >
            <X size={16} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}
