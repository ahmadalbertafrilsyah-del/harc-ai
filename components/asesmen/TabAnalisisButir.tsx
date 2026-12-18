"use client";

import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BarChart4, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { Bidang } from "@/components/asesmen/KomponenAsesmen";

export default function TabAnalisisButir({
  analisisInput,
  setAnalisisInput,
  isAnalyzing,
  analisisHasil,
  onSubmit,
  gayaInput,
}: {
  analisisInput: string;
  setAnalisisInput: (v: string) => void;
  isAnalyzing: boolean;
  analisisHasil: string;
  onSubmit: (e: FormEvent) => void;
  gayaInput: string;
}) {
  return (
    <section className="bg-bg rounded-[22px] border border-line/80 p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <div className="flex items-center gap-2.5 mb-5 border-b border-line pb-3">
        <BarChart4 size={20} className="text-brand" />
        <h2 className="text-[17px] font-bold text-ink">
          Analisis butir soal &amp; daya pembeda
        </h2>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 max-w-4xl">
        <Bidang label="Data evaluasi butir soal">
          <textarea
            required
            rows={7}
            value={analisisInput}
            onChange={(e) => setAnalisisInput(e.target.value)}
            placeholder="Tempelkan data soal, persentase jawaban benar, atau distribusi opsi jawaban siswa..."
            className={`${gayaInput} py-3 resize-y`}
          />
        </Bidang>
        <button
          type="submit"
          disabled={isAnalyzing}
          className="w-full sm:w-auto min-h-[46px] px-5 bg-primary hover:bg-primary-hover text-white rounded-[14px] text-[14px] font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          {isAnalyzing ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Sparkles size={17} />
          )}
          <span>Mulai analisis</span>
        </button>
      </form>

      {analisisHasil && (
        <div className="mt-6 p-4 sm:p-5 bg-mint-2 border border-primary/20 rounded-xl prose prose-sm max-w-none">
          <h3 className="text-brand font-bold mb-3 flex items-center gap-2 text-[15px]">
            <CheckCircle2 size={17} /> Hasil analisis
          </h3>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{analisisHasil}</ReactMarkdown>
        </div>
      )}
    </section>
  );
}
