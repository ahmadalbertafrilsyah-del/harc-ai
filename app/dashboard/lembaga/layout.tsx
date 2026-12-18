"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  GraduationCap,
  Home,
  Settings,
  Stamp,
  Users,
} from "lucide-react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import AppShell, {
  type AppAkunMenuItem,
  type AppNavGrup,
  type AppNavItem,
} from "@/components/layout/AppShell";

const GRUP_MENU_LEMBAGA: AppNavGrup[] = [
  {
    items: [
      { nama: "Beranda", href: "/dashboard/lembaga/beranda", ikon: Home },
      {
        nama: "Guru & Siswa",
        labelPendek: "Data",
        href: "/dashboard/lembaga/guru",
        ikon: Users,
        aktifPada: ["/dashboard/lembaga/siswa"],
      },
      {
        nama: "Bahan Ajar",
        href: "/dashboard/lembaga/bahan-ajar",
        ikon: BookOpen,
        aktifPada: ["/dashboard/lembaga/supervisi"],
      },
      {
        nama: "Asesmen",
        href: "/dashboard/lembaga/validasi-asesmen",
        ikon: FileSpreadsheet,
      },
      { nama: "Analitik", href: "/dashboard/lembaga/analitik", ikon: BarChart3 },
      {
        nama: "Pengaturan",
        href: "/dashboard/lembaga/pengaturan",
        ikon: Settings,
        aktifPada: ["/dashboard/lembaga/kop"],
      },
    ],
  },
];

const NAV_BAWAH_LEMBAGA: AppNavItem[] = [
  { nama: "Beranda", href: "/dashboard/lembaga/beranda", ikon: Home },
  {
    nama: "Data",
    href: "/dashboard/lembaga/guru",
    ikon: Users,
    aktifPada: ["/dashboard/lembaga/siswa"],
  },
  {
    nama: "Bahan Ajar",
    href: "/dashboard/lembaga/bahan-ajar",
    ikon: BookOpen,
    aktifPada: ["/dashboard/lembaga/supervisi"],
  },
  {
    nama: "Asesmen",
    href: "/dashboard/lembaga/validasi-asesmen",
    ikon: FileSpreadsheet,
  },
];

const MENU_TAMBAHAN_LEMBAGA: AppNavItem[] = [
  { nama: "Data Siswa", href: "/dashboard/lembaga/siswa", ikon: GraduationCap },
  { nama: "Supervisi E-Learning", href: "/dashboard/lembaga/supervisi", ikon: ClipboardCheck },
  { nama: "Analitik", href: "/dashboard/lembaga/analitik", ikon: BarChart3 },
];

const MENU_AKUN_LEMBAGA: AppAkunMenuItem[] = [
  { nama: "Kop Surat", href: "/dashboard/lembaga/kop", ikon: Stamp },
  { nama: "Pengaturan", href: "/dashboard/lembaga/pengaturan", ikon: Settings },
];

export default function LembagaLayout({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState({
    namaLembaga: "Memuat...",
    tipe: "Pengelola Lembaga",
  });

  useEffect(() => {
    let unsubProfil: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubProfil?.();
      unsubProfil = undefined;
      if (user) {
        unsubProfil = onSnapshot(
          doc(db, "users", user.uid),
          (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              setProfil({
                namaLembaga: data.namaInstansi || data.nama || "Lembaga Baru",
                tipe: "Pengelola Lembaga",
              });
            }
          },
          () => {}
        );
      }
    });

    return () => {
      unsubscribeAuth();
      unsubProfil?.();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      document.cookie = "userRole=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      window.location.href = "/login";
    } catch (error) {
      console.error("Gagal logout:", error);
    }
  };

  return (
    <AppShell
      sublabelPeran="Lembaga"
      berandaHref="/dashboard/lembaga/beranda"
      grupMenu={GRUP_MENU_LEMBAGA}
      navBawahHp={NAV_BAWAH_LEMBAGA}
      menuSheetTambahan={MENU_TAMBAHAN_LEMBAGA}
      menuAkun={MENU_AKUN_LEMBAGA}
      namaPengguna={profil.namaLembaga}
      keteranganPengguna={profil.tipe}
      onKeluar={handleLogout}
    >
      {children}
    </AppShell>
  );
}
