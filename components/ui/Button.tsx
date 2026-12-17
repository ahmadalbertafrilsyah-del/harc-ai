"use client";

import {
  cloneElement,
  forwardRef,
  isValidElement,
  type ButtonHTMLAttributes,
  type ReactElement,
  type ReactNode,
} from "react";

export type ButtonVariant = "primary" | "secondary" | "secondary-ink" | "ghost" | "danger";
export type ButtonSize = "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
  fullWidth?: boolean;
  children?: ReactNode;
};

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-primary text-white border-2 border-primary hover:bg-primary-hover hover:border-primary-hover font-extrabold",
  secondary:
    "bg-bg text-ink border-2 border-line-strong hover:border-ink hover:bg-bg-soft font-bold",
  "secondary-ink":
    "bg-bg text-ink border-2 border-ink hover:bg-bg-soft font-bold",
  ghost:
    "bg-transparent text-ink border-2 border-transparent hover:bg-mint hover:text-brand font-bold",
  danger:
    "bg-danger text-white border-2 border-danger hover:opacity-90 font-extrabold",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: "min-h-[48px] px-5 text-[15px] rounded-[12px] gap-2",
  lg: "min-h-[56px] px-6 text-[16px] rounded-[14px] gap-2.5",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    asChild = false,
    fullWidth = false,
    className = "",
    children,
    type = "button",
    ...props
  },
  ref
) {
  const classes = [
    "inline-flex items-center justify-center whitespace-nowrap transition-[background-color,border-color,color,transform,opacity] duration-150 ui-focus active:[transform:translateY(1px)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (asChild && isValidElement(children)) {
    const child = children as ReactElement<{ className?: string }>;
    return cloneElement(child, {
      className: [classes, child.props.className].filter(Boolean).join(" "),
    });
  }

  return (
    <button ref={ref} type={type} className={classes} {...props}>
      {children}
    </button>
  );
});

export default Button;
