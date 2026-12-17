"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useCbtAuth } from "@/lib/useCbtAuth";
import { Brand, Card, Spinner } from "@/components/ui";

type Props = {
  children: ReactNode;
};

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
      <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft px-4">
        <Card padding="lg" className="w-full max-w-[380px] flex flex-col items-center gap-4 text-center">
          <Brand ukuran="sm" sublabel="CBT" />
          <Spinner label="Memeriksa sesi peserta..." />
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
