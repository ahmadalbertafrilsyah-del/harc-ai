"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { Button, Modal } from "@/components/ui";

export default function ModalKonfirmasi({
  terbuka,
  totalSoal,
  terisi,
  ragu,
  sedangKumpul,
  onBatal,
  onKumpul,
}: {
  terbuka: boolean;
  totalSoal: number;
  terisi: number;
  ragu: number;
  sedangKumpul: boolean;
  onBatal: () => void;
  onKumpul: () => void;
}) {
  const kosong = Math.max(0, totalSoal - terisi);

  return (
    <Modal
      terbuka={terbuka}
      onTutup={() => {
        if (!sedangKumpul) onBatal();
      }}
      judul="Kumpulkan jawaban sekarang?"
      deskripsi="Setelah dikumpulkan, jawaban tidak dapat diubah lagi. Periksa ringkasan di bawah ini terlebih dahulu."
      ukuran="sm"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={sedangKumpul}
            onClick={onBatal}
          >
            Periksa lagi
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={sedangKumpul}
            onClick={onKumpul}
          >
            {sedangKumpul ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                <span>Mengumpulkan...</span>
              </>
            ) : (
              <span>Ya, kumpulkan</span>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 rounded-xl border border-line bg-bg-soft divide-x divide-line text-center overflow-hidden">
          <div className="py-3.5 px-2">
            <div className="tabular-angka text-[24px] font-bold text-primary leading-none">
              {terisi}
            </div>
            <div className="text-[13px] text-text-2 mt-1.5">Dijawab</div>
          </div>
          <div className="py-3.5 px-2">
            <div className="tabular-angka text-[24px] font-bold text-ragu-ink leading-none">
              {ragu}
            </div>
            <div className="text-[13px] text-text-2 mt-1.5">Ragu-ragu</div>
          </div>
          <div className="py-3.5 px-2">
            <div
              className={`tabular-angka text-[24px] font-bold leading-none ${
                kosong > 0 ? "text-danger" : "text-ink"
              }`}
            >
              {kosong}
            </div>
            <div className="text-[13px] text-text-2 mt-1.5">Belum dijawab</div>
          </div>
        </div>

        {(kosong > 0 || ragu > 0) && (
          <div className="flex items-start gap-2.5 rounded-xl bg-danger-bg px-3.5 py-3 text-[14px] text-danger leading-snug">
            <AlertCircle size={18} className="shrink-0 mt-0.5" />
            <span>
              Masih ada {kosong > 0 ? `${kosong} soal belum dijawab` : ""}
              {kosong > 0 && ragu > 0 ? " dan " : ""}
              {ragu > 0 ? `${ragu} soal ditandai ragu-ragu` : ""}.
            </span>
          </div>
        )}
      </div>
    </Modal>
  );
}
