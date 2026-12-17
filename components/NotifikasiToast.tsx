"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { MuatanToast, TipeToast } from "@/lib/notifikasiPwa";

type ItemToast = {
  id: number;
  tipe: TipeToast;
  judul: string;
  pesan: string;
  durasiMs: number;
};

function tebakTipePesan(teks: string): TipeToast {
  const lower = teks.toLowerCase();
  if (
    /gagal|salah|error|habis|ditolak|tidak ditemukan|tidak valid|kesalahan|kosong|maksimal|harus berupa|izinkan/.test(
      lower
    )
  ) {
    return "error";
  }
  if (
    /berhasil|tersimpan|sukses|disetujui|diperbarui|terkirim|bergabung|terunggah/.test(
      lower
    )
  ) {
    return "sukses";
  }
  return "info";
}

function IkonToast({ tipe }: { tipe: TipeToast }) {
  if (tipe === "sukses") {
    return (
      <div className="w-10 h-10 rounded-xl bg-mint text-brand flex items-center justify-center shrink-0">
        <CheckCircle2 size={20} strokeWidth={2.2} />
      </div>
    );
  }
  if (tipe === "error") {
    return (
      <div className="w-10 h-10 rounded-xl bg-danger-bg text-danger flex items-center justify-center shrink-0">
        <AlertCircle size={20} strokeWidth={2.2} />
      </div>
    );
  }
  return (
    <div className="w-10 h-10 rounded-xl bg-role-blue-bg text-role-blue-ink flex items-center justify-center shrink-0">
      <Info size={20} strokeWidth={2.2} />
    </div>
  );
}

export default function NotifikasiToast() {
  const [daftar, setDaftar] = useState<ItemToast[]>([]);
  const seqRef = useRef(0);

  const hapus = useCallback((id: number) => {
    setDaftar((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const tambah = useCallback(
    (muatan: MuatanToast) => {
      const teks = String(muatan.pesan || "").replace(/✅\s*/g, "").trim();
      if (!teks) return;
      const tipe: TipeToast = muatan.tipe || tebakTipePesan(teks);
      const judul =
        muatan.judul ||
        (tipe === "sukses"
          ? "Berhasil tersimpan"
          : tipe === "error"
            ? "Perlu perhatian"
            : "Informasi");
      const durasiMs = muatan.durasiMs || (tipe === "error" ? 4600 : 3400);
      const id = ++seqRef.current;

      setDaftar((prev) => [
        ...prev.slice(-2),
        { id, tipe, judul, pesan: teks, durasiMs },
      ]);
      window.setTimeout(() => hapus(id), durasiMs);
    },
    [hapus]
  );

  useEffect(() => {
    const onCustomToast = (ev: Event) => {
      const detail = (ev as CustomEvent<MuatanToast>).detail;
      if (detail) tambah(detail);
    };
    window.addEventListener("harc:toast", onCustomToast);

    const alertAsli = window.alert;
    window.alert = (pesan?: unknown) => {
      tambah({ pesan: String(pesan ?? "") });
    };

    return () => {
      window.removeEventListener("harc:toast", onCustomToast);
      window.alert = alertAsli;
    };
  }, [tambah]);

  return (
    <div
      className="fixed top-[calc(env(safe-area-inset-top,0px)+1rem)] inset-x-3 sm:left-auto sm:right-5 sm:w-full max-w-sm mx-auto sm:mx-0 z-[120] pointer-events-none flex flex-col gap-2.5"
      aria-live="polite"
      aria-atomic="true"
    >
      <AnimatePresence initial={false}>
        {daftar.map((item) => {
          const aksen =
            item.tipe === "sukses"
              ? { border: "border-primary/30", bar: "bg-primary", title: "text-brand" }
              : item.tipe === "error"
                ? { border: "border-danger/30", bar: "bg-danger", title: "text-danger" }
                : { border: "border-line-strong", bar: "bg-primary", title: "text-ink" };

          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: -18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto relative overflow-hidden rounded-2xl bg-bg border ${aksen.border} shadow-lg p-3.5 pr-10 flex items-start gap-3`}
            >
              <IkonToast tipe={item.tipe} />

              <div className="min-w-0 flex-1 pt-0.5">
                <p className={`text-[14px] font-bold leading-snug ${aksen.title}`}>
                  {item.judul}
                </p>
                <p className="text-[14px] text-text-2 leading-snug mt-0.5 whitespace-pre-line break-words">
                  {item.pesan}
                </p>
              </div>

              <button
                type="button"
                onClick={() => hapus(item.id)}
                className="absolute top-2 right-2 p-1.5 rounded-lg text-text-2 hover:text-ink hover:bg-bg-soft transition-colors"
                aria-label="Tutup notifikasi"
              >
                <X size={16} />
              </button>

              <motion.span
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: item.durasiMs / 1000, ease: "linear" }}
                className={`absolute bottom-0 left-0 right-0 h-1 origin-left ${aksen.bar}`}
                aria-hidden="true"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
