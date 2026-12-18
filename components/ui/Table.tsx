import type { HTMLAttributes, ReactNode, TableHTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";

export function TableContainer({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`w-full overflow-x-auto rounded-[22px] border border-line/80 bg-bg shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Table({
  className = "",
  children,
  ...props
}: TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table className={`w-full text-left border-collapse text-[15px] ${className}`} {...props}>
      {children}
    </table>
  );
}

export function TableHead({
  className = "",
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <thead className={`bg-bg-soft border-b border-line text-text-2 ${className}`}>
      {children}
    </thead>
  );
}

export function TableBody({
  className = "",
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return <tbody className={`divide-y divide-line ${className}`}>{children}</tbody>;
}

export function TableRow({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={`hover:bg-bg-soft/70 transition-colors ${className}`} {...props}>
      {children}
    </tr>
  );
}

export function TableTh({
  className = "",
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={`py-3.5 px-4 text-[14px] font-bold text-text-2 whitespace-nowrap ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

export function TableTd({
  className = "",
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`py-3.5 px-4 text-[15px] text-ink align-middle ${className}`} {...props}>
      {children}
    </td>
  );
}

export default Table;
