import { prisma } from "@/lib/prisma";
import { OrderStatus, PaymentStatus } from "@/lib/constants";
import { toFa } from "@/lib/toFa";
import type { DateRange } from "@/lib/dateRange";

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

function paidWhere(range: DateRange) {
  return {
    status: { in: PAID_SET },
    createdAt: { gte: range.from, lte: range.to },
  };
}

/** Sales aggregated per day. */
export async function salesByDay(range: DateRange) {
  const orders = await prisma.order.findMany({
    where: paidWhere(range),
    select: { createdAt: true, total: true },
  });
  const map = new Map<string, { sales: number; orders: number }>();
  for (const o of orders) {
    const key = o.createdAt.toISOString().slice(0, 10);
    const cur = map.get(key) ?? { sales: 0, orders: 0 };
    cur.sales += o.total;
    cur.orders += 1;
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, v]) => ({ day, ...v }));
}

/** Group daily rows into ISO weeks or Gregorian months (for weekly/monthly views). */
export function aggregateDaily(
  daily: Array<{ day: string; sales: number; orders: number }>,
  granularity: "day" | "week" | "month"
) {
  if (granularity === "day") return daily.map((d) => ({ key: d.day, ...d }));
  const map = new Map<string, { sales: number; orders: number }>();
  for (const d of daily) {
    const key =
      granularity === "month"
        ? d.day.slice(0, 7)
        : isoWeekKey(new Date(d.day));
    const cur = map.get(key) ?? { sales: 0, orders: 0 };
    cur.sales += d.sales;
    cur.orders += d.orders;
    map.set(key, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, v]) => ({ key, sales: v.sales, orders: v.orders }));
}

function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((date.getTime() - firstThursday.getTime()) / 86_400_000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7
    );
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Sales per product (units + revenue), asc/desc selectable. */
export async function salesByProduct(range: DateRange, limit = 50) {
  const items = await prisma.orderItem.findMany({
    where: { order: paidWhere(range) },
    select: { productId: true, nameSnapshot: true, priceSnapshot: true, quantity: true },
  });
  const map = new Map<string, { name: string; soldCount: number; revenue: number }>();
  for (const i of items) {
    const cur = map.get(i.productId) ?? { name: i.nameSnapshot, soldCount: 0, revenue: 0 };
    cur.soldCount += i.quantity;
    cur.revenue += i.priceSnapshot * i.quantity;
    map.set(i.productId, cur);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, limit);
}

