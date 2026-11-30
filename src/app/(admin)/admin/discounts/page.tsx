import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { DiscountsManager, type DiscountRow } from "@/components/admin/DiscountsManager";

export const metadata = { title: "تخفیف‌ها" };

export default async function AdminDiscountsPage() {
  await requireAdmin();
  const codes = await prisma.discountCode.findMany({ orderBy: { code: "asc" } });

  const rows: DiscountRow[] = codes.map((c) => ({
    id: c.id,
    code: c.code,
    type: c.type,
    value: c.value,
    minOrder: c.minOrder,
    maxUses: c.maxUses,
    usedCount: c.usedCount,
    expiresAt: c.expiresAt ? c.expiresAt.toISOString() : null,
    isActive: c.isActive,
  }));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">کدهای تخفیف</h1>
      <DiscountsManager codes={rows} />
    </div>
  );
}
