import type { ReactNode } from "react";

type PageHeaderProps = {
  judul: string;
  deskripsi?: string;
  aksi?: ReactNode;
  className?: string;
};

export function PageHeader({ judul, deskripsi, aksi, className = "" }: PageHeaderProps) {
  return (
    <header
      className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-line ${className}`}
    >
      <div className="min-w-0">
        <h1 className="text-[26px] md:text-[34px] lg:text-[36px] font-extrabold text-ink leading-[1.15] tracking-[-0.025em]">
          {judul}
        </h1>
        {deskripsi && (
          <p className="mt-1.5 text-[16px] text-text-2 leading-relaxed">{deskripsi}</p>
        )}
      </div>
      {aksi && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{aksi}</div>}
    </header>
  );
}

export default PageHeader;
