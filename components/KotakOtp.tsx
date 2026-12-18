"use client";

import { useRef } from "react";

type Props = {
  value: string;
  onChange: (nilai: string) => void;
  panjang?: number;
  disabled?: boolean;
  idAwal?: string;
};

/**
 * Kotak OTP: satu kotak satu angka.
 * - Tempel (paste) kode lengkap ke kotak mana pun akan mengisi semua kotak.
 * - Mengetik otomatis pindah ke kotak berikutnya; Backspace kembali ke kotak sebelumnya.
 */
export default function KotakOtp({
  value,
  onChange,
  panjang = 6,
  disabled = false,
  idAwal = "otp",
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: panjang }, (_, i) => value[i] ?? "");

  const fokus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(panjang - 1, i))];
    el?.focus();
    el?.select();
  };

  // Ganti isi mulai dari kotak ke-`mulai` dengan angka-angka baru.
  const isi = (mulai: number, mentah: string) => {
    const angka = mentah.replace(/\D/g, "");
    if (!angka) return;
    const hasil = digits.slice();
    let n = 0;
    for (let i = mulai; i < panjang && n < angka.length; i++, n++) {
      hasil[i] = angka[n];
    }
    onChange(hasil.join("").slice(0, panjang));
    fokus(mulai + n >= panjang ? panjang - 1 : mulai + n);
  };

  return (
    <div className="flex gap-2 sm:gap-2.5" role="group" aria-label="Kode verifikasi">
      {digits.map((d, i) => (
        <input
          key={i}
          id={i === 0 ? idAwal : `${idAwal}-${i + 1}`}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          disabled={disabled}
          value={d}
          aria-label={`Angka ke-${i + 1}`}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const angka = e.target.value.replace(/\D/g, "");
            if (!angka) {
              const hasil = digits.slice();
              hasil[i] = "";
              onChange(hasil.join("").replace(/\s/g, ""));
              return;
            }
            isi(i, angka);
          }}
          onPaste={(e) => {
            e.preventDefault();
            isi(i, e.clipboardData.getData("text"));
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i] && i > 0) {
              e.preventDefault();
              const hasil = digits.slice();
              hasil[i - 1] = "";
              onChange(hasil.join(""));
              fokus(i - 1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              fokus(i - 1);
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              fokus(i + 1);
            }
          }}
          className="tabular-angka min-w-0 flex-1 h-12 sm:h-14 max-w-[56px] rounded-[12px] border-2 border-line-strong bg-white text-center text-[20px] sm:text-[24px] font-extrabold text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:bg-bg disabled:text-text-2 disabled:cursor-not-allowed transition-colors"
        />
      ))}
    </div>
  );
}
