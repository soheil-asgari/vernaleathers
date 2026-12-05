import { prisma } from "./prisma";
import { OrderStatus, PaymentStatus } from "./constants";
import { formatJalali } from "./jalali";

/** Payments flagged for manual review (order not claimable at callback time). */
export async function getNeedsReviewPayments(take = 20) {
  return prisma.payment.findMany({
    where: { status: PaymentStatus.NEEDS_REVIEW },
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      orderId: true,
      amount: true,
      refId: true,
      createdAt: true,
      order: { select: { orderNumber: true } },
    },
  });
}

export type PeriodKey = "today" | "7d" | "30d" | "custom";

export interface PeriodRange {
  from: Date;
  to: Date;
  prevFrom: Date;
  prevTo: Date;
  /** Whole-day boundaries for the daily series (one bucket per day). */
  days: number;
}

/** Resolve the selected reporting period and the equivalent previous period. */
export function resolvePeriod(period: PeriodKey, customFrom?: string, customTo?: string): PeriodRange {
  const now = new Date();
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let from: Date;
  let days: number;

  if (period === "today") {
    from = startOfToday;
    days = 1;
  } else {
    days = period === "7d" ? 7 : period === "30d" ? 30 : 30; // custom defaults span 30 buckets
    from = new Date(startOfToday.getTime() - (days - 1) * 86_400_000);
    if (period === "custom" && customFrom) {
      const cf = new Date(customFrom);
      if (!Number.isNaN(cf.getTime())) from = cf;
      if (customTo) {
        const ct = new Date(customTo);
        ct.setHours(23, 59, 59, 999);
        if (!Number.isNaN(ct.getTime())) {
          days = Math.max(1, Math.ceil((ct.getTime() - from.getTime()) / 86_400_000));
          return buildRange(from, ct, days);
        }
      }
    }
  }
  return buildRange(from, endOfToday, days);
}

function buildRange(from: Date, to: Date, days: number): PeriodRange {
  const span = to.getTime() - from.getTime();
  return {
    from,
    to,
    prevFrom: new Date(from.getTime() - span),
    prevTo: new Date(from.getTime()),
    days,
  };
}

export interface Kpis {
  totalSales: number;
  ordersCount: number;
  avgOrderValue: number;
  newCustomers: number;
  paidCount: number;
  pendingCount: number;
  conversion: number; // paid / (paid + pending), 0..100
  prevTotalSales: number;
  prevOrdersCount: number;
  prevAvgOrderValue: number;
  prevNewCustomers: number;
}

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

/** Efficient server-side aggregations for the KPI cards (current + previous period). */
export async function getKpis(range: PeriodRange): Promise<Kpis> {
  const paidWhere = { status: { in: PAID_SET } } as const;

  const [curAgg, prevAgg, curNewUsers, prevNewUsers, curStatusCounts, prevStatusCounts] = await Promise.all([
    prisma.order.aggregate({
      where: { createdAt: { gte: range.from, lt: range.to }, ...paidWhere },
      _sum: { total: true },
      _count: true,
    }),
    prisma.order.aggregate({
      where: { createdAt: { gte: range.prevFrom, lt: range.prevTo }, ...paidWhere },
      _sum: { total: true },
      _count: true,
    }),
    prisma.user.count({ where: { createdAt: { gte: range.from, lt: range.to } } }),
    prisma.user.count({ where: { createdAt: { gte: range.prevFrom, lt: range.prevTo } } }),
    prisma.order.groupBy({
      by: ["status"],
      where: { createdAt: { gte: range.from, lt: range.to } },
      _count: true,
    }),
    prisma.order.groupBy({
      by: ["status"],
      where: { createdAt: { gte: range.prevFrom, lt: range.prevTo } },
      _count: true,
    }),
  ]);

  const totalSales = curAgg._sum.total ?? 0;
  const ordersCount = curAgg._count;
  const prevTotalSales = prevAgg._sum.total ?? 0;
  const prevOrdersCount = prevAgg._count;

  const paidCount = curStatusCounts
    .filter((g) => (PAID_SET as readonly string[]).includes(g.status))
    .reduce((s, g) => s + g._count, 0);
  const pendingCount = curStatusCounts.find((g) => g.status === OrderStatus.PENDING)?._count ?? 0;
  const conversion = paidCount + pendingCount > 0 ? Math.round((paidCount / (paidCount + pendingCount)) * 100) : 0;

  return {
    totalSales,
    ordersCount,
    avgOrderValue: ordersCount > 0 ? Math.round(totalSales / ordersCount) : 0,
    newCustomers: curNewUsers,
    paidCount,
    pendingCount,
    conversion,
    prevTotalSales,
    prevOrdersCount,
    prevAvgOrderValue: prevOrdersCount > 0 ? Math.round(prevTotalSales / prevOrdersCount) : 0,
    prevNewCustomers: prevNewUsers,
  };
}

export interface DailySalesPoint {
  label: string; // Jalali date label
  sales: number;
  orders: number;
}

