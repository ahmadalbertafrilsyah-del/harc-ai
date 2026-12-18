"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  GoogleAuthProvider,
  signInWithCustomToken,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { ArrowLeft, Check, Eye, EyeOff, Info, Loader2 } from "lucide-react";
import { authCbt, dbCbt } from "@/lib/firebaseCbt";
import { useCbtAuth } from "@/lib/useCbtAuth";
import {
  normalisasiEmail,
  pesanErrorFirebaseCbt,
  type PengaturanUmumCbt,
} from "@/lib/cbtTypes";
import {
  Brand,
  Button,
  Card,
  Input,
  Label,
  Spinner,
  Tabs,
} from "@/components/ui";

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

function InputOtpEnamKotak({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const updateAt = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = digits.slice();
      next[idx] = "";
      onChange(next.join(""));
      return;
    }
    const next = digits.slice();
    for (let i = 0; i < clean.length && idx + i < 6; i++) {
      next[idx + i] = clean[i];
    }
    onChange(next.join(""));
    const fokusBerikut = Math.min(5, idx + clean.length);
    refs.current[fokusBerikut]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    refs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((d, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? "one-time-code" : "off"}
          maxLength={6}
          disabled={disabled}
          value={d}
          aria-label={`Angka OTP ke-${idx + 1}`}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="h-12 w-full rounded-[14px] border border-line-strong bg-bg-soft/60 text-center tabular-angka text-[18px] font-bold text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg-soft disabled:opacity-60 focus:bg-bg"
        />
      ))}
    </div>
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

  useEffect(() => {
    if (hitungMundurOtp <= 0) return;
    const t = window.setTimeout(() => setHitungMundurOtp((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [hitungMundurOtp]);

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
        setGalatMasuk(
          data?.error || "Akun Google belum terdaftar sebagai peserta CBT."
        );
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
      if (
        kode !== "auth/popup-closed-by-user" &&
        kode !== "auth/cancelled-popup-request"
      ) {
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
    <div className="min-h-[100dvh] flex flex-col bg-bg-soft text-ink">
      <header className="pt-safe border-b border-line bg-bg">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="ui-focus rounded-lg">
            <Brand sublabel="Ujian CBT" ukuran="sm" />
          </Link>
          <Link
            href="/"
            className="ui-focus inline-flex items-center gap-1.5 text-[14px] font-medium text-text-2 hover:text-ink py-2 px-2.5 rounded-lg"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke beranda</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-[460px] space-y-4">
          {infoCbt?.pengumuman && (
            <div className="rounded-xl border border-line bg-mint-2 px-4 py-3 flex items-start gap-2.5 text-[14px] text-ink">
              <Info size={18} className="text-brand shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-brand">Pengumuman panitia</p>
                <p className="text-text-2 mt-0.5 leading-snug">
                  {infoCbt.pengumuman}
                </p>
              </div>
            </div>
          )}

          <Card padding="lg" className="shadow-sm">
            <div className="mb-6">
              <Tabs
                aktif={tab}
                onChange={(v) => {
                  setTab(v);
                  setGalatMasuk("");
                  setGalatDaftar("");
                }}
                items={[
                  { id: "masuk", label: "Masuk" },
                  { id: "daftar", label: "Daftar peserta" },
                ]}
              />
            </div>

            {tab === "masuk" ? (
              <div>
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-ink">
                  Masuk ke ujian CBT
                </h1>
                <p className="mt-1 text-[15px] text-text-2">
                  Gunakan email yang sudah kamu daftarkan atau akun Google.
                </p>

                {galatMasuk && (
                  <div
                    role="alert"
                    className="mt-4 px-3.5 py-3 rounded-xl bg-danger-bg text-danger text-[14px] leading-snug space-y-2"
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
                        className="font-semibold text-ink underline underline-offset-4 text-[14px]"
                      >
                        Daftar dengan {emailGoogleBelumDaftar}
                      </button>
                    )}
                  </div>
                )}

                <form onSubmit={handleMasuk} className="mt-5 space-y-4">
                  <div>
                    <Label htmlFor="cbt-email-masuk">Email</Label>
                    <Input
                      id="cbt-email-masuk"
                      type="email"
                      autoComplete="email"
                      required
                      value={emailMasuk}
                      onChange={(e) => setEmailMasuk(e.target.value)}
                      placeholder="email yang sudah didaftarkan"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <Label htmlFor="cbt-sandi-masuk" className="mb-0">
                        Kata sandi
                      </Label>
                      <Link
                        href="/cbt/lupa-sandi"
                        className="text-[14px] font-medium text-primary hover:underline underline-offset-4"
                      >
                        Lupa kata sandi?
                      </Link>
                    </div>
                    <div className="relative">
                      <Input
                        id="cbt-sandi-masuk"
                        type={lihatSandiMasuk ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={sandiMasuk}
                        onChange={(e) => setSandiMasuk(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setLihatSandiMasuk((v) => !v)}
                        aria-label={
                          lihatSandiMasuk ? "Sembunyikan sandi" : "Lihat sandi"
                        }
                        className="absolute right-1.5 top-1/2 [transform:translateY(-50%)] w-10 h-10 rounded-lg inline-flex items-center justify-center text-text-2 hover:text-ink"
                      >
                        {lihatSandiMasuk ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    fullWidth
                    disabled={sedangMasuk || sedangGoogle}
                  >
                    {sedangMasuk ? (
                      <>
                        <Loader2 size={17} className="animate-spin" />
                        <span>Memeriksa...</span>
                      </>
                    ) : (
                      <span>Masuk</span>
                    )}
                  </Button>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <span className="flex-1 h-px bg-line" />
                  <span className="text-[13px] text-text-2">atau</span>
                  <span className="flex-1 h-px bg-line" />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  disabled={sedangGoogle || sedangMasuk}
                  onClick={() => void handleMasukGoogle()}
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
                </Button>
                <p className="mt-2.5 text-center text-[13px] text-text-2">
                  Khusus akun Google yang emailnya sudah didaftarkan di tab Daftar peserta.
                </p>
              </div>
            ) : (
              <div>
                <h1 className="text-[24px] sm:text-[26px] font-bold tracking-tight text-ink">
                  Buat akun peserta CBT
                </h1>
                <p className="mt-1 text-[15px] text-text-2">
                  Tidak perlu akun sekolah. Daftar cepat dengan email dan kode OTP.
                </p>

                {/* Stepper 2 langkah */}
                <div className="mt-5 flex items-center gap-2.5 text-[14px]">
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="w-6 h-6 rounded-full text-[13px] font-bold inline-flex items-center justify-center bg-primary text-white">
                      1
                    </span>
                    <span className="font-semibold text-ink">Data akun</span>
                  </span>
                  <span className="flex-1 h-px bg-line" />
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span
                      className={`w-6 h-6 rounded-full text-[13px] font-bold inline-flex items-center justify-center ${
                        langkahDaftar === 2
                          ? "bg-primary text-white"
                          : "border border-line-strong text-text-2 bg-bg-soft"
                      }`}
                    >
                      2
                    </span>
                    <span
                      className={
                        langkahDaftar === 2
                          ? "font-semibold text-ink"
                          : "text-text-2"
                      }
                    >
                      Kode OTP email
                    </span>
                  </span>
                </div>

                {galatDaftar && (
                  <div
                    role="alert"
                    className="mt-4 px-3.5 py-3 rounded-xl bg-danger-bg text-danger text-[14px] leading-snug space-y-2"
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
                        className="font-semibold text-ink underline underline-offset-4 text-[14px]"
                      >
                        Pindah ke halaman Masuk
                      </button>
                    )}
                  </div>
                )}

                {langkahDaftar === 1 ? (
                  <form onSubmit={handleSubmitLangkah1} className="mt-5 space-y-4">
                    <div>
                      <Label htmlFor="cbt-nama-daftar" wajib>
                        Nama lengkap
                      </Label>
                      <Input
                        id="cbt-nama-daftar"
                        type="text"
                        required
                        value={namaDaftar}
                        onChange={(e) => setNamaDaftar(e.target.value)}
                        placeholder="Nama lengkap peserta"
                      />
                    </div>

                    <div>
                      <Label htmlFor="cbt-email-daftar" wajib>
                        Email aktif
                      </Label>
                      <Input
                        id="cbt-email-daftar"
                        type="email"
                        autoComplete="email"
                        required
                        value={emailDaftar}
                        onChange={(e) => setEmailDaftar(e.target.value)}
                        placeholder="peserta@gmail.com"
                      />
                      <p className="mt-1.5 text-[13px] text-text-2">
                        Kode OTP 6 angka akan dikirim ke email ini.
                      </p>
                    </div>

                    <div>
                      <Label htmlFor="cbt-sandi-daftar" wajib>
                        Kata sandi
                      </Label>
                      <div className="relative">
                        <Input
                          id="cbt-sandi-daftar"
                          type={lihatSandiDaftar ? "text" : "password"}
                          autoComplete="new-password"
                          required
                          minLength={12}
                          value={sandiDaftar}
                          onChange={(e) => setSandiDaftar(e.target.value)}
                          placeholder="Minimal 12 karakter"
                          className="pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setLihatSandiDaftar((v) => !v)}
                          aria-label={
                            lihatSandiDaftar ? "Sembunyikan sandi" : "Lihat sandi"
                          }
                          className="absolute right-1.5 top-1/2 [transform:translateY(-50%)] w-10 h-10 rounded-lg inline-flex items-center justify-center text-text-2 hover:text-ink"
                        >
                          {lihatSandiDaftar ? (
                            <EyeOff size={18} />
                          ) : (
                            <Eye size={18} />
                          )}
                        </button>
                      </div>
                      <ul
                        aria-label="Syarat kata sandi"
                        className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5"
                      >
                        {syaratSandi.map((item) => (
                          <li
                            key={item.id}
                            className={`flex items-center gap-1.5 text-[13px] ${
                              item.terpenuhi
                                ? "text-primary font-medium"
                                : "text-text-2"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-4 h-4 rounded-full inline-flex items-center justify-center border shrink-0 ${
                                item.terpenuhi
                                  ? "bg-primary border-primary text-white"
                                  : "border-line-strong bg-bg"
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
                      <Label htmlFor="cbt-ulang-sandi" wajib>
                        Ulangi kata sandi
                      </Label>
                      <Input
                        id="cbt-ulang-sandi"
                        type={lihatSandiDaftar ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={12}
                        value={ulangSandi}
                        onChange={(e) => setUlangSandi(e.target.value)}
                        placeholder="Ketik ulang kata sandi"
                      />
                    </div>

                    <Button type="submit" fullWidth disabled={sedangKirimOtp}>
                      {sedangKirimOtp ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          <span>Mengirim kode OTP...</span>
                        </>
                      ) : (
                        <span>Kirim kode OTP</span>
                      )}
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleDaftarSelesai} className="mt-5 space-y-4">
                    <div className="px-3.5 py-3 rounded-xl bg-mint text-brand text-[14px] leading-snug flex items-start gap-2">
                      <Check size={17} strokeWidth={2.5} className="shrink-0 mt-0.5" />
                      <span>
                        {infoOtpTerkirim ||
                          `Kode OTP 6 angka telah dikirim ke ${emailDaftar}. Periksa kotak masuk atau folder spam.`}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-xl bg-bg-soft border border-line flex items-center justify-between gap-2 text-[14px]">
                      <div className="min-w-0">
                        <div className="font-semibold text-ink truncate">
                          {namaDaftar}
                        </div>
                        <div className="text-[13px] text-text-2 truncate">
                          {emailDaftar}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setLangkahDaftar(1);
                          setGalatDaftar("");
                        }}
                        className="text-[14px] font-semibold text-primary hover:underline shrink-0"
                      >
                        Ubah data
                      </button>
                    </div>

                    <div>
                      <Label>Kode OTP (6 angka)</Label>
                      <InputOtpEnamKotak
                        value={kodeOtp}
                        onChange={setKodeOtp}
                        disabled={sedangDaftar}
                      />
                      <p className="mt-2 text-[13px] text-text-2">
                        Kamu bisa menempel (paste) langsung 6 angka OTP di kotak pertama.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      fullWidth
                      disabled={sedangDaftar || kodeOtp.length < 6}
                    >
                      {sedangDaftar ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          <span>Memverifikasi...</span>
                        </>
                      ) : (
                        <span>Verifikasi dan buat akun</span>
                      )}
                    </Button>

                    <div className="text-center text-[14px] text-text-2">
                      Belum menerima kode?{" "}
                      {hitungMundurOtp > 0 ? (
                        <span className="tabular-angka font-medium">
                          Kirim ulang ({hitungMundurOtp} detik)
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sedangKirimOtp}
                          onClick={() => void kirimOtp()}
                          className="font-semibold text-primary hover:underline underline-offset-4"
                        >
                          Kirim ulang OTP
                        </button>
                      )}
                    </div>
                  </form>
                )}

                <p className="mt-5 text-center text-[14px] text-text-2">
                  Sudah punya akun?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setTab("masuk");
                      setGalatDaftar("");
                    }}
                    className="font-semibold text-primary hover:underline underline-offset-4"
                  >
                    Masuk
                  </button>
                </p>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}

export default function HalamanMasukDaftarCbt() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft">
          <Spinner label="Memuat portal CBT..." />
        </div>
      }
    >
      <HalamanMasukDaftarCbtInner />
    </Suspense>
  );
}
