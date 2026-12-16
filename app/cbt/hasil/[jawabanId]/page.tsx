"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import { soalKeHtml } from "@/lib/soal";
import { StempelStatus, WordmarkLjk } from "@/components/ljk";

type ItemPembahasan = {
  id: string;
  urutan: number;
  tipe: string;
  pertanyaan: string;
  opsi?: Array<{ id: string; teks: string }>;
  jawabanPeserta: unknown;
  kunci: string;
  pasanganKunci?: Array<{ kiri: string; kanan: string }>;
  pembahasan: string;
};

type DataHasil = {
  id: string;
  ujianId: string;
  kelasId: string;
  judulUjian: string;
  nama: string;
  percobaanKe: number;
  status: string;
  alasanKumpul: string;
  dikumpulkanPada: string | null;
  waktuSelesaiMnt: number;
  jumlahPelanggaran: number;
  uraianCount: number;
  tampilkanNilai: boolean;
  tampilkanPembahasan: boolean;
  nilai?: number;
  nilaiAkhir?: number;
  benar?: number;
  salah?: number;
  pembahasan: ItemPembahasan[];
};

const LABEL_ALASAN: Record<string, string> = {
  manual: "Dikumpulkan manual oleh peserta",
  waktu_habis: "Dikumpulkan otomatis karena waktu habis",
  pelanggaran: "Dikumpulkan otomatis karena batas pelanggaran tercapai",
  paksa_admin: "Dikumpulkan oleh pengawas ujian",
};

