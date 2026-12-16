"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCbtAuth } from "@/lib/useCbtAuth";
import CbtGuard from "@/components/cbt/CbtGuard";
import LayarUjian, { type DataSesiUjian } from "@/components/cbt/LayarUjian";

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
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--paper)] px-6">
        <div className="w-full max-w-sm border border-[var(--rule)] bg-[var(--sheet)] rounded-[6px] p-6">
          <div className="font-ljk-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            MENYIAPKAN LEMBAR SOAL
          </div>
          <div className="mt-3 h-4 w-48 bg-[var(--rule)]/70 rounded-[4px] animate-pulse" />
          <div className="mt-2 h-3 w-64 bg-[var(--rule)]/50 rounded-[4px] animate-pulse" />
        </div>
      </div>
    );
  }

  if (galat || !dataSesi || !user) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[var(--paper)] px-4">
        <div className="w-full max-w-[440px] bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-6 sm:p-7">
          <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            AKSES UJIAN
          </div>
          <h1 className="mt-1.5 font-ljk-sans font-extrabold text-[22px] text-[#15171C]">
            Ujian tidak dapat dibuka
          </h1>
          <p className="mt-2 text-[14px] text-[var(--muted)] leading-relaxed">
            {galat || "Sesi ujian tidak tersedia."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            {jawabanIdSelesai && (
              <Link
                href={`/cbt/hasil/${jawabanIdSelesai}`}
                className="ljk-btn-primary px-5 min-h-[44px] inline-flex items-center text-[14px]"
              >
                Lihat hasil ujian
              </Link>
            )}
            <Link
              href="/cbt/beranda"
              className="ljk-btn-secondary px-5 min-h-[44px] inline-flex items-center text-[14px]"
            >
              ← Kembali ke beranda CBT
            </Link>
          </div>
        </div>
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
