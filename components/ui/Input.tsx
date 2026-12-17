"use client";

import { forwardRef, type InputHTMLAttributes } from "react";

export type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  galat?: boolean;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { galat = false, className = "", ...props },
  ref
) {
  return (
    <input
      ref={ref}
      className={`w-full min-h-[48px] px-4 rounded-[12px] bg-bg text-ink text-[16px] border-2 placeholder:text-text-2/70 transition-colors ui-focus disabled:bg-bg-soft disabled:text-text-2 disabled:cursor-not-allowed ${
        galat
          ? "border-danger focus:border-danger"
          : "border-line-strong focus:border-primary"
      } ${className}`}
      {...props}
    />
  );
});

export default Input;
