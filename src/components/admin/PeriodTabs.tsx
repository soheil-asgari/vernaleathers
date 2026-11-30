"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";

const PERIODS = [
  { key: "today", label: "امروز" },
  { key: "7d", label: "۷ روز" },
  { key: "30d", label: "۳۰ روز" },
  { key: "custom", label: "بازه دلخواه" },
] as const;

export function PeriodTabs({ period }: { period: string }) {
  const pathname = usePathname();
  const sp = useSearchParams();

  const hrefFor = (key: string) => {
    const params = new URLSearchParams(sp.toString());
    if (key === "custom") {
      if (!params.has("from")) {
        const to = new Date();
        const from = new Date(to.getTime() - 13 * 86_400_000);
        params.set("from", from.toISOString().slice(0, 10));
        params.set("to", to.toISOString().slice(0, 10));
      }
    } else {
      params.delete("from");
      params.delete("to");
    }
    params.set("period", key);
    return `${pathname}?${params.toString()}`;
  };

  return (
    <nav aria-label="بازه گزارش" className="flex flex-wrap items-center gap-1 rounded-xl border border-elevated bg-surface p-1">
      {PERIODS.map((p) => (
        <Link
          key={p.key}
          href={hrefFor(p.key)}
          aria-current={period === p.key ? "true" : undefined}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs transition-colors",
            period === p.key ? "bg-gold text-background font-bold" : "text-muted hover:bg-elevated hover:text-foreground"
          )}
        >
          {p.label}
        </Link>
      ))}
      {period === "custom" && (
        <span className="pr-2 text-xs text-muted">
          {toFaDate(sp.get("from"))} تا {toFaDate(sp.get("to"))}
        </span>
      )}
    </nav>
  );
}

function toFaDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "short" }).format(new Date(iso));
}
