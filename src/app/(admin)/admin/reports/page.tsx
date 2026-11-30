import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { parseDateRange, toTehranIsoDate } from "@/lib/dateRange";
import {
  salesByDay,
  aggregateDaily,
  salesByProduct,
  salesByCategory,
  customerReport,
  discountUsageReport,
  paymentReport,
  inventoryReport,
} from "@/lib/adminReports";
import { SalesChart } from "@/components/admin/charts/SalesChart";
import { EmptyState } from "@/components/ui/EmptyState";
import { ReportExportButton } from "./ReportExportButton";

interface Props {
  searchParams: {
    tab?: string;
    from?: string;
    to?: string;
    grain?: string;
    slowDays?: string;
  };
}

export const metadata = { title: "گزارش‌ها" };

const TABS = [
  { key: "sales", label: "فروش" },
  { key: "products", label: "محصولات و دسته‌ها" },
  { key: "customers", label: "مشتریان" },
  { key: "discounts", label: "کدهای تخفیف" },
  { key: "payments", label: "پرداخت‌ها" },
  { key: "inventory", label: "موجودی انبار" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default async function AdminReportsPage({ searchParams }: Props) {
  await requireAdmin();
  const tab: TabKey = TABS.some((t) => t.key === searchParams.tab)
    ? (searchParams.tab as TabKey)
    : "sales";
  const grain = searchParams.grain === "week" || searchParams.grain === "month" ? searchParams.grain : "day";
  const slowDays = Math.max(1, Number(searchParams.slowDays ?? 30));

  const { range, error } = parseDateRange(searchParams.from, searchParams.to);
  const qs = (over: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { tab, from: searchParams.from, to: searchParams.to, grain, slowDays: String(slowDays), ...over };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    return `/admin/reports?${sp.toString()}`;
  };

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">گزارش‌ها</h1>

      <nav aria-label="بخش گزارش" className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <a
            key={t.key}
            href={qs({ tab: t.key })}
            aria-current={tab === t.key ? "page" : undefined}
            className={
              tab === t.key
                ? "rounded-lg bg-gold px-4 py-2 text-sm font-bold text-background"
                : "rounded-lg px-4 py-2 text-sm text-muted hover:bg-elevated hover:text-foreground"
            }
          >
            {t.label}
          </a>
        ))}
      </nav>

      <form className="flex flex-wrap items-end gap-2" role="search" aria-label="بازه تاریخ گزارش">
        <div>
          <label htmlFor="r-from" className="mb-1 block text-xs text-muted">از تاریخ</label>
          <input
            id="r-from"
            type="date"
            name="from"
            defaultValue={searchParams.from}
            className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="r-to" className="mb-1 block text-xs text-muted">تا تاریخ</label>
          <input
            id="r-to"
            type="date"
            name="to"
            defaultValue={searchParams.to}
            className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
          />
        </div>
        <input type="hidden" name="tab" value={tab} />
        {tab === "sales" && (
          <div>
            <label htmlFor="r-grain" className="mb-1 block text-xs text-muted">دسته‌بندی زمانی</label>
            <select
              id="r-grain"
              name="grain"
              defaultValue={grain}
              className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
            >
              <option value="day">روزانه</option>
              <option value="week">هفتگی</option>
              <option value="month">ماهانه</option>
            </select>
          </div>
        )}
        {tab === "inventory" && (
          <div>
            <label htmlFor="r-slow" className="mb-1 block text-xs text-muted">کالای بدون فروش در N روز</label>
            <input
              id="r-slow"
              type="number"
              name="slowDays"
              min={1}
              defaultValue={slowDays}
              className="h-10 w-24 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
              dir="ltr"
            />
          </div>
        )}
        <button type="submit" className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light">
          اعمال
        </button>
        <ReportExportButton tab={tab} query={qs({}) .split("?")[1] ?? ""} />
      </form>

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      {!range && (
        <p className="text-sm text-muted">
          بازه‌ای انتخاب نشده؛ پیش‌فرض: از {toFa(toTehranIsoDate(new Date(Date.now() - 30 * 86_400_000)))} تا امروز.
        </p>
      )}

      <ReportBody tab={tab} range={range ?? defaultRange()} grain={grain} slowDays={slowDays} />
    </div>
  );
}

function defaultRange() {
  return {
    from: new Date(Date.now() - 30 * 86_400_000),
    to: new Date(),
  };
}

