"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { sendPasswordResetEmail } from "firebase/auth";
import { Check, Loader2 } from "lucide-react";
import { authCbt } from "@/lib/firebaseCbt";
import { normalisasiEmail, pesanErrorFirebaseCbt } from "@/lib/cbtTypes";
import { WordmarkLjk } from "@/components/ljk";

export default function LupaSandiCbtPage() {
  const [email, setEmail] = useState("");
  const [sedangKirim, setSedangKirim] = useState(false);
  const [terkirim, setTerkirim] = useState(false);
  const [galat, setGalat] = useState("");

  const handleKirim = async (e: FormEvent) => {
    e.preventDefault();
    setGalat("");
    const emailBersih = normalisasiEmail(email);
    if (!emailBersih || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailBersih)) {
      setGalat("Masukkan alamat email yang valid.");
      return;
    }

    setSedangKirim(true);
    try {
      await sendPasswordResetEmail(authCbt, emailBersih);
      setTerkirim(true);
    } catch (err) {
      setGalat(pesanErrorFirebaseCbt(err));
    } finally {
      setSedangKirim(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--paper)]">
      <header className="pt-safe border-b border-[var(--rule)]">
        <div className="max-w-[680px] mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/cbt"
            className="text-[14px] font-medium text-[#15171C] hover:text-[var(--ljk-ink)]"
          >
            <span className="font-ljk-mono">←</span> Kembali ke Masuk
          </Link>
          <WordmarkLjk sublabel="CBT" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[420px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 sm:p-8">
          <p className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ljk-ink)]">
            ATUR ULANG KATA SANDI
          </p>
          <h1 className="mt-1.5 font-ljk-sans font-extrabold text-[26px] leading-[1.1] tracking-[-0.03em] text-[#15171C]">
            Lupa kata sandi?
          </h1>
          <p className="mt-2.5 text-[14px] text-[var(--muted)] leading-relaxed">
            Ketik email akun CBT kamu. Tautan untuk membuat kata sandi baru akan dikirim ke kotak
            masuk email tersebut.
          </p>

          {terkirim ? (
            <div className="mt-6 space-y-5">
              <div className="p-4 rounded-[8px] bg-[var(--ok-bg)] text-[var(--ok-fg)] text-[13.5px] leading-relaxed flex items-start gap-2.5">
                <Check size={18} strokeWidth={2.5} className="shrink-0 mt-0.5" />
                <div>
                  Tautan atur ulang kata sandi sudah dikirim ke{" "}
                  <strong className="font-ljk-mono">{normalisasiEmail(email)}</strong>. Periksa
                  folder kotak masuk atau spam.
                </div>
              </div>
              <Link
                href="/cbt"
                className="ljk-btn-primary w-full min-h-[46px] text-[14.5px] inline-flex items-center justify-center"
              >
                Kembali ke halaman Masuk
              </Link>
            </div>
          ) : (
            <form onSubmit={handleKirim} className="mt-6 space-y-4">
              {galat && (
                <div
                  role="alert"
                  className="px-3.5 py-3 rounded-[8px] border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)] text-[13.5px]"
                >
                  {galat}
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                >
                  Email akun CBT
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="peserta@gmail.com"
                  className="ljk-input"
                />
              </div>

              <button
                type="submit"
                disabled={sedangKirim}
                className="ljk-btn-primary w-full min-h-[46px] text-[14.5px] inline-flex items-center justify-center gap-2"
              >
                {sedangKirim ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Mengirim tautan...</span>
                  </>
                ) : (
                  <span>Kirim tautan reset</span>
                )}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
