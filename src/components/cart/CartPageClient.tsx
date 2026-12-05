"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImage } from "@/components/ui/ProductImage";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { readLocalCart, localRemove, localSetQuantity, type CartLine } from "@/lib/clientCart";

interface DBLine extends CartLine {
  id: string;
  stock: number;
  inStock: boolean;
}

export function CartPageClient({
  signedIn,
  initialLines,
}: {
  signedIn: boolean;
  initialLines: DBLine[] | null;
}) {
  const [lines, setLines] = useState<DBLine[]>(
    initialLines ?? []
  );
  const [mounted, setMounted] = useState(signedIn);
  const [discount, setDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [checking, setChecking] = useState(false);

  const toDbLines = (local: CartLine[]): DBLine[] =>
    local.map((l) => ({
      ...l,
      id: `${l.productId}:${l.variantId ?? "-"}`,
      stock: 99,
      inStock: true,
    }));

  // Guests hydrate from localStorage and stay in sync with cart events.
  useEffect(() => {
    if (signedIn) return;
    setLines(toDbLines(readLocalCart()));
    setMounted(true);
    const sync = () => setLines(toDbLines(readLocalCart()));
    window.addEventListener("cart:changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("cart:changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, [signedIn]);

  // Signed-in users refetch /api/cart when a server cart event fires.
  useEffect(() => {
    if (!signedIn) return;
    const sync = async () => {
      try {
        const res = await fetch("/api/cart");
        const data = await res.json();
        if (Array.isArray(data.lines)) setLines(data.lines as DBLine[]);
      } catch {
        /* ignore transient errors */
      }
    };
    window.addEventListener("cart:server-changed", sync);
    return () => window.removeEventListener("cart:server-changed", sync);
  }, [signedIn]);

  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const discountAmount = discount?.amount ?? 0;
  const payable = subtotal - discountAmount;

  const changeQty = async (line: DBLine, next: number) => {
    if (signedIn) {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: line.productId, variantId: line.variantId ?? null, quantity: next }),
      });
      const data = await res.json();
      if (!data.ok) {
        toast.error(data.error ?? "خطا در به‌روزرسانی");
        return;
      }
      setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, quantity: next } : l)));
      window.dispatchEvent(new Event("cart:server-changed"));
    } else {
      localSetQuantity(line.productId, line.variantId, next);
      setLines((ls) => ls.map((l) => (l.id === line.id ? { ...l, quantity: next } : l)));
    }
    setDiscount(null); // revalidate discount on cart change
  };

  const removeLine = async (line: DBLine) => {
    if (signedIn) {
      await fetch("/api/cart", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: line.productId, variantId: line.variantId ?? null }),
      });
      window.dispatchEvent(new Event("cart:server-changed"));
    } else {
      localRemove(line.productId, line.variantId);
    }
    setLines((ls) => ls.filter((l) => l.id !== line.id));
    setDiscount(null);
  };

  const checkCode = async () => {
    if (!codeInput.trim()) return;
    setChecking(true);
    // Subtotal is computed server-side from the real cart — only the code is sent.
    const res = await fetch("/api/cart/discount", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: codeInput }),
    });
    const data = await res.json();
    setChecking(false);
    if (!data.ok) {
      toast.error(data.error ?? "کد تخفیف معتبر نیست");
      return;
    }
    setDiscount({ code: codeInput.trim().toUpperCase(), amount: data.discount });
    toast.success("کد تخفیف اعمال شد");
  };

  if (!mounted) return null;

  if (lines.length === 0) {
    return (
      <div className="container-site py-10">
        <Breadcrumb items={[{ label: "خانه", href: "/" }, { label: "سبد خرید" }]} />
        <div className="mt-8">
          <EmptyState
            title="سبد خرید شما خالی است"
            description="هنوز محصولی به سبد خرید اضافه نکرده‌اید."
            action={
              <Link href="/products">
                <Button>مشاهده محصولات</Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="container-site py-10">
      <Breadcrumb items={[{ label: "خانه", href: "/" }, { label: "سبد خرید" }]} />
      <h1 className="mt-4 font-display text-3xl text-gold-light">سبد خرید</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* Lines */}
        <ul className="space-y-4">
          {lines.map((line) => (
            <li
              key={line.id}
              className="flex gap-4 rounded-xl border border-elevated bg-surface p-4"
            >
              <Link href={`/product/${line.slug}`} className="shrink-0">
                <ProductImage src={line.image ?? null} alt={line.name} width={96} height={96} className="h-24 w-24" />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/product/${line.slug}`} className="font-bold text-foreground hover:text-gold">
                      {line.name}
                    </Link>
                    {line.color && <p className="mt-1 text-xs text-muted">رنگ: {line.color}</p>}
                    {!line.inStock && <p className="mt-1 text-xs text-red-400">موجودی این محصول تغییر کرده است</p>}
                  </div>
                  <button
                    onClick={() => removeLine(line)}
                    aria-label={`حذف ${line.name}`}
                    className="text-muted hover:text-red-400"
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => changeQty(line, line.quantity + 1)}
                      aria-label="افزایش تعداد"
                      className="flex h-8 w-8 items-center justify-center rounded border border-elevated hover:border-gold"
                    >
                      <Plus size={14} aria-hidden />
                    </button>
                    <span className="w-8 text-center text-sm font-bold">{toFa(line.quantity)}</span>
                    <button
                      onClick={() => changeQty(line, line.quantity - 1)}
                      aria-label="کاهش تعداد"
                      className="flex h-8 w-8 items-center justify-center rounded border border-elevated hover:border-gold"
                    >
                      <Minus size={14} aria-hidden />
                    </button>
                  </div>
                  <p className="font-bold text-gold">{formatPrice(line.price * line.quantity)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Summary */}
        <aside className="h-fit rounded-xl border border-elevated bg-surface p-5" aria-label="خلاصه سفارش">
          <h2 className="mb-4 font-bold text-gold-light">خلاصه سفارش</h2>

          {/* Discount code */}
          <div className="mb-4 space-y-2">
            <label htmlFor="discount-code" className="text-sm text-foreground/90">
              کد تخفیف
            </label>
            <div className="flex gap-2">
              <input
                id="discount-code"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="مثلاً WELCOME"
                dir="ltr"
                className="h-10 flex-1 rounded-lg border border-elevated bg-background px-3 text-sm uppercase focus:border-gold focus:outline-none"
              />
              <Button variant="outline" size="sm" onClick={checkCode} disabled={checking}>
                اعمال
              </Button>
            </div>
            {discount && (
              <p className="text-xs text-gold">
                کد {discount.code} اعمال شد ({formatPrice(discount.amount)} تخفیف)
              </p>
            )}
          </div>

          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">جمع کالاها</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            {discount && (
              <div className="flex justify-between">
                <dt className="text-muted">تخفیف</dt>
                <dd className="text-gold">−{formatPrice(discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-elevated pt-3 text-base font-bold">
              <dt>مبلغ قابل پرداخت</dt>
              <dd className="text-gold">{formatPrice(payable)}</dd>
            </div>
          </dl>

          <Link href="/checkout" className="mt-5 block">
            <Button className="w-full" size="lg" disabled={lines.some((l) => !l.inStock)}>
              ادامه فرآیند خرید
            </Button>
          </Link>
          <p className="mt-3 text-center text-xs text-muted">
            هزینه ارسال در مرحله بعد، بر اساس آدرس و روش ارسال محاسبه می‌شود.
          </p>
        </aside>
      </div>
    </div>
  );
}
