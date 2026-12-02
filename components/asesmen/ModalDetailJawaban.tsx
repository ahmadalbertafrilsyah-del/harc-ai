"use client";

import { useMemo, useState } from "react";
import {
  X, CheckCircle2, XCircle, HelpCircle, Save, Loader2,
  User, Clock, Bot, AlertTriangle, FileText, BookOpen,
} from "lucide-react";
import { BOBOT_DEFAULT, LABEL_TIPE, soalKeHtml, type Soal } from "@/lib/soal";

type FilterButir = "semua" | "isian_uraian" | "belum_benar";

type Props = {
  hasil: any;
  soal: Soal[];
  onTutup: () => void;
  onSimpanNilai?: (
    hasilId: string,
    skorManual: Record<string, number>,
    skor: number,
    skorMaks: number,
    nilai: number
  ) => Promise<void>;
};

const normTeks = (s: unknown) =>
  String(s ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

function cekIsianBerkunci(jawab: unknown, kunci: string): boolean {
  if (!jawab || !kunci.trim()) return false;
  const nJawab = normTeks(jawab);
  if (!nJawab) return false;
  const alternatif = kunci.split(/[/;]/).map((a) => normTeks(a)).filter(Boolean);
  return alternatif.includes(nJawab);
}

const SVG_CLASS =
  "[&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-2.5 [&_svg]:mx-auto [&_svg]:block [&_svg]:rounded-lg [&_svg]:border [&_svg]:border-slate-200 [&_svg]:bg-slate-50/50 [&_svg]:p-2";

export default function ModalDetailJawaban({ hasil, soal, onTutup, onSimpanNilai }: Props) {
  const [filter, setFilter] = useState<FilterButir>("semua");
  const [skorManual, setSkorManual] = useState<Record<string, number>>(() => ({
    ...(hasil?.skorManual && typeof hasil.skorManual === "object" ? hasil.skorManual : {}),
  }));
  const [menyimpan, setMenyimpan] = useState(false);

  const jawabanMap: Record<string, any> = useMemo(() => {
    if (hasil?.jawaban && typeof hasil.jawaban === "object") return hasil.jawaban;
    if (hasil?.jawabanMentah && typeof hasil.jawabanMentah === "object") return hasil.jawabanMentah;
    return {};
  }, [hasil]);

  const adalahLjkLuring = String(hasil?.sumber || "").toLowerCase().includes("ljk");

  const items = useMemo(() => {
    return soal.map((s, idx) => {
      const nomor = idx + 1;
      const jawab = jawabanMap[s.id] ?? jawabanMap[nomor] ?? jawabanMap[String(nomor)];
      const kosong =
        s.tipe === "Jodohkan"
          ? !jawab || typeof jawab !== "object" || Object.keys(jawab).length === 0
          : jawab === undefined || jawab === null || String(jawab).trim() === "";

      let status: "benar" | "salah" | "kosong" | "manual" = "manual";
      if (kosong) {
        status = "kosong";
      } else if (s.tipe === "PG" || s.tipe === "Benar/Salah") {
        status = normTeks(jawab) === normTeks(s.kunci) ? "benar" : "salah";
      } else if (s.tipe === "Jodohkan") {
        const pasangan = s.pasangan || [];
        const semuaBenar =
          pasangan.length > 0 &&
          pasangan.every((p) => normTeks(jawab?.[p.kiri]) === normTeks(p.kanan));
        status = semuaBenar ? "benar" : "salah";
      } else if (s.tipe === "Isian Singkat" && (s.kunci || "").trim() !== "") {
        status = cekIsianBerkunci(jawab, s.kunci) ? "benar" : "salah";
      } else {
        status = "manual";
      }

      const bisaDinilaiManual = s.tipe === "Uraian" || s.tipe === "Isian Singkat";
      const bobotMaks = s.bobot || BOBOT_DEFAULT[s.tipe] || (s.tipe === "Uraian" ? 5 : 2);

      return { soal: s, nomor, jawab, kosong, status, bisaDinilaiManual, bobotMaks };
    });
  }, [soal, jawabanMap]);

  const jumlahIsianUraian = useMemo(
    () => items.filter((it) => it.bisaDinilaiManual).length,
    [items]
  );

  const itemsTampil = useMemo(() => {
    if (filter === "isian_uraian") return items.filter((it) => it.bisaDinilaiManual);
    if (filter === "belum_benar") return items.filter((it) => it.status !== "benar");
    return items;
  }, [items, filter]);

  const pratinjauSkor = useMemo(() => {
    let skor = 0;
    let skorMaks = 0;

    items.forEach(({ soal: s, jawab, bobotMaks }) => {
      if (adalahLjkLuring) {
        const b = s.bobot || BOBOT_DEFAULT[s.tipe] || 1;
        skorMaks += b;
        if (s.tipe === "PG" || s.tipe === "Benar/Salah") {
          if (jawab && normTeks(jawab) === normTeks(s.kunci)) skor += b;
        } else {
          skor += Math.max(0, Math.min(b, Number(skorManual[s.id] ?? 0)));
        }
        return;
      }

      // CBT daring: PG/BS = 1, Jodohkan = pasangan.length, Isian berkunci = 1 (kecuali dioverride)
      if (s.tipe === "PG" || s.tipe === "Benar/Salah") {
        skorMaks += 1;
        if (jawab && normTeks(jawab) === normTeks(s.kunci)) skor += 1;
      } else if (s.tipe === "Jodohkan" && Array.isArray(s.pasangan)) {
        s.pasangan.forEach((p) => {
          skorMaks += 1;
          if (jawab && normTeks(jawab[p.kiri]) === normTeks(p.kanan)) skor += 1;
        });
      } else if (s.tipe === "Isian Singkat") {
        const punyaManual = skorManual[s.id] !== undefined;
        if (punyaManual) {
          skorMaks += bobotMaks;
          skor += Math.max(0, Math.min(bobotMaks, Number(skorManual[s.id] || 0)));
        } else if ((s.kunci || "").trim() !== "") {
          skorMaks += 1;
          if (cekIsianBerkunci(jawab, s.kunci)) skor += 1;
        }
      } else if (s.tipe === "Uraian") {
        if (skorManual[s.id] !== undefined) {
          skorMaks += bobotMaks;
          skor += Math.max(0, Math.min(bobotMaks, Number(skorManual[s.id] || 0)));
        }
      }
    });

    const nilai = skorMaks > 0 ? Math.round((skor / skorMaks) * 100) : hasil?.nilai ?? 0;
    return { skor, skorMaks, nilai };
  }, [items, adalahLjkLuring, skorManual, hasil?.nilai]);

  const adaPerubahanManual = useMemo(() => {
    const awal = hasil?.skorManual || {};
    const keys = new Set([...Object.keys(awal), ...Object.keys(skorManual)]);
    for (const k of keys) {
      if (awal[k] !== skorManual[k]) return true;
    }
    return false;
  }, [hasil?.skorManual, skorManual]);

  const handleSimpan = async () => {
    if (!onSimpanNilai || !hasil?.id) return;
    setMenyimpan(true);
    try {
      await onSimpanNilai(
        hasil.id,
        skorManual,
        pratinjauSkor.skor,
        pratinjauSkor.skorMaks,
        pratinjauSkor.nilai
      );
      onTutup();
    } finally {
      setMenyimpan(false);
    }
  };

  const meta = hasil?.metadataAnalitik;
  const jmlPelanggaran = meta?.jumlahPelanggaran || 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail jawaban ${hasil?.nama || "peserta"}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/80 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-slate-900">
                <User size={16} className="text-blue-600 shrink-0" />
                {hasil?.nama || "Peserta"}
              </span>
              {hasil?.nisn && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                  NISN: {hasil.nisn}
                </span>
              )}
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  (hasil?.percobaanKe || 1) > 1
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                {(hasil?.percobaanKe || 1) > 1 ? `Remidi #${hasil.percobaanKe - 1}` : "Utama"}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                {hasil?.sumber || "CBT daring"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-slate-600">
              <span>
                Nilai:{" "}
                <strong
                  className={
                    (pratinjauSkor.nilai ?? 0) >= 75
                      ? "text-emerald-600"
                      : (pratinjauSkor.nilai ?? 0) >= 60
                      ? "text-amber-600"
                      : "text-rose-600"
                  }
                >
                  {adaPerubahanManual ? `${hasil?.nilai ?? "—"} → ${pratinjauSkor.nilai}` : hasil?.nilai ?? "—"}
                </strong>
              </span>
              <span>
                Skor:{" "}
                <strong>
                  {adaPerubahanManual
                    ? `${pratinjauSkor.skor} / ${pratinjauSkor.skorMaks}`
                    : `${hasil?.skor ?? pratinjauSkor.skor} / ${hasil?.skorMaks ?? pratinjauSkor.skorMaks}`}
                </strong>
              </span>
              {meta?.waktuSelesaiMnt !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Clock size={12} className="text-slate-400" /> {meta.waktuSelesaiMnt} mnt
                </span>
              )}
              {meta?.totalBantuanAI !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Bot size={12} className="text-slate-400" /> Bantuan AI: {meta.totalBantuanAI}x
                </span>
              )}
              {jmlPelanggaran > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-600 font-semibold">
                  <AlertTriangle size={12} /> {jmlPelanggaran}x pelanggaran
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onTutup}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors shrink-0"
            aria-label="Tutup detail jawaban"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["semua", `Semua Soal (${items.length})`],
                ["isian_uraian", `Isian & Uraian (${jumlahIsianUraian})`],
                ["belum_benar", `Perlu Dicek / Salah (${items.filter((i) => i.status !== "benar").length})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  filter === id
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {onSimpanNilai && jumlahIsianUraian > 0 && (
            <span className="text-[11px] text-slate-500">
              Anda dapat mengisi atau mengubah skor soal Isian/Uraian di bawah.
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-slate-50/40 custom-scrollbar">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Daftar butir soal untuk ujian ini tidak tersedia.
              {Object.keys(jawabanMap).length > 0 && (
                <pre className="mt-3 text-left bg-slate-50 p-3 rounded-lg border border-slate-200 overflow-x-auto text-[11px]">
                  {JSON.stringify(jawabanMap, null, 2)}
                </pre>
              )}
            </div>
          ) : itemsTampil.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Tidak ada butir soal pada filter ini.
            </div>
          ) : (
            itemsTampil.map(({ soal: s, nomor, jawab, kosong, status, bisaDinilaiManual, bobotMaks }) => {
              const opsiTerpilih =
                s.tipe === "PG" && !kosong
                  ? s.opsi?.find((o) => normTeks(o.id) === normTeks(jawab))
                  : undefined;

              return (
                <div
                  key={s.id || nomor}
                  className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3"
                >
                  {/* Top row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center">
                        {nomor}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                        {LABEL_TIPE[s.tipe] || s.tipe}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {status === "benar" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={12} /> Benar
                        </span>
                      )}
                      {status === "salah" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <XCircle size={12} /> Salah
                        </span>
                      )}
                      {status === "kosong" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          <HelpCircle size={12} /> Tidak Dijawab
                        </span>
                      )}
                      {status === "manual" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <FileText size={12} /> Jawaban Isian / Uraian
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Wacana / Soal Cerita */}
                  {s.wacana && (
                    <div className="rounded-xl bg-blue-50/50 border border-blue-200/80 p-3 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1">
                        <BookOpen size={11} /> Wacana / Soal Cerita
                      </p>
                      <div
                        className={`text-[12px] text-slate-700 leading-relaxed break-words ${SVG_CLASS}`}
                        dangerouslySetInnerHTML={{ __html: soalKeHtml(s.wacana) }}
                      />
                    </div>
                  )}

                  {/* Pertanyaan */}
                  <div
                    className={`text-[12px] sm:text-[13px] text-slate-800 font-medium leading-relaxed break-words ${SVG_CLASS}`}
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                  />

                  {/* Jawaban Siswa */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Jawaban Siswa
                    </p>

                    {kosong ? (
                      <p className="text-[12px] italic text-slate-400">Siswa tidak mengisi jawaban.</p>
                    ) : s.tipe === "Jodohkan" ? (
                      <div className="space-y-1">
                        {(s.pasangan || []).map((p, pIdx) => {
                          const dipasangkan = jawab?.[p.kiri] || "—";
                          const cocok = normTeks(dipasangkan) === normTeks(p.kanan);
                          return (
                            <div
                              key={pIdx}
                              className="flex flex-wrap items-center justify-between gap-2 text-[12px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200"
                            >
                              <span className="text-slate-700 font-medium">{p.kiri}</span>
                              <span
                                className={`font-semibold ${
                                  cocok ? "text-emerald-700" : "text-rose-700"
                                }`}
                              >
                                → {dipasangkan}
                                {!cocok && (
                                  <span className="text-slate-400 font-normal ml-1.5">
                                    (Kunci: {p.kanan})
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : s.tipe === "PG" ? (
                      <div className={`text-[12px] sm:text-[13px] font-semibold text-slate-900 flex flex-wrap items-start gap-1 ${SVG_CLASS}`}>
                        <span>{String(jawab)}{opsiTerpilih?.teks ? "." : ""}</span>
                        {opsiTerpilih?.teks && (
                          <span dangerouslySetInnerHTML={{ __html: soalKeHtml(opsiTerpilih.teks) }} />
                        )}
                      </div>
                    ) : (
                      <div className="text-[12px] sm:text-[13px] text-slate-900 whitespace-pre-wrap leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200">
                        {String(jawab)}
                      </div>
                    )}
                  </div>

                  {/* Kunci & Panduan + Input Skor Manual */}
                  <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                    <div className="text-[11px] text-slate-600 space-y-0.5 flex-1 min-w-[200px]">
                      {(s.kunci || "").trim() !== "" && s.tipe !== "Jodohkan" && (
                        <p>
                          <span className="font-bold text-slate-700">Kunci Jawaban:</span>{" "}
                          <span className="text-emerald-700 font-semibold">{s.kunci}</span>
                        </p>
                      )}
                      {(s.panduanAI || "").trim() !== "" && (
                        <p className="text-slate-500">
                          <span className="font-bold text-slate-600">Pedoman Penskoran:</span>{" "}
                          {s.panduanAI}
                        </p>
                      )}
                    </div>

                    {onSimpanNilai && bisaDinilaiManual && (
                      <div className="flex items-center gap-2 shrink-0 bg-blue-50/70 border border-blue-200 rounded-xl px-3 py-1.5">
                        <label
                          htmlFor={`skor-manual-${s.id}`}
                          className="text-[11px] font-bold text-blue-900"
                        >
                          Skor Guru:
                        </label>
                        <input
                          id={`skor-manual-${s.id}`}
                          type="number"
                          min={0}
                          max={bobotMaks}
                          step={0.5}
                          placeholder="—"
                          value={skorManual[s.id] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSkorManual((prev) => {
                              const next = { ...prev };
                              if (val === "") {
                                delete next[s.id];
                              } else {
                                const num = Math.max(0, Math.min(bobotMaks, Number(val)));
                                next[s.id] = Number.isNaN(num) ? 0 : num;
                              }
                              return next;
                            });
                          }}
                          className="w-16 px-2 py-1 text-[12px] font-bold text-center rounded-lg border border-blue-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <span className="text-[11px] font-semibold text-blue-700">
                          / {bobotMaks}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            Menampilkan {itemsTampil.length} dari {items.length} butir soal
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTutup}
              className="min-h-[38px] px-4 rounded-xl border border-slate-300 bg-white text-[12px] font-bold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Tutup
            </button>
            {onSimpanNilai && adaPerubahanManual && (
              <button
                type="button"
                disabled={menyimpan}
                onClick={() => void handleSimpan()}
                className="min-h-[38px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors"
              >
                {menyimpan ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Simpan Nilai ({pratinjauSkor.nilai})
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
