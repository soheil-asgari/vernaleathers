"use client";

import { useEffect } from "react";
import { pushRecentlyViewed } from "@/lib/localStore";

/** Records a product visit in localStorage (recently-viewed strip). */
export function TrackProductView({
  product,
}: {
  product: { id: string; slug: string; name: string; price: number; image: string | null };
}) {
  useEffect(() => {
    pushRecentlyViewed({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: product.image,
    });
    // Only record on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  return null;
}
