import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalali } from "@/lib/jalali";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { EmptyState } from "@/components/ui/EmptyState";
import { TicketPercent } from "lucide-react";

export const metadata = { title: "تخفیف‌ها" };

export default async function AdminDiscountsPage() {
  await requireAdmin();
  const codes = await prisma.discountCode.findMany({ orderBy: { code: "asc" } });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">کدهای تخفیف</h1>

      {codes.length === 0 ? (
        <EmptyState
          icon={<TicketPercent size={40} className="text-gold" />}
          title="کد تخفیفی ثبت نشده"
          description="کدها را از طریق seed یا پایگاه داده اضافه کنید."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="p-3 text-right font-medium">کد</th>
                <th className="p-3 text-right font-medium">نوع</th>
                <th className="p-3 text-right font-medium">مقدار</th>
                <th className="p-3 text-right font-medium">حداقل سفارش</th>
                <th className="p-3 text-right font-medium">مصرف</th>
                <th className="p-3 text-right font-medium">انقضا</th>
                <th className="p-3 text-right font-medium">وضعیت</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => {
                const expired = c.expiresAt && c.expiresAt < new Date();
                const exhausted = c.maxUses !== null && c.maxUses !== undefined && c.usedCount >= c.maxUses;
                return (
                  <tr key={c.id} className="border-t border-elevated hover:bg-elevated/30">
                    <td className="p-3 font-bold text-gold" dir="ltr">{c.code}</td>
                    <td className="p-3 text-muted">{c.type === "PERCENT" ? "درصدی" : "مبلغ ثابت"}</td>
                    <td className="p-3 text-foreground">
                      {c.type === "PERCENT" ? `${toFa(c.value)}٪` : formatPrice(c.value)}
                    </td>
                    <td className="p-3 text-muted">{c.minOrder ? formatPrice(c.minOrder) : "—"}</td>
                    <td className="p-3 text-foreground">
                      {toFa(c.usedCount)}
                      {c.maxUses !== null && c.maxUses !== undefined ? ` / ${toFa(c.maxUses)}` : ""}
                    </td>
                    <td className="p-3 text-muted">{c.expiresAt ? formatJalali(c.expiresAt) : "بدون انقضا"}</td>
                    <td className="p-3">
                      {!c.isActive || expired || exhausted ? (
                        <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-xs text-red-400">غیرفعال</span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">فعال</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
