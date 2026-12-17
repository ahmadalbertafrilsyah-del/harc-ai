"use client";

import { useEffect, useState, type FormEvent } from "react";
import { onAuthStateChanged } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { auth, db } from "@/lib/firebase";

type BatasanAi = {
  id: string;
  kategori: string;
  aturan: string;
};

export default function StandarBatasanAdmin() {
  const [activeTab, setActiveTab] = useState<"standar" | "batasan">("standar");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [batasanForm, setBatasanForm] = useState({
    kategori: "Gaya Bahasa",
    aturan: "",
  });
  const [daftarBatasan, setDaftarBatasan] = useState<BatasanAi[]>([]);

  useEffect(() => {
    let unsubBatasan: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubBatasan?.();
      if (!user) {
        setIsLoading(false);
        return;
      }
      const qBatasan = query(
        collection(db, "ai_constraints"),
        orderBy("timestamp", "desc")
      );
      unsubBatasan = onSnapshot(
        qBatasan,
        (snap) => {
          setDaftarBatasan(
            snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BatasanAi)
          );
          setIsLoading(false);
        },
        () => setIsLoading(false)
      );
    });
    return () => {
      unsubAuth();
      unsubBatasan?.();
    };
  }, []);

  const handleTambahBatasan = async (e: FormEvent) => {
    e.preventDefault();
    if (!batasanForm.aturan.trim()) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, "ai_constraints"), {
        kategori: batasanForm.kategori,
        aturan: batasanForm.aturan.trim(),
        timestamp: serverTimestamp(),
      });
      setBatasanForm({ kategori: "Gaya Bahasa", aturan: "" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleHapusBatasan = async (id: string) => {
    if (!window.confirm("Hapus batasan ini dari sistem?")) return;
    await deleteDoc(doc(db, "ai_constraints", id));
  };

  return (
    <main className="max-w-[1100px] mx-auto space-y-6 pb-4">
      <header className="border-b border-line pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-extrabold text-[26px] sm:text-[30px] leading-tight tracking-[-0.025em] text-ink">
            Standar Kurikulum &amp; Batasan AI
          </h1>
          <p className="mt-1 text-[15px] text-text-2">
            Acuan fase pembelajaran nasional dan aturan pembatas respons AI di seluruh portal.
          </p>
        </div>
        <span className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] px-3 py-1 rounded-[4px] border border-[var(--primary)] text-[var(--primary)] bg-[var(--mint)]/45 shrink-0">
          SINKRONISASI AKTIF
        </span>
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-[var(--ui-line)]">
        <button
          type="button"
          onClick={() => setActiveTab("standar")}
          className={`pb-3 text-[14px] font-bold border-b-2 -mb-px transition-colors ${
            activeTab === "standar"
              ? "border-[#15171C] text-[#15171C]"
              : "border-transparent text-[var(--text-2)] hover:text-[#15171C]"
          }`}
        >
          Standar Kurikulum (SNP)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("batasan")}
          className={`pb-3 text-[14px] font-bold border-b-2 -mb-px transition-colors ${
            activeTab === "batasan"
              ? "border-[#15171C] text-[#15171C]"
              : "border-transparent text-[var(--text-2)] hover:text-[#15171C]"
          }`}
        >
          Batasan AI{" "}
          <span className="tabular-angka text-[11.5px] text-[var(--text-2)] ml-1">
            ({daftarBatasan.length})
          </span>
        </button>
      </div>

      {activeTab === "standar" ? (
        <div className="space-y-6">
          <section className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 sm:p-6 space-y-5">
            <div className="border-b border-[var(--ui-line)] pb-3">
              <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                FASE PEMBELAJARAN
              </div>
              <h2 className="mt-1  font-bold text-[18px] text-[#15171C]">
                Pemetaan Standar Kurikulum Nasional
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/50">
                <div className="tabular-angka text-[10.5px] font-semibold text-[var(--ui-brand)]">
                  FASE A – C
                </div>
                <div className="mt-1 font-bold text-[15px] text-[#15171C]">SD / MI / Sederajat</div>
                <p className="mt-1.5 text-[13px] text-[var(--text-2)] leading-relaxed">
                  Literasi, numerasi dasar, pemahaman konsep kontekstual, dan pembentukan karakter.
                </p>
              </div>
              <div className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/50">
                <div className="tabular-angka text-[10.5px] font-semibold text-[var(--ui-brand)]">
                  FASE D
                </div>
                <div className="mt-1 font-bold text-[15px] text-[#15171C]">
                  SMP / MTs / Sederajat
                </div>
                <p className="mt-1.5 text-[13px] text-[var(--text-2)] leading-relaxed">
                  Penalaran analitis, pemecahan masalah terstruktur, dan pembelajaran mendalam.
                </p>
              </div>
              <div className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/50">
                <div className="tabular-angka text-[10.5px] font-semibold text-[var(--ui-brand)]">
                  FASE E – F
                </div>
                <div className="mt-1 font-bold text-[15px] text-[#15171C]">
                  SMA / SMK / MA / Sederajat
                </div>
                <p className="mt-1.5 text-[13px] text-[var(--text-2)] leading-relaxed">
                  Kajian mendalam lintas disiplin, proyek terapan, dan kesiapan lanjut studi/karier.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--ui-line)]">
              <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--text-2)] mb-3">
                RUJUKAN REGULASI AKTIF
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)]">
                  <div className="font-bold text-[14.5px] text-[#15171C]">Kemendikdasmen</div>
                  <p className="mt-1 text-[13px] text-[var(--text-2)] leading-relaxed">
                    SK BSKAP No. 046/H/KR/2025 &amp; Permendikdasmen No. 13 Tahun 2025 (Pembelajaran
                    Mendalam &amp; 8 Dimensi Profil Lulusan), serta SK BSKAP No. 032/H/KR/2024.
                  </p>
                </div>
                <div className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--ui-bg)]">
                  <div className="font-bold text-[14.5px] text-[#15171C]">Kementerian Agama</div>
                  <p className="mt-1 text-[13px] text-[var(--text-2)] leading-relaxed">
                    KMA No. 1503 Tahun 2025 (penyempurnaan KMA 450/2024) tentang Implementasi
                    Kurikulum Madrasah, penguatan P5RA, dan Kurikulum Berbasis Cinta (Panca Cinta).
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-5">
          <form
            onSubmit={handleTambahBatasan}
            className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 space-y-3"
          >
            <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
              TAMBAH ATURAN PEMBATAS AI
            </div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <select
                value={batasanForm.kategori}
                onChange={(e) =>
                  setBatasanForm({ ...batasanForm, kategori: e.target.value })
                }
                className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none md:col-span-3"
              >
                <option value="Gaya Bahasa">Gaya Bahasa</option>
                <option value="Topik Terlarang">Topik Terlarang</option>
                <option value="Cakupan Materi">Cakupan Materi</option>
              </select>
              <input
                type="text"
                value={batasanForm.aturan}
                onChange={(e) =>
                  setBatasanForm({ ...batasanForm, aturan: e.target.value })
                }
                placeholder="Contoh: Dilarang memberikan jawaban langsung saat siswa mengerjakan ujian..."
                className="w-full min-h-[44px] rounded-[12px] border border-line-strong bg-bg px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none md:col-span-7"
                disabled={isSubmitting}
              />
              <button
                type="submit"
                disabled={isSubmitting || !batasanForm.aturan.trim()}
                className="inline-flex items-center justify-center rounded-[12px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 md:col-span-2 min-h-[46px] text-[13.5px] inline-flex items-center justify-center gap-1.5"
              >
                {isSubmitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                <span>Simpan</span>
              </button>
            </div>
          </form>

          <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
            {isLoading ? (
              <div className="p-6 text-center text-[13px] text-[var(--text-2)]">
                Memuat daftar batasan AI...
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-3">Detail Aturan</th>
                    <th className="py-3 px-4 text-right">Hapus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-line)]">
                  {daftarBatasan.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-[var(--text-2)]">
                        Belum ada aturan batasan AI yang tersimpan.
                      </td>
                    </tr>
                  ) : (
                    daftarBatasan.map((item) => (
                      <tr key={item.id} className="hover:bg-[var(--bg-soft)]/35">
                        <td className="py-3 px-4 tabular-angka text-[11.5px] font-semibold text-[var(--ui-brand)] whitespace-nowrap">
                          {item.kategori}
                        </td>
                        <td className="py-3 px-3 text-[#15171C]">{item.aturan}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => void handleHapusBatasan(item.id)}
                            aria-label="Hapus aturan"
                            className="p-1.5 rounded-[6px] border border-[var(--ui-line)] text-[var(--ui-danger)] hover:bg-[#FEF2F2]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