async function ReportBody({
  tab,
  range,
  grain,
  slowDays,
}: {
  tab: TabKey;
  range: { from: Date; to: Date };
  grain: "day" | "week" | "month";
  slowDays: number;
}) {
  if (tab === "sales") {
    const daily = await salesByDay(range);
    const grouped = aggregateDaily(daily, grain);
    const totalSales = grouped.reduce((s, g) => s + g.sales, 0);
    const totalOrders = grouped.reduce((s, g) => s + g.orders, 0);
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <SummaryBox label="مجموع فروش" value={formatPrice(totalSales)} />
          <SummaryBox label="سفارش‌های پرداخت‌شده" value={`${toFa(totalOrders)} سفارش`} />
        </div>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="روند فروش">
          <h2 className="mb-4 text-sm font-bold text-foreground">
            روند فروش ({grain === "day" ? "روزانه" : grain === "week" ? "هفتگی" : "ماهانه"})
          </h2>
          {grouped.length === 0 ? (
            <EmptyState title="داده‌ای نیست" description="در این بازه فروشی ثبت نشده است." />
          ) : (
            <>
              <SalesChart
                data={grouped.map((g) => ({
                  label: g.key,
                  sales: g.sales,
                  orders: g.orders,
                }))}
              />
              <ExportTable
                headers={["دوره", "سفارش‌ها", "فروش (تومان)"]}
                rows={grouped.map((g) => [g.key, toFa(g.orders), formatPrice(g.sales)])}
              />
            </>
          )}
        </section>
      </>
    );
  }

  if (tab === "products") {
    const [byProduct, byCategory] = await Promise.all([
      salesByProduct(range, 50),
      salesByCategory(range),
    ]);
    return (
      <>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="فروش به تفکیک محصول">
          <h2 className="mb-4 text-sm font-bold text-foreground">فروش به تفکیک محصول (پرفروش → کم‌فروش)</h2>
          {byProduct.length === 0 ? (
            <EmptyState title="داده‌ای نیست" description="در این بازه فروشی ثبت نشده است." />
          ) : (
            <ExportTable
              headers={["محصول", "تعداد فروش", "درآمد"]}
              rows={byProduct.map((p) => [p.name, toFa(p.soldCount), formatPrice(p.revenue)])}
            />
          )}
        </section>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="فروش به تفکیک دسته">
          <h2 className="mb-4 text-sm font-bold text-foreground">فروش به تفکیک دسته‌بندی</h2>
          {byCategory.length === 0 ? (
            <EmptyState title="داده‌ای نیست" description="در این بازه فروشی ثبت نشده است." />
          ) : (
            <ExportTable
              headers={["دسته‌بندی", "تعداد فروش", "درآمد"]}
              rows={byCategory.map((c) => [c.name, toFa(c.soldCount), formatPrice(c.revenue)])}
            />
          )}
        </section>
      </>
    );
  }

  if (tab === "customers") {
    const rep = await customerReport(range);
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <SummaryBox label="مشتریان جدید" value={`${toFa(rep.newCount)} نفر`} />
          <SummaryBox label="مشتریان بازگشته" value={`${toFa(rep.returningCount)} نفر`} />
        </div>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="برترین مشتریان">
          <h2 className="mb-4 text-sm font-bold text-foreground">۱۰ مشتری برتر</h2>
          {rep.topCustomers.length === 0 ? (
            <EmptyState title="داده‌ای نیست" description="در این بازه خریدی ثبت نشده است." />
          ) : (
            <ExportTable
              headers={["مشتری", "موبایل", "مجموع خرید"]}
              rows={rep.topCustomers.map((c) => [c.name, c.phone, formatPrice(c.spend)])}
            />
          )}
        </section>
      </>
    );
  }

  if (tab === "discounts") {
    const usage = await discountUsageReport(range);
    return (
      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="مصرف کدهای تخفیف">
        <h2 className="mb-4 text-sm font-bold text-foreground">مصرف کدهای تخفیف</h2>
        {usage.length === 0 ? (
          <EmptyState title="داده‌ای نیست" description="در این بازه کد تخفیفی استفاده نشده است." />
        ) : (
          <ExportTable
            headers={["کد", "تعداد استفاده", "مجموع تخفیف"]}
            rows={usage.map((u) => [u.code, toFa(u.uses), formatPrice(u.totalDiscount)])}
          />
        )}
      </section>
    );
  }

  if (tab === "payments") {
    const rep = await paymentReport(range);
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryBox label="پرداخت موفق" value={`${toFa(rep.successCount)} پرداخت`} />
          <SummaryBox label="مبلغ موفق" value={formatPrice(rep.successAmount)} />
          <SummaryBox label="پرداخت ناموفق" value={`${toFa(rep.failedCount)} پرداخت`} />
        </div>
        <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="دلایل شکست پرداخت">
          <h2 className="mb-4 text-sm font-bold text-foreground">دلایل شکست پرداخت</h2>
          {rep.failureReasons.length === 0 ? (
            <EmptyState title="موردی نیست" description="پرداخت ناموفقی ثبت نشده است." />
          ) : (
            <ExportTable
              headers={["دلیل", "تعداد"]}
              rows={rep.failureReasons.map((r) => [r.reason, toFa(r.count)])}
            />
          )}
        </section>
      </>
    );
  }

  // inventory
  const rep = await inventoryReport(range, slowDays);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <SummaryBox label="ارزش کل موجودی انبار" value={formatPrice(rep.valuation)} />
        <SummaryBox label={`کالای بدون فروش در ${toFa(slowDays)} روز`} value={`${toFa(rep.slowCount)} کالا`} />
      </div>
      <section className="rounded-xl border border-elevated bg-surface p-4" aria-label="کالای کم‌گردش">
        <h2 className="mb-4 text-sm font-bold text-foreground">کالاهای کم‌گردش (بدون فروش)</h2>
        {rep.slow.length === 0 ? (
          <EmptyState title="موردی نیست" description="همه کالاهای موجود در بازه اخیر فروش داشته‌اند." />
        ) : (
          <ExportTable
            headers={["محصول", "کد", "رنگ", "موجودی"]}
            rows={rep.slow.map((s) => [s.name, s.sku, s.color, toFa(s.stock)])}
          />
        )}
      </section>
    </>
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

function ExportTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted">
            {headers.map((h) => (
              <th key={h} className="p-2 text-right font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-elevated">
              {r.map((cell, j) => (
                <td key={j} className="p-2 text-foreground" dir={/^[A-Za-z0-9\W]+$/.test(cell) && j === 1 ? "ltr" : undefined}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
