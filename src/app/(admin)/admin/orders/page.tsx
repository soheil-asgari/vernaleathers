import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { parseDateRange } from "@/lib/dateRange";
import { formatJalaliDateTime } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { OrderStatus } from "@/lib/constants";
import { toLatinDigits } from "@/lib/excel/exportService";
import { QuickStatusSelect } from "@/components/admin/QuickStatusSelect";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  searchParams: {
    q?: string;
    status?: string;
    pay?: string;
    from?: string;
    to?: string;
    page?: string;
  };
}

export const metadata = { title: "سفارش‌ها" };
const PER_PAGE = 20;

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdmin();
  const page = Math.max(1, Number(searchParams.page ?? 1));
  const q = searchParams.q?.trim();
  const status = searchParams.status ?? "";
  const pay = searchParams.pay ?? "";
  const { range, error } = parseDateRange(searchParams.from, searchParams.to);

  const where = {
    ...(status && status in ORDER_STATUS_LABELS ? { status } : {}),
    ...(pay === "unpaid"
      ? { payments: { none: { status: "SUCCESS" } } }
      : pay === "paid"
        ? { payments: { some: { status: "SUCCESS" } } }
        : {}),
    ...(range ? { createdAt: { gte: range.from, lte: range.to } } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q.toUpperCase() } },
            { user: { phone: { contains: toLatinDigits(q) } } },
            { user: { name: { contains: q } } },
          ],
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true,
        orderNumber: true,
        total: true,
        status: true,
        createdAt: true,
        user: { select: { name: true, phone: true } },
        items: { select: { nameSnapshot: true, quantity: true } },
        payments: { select: { status: true }, take: 1, orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const exportQs = new URLSearchParams(
    Object.entries({ q, status, pay, from: searchParams.from, to: searchParams.to }).filter(
      ([, v]) => v
    ) as [string, string][]
  ).toString();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">سفارش‌ها ({toFa(total)})</h1>
        <a
          href={`/admin/orders/export${exportQs ? `?${exportQs}` : ""}`}
          className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold/10"
        >
          خروجی اکسل
        </a>
      </div>

      <form className="flex flex-wrap gap-2" role="search" aria-label="فیلتر سفارش‌ها">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="شماره سفارش، موبایل یا نام…"
          aria-label="جستجو"
          className="h-10 w-64 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none"
        />
        <select
          name="status"
          defaultValue={status}
          aria-label="فیلتر وضعیت"
          className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
        >
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(ORDER_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          name="pay"
          defaultValue={pay}
          aria-label="فیلتر وضعیت پرداخت"
          className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
        >
          <option value="">همه پرداخت‌ها</option>
          <option value="paid">پرداخت موفق</option>
          <option value="unpaid">بدون پرداخت موفق</option>
        </select>
        <input
          type="date"
          name="from"
          defaultValue={searchParams.from}
          aria-label="از تاریخ"
          className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
        />
        <input
          type="date"
          name="to"
          defaultValue={searchParams.to}
          aria-label="تا تاریخ"
          className="h-10 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground focus:border-gold focus:outline-none"
        />
        <button type="submit" className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light">
          اعمال
        </button>
      </form>

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}

      {orders.length === 0 ? (
        <EmptyState title="سفارشی یافت نشد" description="با فیلترهای دیگر جستجو کنید." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">سفارش</th>
                <th className="p-3 text-right font-medium">مشتری</th>
                <th className="p-3 text-right font-medium">اقلام</th>
                <th className="p-3 text-right font-medium">مبلغ</th>
                <th className="p-3 text-right font-medium">پرداخت</th>
                <th className="p-3 text-right font-medium">تاریخ</th>
                <th className="p-3 text-right font-medium">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const paid = o.payments.some((p) => p.status === "SUCCESS");
                return (
                  <tr key={o.id} className="border-t border-elevated hover:bg-elevated/30">
                    <td className="p-3">
                      <Link href={`/admin/orders/${o.id}`} dir="ltr" className="text-gold hover:underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="p-3">
                      <div className="text-foreground">{o.user?.name ?? "—"}</div>
                      <div className="text-xs text-muted" dir="ltr">{o.user?.phone ?? ""}</div>
                    </td>
                    <td className="max-w-[220px] truncate p-3 text-muted">
                      {o.items.map((i) => `${i.nameSnapshot} × ${toFa(i.quantity)}`).join("، ")}
                    </td>
                    <td className="p-3 font-bold text-foreground">{formatPrice(o.total)}</td>
                    <td className="p-3">
                      {paid ? (
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">پرداخت شده</span>
                      ) : (
                        <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs text-amber-400">پرداخت نشده</span>
                      )}
                    </td>
                    <td className="p-3 text-muted">{formatJalaliDateTime(o.createdAt)}</td>
                    <td className="p-3">
                      <QuickStatusSelect orderId={o.id} current={o.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="صفحه‌بندی" className="flex justify-center gap-1">
          {Array.from({ length: pages }).map((_, i) => {
            const p = i + 1;
            const sp = new URLSearchParams(
              Object.entries({ q, status, pay, from: searchParams.from, to: searchParams.to }).filter(
                ([, v]) => v
              ) as [string, string][]
            );
            sp.set("page", String(p));
            return (
              <Link
                key={p}
                href={`/admin/orders?${sp.toString()}`}
                aria-current={p === page ? "page" : undefined}
                className={
                  p === page
                    ? "rounded-lg bg-gold px-3 py-1.5 text-sm font-bold text-background"
                    : "rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-elevated hover:text-foreground"
                }
              >
                {toFa(p)}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
