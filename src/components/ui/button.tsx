import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary: "bg-emerald text-white hover:bg-emerald-deep disabled:bg-line-strong",
  secondary: "border border-line-strong bg-white text-ink hover:border-ink disabled:text-line-strong",
  quiet: "text-emerald-deep underline-offset-4 hover:underline disabled:text-line-strong",
  danger: "bg-red text-white hover:brightness-90",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;

export const buttonClass = (variant: ButtonVariant = "primary", small = false) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors",
    small ? "min-h-9 text-sm" : "min-h-11 text-[0.9375rem]",
    variant === "quiet" ? "px-1" : small ? "px-3" : "px-4",
    VARIANTS[variant],
  );

export function Button({
  variant,
  small,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: ButtonVariant; small?: boolean }) {
  return <button type={type} className={cn(buttonClass(variant, small), className)} {...props} />;
}
