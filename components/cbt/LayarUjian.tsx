"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { BookOpen, Loader2, ShieldAlert, X } from "lucide-react";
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
import {
  BacaanBergaris,
  BilahCentang,
  Bulatan,
  IndikatorPelanggaran,
  PanelLJK,
  WordmarkLjk,
  type ItemPanelLjk,
  type StatusButir,
} from "@/components/ljk";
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

const LABEL_TIPE_MONO: Record<SoalPesertaCbt["tipe"], string> = {
  PG: "PILIHAN GANDA",
  "Benar/Salah": "BENAR / SALAH",
  Jodohkan: "MENJODOHKAN",
  "Isian Singkat": "ISIAN SINGKAT",
  Uraian: "URAIAN",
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
  const { ujian, kelasKode, soal, sesi, serverNowMs } = data;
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
  const [modeTampilan, setModeTampilan] = useState<"satu" | "semua">("satu");
  const [indeksAktif, setIndeksAktif] = useState(0);
  const [lembarLjkHpBuka, setLembarLjkHpBuka] = useState(false);
  const [wacanaModalBuka, setWacanaModalBuka] = useState(false);
  const [konfirmasiBuka, setKonfirmasiBuka] = useState(false);

  const [sisaDetik, setSisaDetik] = useState<number>(() =>
    Math.max(0, Math.floor((sesi.batasWaktuMs - serverNowMs) / 1000))
  );
  const [statusSimpan, setStatusSimpan] = useState<
    "tersimpan" | "menyimpan" | "offline"
  >("tersimpan");
  const [jamSimpanTerakhir, setJamSimpanTerakhir] = useState<string>(() =>
    new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(":", ".")
  );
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

  // Gabungkan pelanggaran sebelumnya (dari refresh) + sesi tab saat ini
  const totalPelanggaranList = useMemo(
    () => [...(sesi.pelanggaran || []), ...kunci.pelanggaran],
    [sesi.pelanggaran, kunci.pelanggaran]
  );

  // Kumpul otomatis jika total pelanggaran (termasuk sebelum refresh) >= batas
  useEffect(() => {
    if (
      sudahSetujuAturan &&
      !sudahKumpulRef.current &&
      totalPelanggaranList.length >= batasPelanggaran
    ) {
      void submitRef.current("pelanggaran");
    }
  }, [sudahSetujuAturan, totalPelanggaranList.length, batasPelanggaran]);

  // Fungsi pengumpulan jawaban ke server (/api/cbt/kumpulkan)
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
          setGalatKumpul(hasil?.error || "Gagal mengumpulkan jawaban. Coba klik Kumpulkan lagi.");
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

  // Timer berbasis server (batasWaktuMs) — tahan refresh & tidak drift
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

  // Deteksi status online/offline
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

  // Autosave ke localStorage langsung + debounce 3 detik ke Firestore cbt_sesi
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
        setJamSimpanTerakhir(
          new Date()
            .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
            .replace(":", ".")
        );
      } catch {
        setStatusSimpan("offline");
      }
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [jawaban, raguMap, totalPelanggaranList.length, sudahSetujuAturan, draftKey, sesi.id, sesi.pelanggaran, kunci.pelanggaranRef]);

  // Daftar wacana unik untuk modal jendela baca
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

  // Data untuk PanelLJK & BilahCentang
  const { itemsPanel, statusCentang, jumlahTerisi, jumlahRagu } = useMemo(() => {
    let terisi = 0;
    let ragu = 0;
    const panel: ItemPanelLjk[] = [];
    const centang: StatusButir[] = [];

    soal.forEach((s, idx) => {
      const val = jawaban[s.id];
      const isTerisi = cekSoalTerisi(s, val);
      const isRagu = Boolean(raguMap[s.id]);
      if (isTerisi) terisi++;
      if (isRagu) ragu++;

      panel.push({
        id: s.id,
        nomor: idx + 1,
        tipe: s.tipe,
        opsiHuruf: s.opsi?.map((o) => o.id),
        jawabanHuruf: typeof val === "string" ? val : null,
        terisi: isTerisi,
        ragu: isRagu,
      });

      if (idx === indeksAktif) centang.push("aktif");
      else if (isRagu) centang.push("ragu");
      else if (isTerisi) centang.push("terisi");
      else centang.push("kosong");
    });

    return {
      itemsPanel: panel,
      statusCentang: centang,
      jumlahTerisi: terisi,
      jumlahRagu: ragu,
    };
  }, [soal, jawaban, raguMap, indeksAktif]);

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

  const waktuKritis = sisaDetik > 0 && sisaDetik < 300;
  const soalAktif = soal[indeksAktif];

  // =========================================================================
  // MODAL PERSETUJUAN ATURAN MODE UJIAN (SEBELUM MULAI / SAAT REFRESH)
  // =========================================================================
  if (!sudahSetujuAturan) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--paper)] px-4 py-8">
        <div className="w-full max-w-[500px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--rule)]">
            <span className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
              ATURAN MODE UJIAN
            </span>
            <span className="font-ljk-mono text-[11px] text-[var(--muted)]">
              {kelasKode} · {soal.length} SOAL
            </span>
          </div>

          <h1 className="mt-4 font-ljk-sans font-extrabold text-[24px] sm:text-[26px] leading-tight tracking-[-0.025em] text-[#15171C]">
            {ujian.judul}
          </h1>

          {sesi.lanjutan && (
            <div className="mt-3 px-3.5 py-2.5 rounded-[8px] bg-[var(--ok-bg)] text-[var(--ok-fg)] text-[13px]">
              Sesi ujianmu sedang berjalan. Jawaban sebelumnya sudah dipulihkan dan sisa waktu{" "}
              <strong className="font-ljk-mono">{formatTimer(sisaDetik)}</strong> tetap berlanjut.
            </div>
          )}

          {ujian.petunjuk && (
            <p className="mt-3 text-[14px] text-[var(--muted)] leading-relaxed whitespace-pre-line">
              {ujian.petunjuk}
            </p>
          )}

          <ol className="mt-5 border-t border-b border-[var(--rule)] divide-y divide-[var(--rule)] text-[13.5px] text-[#15171C]">
            <li className="py-3 flex items-baseline gap-3">
              <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">
                01
              </span>
              <span>
                Waktu pengerjaan{" "}
                <strong className="font-ljk-mono">{ujian.pengaturan.waktuMenit} menit</strong>{" "}
                berjalan otomatis dari server. Ketika waktu habis, jawaban dikumpulkan otomatis.
              </span>
            </li>
            <li className="py-3 flex items-baseline gap-3">
              <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">
                02
              </span>
              <span>
                Dilarang berpindah tab, membuka aplikasi lain, atau keluar dari layar penuh. Batas
                pelanggaran:{" "}
                <strong className="font-ljk-mono">{batasPelanggaran} kali</strong> (melebihi batas
                akan mengumpulkan ujian otomatis).
              </span>
            </li>
            <li className="py-3 flex items-baseline gap-3">
              <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">
                03
              </span>
              <span>
                Setiap jawaban tersimpan otomatis ke server dan perangkat. Jangan menutup browser
                sebelum menekan tombol Kumpulkan.
              </span>
            </li>
          </ol>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={mulaiDenganAturan}
              className="ljk-btn-primary px-6 min-h-[48px] text-[15px]"
            >
              {sesi.lanjutan ? "Lanjutkan ujian sekarang →" : "Saya paham, mulai ujian →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render satu butir soal (dipakai di mode 1 soal maupun semua soal)
  const renderButirSoal = (s: SoalPesertaCbt, nomorUrut: number) => {
    const val = jawaban[s.id];
    const isRagu = Boolean(raguMap[s.id]);
    const rentangWacana = s.wacana
      ? daftarWacana.find((w) => w.teks === String(s.wacana || "").trim())
      : null;
    const labelWacana = rentangWacana
      ? rentangWacana.nomor.length > 1
        ? `BACAAN · SOAL ${rentangWacana.nomor[0]}–${rentangWacana.nomor[rentangWacana.nomor.length - 1]}`
        : `BACAAN · SOAL ${nomorUrut}`
      : `BACAAN · SOAL ${nomorUrut}`;

    return (
      <div key={s.id} className="space-y-5">
        {s.wacana && (
          <div className="space-y-2">
            <BacaanBergaris label={labelWacana} html={soalKeHtml(s.wacana)} />
            {daftarWacana.length > 0 && (
              <button
                type="button"
                onClick={() => setWacanaModalBuka(true)}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--link)] hover:underline"
              >
                <BookOpen size={14} />
                <span>Buka jendela baca</span>
              </button>
            )}
          </div>
        )}

        {/* Baris Nomor & Tandai Ragu */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-baseline gap-2">
            <span className="font-ljk-mono font-semibold text-[32px] sm:text-[36px] leading-none text-[var(--ljk-ink)]">
              {nomorUrut}
            </span>
            <span className="font-ljk-mono text-[11.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
              / {soal.length} · {LABEL_TIPE_MONO[s.tipe]}
            </span>
          </div>

          <button
            type="button"
            onClick={() => toggleRagu(s.id)}
            className={`px-3 py-1.5 rounded-[8px] border border-dashed text-[12.5px] font-semibold transition-colors min-h-[36px] ${
              isRagu
                ? "bg-[var(--ragu)] border-[var(--ragu-line)] text-[#7A4700]"
                : "bg-transparent border-[var(--ragu-line)] text-[#8A5200] hover:bg-[var(--ragu)]/40"
            }`}
          >
            {isRagu ? "Ditandai ragu" : "Tandai ragu"}
          </button>
        </div>

        {/* Teks Pertanyaan */}
        <div
          className="text-[16px] sm:text-[17px] leading-[1.6] text-[#15171C] [&_svg]:max-w-full [&_svg]:my-3"
          dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
        />

        {/* Area Jawaban sesuai Tipe Soal */}
        {s.tipe === "PG" && s.opsi && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {s.opsi.map((op) => {
              const terpilih = val === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setJawab(s.id, op.id)}
                  aria-pressed={terpilih}
                  className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5 rounded-[8px] border-[1.5px] min-h-[56px] transition-colors ${
                    terpilih
                      ? "bg-[var(--sheet)] border-[#15171C]"
                      : "bg-[var(--sheet)]/60 border-[var(--rule)] hover:border-[#15171C]/50"
                  }`}
                >
                  <Bulatan huruf={op.id} terisi={terpilih} ukuran="lg" />
                  <span
                    className="text-[15px] text-[#15171C] leading-snug flex-1 [&_svg]:max-w-full"
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(op.teks) }}
                  />
                </button>
              );
            })}
          </div>
        )}

        {s.tipe === "Benar/Salah" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-[460px]">
            {[
              { id: "Benar", huruf: "B", label: "Benar" },
              { id: "Salah", huruf: "S", label: "Salah" },
            ].map((op) => {
              const terpilih = val === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setJawab(s.id, op.id)}
                  aria-pressed={terpilih}
                  className={`w-full text-left flex items-center gap-3.5 px-4 py-3.5 rounded-[8px] border-[1.5px] min-h-[56px] transition-colors ${
                    terpilih
                      ? "bg-[var(--sheet)] border-[#15171C]"
                      : "bg-[var(--sheet)]/60 border-[var(--rule)] hover:border-[#15171C]/50"
                  }`}
                >
                  <Bulatan huruf={op.huruf} terisi={terpilih} ukuran="lg" />
                  <span className="text-[15.5px] font-semibold text-[#15171C]">
                    {op.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {s.tipe === "Jodohkan" && s.pasanganKiri && (
          <div className="space-y-3 pt-1">
            {s.pasanganKiri.map((kiri, i) => {
              const jMap =
                val && typeof val === "object" ? (val as Record<string, string>) : {};
              const nilaiTerpilih = jMap[kiri] || "";
              return (
                <div
                  key={i}
                  className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="flex-1 flex items-baseline gap-2.5 text-[14.5px] text-[#15171C]">
                    <span className="font-ljk-mono text-[12px] font-semibold text-[var(--ljk-ink)]">
                      {i + 1}.
                    </span>
                    <span
                      dangerouslySetInnerHTML={{ __html: soalKeHtml(kiri) }}
                    />
                  </div>
                  <select
                    value={nilaiTerpilih}
                    onChange={(e) => setJawabJodohkan(s.id, kiri, e.target.value)}
                    aria-label={`Pasangan untuk pernyataan ${i + 1}`}
                    className="ljk-input sm:w-[240px] shrink-0 select-text"
                  >
                    <option value="">— Pilih pasangan —</option>
                    {(s.pasanganKanan || []).map((kanan, idxK) => (
                      <option key={idxK} value={kanan}>
                        {String.fromCharCode(65 + idxK)}. {kanan}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        )}

        {s.tipe === "Isian Singkat" && (
          <div className="pt-1 max-w-[520px] select-text">
            <label className="block font-ljk-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--muted)] mb-1.5">
              JAWABAN SINGKAT
            </label>
            <input
              type="text"
              value={typeof val === "string" ? val : ""}
              onChange={(e) => setJawab(s.id, e.target.value)}
              placeholder="Ketik jawaban singkatmu di sini..."
              className="ljk-input select-text"
            />
          </div>
        )}

        {s.tipe === "Uraian" && (
          <div className="pt-1 select-text">
            <label className="block font-ljk-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--muted)] mb-1.5">
              JAWABAN URAIAN
            </label>
            <textarea
              rows={5}
              value={typeof val === "string" ? val : ""}
              onChange={(e) => setJawab(s.id, e.target.value)}
              placeholder="Tulis jawaban uraian secara jelas dan sistematis..."
              className="ljk-input py-3 min-h-[140px] leading-relaxed select-text"
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--paper)] select-none">
      {/* ================================================================
          HEADER UJIAN (HP, Tablet, Laptop)
      ================================================================ */}
      <header className="pt-safe sticky top-0 z-30 bg-[var(--sheet)] border-b border-[var(--rule)]">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Kiri: HP tampil SISA WAKTU; Tablet/Laptop tampil judul & BilahCentang */}
          <div className="flex items-center gap-4 min-w-0 flex-1">
            <div className="md:hidden">
              <div className="font-ljk-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--muted)]">
                SISA WAKTU
              </div>
              <div
                className={`font-ljk-mono font-semibold text-[22px] leading-none mt-0.5 ${
                  waktuKritis ? "text-[var(--ljk-danger)] animate-pulse" : "text-[#15171C]"
                }`}
              >
                {formatTimer(sisaDetik)}
              </div>
            </div>

            <div className="hidden md:flex items-center gap-3 min-w-0">
              <span className="hidden lg:inline shrink-0">
                <WordmarkLjk sublabel="" />
              </span>
              <div className="min-w-0">
                <div className="font-ljk-sans font-bold text-[15px] text-[#15171C] truncate">
                  {ujian.judul}
                </div>
                <div className="lg:hidden font-ljk-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  {kelasKode} · {soal.length} SOAL
                </div>
              </div>
            </div>

            {/* BilahCentang di Laptop (lg+) */}
            <div className="hidden lg:flex items-center flex-1 justify-center px-3 overflow-hidden">
              <BilahCentang
                items={statusCentang}
                onPilih={(idx) => {
                  setIndeksAktif(idx);
                  setModeTampilan("satu");
                }}
              />
            </div>
          </div>

          {/* Kanan: Pelanggaran, Timer (md+), Kumpulkan */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <IndikatorPelanggaran
              jumlah={totalPelanggaranList.length}
              batas={batasPelanggaran}
              tampilAngka
            />

            <div className="hidden md:block text-right">
              <div className="font-ljk-mono text-[9.5px] uppercase tracking-[0.14em] text-[var(--muted)]">
                SISA WAKTU
              </div>
              <div
                className={`font-ljk-mono font-semibold text-[20px] leading-none mt-0.5 ${
                  waktuKritis ? "text-[var(--ljk-danger)] animate-pulse" : "text-[#15171C]"
                }`}
              >
                {formatTimer(sisaDetik)}
              </div>
            </div>

            <button
              type="button"
              disabled={sedangKumpul}
              onClick={() => setKonfirmasiBuka(true)}
              className="ljk-btn-primary px-4 min-h-[40px] text-[13.5px]"
            >
              Kumpulkan
            </button>
          </div>
        </div>

        {/* BilahCentang di HP (< md) */}
        <div className="md:hidden px-4 pb-2.5">
          <BilahCentang
            items={statusCentang}
            onPilih={(idx) => {
              setIndeksAktif(idx);
              setModeTampilan("satu");
            }}
          />
        </div>
      </header>

      {galatKumpul && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border-b border-[var(--ljk-danger)]/35 px-4 py-2.5 text-[13.5px] text-[var(--ljk-danger)] text-center"
        >
          {galatKumpul}
        </div>
      )}

      {/* ================================================================
          BADAN UJIAN: AREA SOAL + PANEL LJK RESPONSIF
      ================================================================ */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Kolom Soal */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Baris alat kecil: switcher 1 soal / semua soal */}
          <div className="px-4 sm:px-6 lg:px-10 pt-4 flex items-center justify-between gap-3">
            <div className="inline-flex items-center border border-[var(--rule)] rounded-[8px] bg-[var(--sheet)] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setModeTampilan("satu")}
                className={`px-2.5 py-1 rounded-[6px] font-semibold transition-colors ${
                  modeTampilan === "satu"
                    ? "bg-[#15171C] text-[var(--paper)]"
                    : "text-[var(--muted)] hover:text-[#15171C]"
                }`}
              >
                1 soal
              </button>
              <button
                type="button"
                onClick={() => setModeTampilan("semua")}
                className={`px-2.5 py-1 rounded-[6px] font-semibold transition-colors ${
                  modeTampilan === "semua"
                    ? "bg-[#15171C] text-[var(--paper)]"
                    : "text-[var(--muted)] hover:text-[#15171C]"
                }`}
              >
                Semua soal
              </button>
            </div>

            {daftarWacana.length > 0 && (
              <button
                type="button"
                onClick={() => setWacanaModalBuka(true)}
                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--link)] hover:underline"
              >
                <BookOpen size={14} />
                <span>Daftar wacana ({daftarWacana.length})</span>
              </button>
            )}
          </div>

          <div className="flex-1 px-4 sm:px-6 lg:px-10 py-6 max-w-[820px] w-full">
            {soal.length === 0 ? (
              <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 text-center text-[14px] text-[var(--muted)]">
                Belum ada butir soal pada ujian ini.
              </div>
            ) : modeTampilan === "satu" && soalAktif ? (
              renderButirSoal(soalAktif, indeksAktif + 1)
            ) : (
              <div className="space-y-10 divide-y divide-[var(--rule)]">
                {soal.map((s, idx) => (
                  <div key={s.id} className={idx > 0 ? "pt-8" : ""}>
                    {renderButirSoal(s, idx + 1)}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Navigasi Bawah Soal (Desktop & Tablet) */}
          {modeTampilan === "satu" && soal.length > 0 && (
            <div className="hidden md:flex items-center justify-between gap-4 px-6 lg:px-10 py-4 border-t border-[var(--rule)] bg-[var(--paper)] mt-auto">
              <button
                type="button"
                disabled={indeksAktif === 0}
                onClick={() => setIndeksAktif((i) => Math.max(0, i - 1))}
                className="ljk-btn-secondary px-4 min-h-[44px] text-[14px]"
              >
                <span className="font-ljk-mono mr-1.5">←</span>Sebelumnya
              </button>

              <span className="font-ljk-mono text-[11.5px] text-[var(--muted)]">
                {statusSimpan === "offline"
                  ? "Offline — jawaban disimpan di perangkat"
                  : statusSimpan === "menyimpan"
                    ? "Menyimpan..."
                    : `Tersimpan otomatis · ${jamSimpanTerakhir}`}
              </span>

              {indeksAktif < soal.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIndeksAktif((i) => Math.min(soal.length - 1, i + 1))}
                  className="ljk-btn-primary px-5 min-h-[44px] text-[14px]"
                >
                  Berikutnya<span className="font-ljk-mono ml-1.5">→</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setKonfirmasiBuka(true)}
                  className="ljk-btn-primary px-5 min-h-[44px] text-[14px]"
                >
                  Selesai &amp; Kumpulkan
                </button>
              )}
            </div>
          )}

          {/* Dok Bawah PanelLJK khusus TABLET (md .. lg) */}
          <div className="hidden md:block lg:hidden border-t-[2px] border-[#15171C] max-h-[260px] overflow-hidden">
            <PanelLJK
              items={itemsPanel}
              indeksAktif={indeksAktif}
              kolom={4}
              tampilLegenda={false}
              onPilih={(idx) => {
                setIndeksAktif(idx);
                setModeTampilan("satu");
              }}
              className="max-h-[260px]"
            />
          </div>
        </main>

        {/* Panel Kanan PanelLJK khusus LAPTOP (lg+) — lebar 300px */}
        <aside className="hidden lg:flex lg:w-[300px] xl:w-[320px] shrink-0 border-l border-[var(--rule)] bg-[var(--sheet)] sticky top-16 h-[calc(100dvh-64px)]">
          <PanelLJK
            items={itemsPanel}
            indeksAktif={indeksAktif}
            kolom={2}
            onPilih={(idx) => {
              setIndeksAktif(idx);
              setModeTampilan("satu");
            }}
            className="w-full h-full"
          />
        </aside>
      </div>

      {/* ================================================================
          NAVIGASI BAWAH KHUSUS HP (< md) + TOMBOL LJK
      ================================================================ */}
      <div className="md:hidden sticky bottom-0 z-30 bg-[var(--sheet)] border-t border-[var(--rule)] px-3 pt-2 pb-safe">
        <div className="text-center font-ljk-mono text-[10.5px] text-[var(--muted)] mb-1.5">
          {statusSimpan === "offline"
            ? "Offline — disimpan di perangkat"
            : statusSimpan === "menyimpan"
              ? "Menyimpan..."
              : `Tersimpan · ${jamSimpanTerakhir}`}
        </div>
        <div className="flex items-center gap-2 pb-1.5">
          <button
            type="button"
            disabled={indeksAktif === 0}
            onClick={() => {
              setModeTampilan("satu");
              setIndeksAktif((i) => Math.max(0, i - 1));
            }}
            className="ljk-btn-secondary flex-1 min-h-[44px] text-[13.5px]"
          >
            ← Sebelum
          </button>

          <button
            type="button"
            onClick={() => setLembarLjkHpBuka(true)}
            aria-label="Buka Lembar Jawaban Komputer"
            className="ljk-btn-secondary px-4 min-h-[44px] font-ljk-mono text-[12.5px] font-semibold"
          >
            LJK
          </button>

          {indeksAktif < soal.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                setModeTampilan("satu");
                setIndeksAktif((i) => Math.min(soal.length - 1, i + 1));
              }}
              className="ljk-btn-primary flex-1 min-h-[44px] text-[13.5px]"
            >
              Lanjut →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setKonfirmasiBuka(true)}
              className="ljk-btn-primary flex-1 min-h-[44px] text-[13.5px]"
            >
              Kumpul
            </button>
          )}
        </div>
      </div>

      {/* Lembar Bawah LJK di HP */}
      <AnimatePresence>
        {lembarLjkHpBuka && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="md:hidden fixed inset-0 z-50 bg-[#15171C]/50 flex items-end"
            onClick={() => setLembarLjkHpBuka(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[78dvh] bg-[var(--sheet)] rounded-t-[10px] border-t border-[var(--rule)] flex flex-col overflow-hidden pb-safe"
            >
              <div className="px-4 py-3 border-b border-[var(--rule)] flex items-center justify-between">
                <span className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                  LEMBAR JAWABAN ({jumlahTerisi}/{soal.length})
                </span>
                <button
                  type="button"
                  onClick={() => setLembarLjkHpBuka(false)}
                  aria-label="Tutup lembar jawaban"
                  className="p-1.5 text-[#15171C]"
                >
                  <X size={18} />
                </button>
              </div>
              <PanelLJK
                items={itemsPanel}
                indeksAktif={indeksAktif}
                kolom={2}
                tampilHeader={false}
                onPilih={(idx) => {
                  setIndeksAktif(idx);
                  setModeTampilan("satu");
                  setLembarLjkHpBuka(false);
                }}
                className="flex-1 min-h-0"
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay Pelanggaran Layar */}
      {kunci.terkunci && !sedangKumpul && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/85 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[420px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6">
            <div className="flex items-center gap-2 text-[var(--ljk-danger)] font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.14em]">
              <ShieldAlert size={16} />
              <span>PERINGATAN PELANGGARAN</span>
            </div>
            <h2 className="mt-2 font-ljk-sans font-extrabold text-[22px] text-[#15171C]">
              Layar ujian dikunci sementara.
            </h2>
            <p className="mt-2 text-[14px] text-[var(--muted)] leading-relaxed">
              Terdeteksi:{" "}
              <strong className="text-[#15171C]">
                {LABEL_PELANGGARAN[kunci.terkunci.jenis]}
              </strong>
              . Pelanggaran tercatat{" "}
              <strong className="font-ljk-mono text-[var(--ljk-danger)]">
                {totalPelanggaranList.length}/{batasPelanggaran}
              </strong>
              .
            </p>
            <button
              type="button"
              onClick={() => void kunci.kembaliKeUjian()}
              className="mt-5 ljk-btn-primary w-full min-h-[46px] text-[14.5px]"
            >
              Kembali ke ujian
            </button>
          </div>
        </div>
      )}

      {/* Overlay Sedang Mengumpulkan */}
      {sedangKumpul && (
        <div className="fixed inset-0 z-50 bg-[#15171C]/70 flex items-center justify-center p-4">
          <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] px-6 py-5 flex items-center gap-3">
            <Loader2 size={18} className="animate-spin text-[#15171C]" />
            <span className="text-[14.5px] font-semibold text-[#15171C]">
              Menyimpan &amp; menilai lembar jawaban...
            </span>
          </div>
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
