"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { DEMO_DASHBOARD, type TabDashboardId } from "@/lib/konten/beranda";

const URUTAN_TAB: TabDashboardId[] = ["lembaga", "guru", "siswa"];
const EASE = [0.22, 1, 0.36, 1] as const;

export default function DemoDashboard({ putaran }: { putaran: number }) {
  const kurangi = useReducedMotion();
  const [tab, setTab] = useState<TabDashboardId>("lembaga");
  const data = DEMO_DASHBOARD[tab];

  // Bangun polyline SVG sederhana dari data.grafikTitik (skala 65..95)
  const lebar = 280;
  const tinggi = 68;
  const titik = data.grafikTitik.map((t, i) => {
    const x = 14 + (i * (lebar - 28)) / Math.max(1, data.grafikTitik.length - 1);
    const y = tinggi - 12 - ((t.nilai - 65) / 30) * (tinggi - 24);
    return { x, y, ...t };
  });
  const polylinePoints = titik.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div key={putaran} className="space-y-0">
      {/* Tab Berbentuk Map (naik 4px saat aktif) */}
      <div
        role="tablist"
        aria-label="Pilih contoh ruang kerja dashboard"
        className="flex items-end gap-1.5 pl-2 overflow-x-auto no-scrollbar"
      >
        {URUTAN_TAB.map((id) => {
          const aktif = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={aktif}
              onClick={() => setTab(id)}
              className={`px-4 py-2 min-h-[40px] rounded-t-[6px] border border-b-0 font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition-transform duration-150 ${
                aktif
                  ? "bg-[var(--sheet)] border-[#15171C] text-[#15171C] -translate-y-1 z-10"
                  : "bg-[var(--paper)] border-[var(--rule)] text-[var(--muted)] hover:text-[#15171C]"
              }`}
            >
              {DEMO_DASHBOARD[id].label}
            </button>
          );
        })}
      </div>

      {/* Lembar Rekap Dashboard */}
      <div
        aria-hidden="true"
        className="bg-[var(--sheet)] border-[1.5px] border-[#15171C] rounded-[6px] rounded-tl-none shadow-[0_12px_26px_-18px_rgba(21,23,28,0.18)] p-4 sm:p-5 overflow-hidden"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={kurangi ? { opacity: 1, x: 0 } : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={kurangi ? { opacity: 1, x: 0 } : { opacity: 0, x: -10 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="space-y-4"
          >
            {/* Header & Menu Aktual */}
            <div className="border-b border-[var(--rule)] pb-3">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-[15.5px] text-[#15171C]">
                  {data.judulLembar}
                </div>
                <span className="font-ljk-mono text-[10px] text-[var(--muted)] hidden sm:inline">
                  {data.rute}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {data.menuAktual.map((m) => (
                  <span
                    key={m}
                    className="font-ljk-mono text-[9.5px] px-2 py-0.5 rounded-[4px] bg-[var(--paper)] border border-[var(--rule)] text-[var(--muted)]"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Tabel Ringkas */}
            <div className="divide-y divide-[var(--rule)] border-b border-[var(--rule)] text-[12.5px]">
              {data.barisTabel.map((b) => (
                <div
                  key={b.kiri}
                  className="py-2 flex items-center justify-between gap-3"
                >
                  <span className="font-medium text-[#15171C] truncate">{b.kiri}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11.5px] text-[var(--muted)] hidden sm:inline">
                      {b.kanan}
                    </span>
                    <span className="font-ljk-mono text-[10px] font-semibold px-2 py-0.5 rounded-[4px] border border-[var(--rule)] text-[#15171C]">
                      {b.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Grafik Garis Sederhana */}
            <div>
              <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mb-1.5">
                {data.grafikLabel}
              </div>
              <svg
                viewBox={`0 0 ${lebar} ${tinggi + 16}`}
                className="w-full h-[86px] overflow-visible"
              >
                <line
                  x1="10"
                  y1={tinggi - 8}
                  x2={lebar - 10}
                  y2={tinggi - 8}
                  stroke="#D9D5CB"
                  strokeWidth="1"
                />
                <polyline
                  fill="none"
                  stroke="#15171C"
                  strokeWidth="2"
                  points={polylinePoints}
                />
                {titik.map((p) => (
                  <g key={p.bulan}>
                    <circle cx={p.x} cy={p.y} r="3.2" fill="#15171C" />
                    <text
                      x={p.x}
                      y={tinggi + 10}
                      textAnchor="middle"
                      fontSize="9.5"
                      fill="#5E6470"
                      fontFamily="monospace"
                    >
                      {p.bulan}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
