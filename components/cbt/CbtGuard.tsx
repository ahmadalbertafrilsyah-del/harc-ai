"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useCbtAuth } from "@/lib/useCbtAuth";

type Props = {
  children: ReactNode;
};

/**
 * Penjaga halaman peserta CBT (/cbt/beranda, /cbt/kelas/*, /cbt/ujian/*, /cbt/hasil/*).
 * Mengarahkan ke /cbt jika belum masuk atau akun bukan peserta CBT aktif.
 */
export default function CbtGuard({ children }: Props) {
  const { loading, user, profil, keluar } = useCbtAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/cbt");
      return;
    }
    if (!profil || profil.aktif === false) {
      void keluar().finally(() => {
        router.replace("/cbt?status=nonaktif");
      });
    }
  }, [loading, user, profil, keluar, router]);

  if (loading || !user || !profil || profil.aktif === false) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--paper)] px-6">
        <div className="w-full max-w-sm border border-[var(--rule)] bg-[var(--sheet)] rounded-[6px] p-6">
          <div className="font-ljk-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ljk-ink)] mb-3">
            HARC.AI · CBT
          </div>
          <div className="h-4 w-44 bg-[var(--rule)]/70 rounded-[4px] animate-pulse mb-2.5" />
          <div className="h-3 w-64 bg-[var(--rule)]/50 rounded-[4px] animate-pulse" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
