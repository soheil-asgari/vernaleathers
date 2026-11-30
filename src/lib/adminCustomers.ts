import { prisma } from "@/lib/prisma";
import { OrderStatus } from "@/lib/constants";
import { toLatinDigits } from "@/lib/excel/exportService";

const PAID_SET = [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.DELIVERED];

export interface CustomerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: string;
  createdAt: Date;
  orders: Array<{ total: number; createdAt: Date }>;
  _count: { orders: number };
}

/** Shared customer aggregation for list, detail and export pages. */
export async function fetchCustomers(
  q?: string,
  take?: number,
  skip?: number
): Promise<CustomerRow[]> {
  const where = q
    ? { OR: [{ name: { contains: q } }, { phone: { contains: toLatinDigits(q) } }] }
    : {};

  if (take !== undefined) {
    return prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take,
      skip,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        createdAt: true,
        orders: { where: { status: { in: PAID_SET } }, select: { total: true, createdAt: true } },
        _count: { select: { orders: true } },
      },
    });
  }

  // Chunked cursor iteration for exports (bounded memory).
  const all: CustomerRow[] = [];
  let cursor: string | undefined;
  for (;;) {
    const batch: CustomerRow[] = await prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: 500,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        createdAt: true,
        orders: { where: { status: { in: PAID_SET } }, select: { total: true, createdAt: true } },
        _count: { select: { orders: true } },
      },
    });
    if (batch.length === 0) break;
    all.push(...batch);
    cursor = batch[batch.length - 1].id;
    if (batch.length < 500) break;
  }
  return all;
}

/** Map customer rows to export records. */
export function customersToExportRows(customers: CustomerRow[]): Record<string, unknown>[] {
  return customers.map((c) => ({
    "نام": c.name,
    "موبایل": c.phone,
    "ایمیل": c.email ?? "",
    "تعداد سفارش": c._count.orders,
    "مجموع خرید (تومان)": c.orders.reduce((s, o) => s + o.total, 0),
    "آخرین سفارش": c.orders.length
      ? new Date(Math.max(...c.orders.map((o) => o.createdAt.getTime()))).toISOString().slice(0, 10)
      : "",
    "تاریخ عضویت": c.createdAt.toISOString().slice(0, 10),
  }));
}
