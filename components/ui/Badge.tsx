import type { HTMLAttributes, ReactNode } from "react";

export type BadgeVariant =
  | "penting"
  | "siap"
  | "terjadwal"
  | "netral"
  | "ragu"
  | "bahaya"
  | "emas";

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
  children?: ReactNode;
};

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  penting: "bg-warn-bg text-warn-ink",
  siap: "bg-mint text-brand",
  terjadwal: "bg-role-blue-bg text-role-blue-ink",
  netral: "bg-bg-soft text-text-2 border border-line",
  ragu: "bg-ragu-bg text-ragu-ink border border-ragu-line",
  bahaya: "bg-danger-bg text-danger",
  emas: "bg-gold-soft text-gold-ink",
};

export function Badge({
  variant = "netral",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-bold leading-none whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}

export default Badge;
