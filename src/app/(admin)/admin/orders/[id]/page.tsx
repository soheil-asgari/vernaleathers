import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { getSettings } from "@/lib/settings";
import { OrderStatus } from "@/lib/constants";
import { OrderControls } from "./OrderControls";
import { ReviewRefundButton } from "./ReviewRefundButton";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "جزئیات سفارش" };

export default async function AdminOrderDetailPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, phone: true, email: true } },
        items: {
          include: {
            product: { select: { slug: true } },
          },
        },
        payments: { orderBy: { createdAt: "asc" } },
        events: { orderBy: { createdAt: "asc" }, include: { admin: { select: { name: true } } } },
      },
    }),
    getSettings(),
  ]);
  if (!order) notFound();

  const address = safeParse(order.addressJson);
  const paidPayment = order.payments.find((p) => p.status === "SUCCESS");
  const reviewPayments = order.payments.filter((p) => p.status === "NEEDS_REVIEW");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-gold-light">
            سفارش <span dir="ltr">{order.orderNumber}</span>
          </h1>
          <p className="mt-1 text-sm text-muted">{formatJalaliDateTime(order.createdAt)}</p>
        </div>
        <div className="flex gap-2 print:hidden">
          <a
            href={`/admin/orders/${order.id}/invoice`}
            target="_blank"
            rel="noopener"
            className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold/10"
          >
            چاپ فاکتور
          </a>
          <a
            href={`/admin/orders/${order.id}/label`}
            target="_blank"
            rel="noopener"
            className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold/10"
          >
            برچسب ارسال
          </a>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Items */}
        <section className="rounded-xl border border-elevated bg-surface p-4 lg:col-span-2" aria-label="اقلام سفارش">
          <h2 className="mb-4 text-sm font-bold text-foreground">اقلام سفارش</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-2 text-right font-medium">محصول</th>
                <th className="p-2 text-right font-medium">قیمت واحد</th>
                <th className="p-2 text-right font-medium">تعداد</th>
                <th className="p-2 text-right font-medium">جمع</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id} className="border-t border-elevated">
                  <td className="p-2 text-foreground">
                    {i.product ? (
                      <Link href={`/${i.product.slug}`} className="hover:text-gold">{i.nameSnapshot}</Link>
                    ) : (
                      i.nameSnapshot
                    )}
                  </td>
                  <td className="p-2 text-muted">{formatPrice(i.priceSnapshot)}</td>
                  <td className="p-2 text-muted">{toFa(i.quantity)}</td>
                  <td className="p-2 text-foreground">{formatPrice(i.priceSnapshot * i.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-elevated text-sm">
                <td colSpan={3} className="p-2 text-muted">جمع اقلام</td>
                <td className="p-2 text-foreground">{formatPrice(order.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="p-2 text-muted">هزینه ارسال</td>
                <td className="p-2 text-foreground">{formatPrice(order.shippingCost)}</td>
              </tr>
              <tr>
                <td colSpan={3} className="p-2 text-muted">تخفیف</td>
                <td className="p-2 text-foreground">{order.discountTotal ? `− ${formatPrice(order.discountTotal)}` : "—"}</td>
              </tr>
              <tr className="border-t border-elevated">
                <td colSpan={3} className="p-2 font-bold text-foreground">مبلغ کل</td>
                <td className="p-2 font-bold text-gold">{formatPrice(order.total)}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Customer + address + payment */}
        <div className="space-y-6">
          <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="مشتری">
            <h2 className="mb-3 text-sm font-bold text-foreground">مشتری</h2>
            <p className="text-sm text-foreground">{order.user?.name ?? "—"}</p>
            <p className="text-sm text-muted" dir="ltr">{order.user?.phone ?? ""}</p>
            {order.user?.email && <p className="text-sm text-muted" dir="ltr">{order.user.email}</p>}
          </section>

          <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="آدرس">
            <h2 className="mb-3 text-sm font-bold text-foreground">آدرس ارسال</h2>
            {address ? (
              <address className="space-y-1 text-sm not-italic text-muted">
                <p className="text-foreground">{address.fullName} · <span dir="ltr">{address.phone}</span></p>
                <p>{address.province}، {address.city}</p>
                <p>{address.addressLine}</p>
                <p>کد پستی: <span dir="ltr">{address.postalCode}</span></p>
              </address>
            ) : (
              <p className="text-sm text-muted">آدرس ثبت نشده.</p>
            )}
          </section>

          <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="پرداخت">
            <h2 className="mb-3 text-sm font-bold text-foreground">پرداخت</h2>
            {reviewPayments.length > 0 && (
              <div
                className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-xs text-amber-400"
                role="status"
              >
                <span className="font-bold">نیازمند بررسی دستی</span>
                <span dir="ltr">ref: {reviewPayments[0].refId ?? "—"}</span>
              </div>
            )}
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">درگاه</dt>
                <dd className="text-foreground">{paidPayment?.gateway ?? "زرین‌پال"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">وضعیت</dt>
                <dd className={paidPayment ? "text-emerald-400" : "text-amber-400"}>
                  {paidPayment ? "پرداخت موفق" : "پرداخت نشده"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">شماره پیگیری (ref_id)</dt>
                <dd dir="ltr" className="text-foreground">
                  {paidPayment?.refId ?? reviewPayments[0]?.refId ?? order.gatewayRefId ?? "—"}
                </dd>
              </div>
              {paidPayment?.cardPan && (
                <div className="flex justify-between">
                  <dt className="text-muted">کارت</dt>
                  <dd dir="ltr" className="text-foreground">{paidPayment.cardPan}</dd>
                </div>
              )}
            </dl>
          </section>
          {reviewPayments.length > 0 && (
            <section className="rounded-xl border border-amber-500/60 bg-amber-500/5 p-4" aria-label="بررسی پرداخت">
              <h2 className="mb-3 text-sm font-bold text-amber-400">پرداخت نیازمند بررسی دستی</h2>
              <p className="text-xs text-muted">
                وجه از درگاه دریافت شده اما سفارش قابل تأیید خودکار نبود. پس از بازگشت وجه از پنل بانکی، آن را ثبت کنید.
              </p>
              <div className="mt-3">
                <ReviewRefundButton orderId={order.id} />
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Status controls + timeline */}
      <OrderControls
        orderId={order.id}
        status={order.status}
        trackingCode={order.trackingCode}
        canRefund={order.status !== OrderStatus.REFUNDED && !!paidPayment}
      />

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="تاریخچه سفارش">
        <h2 className="mb-4 text-sm font-bold text-foreground">تاریخچه سفارش</h2>
        {order.events.length === 0 ? (
          <p className="text-sm text-muted">رویدادی ثبت نشده است.</p>
        ) : (
          <ol className="space-y-3">
            {order.events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline gap-2 border-r-2 border-gold/40 pr-3 text-sm">
                <span className="text-gold">
                  {e.type === "STATUS" && e.fromStatus && e.toStatus
                    ? `${ORDER_STATUS_LABELS[e.fromStatus as keyof typeof ORDER_STATUS_LABELS] ?? e.fromStatus} ← ${ORDER_STATUS_LABELS[e.toStatus as keyof typeof ORDER_STATUS_LABELS] ?? e.toStatus}`
                    : e.type === "TRACKING"
                      ? `کد رهگیری: ${e.note ?? "—"}`
                      : e.type === "REFUND"
                        ? "بازگشت وجه ثبت شد"
                        : "یادداشت"}
                </span>
                {e.note && e.type !== "TRACKING" && <span className="text-muted">{e.note}</span>}
                {e.admin && <span className="text-xs text-muted">({e.admin.name})</span>}
                <span className="mr-auto text-xs text-muted">{formatJalaliDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

function safeParse(json: string): {
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressLine: string;
} | null {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
