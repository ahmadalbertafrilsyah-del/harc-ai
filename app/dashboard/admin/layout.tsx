"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  BrainCircuit,
  ClipboardCheck,
  Coins,
  Database,
  Home,
  MessageSquare,
  ScrollText,
  Settings,
  ShieldCheck,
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

const GRUP_MENU_ADMIN: AppNavGrup[] = [
  {
    judul: "Utama",
    items: [
      { nama: "Beranda", href: "/dashboard/admin/beranda", ikon: Home },
      { nama: "CBT", href: "/dashboard/admin/cbt", ikon: ClipboardCheck },
      { nama: "Pengguna", href: "/dashboard/admin/pengguna", ikon: Users },
    ],
  },
  {
    judul: "AI",
    items: [
      {
        nama: "Standar & Batasan",
        labelPendek: "Standar",
        href: "/dashboard/admin/korpus",
        ikon: ShieldCheck,
      },
      { nama: "Konfigurasi", href: "/dashboard/admin/konfigurasi-ai", ikon: BrainCircuit },
      { nama: "Monitoring", labelPendek: "Monitor", href: "/dashboard/admin/monitoring", ikon: Activity },
      {
        nama: "Pengaturan Asisten",
        labelPendek: "Asisten",
        href: "/dashboard/admin/pengaturan-bot",
        ikon: MessageSquare,
      },
    ],
  },
  {
    judul: "Sistem",
    items: [
      { nama: "Master Data", labelPendek: "Master", href: "/dashboard/admin/master-data", ikon: Database },
      { nama: "Token", href: "/dashboard/admin/token", ikon: Coins },
      { nama: "Log Aktivitas", labelPendek: "Log", href: "/dashboard/admin/logs", ikon: ScrollText },
      { nama: "Pengaturan", href: "/dashboard/admin/pengaturan", ikon: Settings },
    ],
  },
];

const NAV_BAWAH_ADMIN: AppNavItem[] = [
  { nama: "Beranda", href: "/dashboard/admin/beranda", ikon: Home },
  { nama: "CBT", href: "/dashboard/admin/cbt", ikon: ClipboardCheck },
  { nama: "Pengguna", href: "/dashboard/admin/pengguna", ikon: Users },
  { nama: "Monitor", href: "/dashboard/admin/monitoring", ikon: Activity },
];

const MENU_TAMBAHAN_ADMIN: AppNavItem[] = [
  { nama: "Standar & Batasan", href: "/dashboard/admin/korpus", ikon: ShieldCheck },
  { nama: "Konfigurasi AI", href: "/dashboard/admin/konfigurasi-ai", ikon: BrainCircuit },
  { nama: "Pengaturan Asisten", href: "/dashboard/admin/pengaturan-bot", ikon: MessageSquare },
  { nama: "Master Data", href: "/dashboard/admin/master-data", ikon: Database },
  { nama: "Token", href: "/dashboard/admin/token", ikon: Coins },
  { nama: "Log Aktivitas", href: "/dashboard/admin/logs", ikon: ScrollText },
];

const MENU_AKUN_ADMIN: AppAkunMenuItem[] = [
  { nama: "Pengaturan", href: "/dashboard/admin/pengaturan", ikon: Settings },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState({
    nama: "Memuat...",
    role: "Administrator",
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
                nama: data.nama || "Super Admin",
                role: "Administrator",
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
      sublabelPeran="Admin"
      berandaHref="/dashboard/admin/beranda"
      grupMenu={GRUP_MENU_ADMIN}
      navBawahHp={NAV_BAWAH_ADMIN}
      menuSheetTambahan={MENU_TAMBAHAN_ADMIN}
      menuAkun={MENU_AKUN_ADMIN}
      namaPengguna={profil.nama}
      keteranganPengguna={profil.role}
      onKeluar={handleLogout}
    >
      {children}
    </AppShell>
  );
}
