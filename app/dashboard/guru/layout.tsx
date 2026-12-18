"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart4,
  BookOpen,
  ClipboardList,
  Coins,
  FileCheck2,
  Home,
  MessageSquare,
  Settings,
  UserCircle,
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

const GRUP_MENU_GURU: AppNavGrup[] = [
  {
    judul: "Utama",
    items: [
      { nama: "Beranda", href: "/dashboard/guru/beranda", ikon: Home },
      { nama: "Kelas Saya", labelPendek: "Kelas", href: "/dashboard/guru/kelas", ikon: Users },
    ],
  },
  {
    judul: "Perangkat Ajar",
    items: [
      { nama: "Bahan Ajar", href: "/dashboard/guru/generator", ikon: BookOpen },
      {
        nama: "Koleksi & Validasi",
        labelPendek: "Koleksi",
        href: "/dashboard/guru/validasi",
        ikon: FileCheck2,
      },
      {
        nama: "Soal & Ujian",
        labelPendek: "Soal",
        href: "/dashboard/guru/asesmen",
        ikon: ClipboardList,
      },
    ],
  },
  {
    judul: "AI & Laporan",
    items: [
      { nama: "Asisten", href: "/dashboard/guru/chat", ikon: MessageSquare },
      {
        nama: "Nilai & Analisis",
        labelPendek: "Nilai",
        href: "/dashboard/guru/analitik",
        ikon: BarChart4,
      },
    ],
  },
  {
    judul: "Akun",
    items: [
      { nama: "Profil", href: "/dashboard/guru/profil", ikon: UserCircle },
      { nama: "Beli Token", labelPendek: "Token", href: "/dashboard/guru/beli-token", ikon: Coins },
      { nama: "Pengaturan", href: "/dashboard/guru/pengaturan", ikon: Settings },
    ],
  },
];

const NAV_BAWAH_GURU: AppNavItem[] = [
  { nama: "Beranda", href: "/dashboard/guru/beranda", ikon: Home },
  { nama: "Kelas", href: "/dashboard/guru/kelas", ikon: Users },
  { nama: "Bahan Ajar", href: "/dashboard/guru/generator", ikon: BookOpen },
  { nama: "Soal", href: "/dashboard/guru/asesmen", ikon: ClipboardList },
];

const MENU_TAMBAHAN_GURU: AppNavItem[] = [
  { nama: "Asisten", href: "/dashboard/guru/chat", ikon: MessageSquare },
  { nama: "Koleksi & Validasi", href: "/dashboard/guru/validasi", ikon: FileCheck2 },
  { nama: "Nilai & Analisis", href: "/dashboard/guru/analitik", ikon: BarChart4 },
];

const MENU_AKUN_GURU: AppAkunMenuItem[] = [
  { nama: "Profil", href: "/dashboard/guru/profil", ikon: UserCircle },
  { nama: "Beli Token", href: "/dashboard/guru/beli-token", ikon: Coins },
  { nama: "Pengaturan", href: "/dashboard/guru/pengaturan", ikon: Settings },
];

export default function GuruLayout({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState({
    nama: "Memuat...",
    spesialisasi: "Pendidik",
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
                nama: data.nama || "Guru Baru",
                spesialisasi: data.spesialisasi || "Pendidik",
                aiTokens: data.aiTokens || 0,
                fotoUrl: data.fotoUrl || "",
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
      sublabelPeran="Guru"
      berandaHref="/dashboard/guru/beranda"
      grupMenu={GRUP_MENU_GURU}
      navBawahHp={NAV_BAWAH_GURU}
      menuSheetTambahan={MENU_TAMBAHAN_GURU}
      menuAkun={MENU_AKUN_GURU}
      namaPengguna={profil.nama}
      keteranganPengguna={profil.spesialisasi}
      fotoUrl={profil.fotoUrl}
      tokenInfo={{
        jumlah: profil.aiTokens,
        label: "Token AI tersisa",
        href: "/dashboard/guru/beli-token",
      }}
      onKeluar={handleLogout}
    >
      {children}
    </AppShell>
  );
}
