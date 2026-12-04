import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { fetchCustomers } from "@/lib/adminCustomers";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata = { title: "مشتریان" };
const PER_PAGE = 25;

export default async function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const q = sp.q?.trim() || undefined;

  const [users, total] = await Promise.all([
    fetchCustomers(q, PER_PAGE, (page - 1) * PER_PAGE),
    prisma.user.count({
      where: q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : undefined,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">مشتریان ({toFa(total)})</h1>
        <a
          href={q ? `/admin/customers/export?q=${encodeURIComponent(q)}` : "/admin/customers/export"}
          className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold/10"
        >
          خروجی اکسل
        </a>
      </div>

      <form className="flex gap-2" role="search" aria-label="جستجوی مشتری">
        <input
          type="search"
          name="q"
          defaultValue={sp.q}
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
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">نام</th>
                <th className="p-3 text-right font-medium">موبایل</th>
                <th className="p-3 text-right font-medium">سفارش‌ها</th>
                <th className="p-3 text-right font-medium">مجموع خرید</th>
                <th className="p-3 text-right font-medium">آخرین سفارش</th>
                <th className="p-3 text-right font-medium">عضویت</th>
                <th className="p-3 text-right font-medium">نقش</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const lastOrder = u.orders.reduce<Date | null>(
                  (latest, o) => (!latest || o.createdAt > latest ? o.createdAt : latest),
                  null
                );
                return (
                  <tr key={u.id} className="border-t border-elevated hover:bg-elevated/30">
                    <td className="p-3">
                      <Link href={`/admin/customers/${u.id}`} className="text-foreground hover:text-gold">
                        {u.name}
                      </Link>
                    </td>
                    <td className="p-3 text-muted" dir="ltr">{u.phone}</td>
                    <td className="p-3 text-foreground">{toFa(u._count.orders)}</td>
                    <td className="p-3 font-bold text-foreground">
                      {formatPrice(u.orders.reduce((s, o) => s + o.total, 0))}
                    </td>
                    <td className="p-3 text-muted">{lastOrder ? formatJalali(lastOrder) : "—"}</td>
                    <td className="p-3 text-muted">{formatJalali(u.createdAt)}</td>
                    <td className="p-3">
                      {u.role === "ADMIN" ? (
                        <span className="rounded-full bg-gold/10 px-2.5 py-1 text-xs text-gold">مدیر</span>
                      ) : (
                        <span className="rounded-full bg-elevated px-2.5 py-1 text-xs text-muted">مشتری</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {total > PER_PAGE && (
        <nav aria-label="صفحه‌بندی" className="flex justify-center gap-1">
          {Array.from({ length: Math.ceil(total / PER_PAGE) }).map((_, i) => {
            const p = i + 1;
            const sp = new URLSearchParams();
            if (q) sp.set("q", q);
            sp.set("page", String(p));
            return (
              <Link
                key={p}
                href={`/admin/customers?${sp.toString()}`}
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
