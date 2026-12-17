"use client";

import { soalKeHtml } from "@/lib/soal";
import { Button, Card, Modal } from "@/components/ui";

export type ItemWacana = {
  teks: string;
  nomor: number[];
};

export default function ModalWacana({
  terbuka,
  daftar,
  onTutup,
}: {
  terbuka: boolean;
  daftar: ItemWacana[];
  onTutup: () => void;
}) {
  return (
    <Modal
      terbuka={terbuka}
      onTutup={onTutup}
      judul="Teks & Bacaan Ujian"
      deskripsi="Baca kembali teks wacana untuk soal terkait."
      ukuran="lg"
      footer={
        <Button variant="primary" onClick={onTutup}>
          Kembali ke soal
        </Button>
      }
    >
      <div className="space-y-4">
        {daftar.map((w, idx) => {
          const rentang =
            w.nomor.length === 1
              ? `soal ${w.nomor[0]}`
              : `soal ${w.nomor[0]}–${w.nomor[w.nomor.length - 1]}`;
          return (
            <Card key={idx} padding="md" className="space-y-2.5">
              <div className="text-[15px] font-extrabold text-brand">
                Bacaan {idx + 1} untuk {rentang}
              </div>
              <div
                className="text-[16px] text-ink leading-relaxed [&_svg]:max-w-full [&_svg]:my-2"
                dangerouslySetInnerHTML={{ __html: soalKeHtml(w.teks) }}
              />
            </Card>
          );
        })}
      </div>
    </Modal>
  );
}
