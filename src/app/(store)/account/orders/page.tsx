import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { ORDER_STATUS_LABELS, orderStatusStep } from "@/lib/orderStatus";
import { OrderStatus } from "@/lib/constants";
import { PayPendingOrder } from "@/components/payment/PayPendingOrder";

export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { items: { select: { nameSnapshot: true, quantity: true } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">سفارش‌ها</h1>

      {orders.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gold/30 bg-surface p-6 text-sm text-muted">
          هنوز سفارشی ثبت نکرده‌اید.
        </p>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl border border-elevated bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link href={`/account/orders/${o.orderNumber}`} className="font-bold text-foreground hover:text-gold" dir="ltr">
                    {o.orderNumber}
                  </Link>
                  <p className="mt-1 text-xs text-muted">{formatJalali(o.createdAt)}</p>
                </div>
                <div className="text-left">
                  <span className="rounded-full bg-gold/10 px-3 py-1 text-xs text-gold">
                    {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ?? o.status}
                  </span>
                  <p className="mt-1 font-bold text-gold">{formatPrice(o.total)}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-1 text-sm text-muted">
                {o.items.map((i) => `${i.nameSnapshot} × ${new Intl.NumberFormat("fa-IR").format(i.quantity)}`).join("، ")}
              </p>
              <p className="mt-1 text-xs text-muted">
                مرحله {new Intl.NumberFormat("fa-IR").format(orderStatusStep(o.status))} از ۶
              </p>
              {o.status === OrderStatus.PENDING && (
                <div className="mt-3">
                  <PayPendingOrder orderNumber={o.orderNumber} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
