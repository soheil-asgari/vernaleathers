import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { OrderStatus } from "@/lib/constants";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata = { title: "مشتریان" };
const PER_PAGE = 25;

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: { page?: string; q?: string };
}) {
  await requireAdmin();
  const page = Math.max(1, Number(searchParams.page ?? 1));
  const q = searchParams.q?.trim();
  const where = q
    ? { OR: [{ name: { contains: q } }, { phone: { contains: toLatin(q) } }] }
    : {};

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        createdAt: true,
        orders: {
          where: { status: { in: [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED] } },
          select: { total: true },
        },
        _count: { select: { orders: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">مشتریان ({toFa(total)})</h1>

      <form className="flex gap-2" role="search" aria-label="جستجوی مشتری">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="نام یا شماره موبایل…"
          aria-label="جستجوی مشتری"
          className="h-10 w-72 rounded-lg border border-elevated bg-surface px-3 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none"
        />
        <button type="submit" className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light">
          جستجو
        </button>
      </form>

      {users.length === 0 ? (
        <EmptyState title="مشتری‌ای یافت نشد" description="هنوز مشتری ثبت‌نام نکرده است." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">نام</th>
                <th className="p-3 text-right font-medium">موبایل</th>
                <th className="p-3 text-right font-medium">ایمیل</th>
                <th className="p-3 text-right font-medium">سفارش‌ها</th>
                <th className="p-3 text-right font-medium">مجموع خرید</th>
                <th className="p-3 text-right font-medium">عضویت</th>
                <th className="p-3 text-right font-medium">نقش</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-elevated hover:bg-elevated/30">
                  <td className="p-3 text-foreground">{u.name}</td>
                  <td className="p-3 text-muted" dir="ltr">{u.phone}</td>
                  <td className="p-3 text-muted" dir="ltr">{u.email ?? "—"}</td>
                  <td className="p-3 text-foreground">{toFa(u._count.orders)}</td>
                  <td className="p-3 text-gold">{formatPrice(u.orders.reduce((s, o) => s + o.total, 0))}</td>
                  <td className="p-3 text-muted">{formatJalali(u.createdAt)}</td>
                  <td className="p-3">
                    <span className={u.role === "ADMIN" ? "rounded-full bg-gold/10 px-2.5 py-1 text-xs text-gold" : "rounded-full bg-elevated px-2.5 py-1 text-xs text-muted"}>
                      {u.role === "ADMIN" ? "مدیر" : "مشتری"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Convert Persian digits in the search box to Latin for the phone lookup. */
function toLatin(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}
