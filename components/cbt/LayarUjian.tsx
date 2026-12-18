"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Flag,
  Grid2x2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { dbCbt } from "@/lib/firebaseCbt";
import { soalKeHtml } from "@/lib/soal";
import {
  dukungLayarPenuh,
  LABEL_PELANGGARAN,
  useKunciUjian,
  type CatatanPelanggaran,
} from "@/lib/useKunciUjian";
import {
  formatTimer,
  type PengaturanUjianCbt,
  type SoalPesertaCbt,
} from "@/lib/cbtTypes";
import { Badge, Brand, Button, Card, Input, Select, Sheet, Textarea } from "@/components/ui";
import ModalWacana, { type ItemWacana } from "@/components/cbt/ModalWacana";
import ModalKonfirmasi from "@/components/cbt/ModalKonfirmasi";

export type DataSesiUjian = {
  ujian: {
    id: string;
    kelasId: string;
    judul: string;
    jenis: string;
    petunjuk: string;
    pengaturan: PengaturanUjianCbt;
    jumlahSoal: number;
  };
  kelasNama: string;
  kelasKode: string;
  soal: SoalPesertaCbt[];
  sesi: {
    id: string;
    batasWaktuMs: number;
    jawabanSementara: Record<string, unknown>;
    raguSementara: Record<string, boolean>;
    pelanggaran: CatatanPelanggaran[];
    lanjutan: boolean;
  };
  serverNowMs: number;
};

function cekSoalTerisi(soal: SoalPesertaCbt, nilai: unknown): boolean {
  if (soal.tipe === "Jodohkan") {
    const n = soal.pasanganKiri?.length || 0;
    if (!nilai || typeof nilai !== "object" || n === 0) return false;
    const obj = nilai as Record<string, string>;
    return Object.values(obj).filter((v) => String(v || "").trim() !== "").length === n;
  }
  return nilai !== undefined && nilai !== null && String(nilai).trim() !== "";
}

