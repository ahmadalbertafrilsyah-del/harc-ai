"use client";

import { forwardRef, type TextareaHTMLAttributes } from "react";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  galat?: boolean;
};

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { galat = false, className = "", rows = 4, ...props },
  ref
) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={`w-full px-4 py-3 rounded-[14px] bg-bg-soft/60 focus:bg-bg text-ink text-[16px] leading-relaxed border placeholder:text-text-2/70 transition-colors ui-focus disabled:bg-bg-soft disabled:text-text-2 disabled:cursor-not-allowed ${
        galat
          ? "border-danger focus:border-danger"
          : "border-line-strong focus:border-primary"
      } ${className}`}
      {...props}
    />
  );
});

export default Textarea;
