import type * as React from "react";
import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className="space-y-2">
        {eyebrow ? <div className="section-label">{eyebrow}</div> : null}
        <div className="font-display text-[24px] font-semibold tracking-[-0.04em] text-ink-950">
          {title}
        </div>
        {description ? (
          <p className="max-w-2xl text-sm leading-6 text-ink-600">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
