"use client";

import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { Check, Loader2, Save } from "lucide-react";
import { auth, db } from "@/lib/firebase";

export default function PengaturanGlobalAdmin() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [pesanSukses, setPesanSukses] = useState("");

  const [pengaturan, setPengaturan] = useState({
    maintenanceMode: false,
    bukaPendaftaran: true,
    notifPengajuanBaru: true,
    notifLimitToken: true,
    strictModeAI: true,
    adminWhatsApp: "6281234567890",
    adminEmail: "admin@syntax.web.id",
    metodeVerifikasi: "manual",
  });

  // Dipindahkan dari halaman Master Data Akademik lama
  const [akademik, setAkademik] = useState({
    tahunAjaran: "2026/2027",
    semester: "Ganjil",
    kurikulum: "Kurikulum Merdeka",
  });

  useEffect(() => {
    let unsub: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsub?.();
      if (!user) {
        setIsLoading(false);
        return;
      }

      try {
        const masterSnap = await getDoc(doc(db, "sistem_pengaturan", "master_data"));
        if (masterSnap.exists()) {
          const d = masterSnap.data();
          setAkademik((prev) => ({
            tahunAjaran: String(d.tahunAjaran || prev.tahunAjaran),
            semester: String(d.semester || prev.semester),
            kurikulum: String(d.kurikulum || prev.kurikulum),
          }));
        }
      } catch {
        /* abaikan */
      }

      unsub = onSnapshot(
        doc(db, "sistem_stats", "pengaturan_global"),
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setPengaturan((prev) => ({
              ...prev,
              ...data,
              metodeVerifikasi: String(data.metodeVerifikasi || "manual"),
            }));
          }
          setIsLoading(false);
        },
        () => setIsLoading(false)
      );
    });

    return () => {
      unsubAuth();
      unsub?.();
    };
  }, []);

  const handleToggle = (kunci: keyof typeof pengaturan) => {
    setPengaturan((prev) => ({
      ...prev,
      [kunci]: !prev[kunci],
    }));
  };

  const handleSimpan = async () => {
    setIsSaving(true);
    setPesanSukses("");
    try {
      await Promise.all([
        setDoc(doc(db, "sistem_stats", "pengaturan_global"), pengaturan, { merge: true }),
        setDoc(
          doc(db, "sistem_pengaturan", "master_data"),
          {
            ...akademik,
            terakhirDiperbarui: serverTimestamp(),
          },
          { merge: true }
        ),
      ]);
      setPesanSukses("Seluruh pengaturan global & parameter akademik berhasil disimpan.");
      setTimeout(() => setPesanSukses(""), 3500);
    } catch (error) {
      console.error("Gagal menyimpan pengaturan:", error);
      alert("Gagal menyimpan pengaturan. Periksa koneksi jaringan.");
    } finally {
      setIsSaving(false);
    }
  };

  const ToggleSwitch = ({ active, onToggle }: { active: boolean; onToggle: () => void }) => (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      aria-label="Toggle pengaturan"
      className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
        active ? "bg-[#15171C]" : "bg-[var(--ui-line)]"
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full bg-[var(--ui-bg)] absolute top-1 left-0 transition-transform ${
          active ? "[transform:translateX(1.5rem)]" : "[transform:translateX(0.25rem)]"
        }`}
      />
    </button>
  );

  if (isLoading) {
    return (
      <div className="max-w-[1040px] mx-auto space-y-4">
        <div className="h-20 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] animate-pulse" />
        <div className="h-64 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)] animate-pulse" />
      </div>
    );
  }

  return (
    <main className="max-w-[1040px] mx-auto space-y-6 pb-6">
      <header className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-extrabold text-[26px] sm:text-[30px] leading-tight tracking-[-0.025em] text-ink">
            Pengaturan Global &amp; Parameter Akademik
          </h1>
          <p className="mt-1 text-[15px] text-text-2">
            Atur tahun ajaran, kurikulum acuan, keamanan akses, dan kontak administrator pusat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSimpan()}
          disabled={isSaving}
          className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[44px] text-[13.5px] inline-flex items-center justify-center gap-2 shrink-0"
        >
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          <span>{isSaving ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </button>
      </header>

      {pesanSukses && (
        <div className="px-4 py-3 rounded-[6px] bg-[var(--mint)] text-[var(--ui-brand)] text-[13.5px] flex items-center gap-2">
          <Check size={16} strokeWidth={2.5} />
          <span>{pesanSukses}</span>
        </div>
      )}

      {/* PARAMETER AKADEMIK (dipindahkan dari Master Data lama) */}
      <section className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div className="border-b border-[var(--ui-line)] pb-3">
          <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            PARAMETER AKADEMIK AKTIF
          </div>
          <h2 className="mt-0.5 font-bold text-[17px] text-[#15171C]">
            Tahun Ajaran, Semester &amp; Kurikulum Acuan
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="tahunAjaran" className="block text-[13px] font-semibold mb-1.5">
              Tahun Ajaran Aktif
            </label>
            <select
              id="tahunAjaran"
              value={akademik.tahunAjaran}
              onChange={(e) => setAkademik({ ...akademik, tahunAjaran: e.target.value })}
              className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
            >
              <option value="2025/2026">2025/2026</option>
              <option value="2026/2027">2026/2027</option>
              <option value="2027/2028">2027/2028</option>
            </select>
          </div>

          <div>
            <label htmlFor="semester" className="block text-[13px] font-semibold mb-1.5">
              Semester Berjalan
            </label>
            <select
              id="semester"
              value={akademik.semester}
              onChange={(e) => setAkademik({ ...akademik, semester: e.target.value })}
              className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
            >
              <option value="Ganjil">Semester Ganjil</option>
              <option value="Genap">Semester Genap</option>
            </select>
          </div>

          <div>
            <label htmlFor="kurikulum" className="block text-[13px] font-semibold mb-1.5">
              Acuan Kurikulum Nasional
            </label>
            <select
              id="kurikulum"
              value={akademik.kurikulum}
              onChange={(e) => setAkademik({ ...akademik, kurikulum: e.target.value })}
              className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
            >
              <option value="Kurikulum Merdeka">Kurikulum Merdeka (Kemendikdasmen/Kemenag)</option>
              <option value="Kurikulum 2013">Kurikulum 2013 Revisi</option>
            </select>
          </div>
        </div>
      </section>

      {/* KONTAK ADMIN */}
      <section className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4">
        <div className="border-b border-[var(--ui-line)] pb-3">
          <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            KONTAK PUSAT
          </div>
          <h2 className="mt-0.5 font-bold text-[17px] text-[#15171C]">
            Profil &amp; Kontak Routing Admin
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">
              Nomor WhatsApp Validasi
            </label>
            <input
              type="text"
              value={pengaturan.adminWhatsApp}
              onChange={(e) =>
                setPengaturan({ ...pengaturan, adminWhatsApp: e.target.value })
              }
              placeholder="6281234567890"
              className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none tabular-angka"
            />
            <p className="text-[12px] text-[var(--text-2)] mt-1">
              Gunakan format internasional (awalan 62).
            </p>
          </div>
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">
              Email Administrator Utama
            </label>
            <input
              type="email"
              value={pengaturan.adminEmail}
              onChange={(e) => setPengaturan({ ...pengaturan, adminEmail: e.target.value })}
              className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
            />
            <p className="text-[12px] text-[var(--text-2)] mt-1">
              Untuk notifikasi server dan pemulihan sandi.
            </p>
          </div>
        </div>
      </section>

      {/* AKSES & NOTIFIKASI */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[var(--ui-line)] pb-3">
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              AKSES &amp; PENDAFTARAN
            </div>
            <h2 className="mt-0.5 font-bold text-[16px] text-[#15171C]">
              Kendali Akses Portal
            </h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-[#15171C] text-[14px]">Mode Pemeliharaan</p>
                <p className="text-[12px] text-[var(--text-2)] mt-0.5">
                  Kunci sistem sementara bagi non-admin.
                </p>
              </div>
              <ToggleSwitch
                active={pengaturan.maintenanceMode}
                onToggle={() => handleToggle("maintenanceMode")}
              />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-[#15171C] text-[14px]">
                  Buka Pengajuan Akun Baru
                </p>
                <p className="text-[12px] text-[var(--text-2)] mt-0.5">
                  Tampilkan atau sembunyikan pendaftaran di halaman login.
                </p>
              </div>
              <ToggleSwitch
                active={pengaturan.bukaPendaftaran}
                onToggle={() => handleToggle("bukaPendaftaran")}
              />
            </div>

            {pengaturan.bukaPendaftaran && (
              <div className="pt-3 border-t border-[var(--ui-line)]">
                <label className="block text-[13px] font-semibold mb-1.5">
                  Metode Verifikasi Akun Baru
                </label>
                <select
                  value={pengaturan.metodeVerifikasi}
                  onChange={(e) =>
                    setPengaturan({ ...pengaturan, metodeVerifikasi: e.target.value })
                  }
                  className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none"
                >
                  <option value="manual">Manual (ACC Admin via Dashboard)</option>
                  <option value="otp_email">Otomatis (Kode OTP 6 Angka via Email)</option>
                </select>
              </div>
            )}
          </div>
        </section>

        <section className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[var(--ui-line)] pb-3">
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              NOTIFIKASI
            </div>
            <h2 className="mt-0.5 font-bold text-[16px] text-[#15171C]">Notifikasi Sistem</h2>
          </div>

          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-[#15171C] text-[14px]">
                  Laporan Pengajuan Akun
                </p>
                <p className="text-[12px] text-[var(--text-2)] mt-0.5">
                  Kirim alert email saat ada pendaftar baru.
                </p>
              </div>
              <ToggleSwitch
                active={pengaturan.notifPengajuanBaru}
                onToggle={() => handleToggle("notifPengajuanBaru")}
              />
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-[#15171C] text-[14px]">
                  Peringatan Kuota Token
                </p>
                <p className="text-[12px] text-[var(--text-2)] mt-0.5">
                  Alert mendesak jika token LLM melewati 85%.
                </p>
              </div>
              <ToggleSwitch
                active={pengaturan.notifLimitToken}
                onToggle={() => handleToggle("notifLimitToken")}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