/** Sales per category. */
export async function salesByCategory(range: DateRange) {
  const items = await prisma.orderItem.findMany({
    where: { order: paidWhere(range) },
    select: {
      productId: true,
      quantity: true,
      priceSnapshot: true,
      product: { select: { category: { select: { id: true, name: true } } } },
    },
  });
  const map = new Map<string, { name: string; soldCount: number; revenue: number }>();
  for (const i of items) {
    const cat = i.product.category;
    const cur = map.get(cat.id) ?? { name: cat.name, soldCount: 0, revenue: 0 };
    cur.soldCount += i.quantity;
    cur.revenue += i.priceSnapshot * i.quantity;
    map.set(cat.id, cur);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
}

/** Customer segmentation: new vs returning + top customers. */
export async function customerReport(range: DateRange) {
  const paidOrders = await prisma.order.findMany({
    where: paidWhere(range),
    select: { userId: true, total: true },
  });
  const inRangeUserIds = [...new Set(paidOrders.map((o) => o.userId).filter(Boolean))] as string[];

  // Users who had paid orders before the range start = returning.
  const earlier = await prisma.order.findMany({
    where: {
      status: { in: PAID_SET },
      createdAt: { lt: range.from },
      userId: { in: inRangeUserIds },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  const returningIds = new Set(earlier.map((o) => o.userId));

  const topMap = new Map<string, number>();
  for (const o of paidOrders) {
    if (!o.userId) continue;
    topMap.set(o.userId, (topMap.get(o.userId) ?? 0) + o.total);
  }
  const topIds = [...topMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const users = await prisma.user.findMany({
    where: { id: { in: topIds.map(([id]) => id) } },
    select: { id: true, name: true, phone: true },
  });
  const nameOf = new Map(users.map((u) => [u.id, u]));

  return {
    newCount: inRangeUserIds.filter((id) => !returningIds.has(id)).length,
    returningCount: inRangeUserIds.filter((id) => returningIds.has(id)).length,
    topCustomers: topIds.map(([id, spend]) => ({
      name: nameOf.get(id)?.name ?? "—",
      phone: nameOf.get(id)?.phone ?? "",
      spend,
    })),
  };
}

/** Discount code usage within range (codes recorded on orders). */
export async function discountUsageReport(range: DateRange) {
  const orders = await prisma.order.findMany({
    where: { ...paidWhere(range), discountCode: { not: null } },
    select: { discountCode: true, discountTotal: true },
  });
  const map = new Map<string, { uses: number; totalDiscount: number }>();
  for (const o of orders) {
    const code = o.discountCode!;
    const cur = map.get(code) ?? { uses: 0, totalDiscount: 0 };
    cur.uses += 1;
    cur.totalDiscount += o.discountTotal;
    map.set(code, cur);
  }
  return [...map.entries()].sort((a, b) => b[1].uses - a[1].uses).map(([code, v]) => ({ code, ...v }));
}

/** Payment report: success vs failure + failure reasons (from rawResponse). */
export async function paymentReport(range: DateRange) {
  const payments = await prisma.payment.findMany({
    where: { createdAt: { gte: range.from, lte: range.to } },
    select: { status: true, amount: true, rawResponse: true },
  });
  const success = payments.filter((p) => p.status === PaymentStatus.SUCCESS);
  const failed = payments.filter((p) => p.status === PaymentStatus.FAILED);

  const reasons = new Map<string, number>();
  for (const p of failed) {
    let reason = "نامشخص";
    try {
      if (p.rawResponse) {
        const parsed = JSON.parse(p.rawResponse) as { message?: string; code?: string };
        reason = parsed.message ?? parsed.code ?? reason;
      }
    } catch {
      /* keep default */
    }
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }

  return {
    successCount: success.length,
    successAmount: success.reduce((s, p) => s + p.amount, 0),
    failedCount: failed.length,
    failureReasons: [...reasons.entries()].sort((a, b) => b[1] - a[1]).map(([reason, count]) => ({ reason, count })),
  };
}

/** Inventory valuation + slow movers (no paid sales in N days). */
export async function inventoryReport(range: DateRange, slowDays: number) {
  const variants = await prisma.productVariant.findMany({
    include: { product: { select: { name: true, sku: true, price: true } } },
  });
  const cutoff = new Date(Date.now() - slowDays * 86_400_000);
  const sales = await prisma.orderItem.findMany({
    where: {
      order: { status: { in: PAID_SET }, createdAt: { gte: cutoff } },
      variantId: { not: null },
    },
    select: { variantId: true, quantity: true },
  });
  const soldSince = new Map<string, number>();
  for (const s of sales) {
    if (s.variantId) soldSince.set(s.variantId, (soldSince.get(s.variantId) ?? 0) + s.quantity);
  }

  let valuation = 0;
  const slow: Array<{ name: string; sku: string; color: string; stock: number }> = [];
  for (const v of variants) {
    const price = v.priceOverride ?? v.product.price;
    valuation += price * v.stock;
    if (v.stock > 0 && (soldSince.get(v.id) ?? 0) === 0) {
      slow.push({ name: v.product.name, sku: v.product.sku, color: v.color, stock: v.stock });
    }
  }
  slow.sort((a, b) => b.stock - a.stock);
  return { valuation, slowCount: slow.length, slow: slow.slice(0, 50) };
}

/** Persian digit week/month labels for chart tables. */
export function faLabel(key: string): string {
  return toFa(key);
}
