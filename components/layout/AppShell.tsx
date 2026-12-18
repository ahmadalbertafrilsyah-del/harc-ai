"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Coins,
  LogOut,
  PanelLeftClose,
  Search,
  PanelLeftOpen,
  UserCircle,
  type LucideIcon,
} from "lucide-react";
import { Brand, Sheet } from "@/components/ui";
import { SlotHeaderContext } from "./SlotHeader";
import PaletPerintah, { type ItemPalet } from "./PaletPerintah";

const KUNCI_SIDEBAR = "harc-sidebar-terbuka";

export type AppNavItem = {
  nama: string;
  labelPendek?: string;
  href: string;
  ikon: LucideIcon;
  aktifPada?: string[];
};

export type AppNavGrup = {
  judul?: string;
  items: AppNavItem[];
};

export type AppTokenInfo = {
  jumlah: number;
  label?: string;
  href?: string;
};

export type AppAkunMenuItem = {
  nama: string;
  href: string;
  ikon: LucideIcon;
};

export type AppShellProps = {
  sublabelPeran: string;
  berandaHref: string;
  grupMenu: AppNavGrup[];
  navBawahHp: AppNavItem[];
  menuSheetTambahan?: AppNavItem[];
  menuAkun?: AppAkunMenuItem[];
  namaPengguna: string;
  keteranganPengguna: string;
  fotoUrl?: string;
  tokenInfo?: AppTokenInfo;
  onKeluar: () => void | Promise<void>;
  children: ReactNode;
};

function ambilInisial(nama: string): string {
  const bersih = String(nama || "").trim();
  if (!bersih || bersih === "Memuat...") return "··";
  const kata = bersih.split(/\s+/);
  if (kata.length >= 2) return (kata[0][0] + kata[1][0]).toUpperCase();
  return bersih.slice(0, 2).toUpperCase();
}