/** Daily sales series (paid orders only) with Jalali labels. */
export async function getDailySales(range: PeriodRange): Promise<DailySalesPoint[]> {
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: range.from, lt: range.to }, status: { in: PAID_SET } },
    select: { createdAt: true, total: true },
  });

  const buckets = new Map<string, { sales: number; orders: number; date: Date }>();
  for (let i = 0; i < range.days; i++) {
    const d = new Date(range.from.getTime() + i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    buckets.set(key, { sales: 0, orders: 0, date: d });
  }

  for (const o of orders) {
    const key = new Date(o.createdAt.getFullYear(), o.createdAt.getMonth(), o.createdAt.getDate())
      .toISOString()
      .slice(0, 10);
    const b = buckets.get(key);
    if (b) {
      b.sales += o.total;
      b.orders += 1;
    }
  }

  return [...buckets.values()].map((b) => ({
    label: formatJalali(b.date),
    sales: b.sales,
    orders: b.orders,
  }));
}

export interface StatusSlice {
  status: string;
  count: number;
}

/** Orders grouped by status for the donut chart. */
export async function getOrdersByStatus(range: PeriodRange): Promise<StatusSlice[]> {
  const groups = await prisma.order.groupBy({
    by: ["status"],
    where: { createdAt: { gte: range.from, lt: range.to } },
    _count: true,
    orderBy: { _count: { status: "desc" } },
  });
  return groups.map((g) => ({ status: g.status, count: g._count }));
}

export interface TopProduct {
  id: string;
  name: string;
  soldCount: number;
  revenue: number;
}

export interface TopCategory {
  id: string;
  name: string;
  soldCount: number;
}

/** Top 5 best-selling products and top categories (paid orders in period). */
export async function getTopProductsAndCategories(
  range: PeriodRange,
  productLimit = 5,
  categoryLimit = 5
): Promise<{ topProducts: TopProduct[]; topCategories: TopCategory[] }> {
  const paidOrders = await prisma.order.findMany({
    where: { createdAt: { gte: range.from, lt: range.to }, status: { in: PAID_SET } },
    select: { items: { select: { productId: true, quantity: true, priceSnapshot: true, product: { select: { categoryId: true } } } } },
  });

  const productMap = new Map<string, { count: number; revenue: number }>();
  const categoryMap = new Map<string, number>();
  for (const o of paidOrders) {
    for (const item of o.items) {
      const p = productMap.get(item.productId) ?? { count: 0, revenue: 0 };
      p.count += item.quantity;
      p.revenue += item.quantity * item.priceSnapshot;
      productMap.set(item.productId, p);
      categoryMap.set(item.product.categoryId, (categoryMap.get(item.product.categoryId) ?? 0) + item.quantity);
    }
  }

  const topProductIds = [...productMap.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, productLimit);
  const products = topProductIds.length
    ? await prisma.product.findMany({ where: { id: { in: topProductIds.map(([id]) => id) } }, select: { id: true, name: true } })
    : [];
  const nameOf = new Map(products.map((p) => [p.id, p.name]));

  const topCategoryIds = [...categoryMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, categoryLimit);
  const categories = topCategoryIds.length
    ? await prisma.category.findMany({ where: { id: { in: topCategoryIds.map(([id]) => id) } }, select: { id: true, name: true } })
    : [];
  const catNameOf = new Map(categories.map((c) => [c.id, c.name]));

  return {
    topProducts: topProductIds.map(([id, v]) => ({
      id,
      name: nameOf.get(id) ?? id,
      soldCount: v.count,
      revenue: v.revenue,
    })),
    topCategories: topCategoryIds.map(([id, count]) => ({
      id,
      name: catNameOf.get(id) ?? id,
      soldCount: count,
    })),
  };
}

export interface LowStockVariant {
  id: string;
  productName: string;
  color: string;
  sku: string;
  stock: number;
}

/** Variants with stock <= threshold (setting `lowStockThreshold`, default 5). */
export async function getLowStock(threshold: number, limit = 10): Promise<LowStockVariant[]> {
  const variants = await prisma.productVariant.findMany({
    where: { stock: { lte: threshold } },
    include: { product: { select: { name: true } } },
    orderBy: { stock: "asc" },
    take: limit,
  });
  return variants.map((v) => ({
    id: v.id,
    productName: v.product.name,
    color: v.color,
    sku: v.sku,
    stock: v.stock,
  }));
}

export interface FailedPayment {
  id: string;
  orderNumber: string;
  amount: number;
  createdAt: Date;
  hasAuthority: boolean; // true = reached the gateway then failed/abandoned
}

/** Failed gateway payments + pending orders whose gateway session expired (abandoned). */
export async function getFailedPayments(limit = 10): Promise<{ failed: FailedPayment[]; abandoned: FailedPayment[] }> {
  const failedRows = await prisma.payment.findMany({
    where: { status: PaymentStatus.FAILED },
    include: { order: { select: { orderNumber: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const abandonedRows = await prisma.payment.findMany({
    where: { status: PaymentStatus.PENDING, createdAt: { lt: new Date(Date.now() - 30 * 60_000) } },
    include: { order: { select: { orderNumber: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  const map = (rows: typeof failedRows): FailedPayment[] =>
    rows.map((p) => ({
      id: p.id,
      orderNumber: p.order.orderNumber,
      amount: p.amount,
      createdAt: p.createdAt,
      hasAuthority: Boolean(p.authority),
    }));
  return { failed: map(failedRows), abandoned: map(abandonedRows) };
}
