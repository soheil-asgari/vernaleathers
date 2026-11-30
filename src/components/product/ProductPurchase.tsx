"use client";

import { useEffect, useState } from "react";
import { Heart, Minus, Plus, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { isInWishlist, toggleWishlist } from "@/lib/localStore";
import { addLine, localAdd, type CartLine } from "@/lib/clientCart";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import type { ProductDetail } from "@/lib/catalog";
import { cn } from "@/lib/cn";

interface Props {
  product: ProductDetail;
  signedIn?: boolean;
}

/**
 * Interactive purchase panel: color/variant selector, quantity stepper,
 * add-to-cart and add-to-wishlist. Also feeds the sticky mobile bar via
 * the shared "cart:changed" event (Header reads the count itself).
 */
export function ProductPurchase({ product, signedIn = false }: Props) {
  const variants = product.variants;
  const [variantId, setVariantId] = useState<string | undefined>(variants[0]?.id);
  const [quantity, setQuantity] = useState(1);
  const [wishlisted, setWishlisted] = useState(false);

  useEffect(() => {
    setWishlisted(isInWishlist(product.id));
  }, [product.id]);

  const variant = variants.find((v) => v.id === variantId);
  const price = variant?.priceOverride ?? product.price;
  const compare = product.compareAtPrice && product.compareAtPrice > price ? product.compareAtPrice : null;
  const stock = variant?.stock ?? 0;

  const handleAddToCart = async () => {
    if (!variant || stock <= 0) {
      toast.error("این رنگ فعلاً موجود نیست");
      return;
    }
    const line: Omit<CartLine, "quantity"> = {
      productId: product.id,
      variantId: variant.id,
      slug: product.slug,
      name: product.name,
      price,
      image: product.images[0]?.url ?? null,
      color: variant.color,
    };
    const res = await addLine(signedIn, line, quantity);
    if (!res.ok) {
      toast.error(res.error ?? "خطا در افزودن به سبد");
      return;
    }
    toast.success(`${quantity} عدد به سبد خرید اضافه شد`);
  };

  const handleWish = () => {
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

  const discount =
    compare !== null ? Math.round(((compare - price) / compare) * 100) : null;

  return (
    <div className="space-y-5">
      {/* Price */}
      <div className="flex items-center gap-4">
        <span className="text-2xl font-bold text-gold">{formatPrice(price)}</span>
        {compare && (
          <>
            <span className="text-sm text-muted line-through">{formatPrice(compare)}</span>
            <span className="rounded-full bg-gold px-2 py-1 text-xs font-bold text-background">
              ٪{new Intl.NumberFormat("fa-IR").format(discount ?? 0)}
            </span>
          </>
        )}
      </div>

      {/* Stock state */}
      {variant && (
        <p className={cn("text-sm", stock > 0 ? "text-gold-light" : "text-muted")}>
          {stock > 0
            ? stock > 3
              ? "موجود در انبار"
              : `تنها ${toFa(stock)} عدد باقی مانده`
            : "این رنگ ناموجود است"}
        </p>
      )}

      {/* Color (variant) selector */}
      {variants.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-bold text-foreground">رنگ: {variant?.color}</h3>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="انتخاب رنگ">
            {variants.map((v) => (
              <button
                key={v.id}
                role="radio"
                aria-checked={v.id === variantId}
                onClick={() => {
                  setVariantId(v.id);
                  setQuantity(1);
                }}
                className={cn(
                  "rounded-lg border px-4 py-2 text-sm transition-colors",
                  v.id === variantId
                    ? "border-gold bg-gold/10 text-gold"
                    : "border-elevated bg-surface text-foreground/80 hover:border-gold/50",
                  v.stock <= 0 && "opacity-40"
                )}
              >
                {v.color}
                {v.stock <= 0 && " (ناموجود)"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quantity */}
      <div>
        <h3 className="mb-2 text-sm font-bold text-foreground">تعداد</h3>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="کاهش تعداد"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-elevated bg-surface text-foreground hover:border-gold"
          >
            <Minus size={16} aria-hidden />
          </button>
          <span className="w-10 text-center font-bold">{toFa(quantity)}</span>
          <button
            onClick={() => setQuantity((q) => Math.min(stock || 10, q + 1))}
            aria-label="افزایش تعداد"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-elevated bg-surface text-foreground hover:border-gold"
          >
            <Plus size={16} aria-hidden />
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <Button
          size="lg"
          className="flex-1"
          onClick={handleAddToCart}
          disabled={!variant || stock <= 0}
          aria-label="افزودن به سبد خرید"
        >
          <ShoppingBag size={18} aria-hidden />
          افزودن به سبد خرید
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={handleWish}
          aria-label={wishlisted ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها"}
          aria-pressed={wishlisted}
          className="px-4"
        >
          <Heart size={18} fill={wishlisted ? "currentColor" : "none"} aria-hidden />
        </Button>
      </div>
    </div>
  );
}

/** Sticky mobile add-to-cart bar (fixed to viewport bottom on small screens). */
export function StickyMobileBar({ product, signedIn = false }: Props) {
  const variant = product.variants.find((v) => v.stock > 0) ?? product.variants[0];
  const price = variant?.priceOverride ?? product.price;
  const inStock = variant ? variant.stock > 0 : false;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-elevated bg-background/95 p-3 backdrop-blur md:hidden">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-muted">{product.name}</p>
          <p className="font-bold text-gold">{formatPrice(price)}</p>
        </div>
        <Button
          onClick={async () => {
            if (!inStock) {
              toast.error("این محصول فعلاً موجود نیست");
              return;
            }
            await addLine(
              signedIn,
              {
                productId: product.id,
                variantId: variant!.id,
                slug: product.slug,
                name: product.name,
                price,
                image: product.images[0]?.url ?? null,
                color: variant!.color,
              },
              1
            );
            toast.success("به سبد خرید اضافه شد");
          }}
          disabled={!inStock}
          aria-label="افزودن به سبد خرید"
        >
          <ShoppingBag size={16} aria-hidden />
          افزودن به سبد
        </Button>
      </div>
    </div>
  );
}
