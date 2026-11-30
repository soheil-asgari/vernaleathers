import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { getAdminSettings } from "@/app/(admin)/admin/settings";
import { toFa } from "@/lib/toFa";
import { StockEditor } from "@/components/admin/StockEditor";
import { EmptyState } from "@/components/ui/EmptyState";

interface Props {
  searchParams: { low?: string; page?: string };
}

export const metadata = { title: "موجودی" };
const PER_PAGE = 25;

export default async function AdminInventoryPage({ searchParams }: Props) {
  await requireAdmin();
  const settings = await getAdminSettings();
  const lowOnly = searchParams.low === "1";
  const threshold = settings.lowStockThreshold;
  const page = Math.max(1, Number(searchParams.page ?? 1));

  const where = lowOnly ? { stock: { lte: threshold } } : {};
  const [variants, total] = await Promise.all([
    prisma.productVariant.findMany({
      where,
      orderBy: { stock: "asc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { product: { select: { name: true, sku: true } } },
    }),
    prisma.productVariant.count({ where }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">موجودی ({toFa(total)})</h1>
        <a
          href="/admin/inventory"
          className={
            lowOnly
              ? "rounded-lg px-4 py-2 text-sm text-muted hover:text-foreground"
              : "rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light"
          }
        >
          همه متغیرها
        </a>
        <a
          href="/admin/inventory?low=1"
          className={
            lowOnly
              ? "rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light"
              : "rounded-lg px-4 py-2 text-sm text-muted hover:text-foreground"
          }
        >
          فقط کم‌موجودها (≤ {toFa(threshold)})
        </a>
      </div>

      {variants.length === 0 ? (
        <EmptyState title="موردی یافت نشد" description="همه موجودی‌ها کافی است یا فیلتر را تغییر دهید." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">محصول</th>
                <th className="p-3 text-right font-medium">رنگ</th>
                <th className="p-3 text-right font-medium">کد</th>
                <th className="p-3 text-right font-medium">موجودی</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((v) => (
                <tr key={v.id} className="border-t border-elevated hover:bg-elevated/30">
                  <td className="p-3 text-foreground">{v.product.name}</td>
                  <td className="p-3 text-muted">{v.color}</td>
                  <td className="p-3 text-muted" dir="ltr">{v.sku}</td>
                  <td className="p-3">
                    <StockEditor variantId={v.id} stock={v.stock} />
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
