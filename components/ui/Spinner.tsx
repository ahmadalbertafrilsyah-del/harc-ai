import { Loader2 } from "lucide-react";

type SpinnerProps = {
  ukuran?: number;
  label?: string;
  className?: string;
};

export function Spinner({ ukuran = 22, label, className = "" }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2.5 text-[15px] font-semibold text-text-2 ${className}`}
    >
      <Loader2 size={ukuran} strokeWidth={2.2} className="animate-spin text-primary shrink-0" />
      {label && <span>{label}</span>}
    </span>
  );
}

export default Spinner;
