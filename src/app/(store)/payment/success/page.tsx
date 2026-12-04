import { CheckCircle2, Package } from "lucide-react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { formatPrice } from "@/lib/formatPrice";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { Button } from "@/components/ui/Button";

interface Props {
  searchParams: Promise<{ order?: string; ref?: string }>;
}

export const metadata = { title: "پرداخت موفق", robots: { index: false, follow: true } };

export default async function PaymentSuccessPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  const sp = await searchParams;
  const order = sp.order
    ? await prisma.order.findUnique({
        where: { orderNumber: sp.order },
        include: { items: { include: { product: true } } },
      })
    : null;

  // Only show to the owner (or without items if somehow linked).
  const visible = order && (!order.userId || order.userId === user?.id);

  return (
    <div className="container-site py-16">
      <Breadcrumb
        items={[
          { label: "خانه", href: "/" },
          { label: "سبد خرید", href: "/cart" },
          { label: "نتیجه پرداخت" },
        ]}
      />
      <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-gold/30 bg-surface p-8 text-center">
        <CheckCircle2 size={64} className="mx-auto text-gold" aria-hidden />
        <h1 className="mt-4 font-display text-2xl text-gold-light">پرداخت با موفقیت انجام شد</h1>
        {visible && order ? (
          <>
            <p className="mt-3 text-muted">
              سفارش شما ثبت شد و آماده‌ی پردازش و ارسال است. کد رهگیری پیامک شد.
            </p>
            <dl className="mt-6 space-y-2 text-sm">
              <div className="flex justify-between border-b border-elevated pb-2">
                <dt className="text-muted">شماره سفارش</dt>
                <dd dir="ltr" className="font-bold text-foreground">{order.orderNumber}</dd>
              </div>
              <div className="flex justify-between border-b border-elevated pb-2">
                <dt className="text-muted">شماره پیگیری پرداخت</dt>
                <dd dir="ltr" className="text-foreground">
                  {(sp.ref || order.trackingCode) ?? "—"}
                </dd>
              </div>
              <div className="flex justify-between border-b border-elevated pb-2">
                <dt className="text-muted">مبلغ پرداخت‌شده</dt>
                <dd className="text-foreground">{formatPrice(order.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">تعداد اقلام</dt>
                <dd className="text-foreground">
                  {order.items.reduce((s, i) => s + i.quantity, 0)} عدد
                </dd>
              </div>
            </dl>
            <ul className="mt-4 space-y-1 text-right text-sm text-muted" aria-label="اقلام سفارش">
              {order.items.map((item) => (
                <li key={item.id}>
                  {item.nameSnapshot} × {item.quantity}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex justify-center gap-3">
              <Link href={`/account/orders/${order.orderNumber}`}>
                <Button variant="primary">جزئیات سفارش</Button>
              </Link>
              <Link href="/products">
                <Button variant="outline">ادامه خرید</Button>
              </Link>
            </div>
          </>
        ) : (
          <p className="mt-3 text-muted">
            برای مشاهده جزئیات سفارش وارد حساب خود شوید.
          </p>
        )}
      </div>
      <p className="mx-auto mt-6 flex max-w-xl items-center justify-center gap-2 text-xs text-muted">
        <Package size={14} aria-hidden /> رسید پرداخت در بخش «سفارش‌های من» قابل مشاهده است.
      </p>
    </div>
  );
}
