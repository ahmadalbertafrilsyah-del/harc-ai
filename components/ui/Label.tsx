import type { LabelHTMLAttributes, ReactNode } from "react";

export type LabelProps = LabelHTMLAttributes<HTMLLabelElement> & {
  wajib?: boolean;
  children?: ReactNode;
};

export function Label({ wajib = false, className = "", children, ...props }: LabelProps) {
  return (
    <label
      className={`block text-[15px] font-bold text-ink mb-2 ${className}`}
      {...props}
    >
      {children}
      {wajib && (
        <span className="text-danger ml-1" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export default Label;
