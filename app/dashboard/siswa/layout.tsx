"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart,
  BookOpen,
  Coins,
  Home,
  MessageCircle,
  Settings,
  Trophy,
} from "lucide-react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import AppShell, {
  type AppAkunMenuItem,
  type AppNavGrup,
  type AppNavItem,
} from "@/components/layout/AppShell";

const GRUP_MENU_SISWA: AppNavGrup[] = [
  {
    items: [
      { nama: "Beranda", href: "/dashboard/siswa/beranda", ikon: Home },
      { nama: "Kelas", href: "/dashboard/siswa/ruang-kelas", ikon: BookOpen },
      { nama: "Latihan", href: "/dashboard/siswa/latihan", ikon: Trophy },
      { nama: "Asisten", href: "/dashboard/siswa/asisten", ikon: MessageCircle },
      { nama: "Raport", href: "/dashboard/siswa/raport", ikon: BarChart },
    ],
  },
];

const NAV_BAWAH_SISWA: AppNavItem[] = [
  { nama: "Beranda", href: "/dashboard/siswa/beranda", ikon: Home },
  { nama: "Kelas", href: "/dashboard/siswa/ruang-kelas", ikon: BookOpen },
  { nama: "Latihan", href: "/dashboard/siswa/latihan", ikon: Trophy },
  { nama: "Asisten", href: "/dashboard/siswa/asisten", ikon: MessageCircle },
];

const MENU_TAMBAHAN_SISWA: AppNavItem[] = [
  { nama: "Raport", href: "/dashboard/siswa/raport", ikon: BarChart },
];

const MENU_AKUN_SISWA: AppAkunMenuItem[] = [
  { nama: "Beli Token", href: "/dashboard/siswa/beli-token", ikon: Coins },
  { nama: "Pengaturan", href: "/dashboard/siswa/pengaturan", ikon: Settings },
];

export default function SiswaLayout({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState({
    namaLengkap: "Memuat...",
    kelas: "Siswa",
    aiTokens: 0,
    fotoUrl: "",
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
                namaLengkap: data.nama || "Pelajar",
                kelas: data.kelas || "Kelas Belum Diatur",
                aiTokens: data.aiTokens || 0,
                fotoUrl: data.fotoUrl || "",
              });
            }
          },
          () => {}
        );
      } else {
        window.location.href = "/login";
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
      sublabelPeran="Siswa"
      berandaHref="/dashboard/siswa/beranda"
      grupMenu={GRUP_MENU_SISWA}
      navBawahHp={NAV_BAWAH_SISWA}
      menuSheetTambahan={MENU_TAMBAHAN_SISWA}
      menuAkun={MENU_AKUN_SISWA}
      namaPengguna={profil.namaLengkap}
      keteranganPengguna={profil.kelas}
      fotoUrl={profil.fotoUrl}
      tokenInfo={{
        jumlah: profil.aiTokens,
        label: "Token AI tersisa",
        href: "/dashboard/siswa/beli-token",
      }}
      onKeluar={handleLogout}
    >
      {children}
    </AppShell>
  );
}
