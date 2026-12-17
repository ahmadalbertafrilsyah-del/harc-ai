"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  User,
  BookOpen,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Send,
  Loader2,
  Wrench,
  Landmark,
  CheckCircle2,
  PencilLine,
  RefreshCw,
} from "lucide-react";

import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
} from "firebase/auth";
import { doc, getDoc, setDoc, serverTimestamp, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Badge, Brand, Button, Card, Input, Label, Toast } from "@/components/ui";

const JEDA_KIRIM_ULANG = 60;

const roles = [
  {
    id: "guru",
    name: "Guru",
    icon: BookOpen,
    desc: "Kelas dan bahan ajar",
    warnaIkon: "bg-mint text-brand",
  },
  {
    id: "siswa",
    name: "Siswa",
    icon: User,
    desc: "Asesmen dan belajar",
    warnaIkon: "bg-role-blue-bg text-role-blue-ink",
  },
  {
    id: "lembaga",
    name: "Lembaga",
    icon: Landmark,
    desc: "Kelola guru dan siswa",
    warnaIkon: "bg-role-orange-bg text-role-orange-ink",
  },
  {
    id: "admin",
    name: "Admin",
    icon: ShieldCheck,
    desc: "Manajemen sistem",
    warnaIkon: "bg-bg-soft text-ink",
  },
];

const namaPeran = (id: string | null) =>
  id === "lembaga"
    ? "Lembaga"
    : id === "guru"
      ? "Pendidik"
      : id === "siswa"
        ? "Peserta didik"
        : id === "admin"
          ? "Administrator"
          : "Pengguna";

