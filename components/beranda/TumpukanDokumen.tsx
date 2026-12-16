"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DAFTAR_LAYANAN, DEMO_LJK } from "@/lib/konten/beranda";
import { Bulatan, TandaTepi } from "@/components/ljk";

const SUDUT_DASAR = [0, 2.2, -2.4, 3.1, -1.6];

function PotonganDokumen({ indeks }: { indeks: number }) {
  if (indeks === 0) {
    // Modul Ajar
    return (
      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
          <span
            className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--map-ajar)" }}
          >
            MODUL AJAR · FASE D
          </span>
          <span className="font-ljk-mono text-[9.5px] uppercase tracking-[0.1em] text-[var(--muted)] border border-[var(--rule)] px-1.5 py-0.5 rounded-[3px]">
            SK BSKAP 046/2025
          </span>
        </div>
        <div className="font-bold text-[15px] text-[#15171C]">
          Matematika Kelas VII — Operasi Bilangan Pecahan
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px] border border-[var(--rule)] rounded-[4px] p-2.5 bg-[var(--paper)]/50">
          <div>
            <span className="text-[var(--muted)] block font-ljk-mono text-[9.5px]">PENYUSUN</span>
            <span className="font-semibold text-[#15171C]">Guru Mata Pelajaran</span>
          </div>
          <div>
            <span className="text-[var(--muted)] block font-ljk-mono text-[9.5px]">ALOKASI</span>
            <span className="font-semibold text-[#15171C]">3 × 40 menit</span>
          </div>
        </div>
        <div className="space-y-2 pt-1">
          {["I. Informasi Umum", "II. Tujuan Pembelajaran & KKTP", "III. Kegiatan Pembelajaran"].map(
            (judul, i) => (
              <div key={judul} className="space-y-1">
                <div className="font-ljk-mono text-[10.5px] font-semibold text-[#15171C]">
                  {judul}
                </div>
                <div
                  className="h-1.5 rounded-full bg-[var(--rule)]/80"
                  style={{ width: `${92 - i * 14}%` }}
                />
              </div>
            )
          )}
        </div>
      </div>
    );
  }

  if (indeks === 1) {
    // Kisi-kisi
    return (
      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
          <span
            className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--map-kisi)" }}
          >
            KISI-KISI PENULISAN SOAL
          </span>
          <span className="font-ljk-mono text-[10px] text-[var(--muted)]">10 BUTIR</span>
        </div>
        <div className="border border-[var(--rule)] rounded-[4px] overflow-hidden text-[11px]">
          <div className="grid grid-cols-12 bg-[var(--paper)] font-ljk-mono text-[9.5px] uppercase text-[var(--muted)] border-b border-[var(--rule)] px-2.5 py-1.5">
            <span className="col-span-6">Indikator Soal</span>
            <span className="col-span-2 text-center">Level</span>
            <span className="col-span-2 text-center">Bentuk</span>
            <span className="col-span-2 text-right">No</span>
          </div>
          {[
            { ind: "Mengurutkan pecahan", lv: "L1", btk: "PG", no: "1–3" },
            { ind: "Soal cerita pembagian", lv: "L2", btk: "PG", no: "4–6" },
            { ind: "Menghitung diskon", lv: "L2", btk: "Isian", no: "7–8" },
            { ind: "Mengevaluasi takaran", lv: "L3", btk: "Uraian", no: "9–10" },
          ].map((r) => (
            <div
              key={r.no}
              className="grid grid-cols-12 items-center px-2.5 py-2 border-b last:border-b-0 border-[var(--rule)]"
            >
              <span className="col-span-6 text-[#15171C] truncate pr-1">{r.ind}</span>
              <span
                className="col-span-2 text-center font-ljk-mono text-[10px] font-semibold"
                style={{ color: "var(--map-kisi)" }}
              >
                {r.lv}
              </span>
              <span className="col-span-2 text-center text-[var(--muted)]">{r.btk}</span>
              <span className="col-span-2 text-right font-ljk-mono text-[10px]">{r.no}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (indeks === 2) {
    // Buku tulis Asisten Diskusi
    return (
      <div className="p-5 sm:p-6 space-y-3 ljk-kertas-bergaris h-full">
        <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
          <span
            className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: "var(--map-diskusi)" }}
          >
            BUKU DISKUSI · ASISTEN AI
          </span>
          <span className="font-ljk-mono text-[10px] text-[var(--muted)]">MATEMATIKA</span>
        </div>
        <div className="space-y-2.5 text-[12.5px] leading-[22px]">
          <div className="pl-3 border-l-2 border-[#15171C]">
            <span className="font-ljk-mono text-[9.5px] uppercase text-[var(--muted)] block">
              SISWA
            </span>
            Kenapa hasil 3/4 dibagi 1/2 malah lebih besar?
          </div>
          <div
            className="pl-3 border-l-2"
            style={{ borderColor: "var(--map-diskusi)" }}
          >
            <span
              className="font-ljk-mono text-[9.5px] uppercase block"
              style={{ color: "var(--map-diskusi)" }}
            >
              ASISTEN
            </span>
            Coba pikirkan: ada berapa potongan 1/2 di dalam 3/4?
          </div>
          <div className="pl-3 border-l-2 border-[#15171C]">
            <span className="font-ljk-mono text-[9.5px] uppercase text-[var(--muted)] block">
              SISWA
            </span>
            Satu lebih sedikit?
          </div>
        </div>
      </div>
    );
  }

  if (indeks === 3) {
    // LJK CBT
    return (
      <div className="flex items-stretch h-full">
        <div className="pl-2.5 pr-1 flex items-stretch">
          <TandaTepi jumlah={8} />
        </div>
        <div className="flex-1 p-5 pl-3 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
            <span
              className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--map-cbt)" }}
            >
              LEMBAR JAWABAN KOMPUTER
            </span>
            <span className="font-ljk-mono text-[10px] text-[var(--muted)]">47:12</span>
          </div>
          <div className="flex items-center gap-1">
            {DEMO_LJK.kodeKelas.map((h, i) => (
              <span
                key={i}
                className="w-6 h-7 rounded-[4px] border border-[var(--field)] font-ljk-mono text-[11px] font-semibold inline-flex items-center justify-center"
              >
                {h}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1">
            {DEMO_LJK.baris.map((b) => (
              <div key={b.no} className="flex items-center gap-1.5">
                <span className="font-ljk-mono text-[10px] text-[var(--muted)] w-3 text-right">
                  {b.no}
                </span>
                {["A", "B", "C", "D"].map((h) => (
                  <Bulatan key={h} huruf={h} terisi={b.terisi === h} ukuran="xs" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Rekap Dashboard
  return (
    <div className="p-5 sm:p-6 space-y-3">
      <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2.5">
        <span className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#15171C]">
          REKAP DASHBOARD · 3 PERAN
        </span>
        <span className="font-ljk-mono text-[10px] text-[var(--muted)]">LEMBAGA · GURU · SISWA</span>
      </div>
      <div className="flex items-end gap-2 h-20 pt-2 border-b border-[var(--rule)] pb-2">
        {[58, 66, 72, 79, 86].map((h, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-full rounded-t-[3px] bg-[#15171C]/85"
              style={{ height: `${Math.round(h * 0.72)}px` }}
            />
            <span className="font-ljk-mono text-[9px] text-[var(--muted)]">
              {["Jul", "Agu", "Sep", "Okt", "Nov"][i]}
            </span>
          </div>
        ))}
      </div>
      <div className="space-y-1.5 text-[11.5px]">
        <div className="flex items-center justify-between">
          <span className="text-[#15171C] font-medium">Validasi Bahan Ajar</span>
          <span className="font-ljk-mono text-[10px] text-[var(--map-ajar)]">DISETUJUI</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#15171C] font-medium">Supervisi E-Learning</span>
          <span className="font-ljk-mono text-[10px] text-[var(--muted)]">AKTIF</span>
        </div>
      </div>
    </div>
  );
}

export default function TumpukanDokumen() {
  const kurangiGerak = useReducedMotion();
  const [aktif, setAktif] = useState(0);
  const [dijeda, setDijeda] = useState(false);

  useEffect(() => {
    if (kurangiGerak || dijeda) return;

    const tick = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      setAktif((prev) => (prev + 1) % DAFTAR_LAYANAN.length);
    };

    const id = window.setInterval(tick, 4500);
    return () => window.clearInterval(id);
  }, [kurangiGerak, dijeda]);

  const layananAktif = DAFTAR_LAYANAN[aktif];

  return (
    <div
      onMouseEnter={() => setDijeda(true)}
      onMouseLeave={() => setDijeda(false)}
      onFocusCapture={() => setDijeda(true)}
      onBlurCapture={() => setDijeda(false)}
      className="w-full max-w-[460px] mx-auto lg:ml-auto lg:mr-0"
    >
      <div
        role="img"
        aria-label={`Tumpukan lima dokumen HARC-AI, saat ini menampilkan ${layananAktif.labelSingkat}`}
        className="relative h-[285px] sm:h-[310px] w-full"
      >
        {DAFTAR_LAYANAN.map((layanan, idx) => {
          const posisi = (idx - aktif + DAFTAR_LAYANAN.length) % DAFTAR_LAYANAN.length;
          const diAtas = posisi === 0;
          const zIndex = DAFTAR_LAYANAN.length - posisi;
          const rotasi = diAtas ? -0.6 : SUDUT_DASAR[posisi];
          const geserY = posisi * 7;
          const geserX = posisi * 4;
          const skala = 1 - posisi * 0.025;
          const opasitas = posisi > 3 ? 0.55 : 1 - posisi * 0.08;

          return (
            <motion.div
              key={layanan.id}
              aria-hidden="true"
              onClick={() => setAktif((aktif + 1) % DAFTAR_LAYANAN.length)}
              animate={
                kurangiGerak
                  ? { opacity: diAtas ? 1 : 0, scale: 1, x: 0, y: 0, rotate: 0 }
                  : {
                      opacity: opasitas,
                      scale: skala,
                      x: geserX,
                      y: geserY,
                      rotate: rotasi,
                    }
              }
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              style={{ zIndex }}
              className="absolute inset-0 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_14px_30px_-18px_rgba(21,23,28,0.22),0_2px_6px_-2px_rgba(21,23,28,0.06)] overflow-hidden cursor-pointer"
            >
              <PotonganDokumen indeks={idx} />
            </motion.div>
          );
        })}
      </div>

      {/* Indikator 5 titik warna map yang bisa diklik */}
      <div className="mt-6 flex items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2" role="tablist" aria-label="Pilih dokumen pratinjau">
          {DAFTAR_LAYANAN.map((item, idx) => {
            const sedangAktif = idx === aktif;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={sedangAktif}
                aria-label={`Tampilkan ${item.labelSingkat}`}
                onClick={() => setAktif(idx)}
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-full"
              >
                <span
                  className="block rounded-full transition-transform duration-150"
                  style={{
                    width: sedangAktif ? 12 : 8,
                    height: sedangAktif ? 12 : 8,
                    backgroundColor: sedangAktif ? item.warnaVar : "var(--rule)",
                  }}
                />
              </button>
            );
          })}
        </div>

        <a
          href={`#${layananAktif.id}`}
          className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.12em] hover:underline underline-offset-4"
          style={{ color: layananAktif.warnaVar }}
        >
          {layananAktif.labelSingkat} →
        </a>
      </div>
    </div>
  );
}
