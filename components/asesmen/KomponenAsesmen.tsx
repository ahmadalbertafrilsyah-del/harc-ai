"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  CloudOff,
  Download,
  Eye,
  FileQuestion,
  History,
  Loader2,
  RotateCcw,
  Stamp,
  Target,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { ringkasKomposisi, type Soal } from "@/lib/soal";
import ModalDetailJawaban from "@/components/asesmen/ModalDetailJawaban";

export type StatusSimpan = "kosong" | "menyimpan" | "tersimpan" | "gagal";

type IkonProps = { size?: number; className?: string };

export function Bidang({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-[13px] font-bold text-text-2">{label}</label>
      {children}
    </div>
  );
}

export function Lencana({ ikon: Ikon, teks }: { ikon: ComponentType<IkonProps>; teks: string }) {
  return (
    <span className="flex items-center gap-1 text-[12px] font-semibold text-text-2 bg-bg-soft px-2.5 py-1 rounded-lg border border-line">
      <Ikon size={13} /> {teks}
    </span>
  );
}

export function IndikatorSimpan({
  status,
  labelKosong = "Belum ada dokumen",
}: {
  status: StatusSimpan;
  labelKosong?: string;
}) {
  if (status === "kosong") {
    return (
      <p className="text-[12px] text-text-2 font-semibold mt-0.5">{labelKosong}</p>
    );
  }
  const peta = {
    menyimpan: {
      ikon: <Loader2 size={12} className="animate-spin" />,
      teks: "Menyimpan...",
      warna: "text-text-2",
    },
    tersimpan: {
      ikon: <CheckCircle2 size={12} />,
      teks: "Tersimpan otomatis",
      warna: "text-primary",
    },
    gagal: {
      ikon: <CloudOff size={12} />,
      teks: "Gagal menyimpan — periksa koneksi",
      warna: "text-danger",
    },
  }[status];
  return (
    <p className={`text-[12px] font-semibold mt-0.5 flex items-center gap-1.5 ${peta.warna}`}>
      {peta.ikon} {peta.teks}
    </p>
  );
}

export function TombolEkspor({
  onClick,
  ikon: Ikon,
  label,
  nuansa = "netral",
}: {
  onClick: () => void;
  ikon: ComponentType<IkonProps>;
  label: string;
  nuansa?: "netral" | "blue" | "emerald";
}) {
  const gaya = {
    netral: "bg-bg hover:bg-bg-soft text-ink border-line-strong",
    blue: "bg-role-blue-bg hover:opacity-90 text-role-blue-ink border-line-strong",
    emerald: "bg-mint hover:bg-mint-2 text-brand border-primary/30",
  }[nuansa];
  return (
    <button
      onClick={onClick}
      className={`shrink-0 min-h-[42px] px-3.5 text-[13px] font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border ${gaya}`}
    >
      <Ikon size={15} /> {label}
    </button>
  );
}

