import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { OrderStatus } from "@/lib/constants";
import { parseDateRange } from "@/lib/dateRange";
import { toLatinDigits, buildWorkbook, excelResponseHeaders } from "@/lib/excel/exportService";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";

export const dynamic = "force-dynamic";

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

/** GET /admin/orders/export — stream orders matching filters as Excel. */
export async function GET(req: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return new Response("دسترسی ندارید.", { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim();
  const status = sp.get("status") ?? "";
  const payStatus = sp.get("pay") ?? "";
  const { range, error } = parseDateRange(sp.get("from") ?? undefined, sp.get("to") ?? undefined);
  if (error) return new Response(error, { status: 400 });

  const where = {
    ...(status in ORDER_STATUS_LABELS ? { status } : {}),
    ...(payStatus === "unpaid"
      ? { payments: { none: { status: "SUCCESS" } } }
      : payStatus === "paid"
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

  // Chunked fetch keeps memory bounded for large exports.
  const CHUNK = 500;
  const rows: Record<string, unknown>[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch = await prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: CHUNK,
      select: {
        id: true,
        payments: { select: { status: true, refId: true } },
        orderNumber: true,
        status: true,
        subtotal: true,
        shippingCost: true,
        discountTotal: true,
        total: true,
        trackingCode: true,
        createdAt: true,
        user: { select: { name: true, phone: true } },
        items: { select: { nameSnapshot: true, quantity: true, priceSnapshot: true } },
      },
    });
    if (batch.length === 0) break;
    for (const o of batch) {
      rows.push({
        "شماره سفارش": o.orderNumber,
        "مشتری": o.user?.name ?? "",
        "موبایل": o.user?.phone ?? "",
        "وضعیت": ORDER_STATUS_LABELS[o.status as keyof typeof ORDER_STATUS_LABELS] ?? o.status,
        "وضعیت پرداخت": o.payments.some((p) => p.status === "SUCCESS")
          ? "موفق"
          : o.payments.some((p) => p.status === "FAILED")
            ? "ناموفق"
            : "در انتظار",
        "کد پیگیری زرین‌پال": o.payments.find((p) => p.refId)?.refId ?? "",
        "جمع اقلام": o.subtotal,
        "ارسال": o.shippingCost,
        "تخفیف": o.discountTotal,
        "مبلغ کل": o.total,
        "کد رهگیری": o.trackingCode ?? "",
        "تاریخ": o.createdAt.toISOString(),
        "اقلام": o.items.map((i) => `${i.nameSnapshot}×${i.quantity}`).join(" | "),
      });
    }
    cursor = batch[batch.length - 1].id;
    if (batch.length < CHUNK) break;
  }

  const buf = buildWorkbook(rows);
  return new Response(new Uint8Array(buf), {
    headers: excelResponseHeaders("orders.xlsx"),
  });
}
