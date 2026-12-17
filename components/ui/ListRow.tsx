import type { ReactNode } from "react";

type ListRowProps = {
  judul: string;
  keterangan?: string;
  lencana?: ReactNode;
  aksi?: ReactNode;
  ikon?: ReactNode;
  className?: string;
};

export function ListRow({
  judul,
  keterangan,
  lencana,
  aksi,
  ikon,
  className = "",
}: ListRowProps) {
  return (
    <div
      className={`rounded-[16px] border border-line bg-bg px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 ${className}`}
    >
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        {ikon && (
          <div className="w-11 h-11 rounded-[12px] bg-mint text-brand flex items-center justify-center shrink-0 mt-0.5">
            {ikon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[16px] font-extrabold text-ink leading-snug">{judul}</h3>
            {lencana}
          </div>
          {keterangan && (
            <p className="mt-1 text-[14px] text-text-2 leading-relaxed">{keterangan}</p>
          )}
        </div>
      </div>

      {aksi && <div className="flex items-center gap-2 shrink-0">{aksi}</div>}
    </div>
  );
}

export default ListRow;
