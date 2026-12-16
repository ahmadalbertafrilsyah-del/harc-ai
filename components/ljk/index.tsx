"use client";

import { useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { ALFABET_KODE_KELAS, bersihkanKodeKelas } from "@/lib/cbtTypes";

/* ============================================================================
   WORDMARK: harc.ai + label mono
   ============================================================================ */
export function WordmarkLjk({
  sublabel = "MAHATMA ACADEMY",
  gelap = false,
  className = "",
}: {
  sublabel?: string;
  gelap?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-baseline gap-2.5 select-none ${className}`}>
      <span
        className={`font-ljk-sans font-extrabold tracking-[-0.03em] text-[20px] leading-none ${
          gelap ? "text-[var(--paper)]" : "text-[#15171C]"
        }`}
      >
        harc<span className="text-[var(--ljk-ink)]">.</span>ai
      </span>
      {sublabel && (
        <span
          className={`font-ljk-mono text-[10px] font-medium uppercase tracking-[0.14em] ${
            gelap ? "text-[#9CA3AF]" : "text-[var(--muted)]"
          }`}
        >
          {sublabel}
        </span>
      )}
    </span>
  );
}

/* ============================================================================
   BULATAN: lingkaran garis LJK yang dihitamkan pensil 2B saat terpilih
   ============================================================================ */
export function Bulatan({
  huruf,
  terisi = false,
  ukuran = "md",
  className = "",
}: {
  huruf?: string;
  terisi?: boolean;
  ukuran?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const dim = {
    xs: "w-[17px] h-[17px] text-[9px] border",
    sm: "w-[22px] h-[22px] text-[10px] border-[1.25px]",
    md: "w-[30px] h-[30px] text-[12px] border-[1.5px]",
    lg: "w-[36px] h-[36px] text-[13px] border-[1.5px]",
  }[ukuran];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full font-ljk-mono font-semibold shrink-0 transition-transform duration-120 ease-out ${dim} ${
        terisi
          ? "bg-[var(--graphite)] border-[var(--graphite)] text-[var(--graphite)] scale-[1.04]"
          : "bg-transparent border-[var(--ljk-line)] text-[var(--ljk-ink)] scale-100"
      } ${className}`}
    >
      {huruf ? (
        <span className={terisi ? "opacity-0 select-none" : "opacity-100"}>
          {huruf}
        </span>
      ) : null}
    </span>
  );
}

/* ============================================================================
   TANDA TEPI: timing marks khas kertas LJK (dekorasi, aria-hidden)
   ============================================================================ */
export function TandaTepi({
  jumlah = 10,
  className = "",
}: {
  jumlah?: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`flex flex-col justify-between py-2.5 select-none shrink-0 ${className}`}
    >
      {Array.from({ length: jumlah }).map((_, idx) => (
        <span key={idx} className="block w-[10px] h-[3.5px] bg-[#15171C] rounded-[1px]" />
      ))}
    </div>
  );
}

/* ============================================================================
   LEMBAR KERTAS: kartu kertas --sheet dengan rotasi tipis opsional
   ============================================================================ */
export function LembarKertas({
  miring = 0,
  tandaTepi = false,
  jumlahTanda = 10,
  className = "",
  children,
}: {
  miring?: number;
  tandaTepi?: boolean;
  jumlahTanda?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      style={miring ? { transform: `rotate(${miring}deg)` } : undefined}
      className={`bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] shadow-[0_12px_28px_-16px_rgba(21,23,28,0.18),0_2px_6px_-2px_rgba(21,23,28,0.06)] ${
        tandaTepi ? "flex items-stretch" : ""
      } ${className}`}
    >
      {tandaTepi && (
        <div className="pl-2.5 pr-1 flex items-stretch">
          <TandaTepi jumlah={jumlahTanda} />
        </div>
      )}
      <div className={tandaTepi ? "flex-1 min-w-0" : ""}>{children}</div>
    </div>
  );
}

/* ============================================================================
   KOTAK KODE: 6 kotak huruf mono (tanpa O/0/I/1), auto-pindah & tempel penuh
   ============================================================================ */
