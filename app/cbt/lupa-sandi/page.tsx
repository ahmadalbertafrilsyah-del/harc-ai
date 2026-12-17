"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { sendPasswordResetEmail } from "firebase/auth";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { authCbt } from "@/lib/firebaseCbt";
import { normalisasiEmail, pesanErrorFirebaseCbt } from "@/lib/cbtTypes";
import { Brand, Button, Card, Input, Label } from "@/components/ui";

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
    <div className="min-h-[100dvh] flex flex-col bg-bg-soft text-ink">
      <header className="pt-safe border-b border-line bg-bg">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/cbt"
            className="ui-focus inline-flex items-center gap-1.5 text-[14px] font-medium text-text-2 hover:text-ink py-2 px-2 rounded-lg"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Masuk</span>
          </Link>
          <Brand sublabel="Ujian CBT" ukuran="sm" />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <Card padding="lg" className="w-full max-w-[440px] shadow-sm">
          <h1 className="text-[24px] font-bold tracking-tight text-ink">
            Lupa kata sandi?
          </h1>
          <p className="mt-1.5 text-[15px] text-text-2 leading-relaxed">
            Ketik email akun CBT kamu. Tautan untuk membuat kata sandi baru akan
            dikirim ke kotak masuk email tersebut.
          </p>

          {terkirim ? (
            <div className="mt-6 space-y-5">
              <div className="p-4 rounded-xl bg-mint text-brand text-[14px] leading-relaxed flex items-start gap-2.5">
                <Check size={18} strokeWidth={2.5} className="shrink-0 mt-0.5" />
                <div>
                  Tautan atur ulang kata sandi sudah dikirim ke{" "}
                  <strong>{normalisasiEmail(email)}</strong>. Periksa folder
                  kotak masuk atau spam.
                </div>
              </div>
              <Button asChild fullWidth>
                <Link href="/cbt">Kembali ke halaman Masuk</Link>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleKirim} className="mt-6 space-y-4">
              {galat && (
                <div
                  role="alert"
                  className="px-3.5 py-3 rounded-xl bg-danger-bg text-danger text-[14px]"
                >
                  {galat}
                </div>
              )}

              <div>
                <Label htmlFor="reset-email" wajib>
                  Email akun CBT
                </Label>
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="peserta@gmail.com"
                />
              </div>

              <Button type="submit" fullWidth disabled={sedangKirim}>
                {sedangKirim ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Mengirim tautan...</span>
                  </>
                ) : (
                  <span>Kirim tautan reset</span>
                )}
              </Button>
            </form>
          )}
        </Card>
      </main>
    </div>
  );
}
