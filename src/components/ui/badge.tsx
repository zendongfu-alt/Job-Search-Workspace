import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-sm px-2.5 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase",
  {
    variants: {
      variant: {
        neutral: "bg-ink-200 text-ink-700",
        accent: "bg-accent-100 text-accent-800",
        warning: "bg-violet-100 text-violet-600",
        danger: "bg-rose-100 text-rose-600",
        violet: "bg-accent-300 text-accent-800",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

type BadgeProps = React.HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