export default function LayarUjian({
  data,
  uid,
  getIdToken,
  onSelesai,
}: {
  data: DataSesiUjian;
  uid: string;
  getIdToken: () => Promise<string | null>;
  onSelesai: (jawabanId: string) => void;
}) {
  const { ujian, kelasNama, kelasKode, soal, sesi, serverNowMs } = data;
  const draftKey = `cbt_draft_${ujian.id}_${uid}`;

  // Hitung offset jam klien terhadap waktu server agar timer tetap akurat
  const offsetServerRef = useRef<number>(serverNowMs - Date.now());

  // Gabungkan jawaban sementara dari server + cadangan localStorage jika lebih baru
  const [jawaban, setJawaban] = useState<Record<string, unknown>>(() => {
    const base = { ...(sesi.jawabanSementara || {}) };
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.jawaban && typeof parsed.jawaban === "object") {
            return { ...base, ...parsed.jawaban };
          }
        }
      } catch {
        /* abaikan */
      }
    }
    return base;
  });

  const [raguMap, setRaguMap] = useState<Record<string, boolean>>(() => {
    const base = { ...(sesi.raguSementara || {}) };
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(draftKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ragu && typeof parsed.ragu === "object") {
            return { ...base, ...parsed.ragu };
          }
        }
      } catch {
        /* abaikan */
      }
    }
    return base;
  });

  const [sudahSetujuAturan, setSudahSetujuAturan] = useState(false);
  const [indeksAktif, setIndeksAktif] = useState(0);
  const [sheetNomorBuka, setSheetNomorBuka] = useState(false);
  const [wacanaModalBuka, setWacanaModalBuka] = useState(false);
  const [konfirmasiBuka, setKonfirmasiBuka] = useState(false);

  const [sisaDetik, setSisaDetik] = useState<number>(() =>
    Math.max(0, Math.floor((sesi.batasWaktuMs - serverNowMs) / 1000))
  );
  const [statusSimpan, setStatusSimpan] = useState<
    "tersimpan" | "menyimpan" | "offline"
  >("tersimpan");
  const [sedangKumpul, setSedangKumpul] = useState(false);
  const [galatKumpul, setGalatKumpul] = useState("");

  const sudahKumpulRef = useRef(false);
  const jawabanRef = useRef(jawaban);
  const raguRef = useRef(raguMap);
  useEffect(() => {
    jawabanRef.current = jawaban;
  }, [jawaban]);
  useEffect(() => {
    raguRef.current = raguMap;
  }, [raguMap]);

  const batasPelanggaran = Math.max(1, Number(ujian.pengaturan.batasPelanggaran) || 3);
  const submitRef = useRef<
    (alasan: "manual" | "waktu_habis" | "pelanggaran") => Promise<void>
  >(async () => {});

  const kunci = useKunciUjian({
    aktif: sudahSetujuAturan && !sedangKumpul && !sudahKumpulRef.current,
    batas: batasPelanggaran,
    onBatasTercapai: () => {
      void submitRef.current("pelanggaran");
    },
  });

  const totalPelanggaranList = useMemo(
    () => [...(sesi.pelanggaran || []), ...kunci.pelanggaran],
    [sesi.pelanggaran, kunci.pelanggaran]
  );

  useEffect(() => {
    if (
      sudahSetujuAturan &&
      !sudahKumpulRef.current &&
      totalPelanggaranList.length >= batasPelanggaran
    ) {
      void submitRef.current("pelanggaran");
    }
  }, [sudahSetujuAturan, totalPelanggaranList.length, batasPelanggaran]);

  const kumpulkanJawaban = useCallback(
    async (alasan: "manual" | "waktu_habis" | "pelanggaran") => {
      if (sudahKumpulRef.current) return;
      sudahKumpulRef.current = true;
      setKonfirmasiBuka(false);
      setSedangKumpul(true);
      setGalatKumpul("");

      try {
        const token = await getIdToken();
        const perangkat =
          typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 160) : "";

        const res = await fetch("/api/cbt/kumpulkan", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ujianId: ujian.id,
            jawaban: jawabanRef.current,
            alasanKumpul: alasan,
            riwayatPelanggaran: [...(sesi.pelanggaran || []), ...kunci.pelanggaranRef.current],
            perangkat,
          }),
        });
        const hasil = await res.json();
        if (!res.ok) {
          sudahKumpulRef.current = false;
          setSedangKumpul(false);
          setGalatKumpul(hasil?.error || "Gagal mengumpulkan jawaban. Coba klik Selesai lagi.");
          return;
        }

        try {
          localStorage.removeItem(draftKey);
        } catch {
          /* abaikan */
        }

        onSelesai(hasil.jawabanId);
      } catch {
        sudahKumpulRef.current = false;
        setSedangKumpul(false);
        setGalatKumpul(
          "Koneksi terputus saat mengumpulkan jawaban. Jawabanmu masih tersimpan di perangkat, silakan coba lagi."
        );
      }
    },
    [draftKey, getIdToken, kunci.pelanggaranRef, onSelesai, sesi.pelanggaran, ujian.id]
  );

  useEffect(() => {
    submitRef.current = kumpulkanJawaban;
  }, [kumpulkanJawaban]);

  useEffect(() => {
    if (!sudahSetujuAturan || sedangKumpul) return;

    const hitungSisa = () => {
      const nowServer = Date.now() + offsetServerRef.current;
      const sisa = Math.max(0, Math.floor((sesi.batasWaktuMs - nowServer) / 1000));
      setSisaDetik(sisa);
      if (sisa <= 0 && !sudahKumpulRef.current) {
        void submitRef.current("waktu_habis");
      }
    };

    hitungSisa();
    const interval = window.setInterval(hitungSisa, 1000);
    return () => window.clearInterval(interval);
  }, [sudahSetujuAturan, sedangKumpul, sesi.batasWaktuMs]);

  useEffect(() => {
    const onOffline = () => setStatusSimpan("offline");
    const onOnline = () => setStatusSimpan("menyimpan");
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  useEffect(() => {
    if (!sudahSetujuAturan || sudahKumpulRef.current) return;

    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          jawaban,
          ragu: raguMap,
          updatedAt: Date.now(),
        })
      );
    } catch {
      /* abaikan */
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatusSimpan("offline");
      return;
    }

    setStatusSimpan("menyimpan");
    const timer = window.setTimeout(async () => {
      if (sudahKumpulRef.current) return;
      try {
        await updateDoc(doc(dbCbt, "cbt_sesi", sesi.id), {
          jawabanSementara: jawabanRef.current,
          raguSementara: raguRef.current,
          pelanggaran: [...(sesi.pelanggaran || []), ...kunci.pelanggaranRef.current],
          terakhirDisimpan: serverTimestamp(),
        });
        setStatusSimpan("tersimpan");
      } catch {
        setStatusSimpan("offline");
      }
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [
    jawaban,
    raguMap,
    totalPelanggaranList.length,
    sudahSetujuAturan,
    draftKey,
    sesi.id,
    sesi.pelanggaran,
    kunci.pelanggaranRef,
  ]);

  const daftarWacana = useMemo<ItemWacana[]>(() => {
    const peta = new Map<string, ItemWacana>();
    soal.forEach((s, idx) => {
      const w = String(s.wacana || "").trim();
      if (!w) return;
      const ada = peta.get(w);
      if (ada) ada.nomor.push(idx + 1);
      else peta.set(w, { teks: w, nomor: [idx + 1] });
    });
    return Array.from(peta.values());
  }, [soal]);

  const { statusSoalList, jumlahTerisi, jumlahRagu } = useMemo(() => {
    let terisi = 0;
    let ragu = 0;
    const list = soal.map((s, idx) => {
      const isTerisi = cekSoalTerisi(s, jawaban[s.id]);
      const isRagu = Boolean(raguMap[s.id]);
      if (isTerisi) terisi++;
      if (isRagu) ragu++;
      return { id: s.id, nomor: idx + 1, terisi: isTerisi, ragu: isRagu };
    });
    return { statusSoalList: list, jumlahTerisi: terisi, jumlahRagu: ragu };
  }, [soal, jawaban, raguMap]);

  const setJawab = (soalId: string, val: unknown) => {
    setJawaban((prev) => ({ ...prev, [soalId]: val }));
  };

  const setJawabJodohkan = (soalId: string, kiri: string, kanan: string) => {
    setJawaban((prev) => {
      const lama =
        prev[soalId] && typeof prev[soalId] === "object"
          ? (prev[soalId] as Record<string, string>)
          : {};
      return { ...prev, [soalId]: { ...lama, [kiri]: kanan } };
    });
  };

  const toggleRagu = (soalId: string) => {
    setRaguMap((prev) => ({ ...prev, [soalId]: !prev[soalId] }));
  };

  const mulaiDenganAturan = async () => {
    if (ujian.pengaturan.modeLayarPenuh !== false && dukungLayarPenuh()) {
      await kunci.mulai();
    }
    setSudahSetujuAturan(true);
  };

  const soalAktif = soal[indeksAktif];
  const persenProgres =
    soal.length > 0 ? Math.min(100, Math.round((jumlahTerisi / soal.length) * 100)) : 0;

  const teksSimpan =
    statusSimpan === "offline"
      ? "Koneksi terputus — jawaban disimpan di perangkat"
      : statusSimpan === "menyimpan"
        ? "Menyimpan jawaban..."
        : "Jawaban tersimpan otomatis";

  // =========================================================================
  // LAYAR PERSETUJUAN ATURAN SEBELUM MULAI
  // =========================================================================
  if (!sudahSetujuAturan) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft px-4 py-8">
        <Card padding="lg" className="w-full max-w-[540px] space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Brand ukuran="sm" sublabel="CBT" />
            <Badge variant="netral">
              {kelasNama || kelasKode} · {soal.length} soal
            </Badge>
          </div>

          <div>
            <h1 className="text-[26px] sm:text-[30px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
              {ujian.judul}
            </h1>
            {ujian.petunjuk && (
              <p className="mt-2 text-[16px] text-text-2 leading-relaxed whitespace-pre-line">
                {ujian.petunjuk}
              </p>
            )}
          </div>

          {sesi.lanjutan && (
            <div className="rounded-[14px] bg-mint border border-primary/30 px-4 py-3 text-[15px] font-semibold text-brand">
              Sesi ujianmu sedang berjalan. Jawaban sebelumnya sudah dipulihkan dan sisa waktu{" "}
              <span className="tabular-angka font-extrabold">{formatTimer(sisaDetik)}</span> tetap
              berlanjut.
            </div>
          )}

          <ol className="space-y-3 border-y border-line py-4 text-[16px] text-ink">
            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-mint text-brand font-extrabold text-[14px] inline-flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                Waktu pengerjaan <strong>{ujian.pengaturan.waktuMenit} menit</strong> berjalan dari
                server. Saat waktu habis, jawaban dikumpulkan otomatis.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-mint text-brand font-extrabold text-[14px] inline-flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                Tetap di halaman ujian. Batas peringatan:{" "}
                <strong>{batasPelanggaran} kali</strong> (melebihi batas akan mengumpulkan jawaban
                otomatis).
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-full bg-mint text-brand font-extrabold text-[14px] inline-flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                Jawaban tersimpan otomatis. Jangan menutup browser sebelum menekan tombol{" "}
                <strong>Selesai</strong>.
              </span>
            </li>
          </ol>

          <Button variant="primary" size="lg" fullWidth onClick={mulaiDenganAturan}>
            {sesi.lanjutan ? "Lanjutkan ujian sekarang" : "Saya paham, mulai ujian"}
          </Button>
        </Card>
      </div>
    );
  }

  const renderTombolNomor = (kolomClass: string, tutupSheet = false) => (
    <div className={`grid ${kolomClass} gap-2`}>
      {statusSoalList.map((item, idx) => {
        const aktif = idx === indeksAktif;
        let warnaClass = "bg-bg text-ink border-line-strong hover:border-ink";
        if (item.ragu) {
          warnaClass = "bg-ragu-bg text-ragu-ink border-ragu-line";
        } else if (item.terisi) {
          warnaClass = "bg-primary text-white border-primary";
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setIndeksAktif(idx);
              if (tutupSheet) setSheetNomorBuka(false);
            }}
            aria-label={`Soal nomor ${item.nomor}`}
            aria-current={aktif ? "step" : undefined}
            className={`tabular-angka min-h-[44px] rounded-[10px] border-2 text-[15px] font-extrabold transition-colors ui-focus cursor-pointer flex items-center justify-center ${warnaClass} ${
              aktif ? "!border-ink ring-2 ring-ink/25" : ""
            }`}
          >
            {item.nomor}
          </button>
        );
      })}
    </div>
  );

  const renderLegendaNomor = () => (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] font-semibold text-text-2">
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-[4px] bg-primary inline-block" />
        Terjawab
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-[4px] bg-ragu-bg border border-ragu-line inline-block" />
        Ragu-ragu
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-[4px] bg-bg border border-line-strong inline-block" />
        Belum
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="w-3.5 h-3.5 rounded-[4px] bg-bg border-2 border-ink inline-block" />
        Aktif
      </span>
    </div>
  );

  const rentangWacanaAktif = soalAktif?.wacana
    ? daftarWacana.find((w) => w.teks === String(soalAktif.wacana || "").trim())
    : null;
  const judulBacaanAktif = rentangWacanaAktif
    ? rentangWacanaAktif.nomor.length > 1
      ? `Bacaan untuk soal ${rentangWacanaAktif.nomor[0]}–${
          rentangWacanaAktif.nomor[rentangWacanaAktif.nomor.length - 1]
        }`
      : `Bacaan untuk soal ${indeksAktif + 1}`
    : `Bacaan untuk soal ${indeksAktif + 1}`;

  const valAktif = soalAktif ? jawaban[soalAktif.id] : undefined;
  const isRaguAktif = soalAktif ? Boolean(raguMap[soalAktif.id]) : false;

  return (
    <div className="min-h-[100dvh] flex flex-col bg-bg-soft text-ink select-none">
      {/* ================================================================
          HEADER PUTIH UJIAN
      ================================================================ */}
      <header className="pt-safe sticky top-0 z-30 bg-bg border-b border-line">
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Kiri: Brand kecil + Judul + Subinfo */}
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="hidden sm:inline-flex shrink-0">
              <Brand ukuran="sm" />
            </span>
            <div className="min-w-0">
              <div className="text-[16px] sm:text-[17px] font-extrabold text-ink truncate max-w-[200px] sm:max-w-[280px]">
                {ujian.judul}
              </div>
              <div className="text-[13px] font-semibold text-text-2 truncate">
                {kelasNama || kelasKode} · {soal.length} soal
              </div>
            </div>
          </div>

          {/* Tengah (md+): Bilah Progres Hijau 8px */}
          <div className="hidden md:flex items-center gap-3 flex-1 max-w-[300px] mx-2">
            <div className="flex-1 h-2 rounded-full bg-line overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-200 rounded-full"
                style={{ width: `${persenProgres}%` }}
              />
            </div>
            <span className="tabular-angka text-[14px] font-bold text-ink whitespace-nowrap">
              {jumlahTerisi} dari {soal.length}
              <span className="hidden md:inline lg:hidden"> dijawab</span>
            </span>
          </div>

          {/* Kanan: Lencana Peringatan, Pil Timer Gelap, Tombol Selesai */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap">
            <Badge variant="bahaya" className="tabular-angka">
              Peringatan {totalPelanggaranList.length} dari {batasPelanggaran}
            </Badge>

            <span className="tabular-angka rounded-full bg-ink text-white px-3.5 py-2 text-[14px] sm:text-[15px] font-extrabold leading-none">
              Sisa {formatTimer(sisaDetik)}
            </span>

            <Button
              variant="primary"
              size="md"
              disabled={sedangKumpul}
              onClick={() => setKonfirmasiBuka(true)}
            >
              Selesai
            </Button>
          </div>
        </div>

        {/* Bilah Progres di HP (< md) */}
        <div className="md:hidden px-4 pb-3 flex items-center gap-3">
          <div className="flex-1 h-2 rounded-full bg-line overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-200 rounded-full"
              style={{ width: `${persenProgres}%` }}
            />
          </div>
          <span className="tabular-angka text-[13px] font-bold text-ink whitespace-nowrap">
            {jumlahTerisi} dari {soal.length}
          </span>
        </div>
      </header>

      {galatKumpul && (
        <div
          role="alert"
          className="bg-danger-bg border-b border-danger/30 px-4 py-3 text-[15px] font-semibold text-danger text-center"
        >
          {galatKumpul}
        </div>
      )}

      {/* ================================================================
          BADAN UJIAN: AREA SOAL + PANEL NOMOR SOAL
      ================================================================ */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Kolom Soal */}
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 max-w-[820px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {soal.length === 0 || !soalAktif ? (
              <Card padding="lg" className="text-center text-[16px] text-text-2">
                Belum ada butir soal pada ujian ini.
              </Card>
            ) : (
              <>
                {/* Kartu Bacaan / Wacana */}
                {soalAktif.wacana && (
                  <Card padding="md" className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[15px] font-extrabold text-brand">
                        {judulBacaanAktif}
                      </span>
                      {daftarWacana.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setWacanaModalBuka(true)}
                          className="text-[14px] font-bold text-brand hover:underline inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <BookOpen size={16} strokeWidth={2.2} />
                          <span>Lihat semua bacaan</span>
                        </button>
                      )}
                    </div>
                    <div
                      className="text-[16px] text-ink leading-relaxed [&_svg]:max-w-full [&_svg]:my-2"
                      dangerouslySetInnerHTML={{ __html: soalKeHtml(soalAktif.wacana) }}
                    />
                  </Card>
                )}

                {/* Kartu Soal Utama */}
                <Card padding="lg" className="space-y-6">
                  {/* Baris Nomor Soal & Tombol Ragu-ragu */}
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
                      Soal nomor {indeksAktif + 1}
                    </h2>

                    <button
                      type="button"
                      onClick={() => toggleRagu(soalAktif.id)}
                      className={`min-h-[44px] px-4 rounded-[12px] border-2 text-[15px] font-extrabold inline-flex items-center gap-2 transition-colors ui-focus cursor-pointer ${
                        isRaguAktif
                          ? "bg-ragu-bg border-ragu-line text-ragu-ink"
                          : "bg-bg border-ragu-line text-ragu-ink hover:bg-ragu-bg/60"
                      }`}
                    >
                      <Flag size={18} strokeWidth={2.2} />
                      <span>{isRaguAktif ? "Ditandai ragu-ragu" : "Ragu-ragu"}</span>
                    </button>
                  </div>

                  {/* Pertanyaan */}
                  <div
                    className="text-[19px] sm:text-[22px] font-semibold leading-[1.55] text-ink [&_svg]:max-w-full [&_svg]:my-3"
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(soalAktif.pertanyaan) }}
                  />

                  {/* Pilihan Ganda — Tinggi 62px, border 2px, lingkaran 38px */}
                  {soalAktif.tipe === "PG" && soalAktif.opsi && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                      {soalAktif.opsi.map((op) => {
                        const terpilih = valAktif === op.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setJawab(soalAktif.id, op.id)}
                            aria-pressed={terpilih}
                            className={`w-full min-h-[62px] px-4 py-3.5 rounded-[14px] border-2 text-left flex items-center gap-3.5 transition-colors ui-focus cursor-pointer ${
                              terpilih
                                ? "bg-mint-2 border-primary"
                                : "bg-bg border-line-strong hover:border-primary"
                            }`}
                          >
                            <span
                              className={`w-[38px] h-[38px] rounded-full border-2 text-[16px] font-extrabold inline-flex items-center justify-center shrink-0 transition-colors ${
                                terpilih
                                  ? "bg-primary border-primary text-white"
                                  : "bg-bg border-line-strong text-ink"
                              }`}
                            >
                              {op.id}
                            </span>
                            <span
                              className="text-[16px] font-semibold text-ink leading-snug flex-1 [&_svg]:max-w-full"
                              dangerouslySetInnerHTML={{ __html: soalKeHtml(op.teks) }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Benar / Salah */}
                  {soalAktif.tipe === "Benar/Salah" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1 max-w-[520px]">
                      {[
                        { id: "Benar", huruf: "B", label: "Benar" },
                        { id: "Salah", huruf: "S", label: "Salah" },
                      ].map((op) => {
                        const terpilih = valAktif === op.id;
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => setJawab(soalAktif.id, op.id)}
                            aria-pressed={terpilih}
                            className={`w-full min-h-[62px] px-4 py-3.5 rounded-[14px] border-2 text-left flex items-center gap-3.5 transition-colors ui-focus cursor-pointer ${
                              terpilih
                                ? "bg-mint-2 border-primary"
                                : "bg-bg border-line-strong hover:border-primary"
                            }`}
                          >
                            <span
                              className={`w-[38px] h-[38px] rounded-full border-2 text-[16px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                                terpilih
                                  ? "bg-primary border-primary text-white"
                                  : "bg-bg border-line-strong text-ink"
                              }`}
                            >
                              {op.huruf}
                            </span>
                            <span className="text-[17px] font-bold text-ink">{op.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Menjodohkan */}
                  {soalAktif.tipe === "Jodohkan" && soalAktif.pasanganKiri && (
                    <div className="space-y-3 pt-1">
                      {soalAktif.pasanganKiri.map((kiri, i) => {
                        const jMap =
                          valAktif && typeof valAktif === "object"
                            ? (valAktif as Record<string, string>)
                            : {};
                        const nilaiTerpilih = jMap[kiri] || "";
                        return (
                          <div
                            key={i}
                            className="rounded-[14px] border border-line bg-bg-soft p-4 flex flex-col sm:flex-row sm:items-center gap-3"
                          >
                            <div className="flex-1 flex items-baseline gap-2.5 text-[16px] font-semibold text-ink">
                              <span className="font-extrabold text-brand">{i + 1}.</span>
                              <span dangerouslySetInnerHTML={{ __html: soalKeHtml(kiri) }} />
                            </div>
                            <Select
                              value={nilaiTerpilih}
                              onChange={(e) => setJawabJodohkan(soalAktif.id, kiri, e.target.value)}
                              aria-label={`Pasangan untuk pernyataan ${i + 1}`}
                              className="sm:w-[260px] shrink-0 select-text"
                            >
                              <option value="">Pilih pasangan...</option>
                              {(soalAktif.pasanganKanan || []).map((kanan, idxK) => (
                                <option key={idxK} value={kanan}>
                                  {String.fromCharCode(65 + idxK)}. {kanan}
                                </option>
                              ))}
                            </Select>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Isian Singkat */}
                  {soalAktif.tipe === "Isian Singkat" && (
                    <div className="pt-1 max-w-[540px] select-text">
                      <label className="block text-[15px] font-bold text-ink mb-2">
                        Jawaban singkat
                      </label>
                      <Input
                        type="text"
                        value={typeof valAktif === "string" ? valAktif : ""}
                        onChange={(e) => setJawab(soalAktif.id, e.target.value)}
                        placeholder="Ketik jawaban singkatmu di sini..."
                        className="select-text"
                      />
                    </div>
                  )}

                  {/* Uraian */}
                  {soalAktif.tipe === "Uraian" && (
                    <div className="pt-1 select-text">
                      <label className="block text-[15px] font-bold text-ink mb-2">
                        Jawaban uraian
                      </label>
                      <Textarea
                        rows={5}
                        value={typeof valAktif === "string" ? valAktif : ""}
                        onChange={(e) => setJawab(soalAktif.id, e.target.value)}
                        placeholder="Tulis jawaban uraian secara jelas..."
                        className="min-h-[150px] select-text"
                      />
                    </div>
                  )}
                </Card>

                {/* Navigasi Soal + Status Simpan Otomatis */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <Button
                      variant="secondary"
                      size="md"
                      disabled={indeksAktif === 0}
                      onClick={() => setIndeksAktif((i) => Math.max(0, i - 1))}
                    >
                      <ChevronLeft size={20} strokeWidth={2.2} />
                      <span>Kembali</span>
                    </Button>

                    <span className="hidden sm:inline text-[14px] font-semibold text-text-2 text-center">
                      {teksSimpan}
                    </span>

                    {indeksAktif < soal.length - 1 ? (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => setIndeksAktif((i) => Math.min(soal.length - 1, i + 1))}
                      >
                        <span>Lanjut</span>
                        <ChevronRight size={20} strokeWidth={2.2} />
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => setKonfirmasiBuka(true)}
                      >
                        <span>Selesai</span>
                      </Button>
                    )}
                  </div>

                  <p className="sm:hidden text-center text-[14px] font-semibold text-text-2">
                    {teksSimpan}
                  </p>

                  {/* Tombol HP: Lihat semua nomor soal */}
                  <div className="md:hidden pt-1">
                    <Button
                      variant="secondary"
                      size="md"
                      fullWidth
                      onClick={() => setSheetNomorBuka(true)}
                    >
                      <Grid2x2 size={20} strokeWidth={2.2} />
                      <span>Lihat semua nomor soal</span>
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* PANEL BAWAH TABLET (md .. lg): 10 Kolom */}
          <div className="hidden md:block lg:hidden bg-bg border-t border-line px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-[16px] font-extrabold text-ink">Nomor soal</h3>
              {renderLegendaNomor()}
            </div>
            {renderTombolNomor("grid-cols-10")}
          </div>
        </main>

        {/* PANEL KANAN LAPTOP (lg+): Lebar 300px, 5 Kolom */}
        <aside className="hidden lg:flex lg:w-[300px] shrink-0 flex-col border-l border-line bg-bg sticky top-[73px] h-[calc(100dvh-73px)]">
          <div className="px-5 py-4 border-b border-line">
            <h3 className="text-[17px] font-extrabold text-ink">Nomor soal</h3>
            <p className="text-[14px] text-text-2 mt-0.5 tabular-angka">
              {jumlahTerisi} terjawab · {jumlahRagu} ragu
            </p>
          </div>
          <div className="p-4 flex-1 overflow-y-auto custom-scrollbar">
            {renderTombolNomor("grid-cols-5")}
          </div>
          <div className="px-5 py-4 border-t border-line bg-bg-soft">{renderLegendaNomor()}</div>
        </aside>
      </div>

      {/* SHEET NOMOR SOAL KHUSUS HP */}
      <Sheet
        terbuka={sheetNomorBuka}
        onTutup={() => setSheetNomorBuka(false)}
        judul={`Semua nomor soal (${jumlahTerisi}/${soal.length})`}
      >
        <div className="space-y-4">
          {renderLegendaNomor()}
          {renderTombolNomor("grid-cols-5", true)}
        </div>
      </Sheet>

      {/* Overlay Pelanggaran Layar */}
      {kunci.terkunci && !sedangKumpul && (
        <div
          className="fixed inset-0 z-50 bg-ink/80 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <Card padding="lg" className="w-full max-w-[440px] space-y-4">
            <Badge variant="bahaya">
              <ShieldAlert size={16} strokeWidth={2.2} />
              <span>Peringatan {totalPelanggaranList.length} dari {batasPelanggaran}</span>
            </Badge>
            <h2 className="text-[22px] font-extrabold text-ink leading-snug">
              Layar ujian dikunci sementara
            </h2>
            <p className="text-[16px] text-text-2 leading-relaxed">
              Terdeteksi:{" "}
              <strong className="text-ink">{LABEL_PELANGGARAN[kunci.terkunci.jenis]}</strong>.
              Tetaplah di halaman ujian agar jawaban tidak terkumpul otomatis.
            </p>
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => void kunci.kembaliKeUjian()}
            >
              Kembali ke ujian
            </Button>
          </Card>
        </div>
      )}

      {/* Overlay Sedang Mengumpulkan */}
      {sedangKumpul && (
        <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4 backdrop-blur-sm">
          <Card padding="md" className="flex items-center gap-3">
            <Loader2 size={22} className="animate-spin text-primary" />
            <span className="text-[16px] font-bold text-ink">
              Menyimpan &amp; menilai jawabanmu...
            </span>
          </Card>
        </div>
      )}

      <ModalWacana
        terbuka={wacanaModalBuka}
        daftar={daftarWacana}
        onTutup={() => setWacanaModalBuka(false)}
      />

      <ModalKonfirmasi
        terbuka={konfirmasiBuka}
        totalSoal={soal.length}
        terisi={jumlahTerisi}
        ragu={jumlahRagu}
        sedangKumpul={sedangKumpul}
        onBatal={() => setKonfirmasiBuka(false)}
        onKumpul={() => void kumpulkanJawaban("manual")}
      />
    </div>
  );
}
