"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import LayarUjian, { type DataSesiUjian } from "@/components/cbt/LayarUjian";
import { Brand, Button, Card, Spinner } from "@/components/ui";

function HalamanUjianInner() {
  const params = useParams();
  const router = useRouter();
  const ujianId = String(params?.ujianId || "");
  const { user, getIdToken } = useCbtAuth();

  const [dataSesi, setDataSesi] = useState<DataSesiUjian | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState("");
  const [jawabanIdSelesai, setJawabanIdSelesai] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !ujianId) return;
    let batal = false;

    const muatSesi = async () => {
      setMemuat(true);
      setGalat("");
      try {
        const token = await getIdToken();
        const res = await fetch("/api/cbt/mulai-sesi", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ ujianId }),
        });
        const json = await res.json();
        if (batal) return;
        if (!res.ok) {
          setGalat(json?.error || "Ujian tidak dapat dibuka.");
          if (json?.jawabanId) setJawabanIdSelesai(json.jawabanId);
          return;
        }
        setDataSesi(json as DataSesiUjian);
      } catch {
        if (!batal) setGalat("Gagal terhubung ke server. Periksa koneksi internetmu.");
      } finally {
        if (!batal) setMemuat(false);
      }
    };

    void muatSesi();
    return () => {
      batal = true;
    };
  }, [user, ujianId, getIdToken]);

  if (memuat) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft px-4">
        <Card padding="lg" className="w-full max-w-[380px] flex flex-col items-center gap-4 text-center">
          <Brand ukuran="sm" sublabel="CBT" />
          <Spinner label="Menyiapkan lembar soal..." />
        </Card>
      </div>
    );
  }

  if (galat || !dataSesi || !user) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft px-4">
        <Card padding="lg" className="w-full max-w-[460px] space-y-4">
          <Brand ukuran="sm" sublabel="CBT" />
          <h1 className="text-[22px] font-extrabold text-ink">Ujian tidak dapat dibuka</h1>
          <p className="text-[16px] text-text-2 leading-relaxed">
            {galat || "Sesi ujian tidak tersedia."}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {jawabanIdSelesai && (
              <Button asChild variant="primary">
                <Link href={`/cbt/hasil/${jawabanIdSelesai}`}>Lihat hasil ujian</Link>
              </Button>
            )}
            <Button asChild variant="secondary">
              <Link href="/cbt/beranda">Kembali ke beranda CBT</Link>
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <LayarUjian
      data={dataSesi}
      uid={user.uid}
      getIdToken={getIdToken}
      onSelesai={(jawabanId) => router.replace(`/cbt/hasil/${jawabanId}`)}
    />
  );
}

export default function UjianCbtPage() {
  return (
    <CbtGuard>
      <HalamanUjianInner />
    </CbtGuard>
  );
}
