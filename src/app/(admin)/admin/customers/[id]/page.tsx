import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { OrderStatus } from "@/lib/constants";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata = { title: "پرونده مشتری" };

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

export default async function AdminCustomerDetailPage({ params }: Props) {
  await requireAdmin();
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      role: true,
      createdAt: true,
      addresses: true,
      orders: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          total: true,
          createdAt: true,
          items: { select: { nameSnapshot: true, quantity: true } },
        },
      },
    },
  });
  if (!user) notFound();

  const paidOrders = user.orders.filter((o) => PAID_SET.includes(o.status as never));
  const totalSpend = paidOrders.reduce((s, o) => s + o.total, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">{user.name}</h1>
        <Link href="/admin/customers" className="text-sm text-muted hover:text-gold">
          ← بازگشت به لیست
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <SummaryBox label="موبایل" value={user.phone} ltr />
        <SummaryBox label="سفارش‌های پرداخت‌شده" value={toFa(paidOrders.length)} />
        <SummaryBox label="مجموع خرید" value={formatPrice(totalSpend)} />
        <SummaryBox label="عضویت" value={formatJalaliDateTime(user.createdAt)} />
      </div>

      {user.email && <p className="text-sm text-muted" dir="ltr">{user.email}</p>}

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="آدرس‌ها">
        <h2 className="mb-3 text-sm font-bold text-foreground">آدرس‌ها ({toFa(user.addresses.length)})</h2>
        {user.addresses.length === 0 ? (
          <p className="text-sm text-muted">آدرسی ثبت نشده است.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {user.addresses.map((a) => (
              <li key={a.id} className="rounded-lg bg-elevated/40 p-3 text-sm">
                <p className="text-foreground">{a.fullName} · <span dir="ltr">{a.phone}</span></p>
                <p className="mt-1 text-muted">{a.province}، {a.city}، {a.addressLine}</p>
                <p className="mt-1 text-xs text-muted">کد پستی: <span dir="ltr">{a.postalCode}</span></p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="تاریخچه سفارش‌ها">
        <h2 className="mb-4 text-sm font-bold text-foreground">تاریخچه سفارش‌ها</h2>
        {user.orders.length === 0 ? (
          <EmptyState title="سفارشی ثبت نشده" description="این مشتری هنوز سفارشی ثبت نکرده است." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="p-2 text-right font-medium">سفارش</th>
                  <th className="p-2 text-right font-medium">اقلام</th>
                  <th className="p-2 text-right font-medium">مبلغ</th>
                  <th className="p-2 text-right font-medium">وضعیت</th>
                  <th className="p-2 text-right font-medium">تاریخ</th>
                </tr>
              </thead>
              <tbody>
                {user.orders.map((o) => (
                  <tr key={o.id} className="border-t border-elevated">
                    <td className="p-2">
                      <Link href={`/admin/orders/${o.id}`} dir="ltr" className="text-gold hover:underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="max-w-[240px] truncate p-2 text-muted">
                      {o.items.map((i) => `${i.nameSnapshot} × ${toFa(i.quantity)}`).join("، ")}
                    </td>
                    <td className="p-2 font-bold text-foreground">{formatPrice(o.total)}</td>
                    <td className="p-2 text-muted">
                      {ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ?? o.status}
                    </td>
                    <td className="p-2 text-muted">{formatJalaliDateTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryBox({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="rounded-xl border border-elevated bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-bold text-foreground" dir={ltr ? "ltr" : undefined}>{value}</p>
    </div>
  );
}
