"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/formatPrice";
import { getRecentlyViewed, type WishlistItem } from "@/lib/localStore";

/** Horizontally scrolled "recently viewed" strip, persisted in localStorage. */
export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const [items, setItems] = useState<WishlistItem[]>([]);

  useEffect(() => {
    setItems(getRecentlyViewed().filter((i) => i.productId !== excludeId).slice(0, 8));
  }, [excludeId]);

  if (items.length === 0) return null;

  return (
    <section aria-label="بازدیدهای اخیر" className="mt-16">
      <h2 className="mb-6 font-display text-2xl text-gold-light">بازدیدهای اخیر</h2>
      <ul className="flex gap-4 overflow-x-auto pb-2">
        {items.map((item) => (
          <li key={item.productId} className="w-40 shrink-0">
            <Link href={`/product/${item.slug}`} className="group block">
              <ProductImage
                src={item.image ?? null}
                alt={item.name}
                width={160}
                height={160}
                className="aspect-square w-full transition-transform group-hover:scale-[1.03]"
              />
              <p className="mt-2 line-clamp-1 text-sm text-foreground group-hover:text-gold">{item.name}</p>
              <p className="text-xs text-gold">{formatPrice(item.price)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
