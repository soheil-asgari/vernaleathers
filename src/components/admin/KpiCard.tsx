import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { toFa } from "@/lib/toFa";

interface Props {
  icon: LucideIcon;
  label: string;
  value: string;
  /** Percent change vs previous period, or null when not computable. */
  delta?: number | null;
  hint?: string;
}

export function KpiCard({ icon: Icon, label, value, delta, hint }: Props) {
  return (
    <div className="rounded-xl border border-elevated bg-surface p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold/15 text-gold" aria-hidden>
          <Icon size={18} />
        </span>
      </div>
      <p className="mt-2 text-lg font-bold text-foreground">{value}</p>
      <div className="mt-1 text-xs">
        {delta !== null && delta !== undefined ? (
          <span className={cn("font-bold", delta >= 0 ? "text-emerald-400" : "text-red-400")}>
            {delta >= 0 ? "↑" : "↓"} {toFa(Math.abs(delta))}٪
            <span className="font-normal text-muted"> نسبت به دوره قبل</span>
          </span>
        ) : hint ? (
          <span className="text-muted">{hint}</span>
        ) : null}
      </div>
    </div>
  );
}
