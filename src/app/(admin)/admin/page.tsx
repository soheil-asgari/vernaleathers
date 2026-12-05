import { Suspense } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingCart,
  Coins,
  UserPlus,
  Percent,
  AlertTriangle,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin";
import { getSettings } from "@/lib/settings";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { formatJalali } from "@/lib/jalali";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import {
  resolvePeriod,
  getKpis,
  getDailySales,
  getOrdersByStatus,
  getTopProductsAndCategories,
  getLowStock,
  getFailedPayments,
  getNeedsReviewPayments,
  type PeriodKey,
} from "@/lib/adminDashboard";
import { KpiCard } from "@/components/admin/KpiCard";
import { SalesChart } from "@/components/admin/charts/SalesChart";
import { StatusDonut } from "@/components/admin/charts/StatusDonut";
import { QuickStatusSelect } from "@/components/admin/QuickStatusSelect";
import { DashboardSkeleton } from "@/components/admin/DashboardSkeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { PeriodTabs } from "@/components/admin/PeriodTabs";

interface Props {
  searchParams: Promise<{ period?: string; from?: string; to?: string }>;
}

export const metadata = { title: "داشبورد" };

export default async function AdminDashboard({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const period = (["today", "7d", "30d", "custom"] as const).includes(sp.period as PeriodKey)
    ? (sp.period as PeriodKey)
    : "7d";
  const range = resolvePeriod(period, sp.from, sp.to);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl text-gold-light">داشبورد</h1>
        <PeriodTabs period={period} />
      </div>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardData period={period} range={range} />
      </Suspense>
    </div>
  );
}

