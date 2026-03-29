import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type StatTileProps = {
  label: string;
  value: string | number;
  note: string;
  className?: string;
};

export function StatTile({ label, value, note, className }: StatTileProps) {
  return (
    <div className={cn("surface p-5", className)}>
      <div className="section-label">{label}</div>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div className="metric-value">{value}</div>
        <div className="rounded-full bg-ink-100 p-2 text-ink-600">
          <ArrowUpRight className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 text-sm leading-6 text-ink-600">{note}</p>
    </div>
  );
}
