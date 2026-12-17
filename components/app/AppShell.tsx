"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Coins,
  LogOut,
  UserCircle,
  type LucideIcon,
} from "lucide-react";
import { Brand, Sheet } from "@/components/ui";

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
    <div className="fixed inset-0 h-[100dvh] w-full overflow-hidden bg-bg-soft text-ink flex">
      {/* ================================================================
          SIDEBAR LAPTOP (≥ 1024px) — Putih 248px
      ================================================================ */}
      <aside className="hidden lg:flex lg:w-[248px] shrink-0 flex-col bg-bg border-r border-line z-30">
        <div className="h-[72px] px-5 border-b border-line flex items-center shrink-0">
          <Link href={berandaHref} className="ui-focus rounded-[10px]">
            <Brand ukuran="sm" sublabel={sublabelPeran} />
          </Link>
        </div>

        <nav
          aria-label={`Menu ${sublabelPeran}`}
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5 no-scrollbar"
        >
          {grupMenu.map((grup, gi) => (
            <div key={grup.judul || gi} className="space-y-1">
              {grup.judul && (
                <div className="px-3 pb-1 text-[13px] font-bold text-text-2">
                  {grup.judul}
                </div>
              )}
              {grup.items.map((item) => {
                const aktif = cekAktif(pathname, item);
                const Ikon = item.ikon;
                return (
                  <Link
                    key={item.href + item.nama}
                    href={item.href}
                    className={`min-h-[48px] px-3.5 rounded-[12px] flex items-center gap-3 text-[15.5px] transition-colors ui-focus ${
                      aktif
                        ? "bg-mint text-brand font-extrabold"
                        : "text-ink hover:bg-bg-soft font-semibold"
                    }`}
                  >
                    <Ikon
                      size={21}
                      strokeWidth={2.2}
                      className={`shrink-0 ${aktif ? "text-brand" : "text-text-2"}`}
                    />
                    <span className="truncate">{item.nama}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bagian bawah sidebar: Kartu Token AI + Akun */}
        <div className="p-3 border-t border-line space-y-2.5 shrink-0">
          {tokenInfo && (
            <div className="rounded-[14px] bg-gold-soft px-3.5 py-3 text-gold-ink">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold">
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
          )}

          <button
            type="button"
            onClick={() => setSheetAkunBuka(true)}
            className="w-full min-h-[54px] px-2.5 py-2 rounded-[12px] hover:bg-bg-soft flex items-center gap-3 text-left transition-colors ui-focus cursor-pointer"
          >
            {renderAvatar("w-10 h-10 text-[14px]")}
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[15px] font-extrabold text-ink truncate">
                {namaPengguna}
              </div>
              <div className="text-[13px] font-semibold text-text-2 truncate mt-0.5">
                {keteranganPengguna}
              </div>
            </div>
            <ChevronRight size={18} strokeWidth={2.2} className="text-text-2 shrink-0" />
          </button>
        </div>
      </aside>

      {/* ================================================================
          REL KIRI TABLET (768px – 1023px) — Lebar 96px
      ================================================================ */}
      <aside className="hidden md:flex lg:hidden w-[96px] shrink-0 flex-col bg-bg border-r border-line z-30">
        <div className="h-[72px] border-b border-line flex items-center justify-center shrink-0">
          <Link
            href={berandaHref}
            aria-label={`Beranda ${sublabelPeran}`}
            className="ui-focus rounded-[10px] p-1"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-mark.png"
              alt="HARC-AI"
              onError={(e) => {
                const el = e.currentTarget;
                if (!el.src.endsWith("/logo.png")) el.src = "/logo.png";
              }}
              className="h-[34px] w-auto object-contain"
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
                className={`min-h-[60px] px-1.5 py-2 rounded-[12px] flex flex-col items-center justify-center gap-1 text-center transition-colors ui-focus ${
                  aktif
                    ? "bg-mint text-brand font-extrabold"
                    : "text-text-2 hover:bg-bg-soft hover:text-ink font-semibold"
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

        <div className="p-2 border-t border-line shrink-0 flex justify-center">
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
        {/* Header Atas — Tampil di HP & Tablet (< lg) */}
        <header className="lg:hidden min-h-[64px] pt-safe bg-bg border-b border-line px-4 md:px-6 flex items-center justify-between gap-2 shrink-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href={berandaHref} className="md:hidden ui-focus rounded-[10px] shrink-0">
              <Brand ukuran="sm" />
            </Link>
            <div className="hidden md:block min-w-0">
              <div className="text-[19px] font-extrabold text-ink truncate">
                {menuAktifSaatIni?.nama || sublabelPeran}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tokenInfo && (
              <Link
                href={tokenInfo.href || berandaHref}
                className="min-h-[38px] px-2.5 sm:px-3 rounded-full bg-gold-soft text-gold-ink font-extrabold text-[13px] sm:text-[14px] tabular-angka inline-flex items-center gap-1.5 ui-focus"
              >
                <Coins size={16} strokeWidth={2.2} className="text-gold shrink-0" />
                <span>{tokenInfo.jumlah.toLocaleString("id-ID")}</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setSheetAkunBuka(true)}
              aria-label="Buka menu akun"
              className="min-w-[44px] min-h-[44px] rounded-full inline-flex items-center justify-center ui-focus cursor-pointer"
            >
              {renderAvatar("w-9 h-9 sm:w-10 sm:h-10 text-[13px]")}
            </button>
          </div>
        </header>

        {/* Konten Scrollable */}
        <div className="dashboard-scroll flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-4 pb-[calc(84px+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-6 md:pb-6 lg:p-8 bg-bg-soft">
          {children}
        </div>

        {/* NAV BAWAH HP (< 768px) — 5 Item: 4 Menu + Akun (selalu menempel di bawah layar) */}
        <nav
          aria-label="Navigasi bawah"
          className="md:hidden fixed bottom-0 inset-x-0 bg-bg border-t border-line shadow-[0_-2px_10px_rgba(17,24,39,0.06)] z-40 grid grid-cols-5 pb-safe"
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
              <div className="rounded-[16px] border border-line bg-bg divide-y divide-line overflow-hidden">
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
              <div className="rounded-[16px] border border-line bg-bg divide-y divide-line overflow-hidden">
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
    </div>
  );
}
