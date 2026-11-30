import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getAdminSettings } from "@/app/(admin)/admin/settings";
import { buildWorkbook, excelResponseHeaders } from "@/lib/excel/exportService";

export const dynamic = "force-dynamic";

/** GET /admin/inventory/export — stock by product/variant as Excel. */
export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return new Response("دسترسی ندارید.", { status: 403 });
  }
  const settings = await getAdminSettings();

  const rows: Record<string, unknown>[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch = await prisma.productVariant.findMany({
      orderBy: { id: "asc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: 500,
      include: { product: { select: { name: true, sku: true, price: true } } },
    });
    if (batch.length === 0) break;
    for (const v of batch) {
      rows.push({
        "محصول": v.product.name,
        "کد محصول": v.product.sku,
        "رنگ": v.color,
        "کد متغیر": v.sku,
        "موجودی": v.stock,
        "قیمت (تومان)": v.priceOverride ?? v.product.price,
        "ارزش موجودی (تومان)": (v.priceOverride ?? v.product.price) * v.stock,
        "کم‌موجود": v.stock <= settings.lowStockThreshold ? "بله" : "خیر",
      });
    }
    cursor = batch[batch.length - 1].id;
    if (batch.length < 500) break;
  }

  const buf = buildWorkbook(rows);
  return new Response(new Uint8Array(buf), { headers: excelResponseHeaders("inventory.xlsx") });
}
