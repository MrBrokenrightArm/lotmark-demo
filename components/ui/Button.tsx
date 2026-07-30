"use client";
import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "destructive";

export function Button({
  variant = "secondary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; children: ReactNode }) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 font-sans font-semibold rounded-sm border whitespace-nowrap",
        "transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        size === "sm" && "h-[30px] px-2.5 text-[12px]",
        size === "md" && "h-9 px-3.5 text-[13px]",
        size === "lg" && "h-10 px-4 text-[13px]",
        variant === "primary" && "bg-brand-600 text-on-brand border-transparent hover:bg-brand-700",
        variant === "secondary" && "bg-surface text-ink border-border-strong hover:bg-surface-2",
        variant === "ghost" && "bg-transparent text-ink-muted border-transparent hover:bg-surface-2 hover:text-ink",
        variant === "destructive" && "bg-surface text-critical border-critical hover:bg-critical-fill",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