function HasilUjianInner() {
  const params = useParams();
  const jawabanId = String(params?.jawabanId || "");
  const { user, getIdToken } = useCbtAuth();

  const [hasil, setHasil] = useState<DataHasil | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");

  useEffect(() => {
    if (!user || !jawabanId) return;
    let batal = false;
    const muat = async () => {
      try {
        const token = await getIdToken();
        const res = await fetch(`/api/cbt/hasil/${encodeURIComponent(jawabanId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        if (batal) return;
        if (!res.ok) {
          setGalat(json?.error || "Gagal memuat hasil ujian.");
          return;
        }
        setHasil(json as DataHasil);
      } catch {
        if (!batal) setGalat("Gagal terhubung ke server.");
      } finally {
        if (!batal) setMemuat(false);
      }
    };
    void muat();
    return () => {
      batal = true;
    };
  }, [user, jawabanId, getIdToken]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--paper)]">
      <header className="pt-safe border-b border-[var(--rule)] bg-[var(--paper)] sticky top-0 z-30">
        <div className="max-w-[820px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/cbt/beranda"
            className="text-[14px] font-medium text-[#15171C] hover:text-[var(--ljk-ink)]"
          >
            <span className="font-ljk-mono">←</span> Beranda CBT
          </Link>
          <WordmarkLjk sublabel="CBT" />
        </div>
      </header>

      <main className="flex-1 max-w-[820px] w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
        {memuat ? (
          <div className="h-44 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] animate-pulse" />
        ) : galat || !hasil ? (
          <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 text-center">
            <p className="font-bold text-[#15171C]">{galat || "Hasil tidak ditemukan."}</p>
            <Link
              href="/cbt/beranda"
              className="mt-4 inline-flex ljk-btn-primary px-5 min-h-[42px] items-center text-[14px]"
            >
              Kembali ke beranda CBT
            </Link>
          </div>
        ) : (
          <>
            {/* Kartu Ringkasan Hasil */}
            <section className="bg-[var(--sheet)] border-[1.5px] border-[#15171C] rounded-[6px] overflow-hidden">
              <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div>
                  <StempelStatus status="selesai" label="LEMBAR JAWABAN DITERIMA" />
                  <h1 className="mt-3 font-ljk-sans font-extrabold text-[24px] sm:text-[28px] leading-tight tracking-[-0.025em] text-[#15171C]">
                    {hasil.judulUjian}
                  </h1>
                  <p className="mt-1.5 text-[13.5px] text-[var(--muted)]">
                    {hasil.nama} · Durasi pengerjaan {hasil.waktuSelesaiMnt} menit
                  </p>
                  <p className="mt-1 text-[13px] text-[var(--muted)]">
                    {LABEL_ALASAN[hasil.alasanKumpul] || "Terkumpul"}
                  </p>
                </div>

                {hasil.tampilkanNilai ? (
                  <div className="border-t sm:border-t-0 sm:border-l border-dashed border-[var(--rule)] pt-4 sm:pt-0 sm:pl-7 text-left sm:text-center shrink-0">
                    <div className="font-ljk-mono text-[10px] uppercase tracking-[0.16em] text-[var(--ljk-ink)]">
                      NILAI AKHIR
                    </div>
                    <div className="font-ljk-mono font-semibold text-[48px] leading-none text-[#15171C] mt-1">
                      {hasil.nilaiAkhir ?? hasil.nilai ?? 0}
                    </div>
                  </div>
                ) : (
                  <div className="border-t sm:border-t-0 sm:border-l border-dashed border-[var(--rule)] pt-4 sm:pt-0 sm:pl-7 text-[13px] text-[var(--muted)] max-w-[200px]">
                    Nilai akan diumumkan oleh panitia sesuai jadwal.
                  </div>
                )}
              </div>

              {hasil.tampilkanNilai && (
                <div className="grid grid-cols-3 border-t border-[var(--rule)] divide-x divide-[var(--rule)] bg-[var(--paper)]/45 text-center">
                  <div className="py-3.5 px-2">
                    <div className="font-ljk-mono text-[20px] font-semibold text-[var(--ok-fg)]">
                      {hasil.benar ?? 0}
                    </div>
                    <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                      Benar
                    </div>
                  </div>
                  <div className="py-3.5 px-2">
                    <div className="font-ljk-mono text-[20px] font-semibold text-[var(--ljk-danger)]">
                      {hasil.salah ?? 0}
                    </div>
                    <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                      Salah
                    </div>
                  </div>
                  <div className="py-3.5 px-2">
                    <div className="font-ljk-mono text-[20px] font-semibold text-[#15171C]">
                      {hasil.uraianCount}
                    </div>
                    <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                      Uraian
                    </div>
                  </div>
                </div>
              )}
            </section>

            {hasil.uraianCount > 0 && (
              <div className="px-4 py-3 rounded-[6px] border border-[var(--ragu-line)] bg-[var(--ragu)]/60 text-[13.5px] text-[#7A4700]">
                Terdapat {hasil.uraianCount} butir soal uraian/isian tanpa kunci yang menunggu
                koreksi panitia. Nilai akhir akan diperbarui setelah dikoreksi.
              </div>
            )}

            {/* Pembahasan (hanya tampil jika diizinkan admin) */}
            {hasil.tampilkanPembahasan && hasil.pembahasan.length > 0 && (
              <section className="space-y-4">
                <div className="border-b-[2px] border-[#15171C] pb-2 flex items-baseline justify-between">
                  <h2 className="font-ljk-sans font-bold text-[18px] text-[#15171C]">
                    Pembahasan soal
                  </h2>
                  <span className="font-ljk-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    {hasil.pembahasan.length} BUTIR
                  </span>
                </div>

                <div className="space-y-4">
                  {hasil.pembahasan.map((item) => {
                    const jawabanTeks =
                      item.jawabanPeserta && typeof item.jawabanPeserta === "object"
                        ? Object.entries(item.jawabanPeserta as Record<string, string>)
                            .map(([k, v]) => `${k} → ${v}`)
                            .join("; ")
                        : String(item.jawabanPeserta || "—");

                    const kunciTeks =
                      item.pasanganKunci && item.pasanganKunci.length
                        ? item.pasanganKunci.map((p) => `${p.kiri} → ${p.kanan}`).join("; ")
                        : item.kunci || "—";

                    return (
                      <div
                        key={item.id}
                        className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 space-y-3"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-ljk-mono text-[13px] font-semibold text-[var(--ljk-ink)]">
                            SOAL {item.urutan} · {item.tipe.toUpperCase()}
                          </span>
                        </div>
                        <div
                          className="text-[15px] text-[#15171C] leading-relaxed [&_svg]:max-w-full"
                          dangerouslySetInnerHTML={{ __html: soalKeHtml(item.pertanyaan) }}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[13.5px]">
                          <div className="p-3 rounded-[6px] bg-[var(--paper)] border border-[var(--rule)]">
                            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                              JAWABANMU
                            </div>
                            <div className="mt-1 font-semibold text-[#15171C]">
                              {jawabanTeks}
                            </div>
                          </div>
                          <div className="p-3 rounded-[6px] bg-[var(--ok-bg)]/60 border border-[var(--ok-fg)]/20">
                            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ok-fg)]">
                              KUNCI JAWABAN
                            </div>
                            <div className="mt-1 font-semibold text-[var(--ok-fg)]">
                              {kunciTeks}
                            </div>
                          </div>
                        </div>
                        {item.pembahasan && (
                          <div className="pt-2 border-t border-[var(--rule)] text-[13.5px] text-[var(--muted)] leading-relaxed">
                            <span className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--ljk-ink)] block mb-1">
                              PEMBAHASAN
                            </span>
                            {item.pembahasan}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="pt-2 flex items-center justify-end">
              <Link
                href="/cbt/beranda"
                className="ljk-btn-primary px-6 min-h-[46px] inline-flex items-center text-[14.5px]"
              >
                Kembali ke beranda CBT
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default function HasilUjianPage() {
  return (
    <CbtGuard>
      <HasilUjianInner />
    </CbtGuard>
  );
}
