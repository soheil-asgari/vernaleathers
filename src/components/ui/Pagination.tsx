import Link from "next/link";
import { cn } from "@/lib/cn";
import { toFa } from "@/lib/toFa";

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChangeHref?: (page: number) => string;
  onPageChange?: (page: number) => void;
  className?: string;
}

export function Pagination({
  page,
  totalPages,
  onPageChangeHref,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );

  const itemCls = (active: boolean) =>
    cn(
      "flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm transition-colors",
      active
        ? "border-gold bg-gold text-background font-bold"
        : "border-elevated bg-surface text-foreground hover:border-gold hover:text-gold"
    );

  return (
    <nav aria-label="صفحه‌بندی" className={cn("flex items-center gap-1", className)}>
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-1">
          {i > 0 && p - pages[i - 1] > 1 && (
            <span className="px-1 text-muted">…</span>
          )}
          {onPageChangeHref ? (
            <Link href={onPageChangeHref(p)} className={itemCls(p === page)}>
              {toFa(p)}
            </Link>
          ) : (
            <button
              onClick={() => onPageChange?.(p)}
              aria-current={p === page ? "page" : undefined}
              className={itemCls(p === page)}
            >
              {toFa(p)}
            </button>
          )}
        </span>
      ))}
    </nav>
  );
}
