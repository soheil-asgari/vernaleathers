"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { readLocalCart, localRemove, localSetQuantity, type CartLine } from "@/lib/clientCart";

/**
 * Slide-over mini cart. Guests read localStorage; signed-in users fetch the
 * DB cart via /api/cart. Both share the CartLine shape.
 */
export function MiniCart({
  open,
  onClose,
  signedIn,
}: {
  open: boolean;
  onClose: () => void;
  signedIn: boolean;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    if (signedIn) {
      fetch("/api/cart")
        .then((r) => r.json())
        .then((d) => setLines(Array.isArray(d.lines) ? d.lines : []))
        .catch(() => setLines([]))
        .finally(() => setLoading(false));
    } else {
      setLines(readLocalCart());
      setLoading(false);
    }
  }, [open, signedIn, pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

  const changeQty = (line: CartLine, delta: number) => {
    const next = line.quantity + delta;
    if (signedIn) {
      void fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: line.productId, variantId: line.variantId ?? null, quantity: next }),
      }).then(() => {
        setLines((ls) =>
          ls.map((l) => (l.productId === line.productId && l.variantId === line.variantId ? { ...l, quantity: next } : l))
        );
        // Header badge listens for this; fires even when quantity reaches 0.
        window.dispatchEvent(new Event("cart:server-changed"));
      });
    } else {
      localSetQuantity(line.productId, line.variantId, next);
      setLines(readLocalCart());
    }
  };

  const remove = (line: CartLine) => {
    if (signedIn) {
      void fetch("/api/cart", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: line.productId, variantId: line.variantId ?? null }),
      }).then(() => {
        setLines((ls) => ls.filter((l) => !(l.productId === line.productId && l.variantId === line.variantId)));
        window.dispatchEvent(new Event("cart:server-changed"));
      });
    } else {
      localRemove(line.productId, line.variantId);
      setLines(readLocalCart());
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/70 animate-fade-in"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          role="dialog"
          aria-modal="true"
          aria-label="سبد خرید"
        >
          <motion.aside
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "tween", duration: 0.25 }}
            className="fixed left-0 top-0 flex h-full w-96 max-w-[90vw] flex-col bg-surface shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-elevated p-4">
              <h2 className="flex items-center gap-2 font-bold text-gold-light">
                <ShoppingBag size={18} aria-hidden />
                سبد خرید
              </h2>
              <button onClick={onClose} aria-label="بستن سبد" className="rounded-lg p-1 text-muted hover:bg-elevated hover:text-foreground">
                <X size={20} aria-hidden />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loading ? (
                <p className="text-sm text-muted">در حال بارگذاری…</p>
              ) : lines.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <ShoppingBag size={40} className="text-gold-dark" aria-hidden />
                  <p className="text-sm text-muted">سبد خرید شما خالی است.</p>
                  <Link href="/products" onClick={onClose}>
                    <Button variant="outline" size="sm">مشاهده محصولات</Button>
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-elevated">
                  {lines.map((line) => (
                    <li key={`${line.productId}:${line.variantId ?? ""}`} className="flex gap-3 py-3">
                      <Link href={`/product/${line.slug}`} onClick={onClose} className="shrink-0">
                        <ProductImage src={line.image ?? null} alt={line.name} width={64} height={64} className="h-16 w-16" />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link href={`/product/${line.slug}`} onClick={onClose} className="line-clamp-1 text-sm font-bold text-foreground hover:text-gold">
                          {line.name}
                        </Link>
                        {line.color && <p className="text-xs text-muted">{line.color}</p>}
                        <p className="mt-1 text-xs text-gold">{formatPrice(line.price)}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => changeQty(line, 1)}
                              aria-label="افزایش تعداد"
                              className="flex h-7 w-7 items-center justify-center rounded border border-elevated text-foreground hover:border-gold"
                            >
                              <Plus size={13} aria-hidden />
                            </button>
                            <span className="w-6 text-center text-sm">{toFa(line.quantity)}</span>
                            <button
                              onClick={() => changeQty(line, -1)}
                              aria-label="کاهش تعداد"
                              className="flex h-7 w-7 items-center justify-center rounded border border-elevated text-foreground hover:border-gold"
                            >
                              <Minus size={13} aria-hidden />
                            </button>
                          </div>
                          <button
                            onClick={() => remove(line)}
                            aria-label={`حذف ${line.name}`}
                            className="text-muted hover:text-red-400"
                          >
                            <Trash2 size={16} aria-hidden />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {lines.length > 0 && (
              <div className="border-t border-elevated p-4">
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className="text-muted">جمع کل</span>
                  <span className="font-bold text-gold">{formatPrice(subtotal)}</span>
                </div>
                <Link href="/cart" onClick={onClose} className="block">
                  <Button className="w-full">مشاهده سبد و تسویه حساب</Button>
                </Link>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
