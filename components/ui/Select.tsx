"use client";

import { forwardRef, type SelectHTMLAttributes } from "react";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  galat?: boolean;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { galat = false, className = "", children, ...props },
  ref
) {
  return (
    <select
      ref={ref}
      className={`w-full min-h-[48px] px-4 rounded-[12px] bg-bg text-ink text-[16px] border-2 transition-colors ui-focus disabled:bg-bg-soft disabled:text-text-2 disabled:cursor-not-allowed ${
        galat
          ? "border-danger focus:border-danger"
          : "border-line-strong focus:border-primary"
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
});

export default Select;
