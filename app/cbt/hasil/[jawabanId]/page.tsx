"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import { soalKeHtml } from "@/lib/soal";
import { Badge, Brand, Button, Card, EmptyState } from "@/components/ui";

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
        const res = await fetch(
          `/api/cbt/hasil/${encodeURIComponent(jawabanId)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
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
    <div className="min-h-[100dvh] flex flex-col bg-bg-soft text-ink">
      <header className="pt-safe border-b border-line bg-bg sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/cbt/beranda"
            className="ui-focus inline-flex items-center gap-1.5 text-[14px] font-medium text-text-2 hover:text-ink py-2 px-2 rounded-lg"
          >
            <ArrowLeft size={16} />
            <span>Beranda CBT</span>
          </Link>
          <Brand sublabel="Ujian CBT" ukuran="sm" />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {memuat ? (
          <div className="h-44 rounded-2xl border border-line bg-bg animate-pulse" />
        ) : galat || !hasil ? (
          <EmptyState
            ikon={<AlertCircle size={26} />}
            judul={galat || "Hasil tidak ditemukan"}
            deskripsi="Kembali ke beranda CBT untuk melihat daftar ujianmu."
            aksi={
              <Button asChild>
                <Link href="/cbt/beranda">Kembali ke beranda CBT</Link>
              </Button>
            }
          />
        ) : (
          <>
            {/* Kartu Ringkasan Hasil */}
            <Card padding="none" className="overflow-hidden">
              <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="min-w-0">
                  <Badge variant="siap">
                    <CheckCircle2 size={14} />
                    <span>Jawaban diterima</span>
                  </Badge>
                  <h1 className="mt-3 text-[24px] sm:text-[28px] font-bold tracking-tight text-ink leading-tight">
                    {hasil.judulUjian}
                  </h1>
                  <p className="mt-1.5 text-[15px] text-text-2">
                    {hasil.nama} · Durasi pengerjaan {hasil.waktuSelesaiMnt} menit
                  </p>
                  <p className="mt-1 text-[14px] text-text-2">
                    {LABEL_ALASAN[hasil.alasanKumpul] || "Terkumpul"}
                  </p>
                </div>

                {hasil.tampilkanNilai ? (
                  <div className="border-t sm:border-t-0 sm:border-l border-line pt-4 sm:pt-0 sm:pl-7 text-left sm:text-center shrink-0">
                    <div className="text-[14px] font-medium text-text-2">
                      Nilai akhir
                    </div>
                    <div className="tabular-angka font-bold text-[48px] leading-none text-brand mt-1.5">
                      {hasil.nilaiAkhir ?? hasil.nilai ?? 0}
                    </div>
                  </div>
                ) : (
                  <div className="border-t sm:border-t-0 sm:border-l border-line pt-4 sm:pt-0 sm:pl-7 text-[14px] text-text-2 max-w-[220px]">
                    Nilai akan diumumkan oleh panitia sesuai jadwal.
                  </div>
                )}
              </div>

              {hasil.tampilkanNilai && (
                <div className="grid grid-cols-3 border-t border-line divide-x divide-line bg-bg-soft text-center">
                  <div className="py-4 px-2">
                    <div className="tabular-angka text-[22px] font-bold text-primary">
                      {hasil.benar ?? 0}
                    </div>
                    <div className="text-[13px] text-text-2 mt-0.5">Benar</div>
                  </div>
                  <div className="py-4 px-2">
                    <div className="tabular-angka text-[22px] font-bold text-danger">
                      {hasil.salah ?? 0}
                    </div>
                    <div className="text-[13px] text-text-2 mt-0.5">Salah</div>
                  </div>
                  <div className="py-4 px-2">
                    <div className="tabular-angka text-[22px] font-bold text-ink">
                      {hasil.uraianCount}
                    </div>
                    <div className="text-[13px] text-text-2 mt-0.5">Uraian</div>
                  </div>
                </div>
              )}
            </Card>

            {hasil.uraianCount > 0 && (
              <div className="px-4 py-3.5 rounded-xl border border-ragu-line bg-ragu-bg text-[14px] text-ragu-ink">
                Terdapat {hasil.uraianCount} butir soal uraian/isian tanpa kunci
                yang menunggu koreksi panitia. Nilai akhir akan diperbarui setelah
                dikoreksi.
              </div>
            )}

            {/* Pembahasan (hanya tampil jika diizinkan admin) */}
            {hasil.tampilkanPembahasan && hasil.pembahasan.length > 0 && (
              <section className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-line pb-3">
                  <h2 className="text-[20px] font-bold text-ink">
                    Pembahasan soal
                  </h2>
                  <span className="text-[14px] text-text-2">
                    {hasil.pembahasan.length} soal
                  </span>
                </div>

                <div className="space-y-4">
                  {hasil.pembahasan.map((item) => {
                    const jawabanTeks =
                      item.jawabanPeserta &&
                      typeof item.jawabanPeserta === "object"
                        ? Object.entries(
                            item.jawabanPeserta as Record<string, string>
                          )
                            .map(([k, v]) => `${k} → ${v}`)
                            .join("; ")
                        : String(item.jawabanPeserta || "—");

                    const kunciTeks =
                      item.pasanganKunci && item.pasanganKunci.length
                        ? item.pasanganKunci
                            .map((p) => `${p.kiri} → ${p.kanan}`)
                            .join("; ")
                        : item.kunci || "—";

                    return (
                      <Card key={item.id} padding="md" className="space-y-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="netral">
                            Soal nomor {item.urutan}
                          </Badge>
                          <span className="text-[13px] text-text-2 capitalize">
                            {item.tipe}
                          </span>
                        </div>
                        <div
                          className="text-[16px] text-ink leading-relaxed [&_svg]:max-w-full"
                          dangerouslySetInnerHTML={{
                            __html: soalKeHtml(item.pertanyaan),
                          }}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
                          <div className="p-3.5 rounded-xl bg-bg-soft border border-line">
                            <div className="text-[13px] text-text-2">
                              Jawabanmu
                            </div>
                            <div className="mt-1 font-semibold text-ink">
                              {jawabanTeks}
                            </div>
                          </div>
                          <div className="p-3.5 rounded-xl bg-mint border border-brand/20">
                            <div className="text-[13px] text-brand">
                              Kunci jawaban
                            </div>
                            <div className="mt-1 font-semibold text-brand">
                              {kunciTeks}
                            </div>
                          </div>
                        </div>
                        {item.pembahasan && (
                          <div className="pt-3 border-t border-line text-[14px] text-text-2 leading-relaxed">
                            <span className="font-semibold text-ink block mb-1">
                              Pembahasan
                            </span>
                            {item.pembahasan}
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </section>
            )}

            <div className="pt-2 flex items-center justify-end">
              <Button asChild>
                <Link href="/cbt/beranda">Kembali ke beranda CBT</Link>
              </Button>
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
