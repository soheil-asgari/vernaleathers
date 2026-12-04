import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { ORDER_STATUS_LABELS, ORDER_TIMELINE, orderStatusStep } from "@/lib/orderStatus";
import { cn } from "@/lib/cn";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) return null;
  const { orderNumber } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: {
      items: { include: { product: { select: { slug: true, images: { take: 1, orderBy: { sortOrder: "asc" } } } } } },
    },
  });
  if (!order || order.userId !== user.id) notFound();

  const address = JSON.parse(order.addressJson) as {
    fullName: string;
    phone: string;
    province: string;
    city: string;
    postalCode: string;
    addressLine: string;
  };

  const currentStep = orderStatusStep(order.status);
  const cancelled = order.status === "CANCELLED" || order.status === "REFUNDED";

  return (
    <div className="space-y-6">
      <div>
        <Link href="/account/orders" className="text-sm text-muted hover:text-gold">
          ← بازگشت به سفارش‌ها
        </Link>
        <h1 className="mt-2 font-display text-2xl text-gold-light" dir="ltr">
          {order.orderNumber}
        </h1>
        <p className="mt-1 text-sm text-muted">{formatJalaliDateTime(order.createdAt)}</p>
      </div>

      {/* Status timeline */}
      <section aria-label="وضعیت سفارش" className="rounded-xl border border-elevated bg-surface p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-bold text-foreground">وضعیت سفارش</h2>
          <span className="rounded-full bg-gold/10 px-3 py-1 text-xs text-gold">
            {ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS] ?? order.status}
          </span>
        </div>
        {cancelled ? (
          <p className="flex items-center gap-2 text-sm text-red-400">
            <XCircle size={16} aria-hidden />
            این سفارش {ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS] ?? "لغو شده"} است.
          </p>
        ) : (
          <ol className="grid grid-cols-6 gap-1 text-center" aria-label="مراحل سفارش">
            {ORDER_TIMELINE.map((s, i) => {
              const done = i <= currentStep;
              return (
                <li key={s.key} className="flex flex-col items-center gap-1">
                  {done ? (
                    <CheckCircle2 size={20} className="text-gold" aria-hidden />
                  ) : (
                    <Circle size={20} className="text-elevated" aria-hidden />
                  )}
                  <span className={cn("text-[10px] leading-tight", done ? "text-gold" : "text-muted")}>
                    {s.label}
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {order.trackingCode && (
          <p className="mt-4 text-sm text-foreground/85">
            کد رهگیری پستی: <span dir="ltr">{order.trackingCode}</span>
          </p>
        )}
      </section>

      {/* Items */}
      <section aria-label="اقلام سفارش" className="rounded-xl border border-elevated bg-surface p-5">
        <h2 className="mb-4 font-bold text-foreground">اقلام سفارش</h2>
        <ul className="divide-y divide-elevated">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <Link href={`/product/${item.product?.slug ?? ""}`} className="min-w-0 flex-1 truncate text-foreground/85 hover:text-gold">
                {item.nameSnapshot} <span className="text-muted">× {toFa(item.quantity)}</span>
              </Link>
              <span className="shrink-0 font-bold text-gold">{formatPrice(item.priceSnapshot * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-elevated pt-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted">جمع کالاها</dt>
            <dd>{formatPrice(order.subtotal)}</dd>
          </div>
          {order.discountTotal > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted">تخفیف</dt>
              <dd className="text-gold">−{formatPrice(order.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">هزینه ارسال</dt>
            <dd>{order.shippingCost === 0 ? "رایگان" : formatPrice(order.shippingCost)}</dd>
          </div>
          <div className="flex justify-between border-t border-elevated pt-2 text-base font-bold">
            <dt>مبلغ کل</dt>
            <dd className="text-gold">{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </section>

      {/* Address */}
      <section aria-label="آدرس تحویل" className="rounded-xl border border-elevated bg-surface p-5 text-sm">
        <h2 className="mb-2 font-bold text-foreground">آدرس تحویل</h2>
        <p className="leading-7 text-muted">
          {address.fullName} — <span dir="ltr">{address.phone}</span>
          <br />
          {address.province}، {address.city}، {address.addressLine} — کد پستی {toFa(address.postalCode)}
        </p>
      </section>
    </div>
  );
}