async function DashboardData({
  period,
  range,
}: {
  period: PeriodKey;
  range: ReturnType<typeof resolvePeriod>;
}) {
  const [kpis, daily, statusSlices, top, settings, failed, needsReview] = await Promise.all([
    getKpis(range),
    getDailySales(range),
    getOrdersByStatus(range),
    getTopProductsAndCategories(range),
    getSettings(),
    getFailedPayments(8),
    getNeedsReviewPayments(),
  ]);
  const lowStock = await getLowStock(Number(settings.lowStockThreshold ?? 5));

  const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : null);

  return (
    <div className="space-y-6">
      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          icon={Coins}
          label="مجموع فروش"
          value={formatPrice(kpis.totalSales)}
          delta={pct(kpis.totalSales, kpis.prevTotalSales)}
        />
        <KpiCard
          icon={ShoppingCart}
          label="تعداد سفارش"
          value={toFa(kpis.ordersCount)}
          delta={pct(kpis.ordersCount, kpis.prevOrdersCount)}
        />
        <KpiCard
          icon={TrendingUp}
          label="میانگین ارزش سفارش"
          value={formatPrice(kpis.avgOrderValue)}
          delta={pct(kpis.avgOrderValue, kpis.prevAvgOrderValue)}
        />
        <KpiCard
          icon={UserPlus}
          label="مشتریان جدید"
          value={toFa(kpis.newCustomers)}
          delta={pct(kpis.newCustomers, kpis.prevNewCustomers)}
        />
        <KpiCard
          icon={Percent}
          label="تبدیل پرداخت‌شده به در انتظار"
          value={`${toFa(kpis.conversion)}٪`}
          hint={`${toFa(kpis.paidCount)} پرداخت‌شده / ${toFa(kpis.pendingCount)} در انتظار`}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="نمودار فروش روزانه">
          <h2 className="mb-4 text-sm font-bold text-foreground">فروش روزانه ({toFa(daily.reduce((s, d) => s + d.sales, 0) > 0 ? "" : "")}دوره {period === "today" ? "امروز" : period === "7d" ? "۷ روز" : period === "30d" ? "۳۰ روز" : "سفارشی"})</h2>
          <SalesChart data={daily} />
        </section>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="سفارش‌ها بر اساس وضعیت">
          <h2 className="mb-4 text-sm font-bold text-foreground">سفارش‌ها بر اساس وضعیت</h2>
          {statusSlices.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">سفارشی در این بازه ثبت نشده است.</p>
          ) : (
            <StatusDonut data={statusSlices} />
          )}
        </section>
      </div>

      {/* Top products / categories */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="پرفروش‌ترین محصولات">
          <h2 className="mb-4 text-sm font-bold text-foreground">۵ محصول پرفروش</h2>
          {top.topProducts.length === 0 ? (
            <EmptyState title="فروشی ثبت نشده" description="در این بازه سفارش پرداخت‌شده‌ای وجود ندارد." />
          ) : (
            <ol className="space-y-2">
              {top.topProducts.map((p, i) => (
                <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg bg-elevated/40 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2 text-foreground">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold/15 text-xs text-gold">{toFa(i + 1)}</span>
                    {p.name}
                  </span>
                  <span className="text-muted">{toFa(p.soldCount)} عدد · {formatPrice(p.revenue)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="دسته‌بندی‌های برتر">
          <h2 className="mb-4 text-sm font-bold text-foreground">دسته‌بندی‌های برتر</h2>
          {top.topCategories.length === 0 ? (
            <EmptyState title="داده‌ای نیست" description="در این بازه فروشی ثبت نشده است." />
          ) : (
            <ul className="space-y-2">
              {top.topCategories.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 rounded-lg bg-elevated/40 px-3 py-2 text-sm">
                  <span className="text-foreground">{c.name}</span>
                  <span className="text-muted">{toFa(c.soldCount)} عدد</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Low stock */}
      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="هشدار موجودی کم">
        <h2 className="mb-4 text-sm font-bold text-foreground">هشدار موجودی کم (≤ {toFa(Number(settings.lowStockThreshold ?? 5))})</h2>
        {lowStock.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">موجودی همه‌ی محصولات کافی است.</p>
        ) : (
          <ul className="space-y-2">
            {lowStock.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-3 rounded-lg bg-red-500/5 px-3 py-2 text-sm">
                <span className="text-foreground">
                  {v.productName} <span className="text-muted">({v.color} · <span dir="ltr">{v.sku}</span>)</span>
                </span>
                <span className={v.stock === 0 ? "font-bold text-red-500" : "text-gold"}>{toFa(v.stock)} عدد</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Payments needing manual review — prominent */}
      {needsReview.length > 0 && (
        <section
          className="rounded-xl border border-amber-500/60 bg-amber-500/5 p-4"
          aria-label="پرداخت‌های نیازمند بررسی دستی"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-amber-400">
              <AlertTriangle size={16} aria-hidden />
              پرداخت‌های نیازمند بررسی دستی ({toFa(needsReview.length)})
            </h2>
          </div>
          <ul className="space-y-2">
            {needsReview.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-elevated/40 px-3 py-2 text-sm"
              >
                <Link href={`/admin/orders/${p.orderId}`} dir="ltr" className="text-gold hover:underline">
                  {p.order.orderNumber}
                </Link>
                <span className="text-muted">مبلغ: {formatPrice(p.amount)}</span>
                <span dir="ltr" className="text-xs text-amber-400">ref: {p.refId ?? "—"}</span>
                <span className="text-xs text-muted">{formatJalali(p.createdAt)}</span>
                <Link
                  href={`/admin/orders/${p.orderId}`}
                  className="rounded-lg border border-gold px-3 py-1 text-xs text-gold hover:bg-gold/10"
                >
                  بررسی و ثبت بازگشت وجه
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Latest orders */}
      <LatestOrders limit={8} />

      {/* Failed / abandoned payments */}
      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="پرداخت‌های ناموفق">
        <h2 className="mb-4 text-sm font-bold text-foreground">پرداخت‌های ناموفق و رهاشده</h2>
        {failed.failed.length === 0 && failed.abandoned.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">موردی ثبت نشده است.</p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <FailedList title="ناموفق" rows={failed.failed} />
            <FailedList title="رهاشده (بیش از ۳۰ دقیقه در درگاه)" rows={failed.abandoned} />
          </div>
        )}
      </section>
    </div>
  );
}

function FailedList({ title, rows }: { title: string; rows: { id: string; orderNumber: string; amount: number; createdAt: Date }[] }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold text-muted">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-elevated/40 px-3 py-1.5 text-sm">
            <Link href={`/admin/orders?q=${p.orderNumber}`} dir="ltr" className="text-gold hover:underline">
              {p.orderNumber}
            </Link>
            <span className="text-muted">{formatPrice(p.amount)}</span>
            <span className="text-xs text-muted">{formatJalali(p.createdAt)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function LatestOrders({ limit }: { limit: number }) {
  const { prisma } = await import("@/lib/prisma");
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, orderNumber: true, total: true, status: true, createdAt: true, user: { select: { name: true } } },
  });

  return (
    <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="آخرین سفارش‌ها">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-bold text-foreground">آخرین سفارش‌ها</h2>
        <Link href="/admin/orders" className="text-xs text-gold hover:underline">مشاهده همه</Link>
      </div>
      {orders.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">هنوز سفارشی ثبت نشده است.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="pb-2 text-right font-medium">سفارش</th>
                <th className="pb-2 text-right font-medium">مشتری</th>
                <th className="pb-2 text-right font-medium">مبلغ</th>
                <th className="pb-2 text-right font-medium">تاریخ</th>
                <th className="pb-2 text-right font-medium">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-elevated">
                  <td className="py-2">
                    <Link href={`/admin/orders?q=${o.orderNumber}`} dir="ltr" className="text-gold hover:underline">{o.orderNumber}</Link>
                  </td>
                  <td className="py-2 text-foreground">{o.user?.name ?? "—"}</td>
                  <td className="py-2 text-foreground">{formatPrice(o.total)}</td>
                  <td className="py-2 text-muted">{formatJalali(o.createdAt)}</td>
                  <td className="py-2">
                    <QuickStatusSelect orderId={o.id} current={o.status} />
                    <span className="sr-only">{ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
