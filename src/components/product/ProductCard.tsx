"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, ShoppingBag } from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { isInWishlist, toggleWishlist } from "@/lib/localStore";
import { localAdd } from "@/lib/clientCart";
import type { CatalogProduct } from "@/lib/catalog";
import { cn } from "@/lib/cn";

export function ProductCard({ product, priority = false }: { product: CatalogProduct; priority?: boolean }) {
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : null;

  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    setWishlisted(isInWishlist(product.id));
  }, [product.id]);

  const inStock = (product.variants ?? []).some((v) => v.stock > 0);

  const quickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    localAdd({
      productId: product.id,
      variantId: product.variants?.[0]?.id ?? null,
      slug: product.slug,
      name: product.name,
      price: product.variants?.[0]?.priceOverride ?? product.price,
      image: product.images[0]?.url ?? null,
      color: product.variants?.[0]?.color,
    });
    toast.success("محصول به سبد خرید اضافه شد");
  };

  const toggleWish = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const added = toggleWishlist({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: product.images[0]?.url ?? null,
    });
    setWishlisted(added);
    toast.success(added ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد");
  };

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group block rounded-xl border border-elevated bg-surface p-3 transition-all duration-300 hover:-translate-y-1 hover:border-gold/40 hover:shadow-lg hover:shadow-gold/5"
    >
      <div className="relative">
        <ProductImage
          src={product.images[0]?.url ?? null}
          alt={product.images[0]?.alt ?? product.name}
          width={400}
          height={400}
          priority={priority}
          className="aspect-square w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {discount && (
          <span className="absolute right-2 top-2 rounded-full bg-gold px-2 py-1 text-xs font-bold text-background">
            ٪{new Intl.NumberFormat("fa-IR").format(discount)}
          </span>
        )}
        {!inStock && (
          <span className="absolute left-2 top-2 rounded-full bg-elevated px-2 py-1 text-xs text-muted">
            ناموجود
          </span>
        )}
        {/* Hover actions */}
        <div className="absolute inset-x-2 bottom-2 flex translate-y-2 items-center justify-between gap-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            onClick={quickAdd}
            disabled={!inStock}
            aria-label={`افزودن ${product.name} به سبد خرید`}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-gold text-sm font-bold text-background transition-colors hover:bg-gold-light disabled:opacity-40"
          >
            <ShoppingBag size={16} aria-hidden />
            افزودن به سبد
          </button>
          <button
            onClick={toggleWish}
            aria-label={wishlisted ? `حذف ${product.name} از علاقه‌مندی‌ها` : `افزودن ${product.name} به علاقه‌مندی‌ها`}
            aria-pressed={wishlisted}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg border transition-colors",
              wishlisted
                ? "border-gold bg-gold text-background"
                : "border-elevated bg-background/80 text-foreground hover:border-gold hover:text-gold"
            )}
          >
            <Heart size={16} fill={wishlisted ? "currentColor" : "none"} aria-hidden />
          </button>
        </div>
      </div>
      <div className="mt-4 space-y-2">
        <p className="text-xs text-muted">{product.category.name}</p>
        <h3 className="line-clamp-1 font-bold text-foreground transition-colors group-hover:text-gold-light">
          {product.name}
        </h3>
        <div className="flex items-center gap-3">
          <span className="text-gold font-bold">{formatPrice(product.price)}</span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="text-xs text-muted line-through">{formatPrice(product.compareAtPrice)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
