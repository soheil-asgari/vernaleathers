import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PayPendingOrder } from "@/components/payment/PayPendingOrder";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { OrderStatus } from "@/lib/constants";

export const metadata: Metadata = {
  title: "سفارش ثبت شد",
  robots: { index: false, follow: true },
};

export default async function OrderSuccessPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const user = await getCurrentUser();
  const { orderNumber } = await params;
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    include: { items: true },
  });
  if (!order || (user && order.userId !== user.id)) notFound();

  const paid = order.status !== OrderStatus.PENDING;

  return (
    <div className="container-site flex flex-col items-center py-20 text-center">
      <CheckCircle2 size={56} className="text-gold" aria-hidden />
      <h1 className="mt-4 font-display text-3xl text-gold-light">سفارش شما ثبت شد</h1>
      <p className="mt-2 text-sm text-muted">
        شماره سفارش: <span dir="ltr">{order.orderNumber}</span>
      </p>
      <p className="mt-4 max-w-md text-sm leading-7 text-foreground/85">
        مبلغ قابل پرداخت: {formatPrice(order.total)}
        {paid
          ? " — پرداخت انجام شده است."
          : " — برای نهایی شدن سفارش، پرداخت را در درگاه زرین‌پال تکمیل کنید."}
      </p>

      {!paid && user && order.userId === user.id && (
        <div className="mt-6">
          <PayPendingOrder orderNumber={order.orderNumber} />
        </div>
      )}
      {!paid && !user && (
        <Link href="/auth/login" className="mt-6">
          <Button variant="primary">
            <span className="flex items-center gap-2">
              <Wallet size={16} aria-hidden /> ورود و پرداخت
            </span>
          </Button>
        </Link>
      )}

      <div className="mt-8 flex gap-3">
        <Link href="/account/orders">
          <Button variant="outline">مشاهده سفارش‌ها</Button>
        </Link>
        <Link href="/products">
          <Button variant={paid ? "primary" : "outline"}>ادامه خرید</Button>
        </Link>
      </div>
      <p className="mt-6 text-xs text-muted">
        {toFa(order.items.length)} قلم کالا در این سفارش ثبت شده است.
      </p>
    </div>
  );
}
