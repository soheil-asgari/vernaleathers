import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { parseDateRange } from "@/lib/dateRange";
import { formatPrice } from "@/lib/formatPrice";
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
import { buildWorkbook, excelResponseHeaders } from "@/lib/excel/exportService";

export const dynamic = "force-dynamic";

/** GET /admin/reports/export — Excel export of the selected report tab. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return new Response("دسترسی ندارید.", { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const tab = sp.get("tab") ?? "sales";
  const grain = sp.get("grain") === "week" || sp.get("grain") === "month" ? (sp.get("grain") as "week" | "month") : "day";
  const slowDays = Math.max(1, Number(sp.get("slowDays") ?? 30));
  const { range } = parseDateRange(sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  const r = range ?? { from: new Date(Date.now() - 30 * 86_400_000), to: new Date() };

  let rows: Record<string, unknown>[] = [];
  let fileName = "report.xlsx";

  switch (tab) {
    case "sales": {
      const grouped = aggregateDaily(await salesByDay(r), grain);
      rows = grouped.map((g) => ({ "دوره": g.key, "سفارش‌ها": g.orders, "فروش (تومان)": g.sales }));
      fileName = "sales-report.xlsx";
      break;
    }
    case "products": {
      const byProduct = await salesByProduct(r, 500);
      const byCategory = await salesByCategory(r);
      rows = [
        ...byProduct.map((p) => ({ "نوع": "محصول", "نام": p.name, "تعداد": p.soldCount, "درآمد (تومان)": p.revenue })),
        ...byCategory.map((c) => ({ "نوع": "دسته‌بندی", "نام": c.name, "تعداد": c.soldCount, "درآمد (تومان)": c.revenue })),
      ];
      fileName = "product-sales-report.xlsx";
      break;
    }
    case "customers": {
      const rep = await customerReport(r);
      rows = rep.topCustomers.map((c, i) => ({
        "رتبه": i + 1,
        "نام": c.name,
        "موبایل": c.phone,
        "مجموع خرید (تومان)": c.spend,
      }));
      fileName = "customers-report.xlsx";
      break;
    }
    case "discounts": {
      const usage = await discountUsageReport(r);
      rows = usage.map((u) => ({ "کد": u.code, "تعداد استفاده": u.uses, "مجموع تخفیف (تومان)": u.totalDiscount }));
      fileName = "discount-usage-report.xlsx";
      break;
    }
    case "payments": {
      const rep = await paymentReport(r);
      rows = [
        { "وضعیت": "موفق", "تعداد": rep.successCount, "مبلغ (تومان)": rep.successAmount },
        { "وضعیت": "ناموفق", "تعداد": rep.failedCount, "مبلغ (تومان)": 0 },
        ...rep.failureReasons.map((f) => ({ "وضعیت": `دلیل شکست: ${f.reason}`, "تعداد": f.count, "مبلغ (تومان)": 0 })),
      ];
      fileName = "payments-report.xlsx";
      break;
    }
    default: {
      const rep = await inventoryReport(r, slowDays);
      rows = rep.slow.map((s) => ({
        "محصول": s.name,
        "کد": s.sku,
        "رنگ": s.color,
        "موجودی": s.stock,
      }));
      fileName = "inventory-report.xlsx";
      break;
    }
  }

  const buf = buildWorkbook(rows);
  return new Response(new Uint8Array(buf), { headers: excelResponseHeaders(fileName) });
}