export default function LoginPage() {
  const [step, setStep] = useState(1);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [mengalihkan, setMengalihkan] = useState(false);

  // Konfigurasi global
  const [adminPhone, setAdminPhone] = useState("6281234567890");
  const [isRegOpen, setIsRegOpen] = useState(true);
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [metodeVerifikasi, setMetodeVerifikasi] = useState("otp_email");

  // Login
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registrasi
  const [regNama, setRegNama] = useState("");
  const [regNamaLembaga, setRegNamaLembaga] = useState("");
  const [regNPSN, setRegNPSN] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");

  // OTP
  const [otpSent, setOtpSent] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [inputOtp, setInputOtp] = useState("");
  const [jedaKirimUlang, setJedaKirimUlang] = useState(0);

  // Notifikasi
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error" | "info";
  } | null>(null);

  const timerToast = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerAlih = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tombolPeran = useRef<(HTMLButtonElement | null)[]>([]);

  const showToast = (message: string, type: "success" | "error" | "info") => {
    if (timerToast.current) clearTimeout(timerToast.current);
    setToast({ message, type });
    timerToast.current = setTimeout(() => setToast(null), 5000);
  };

  useEffect(
    () => () => {
      if (timerToast.current) clearTimeout(timerToast.current);
      if (timerAlih.current) clearTimeout(timerAlih.current);
    },
    []
  );

  useEffect(() => {
    if (jedaKirimUlang <= 0) return;
    const id = setInterval(() => setJedaKirimUlang((n) => (n <= 1 ? 0 : n - 1)), 1000);
    return () => clearInterval(id);
  }, [jedaKirimUlang]);

  useEffect(() => {
    const unsubConfig = onSnapshot(
      doc(db, "sistem_stats", "pengaturan_global"),
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.adminWhatsApp) setAdminPhone(data.adminWhatsApp);
          if (data.bukaPendaftaran !== undefined) setIsRegOpen(data.bukaPendaftaran);
          if (data.maintenanceMode !== undefined) setIsMaintenance(data.maintenanceMode);
          if (data.metodeVerifikasi) setMetodeVerifikasi(data.metodeVerifikasi);
        }
      },
      (error) => {
        console.error("Gagal membaca pengaturan global:", error);
      }
    );
    return () => unsubConfig();
  }, []);

  const bukaUlangIsian = () => {
    setOtpSent(false);
    setInputOtp("");
    setGeneratedOtp("");
    setJedaKirimUlang(0);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const emailBersih = email.trim().toLowerCase();

    try {
      const auth = getAuth();
      const userCredential = await signInWithEmailAndPassword(auth, emailBersih, password);
      const user = userCredential.user;

      const userDocRef = doc(db, "users", user.uid);
      const userDocSnap = await getDoc(userDocRef);

      if (userDocSnap.exists()) {
        const userData = userDocSnap.data();

        if (userData.status === "Dibekukan" || userData.status === "dibekukan") {
          await signOut(auth);
          showToast("Akun Anda sedang dibekukan oleh administrator.", "error");
          setIsLoading(false);
          return;
        }

        if (isMaintenance && userData.role !== "admin") {
          await signOut(auth);
          showToast("Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", "info");
          setIsLoading(false);
          return;
        }

        if (userData.role === selectedRole) {
          setMengalihkan(true);
          document.cookie = `userRole=${userData.role}; path=/; max-age=86400; SameSite=Strict`;
          window.location.href = `/dashboard/${selectedRole}/beranda`;
        } else {
          await signOut(auth);
          showToast(
            `Akun ini terdaftar sebagai ${userData.role || "peran lain"}. Pilih peran yang sesuai lalu coba lagi.`,
            "error"
          );
        }
      } else {
        await signOut(auth);
        showToast("Akun Anda masih menunggu persetujuan administrator.", "info");
      }
    } catch (error) {
      console.error("Login Error:", error);
      showToast("Email atau kata sandi tidak cocok. Periksa kembali keduanya.", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const emailBersih = email.trim().toLowerCase();
    if (!emailBersih) {
      showToast("Isi dulu kolom email, lalu tekan Lupa sandi.", "info");
      return;
    }

    setIsLoading(true);
    try {
      const auth = getAuth();
      await sendPasswordResetEmail(auth, emailBersih);
      showToast(
        `Tautan pemulihan dikirim ke ${emailBersih}. Periksa kotak masuk dan spam.`,
        "success"
      );
    } catch (error) {
      const kode = (error as { code?: string })?.code;
      if (kode === "auth/user-not-found" || kode === "auth/invalid-email") {
        showToast("Email tidak valid atau belum terdaftar.", "error");
      } else {
        showToast("Tautan gagal dikirim. Periksa format email lalu coba lagi.", "error");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendOTP = async () => {
    const emailBersih = regEmail.trim().toLowerCase();
    if (!emailBersih) {
      showToast("Isi alamat email resmi terlebih dahulu.", "info");
      return;
    }
    if (jedaKirimUlang > 0) return;

    setIsSendingOtp(true);
    try {
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      setGeneratedOtp(otp);

      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailBersih,
          nama: regNama || "Pendaftar",
          role: selectedRole,
          tipeEmail: "otp",
          otpCode: otp,
        }),
      });

      if (!res.ok) throw new Error("Gagal mengirim email verifikasi");

      setOtpSent(true);
      setJedaKirimUlang(JEDA_KIRIM_ULANG);
      showToast("Kode dikirim. Periksa kotak masuk dan folder spam Anda.", "success");
    } catch (error) {
      console.error(error);
      setGeneratedOtp("");
      showToast("Kode gagal dikirim. Pastikan alamat email aktif lalu coba lagi.", "error");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRole) {
      showToast("Peran belum dipilih. Kembali ke langkah pertama.", "error");
      setStep(1);
      return;
    }

    if (isMaintenance) {
      showToast("Sistem sedang dipelihara. Pendaftaran ditutup sementara.", "info");
      return;
    }

    if (!isRegOpen) {
      showToast("Pendaftaran akun baru sedang ditutup.", "info");
      return;
    }

    if (metodeVerifikasi === "otp_email") {
      if (!otpSent || !generatedOtp) {
        showToast("Kirim kode verifikasi terlebih dahulu.", "error");
        return;
      }
      if (inputOtp !== generatedOtp) {
        showToast("Kode verifikasi tidak cocok. Periksa kembali email Anda.", "error");
        return;
      }
    }

    setIsLoading(true);
    const regEmailBersih = regEmail.trim().toLowerCase();

    try {
      const auth = getAuth();
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        regEmailBersih,
        regPassword
      );
      const newUser = userCredential.user;
      const roleDiajukan = selectedRole;

      if (metodeVerifikasi === "otp_email") {
        const dataUser: Record<string, unknown> = {
          nama: regNama,
          email: regEmailBersih,
          npsn: regNPSN,
          instansi: regNPSN,
          role: roleDiajukan,
          status: "Aktif",
          aiTokens:
            roleDiajukan === "lembaga" ? 0 : roleDiajukan === "guru" ? 20000 : 10000,
          timestamp: serverTimestamp(),
        };

        if (roleDiajukan === "lembaga") {
          dataUser.namaLembaga = regNamaLembaga;
          dataUser.namaInstansi = regNamaLembaga;
        }

        await setDoc(doc(db, "users", newUser.uid), dataUser);

        setMengalihkan(true);
        showToast("Pendaftaran berhasil. Anda akan diarahkan ke dasbor.", "success");
        timerAlih.current = setTimeout(() => {
          document.cookie = `userRole=${roleDiajukan}; path=/; max-age=86400; SameSite=Strict`;
          window.location.href = `/dashboard/${roleDiajukan}/beranda`;
        }, 1500);
      } else {
        await signOut(auth);

        const dataPengajuan: Record<string, unknown> = {
          uid: newUser.uid,
          nama: regNama,
          email: regEmailBersih,
          npsn: regNPSN,
          instansi: regNPSN,
          role: roleDiajukan,
          status: "pending",
          timestamp: serverTimestamp(),
        };

        if (roleDiajukan === "lembaga") {
          dataPengajuan.namaLembaga = regNamaLembaga;
          dataPengajuan.namaInstansi = regNamaLembaga;
        }

        await setDoc(doc(db, "pengajuan_akun", newUser.uid), dataPengajuan);

        const peran =
          roleDiajukan === "lembaga" ? "Lembaga" : roleDiajukan === "guru" ? "Guru" : "Siswa";
        let detailPendaftar = `- Nama: *${regNama}*%0A- NPSN: *${regNPSN || "Mandiri/Kosong"}*%0A- Email: *${regEmailBersih}*`;
        if (roleDiajukan === "lembaga") {
          detailPendaftar = `- Penanggung Jawab: *${regNama}*%0A- Nama Lembaga: *${regNamaLembaga}*%0A- NPSN: *${regNPSN}*%0A- Email: *${regEmailBersih}*`;
        }

        const message = `Halo Admin Harc-AI,%0A%0ASaya ingin mengajukan pembuatan akun ${peran}. Berikut data saya:%0A${detailPendaftar}%0A%0AStatus pendaftaran saya ada di Dasbor Admin. Mohon persetujuannya (ACC) agar saya dapat mengakses sistem. Terima kasih.`;
        const waUrl = `https://wa.me/${adminPhone}?text=${message}`;

        setMengalihkan(true);
        showToast("Pengajuan tersimpan. Anda akan diarahkan ke WhatsApp admin.", "success");
        timerAlih.current = setTimeout(() => {
          window.open(waUrl, "_blank");
          setStep(1);
          setSelectedRole(null);
          setRegPassword("");
          setRegNama("");
          setRegEmail("");
          setRegNPSN("");
          setRegNamaLembaga("");
          bukaUlangIsian();
          setMengalihkan(false);
        }, 2000);
      }
    } catch (error) {
      const kode = (error as { code?: string })?.code;
      if (kode === "auth/email-already-in-use") {
        showToast("Email ini sudah terdaftar. Silakan masuk atau hubungi admin.", "error");
      } else {
        showToast(
          "Pendaftaran gagal. Kata sandi minimal 6 karakter dan koneksi harus stabil.",
          "error"
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleBack = () => {
    if (mengalihkan) return;
    if (step === 1) {
      window.location.href = "/";
      return;
    }
    if (step === 2) {
      setStep(1);
      return;
    }
    if (step === 3) {
      setStep(2);
      bukaUlangIsian();
    }
  };

  const onKeyPeran = (e: React.KeyboardEvent, i: number) => {
    const arah =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? -1
          : 0;
    if (!arah) return;
    e.preventDefault();
    const berikut = (i + arah + roles.length) % roles.length;
    setSelectedRole(roles[berikut].id);
    tombolPeran.current[berikut]?.focus();
  };

  const sibuk = isLoading || mengalihkan;
  const totalLangkah = step === 3 ? 3 : 2;
  const bolehDaftar = isRegOpen && !isMaintenance;

  return (
    <div className="min-h-[100dvh] bg-bg-soft text-ink flex flex-col">
      {/* Notifikasi */}
      {toast && (
        <div
          className="fixed left-1/2 [transform:translateX(-50%)] sm:left-auto sm:right-6 sm:[transform:translateX(0)] z-50 w-[calc(100%-2rem)] max-w-[420px]"
          style={{ top: "calc(1rem + env(safe-area-inset-top, 0px))" }}
        >
          <Toast
            pesan={toast.message}
            tipe={toast.type === "success" ? "sukses" : toast.type === "error" ? "galat" : "info"}
            onTutup={() => setToast(null)}
          />
        </div>
      )}

      {/* Header ringkas */}
      <header className="pt-safe bg-bg border-b border-line">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-[64px] sm:h-[72px] flex flex-row-reverse items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[44px] px-3 -ml-2 rounded-[12px] text-[15px] font-bold text-ink hover:bg-bg-soft inline-flex items-center gap-2 ui-focus cursor-pointer"
          >
            <ArrowLeft size={20} strokeWidth={2.2} />
            <span>{step === 1 ? "Beranda" : step === 2 ? "Ganti peran" : "Kembali"}</span>
          </button>

          <Link href="/" className="ui-focus rounded-[10px]">
            <Brand ukuran="sm" />
          </Link>
        </div>
      </header>

      {/* Area kartu utama di tengah */}
      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10 pb-safe">
        <div className="w-full max-w-[1080px] lg:grid lg:grid-cols-[1fr_480px] lg:gap-20 lg:items-center">
        <aside className="hidden lg:block">
          <h2 className="text-[44px] xl:text-[52px] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
            Siapkan pembelajaran dalam{" "}
            <span className="ui-stabilo">hitungan menit.</span>
          </h2>
          <p className="mt-5 text-[18px] leading-relaxed text-text-2 max-w-[460px]">
            Modul ajar, soal, dan ujian CBT sesuai ketentuan Kemenag dan Kemendikdasmen. Isi, periksa, langsung pakai.
          </p>
          <ul className="mt-8 space-y-3.5">
            {["Modul ajar dan soal siap cetak", "Ujian CBT dengan nilai otomatis", "Validasi oleh lembaga dan pemantauan kelas"].map((t) => (
              <li key={t} className="flex items-center gap-3 text-[16px] font-semibold text-ink">
                <span className="w-7 h-7 rounded-full bg-mint text-brand inline-flex items-center justify-center shrink-0">
                  <CheckCircle2 size={17} strokeWidth={2.4} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </aside>
        <div className="w-full max-w-[480px] mx-auto lg:mx-0 space-y-5">
          {/* Penunjuk langkah */}
          <div className="flex items-center gap-2" aria-hidden="true">
            {Array.from({ length: totalLangkah }, (_, i) => (
              <span
                key={i}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  i < step ? "bg-primary" : "bg-line"
                }`}
              />
            ))}
          </div>

          {isMaintenance && step === 1 && (
            <Card padding="sm" className="border-ragu-line bg-warn-bg">
              <div className="flex items-start gap-3 text-warn-ink">
                <Wrench size={20} strokeWidth={2.2} className="mt-0.5 shrink-0" />
                <div>
                  <h2 className="text-[16px] font-extrabold">Sistem sedang dipelihara</h2>
                  <p className="mt-1 text-[14px] leading-relaxed">
                    Untuk sementara hanya administrator yang dapat masuk. Pendaftaran dan evaluasi
                    ditutup hingga pemeliharaan selesai.
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* LANGKAH 1: PILIH PERAN */}
          {step === 1 && (
            <Card padding="lg">
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
                Selamat datang
              </h1>
              <p className="mt-1.5 text-[16px] text-text-2 leading-relaxed">
                Pilih peran Anda untuk melanjutkan ke halaman masuk.
              </p>

              <div
                className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
                role="radiogroup"
                aria-label="Pilihan peran pengguna"
              >
                {roles.map((role, i) => {
                  const aktif = selectedRole === role.id;
                  const Ikon = role.icon;
                  return (
                    <button
                      key={role.id}
                      ref={(el) => {
                        tombolPeran.current[i] = el;
                      }}
                      type="button"
                      role="radio"
                      aria-checked={aktif}
                      tabIndex={aktif || (!selectedRole && i === 0) ? 0 : -1}
                      onKeyDown={(e) => onKeyPeran(e, i)}
                      onClick={() => setSelectedRole(role.id)}
                      className={`relative rounded-[16px] border-2 p-4 text-left transition-colors ui-focus cursor-pointer flex items-center gap-3.5 ${
                        aktif
                          ? "border-primary bg-mint"
                          : "border-line bg-bg hover:border-line-strong"
                      }`}
                    >
                      {aktif && (
                        <CheckCircle2
                          size={20}
                          strokeWidth={2.4}
                          className="absolute right-3.5 top-3.5 text-primary"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={`w-12 h-12 rounded-[12px] inline-flex items-center justify-center shrink-0 ${
                          aktif ? "bg-primary text-white" : role.warnaIkon
                        }`}
                      >
                        <Ikon size={24} strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[17px] font-extrabold text-ink leading-snug">
                          {role.name}
                        </div>
                        <div className="text-[14px] text-text-2 leading-snug mt-0.5">
                          {role.desc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={!selectedRole}
                  onClick={() => setStep(2)}
                >
                  <span>Lanjutkan</span>
                  <ArrowRight size={20} strokeWidth={2.2} />
                </Button>
              </div>

              <div className="mt-5 pt-4 border-t border-line text-center text-[15px] text-text-2">
                Peserta ujian umum?{" "}
                <Link
                  href="/cbt"
                  className="font-extrabold text-brand hover:underline underline-offset-4"
                >
                  Masuk ke ujian CBT
                </Link>
              </div>
            </Card>
          )}

          {/* LANGKAH 2: MASUK */}
          {step === 2 && (
            <Card padding="lg">
              <div className="mb-3">
                <Badge variant="siap">Masuk sebagai {namaPeran(selectedRole)}</Badge>
              </div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
                Masuk ke akun Anda
              </h1>

              <form onSubmit={handleLogin} className="mt-6 space-y-5" noValidate>
                <div>
                  <Label htmlFor="login-email">Alamat email</Label>
                  <Input
                    id="login-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={sibuk}
                    placeholder="nama@sekolah.sch.id"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <label htmlFor="login-password" className="text-[15px] font-bold text-ink">
                      Kata sandi
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      disabled={sibuk}
                      className="text-[14px] font-bold text-brand hover:underline underline-offset-4 ui-focus rounded cursor-pointer disabled:opacity-50"
                    >
                      Lupa sandi?
                    </button>
                  </div>
                  <div className="relative">
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      disabled={sibuk}
                      placeholder="Masukkan kata sandi"
                      className="pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      className="absolute right-1.5 top-1/2 [transform:translateY(-50%)] min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-text-2 hover:text-ink rounded-[10px] ui-focus cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff size={20} strokeWidth={2.2} />
                      ) : (
                        <Eye size={20} strokeWidth={2.2} />
                      )}
                    </button>
                  </div>
                </div>

                <Button type="submit" variant="primary" size="lg" fullWidth disabled={sibuk}>
                  {sibuk ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      <span>{mengalihkan ? "Mengarahkan..." : "Memeriksa..."}</span>
                    </>
                  ) : (
                    <span>Masuk</span>
                  )}
                </Button>
              </form>

              {selectedRole !== "admin" && bolehDaftar && (
                <div className="mt-6 pt-5 border-t border-line text-center text-[15px] text-text-2">
                  Belum punya akun?{" "}
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="font-extrabold text-brand hover:underline underline-offset-4 cursor-pointer"
                  >
                    Ajukan akun {namaPeran(selectedRole).toLowerCase()}
                  </button>
                </div>
              )}

              {selectedRole !== "admin" && !bolehDaftar && (
                <p
                  role="status"
                  className="mt-6 pt-5 border-t border-line text-center text-[15px] text-text-2"
                >
                  {isMaintenance
                    ? "Pendaftaran ditutup selama pemeliharaan sistem."
                    : "Pendaftaran akun baru sedang ditutup. Hubungi administrator sekolah Anda."}
                </p>
              )}
            </Card>
          )}

          {/* LANGKAH 3: REGISTRASI */}
          {step === 3 && (
            <Card padding="lg">
              <div className="mb-3">
                <Badge variant="siap">Pengajuan akun baru</Badge>
              </div>
              <h1 className="text-[26px] sm:text-[30px] font-extrabold text-ink leading-tight tracking-[-0.025em]">
                Daftar sebagai {namaPeran(selectedRole).toLowerCase()}
              </h1>

              <form onSubmit={handleRegister} className="mt-6 space-y-4" noValidate>
                <div>
                  <Label htmlFor="reg-nama" wajib>
                    {selectedRole === "lembaga" ? "Nama penanggung jawab" : "Nama lengkap"}
                  </Label>
                  <Input
                    id="reg-nama"
                    type="text"
                    autoComplete="name"
                    value={regNama}
                    onChange={(e) => setRegNama(e.target.value)}
                    required
                    disabled={otpSent || sibuk}
                    placeholder="Tulis nama lengkap"
                  />
                </div>

                {selectedRole === "lembaga" && (
                  <div>
                    <Label htmlFor="reg-lembaga" wajib>
                      Nama lembaga
                    </Label>
                    <Input
                      id="reg-lembaga"
                      type="text"
                      autoComplete="organization"
                      value={regNamaLembaga}
                      onChange={(e) => setRegNamaLembaga(e.target.value)}
                      required
                      disabled={otpSent || sibuk}
                      placeholder="Contoh: MTs Negeri 1 Surakarta"
                    />
                  </div>
                )}

                <div>
                  <Label htmlFor="reg-npsn" wajib={selectedRole === "lembaga"}>
                    NPSN sekolah{selectedRole !== "lembaga" ? " (opsional)" : ""}
                  </Label>
                  <Input
                    id="reg-npsn"
                    type="text"
                    inputMode="numeric"
                    value={regNPSN}
                    onChange={(e) => setRegNPSN(e.target.value)}
                    required={selectedRole === "lembaga"}
                    disabled={otpSent || sibuk}
                    placeholder={
                      selectedRole === "lembaga"
                        ? "Contoh: 69725804"
                        : "Kosongkan jika akun mandiri"
                    }
                  />
                </div>

                <div>
                  <Label htmlFor="reg-email" wajib>
                    Alamat email resmi
                  </Label>
                  <Input
                    id="reg-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    disabled={otpSent || sibuk}
                    placeholder="nama@sekolah.sch.id"
                  />
                  {otpSent && (
                    <button
                      type="button"
                      onClick={bukaUlangIsian}
                      className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-bold text-brand hover:underline cursor-pointer"
                    >
                      <PencilLine size={15} strokeWidth={2.2} />
                      <span>Ubah data dan kirim ulang kode</span>
                    </button>
                  )}
                </div>

                {metodeVerifikasi === "otp_email" && (
                  <div className="rounded-[14px] border border-line bg-mint/60 p-4 space-y-2.5">
                    <Label htmlFor="reg-otp" className="mb-0">
                      Kode verifikasi email
                    </Label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <Input
                        id="reg-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        disabled={!otpSent || sibuk}
                        value={inputOtp}
                        onChange={(e) => setInputOtp(e.target.value.replace(/\D/g, ""))}
                        placeholder={otpSent ? "6 digit kode" : "Kirim kode dulu"}
                        className="tabular-angka"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={
                          isSendingOtp || !regEmail.trim() || jedaKirimUlang > 0 || sibuk
                        }
                        onClick={handleSendOTP}
                        className="shrink-0"
                      >
                        {isSendingOtp ? (
                          <Loader2 size={18} className="animate-spin" />
                        ) : jedaKirimUlang > 0 ? (
                          <span className="tabular-angka">{jedaKirimUlang} detik</span>
                        ) : otpSent ? (
                          <>
                            <RefreshCw size={16} strokeWidth={2.2} />
                            <span>Kirim ulang</span>
                          </>
                        ) : (
                          <span>Kirim kode</span>
                        )}
                      </Button>
                    </div>
                    <p className="text-[14px] text-text-2 leading-relaxed">
                      {jedaKirimUlang > 0
                        ? `Kode sudah dikirim. Bisa dikirim ulang dalam ${jedaKirimUlang} detik.`
                        : otpSent
                          ? "Kode belum masuk? Tekan Kirim ulang, lalu periksa folder spam."
                          : "Kode akan dikirim ke alamat email di atas."}
                    </p>
                  </div>
                )}

                <div>
                  <Label htmlFor="reg-password" wajib>
                    Buat kata sandi
                  </Label>
                  <div className="relative">
                    <Input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      minLength={6}
                      required
                      disabled={sibuk}
                      placeholder="Minimal 6 karakter"
                      className="pr-12"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      className="absolute right-1.5 top-1/2 [transform:translateY(-50%)] min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-text-2 hover:text-ink rounded-[10px] ui-focus cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff size={20} strokeWidth={2.2} />
                      ) : (
                        <Eye size={20} strokeWidth={2.2} />
                      )}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={sibuk || (metodeVerifikasi === "otp_email" && !otpSent)}
                >
                  {sibuk ? (
                    <>
                      <Loader2 size={20} className="animate-spin" />
                      <span>{mengalihkan ? "Mengarahkan..." : "Mengirim..."}</span>
                    </>
                  ) : (
                    <>
                      <span>Kirim pengajuan</span>
                      <Send size={18} strokeWidth={2.2} />
                    </>
                  )}
                </Button>
              </form>

              <div className="mt-6 pt-5 border-t border-line text-center text-[15px] text-text-2">
                Sudah punya akun?{" "}
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="font-extrabold text-brand hover:underline underline-offset-4 cursor-pointer"
                >
                  Kembali ke halaman masuk
                </button>
              </div>
            </Card>
          )}

          <p className="text-center text-[14px] text-text-2">
            © 2026 Mahatma Academy · HARC-AI
          </p>
        </div>
        </div>
      </main>
    </div>
  );
}
