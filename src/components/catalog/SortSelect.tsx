"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";
import { ArrowUpDown } from "lucide-react";
import { SORT_LABELS, type SortKey } from "@/lib/catalogShared";
import { buildCatalogQuery } from "@/lib/catalogParams";
import { runCatalogNav } from "@/lib/catalogPending";

const order: SortKey[] = ["newest", "popular", "bestselling", "cheapest", "expensive"];

export function SortSelect() {
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, startTransition] = useTransition();
  const current = (sp.get("sort") as SortKey) || "newest";

  const onChange = useCallback(
    (sort: SortKey) => {
      const qs = buildCatalogQuery(new URLSearchParams(sp.toString()), { sort, page: 1 });
      // Signals the grid overlay; router.push inside a transition keeps the
      // current page rendered until the new one is ready (no blank refresh).
      startTransition(() => {
        void runCatalogNav(() => router.push(qs ? `?${qs}` : "?", { scroll: false }));
      });
    },
    [router, sp]
  );

  return (
    <label className="flex items-center gap-2 text-sm text-muted" data-pending={pending || undefined}>
      <ArrowUpDown size={16} className="text-gold" aria-hidden />
      <span className="sr-only">مرتب‌سازی</span>
      <select
        value={current}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="cursor-pointer rounded-lg border border-elevated bg-surface px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
        aria-label="مرتب‌سازی محصولات"
      >
        {order.map((key) => (
          <option key={key} value={key} className="bg-surface">
            {SORT_LABELS[key]}
          </option>
        ))}
      </select>
    </label>
  );
}