function cekAktif(pathname: string, item: AppNavItem): boolean {
  if (pathname === item.href || pathname.startsWith(item.href + "/")) return true;
  if (item.aktifPada?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
  return false;
}

export default function AppShell({
  sublabelPeran,
  berandaHref,
  grupMenu,
  navBawahHp,
  menuSheetTambahan = [],
  menuAkun = [],
  namaPengguna,
  keteranganPengguna,
  fotoUrl,
  tokenInfo,
  onKeluar,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [sheetAkunBuka, setSheetAkunBuka] = useState(false);
  const [sidebarTerbuka, setSidebarTerbuka] = useState(true);
  const [elJudul, setElJudul] = useState<HTMLElement | null>(null);
  const [elAksi, setElAksi] = useState<HTMLElement | null>(null);
  const [jumlahJudulKustom, setJumlahJudulKustom] = useState(0);

  useEffect(() => {
    try {
      if (localStorage.getItem(KUNCI_SIDEBAR) === "0") setSidebarTerbuka(false);
    } catch {
      /* abaikan */
    }
  }, []);

  const toggleSidebar = () => {
    setSidebarTerbuka((v) => {
      try {
        localStorage.setItem(KUNCI_SIDEBAR, v ? "0" : "1");
      } catch {
        /* abaikan */
      }
      return !v;
    });
  };

  const [paletBuka, setPaletBuka] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletBuka((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const itemPalet = useMemo<ItemPalet[]>(() => {
    const hasil: ItemPalet[] = [];
    const sudah = new Set<string>();
    const tambah = (nama: string, href: string, ikon: ItemPalet["ikon"], grup: string) => {
      if (sudah.has(href)) return;
      sudah.add(href);
      hasil.push({ nama, href, ikon, grup });
    };
    grupMenu.forEach((g) => g.items.forEach((i) => tambah(i.nama, i.href, i.ikon, g.judul || "Menu")));
    menuSheetTambahan.forEach((i) => tambah(i.nama, i.href, i.ikon, "Menu lainnya"));
    menuAkun.forEach((i) => tambah(i.nama, i.href, i.ikon, "Akun"));
    return hasil;
  }, [grupMenu, menuSheetTambahan, menuAkun]);

  const daftar = useCallback(() => {
    setJumlahJudulKustom((n) => n + 1);
    return () => setJumlahJudulKustom((n) => n - 1);
  }, []);
  const slotHeader = useMemo(() => ({ elJudul, elAksi, daftar }), [elJudul, elAksi, daftar]);

  const semuaMenu = grupMenu.flatMap((g) => g.items);
  const menuAktifSaatIni =
    semuaMenu.find((m) => cekAktif(pathname, m)) ||
    menuSheetTambahan.find((m) => cekAktif(pathname, m)) ||
    menuAkun.find((m) => pathname === m.href || pathname.startsWith(m.href + "/"));

  const inisial = ambilInisial(namaPengguna);

  const renderAvatar = (ukuran = "w-10 h-10 text-[14px]") =>
    fotoUrl ? (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={fotoUrl}
        alt={namaPengguna}
        className={`${ukuran} rounded-full object-cover border border-line shrink-0`}
      />
    ) : (
      <span
        className={`${ukuran} rounded-full bg-mint text-brand font-extrabold inline-flex items-center justify-center shrink-0`}
      >
        {inisial}
      </span>
    );

  return (
    <SlotHeaderContext.Provider value={slotHeader}>
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-bg-soft text-ink flex">
      {/* ================================================================
          SIDEBAR LAPTOP (≥ 1024px) — Putih 248px
      ================================================================ */}
      <aside
        className={`hidden lg:block shrink-0 z-30 m-3 mr-0 transition-[width] duration-300 ease-out ${
          sidebarTerbuka ? "w-[256px]" : "w-[76px]"
        }`}
      >
        <div className="w-full h-full flex flex-col bg-bg rounded-[26px] border border-line/80 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_16px_40px_-20px_rgba(16,40,28,0.2)] overflow-hidden">
        <div className={`h-[72px] flex items-center shrink-0 ${sidebarTerbuka ? "px-5" : "justify-center"}`}>
          <Link href={berandaHref} aria-label={`Beranda ${sublabelPeran}`} className="ui-focus rounded-[10px] min-w-0">
            {sidebarTerbuka ? (
              <Brand ukuran="sm" />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src="/logo.png" alt="HARC-AI" className="w-[48px] h-[30px] object-cover" />
            )}
          </Link>
        </div>

        <nav
          aria-label={`Menu ${sublabelPeran}`}
          className={`flex-1 overflow-y-auto overflow-x-hidden py-4 no-scrollbar ${sidebarTerbuka ? "px-3 space-y-5" : "px-2.5 space-y-3"}`}
        >
          {grupMenu.map((grup, gi) => (
            <div key={grup.judul || gi} className="space-y-1">
              {grup.judul &&
                (sidebarTerbuka ? (
                  <div className="px-3 pb-1 text-[11.5px] font-extrabold uppercase tracking-[0.08em] text-text-2/80 whitespace-nowrap">
                    {grup.judul}
                  </div>
                ) : (
                  gi > 0 && <div aria-hidden="true" className="mx-3 mb-2 border-t border-line" />
                ))}
              {grup.items.map((item) => {
                const aktif = cekAktif(pathname, item);
                const Ikon = item.ikon;
                return (
                  <Link
                    key={item.href + item.nama}
                    href={item.href}
                    title={sidebarTerbuka ? undefined : item.nama}
                    aria-label={item.nama}
                    className={`group relative min-h-[46px] rounded-[14px] flex items-center gap-3 text-[15.5px] transition-colors ui-focus ${
                      sidebarTerbuka ? "px-3.5" : "justify-center"
                    } ${
                      aktif
                        ? "bg-primary text-white font-extrabold shadow-[0_8px_18px_-10px_rgba(43,122,75,0.8)]"
                        : "text-ink hover:bg-mint/70 font-semibold"
                    }`}
                  >
                    <Ikon
                      size={21}
                      strokeWidth={2.2}
                      className={`shrink-0 ${aktif ? "text-white" : "text-text-2"}`}
                    />
                    {sidebarTerbuka && <span className="truncate whitespace-nowrap">{item.nama}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bagian bawah sidebar: Kartu Token AI + Akun */}
        <div className={`shrink-0 space-y-2.5 ${sidebarTerbuka ? "p-3" : "p-2.5"}`}>
          {tokenInfo &&
            (sidebarTerbuka ? (
              <div className="rounded-[18px] bg-gradient-to-br from-gold-soft to-[#F6E3B4] px-3.5 py-3 text-gold-ink">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold whitespace-nowrap">
                    {tokenInfo.label || "Token AI tersisa"}
                  </span>
                  <Coins size={18} strokeWidth={2.2} className="text-gold shrink-0" />
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <span className="tabular-angka text-[24px] font-extrabold leading-none text-gold-ink">
                    {tokenInfo.jumlah.toLocaleString("id-ID")}
                  </span>
                  {tokenInfo.href && (
                    <Link
                      href={tokenInfo.href}
                      className="text-[14px] font-extrabold text-brand hover:underline underline-offset-4"
                    >
                      Isi ulang
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <Link
                href={tokenInfo.href || berandaHref}
                title={`${tokenInfo.label || "Token AI tersisa"}: ${tokenInfo.jumlah.toLocaleString("id-ID")}`}
                className="min-h-[46px] rounded-[14px] bg-gold-soft text-gold-ink flex items-center justify-center ui-focus"
              >
                <Coins size={20} strokeWidth={2.2} className="text-gold" />
              </Link>
            ))}

          <button
            type="button"
            onClick={() => setSheetAkunBuka(true)}
            title={sidebarTerbuka ? undefined : namaPengguna}
            aria-label="Menu akun"
            className={`w-full min-h-[54px] rounded-[16px] bg-bg-soft hover:bg-mint flex items-center gap-3 text-left transition-colors ui-focus cursor-pointer ${
              sidebarTerbuka ? "px-2.5 py-2" : "justify-center py-2"
            }`}
          >
            {renderAvatar("w-10 h-10 text-[14px]")}
            {sidebarTerbuka && (
              <>
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="text-[15px] font-extrabold text-ink truncate">{namaPengguna}</div>
                  <div className="text-[13px] font-semibold text-text-2 truncate mt-0.5">
                    {keteranganPengguna}
                  </div>
                </div>
                <ChevronRight size={18} strokeWidth={2.2} className="text-text-2 shrink-0" />
              </>
            )}
          </button>
        </div>
        </div>
      </aside>

      {/* ================================================================
          REL KIRI TABLET (768px – 1023px) — Lebar 96px
      ================================================================ */}
      <aside className="hidden md:flex lg:hidden w-[88px] shrink-0 flex-col bg-bg rounded-[24px] border border-line/80 shadow-[0_16px_40px_-20px_rgba(16,40,28,0.2)] m-2.5 mr-0 z-30 overflow-hidden">
        <div className="h-[72px] flex items-center justify-center shrink-0">
          <Link
            href={berandaHref}
            aria-label={`Beranda ${sublabelPeran}`}
            className="ui-focus rounded-[10px] p-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="HARC-AI"
              className="w-[56px] h-[34px] object-cover"
            />
          </Link>
        </div>

        <nav
          aria-label={`Menu tablet ${sublabelPeran}`}
          className="flex-1 overflow-y-auto py-3 px-2 space-y-1.5 no-scrollbar"
        >
          {semuaMenu.map((item) => {
            const aktif = cekAktif(pathname, item);
            const Ikon = item.ikon;
            return (
              <Link
                key={item.href + item.nama}
                href={item.href}
                className={`min-h-[60px] px-1.5 py-2 rounded-[16px] flex flex-col items-center justify-center gap-1 text-center transition-colors ui-focus ${
                  aktif
                    ? "bg-primary text-white font-extrabold shadow-[0_8px_18px_-10px_rgba(43,122,75,0.8)]"
                    : "text-text-2 hover:bg-mint/70 hover:text-ink font-semibold"
                }`}
              >
                <Ikon size={24} strokeWidth={2.2} className="shrink-0" />
                <span className="text-[12px] leading-tight line-clamp-2">
                  {item.labelPendek || item.nama}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="p-2 shrink-0 flex justify-center">
          <button
            type="button"
            onClick={() => setSheetAkunBuka(true)}
            aria-label="Menu akun"
            className="w-full min-h-[54px] rounded-[12px] hover:bg-bg-soft flex flex-col items-center justify-center gap-1 text-text-2 hover:text-ink ui-focus cursor-pointer"
          >
            {renderAvatar("w-8 h-8 text-[12px]")}
            <span className="text-[12px] font-bold">Akun</span>
          </button>
        </div>
      </aside>

      {/* ================================================================
          AREA KONTEN UTAMA
      ================================================================ */}
      <div className="relative flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Header Atas — semua ukuran layar */}
        <header className="min-h-[60px] lg:min-h-[76px] pt-safe bg-bg-soft/80 backdrop-blur-md border-b border-line/70 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3 shrink-0 z-20">
          <div className="flex items-center gap-2.5 lg:gap-3 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarTerbuka ? "Sembunyikan sidebar" : "Tampilkan sidebar"}
              aria-expanded={sidebarTerbuka}
              className="hidden lg:inline-flex min-w-[42px] min-h-[42px] rounded-[12px] border border-line/80 bg-bg items-center justify-center text-text-2 hover:text-brand hover:border-primary/50 transition-colors ui-focus cursor-pointer shrink-0"
            >
              {sidebarTerbuka ? (
                <PanelLeftClose size={20} strokeWidth={2.1} />
              ) : (
                <PanelLeftOpen size={20} strokeWidth={2.1} />
              )}
            </button>

            <Link
              href={berandaHref}
              aria-label={`Beranda ${sublabelPeran}`}
              className={`md:hidden ui-focus rounded-[10px] shrink-0 ${jumlahJudulKustom > 0 ? "" : "hidden"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.png" alt="HARC-AI" className="w-[44px] h-[28px] object-cover" />
            </Link>

            {jumlahJudulKustom === 0 && (
              <>
                <Link href={berandaHref} className="md:hidden ui-focus rounded-[10px] min-w-0 max-w-full">
                  <Brand ukuran="sm" />
                </Link>
                <div className="hidden md:block min-w-0 text-[19px] lg:text-[22px] font-extrabold text-ink tracking-[-0.02em] truncate">
                  {menuAktifSaatIni?.nama || sublabelPeran}
                </div>
              </>
            )}
            <div ref={setElJudul} className="min-w-0 flex-1" />
          </div>

          <div className="flex items-center gap-2 lg:gap-2.5 shrink-0">
            <div ref={setElAksi} className="hidden md:flex items-center gap-2.5" />

            <button
              type="button"
              onClick={() => setPaletBuka(true)}
              aria-label="Cari menu (Ctrl+K)"
              className="min-w-[42px] min-h-[42px] lg:px-3 rounded-[12px] border border-line/80 bg-bg inline-flex items-center justify-center gap-2 text-text-2 hover:text-brand hover:border-primary/50 transition-colors ui-focus cursor-pointer"
            >
              <Search size={18} strokeWidth={2.2} />
              <span className="hidden xl:inline text-[14px] font-semibold">Cari</span>
              <kbd className="hidden lg:inline-flex items-center rounded-[7px] border border-line bg-bg-soft px-1.5 py-0.5 text-[11.5px] font-bold text-text-2">
                Ctrl K
              </kbd>
            </button>

            {tokenInfo && (
              <Link
                href={tokenInfo.href || berandaHref}
                className={`min-h-[38px] px-2.5 sm:px-3 rounded-full bg-gold-soft text-gold-ink font-extrabold text-[13px] sm:text-[14px] tabular-angka items-center gap-1.5 ui-focus ${
                  "inline-flex lg:hidden"
                }`}
              >
                <Coins size={16} strokeWidth={2.2} className="text-gold shrink-0" />
                <span>{tokenInfo.jumlah.toLocaleString("id-ID")}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSheetAkunBuka(true)}
              aria-label="Buka menu akun"
              className={`min-w-[44px] min-h-[44px] rounded-full items-center justify-center ui-focus cursor-pointer ${
                "inline-flex lg:hidden"
              }`}
            >
              {renderAvatar("w-9 h-9 sm:w-10 sm:h-10 text-[13px]")}
            </button>
          </div>
        </header>

        {/* Konten Scrollable */}
        <div className="dashboard-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-4 pb-[calc(96px+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-6 md:pb-6 lg:p-8 bg-bg-soft">
          {children}
        </div>

        {/* NAV BAWAH HP (< 768px) — 5 Item: 4 Menu + Akun (selalu menempel di bawah layar) */}
        <nav
          aria-label="Navigasi bawah"
          className="md:hidden fixed bottom-2.5 inset-x-3 rounded-[24px] bg-bg/90 backdrop-blur-md border border-line/80 shadow-[0_16px_40px_-12px_rgba(16,40,28,0.35)] z-40 grid grid-cols-5 overflow-hidden"
        >
          {navBawahHp.slice(0, 4).map((item) => {
            const aktif = cekAktif(pathname, item);
            const Ikon = item.ikon;
            return (
              <Link
                key={item.href + item.nama}
                href={item.href}
                className={`min-h-[60px] py-2 px-1 flex flex-col items-center justify-center gap-1 transition-colors ui-focus relative ${
                  aktif ? "text-brand font-extrabold" : "text-text-2 font-semibold"
                }`}
              >
                {aktif && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-primary"
                  />
                )}
                <Ikon size={22} strokeWidth={aktif ? 2.4 : 2} />
                <span className="text-[11px] leading-none truncate max-w-full">
                  {item.labelPendek || item.nama}
                </span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSheetAkunBuka(true)}
            className={`min-h-[60px] py-2 px-1 flex flex-col items-center justify-center gap-1 transition-colors ui-focus cursor-pointer relative ${
              sheetAkunBuka ? "text-brand font-extrabold" : "text-text-2 font-semibold"
            }`}
          >
            {sheetAkunBuka && (
              <span
                aria-hidden="true"
                className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-primary"
              />
            )}
            <UserCircle size={22} strokeWidth={sheetAkunBuka ? 2.4 : 2} />
            <span className="text-[11px] leading-none">Akun</span>
          </button>
        </nav>
      </div>

      {/* SHEET AKUN & MENU LAINNYA */}
      <Sheet
        terbuka={sheetAkunBuka}
        onTutup={() => setSheetAkunBuka(false)}
        judul="Akun & Menu"
      >
        <div className="space-y-5">
          {/* Kartu Profil Singkat */}
          <div className="rounded-[16px] border border-line bg-bg-soft p-4 flex items-center gap-3.5">
            {renderAvatar("w-12 h-12 text-[15px]")}
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-extrabold text-ink truncate">
                {namaPengguna}
              </div>
              <div className="text-[14px] text-text-2 truncate">{keteranganPengguna}</div>
            </div>
          </div>

          {tokenInfo && (
            <div className="rounded-[16px] bg-gold-soft px-4 py-3.5 text-gold-ink flex items-center justify-between gap-3">
              <div>
                <div className="text-[13px] font-bold">
                  {tokenInfo.label || "Token AI tersisa"}
                </div>
                <div className="tabular-angka text-[24px] font-extrabold leading-tight">
                  {tokenInfo.jumlah.toLocaleString("id-ID")}
                </div>
              </div>
              {tokenInfo.href && (
                <Link
                  href={tokenInfo.href}
                  onClick={() => setSheetAkunBuka(false)}
                  className="min-h-[44px] px-4 rounded-[12px] bg-primary text-white font-extrabold text-[14px] inline-flex items-center"
                >
                  Isi ulang
                </Link>
              )}
            </div>
          )}

          {/* Menu Tambahan (di luar nav bawah HP) */}
          {menuSheetTambahan.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[14px] font-bold text-text-2 px-1">Menu lainnya</div>
              <div className="rounded-[22px] border border-line/80 bg-bg divide-y divide-line overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
                {menuSheetTambahan.map((item) => {
                  const aktif = cekAktif(pathname, item);
                  const Ikon = item.ikon;
                  return (
                    <Link
                      key={item.href + item.nama}
                      href={item.href}
                      onClick={() => setSheetAkunBuka(false)}
                      className={`min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-[16px] transition-colors ${
                        aktif
                          ? "bg-mint text-brand font-extrabold"
                          : "text-ink hover:bg-bg-soft font-semibold"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Ikon size={21} strokeWidth={2.2} className="shrink-0" />
                        <span className="truncate">{item.nama}</span>
                      </span>
                      <ChevronRight size={18} strokeWidth={2.2} className="text-text-2 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          {/* Menu Akun (Profil, Beli Token, Pengaturan) */}
          {menuAkun.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[14px] font-bold text-text-2 px-1">Pengaturan akun</div>
              <div className="rounded-[22px] border border-line/80 bg-bg divide-y divide-line overflow-hidden shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
                {menuAkun.map((item) => {
                  const Ikon = item.ikon;
                  return (
                    <Link
                      key={item.href + item.nama}
                      href={item.href}
                      onClick={() => setSheetAkunBuka(false)}
                      className="min-h-[52px] px-4 py-3 flex items-center justify-between gap-3 text-[16px] font-semibold text-ink hover:bg-bg-soft transition-colors"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Ikon size={21} strokeWidth={2.2} className="text-text-2 shrink-0" />
                        <span className="truncate">{item.nama}</span>
                      </span>
                      <ChevronRight size={18} strokeWidth={2.2} className="text-text-2 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setSheetAkunBuka(false);
              void onKeluar();
            }}
            className="w-full min-h-[50px] rounded-[12px] bg-danger-bg text-danger font-extrabold text-[16px] inline-flex items-center justify-center gap-2.5 hover:opacity-90 transition-opacity ui-focus cursor-pointer"
          >
            <LogOut size={20} strokeWidth={2.2} />
            <span>Keluar</span>
          </button>
        </div>
      </Sheet>
      <PaletPerintah terbuka={paletBuka} onTutup={() => setPaletBuka(false)} items={itemPalet} />
    </div>
    </SlotHeaderContext.Provider>
  );
}
