"use client";

import { useEffect, useState } from "react";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { PER_PAGE } from "@/lib/catalogShared";

/**
 * Semi-transparent overlay with skeletons shown over the product grid while a
 * filter/sort navigation is in flight. Filter controls dispatch the
 * "verna:catalog-pending" window event via runCatalogNav().
 */
export function CatalogPendingOverlay() {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const on = (e: Event) => setPending(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener("verna:catalog-pending", on);
    return () => window.removeEventListener("verna:catalog-pending", on);
  }, []);

  if (!pending) return null;
  return (
    <div
      className="absolute inset-0 z-10 grid grid-cols-2 gap-4 overflow-hidden bg-background/60 md:grid-cols-3 xl:grid-cols-4"
      aria-live="polite"
      aria-label="در حال به‌روزرسانی محصولات"
    >
      {Array.from({ length: PER_PAGE }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
