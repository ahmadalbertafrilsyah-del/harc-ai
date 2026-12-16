"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { Clock, RotateCcw, Send } from "lucide-react";
import { db } from "@/lib/firebase";
import {
  formatTimer,
  type JawabanCbt,
  type KelasCbt,
  type PesertaCbt,
  type SesiUjianCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";
import { IndikatorPelanggaran } from "@/components/ljk";

export default function TabPantauCbt({
  ujianList,
  kelasList,
  pesertaList,
}: {
  ujianList: UjianCbt[];
  kelasList: KelasCbt[];
  pesertaList: PesertaCbt[];
}) {
  const [ujianId, setUjianId] = useState<string>(ujianList[0]?.id || "");
  const [sesiList, setSesiList] = useState<SesiUjianCbt[]>([]);
  const [jawabanList, setJawabanList] = useState<JawabanCbt[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [prosesId, setProsesId] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    if (!ujianId && ujianList[0]?.id) setUjianId(ujianList[0].id);
  }, [ujianId, ujianList]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!ujianId) {
      setSesiList([]);
      setJawabanList([]);
      return;
    }
    const unsubSesi = onSnapshot(
      query(collection(db, "cbt_sesi"), where("ujianId", "==", ujianId)),
      (snap) => {
        setSesiList(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as SesiUjianCbt)
        );
      },
      (err) => console.warn("Snapshot cbt_sesi:", err.code)
    );
    const unsubJwb = onSnapshot(
      query(collection(db, "cbt_jawaban"), where("ujianId", "==", ujianId)),
      (snap) => {
        setJawabanList(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JawabanCbt)
        );
      },
      (err) => console.warn("Snapshot cbt_jawaban:", err.code)
    );
    return () => {
      unsubSesi();
      unsubJwb();
    };
  }, [ujianId]);

  const ujianAktif = ujianList.find((u) => u.id === ujianId) || null;
  const kelasAktif = kelasList.find((k) => k.id === ujianAktif?.kelasId) || null;

  const barisPeserta = useMemo(() => {
    const petaSesi = new Map(sesiList.map((s) => [s.uid, s]));
    const petaJwb = new Map<string, JawabanCbt>();
    jawabanList.forEach((j) => {
      const lama = petaJwb.get(j.uid);
      if (!lama || j.percobaanKe > lama.percobaanKe) petaJwb.set(j.uid, j);
    });
    const petaPeserta = new Map(pesertaList.map((p) => [p.uid, p]));

    const uidSet = new Set<string>([
      ...(kelasAktif?.peserta || []),
      ...sesiList.map((s) => s.uid),
      ...jawabanList.map((j) => j.uid),
    ]);

    return Array.from(uidSet).map((uid) => {
      const p = petaPeserta.get(uid);
      const sesi = petaSesi.get(uid);
      const jwb = petaJwb.get(uid);
      const status: "berjalan" | "selesai" | "belum" =
        sesi?.status === "berjalan"
          ? "berjalan"
          : jwb || sesi?.status === "selesai"
            ? "selesai"
            : "belum";

      const terisi = sesi?.jawabanSementara
        ? Object.values(sesi.jawabanSementara).filter((v) =>
            typeof v === "object" && v !== null
              ? Object.keys(v).length > 0
              : String(v || "").trim() !== ""
          ).length
        : 0;

      const pelanggaran =
        sesi?.pelanggaran?.length ?? jwb?.metadata?.jumlahPelanggaran ?? 0;

      return {
        uid,
        nama: p?.nama || sesi?.namaPeserta || jwb?.nama || uid,
        email: p?.email || sesi?.emailPeserta || jwb?.email || "—",
        status,
        sesi,
        jwb,
        terisi,
        pelanggaran,
        remidiAktif: Boolean(ujianAktif?.remidiDiizinkan?.includes(uid)),
      };
    });
  }, [kelasAktif, sesiList, jawabanList, pesertaList, ujianAktif]);

  const jalankanAksi = async (payload: Record<string, unknown>, key: string, info: string) => {
    setProsesId(key);
    setPesan("");
    try {
      const token = await getAuth().currentUser?.getIdToken();
      const res = await fetch("/api/cbt/admin/sesi", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) setPesan(json?.error || "Gagal memproses aksi.");
      else setPesan(info);
    } finally {
      setProsesId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--rule)] pb-4">
        <div>
          <p className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
            PEMANTAUAN LANGSUNG
          </p>
          <h2 className="font-ljk-sans font-extrabold text-[22px] text-[#15171C]">
            Pantau peserta real-time
          </h2>
        </div>

        <div className="w-full sm:w-[320px]">
          <label className="block font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)] mb-1">
            PILIH UJIAN
          </label>
          <select
            value={ujianId}
            onChange={(e) => setUjianId(e.target.value)}
            className="ljk-input"
          >
            {ujianList.length === 0 && <option value="">Belum ada ujian</option>}
            {ujianList.map((u) => (
              <option key={u.id} value={u.id}>
                {u.judul}
              </option>
            ))}
          </select>
        </div>
      </div>

      {pesan && (
        <div className="px-4 py-2.5 rounded-[6px] bg-[var(--ok-bg)] text-[var(--ok-fg)] text-[13.5px]">
          {pesan}
        </div>
      )}

      {/* Ringkasan status cepat */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
            SEDANG MENGERJAKAN
          </div>
          <div className="mt-1 font-ljk-mono text-[26px] font-semibold text-[var(--link)]">
            {barisPeserta.filter((b) => b.status === "berjalan").length}
          </div>
        </div>
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
            SELESAI
          </div>
          <div className="mt-1 font-ljk-mono text-[26px] font-semibold text-[#15171C]">
            {barisPeserta.filter((b) => b.status === "selesai").length}
          </div>
        </div>
        <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-4">
          <div className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
            BELUM MULAI
          </div>
          <div className="mt-1 font-ljk-mono text-[26px] font-semibold text-[var(--muted)]">
            {barisPeserta.filter((b) => b.status === "belum").length}
          </div>
        </div>
      </div>

      {/* Tabel Peserta */}
      <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13.5px]">
          <thead>
            <tr className="border-b border-[var(--rule)] bg-[var(--paper)]/55 font-ljk-mono text-[10.5px] uppercase tracking-[0.12em] text-[var(--muted)]">
              <th className="py-3 px-4">Peserta</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Sisa waktu / Nilai</th>
              <th className="py-3 px-3">Progres</th>
              <th className="py-3 px-3">Pelanggaran</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule)]">
            {barisPeserta.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                  Belum ada peserta pada ujian ini.
                </td>
              </tr>
            ) : (
              barisPeserta.map((b) => {
                const sisaDetik =
                  b.status === "berjalan" && b.sesi?.batasWaktuMs
                    ? Math.max(0, Math.floor((b.sesi.batasWaktuMs - nowMs) / 1000))
                    : 0;
                const batasPel = ujianAktif?.pengaturan?.batasPelanggaran || 3;

                return (
                  <tr key={b.uid} className="hover:bg-[var(--paper)]/35">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#15171C]">{b.nama}</div>
                      <div className="font-ljk-mono text-[11px] text-[var(--muted)]">
                        {b.email}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-ljk-mono text-[10.5px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                          b.status === "berjalan"
                            ? "border-[var(--link)] text-[var(--link)] bg-[var(--ok-bg)]/40"
                            : b.status === "selesai"
                              ? "border-[var(--ljk-line)] text-[var(--ljk-ink)]"
                              : "border-[var(--field)] text-[var(--muted)]"
                        }`}
                      >
                        {b.status === "berjalan"
                          ? "MENGERJAKAN"
                          : b.status === "selesai"
                            ? "SELESAI"
                            : "BELUM MULAI"}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-ljk-mono text-[13px] text-[#15171C]">
                      {b.status === "berjalan"
                        ? formatTimer(sisaDetik)
                        : b.jwb
                          ? `Nilai ${b.jwb.nilaiAkhir ?? b.jwb.nilai}`
                          : "—"}
                    </td>
                    <td className="py-3 px-3 font-ljk-mono text-[12.5px] text-[var(--muted)]">
                      {b.status === "berjalan"
                        ? `${b.terisi}/${ujianAktif?.jumlahSoal || 0}`
                        : b.status === "selesai"
                          ? "Terkumpul"
                          : "—"}
                    </td>
                    <td className="py-3 px-3">
                      <IndikatorPelanggaran
                        jumlah={b.pelanggaran}
                        batas={batasPel}
                        tampilAngka
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        {b.status === "berjalan" && b.sesi && (
                          <>
                            <button
                              type="button"
                              disabled={prosesId === `t_${b.uid}`}
                              onClick={() =>
                                void jalankanAksi(
                                  { action: "tambah_waktu", sesiId: b.sesi!.id, menit: 10 },
                                  `t_${b.uid}`,
                                  `Waktu ${b.nama} ditambah 10 menit.`
                                )
                              }
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--rule)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              <Clock size={12} />
                              <span>+10 mnt</span>
                            </button>
                            <button
                              type="button"
                              disabled={prosesId === `k_${b.uid}`}
                              onClick={() =>
                                void jalankanAksi(
                                  { action: "paksa_kumpulkan", sesiId: b.sesi!.id },
                                  `k_${b.uid}`,
                                  `Jawaban ${b.nama} telah dikumpulkan paksa.`
                                )
                              }
                              className="px-2.5 py-1 rounded-[6px] border border-[var(--ljk-danger)]/45 text-[var(--ljk-danger)] hover:bg-[#FEF2F2] text-[12px] font-semibold inline-flex items-center gap-1"
                            >
                              <Send size={12} />
                              <span>Paksa kumpul</span>
                            </button>
                          </>
                        )}
                        {b.status === "selesai" && ujianAktif && (
                          <button
                            type="button"
                            disabled={b.remidiAktif || prosesId === `r_${b.uid}`}
                            onClick={() =>
                              void jalankanAksi(
                                { action: "izinkan_remidi", ujianId: ujianAktif.id, uid: b.uid },
                                `r_${b.uid}`,
                                `Remidi / ulang ujian dibuka untuk ${b.nama}.`
                              )
                            }
                            className="px-2.5 py-1 rounded-[6px] border border-[var(--rule)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <RotateCcw size={12} />
                            <span>{b.remidiAktif ? "Remidi aktif" : "Izinkan ulang"}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
