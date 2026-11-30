import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";

export default async function AccountPage() {
  const sessionUser = await getCurrentUser();
  if (!sessionUser) return null;

  const [orders, addressCount] = await Promise.all([
    prisma.order.findMany({ where: { userId: sessionUser.id }, orderBy: { createdAt: "desc" }, take: 3 }),
    prisma.address.count({ where: { userId: sessionUser.id } }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">پروفایل</h1>

      <dl className="grid gap-3 rounded-xl border border-elevated bg-surface p-5 text-sm sm:grid-cols-2">
        <div className="flex justify-between">
          <dt className="text-muted">نام</dt>
          <dd>{sessionUser.name}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">شماره موبایل</dt>
          <dd dir="ltr">{sessionUser.phone}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">ایمیل</dt>
          <dd dir="ltr">{sessionUser.email ?? "—"}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">تعداد آدرس‌ها</dt>
          <dd>{new Intl.NumberFormat("fa-IR").format(addressCount)}</dd>
        </div>
      </dl>

      <section aria-label="آخرین سفارش‌ها">
        <h2 className="mb-3 font-bold text-foreground">آخرین سفارش‌ها</h2>
        {orders.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gold/30 bg-surface p-6 text-sm text-muted">
            هنوز سفارشی ثبت نکرده‌اید.
          </p>
        ) : (
          <ul className="space-y-2">
            {orders.map((o) => (
              <li
                key={o.id}
                className="flex items-center justify-between rounded-lg bg-surface p-4 text-sm"
              >
                <span dir="ltr" className="font-bold text-foreground">{o.orderNumber}</span>
                <span className="text-muted">{formatJalali(o.createdAt)}</span>
                <span className="font-bold text-gold">{formatPrice(o.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
