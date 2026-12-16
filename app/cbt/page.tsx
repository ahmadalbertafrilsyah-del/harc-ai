"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  GoogleAuthProvider,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import { authCbt, dbCbt } from "@/lib/firebaseCbt";
import { useCbtAuth } from "@/lib/useCbtAuth";
import {
  normalisasiEmail,
  pesanErrorFirebaseCbt,
  type PengaturanUmumCbt,
} from "@/lib/cbtTypes";
import { KotakOtp, WordmarkLjk } from "@/components/ljk";

function IkonGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function HalamanMasukDaftarCbtInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loading, user, profil } = useCbtAuth();

  const tabAwal = searchParams.get("tab") === "daftar" ? "daftar" : "masuk";
  const kodeDariUrl = searchParams.get("kode") || "";
  const statusDariUrl = searchParams.get("status") || "";

  const [tab, setTab] = useState<"masuk" | "daftar">(tabAwal);
  const [infoCbt, setInfoCbt] = useState<PengaturanUmumCbt | null>(null);

  // State MASUK
  const [emailMasuk, setEmailMasuk] = useState("");
  const [sandiMasuk, setSandiMasuk] = useState("");
  const [lihatSandiMasuk, setLihatSandiMasuk] = useState(false);
  const [sedangMasuk, setSedangMasuk] = useState(false);
  const [sedangGoogle, setSedangGoogle] = useState(false);
  const [galatMasuk, setGalatMasuk] = useState("");
  const [emailGoogleBelumDaftar, setEmailGoogleBelumDaftar] = useState("");

  // State DAFTAR (2 langkah: 1. Isi Data Diri & Password -> 2. Verifikasi OTP Email)
  const [langkahDaftar, setLangkahDaftar] = useState<1 | 2>(1);
  const [namaDaftar, setNamaDaftar] = useState("");
  const [emailDaftar, setEmailDaftar] = useState("");
  const [sandiDaftar, setSandiDaftar] = useState("");
  const [ulangSandi, setUlangSandi] = useState("");
  const [lihatSandiDaftar, setLihatSandiDaftar] = useState(false);
  const [kodeOtp, setKodeOtp] = useState("");
  const [hitungMundurOtp, setHitungMundurOtp] = useState(0);
  const [sedangKirimOtp, setSedangKirimOtp] = useState(false);
  const [sedangDaftar, setSedangDaftar] = useState(false);
  const [galatDaftar, setGalatDaftar] = useState("");
  const [infoOtpTerkirim, setInfoOtpTerkirim] = useState("");
  const [emailSudahPunyaAkun, setEmailSudahPunyaAkun] = useState(false);

  useEffect(() => {
    if (statusDariUrl === "nonaktif") {
      setGalatMasuk("Akun peserta ini sedang dinonaktifkan oleh panitia.");
    }
  }, [statusDariUrl]);

  useEffect(() => {
    fetch("/api/cbt/pengaturan")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setInfoCbt(d);
      })
      .catch(() => {});
  }, []);

  // Hitung mundur tombol kirim ulang OTP
  useEffect(() => {
    if (hitungMundurOtp <= 0) return;
    const t = window.setTimeout(() => setHitungMundurOtp((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [hitungMundurOtp]);

  // Jika sudah masuk sebagai peserta CBT aktif, langsung ke /cbt/beranda
  useEffect(() => {
    if (!loading && user && profil && profil.aktif !== false) {
      const q = kodeDariUrl ? `?kode=${encodeURIComponent(kodeDariUrl)}` : "";
      router.replace(`/cbt/beranda${q}`);
    }
  }, [loading, user, profil, kodeDariUrl, router]);

  const handleMasuk = async (e: FormEvent) => {
    e.preventDefault();
    setGalatMasuk("");
    setEmailGoogleBelumDaftar("");

    const emailBersih = normalisasiEmail(emailMasuk);
    if (!emailBersih || !sandiMasuk) {
      setGalatMasuk("Isi email dan kata sandi terlebih dahulu.");
      return;
    }

    setSedangMasuk(true);
    try {
      const cred = await signInWithEmailAndPassword(
        authCbt,
        emailBersih,
        sandiMasuk
      );
      const snap = await getDoc(doc(dbCbt, "cbt_peserta", cred.user.uid));
      if (!snap.exists()) {
        await authCbt.signOut();
        setGalatMasuk(
          "Akun ini bukan peserta CBT. Jika kamu guru atau admin, masuk lewat Portal Sekolah."
        );
        return;
      }
      if (snap.data()?.aktif === false) {
        await authCbt.signOut();
        setGalatMasuk("Akun peserta ini sedang dinonaktifkan oleh panitia.");
        return;
      }
      const q = kodeDariUrl ? `?kode=${encodeURIComponent(kodeDariUrl)}` : "";
      router.replace(`/cbt/beranda${q}`);
    } catch (err) {
      setGalatMasuk(pesanErrorFirebaseCbt(err));
    } finally {
      setSedangMasuk(false);
    }
  };

  const handleMasukGoogle = async () => {
    setGalatMasuk("");
    setEmailGoogleBelumDaftar("");
    setSedangGoogle(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const cred = await signInWithPopup(authCbt, provider);
      const idToken = await cred.user.getIdToken();

      const res = await fetch("/api/cbt/masuk-google", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await res.json();

      if (!res.ok) {
        await authCbt.signOut();
        setGalatMasuk(data?.error || "Akun Google belum terdaftar sebagai peserta CBT.");
        if (data?.belumTerdaftar && data?.email) {
          setEmailGoogleBelumDaftar(data.email);
        }
        return;
      }

      const q = kodeDariUrl ? `?kode=${encodeURIComponent(kodeDariUrl)}` : "";
      router.replace(`/cbt/beranda${q}`);
    } catch (err: unknown) {
      const kode =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code || "")
          : "";
      if (kode === "auth/popup-closed-by-user" || kode === "auth/cancelled-popup-request") {
        // Pengguna menutup jendela pilih akun Google
      } else {
        setGalatMasuk(pesanErrorFirebaseCbt(err));
      }
    } finally {
      setSedangGoogle(false);
    }
  };

  const syaratSandi = [
    { id: "panjang", label: "Minimal 12 karakter", terpenuhi: sandiDaftar.length >= 12 },
    { id: "angka", label: "Ada angka", terpenuhi: /\d/.test(sandiDaftar) },
    { id: "besar", label: "Ada huruf besar", terpenuhi: /[A-Z]/.test(sandiDaftar) },
    { id: "kecil", label: "Ada huruf kecil", terpenuhi: /[a-z]/.test(sandiDaftar) },
  ];
  const sandiValid = syaratSandi.every((s) => s.terpenuhi);

  const kirimOtp = async () => {
    setGalatDaftar("");
    setInfoOtpTerkirim("");
    setEmailSudahPunyaAkun(false);

    const namaBersih = namaDaftar.trim();
    const emailBersih = normalisasiEmail(emailDaftar);

    if (namaBersih.length < 2) {
      setGalatDaftar("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!emailBersih || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailBersih)) {
      setGalatDaftar("Masukkan alamat email yang valid.");
      return;
    }
    if (!sandiValid) {
      setGalatDaftar(
        "Kata sandi harus minimal 12 karakter dan mengandung angka, huruf besar, serta huruf kecil."
      );
      return;
    }
    if (sandiDaftar !== ulangSandi) {
      setGalatDaftar("Pengulangan kata sandi tidak sama.");
      return;
    }

    setSedangKirimOtp(true);
    try {
      const res = await fetch("/api/cbt/kirim-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailBersih, nama: namaBersih }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGalatDaftar(data?.error || "Gagal mengirim kode OTP.");
        if (data?.sudahTerdaftar) setEmailSudahPunyaAkun(true);
        return;
      }

      setEmailDaftar(emailBersih);
      setKodeOtp("");
      setHitungMundurOtp(60);
      setInfoOtpTerkirim(
        data?.pesan || `Kode OTP 6 angka telah dikirim ke ${emailBersih}.`
      );
      setLangkahDaftar(2);
    } catch {
      setGalatDaftar("Gagal terhubung ke server. Periksa koneksi internetmu.");
    } finally {
      setSedangKirimOtp(false);
    }
  };

  const handleSubmitLangkah1 = async (e: FormEvent) => {
    e.preventDefault();
    await kirimOtp();
  };

  const handleDaftarSelesai = async (e: FormEvent) => {
    e.preventDefault();
    setGalatDaftar("");

    const otpBersih = kodeOtp.replace(/\D/g, "").slice(0, 6);
    if (otpBersih.length !== 6) {
      setGalatDaftar("Masukkan lengkap 6 angka kode OTP dari emailmu.");
      return;
    }

    setSedangDaftar(true);
    try {
      const res = await fetch("/api/cbt/daftar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailDaftar,
          nama: namaDaftar.trim(),
          password: sandiDaftar,
          otp: otpBersih,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGalatDaftar(data?.error || "Gagal memverifikasi OTP dan membuat akun.");
        return;
      }

      if (data.customToken) {
        await signInWithCustomToken(authCbt, data.customToken);
      } else {
        await signInWithEmailAndPassword(authCbt, emailDaftar, sandiDaftar);
      }

      const q = kodeDariUrl ? `?kode=${encodeURIComponent(kodeDariUrl)}` : "";
      router.replace(`/cbt/beranda${q}`);
    } catch (err) {
      setGalatDaftar(pesanErrorFirebaseCbt(err));
    } finally {
      setSedangDaftar(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:grid lg:grid-cols-12">
      {/* ==============================================================
          PANEL KIRI (KHUSUS LAPTOP lg+) — tinta gelap bergaris tipis
      ============================================================== */}
      <aside
        className="hidden lg:flex lg:col-span-5 bg-[#15171C] text-[var(--paper)] flex-col justify-between p-10 xl:p-12"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 47px, rgba(255,255,255,0.05) 47px, rgba(255,255,255,0.05) 48px)",
        }}
      >
        <div>
          <Link href="/">
            <WordmarkLjk sublabel="CBT" gelap />
          </Link>
        </div>

        <div className="my-auto py-12">
          <p className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ljk-line)]">
            PESERTA UMUM &amp; SISWA
          </p>
          <h1 className="mt-3 font-ljk-sans font-extrabold text-[42px] xl:text-[46px] leading-[1.03] tracking-[-0.035em] text-[var(--paper)]">
            Tidak perlu akun sekolah.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#B8BCC6] max-w-[360px]">
            Daftar cepat dengan email dan kode OTP. Setelah terdaftar, kamu bisa masuk memakai
            kata sandi atau langsung dengan akun Google.
          </p>

          {infoCbt?.pengumuman && (
            <div className="mt-8 border-t border-white/15 pt-4 max-w-[360px]">
              <div className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ljk-line)]">
                PENGUMUMAN PANITIA
              </div>
              <p className="mt-1.5 text-[13.5px] text-[#E5E7EB] leading-relaxed">
                {infoCbt.pengumuman}
              </p>
            </div>
          )}
        </div>

        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[13.5px] font-medium text-[#B8BCC6] hover:text-white transition-colors"
          >
            Kembali ke beranda
          </Link>
        </div>
      </aside>

      {/* ==============================================================
          HEADER HP & TABLET (< lg)
      ============================================================== */}
      <header className="lg:hidden pt-safe border-b border-[var(--rule)] bg-[var(--paper)]">
        <div className="max-w-[520px] mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#15171C] py-2"
          >
            <span className="font-ljk-mono">←</span> Kembali
          </Link>
          <Link href="/">
            <WordmarkLjk sublabel="" />
          </Link>
        </div>
      </header>

      {/* ==============================================================
          PANEL KANAN — FORM MASUK / DAFTAR
      ============================================================== */}
      <main className="flex-1 lg:col-span-7 flex items-center justify-center px-4 py-8 sm:px-8 lg:px-14 bg-[var(--paper)]">
        <div className="w-full max-w-[420px]">
          {/* Switcher Tab Ringkas */}
          <div className="flex items-center gap-6 border-b border-[var(--rule)] mb-7">
            <button
              type="button"
              onClick={() => {
                setTab("masuk");
                setGalatDaftar("");
              }}
              className={`pb-3 text-[14px] font-bold border-b-2 -mb-px transition-colors ${
                tab === "masuk"
                  ? "border-[#15171C] text-[#15171C]"
                  : "border-transparent text-[var(--muted)] hover:text-[#15171C]"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("daftar");
                setGalatMasuk("");
              }}
              className={`pb-3 text-[14px] font-bold border-b-2 -mb-px transition-colors ${
                tab === "daftar"
                  ? "border-[#15171C] text-[#15171C]"
                  : "border-transparent text-[var(--muted)] hover:text-[#15171C]"
              }`}
            >
              Daftar
            </button>
          </div>

          {tab === "masuk" ? (
            /* -------------------- FORM MASUK -------------------- */
            <div>
              <p className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ljk-ink)]">
                MASUK
              </p>
              <h2 className="mt-1.5 font-ljk-sans font-extrabold text-[28px] sm:text-[32px] leading-[1.08] tracking-[-0.03em] text-[#15171C]">
                Selamat datang kembali.
              </h2>

              {galatMasuk && (
                <div
                  role="alert"
                  className="mt-5 px-3.5 py-3 rounded-[8px] border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)] text-[13.5px] leading-snug space-y-2"
                >
                  <p>{galatMasuk}</p>
                  {emailGoogleBelumDaftar && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailDaftar(emailGoogleBelumDaftar);
                        setLangkahDaftar(1);
                        setTab("daftar");
                        setGalatMasuk("");
                      }}
                      className="inline-block font-semibold text-[#15171C] underline underline-offset-4 text-[13px]"
                    >
                      Daftar dengan {emailGoogleBelumDaftar} →
                    </button>
                  )}
                </div>
              )}

              <form onSubmit={handleMasuk} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="cbt-email-masuk"
                    className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                  >
                    Email
                  </label>
                  <input
                    id="cbt-email-masuk"
                    type="email"
                    autoComplete="email"
                    required
                    value={emailMasuk}
                    onChange={(e) => setEmailMasuk(e.target.value)}
                    placeholder="email yang sudah didaftarkan"
                    className="ljk-input"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="cbt-sandi-masuk"
                      className="text-[13px] font-semibold text-[#15171C]"
                    >
                      Kata sandi
                    </label>
                    <Link
                      href="/cbt/lupa-sandi"
                      className="text-[12.5px] font-semibold text-[var(--link)] hover:underline underline-offset-4"
                    >
                      Lupa kata sandi?
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      id="cbt-sandi-masuk"
                      type={lihatSandiMasuk ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={sandiMasuk}
                      onChange={(e) => setSandiMasuk(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="ljk-input pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setLihatSandiMasuk((v) => !v)}
                      aria-label={lihatSandiMasuk ? "Sembunyikan sandi" : "Lihat sandi"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[var(--muted)] hover:text-[#15171C]"
                    >
                      {lihatSandiMasuk ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={sedangMasuk || sedangGoogle}
                  className="ljk-btn-primary w-full min-h-[48px] text-[15px] inline-flex items-center justify-center gap-2 mt-2"
                >
                  {sedangMasuk ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      <span>Memeriksa...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk</span>
                      <span className="font-ljk-mono">→</span>
                    </>
                  )}
                </button>
              </form>

              {/* Pembatas & Tombol Masuk dengan Google */}
              <div className="my-5 flex items-center gap-3">
                <span className="flex-1 h-px bg-[var(--rule)]" />
                <span className="font-ljk-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
                  ATAU
                </span>
                <span className="flex-1 h-px bg-[var(--rule)]" />
              </div>

              <button
                type="button"
                disabled={sedangGoogle || sedangMasuk}
                onClick={() => void handleMasukGoogle()}
                className="w-full min-h-[48px] px-4 rounded-[10px] border-[1.5px] border-[var(--field)] bg-[var(--sheet)] hover:border-[#15171C] text-[#15171C] font-semibold text-[14.5px] inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
              >
                {sedangGoogle ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    <span>Menghubungkan ke Google...</span>
                  </>
                ) : (
                  <>
                    <IkonGoogle />
                    <span>Masuk dengan Google</span>
                  </>
                )}
              </button>
              <p className="mt-2 text-center text-[12px] text-[var(--muted)]">
                Khusus akun Google yang emailnya sudah didaftarkan di halaman Daftar.
              </p>
            </div>
          ) : (
            /* -------------------- FORM DAFTAR 2 LANGKAH (DATA DIRI -> OTP) -------------------- */
            <div>
              <p className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--ljk-ink)]">
                PESERTA BARU
              </p>
              <h2 className="mt-1.5 font-ljk-sans font-extrabold text-[28px] sm:text-[32px] leading-[1.08] tracking-[-0.03em] text-[#15171C]">
                Buat akun CBT
              </h2>

              {/* Stepper 2 langkah berupa bulatan */}
              <div className="mt-5 flex items-center gap-2.5 text-[12.5px]">
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span
                    className={`w-6 h-6 rounded-full font-ljk-mono text-[11px] font-semibold inline-flex items-center justify-center ${
                      langkahDaftar >= 1
                        ? "bg-[var(--graphite)] text-[var(--paper)]"
                        : "border border-[var(--ljk-line)] text-[var(--ljk-ink)]"
                    }`}
                  >
                    1
                  </span>
                  <span className="font-semibold text-[#15171C]">Data akun</span>
                </span>
                <span className="flex-1 h-px bg-[var(--rule)]" />
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span
                    className={`w-6 h-6 rounded-full font-ljk-mono text-[11px] font-semibold inline-flex items-center justify-center ${
                      langkahDaftar === 2
                        ? "bg-[var(--graphite)] text-[var(--paper)]"
                        : "border border-[var(--ljk-line)] text-[var(--ljk-ink)]"
                    }`}
                  >
                    2
                  </span>
                  <span
                    className={
                      langkahDaftar === 2
                        ? "font-semibold text-[#15171C]"
                        : "text-[var(--muted)]"
                    }
                  >
                    Kode OTP email
                  </span>
                </span>
              </div>

              {galatDaftar && (
                <div
                  role="alert"
                  className="mt-5 px-3.5 py-3 rounded-[8px] border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)] text-[13.5px] leading-snug space-y-2"
                >
                  <p>{galatDaftar}</p>
                  {emailSudahPunyaAkun && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmailMasuk(normalisasiEmail(emailDaftar));
                        setTab("masuk");
                        setGalatDaftar("");
                      }}
                      className="inline-block font-semibold text-[#15171C] underline underline-offset-4 text-[13px]"
                    >
                      Pindah ke halaman Masuk →
                    </button>
                  )}
                </div>
              )}

              {langkahDaftar === 1 ? (
                <form onSubmit={handleSubmitLangkah1} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="cbt-nama-daftar"
                      className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                    >
                      Nama lengkap
                    </label>
                    <input
                      id="cbt-nama-daftar"
                      type="text"
                      required
                      value={namaDaftar}
                      onChange={(e) => setNamaDaftar(e.target.value)}
                      placeholder="Nama lengkap peserta"
                      className="ljk-input"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cbt-email-daftar"
                      className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                    >
                      Email aktif
                    </label>
                    <input
                      id="cbt-email-daftar"
                      type="email"
                      autoComplete="email"
                      required
                      value={emailDaftar}
                      onChange={(e) => setEmailDaftar(e.target.value)}
                      placeholder="peserta@gmail.com"
                      className="ljk-input"
                    />
                    <p className="mt-1 text-[12px] text-[var(--muted)]">
                      Kode OTP 6 angka akan dikirim ke email ini. Bila pakai Gmail, nantinya kamu
                      juga bisa langsung masuk lewat tombol Google.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="cbt-sandi-daftar"
                      className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                    >
                      Kata sandi
                    </label>
                    <div className="relative">
                      <input
                        id="cbt-sandi-daftar"
                        type={lihatSandiDaftar ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={12}
                        value={sandiDaftar}
                        onChange={(e) => setSandiDaftar(e.target.value)}
                        placeholder="Minimal 12 karakter"
                        className="ljk-input pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setLihatSandiDaftar((v) => !v)}
                        aria-label={lihatSandiDaftar ? "Sembunyikan sandi" : "Lihat sandi"}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[var(--muted)] hover:text-[#15171C]"
                      >
                        {lihatSandiDaftar ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    <ul
                      aria-label="Syarat kata sandi"
                      className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5"
                    >
                      {syaratSandi.map((item) => (
                        <li
                          key={item.id}
                          className={`flex items-center gap-1.5 text-[12px] transition-colors ${
                            item.terpenuhi
                              ? "text-[var(--ok-fg)] font-semibold"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-4 h-4 rounded-full inline-flex items-center justify-center border shrink-0 transition-colors ${
                              item.terpenuhi
                                ? "bg-[var(--ok-fg)] border-[var(--ok-fg)] text-white"
                                : "border-[var(--field)] bg-transparent"
                            }`}
                          >
                            {item.terpenuhi && <Check size={10} strokeWidth={3} />}
                          </span>
                          <span>{item.label}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <label
                      htmlFor="cbt-ulang-sandi"
                      className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                    >
                      Ulangi kata sandi
                    </label>
                    <input
                      id="cbt-ulang-sandi"
                      type={lihatSandiDaftar ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={12}
                      value={ulangSandi}
                      onChange={(e) => setUlangSandi(e.target.value)}
                      placeholder="Ketik ulang kata sandi"
                      className="ljk-input"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sedangKirimOtp}
                    className="ljk-btn-primary w-full min-h-[48px] text-[15px] inline-flex items-center justify-center gap-2"
                  >
                    {sedangKirimOtp ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        <span>Mengirim kode OTP...</span>
                      </>
                    ) : (
                      <>
                        <span>Kirim kode OTP</span>
                        <span className="font-ljk-mono">→</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleDaftarSelesai} className="mt-6 space-y-4">
                  <div className="px-3.5 py-2.5 rounded-[8px] bg-[var(--ok-bg)] text-[var(--ok-fg)] text-[13px] leading-snug flex items-start gap-2">
                    <Check size={16} strokeWidth={2.5} className="shrink-0 mt-0.5" />
                    <span>
                      {infoOtpTerkirim ||
                        `Kode OTP 6 angka telah dikirim ke ${emailDaftar}. Periksa kotak masuk atau folder spam.`}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-[6px] bg-[var(--sheet)] border border-[var(--rule)] flex items-center justify-between gap-2 text-[13px]">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#15171C] truncate">{namaDaftar}</div>
                      <div className="font-ljk-mono text-[11.5px] text-[var(--muted)] truncate">
                        {emailDaftar}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLangkahDaftar(1);
                        setGalatDaftar("");
                      }}
                      className="text-[12.5px] font-semibold text-[var(--link)] hover:underline shrink-0"
                    >
                      Ubah data
                    </button>
                  </div>

                  <div>
                    <label className="block text-[13px] font-semibold text-[#15171C] mb-2">
                      Kode OTP (6 angka)
                    </label>
                    <KotakOtp
                      panjang={6}
                      value={kodeOtp}
                      onChange={setKodeOtp}
                      disabled={sedangDaftar}
                    />
                    <p className="mt-2 text-[12px] text-[var(--muted)]">
                      Kamu bisa menempel (paste) langsung 6 angka OTP di kotak pertama.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={sedangDaftar || kodeOtp.length < 6}
                    className="ljk-btn-primary w-full min-h-[48px] text-[15px] inline-flex items-center justify-center gap-2"
                  >
                    {sedangDaftar ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        <span>Memverifikasi &amp; membuat akun...</span>
                      </>
                    ) : (
                      <span>Verifikasi &amp; buat akun</span>
                    )}
                  </button>

                  <div className="text-center text-[13px] text-[var(--muted)]">
                    Belum menerima kode?{" "}
                    {hitungMundurOtp > 0 ? (
                      <span className="font-ljk-mono">
                        Kirim ulang ({hitungMundurOtp} dtk)
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={sedangKirimOtp}
                        onClick={() => void kirimOtp()}
                        className="font-semibold text-[var(--link)] hover:underline underline-offset-4"
                      >
                        Kirim ulang OTP
                      </button>
                    )}
                  </div>
                </form>
              )}

              <p className="mt-6 text-center text-[13.5px] text-[var(--muted)]">
                Sudah punya akun?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setTab("masuk");
                    setGalatDaftar("");
                  }}
                  className="font-semibold text-[var(--link)] hover:underline underline-offset-4"
                >
                  Masuk
                </button>
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function HalamanMasukDaftarCbt() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--paper)]">
          <div className="font-ljk-mono text-[12px] uppercase tracking-[0.14em] text-[var(--muted)]">
            Memuat CBT...
          </div>
        </div>
      }
    >
      <HalamanMasukDaftarCbtInner />
    </Suspense>
  );
}
