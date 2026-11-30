"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImage } from "@/components/ui/ProductImage";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { getWishlist, toggleWishlist, type WishlistItem } from "@/lib/localStore";

/**
 * Wishlist page grid. Guest users get a localStorage-backed list; the
 * server-synced version for logged-in users replaces the store behind
 * these helpers once auth is implemented.
 */
export function WishlistGrid() {
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setItems(getWishlist());
    setMounted(true);
    const onChange = () => setItems(getWishlist());
    window.addEventListener("wishlist:changed", onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener("wishlist:changed", onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  if (!mounted) return null;

  if (items.length === 0) {
    return (
      <EmptyState
        title="لیست علاقه‌مندی خالی است"
        description="با زدن آیکون قلب روی هر محصول، آن را برای بعداً ذخیره کنید."
        action={
          <Link href="/products">
            <Button variant="outline">مشاهده محصولات</Button>
          </Link>
        }
      />
    );
  }

  const remove = (item: WishlistItem) => {
    toggleWishlist(item);
    toast.success("از علاقه‌مندی‌ها حذف شد");
  };

  return (
    <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <li key={item.productId} className="group rounded-xl border border-elevated bg-surface p-3">
          <Link href={`/product/${item.slug}`} className="block">
            <ProductImage
              src={item.image ?? null}
              alt={item.name}
              width={400}
              height={400}
              className="aspect-square w-full transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </Link>
          <div className="mt-3 space-y-2">
            <Link href={`/product/${item.slug}`} className="line-clamp-1 font-bold text-foreground hover:text-gold">
              {item.name}
            </Link>
            <p className="text-gold font-bold">{formatPrice(item.price)}</p>
            <button
              onClick={() => remove(item)}
              className="flex items-center gap-1 text-xs text-muted transition-colors hover:text-red-400"
              aria-label={`حذف ${item.name} از علاقه‌مندی‌ها`}
            >
              <Trash2 size={14} aria-hidden />
              حذف
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

