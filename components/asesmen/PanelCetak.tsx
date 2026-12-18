"use client";

/**
 * Panel penerbitan naskah: memilih model Lembar Jawaban, mencetak naskah soal,
 * kunci jawaban, dan LJK — serta mencoba lembar jawaban versi daring.
 */

import { useState } from "react";
import { Printer, FileCheck, KeyRound, MonitorSmartphone, Info, ScanLine } from "lucide-react";

import LjkInteraktif from "@/components/LjkInteraktif";
import {
  cetakHtml, htmlKunciJawaban, htmlLembarSoal, htmlLJK,
  DAFTAR_MODEL_LJK, kelompokkanSoal,
  type IdentitasUjian, type ModelLJK, type Soal,
} from "@/lib/soal";
import { type KopLembaga } from "@/lib/kop";

type Props = {
  soal: Soal[];
  identitas: IdentitasUjian;
  kop: KopLembaga;
  /** Data QR pada LJK, dipakai pemindai untuk mengenali ujian. */
  qrData?: string;
};

export default function PanelCetak({ soal, identitas, kop, qrData }: Props) {
  const [model, setModel] = useState<ModelLJK>("bulatan");
  const [barisUraian, setBarisUraian] = useState(4);
  const [tampilDaring, setTampilDaring] = useState(false);

  const kelompok = kelompokkanSoal(soal);
  const adaObjektif = kelompok.some((k) => k.tipe === "PG" || k.tipe === "Benar/Salah");
  const adaSubjektif = kelompok.some((k) => k.tipe !== "PG" && k.tipe !== "Benar/Salah");

  const cetak = (html: string) => {
    if (!cetakHtml(html)) alert("Izinkan pop-up pada browser untuk membuka jendela cetak.");
  };

  /** Model yang tidak akan menghasilkan apa pun untuk komposisi soal saat ini. */
  const modelTidakCocok = (id: ModelLJK) =>
    (id === "uraian" && !adaSubjektif) ||
    (id !== "uraian" && id !== "campuran" && !adaObjektif) ||
    (id === "campuran" && !adaObjektif && !adaSubjektif);

  return (
    <div className="space-y-4">
      {/* Cetak dokumen */}
      <section className="bg-bg rounded-[22px] border border-line/80 overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
        <div className="px-4 py-3 bg-bg-soft border-b border-line flex items-center gap-2">
          <Printer size={16} className="text-text-2" />
          <h3 className="text-[12px] font-bold text-ink uppercase tracking-wide">Cetak Dokumen Ujian</h3>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <TombolCetak
            ikon={Printer}
            judul="Naskah Soal"
            keterangan="Terpilah per jenis, bernomor berlanjut, berkop resmi."
            onClick={() => cetak(htmlLembarSoal(soal, identitas, kop))}
          />
          <TombolCetak
            ikon={KeyRound}
            judul="Kunci & Penskoran"
            keterangan="Lembar terpisah untuk pemeriksa."
            onClick={() => cetak(htmlKunciJawaban(soal, identitas, kop))}
          />
          <TombolCetak
            ikon={FileCheck}
            judul="Naskah + Kunci"
            keterangan="Arsip guru, kunci tercetak di bawah tiap butir."
            onClick={() => cetak(htmlLembarSoal(soal, identitas, kop, { sertakanKunci: true }))}
          />
        </div>
      </section>

      {/* Model LJK */}
      <section className="bg-bg rounded-[22px] border border-line/80 overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
        <div className="px-4 py-3 bg-bg-soft border-b border-line flex items-center gap-2">
          <FileCheck size={16} className="text-text-2" />
          <h3 className="text-[12px] font-bold text-ink uppercase tracking-wide">Lembar Jawaban (LJK)</h3>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DAFTAR_MODEL_LJK.map((m) => {
              const nonaktif = modelTidakCocok(m.id);
              const terpilih = model === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  disabled={nonaktif}
                  onClick={() => setModel(m.id)}
                  className={`text-left p-3 rounded-xl border transition-colors ${
                    nonaktif
                      ? "bg-bg-soft border-line opacity-50 cursor-not-allowed"
                      : terpilih
                      ? "bg-role-blue-bg border-primary"
                      : "bg-bg border-line hover:border-line-strong"
                  }`}
                >
                  <p className="text-[12px] font-bold text-ink">{m.nama}</p>
                  <p className="text-[11px] text-text-2 mt-0.5 leading-relaxed">
                    {nonaktif ? "Tidak tersedia untuk komposisi soal saat ini." : m.keterangan}
                  </p>
                </button>
              );
            })}
          </div>

          {(model === "campuran" || model === "uraian") && (
            <div className="flex items-center gap-2 flex-wrap">
              <label className="text-[11px] font-bold text-text-2 uppercase tracking-wider">Baris per soal uraian</label>
              <input
                type="number"
                min={1}
                max={12}
                value={barisUraian}
                onChange={(e) => setBarisUraian(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                className="w-16 min-h-[38px] px-2 text-center bg-bg-soft/60 border border-line-strong rounded-[14px] text-[12px] font-bold outline-none focus:border-primary focus:bg-bg"
              />
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => cetak(htmlLJK(model, soal, identitas, kop, { qrData, barisUraian }))}
              className="flex-1 min-h-[46px] bg-primary hover:bg-primary-hover text-white rounded-[14px] text-[12px] font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.98] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
            >
              <Printer size={15} /> Cetak LJK Terpilih
            </button>
            <button
              type="button"
              onClick={() => setTampilDaring((v) => !v)}
              className="flex-1 min-h-[46px] bg-bg border border-line-strong text-ink rounded-[14px] text-[12px] font-bold flex items-center justify-center gap-2 hover:bg-mint/50 transition-colors hover:border-primary/60"
            >
              <MonitorSmartphone size={15} /> {tampilDaring ? "Tutup" : "Coba"} Lembar Daring
            </button>
          </div>

          {qrData && (
            <p className="flex items-start gap-1.5 text-[11px] text-text-2 leading-relaxed">
              <ScanLine size={13} className="shrink-0 mt-0.5" />
              LJK cetak memuat kode QR ujian agar pemindai pada tab Koreksi langsung mengenali naskah ini.
            </p>
          )}
        </div>
      </section>

      {/* Lembar daring */}
      {tampilDaring && (
        <section className="space-y-3">
          <div className="flex items-start gap-2 p-3 rounded-xl bg-role-blue-bg border border-line-strong text-[11px] text-role-blue-ink">
            <Info size={14} className="shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Ini tampilan yang akan dilihat peserta saat mengerjakan daring — termasuk di layar HP.
              Kunci jawaban ditampilkan karena Anda berperan sebagai guru.
            </p>
          </div>
          <LjkInteraktif soal={soal} modeTinjau />
        </section>
      )}
    </div>
  );
}

function TombolCetak({
  ikon: Ikon, judul, keterangan, onClick,
}: { ikon: any; judul: string; keterangan: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left p-3 rounded-xl border border-line bg-bg hover:border-line-strong hover:bg-role-blue-bg transition-colors active:scale-[0.98]"
    >
      <p className="text-[12px] font-bold text-ink flex items-center gap-1.5">
        <Ikon size={14} className="text-role-blue-ink" /> {judul}
      </p>
      <p className="text-[11px] text-text-2 mt-1 leading-relaxed">{keterangan}</p>
    </button>
  );
}
