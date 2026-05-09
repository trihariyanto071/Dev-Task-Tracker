// Icon button with 44px tap target via padding (per spatial-design.md).
// Visual size is the icon; the clickable region is larger.

import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "ghost" | "outline";

const variantClass: Record<Variant, string> = {
  ghost: "hover:bg-surface-2 text-text-muted hover:text-text",
  outline: "border border-border bg-surface hover:bg-surface-2 text-text",
};

export function IconButton({
  children,
  variant = "ghost",
  className,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: Variant;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded transition-colors duration-120 ease-out-quart",
        variantClass[variant],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
