"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  LogOut,
  FileCheck2,
  BookOpen,
  Settings,
  ChevronLeft,
  ChevronRight,
  UserCircle,
  BarChart4,
  BrainCircuit,
  Menu,
  X,
  Coins,
} from "lucide-react";

import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { WordmarkLjk } from "@/components/ljk";

export default function GuruLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMounted, setIsMounted] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [profil, setProfil] = useState({
    nama: "Memuat...",
    spesialisasi: "Pendidik",
    aiTokens: 0,
    fotoUrl: "",
  });

  const menuItems = [
    { name: "Beranda", icon: LayoutDashboard, path: "/dashboard/guru/beranda" },
    { name: "Kelas", icon: Users, path: "/dashboard/guru/kelas" },
    { name: "Asesmen", icon: BrainCircuit, path: "/dashboard/guru/asesmen" },
    { name: "Generator Modul", icon: BookOpen, path: "/dashboard/guru/generator" },
    { name: "Validasi Bahan Ajar", icon: FileCheck2, path: "/dashboard/guru/validasi" },
    { name: "Analisis Hasil", icon: BarChart4, path: "/dashboard/guru/analitik" },
    { name: "Asisten", icon: MessageSquare, path: "/dashboard/guru/chat" },
    { name: "Beli Token", icon: Coins, path: "/dashboard/guru/beli-token" },
    { name: "Profil", icon: UserCircle, path: "/dashboard/guru/profil" },
    { name: "Pengaturan", icon: Settings, path: "/dashboard/guru/pengaturan" },
  ];

  const bottomNavItems = [
    { name: "Beranda", icon: LayoutDashboard, path: "/dashboard/guru/beranda" },
    { name: "Kelas", icon: Users, path: "/dashboard/guru/kelas" },
    { name: "Bahan Ajar", icon: BookOpen, path: "/dashboard/guru/generator" },
    { name: "Asesmen", icon: BrainCircuit, path: "/dashboard/guru/asesmen" },
  ];

  const moreMenuItems = [
    { name: "Profil", icon: UserCircle, path: "/dashboard/guru/profil" },
    { name: "Asisten", icon: MessageSquare, path: "/dashboard/guru/chat" },
    { name: "Validasi Bahan Ajar", icon: FileCheck2, path: "/dashboard/guru/validasi" },
    { name: "Analisis Hasil", icon: BarChart4, path: "/dashboard/guru/analitik" },
    { name: "Beli Token", icon: Coins, path: "/dashboard/guru/beli-token" },
    { name: "Pengaturan", icon: Settings, path: "/dashboard/guru/pengaturan" },
  ];

  useEffect(() => {
    setIsMounted(true);
    const updateTime = () => setCurrentTime(new Date());
    updateTime();
    const timer = setInterval(updateTime, 1000);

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
      clearInterval(timer);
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

  const getInitials = (name: string) => {
    if (name === "Memuat...") return "...";
    const words = name.trim().split(" ");
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    if (words.length === 1 && words[0]) return words[0][0].toUpperCase();
    return "G";
  };

  const jam = currentTime
    .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .replace(/:/g, ".");
  const tanggal = currentTime.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="ljk-surface fixed inset-0 h-[100dvh] w-full overflow-hidden bg-[var(--paper)] flex">
      {/* SIDEBAR DESKTOP — selaras dengan Admin LJK */}
      <aside
        className={`hidden md:flex flex-col bg-[#15171C] text-[var(--paper)] transition-[width] duration-200 z-40 border-r border-white/10 relative shrink-0 ${
          isSidebarCollapsed ? "w-[72px]" : "md:w-[232px] lg:w-[252px]"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="absolute -right-3 top-[52px] bg-[#15171C] border border-white/20 text-[#B8BCC6] hover:text-white rounded-full w-6 h-6 flex items-center justify-center z-50 transition-colors"
          aria-label="Ciutkan atau lebarkan sidebar"
        >
          {isSidebarCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </button>

        <div
          className={`h-16 flex items-center border-b border-white/10 shrink-0 ${
            isSidebarCollapsed ? "justify-center px-2" : "justify-start px-5"
          }`}
        >
          <Link href="/dashboard/guru/beranda" className="overflow-hidden">
            {isSidebarCollapsed ? (
              <span className="font-ljk-sans font-extrabold text-[19px] text-[var(--paper)]">
                h<span className="text-[var(--ljk-ink)]">.</span>
              </span>
            ) : (
              <WordmarkLjk sublabel="GURU" gelap />
            )}
          </Link>
        </div>

        <nav className="flex-1 py-2.5 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar">
          {!isSidebarCollapsed && (
            <div className="font-ljk-mono text-[10px] font-semibold text-[#8A8F99] uppercase tracking-[0.16em] mb-1.5 px-5 truncate">
              MEJA KERJA GURU
            </div>
          )}
          {menuItems.map((item) => {
            const isActive = pathname === item.path || pathname.startsWith(item.path + "/");
            return (
              <Link key={item.name} href={item.path} title={isSidebarCollapsed ? item.name : ""}>
                <div
                  className={`flex items-center py-2 transition-colors text-[13px] border-l-[3px] ${
                    isActive
                      ? "bg-white/[0.08] text-white border-[var(--ljk-ink)] font-bold"
                      : "border-transparent text-[#B8BCC6] hover:bg-white/[0.04] hover:text-white font-medium"
                  } ${isSidebarCollapsed ? "justify-center px-2" : "justify-start gap-3 px-5"}`}
                >
                  <item.icon
                    size={17}
                    strokeWidth={2}
                    className={`shrink-0 ${isActive ? "text-[var(--ljk-line)]" : "text-[#8A8F99]"}`}
                  />
                  {!isSidebarCollapsed && <span className="truncate">{item.name}</span>}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={handleLogout}
            title={isSidebarCollapsed ? "Keluar Akun" : ""}
            className={`flex items-center text-[#B8BCC6] hover:bg-white/[0.06] hover:text-white w-full rounded-[8px] transition-colors text-[13px] font-medium ${
              isSidebarCollapsed ? "justify-center p-2" : "justify-start gap-3 px-4 py-2"
            }`}
          >
            <LogOut size={17} strokeWidth={2} className="shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Keluar Akun</span>}
          </button>
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative bg-[var(--paper)]">
        <header className="min-h-16 pt-safe bg-[var(--sheet)] border-b border-[var(--rule)] flex items-center justify-between px-4 md:px-6 shrink-0 z-30">
          <div className="flex items-center w-full md:w-auto py-2 md:py-0">
            <Link
              href="/dashboard/guru/beli-token"
              title="Beli token AI"
              className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] border border-[var(--rule)] bg-[var(--paper)] hover:border-[#15171C] text-[#15171C] font-ljk-mono text-[11px] font-semibold transition-colors"
            >
              <Coins size={13} className="text-[var(--ljk-ink)]" />
              <span>{profil.aiTokens.toLocaleString("id-ID")} TOKEN</span>
              <span className="text-[var(--link)]">+</span>
            </Link>

            <div className="md:hidden flex items-center justify-between w-full gap-2">
              <Link href="/dashboard/guru/beranda">
                <WordmarkLjk sublabel="GURU" />
              </Link>
              <Link
                href="/dashboard/guru/beli-token"
                className="inline-flex items-center gap-1.5 border border-[var(--rule)] bg-[var(--paper)] px-2.5 py-1 rounded-[6px] font-ljk-mono text-[11px] font-semibold text-[#15171C] shrink-0"
              >
                <Coins size={12} className="text-[var(--ljk-ink)]" />
                <span>{profil.aiTokens.toLocaleString("id-ID")}</span>
                <span className="text-[var(--link)]">+</span>
              </Link>
            </div>
          </div>

          <div className="hidden md:flex items-center justify-end gap-5">
            <div className="hidden lg:flex items-baseline gap-2.5 border-r border-[var(--rule)] pr-5">
              <span className="font-ljk-mono text-[14px] font-semibold text-[#15171C]">
                {isMounted ? jam : "--.--.--"}
              </span>
              <span className="font-ljk-mono text-[10.5px] uppercase tracking-[0.1em] text-[var(--muted)]">
                WIB · {isMounted ? tanggal : "—"}
              </span>
            </div>

            <Link
              href="/dashboard/guru/profil"
              className="flex items-center gap-3 hover:opacity-85 transition-opacity"
            >
              <div className="text-right leading-tight">
                <p className="font-bold text-[#15171C] text-[13.5px] truncate max-w-[160px]">
                  {profil.nama}
                </p>
                <p className="font-ljk-mono text-[10.5px] text-[var(--muted)] truncate max-w-[160px]">
                  {profil.spesialisasi}
                </p>
              </div>
              {profil.fotoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profil.fotoUrl}
                  alt={profil.nama}
                  className="w-9 h-9 rounded-[6px] object-cover border border-[var(--rule)]"
                />
              ) : (
                <div className="w-9 h-9 bg-[#15171C] text-[var(--paper)] rounded-[6px] flex items-center justify-center font-ljk-mono text-[12px] font-semibold">
                  {getInitials(profil.nama)}
                </div>
              )}
            </Link>
          </div>
        </header>

        <div className="admin-ljk-theme dashboard-scroll flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3.5 sm:p-5 md:p-6 bg-[var(--paper)]">
          {children}
        </div>

        {/* BOTTOM NAVIGATION MOBILE */}
        <nav className="md:hidden shrink-0 relative bg-[var(--sheet)] border-t border-[var(--rule)] z-40 flex items-stretch pb-safe">
          {bottomNavItems.map((item) => {
            const isActive = pathname === item.path || pathname.startsWith(item.path + "/");
            return (
              <Link
                key={item.name}
                href={item.path}
                className={`flex-1 min-w-0 flex flex-col justify-center items-center py-2 px-1 gap-1 border-t-2 transition-colors ${
                  isActive ? "border-[var(--ljk-ink)] text-[#15171C]" : "border-transparent text-[var(--muted)]"
                }`}
              >
                <item.icon size={18} strokeWidth={isActive ? 2.2 : 1.9} />
                <span className={`font-ljk-mono text-[10px] tracking-[0.02em] truncate ${isActive ? "font-bold text-[#15171C]" : "font-medium"}`}>
                  {item.name}
                </span>
              </Link>
            );
          })}
          {(() => {
            const isMoreActive = moreMenuItems.some((m) => pathname === m.path || pathname.startsWith(m.path + "/"));
            return (
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className={`flex-1 min-w-0 flex flex-col justify-center items-center py-2 px-1 gap-1 border-t-2 transition-colors ${
                  isMoreActive || isMobileMenuOpen ? "border-[var(--ljk-ink)] text-[#15171C]" : "border-transparent text-[var(--muted)]"
                }`}
                aria-label="Buka Menu Lanjutan"
              >
                <Menu size={18} strokeWidth={isMoreActive ? 2.2 : 1.9} />
                <span className={`font-ljk-mono text-[10px] tracking-[0.02em] ${isMoreActive ? "font-bold" : "font-medium"}`}>
                  Menu
                </span>
              </button>
            );
          })()}
        </nav>
      </main>

      {/* LACI MENU MOBILE */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="md:hidden fixed inset-0 z-50 bg-[var(--paper)] flex flex-col"
          >
            <div className="min-h-14 pt-safe flex items-center justify-between px-4 py-2 bg-[var(--sheet)] border-b border-[var(--rule)] shrink-0">
              <WordmarkLjk sublabel="GURU" />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-9 h-9 border border-[var(--rule)] bg-[var(--paper)] text-[#15171C] rounded-[6px] flex items-center justify-center"
                aria-label="Tutup Menu"
              >
                <X size={17} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar p-4 pb-safe space-y-4">
              <Link
                href="/dashboard/guru/profil"
                onClick={() => setIsMobileMenuOpen(false)}
                className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {profil.fotoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={profil.fotoUrl} alt={profil.nama} className="w-10 h-10 rounded-[6px] object-cover border border-[var(--rule)] shrink-0" />
                  ) : (
                    <div className="w-10 h-10 bg-[#15171C] text-[var(--paper)] rounded-[6px] flex items-center justify-center font-ljk-mono text-xs font-semibold shrink-0">
                      {getInitials(profil.nama)}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#15171C] truncate">{profil.nama}</p>
                    <p className="font-ljk-mono text-[10.5px] text-[var(--muted)] truncate">{profil.spesialisasi}</p>
                  </div>
                </div>
                <span className="font-ljk-mono text-[11px] text-[var(--muted)] shrink-0">Profil →</span>
              </Link>

              <div>
                <p className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted)] mb-2 px-1">
                  Menu Lainnya
                </p>
                <div className="divide-y divide-[var(--rule)] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-hidden">
                  {moreMenuItems.map((menu) => {
                    const isActive = pathname === menu.path || pathname.startsWith(menu.path + "/");
                    return (
                      <Link
                        key={menu.name}
                        href={menu.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-4 py-3 text-[13.5px] border-l-[3px] transition-colors ${
                          isActive
                            ? "border-[var(--ljk-ink)] font-bold text-[#15171C] bg-[var(--paper)]/70"
                            : "border-transparent text-[#15171C] active:bg-[var(--paper)]/50"
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <menu.icon size={17} strokeWidth={2} className={isActive ? "text-[var(--ljk-ink)] shrink-0" : "text-[var(--muted)] shrink-0"} />
                          <span className="truncate">{menu.name}</span>
                        </span>
                        <span className="font-ljk-mono text-[12px] text-[var(--muted)] shrink-0">→</span>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] rounded-[6px] border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)] font-bold text-[13.5px] inline-flex items-center justify-center gap-2"
              >
                <LogOut size={16} />
                <span>Keluar Akun</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
