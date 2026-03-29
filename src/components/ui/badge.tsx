import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  [
    "inline-flex items-center rounded-sm px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase",
    "transition-all duration-200",
  ].join(" "),
  {
    variants: {
      variant: {
        neutral: [
          "bg-ink-200 text-ink-700",
          "dark:bg-ink-200/80 dark:text-ink-300",
        ].join(" "),
        accent: [
          "bg-accent-100 text-accent-800",
          "dark:bg-accent-800/20 dark:text-accent-300",
        ].join(" "),
        warning: [
          "bg-violet-100 text-violet-600",
          "dark:bg-violet-600/20 dark:text-violet-300",
        ].join(" "),
        danger: [
          "bg-rose-100 text-rose-600",
          "dark:bg-rose-600/20 dark:text-rose-300",
        ].join(" "),
        violet: [
          "bg-accent-300 text-accent-800",
          "dark:bg-accent-800/30 dark:text-accent-200",
        ].join(" "),
        success: [
          "bg-emerald-100 text-emerald-700",
          "dark:bg-emerald-700/20 dark:text-emerald-300",
        ].join(" "),
      },
      animation: {
        none: "",
        pulse: "animate-pulse",
        glow: "animate-pulse-glow",
      },
    },
    defaultVariants: {
      variant: "neutral",
      animation: "none",
    },
  },
);

type BadgeProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, animation, ...props }: BadgeProps) {
  return (
    <div
      className={cn(badgeVariants({ variant, animation }), className)}
      {...props}
    />
  );
}
