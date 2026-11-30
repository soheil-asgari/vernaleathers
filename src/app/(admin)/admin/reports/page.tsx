import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { formatJalali } from "@/lib/jalali";
import { OrderStatus } from "@/lib/constants";
import { resolvePeriod, getDailySales, getTopProductsAndCategories } from "@/lib/adminDashboard";
import { SalesChart } from "@/components/admin/charts/SalesChart";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  searchParams: { period?: string };
}

export const metadata = { title: "گزارش‌ها" };

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

export default async function AdminReportsPage({ searchParams }: Props) {
  await requireAdmin();
  const period: "today" | "7d" | "30d" = searchParams.period === "today" || searchParams.period === "7d"
    ? searchParams.period
    : "30d";
  const range = resolvePeriod(period);

  const [daily, top, cancelled, refunded, auditLogs] = await Promise.all([
    getDailySales(range),
    getTopProductsAndCategories(range, 10, 5),
    prisma.order.count({ where: { status: OrderStatus.CANCELLED, createdAt: { gte: range.from, lt: range.to } } }),
    prisma.order.count({ where: { status: OrderStatus.REFUNDED, createdAt: { gte: range.from, lt: range.to } } }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { admin: { select: { name: true } } },
    }),
  ]);

  const totalRevenue = daily.reduce((s, d) => s + d.sales, 0);
  const totalOrders = daily.reduce((s, d) => s + d.orders, 0);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">گزارش‌ها</h1>

      <nav aria-label="بازه گزارش" className="flex gap-1">
        {(["today", "7d", "30d"] as const).map((p) => (
          <a
            key={p}
            href={`/admin/reports?period=${p}`}
            aria-current={period === p ? "page" : undefined}
            className={
              period === p
                ? "rounded-lg bg-gold px-4 py-2 text-sm font-bold text-background"
                : "rounded-lg px-4 py-2 text-sm text-muted hover:bg-elevated hover:text-foreground"
            }
          >
            {p === "today" ? "امروز" : p === "7d" ? "۷ روز" : "۳۰ روز"}
          </a>
        ))}
      </nav>

      <div className="grid gap-4 sm:grid-cols-4">
        <SummaryBox label="مجموع فروش" value={formatPrice(totalRevenue)} />
        <SummaryBox label="سفارش‌های پرداخت‌شده" value={`${toFa(totalOrders)} سفارش`} />
        <SummaryBox label="لغو شده" value={`${toFa(cancelled)} سفارش`} />
        <SummaryBox label="بازگشت وجه" value={`${toFa(refunded)} سفارش`} />
      </div>

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="روند فروش">
        <h2 className="mb-4 text-sm font-bold text-foreground">روند فروش روزانه</h2>
        <SalesChart data={daily} />
      </section>

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="پرفروش‌ها">
        <h2 className="mb-4 text-sm font-bold text-foreground">۱۰ محصول پرفروش دوره</h2>
        {top.topProducts.length === 0 ? (
          <EmptyState title="داده‌ای نیست" description="در این بازه فروشی ثبت نشده است." />
        ) : (
          <ol className="space-y-2">
            {top.topProducts.map((p, i) => (
              <li key={p.id} className="flex items-center justify-between rounded-lg bg-elevated/40 px-3 py-2 text-sm">
                <span className="text-foreground">
                  <span className="ml-2 text-gold">{toFa(i + 1)}.</span>
                  {p.name}
                </span>
                <span className="text-muted">{toFa(p.soldCount)} عدد · {formatPrice(p.revenue)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="گزارش فعالیت مدیران">
        <h2 className="mb-4 text-sm font-bold text-foreground">فعالیت‌های اخیر مدیران (AuditLog)</h2>
        {auditLogs.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">فعالیتی ثبت نشده است.</p>
        ) : (
          <ul className="space-y-1.5">
            {auditLogs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-elevated/40 px-3 py-1.5 text-xs">
                <span className="text-gold">{l.admin.name}</span>
                <span className="text-muted">{l.action} → {l.entity}</span>
                <span dir="ltr" className="text-muted">{l.entityId.slice(0, 12)}…</span>
                <span className="mr-auto text-muted">{formatJalali(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function SummaryBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-elevated bg-surface p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-bold text-foreground">{value}</p>
    </div>
  );
}
