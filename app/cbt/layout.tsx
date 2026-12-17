import type { Metadata } from "next";
import { CbtAuthProvider } from "@/lib/useCbtAuth";

export const metadata: Metadata = {
  title: "CBT Peserta | HARC-AI Mahatma Academy",
  description:
    "Ujian Berbasis Komputer (CBT) Mahatma Academy — masuk dan kerjakan ujian daring dengan aman.",
};

export default function CbtLayout({ children }: { children: React.ReactNode }) {
  return (
    <CbtAuthProvider>
      <div className="min-h-[100dvh] bg-bg-soft text-ink">{children}</div>
    </CbtAuthProvider>
  );
}
