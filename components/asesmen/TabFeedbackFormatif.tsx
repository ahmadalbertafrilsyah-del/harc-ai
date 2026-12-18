"use client";

import type { FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Bot, CheckCircle2, Loader2, MessageSquareHeart } from "lucide-react";
import { Bidang } from "@/components/asesmen/KomponenAsesmen";

export default function TabFeedbackFormatif({
  feedbackData,
  setFeedbackData,
  isGeneratingFeedback,
  feedbackHasil,
  onSubmit,
  gayaInput,
}: {
  feedbackData: { nama: string; nilai: string; catatan: string };
  setFeedbackData: (v: { nama: string; nilai: string; catatan: string }) => void;
  isGeneratingFeedback: boolean;
  feedbackHasil: string;
  onSubmit: (e: FormEvent) => void;
  gayaInput: string;
}) {
  return (
    <section className="bg-bg rounded-[22px] border border-line/80 p-5 sm:p-6 shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]">
      <div className="flex items-center gap-2.5 mb-5 border-b border-line pb-3">
        <MessageSquareHeart size={20} className="text-brand" />
        <h2 className="text-[17px] font-bold text-ink">
          Penyusun evaluasi formatif
        </h2>
      </div>

      <form onSubmit={onSubmit} className="space-y-4 max-w-4xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Bidang label="Nama siswa">
            <input
              type="text"
              required
              value={feedbackData.nama}
              onChange={(e) =>
                setFeedbackData({ ...feedbackData, nama: e.target.value })
              }
              placeholder="Contoh: Ahmad Albert"
              className={gayaInput}
            />
          </Bidang>
          <Bidang label="Nilai / capaian">
            <input
              type="text"
              required
              value={feedbackData.nilai}
              onChange={(e) =>
                setFeedbackData({ ...feedbackData, nilai: e.target.value })
              }
              placeholder="Contoh: 85 (Berkembang Sesuai Harapan)"
              className={gayaInput}
            />
          </Bidang>
        </div>
        <Bidang label="Catatan perkembangan (observasi guru)">
          <textarea
            required
            rows={4}
            value={feedbackData.catatan}
            onChange={(e) =>
              setFeedbackData({ ...feedbackData, catatan: e.target.value })
            }
            placeholder="Contoh: Aktif dalam diskusi, empati tinggi, namun kurang teliti pada numerasi dasar..."
            className={`${gayaInput} py-3 resize-y`}
          />
        </Bidang>
        <button
          type="submit"
          disabled={isGeneratingFeedback}
          className="w-full sm:w-auto min-h-[46px] px-5 bg-primary hover:bg-primary-hover text-white rounded-[14px] text-[14px] font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
        >
          {isGeneratingFeedback ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Bot size={17} />
          )}
          <span>Susun narasi evaluasi</span>
        </button>
      </form>

      {feedbackHasil && (
        <div className="mt-6 p-4 sm:p-5 bg-mint-2 border border-primary/20 rounded-xl prose prose-sm max-w-none">
          <h3 className="text-brand font-bold mb-3 flex items-center gap-2 text-[15px]">
            <CheckCircle2 size={17} /> Narasi rapor evaluasi
          </h3>
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{feedbackHasil}</ReactMarkdown>
        </div>
      )}
    </section>
  );
}