export function SaklarOpsi({
  aktif,
  onUbah,
  ikon: Ikon,
  judul,
  keterangan,
  disarankan,
}: {
  aktif: boolean;
  onUbah: (v: boolean) => void;
  ikon: ComponentType<IkonProps>;
  judul: string;
  keterangan: string;
  disarankan?: boolean;
}) {
  return (
    <label
      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
        aktif ? "bg-bg border-primary/40" : "bg-bg-soft/60 border-line hover:bg-bg"
      }`}
    >
      <input
        type="checkbox"
        checked={aktif}
        onChange={(e) => onUbah(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-primary rounded cursor-pointer shrink-0"
      />
      <div className="min-w-0">
        <p className="text-[13px] font-bold text-ink flex items-center gap-1.5 flex-wrap">
          <Ikon size={14} className="text-brand" /> {judul}
          {disarankan && (
            <span className="text-[11px] font-bold bg-mint text-brand px-2 py-0.5 rounded-full">
              Disarankan
            </span>
          )}
        </p>
        <p className="text-[12px] text-text-2 mt-0.5 leading-relaxed">{keterangan}</p>
      </div>
    </label>
  );
}

export function PemilihKelas({
  kelasList,
  kelasAktifId,
  onPilih,
}: {
  kelasList: Array<{ id: string; nama?: string; mapel?: string }>;
  kelasAktifId: string;
  onPilih: (id: string) => void;
}) {
  if (kelasList.length === 0) return null;
  return (
    <div className="bg-bg rounded-[22px] border border-line/80 p-4 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <label className="block text-[13px] font-bold text-text-2 mb-2">Kelas</label>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {kelasList.map((k) => (
          <button
            key={k.id}
            onClick={() => onPilih(k.id)}
            className={`shrink-0 min-h-[44px] px-4 rounded-xl text-[13px] font-bold border transition-colors ${
              kelasAktifId === k.id
                ? "bg-primary border-primary text-white"
                : "bg-bg border-line-strong text-ink hover:border-primary"
            }`}
          >
            {k.nama}
            <span
              className={`block text-[11px] font-medium ${
                kelasAktifId === k.id ? "text-white/90" : "text-text-2"
              }`}
            >
              {k.mapel}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function KartuUjian({
  ujian,
  onBuka,
  onHapus,
}: {
  ujian: any;
  onBuka: () => void;
  onHapus: () => void;
}) {
  const jumlahSoal = ujian.soal?.length || 0;
  const dibuka = ujian.pengaturan?.dibuka !== false;
  const hanyaSekali = ujian.pengaturan?.hanyaSekali !== false;
  const izinkanAI = ujian.pengaturan?.izinkanBantuanAI !== false;
  return (
    <div className="bg-bg rounded-[22px] border border-line/80 p-4 flex flex-col shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                dibuka
                  ? "bg-mint text-brand border-primary/30"
                  : "bg-danger-bg text-danger border-danger/20"
              }`}
            >
              {dibuka ? "Dibuka" : "Ditutup"}
            </span>
            {hanyaSekali && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-bg-soft text-text-2 border border-line">
                1x kerjakan
              </span>
            )}
            <span
              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                izinkanAI
                  ? "bg-gold-soft text-gold-ink border-gold/30"
                  : "bg-bg-soft text-text-2 border-line"
              }`}
            >
              {izinkanAI ? "AI aktif" : "Tanpa AI"}
            </span>
          </div>
          <h3 className="font-bold text-ink text-[15px] leading-snug line-clamp-2">
            {ujian.pengaturan?.judul || "Tanpa Judul"}
          </h3>
          <p className="text-[12px] font-semibold text-brand mt-0.5">
            {ujian.pengaturan?.jenisUjian}
          </p>
        </div>
        <button
          onClick={onHapus}
          aria-label="Hapus ujian"
          className="shrink-0 text-text-2 hover:text-danger p-1.5 rounded-lg"
        >
          <Trash2 size={16} />
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 my-3">
        <Lencana ikon={Target} teks={`${jumlahSoal} butir`} />
        <Lencana ikon={Clock} teks={`${ujian.pengaturan?.waktuMenit || 60} mnt`} />
        {ujian.pengaturan?.waktuMulai && (
          <Lencana
            ikon={CalendarClock}
            teks={new Date(ujian.pengaturan.waktuMulai).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
            })}
          />
        )}
      </div>

      <p className="text-[12px] text-text-2 mb-3 line-clamp-1">
        {ringkasKomposisi(ujian.soal || [])}
      </p>

      <button
        onClick={onBuka}
        className="mt-auto w-full min-h-[44px] bg-mint border border-primary/30 text-brand hover:bg-mint-2 rounded-xl text-[14px] font-bold flex items-center justify-center gap-1.5 transition-colors"
      >
        <Eye size={15} /> Buka ujian
      </button>
    </div>
  );
}

export function TabelHasil({
  hasil,
  ujian,
  soal,
  onAturRemidi,
  onRemidiMassal,
  onSimpanNilaiManual,
}: {
  hasil: any[];
  ujian?: any;
  soal?: Soal[];
  onAturRemidi?: (siswaUid: string, izinkan: boolean) => void;
  onRemidiMassal?: (daftarUid: string[]) => void;
  onSimpanNilaiManual?: (
    hasilId: string,
    skorManual: Record<string, number>,
    skor: number,
    skorMaks: number,
    nilai: number
  ) => Promise<void>;
}) {
  const [detailTerpilihId, setDetailTerpilihId] = useState<string | null>(null);

  if (hasil.length === 0) {
    return (
      <KotakKosong
        ikon={Users}
        judul="Belum ada hasil"
        pesan="Hasil muncul setelah peserta mengerjakan daring atau setelah LJK luring dikoreksi."
      />
    );
  }

  const daftarSoal: Soal[] =
    Array.isArray(soal) && soal.length > 0
      ? soal
      : Array.isArray(ujian?.soal)
        ? ujian.soal
        : [];

  const remidiDiizinkan: string[] = Array.isArray(ujian?.remidiDiizinkan)
    ? ujian.remidiDiizinkan
    : [];
  const hanyaSekali = ujian?.pengaturan?.hanyaSekali !== false;

  const urut = [...hasil].sort((a, b) => {
    const tA = a.timestamp?.toMillis?.() ?? 0;
    const tB = b.timestamp?.toMillis?.() ?? 0;
    return tA - tB;
  });

  const riwayatPerSiswa = new Map<string, any[]>();
  urut.forEach((h) => {
    const k = h.uid || h.siswaId || h.nama || h.id;
    const arr = riwayatPerSiswa.get(k) || [];
    arr.push(h);
    riwayatPerSiswa.set(k, arr);
  });

  const diperkaya = urut.map((h) => {
    const k = h.uid || h.siswaId || h.nama || h.id;
    const list = riwayatPerSiswa.get(k) || [h];
    const idx = list.indexOf(h);
    const percobaanKe = h.percobaanKe || idx + 1;
    const nilaiSebelumnya = idx > 0 ? list[idx - 1]?.nilai : null;
    const selisih =
      nilaiSebelumnya !== null && typeof h.nilai === "number"
        ? h.nilai - nilaiSebelumnya
        : null;
    const adalahTerbaru = idx === list.length - 1;
    return {
      ...h,
      percobaanKe,
      selisih,
      adalahTerbaru,
      siswaKey: h.uid || h.siswaId || "",
    };
  });

  const kandidatRemidiUid = Array.from(
    new Set(
      diperkaya
        .filter(
          (h) =>
            h.adalahTerbaru &&
            h.siswaKey &&
            (h.nilai ?? 0) < 75 &&
            !remidiDiizinkan.includes(h.siswaKey)
        )
        .map((h) => h.siswaKey)
    )
  );

  const unduhCsv = () => {
    const baris = [
      ["No", "Nama", "NISN", "Percobaan", "Skor", "Skor Maks", "Nilai", "Pelanggaran", "Sumber"].join(
        ","
      ),
      ...diperkaya.map((h, i) =>
        [
          i + 1,
          `"${h.nama || ""}"`,
          `="${h.nisn || ""}"`,
          h.percobaanKe > 1 ? `Remidi #${h.percobaanKe - 1}` : "Utama",
          h.skor ?? "",
          h.skorMaks ?? "",
          h.nilai ?? "",
          h.metadataAnalitik?.jumlahPelanggaran ?? 0,
          `"${h.sumber || "Daring"}"`,
        ].join(",")
      ),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + baris], { type: "text/csv;charset=utf-8" })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Hasil_Ujian.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const rerata = Math.round(
    hasil.reduce((t, h) => t + (h.nilai || 0), 0) / hasil.length
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-bold text-ink">
          {riwayatPerSiswa.size} siswa ({hasil.length} percobaan) · rata-rata {rerata}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {hanyaSekali && onRemidiMassal && kandidatRemidiUid.length > 0 && (
            <button
              type="button"
              onClick={() => onRemidiMassal(kandidatRemidiUid)}
              className="min-h-[42px] px-3.5 bg-ragu-bg border border-ragu-line rounded-xl text-[13px] font-bold text-ragu-ink hover:opacity-90 flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw size={15} /> Buka remidi nilai &lt; 75 ({kandidatRemidiUid.length})
            </button>
          )}
          <button
            onClick={unduhCsv}
            className="min-h-[42px] px-3.5 bg-bg border border-line-strong rounded-[14px] text-[13px] font-bold text-ink hover:bg-mint/50 flex items-center gap-1.5 transition-colors hover:border-primary/60"
          >
            <Download size={15} /> Unduh CSV
          </button>
        </div>
      </div>

      <div className="bg-bg rounded-[22px] border border-line/80 overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-[13px] min-w-[640px]">
            <thead className="bg-bg-soft border-b border-line">
              <tr>
                {[
                  "No",
                  "Nama",
                  "Percobaan",
                  "Skor",
                  "Nilai",
                  "Pelanggaran",
                  "Sumber",
                  "Jawaban",
                  "Remidi",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-3 text-left font-bold text-text-2 text-[12px]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {diperkaya.map((h, i) => {
                const jmlPelanggaran = h.metadataAnalitik?.jumlahPelanggaran || 0;
                const autoPelanggaran = Boolean(
                  h.metadataAnalitik?.dikumpulkanOtomatisKarenaPelanggaran
                );
                const rincianPelanggaran = Array.isArray(
                  h.metadataAnalitik?.riwayatPelanggaran
                )
                  ? h.metadataAnalitik.riwayatPelanggaran
                                          .map((p: any) => `${p.jenis} (${new Date(p.waktu).toLocaleTimeString("id-ID")})`)
                      .join(", ")
                  : "";
                const sedangRemidi = h.siswaKey
                  ? remidiDiizinkan.includes(h.siswaKey)
                  : false;
                return (
                  <tr key={h.id} className="hover:bg-bg-soft">
                    <td className="px-3 py-2.5 text-text-2 tabular-angka">{i + 1}</td>
                    <td className="px-3 py-2.5 font-semibold text-ink">{h.nama || "—"}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          h.percobaanKe > 1
                            ? "bg-ragu-bg text-ragu-ink border-ragu-line"
                            : "bg-bg-soft text-text-2 border-line"
                        }`}
                      >
                        {h.percobaanKe > 1 ? `Remidi #${h.percobaanKe - 1}` : "Utama"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-text-2 tabular-angka">
                      {h.skor ?? "—"} / {h.skorMaks ?? "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5 tabular-angka">
                        <span
                          className={`font-bold ${
                            (h.nilai || 0) >= 75
                              ? "text-primary"
                              : (h.nilai || 0) >= 60
                                ? "text-ragu-ink"
                                : "text-danger"
                          }`}
                        >
                          {h.nilai ?? "—"}
                        </span>
                        {h.selisih !== null && (
                          <span
                            className={`text-[11px] font-bold ${
                              h.selisih >= 0 ? "text-primary" : "text-danger"
                            }`}
                          >
                            ({h.selisih >= 0 ? `+${h.selisih}` : h.selisih})
                          </span>
                        )}
                      </div>
                    </td>
                    <td
                      className="px-3 py-2.5"
                      title={rincianPelanggaran || "Tidak ada pelanggaran"}
                    >
                      {jmlPelanggaran > 0 ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            autoPelanggaran
                              ? "bg-danger-bg text-danger border-danger/20"
                              : "bg-ragu-bg text-ragu-ink border-ragu-line"
                          }`}
                        >
                          {jmlPelanggaran}x {autoPelanggaran ? "(Auto-kumpul)" : ""}
                        </span>
                      ) : (
                        <span className="text-[12px] text-primary font-semibold">Bersih</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-text-2 text-[12px]">
                      {h.sumber || "Daring"}
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => setDetailTerpilihId(h.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-bg-soft border border-line text-ink hover:bg-mint hover:border-primary/30 hover:text-brand text-[12px] font-bold inline-flex items-center gap-1 transition-colors"
                        title="Lihat rincian jawaban & isian siswa"
                      >
                        <Eye size={13} /> Lihat
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      {hanyaSekali && h.adalahTerbaru && h.siswaKey && onAturRemidi ? (
                        sedangRemidi ? (
                          <button
                            type="button"
                            onClick={() => onAturRemidi(h.siswaKey, false)}
                            className="px-2.5 py-1.5 rounded-lg bg-mint border border-primary/30 text-brand hover:bg-danger-bg hover:border-danger/30 hover:text-danger text-[12px] font-bold transition-colors"
                            title="Klik untuk membatalkan izin remidi"
                          >
                            Remidi dibuka
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAturRemidi(h.siswaKey, true)}
                            className="px-2.5 py-1.5 rounded-lg bg-role-blue-bg border border-line-strong text-role-blue-ink text-[12px] font-bold transition-colors"
                          >
                            Buka remidi
                          </button>
                        )
                      ) : (
                        <span className="text-[12px] text-text-2">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {detailTerpilihId &&
        (() => {
          const terpilih = diperkaya.find((h) => h.id === detailTerpilihId);
          if (!terpilih) return null;
          return (
            <ModalDetailJawaban
              hasil={terpilih}
              soal={daftarSoal}
              onTutup={() => setDetailTerpilihId(null)}
              onSimpanNilai={onSimpanNilaiManual}
            />
          );
        })()}
    </div>
  );
}

export function KotakKosong({
  ikon: Ikon,
  judul,
  pesan,
}: {
  ikon: ComponentType<IkonProps>;
  judul: string;
  pesan: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-bg py-12 px-6 text-center">
      <Ikon size={30} className="mx-auto text-text-2 mb-2.5" />
      <p className="text-[15px] font-bold text-ink">{judul}</p>
      <p className="text-[14px] text-text-2 mt-1 max-w-sm mx-auto leading-relaxed">
        {pesan}
      </p>
    </div>
  );
}

export function ModalKoleksi({
  buka,
  judul,
  daftar,
  docIdAktif,
  onTutup,
  onPilih,
  onHapus,
}: {
  buka: boolean;
  judul: string;
  daftar: any[];
  docIdAktif: string;
  onTutup: () => void;
  onPilih: (r: any) => void;
  onHapus?: (id: string) => void;
}) {
  return (
    <AnimatePresence>
      {buka && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-ink/40 sm:p-4 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="bg-bg w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col max-h-[85dvh] overflow-hidden border border-line"
          >
            <div className="flex justify-between items-center p-4 border-b border-line bg-bg-soft">
              <h3 className="text-[16px] font-bold text-ink flex items-center gap-2">
                <History size={18} className="text-brand" /> {judul}
              </h3>
              <button
                onClick={onTutup}
                aria-label="Tutup"
                className="text-text-2 hover:text-danger bg-bg p-2 rounded-lg border border-line"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-4 overflow-y-auto custom-scrollbar flex-1 bg-bg-soft">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {daftar.length > 0 ? (
                  daftar.map((r) => (
                    <div
                      key={r.id}
                      onClick={() => onPilih(r)}
                      className={`flex flex-col p-3.5 rounded-xl border cursor-pointer transition-all ${
                        docIdAktif === r.id
                          ? "bg-mint border-primary/40"
                          : "bg-bg border-line hover:border-line-strong"
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2 mb-2">
                        <span className="text-[11px] font-bold text-text-2 bg-bg-soft px-2 py-0.5 rounded border border-line truncate">
                          {r.tipe}
                        </span>
                        {onHapus && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onHapus(r.id);
                            }}
                            aria-label="Hapus"
                            className="text-text-2 hover:text-danger p-1 shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                      <span className="font-bold text-ink text-[14px] leading-snug truncate">
                        {[
                          r.mapel || "Tanpa Mapel",
                          r.kelas ? `Kelas ${r.kelas}` : "",
                        ]
                          .filter(Boolean)
                          .join(" — ")}
                      </span>
                      <span className="text-[12px] text-text-2 mt-2 border-t border-line pt-2 line-clamp-2">
                        {r.topik || r.materi || "Tanpa Keterangan"}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full text-center py-12">
                    <FileQuestion size={36} className="mx-auto text-text-2 mb-3" />
                    <p className="text-[14px] text-text-2 font-medium">
                      Belum ada dokumen tersimpan.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function StatusKop({
  kop,
  npsn,
  lembagaDitemukan,
}: {
  kop: any;
  npsn: string;
  lembagaDitemukan: boolean;
}) {
  if (!npsn) {
    return (
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-ragu-bg border border-ragu-line text-[13px] text-ragu-ink">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">NPSN belum terisi pada profil Anda.</span> Naskah soal dan LJK akan dicetak tanpa kop lembaga.
        </p>
      </div>
    );
  }
  if (!lembagaDitemukan || !kop.namaLembaga) {
    return (
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-ragu-bg border border-ragu-line text-[13px] text-ragu-ink">
        <AlertTriangle size={16} className="shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <span className="font-bold">Kop lembaga NPSN {npsn} belum disiapkan.</span> Minta admin lembaga mengisi menu Kop Surat pada dashboard lembaga.
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-start sm:items-center gap-2.5 p-3.5 rounded-xl bg-mint border border-primary/30 text-[13px] text-brand">
      <Stamp size={16} className="shrink-0 mt-0.5 sm:mt-0" />
      <p className="leading-relaxed">
        Kop resmi <span className="font-bold">{kop.namaLembaga}</span> terpasang otomatis pada naskah soal, kunci jawaban, dan LJK.
      </p>
    </div>
  );
}
