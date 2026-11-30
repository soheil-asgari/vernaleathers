"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { ORDER_STATUS_LABELS } from "@/lib/orderStatus";
import { OrderStatus } from "@/lib/constants";
import { getSmsProvider } from "@/lib/sms";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toFa } from "@/lib/toFa";

export interface StatusResult {
  ok: boolean;
  error?: string;
}

const STATUS_SMS: Record<string, (orderNumber: string, tracking?: string | null) => string> = {
  [OrderStatus.PROCESSING]: (n) => `سفارش ${n} شما در حال پردازش است. فروشگاه ورنا`,
  [OrderStatus.SHIPPED]: (n, t) =>
    `سفارش ${n} ارسال شد.${t ? ` کد رهگیری پست: ${t}` : ""} فروشگاه ورنا`,
  [OrderStatus.DELIVERED]: (n) => `سفارش ${n} تحویل شد. از خرید شما سپاسگزاریم. فروشگاه ورنا`,
  [OrderStatus.CANCELLED]: (n) => `سفارش ${n} لغو شد. در صورت پرداخت، مبلغ حداکثر تا ۷۲ ساعت بازگردانده می‌شود. فروشگاه ورنا`,
  [OrderStatus.REFUNDED]: (n) => `وجه سفارش ${n} بازگردانده شد. فروشگاه ورنا`,
};

/** Change an order's status with optional note; sends SMS notification. Audited. */
export async function updateOrderStatusAction(
  orderId: string,
  status: string,
  options?: { note?: string; sendSms?: boolean }
): Promise<StatusResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  if (!(status in ORDER_STATUS_LABELS)) {
    return { ok: false, error: "وضعیت نامعتبر است." };
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { user: { select: { phone: true } } },
  });
  if (!order) return { ok: false, error: "سفارش یافت نشد." };
  if (order.status === status) return { ok: true };

  await prisma.order.update({
    where: { id: orderId },
    data: {
      status,
      ...(status === OrderStatus.REFUNDED ? { refundedAt: new Date() } : {}),
    },
  });
  await prisma.orderEvent.create({
    data: {
      orderId,
      adminId: admin.id,
      type: "STATUS",
      fromStatus: order.status,
      toStatus: status,
      note: options?.note?.trim() || null,
    },
  });
  await audit(admin.id, "UPDATE", "Order", orderId, {
    before: order.status,
    after: status,
    note: options?.note,
  });

  const smsText = STATUS_SMS[status]?.(order.orderNumber, order.trackingCode);
  if (options?.sendSms !== false && smsText && order.user?.phone) {
    try {
      await getSmsProvider().send(order.user.phone, smsText);
    } catch (e) {
      console.error("Order status SMS failed", e);
    }
  }

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account/orders");
  return { ok: true };
}

/** Save or update the postal tracking code for an order. Audited. */
export async function setTrackingCodeAction(orderId: string, trackingCode: string): Promise<StatusResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const code = trackingCode.trim();
  if (code && !/^[A-Za-z0-9-]{5,30}$/.test(code)) {
    return { ok: false, error: "کد رهگیری نامعتبر است." };
  }
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "سفارش یافت نشد." };

  await prisma.order.update({ where: { id: orderId }, data: { trackingCode: code || null } });
  await prisma.orderEvent.create({
    data: { orderId, adminId: admin.id, type: "TRACKING", note: code || null },
  });
  await audit(admin.id, "UPDATE", "Order.trackingCode", orderId, {
    before: order.trackingCode,
    after: code || null,
  });

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath(`/account/orders/${order.orderNumber}`);
  return { ok: true };
}

/** Mark an order as refunded manually (money returned outside the gateway). Audited. */
export async function markRefundedAction(orderId: string, note?: string): Promise<StatusResult> {
  return updateOrderStatusAction(orderId, OrderStatus.REFUNDED, { note, sendSms: true });
}
