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
  "[&_svg]:max-w-full [&_svg]:h-auto [&_svg]:my-2.5 [&_svg]:mx-auto [&_svg]:block [&_svg]:rounded-lg [&_svg]:border [&_svg]:border-line [&_svg]:bg-bg-soft [&_svg]:p-2";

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
      className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail jawaban ${hasil?.nama || "peserta"}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onTutup();
      }}
    >
      <div className="bg-bg w-full max-w-4xl max-h-[90vh] rounded-[22px] shadow-[0_30px_80px_-20px_rgba(10,30,20,0.45)] border border-line/80 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-line bg-bg-soft flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-bold text-ink">
                <User size={16} className="text-role-blue-ink shrink-0" />
                {hasil?.nama || "Peserta"}
              </span>
              {hasil?.nisn && (
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-bg border border-line text-text-2">
                  NISN: {hasil.nisn}
                </span>
              )}
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  (hasil?.percobaanKe || 1) > 1
                    ? "bg-gold-soft text-gold-ink border-gold/40"
                    : "bg-bg-soft text-text-2 border-line"
                }`}
              >
                {(hasil?.percobaanKe || 1) > 1 ? `Remidi #${hasil.percobaanKe - 1}` : "Utama"}
              </span>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-role-blue-bg text-role-blue-ink border border-line-strong">
                {hasil?.sumber || "CBT daring"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-text-2">
              <span>
                Nilai:{" "}
                <strong
                  className={
                    (pratinjauSkor.nilai ?? 0) >= 75
                      ? "text-primary"
                      : (pratinjauSkor.nilai ?? 0) >= 60
                      ? "text-gold-ink"
                      : "text-danger"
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
                  <Clock size={12} className="text-text-2" /> {meta.waktuSelesaiMnt} mnt
                </span>
              )}
              {meta?.totalBantuanAI !== undefined && (
                <span className="inline-flex items-center gap-1">
                  <Bot size={12} className="text-text-2" /> Bantuan AI: {meta.totalBantuanAI}x
                </span>
              )}
              {jmlPelanggaran > 0 && (
                <span className="inline-flex items-center gap-1 text-danger font-semibold">
                  <AlertTriangle size={12} /> {jmlPelanggaran}x pelanggaran
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onTutup}
            className="p-2 rounded-xl text-text-2 hover:text-ink hover:bg-line transition-colors shrink-0"
            aria-label="Tutup detail jawaban"
          >
            <X size={18} />
          </button>
        </div>

        {/* Filter Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-line bg-bg flex flex-wrap items-center justify-between gap-2">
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
                    ? "bg-primary text-white border-primary"
                    : "bg-bg-soft text-text-2 border-line hover:bg-bg-soft"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {onSimpanNilai && jumlahIsianUraian > 0 && (
            <span className="text-[11px] text-text-2">
              Anda dapat mengisi atau mengubah skor soal Isian/Uraian di bawah.
            </span>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-bg-soft custom-scrollbar">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-strong bg-bg p-8 text-center text-xs text-text-2">
              Daftar butir soal untuk ujian ini tidak tersedia.
              {Object.keys(jawabanMap).length > 0 && (
                <pre className="mt-3 text-left bg-bg-soft p-3 rounded-lg border border-line overflow-x-auto text-[11px]">
                  {JSON.stringify(jawabanMap, null, 2)}
                </pre>
              )}
            </div>
          ) : itemsTampil.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-strong bg-bg p-8 text-center text-xs text-text-2">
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
                  className="bg-bg rounded-xl border border-line p-4  space-y-3"
                >
                  {/* Top row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-ink text-white text-[11px] font-bold flex items-center justify-center">
                        {nomor}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-bg-soft border border-line text-[10px] font-bold text-ink">
                        {LABEL_TIPE[s.tipe] || s.tipe}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {status === "benar" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-mint text-brand border border-primary/30">
                          <CheckCircle2 size={12} /> Benar
                        </span>
                      )}
                      {status === "salah" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-danger-bg text-danger border border-danger/30">
                          <XCircle size={12} /> Salah
                        </span>
                      )}
                      {status === "kosong" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-bg-soft text-text-2 border border-line">
                          <HelpCircle size={12} /> Tidak Dijawab
                        </span>
                      )}
                      {status === "manual" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gold-soft text-gold-ink border border-gold/40">
                          <FileText size={12} /> Jawaban Isian / Uraian
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Wacana / Soal Cerita */}
                  {s.wacana && (
                    <div className="rounded-xl bg-role-blue-bg border border-line-strong p-3 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-role-blue-ink flex items-center gap-1">
                        <BookOpen size={11} /> Wacana / Soal Cerita
                      </p>
                      <div
                        className={`text-[12px] text-ink leading-relaxed break-words ${SVG_CLASS}`}
                        dangerouslySetInnerHTML={{ __html: soalKeHtml(s.wacana) }}
                      />
                    </div>
                  )}

                  {/* Pertanyaan */}
                  <div
                    className={`text-[12px] sm:text-[13px] text-ink font-medium leading-relaxed break-words ${SVG_CLASS}`}
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                  />

                  {/* Jawaban Siswa */}
                  <div className="rounded-xl bg-bg-soft border border-line p-3 space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-text-2">
                      Jawaban Siswa
                    </p>

                    {kosong ? (
                      <p className="text-[12px] italic text-text-2">Siswa tidak mengisi jawaban.</p>
                    ) : s.tipe === "Jodohkan" ? (
                      <div className="space-y-1">
                        {(s.pasangan || []).map((p, pIdx) => {
                          const dipasangkan = jawab?.[p.kiri] || "—";
                          const cocok = normTeks(dipasangkan) === normTeks(p.kanan);
                          return (
                            <div
                              key={pIdx}
                              className="flex flex-wrap items-center justify-between gap-2 text-[12px] bg-bg px-2.5 py-1.5 rounded-lg border border-line"
                            >
                              <span className="text-ink font-medium">{p.kiri}</span>
                              <span
                                className={`font-semibold ${
                                  cocok ? "text-brand" : "text-danger"
                                }`}
                              >
                                → {dipasangkan}
                                {!cocok && (
                                  <span className="text-text-2 font-normal ml-1.5">
                                    (Kunci: {p.kanan})
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : s.tipe === "PG" ? (
                      <div className={`text-[12px] sm:text-[13px] font-semibold text-ink flex flex-wrap items-start gap-1 ${SVG_CLASS}`}>
                        <span>{String(jawab)}{opsiTerpilih?.teks ? "." : ""}</span>
                        {opsiTerpilih?.teks && (
                          <span dangerouslySetInnerHTML={{ __html: soalKeHtml(opsiTerpilih.teks) }} />
                        )}
                      </div>
                    ) : (
                      <div className="text-[12px] sm:text-[13px] text-ink whitespace-pre-wrap leading-relaxed bg-bg p-2.5 rounded-lg border border-line">
                        {String(jawab)}
                      </div>
                    )}
                  </div>

                  {/* Kunci & Panduan + Input Skor Manual */}
                  <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                    <div className="text-[11px] text-text-2 space-y-0.5 flex-1 min-w-[200px]">
                      {(s.kunci || "").trim() !== "" && s.tipe !== "Jodohkan" && (
                        <p>
                          <span className="font-bold text-ink">Kunci Jawaban:</span>{" "}
                          <span className="text-brand font-semibold">{s.kunci}</span>
                        </p>
                      )}
                      {(s.panduanAI || "").trim() !== "" && (
                        <p className="text-text-2">
                          <span className="font-bold text-text-2">Pedoman Penskoran:</span>{" "}
                          {s.panduanAI}
                        </p>
                      )}
                    </div>

                    {onSimpanNilai && bisaDinilaiManual && (
                      <div className="flex items-center gap-2 shrink-0 bg-role-blue-bg border border-line-strong rounded-xl px-3 py-1.5">
                        <label
                          htmlFor={`skor-manual-${s.id}`}
                          className="text-[11px] font-bold text-role-blue-ink"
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
                          className="w-16 px-2 py-1 text-[12px] font-bold text-center rounded-lg border border-line-strong bg-bg text-ink focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                        <span className="text-[11px] font-semibold text-role-blue-ink">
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
        <div className="px-4 sm:px-6 py-3 border-t border-line bg-bg flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-text-2">
            Menampilkan {itemsTampil.length} dari {items.length} butir soal
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTutup}
              className="min-h-[38px] px-4 rounded-[14px] border border-line-strong bg-bg text-[12px] font-bold text-ink hover:bg-mint/50 transition-colors hover:border-primary/60"
            >
              Tutup
            </button>
            {onSimpanNilai && adaPerubahanManual && (
              <button
                type="button"
                disabled={menyimpan}
                onClick={() => void handleSimpan()}
                className="min-h-[38px] px-4 rounded-[14px] bg-primary hover:bg-primary-hover disabled:opacity-60 text-white text-[12px] font-bold flex items-center gap-1.5 transition-colors shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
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