export function KotakKode({
  panjang = 6,
  value,
  onChange,
  onComplete,
  disabled = false,
  readOnly = false,
  ukuran = "md",
  ariaLabel = "Kode kelas 6 karakter",
}: {
  panjang?: number;
  value: string;
  onChange?: (next: string) => void;
  onComplete?: (kode: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  ukuran?: "sm" | "md";
  ariaLabel?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const bersih = bersihkanKodeKelas(value, panjang);
  const chars = Array.from({ length: panjang }, (_, i) => bersih[i] || "");

  const updateAt = (index: number, raw: string) => {
    if (!onChange || disabled || readOnly) return;
    const filtered = bersihkanKodeKelas(raw, panjang);
    if (!filtered) {
      const nextArr = [...chars];
      nextArr[index] = "";
      onChange(nextArr.join(""));
      return;
    }

    const nextArr = [...chars];
    for (let i = 0; i < filtered.length && index + i < panjang; i++) {
      nextArr[index + i] = filtered[i];
    }
    const hasil = nextArr.join("").slice(0, panjang);
    onChange(hasil);

    const nextFocus = Math.min(panjang - 1, index + filtered.length);
    refs.current[nextFocus]?.focus();
    if (hasil.length === panjang) {
      onComplete?.(hasil);
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled || readOnly) return;
    if (e.key === "Backspace") {
      if (chars[index]) {
        const nextArr = [...chars];
        nextArr[index] = "";
        onChange?.(nextArr.join(""));
      } else if (index > 0) {
        const nextArr = [...chars];
        nextArr[index - 1] = "";
        onChange?.(nextArr.join(""));
        refs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < panjang - 1) {
      refs.current[index + 1]?.focus();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const upper = e.key.toUpperCase();
      if (!ALFABET_KODE_KELAS.includes(upper)) {
        e.preventDefault();
      }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (!onChange || disabled || readOnly) return;
    e.preventDefault();
    const pasted = bersihkanKodeKelas(e.clipboardData.getData("text"), panjang);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(panjang - 1, pasted.length);
    refs.current[focusIdx]?.focus();
    if (pasted.length === panjang) {
      onComplete?.(pasted);
    }
  };

  const boxClass =
    ukuran === "sm"
      ? "w-9 h-10 text-base rounded-[6px]"
      : "w-11 h-12 sm:w-12 sm:h-[52px] text-lg sm:text-xl rounded-[8px]";

  return (
    <div className="flex items-center gap-1.5 sm:gap-2" role="group" aria-label={ariaLabel}>
      {chars.map((ch, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={panjang}
          disabled={disabled}
          readOnly={readOnly}
          value={ch}
          aria-label={`Karakter kode ke-${idx + 1}`}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={`${boxClass} font-ljk-mono font-semibold text-center uppercase bg-[var(--sheet)] text-[#15171C] border-[1.5px] transition-colors ${
            ch
              ? "border-[#15171C]"
              : "border-[var(--field)] focus:border-[#15171C]"
          } focus:outline-none focus:ring-[3px] focus:ring-[#15171C]/12 disabled:opacity-50`}
        />
      ))}
    </div>
  );
}

/* ============================================================================
   KOTAK OTP: 6 kotak khusus angka 0-9, mendukung paste 6 digit sekaligus
   ============================================================================ */
export function KotakOtp({
  panjang = 6,
  value,
  onChange,
  onComplete,
  disabled = false,
  ariaLabel = "Kode OTP 6 angka",
}: {
  panjang?: number;
  value: string;
  onChange: (next: string) => void;
  onComplete?: (kode: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const bersih = String(value || "").replace(/\D/g, "").slice(0, panjang);
  const digits = Array.from({ length: panjang }, (_, i) => bersih[i] || "");

  const updateAt = (index: number, raw: string) => {
    if (disabled) return;
    const onlyDigits = String(raw || "").replace(/\D/g, "");
    if (!onlyDigits) {
      const nextArr = [...digits];
      nextArr[index] = "";
      onChange(nextArr.join(""));
      return;
    }

    const nextArr = [...digits];
    // Jika menempel atau mengetik lebih dari 1 angka sekaligus, isi berurutan dari posisi sekarang (atau dari 0 bila penuh)
    const startIdx = onlyDigits.length >= panjang ? 0 : index;
    for (let i = 0; i < onlyDigits.length && startIdx + i < panjang; i++) {
      nextArr[startIdx + i] = onlyDigits[i];
    }
    const hasil = nextArr.join("").slice(0, panjang);
    onChange(hasil);

    const nextFocus = Math.min(panjang - 1, startIdx + onlyDigits.length);
    refs.current[nextFocus]?.focus();
    if (hasil.length === panjang) {
      onComplete?.(hasil);
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (e.key === "Backspace") {
      if (digits[index]) {
        const nextArr = [...digits];
        nextArr[index] = "";
        onChange(nextArr.join(""));
      } else if (index > 0) {
        const nextArr = [...digits];
        nextArr[index - 1] = "";
        onChange(nextArr.join(""));
        refs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < panjang - 1) {
      refs.current[index + 1]?.focus();
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!/^\d$/.test(e.key)) {
        e.preventDefault();
      }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, panjang);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(panjang - 1, pasted.length);
    refs.current[focusIdx]?.focus();
    if (pasted.length === panjang) {
      onComplete?.(pasted);
    }
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5 w-full"
      role="group"
      aria-label={ariaLabel}
    >
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={panjang}
          disabled={disabled}
          value={d}
          aria-label={`Angka OTP ke-${idx + 1}`}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className={`w-full h-[52px] sm:h-[56px] rounded-[8px] font-ljk-mono text-[22px] font-semibold text-center bg-[var(--sheet)] text-[#15171C] border-[1.5px] transition-colors ${
            d
              ? "border-[#15171C]"
              : "border-[var(--field)] focus:border-[#15171C]"
          } focus:outline-none focus:ring-[3px] focus:ring-[#15171C]/12 disabled:opacity-50`}
        />
      ))}
    </div>
  );
}

/* ============================================================================
   STEMPEL STATUS: label mono kapital berbingkai 1.5px
   ============================================================================ */
export type JenisStempel =
  | "dibuka"
  | "terjadwal"
  | "selesai"
  | "berakhir"
  | "tertutup"
  | "remidi";

export function StempelStatus({
  status,
  label,
}: {
  status: JenisStempel;
  label?: string;
}) {
  const peta: Record<JenisStempel, { teks: string; gaya: string }> = {
    dibuka: {
      teks: "DIBUKA",
      gaya: "border-[var(--link)] text-[var(--link)] bg-[var(--ok-bg)]/40",
    },
    terjadwal: {
      teks: "TERJADWAL",
      gaya: "border-[var(--field)] text-[var(--muted)] bg-transparent",
    },
    selesai: {
      teks: "SELESAI",
      gaya: "border-[var(--ljk-line)] text-[var(--ljk-ink)] bg-transparent",
    },
    berakhir: {
      teks: "WAKTU BERAKHIR",
      gaya: "border-[var(--field)] text-[var(--muted)] bg-transparent",
    },
    tertutup: {
      teks: "BELUM DIBUKA",
      gaya: "border-[var(--field)] text-[var(--muted)] bg-transparent",
    },
    remidi: {
      teks: "REMIDI",
      gaya: "border-[var(--ragu-line)] text-[#8A5200] bg-[var(--ragu)]/60",
    },
  };

  const cfg = peta[status];
  return (
    <span
      className={`inline-block font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] px-2 py-0.5 rounded-[4px] border-[1.5px] leading-tight ${cfg.gaya}`}
    >
      {label || cfg.teks}
    </span>
  );
}

/* ============================================================================
   TIKET UJIAN: kartu ujian dengan sobekan kanan bergaris putus-putus
   ============================================================================ */
export function TiketUjian({
  status,
  labelStatus,
  judul,
  meta,
  durasiMenit,
  nilai,
  keteranganKanan,
  aktif = false,
  aksi,
  tautanBawah,
}: {
  status: JenisStempel;
  labelStatus?: string;
  judul: string;
  meta: string;
  durasiMenit?: number;
  nilai?: number | null;
  keteranganKanan?: string;
  aktif?: boolean;
  aksi?: ReactNode;
  tautanBawah?: ReactNode;
}) {
  return (
    <div
      className={`bg-[var(--sheet)] rounded-[6px] flex flex-col sm:flex-row sm:items-stretch overflow-hidden transition-colors ${
        aktif
          ? "border-[1.5px] border-[#15171C]"
          : "border border-[var(--rule)]"
      }`}
    >
      <div className="flex-1 p-4 sm:p-5 min-w-0 flex flex-col justify-center">
        <div className="mb-2">
          <StempelStatus status={status} label={labelStatus} />
        </div>
        <h3 className="font-ljk-sans font-bold text-[17px] sm:text-[18px] text-[#15171C] leading-snug tracking-[-0.015em]">
          {judul}
        </h3>
        <div className="mt-1.5 text-[13px] text-[var(--muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{meta}</span>
          {tautanBawah}
        </div>
      </div>

      {/* Sobekan kanan */}
      <div className="border-t sm:border-t-0 sm:border-l border-dashed border-[var(--rule)] px-4 py-3.5 sm:px-5 sm:py-4 sm:w-[148px] shrink-0 flex sm:flex-col items-center justify-between sm:justify-center gap-2 bg-[var(--paper)]/35 sm:bg-transparent">
        {nilai !== undefined && nilai !== null ? (
          <div className="text-left sm:text-center">
            <div className="font-ljk-mono font-semibold text-[30px] leading-none text-[#15171C]">
              {nilai}
            </div>
            <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)] mt-1">
              {keteranganKanan || "NILAI"}
            </div>
          </div>
        ) : (
          <div className="text-left sm:text-center">
            {durasiMenit !== undefined && (
              <div className="font-ljk-mono font-semibold text-[22px] leading-none text-[#15171C]">
                {durasiMenit}
                <span className="text-[12px] font-medium text-[var(--muted)] ml-0.5">
                  mnt
                </span>
              </div>
            )}
            {keteranganKanan && (
              <div className="font-ljk-mono text-[11px] text-[var(--muted)] mt-1">
                {keteranganKanan}
              </div>
            )}
          </div>
        )}
        {aksi && <div className="shrink-0">{aksi}</div>}
      </div>
    </div>
  );
}

/* ============================================================================
   BILAH CENTANG: 1 garis kecil per soal (terisi/ragu/aktif/kosong)
   ============================================================================ */
export type StatusButir = "kosong" | "terisi" | "ragu" | "aktif";

export function BilahCentang({
  items,
  onPilih,
  className = "",
}: {
  items: StatusButir[];
  onPilih?: (indeks: number) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex items-end gap-[2.5px] h-4 overflow-hidden ${className}`}
      role="group"
      aria-label="Progres pengerjaan soal"
    >
      {items.map((st, idx) => {
        const gaya =
          st === "aktif"
            ? "h-4 bg-[var(--ljk-ink)]"
            : st === "ragu"
              ? "h-3.5 bg-[var(--ragu-line)]"
              : st === "terisi"
                ? "h-3.5 bg-[#15171C]"
                : "h-2 bg-[var(--rule)]";
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onPilih?.(idx)}
            title={`Soal ${idx + 1}`}
            aria-label={`Lompat ke soal ${idx + 1}`}
            className={`w-[4px] sm:w-[5px] rounded-[1px] transition-all duration-120 shrink-0 ${gaya}`}
          />
        );
      })}
    </div>
  );
}

/* ============================================================================
   INDIKATOR PELANGGARAN: 3 kotak kecil bergaris merah
   ============================================================================ */
export function IndikatorPelanggaran({
  jumlah,
  batas = 3,
  tampilAngka = false,
}: {
  jumlah: number;
  batas?: number;
  tampilAngka?: boolean;
}) {
  const total = Math.max(1, batas);
  return (
    <div
      className="inline-flex items-center gap-1.5"
      title={`Pelanggaran layar: ${jumlah} dari ${total}`}
      aria-label={`Pelanggaran ${jumlah} dari ${total}`}
    >
      <span className="inline-flex items-center gap-1">
        {Array.from({ length: total }).map((_, i) => {
          const terisi = i < jumlah;
          return (
            <span
              key={i}
              className={`w-2.5 h-2.5 rounded-[2px] border-[1.5px] transition-colors ${
                terisi
                  ? "bg-[var(--ljk-danger)] border-[var(--ljk-danger)]"
                  : "bg-transparent border-[var(--ljk-danger)]/55"
              }`}
            />
          );
        })}
      </span>
      {tampilAngka && (
        <span className="font-ljk-mono text-[11px] font-medium text-[var(--muted)]">
          {jumlah}/{total}
        </span>
      )}
    </div>
  );
}

/* ============================================================================
   BACAAN BERGARIS: wacana di atas kertas bergaris tipis merah muda (26px)
   ============================================================================ */
export function BacaanBergaris({
  label,
  html,
  teks,
  className = "",
}: {
  label?: string;
  html?: string;
  teks?: string;
  className?: string;
}) {
  return (
    <div
      className={`ljk-kertas-bergaris border border-[var(--rule)] rounded-[6px] px-4 py-3 sm:px-5 sm:py-3.5 ${className}`}
    >
      {label && (
        <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)] leading-[26px]">
          {label}
        </div>
      )}
      {html ? (
        <div
          className="text-[14.5px] sm:text-[15px] text-[#15171C] leading-[26px] [&_svg]:max-w-full [&_svg]:my-2"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <p className="text-[14.5px] sm:text-[15px] text-[#15171C] leading-[26px] whitespace-pre-line">
          {teks}
        </p>
      )}
    </div>
  );
}

/* ============================================================================
   PANEL LJK: navigator soal berbentuk lembar jawaban komputer
   ============================================================================ */
export type ItemPanelLjk = {
  id: string;
  nomor: number;
  tipe: "PG" | "Benar/Salah" | "Jodohkan" | "Isian Singkat" | "Uraian";
  opsiHuruf?: string[];
  jawabanHuruf?: string | null;
  terisi: boolean;
  ragu: boolean;
};

export function PanelLJK({
  items,
  indeksAktif,
  onPilih,
  kolom = 2,
  tampilHeader = true,
  tampilLegenda = true,
  className = "",
}: {
  items: ItemPanelLjk[];
  indeksAktif: number;
  onPilih: (indeks: number) => void;
  kolom?: 2 | 4;
  tampilHeader?: boolean;
  tampilLegenda?: boolean;
  className?: string;
}) {
  const jumlahTerisi = items.filter((it) => it.terisi).length;
  const jumlahRagu = items.filter((it) => it.ragu).length;
  const jumlahKosong = items.length - jumlahTerisi;

  const gridCols = kolom === 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2";

  return (
    <div className={`bg-[var(--sheet)] flex flex-col ${className}`}>
      {tampilHeader && (
        <div className="px-3.5 py-2.5 border-b border-[var(--rule)] flex items-center justify-between gap-2 flex-wrap">
          <span className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            LEMBAR JAWABAN
          </span>
          <span className="font-ljk-mono text-[10px] uppercase tracking-[0.08em] text-[var(--muted)]">
            {jumlahTerisi} TERISI · {jumlahRagu} RAGU · {jumlahKosong} KOSONG
          </span>
        </div>
      )}

      <div className={`p-2.5 grid ${gridCols} gap-x-2 gap-y-1 overflow-y-auto custom-scrollbar flex-1`}>
        {items.map((item, idx) => {
          const aktif = idx === indeksAktif;
          const hurufList =
            item.tipe === "PG"
              ? item.opsiHuruf && item.opsiHuruf.length
                ? item.opsiHuruf
                : ["A", "B", "C", "D"]
              : item.tipe === "Benar/Salah"
                ? ["B", "S"]
                : [];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onPilih(idx)}
              aria-current={aktif ? "step" : undefined}
              className={`flex items-center gap-1.5 px-1.5 py-1 rounded-[4px] text-left transition-colors min-h-[28px] ${
                aktif
                  ? "ring-[1.5px] ring-[#15171C] bg-[var(--sheet)]"
                  : item.ragu
                    ? "bg-[var(--ragu)]"
                    : "hover:bg-[var(--paper)]"
              }`}
            >
              <span className="font-ljk-mono text-[10px] font-medium text-[var(--muted)] w-4 text-right shrink-0">
                {item.nomor}
              </span>
              {hurufList.length > 0 ? (
                <span className="inline-flex items-center gap-1">
                  {hurufList.map((h) => {
                    const cocok =
                      item.tipe === "Benar/Salah"
                        ? (h === "B" && item.jawabanHuruf === "Benar") ||
                          (h === "S" && item.jawabanHuruf === "Salah")
                        : item.jawabanHuruf === h;
                    return (
                      <Bulatan key={h} huruf={h} terisi={cocok} ukuran="xs" />
                    );
                  })}
                </span>
              ) : (
                <span className="flex items-center gap-1.5 flex-1 pr-1">
                  <span
                    className={`h-[4px] rounded-full flex-1 ${
                      item.terisi ? "bg-[var(--graphite)]" : "bg-[var(--rule)]"
                    }`}
                  />
                  <span className="font-ljk-mono text-[9px] uppercase text-[var(--muted)]">
                    {item.terisi ? "ISI" : "—"}
                  </span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tampilLegenda && (
        <div className="px-3.5 py-2 border-t border-[var(--rule)] flex items-center justify-between gap-3 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--graphite)] inline-block" />
            Terisi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--ragu)] border border-[var(--ragu-line)] inline-block" />
            Ragu
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] border-[1.5px] border-[#15171C] inline-block" />
            Sekarang
          </span>
        </div>
      )}
    </div>
  );
}
