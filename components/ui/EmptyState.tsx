import type { ReactNode } from "react";

type EmptyStateProps = {
  ikon?: ReactNode;
  judul: string;
  deskripsi?: string;
  aksi?: ReactNode;
  className?: string;
};

export function EmptyState({
  ikon,
  judul,
  deskripsi,
  aksi,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-[22px] border border-dashed border-line-strong bg-bg/60 p-8 sm:p-10 text-center flex flex-col items-center justify-center ${className}`}
    >
      {ikon && (
        <div className="w-14 h-14 rounded-[14px] bg-mint text-brand flex items-center justify-center mb-4">
          {ikon}
        </div>
      )}
      <h3 className="text-[18px] font-extrabold text-ink leading-snug">{judul}</h3>
      {deskripsi && (
        <p className="mt-2 text-[15px] text-text-2 leading-relaxed max-w-[440px]">
          {deskripsi}
        </p>
      )}
      {aksi && <div className="mt-5">{aksi}</div>}
    </div>
  );
}

export default EmptyState;
