"use client";

import { useState, useEffect } from "react";
import { BellRing, CheckCircle2, Send, AlertTriangle } from "lucide-react";
import {
  kirimNotifikasiPwa,
  mintaIzinNotifikasi,
  tampilkanNotifikasi,
} from "@/lib/notifikasiPwa";
import { Badge, Button, Card } from "@/components/ui";

/** Kartu manajemen & uji notifikasi PWA pada halaman Pengaturan. */
export default function KartuNotifikasiPwa({
  urlTujuan = "/dashboard",
}: {
  urlTujuan?: string;
}) {
  const [status, setStatus] = useState<NotificationPermission | "unsupported">(
    "default"
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStatus("unsupported");
      return;
    }
    setStatus(Notification.permission);
  }, []);

  const aktifkan = async () => {
    const res = await mintaIzinNotifikasi();
    setStatus(res);
    if (res === "granted") {
      tampilkanNotifikasi({
        tipe: "sukses",
        judul: "Notifikasi aplikasi diaktifkan",
        pesan: "Notifikasi akan muncul saat ada pembaruan ujian atau validasi.",
      });
      await kirimNotifikasiPwa({
        judul: "Notifikasi HARC-AI Siap",
        isi: "Aplikasi terhubung dengan notifikasi perangkat Anda.",
        url: urlTujuan,
      });
    } else if (res === "denied") {
      tampilkanNotifikasi({
        tipe: "error",
        judul: "Izin notifikasi diblokir",
        pesan:
          "Buka pengaturan aplikasi/situs di browser HP untuk mengizinkan notifikasi.",
      });
    }
  };

  const ujiNotifikasi = async () => {
    const ok = await kirimNotifikasiPwa({
      judul: "Uji Notifikasi HARC-AI",
      isi: "Notifikasi berjalan normal di aplikasi HP Anda.",
      url: urlTujuan,
    });
    if (ok) {
      tampilkanNotifikasi({
        tipe: "sukses",
        judul: "Notifikasi uji terkirim",
        pesan: "Periksa panel notifikasi pada perangkat Anda.",
      });
    }
  };

  return (
    <Card
      padding="md"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <span className="w-11 h-11 rounded-xl bg-mint text-brand flex items-center justify-center shrink-0">
          <BellRing size={20} />
        </span>
        <div className="min-w-0">
          <h3 className="font-bold text-ink text-[16px] flex items-center gap-2 flex-wrap">
            <span>Notifikasi aplikasi HP (PWA)</span>
            {status === "granted" && (
              <Badge variant="siap">
                <CheckCircle2 size={13} /> Aktif
              </Badge>
            )}
            {status === "denied" && (
              <Badge variant="bahaya">
                <AlertTriangle size={13} /> Diblokir
              </Badge>
            )}
          </h3>
          <p className="text-[14px] text-text-2 mt-1 leading-relaxed">
            {status === "unsupported"
              ? "Browser ini belum mendukung Web Notification secara langsung."
              : status === "granted"
                ? "Notifikasi aktif. Anda akan diberi tahu saat ada asesmen baru atau validasi perangkat."
                : status === "denied"
                  ? "Izin notifikasi ditolak. Aktifkan melalui Pengaturan Situs browser atau Info Aplikasi di HP."
                  : "Aktifkan agar pembaruan tugas, asesmen, dan validasi tampil di panel notifikasi HP."}
          </p>
        </div>
      </div>

      <div className="shrink-0 w-full sm:w-auto">
        {status === "granted" ? (
          <Button
            type="button"
            variant="secondary"
            onClick={ujiNotifikasi}
            className="w-full sm:w-auto"
          >
            <Send size={16} />
            <span>Uji notifikasi</span>
          </Button>
        ) : status !== "unsupported" ? (
          <Button
            type="button"
            onClick={aktifkan}
            className="w-full sm:w-auto"
          >
            <BellRing size={16} />
            <span>Aktifkan notifikasi</span>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
