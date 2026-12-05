"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { ORDER_STATUS_LABELS, isTransitionAllowed, STOCK_RELEASING_STATUSES } from "@/lib/orderStatus";
import { OrderStatus } from "@/lib/constants";
import { sendPlainSms } from "@/lib/sms";
import {
  sendOrderApproved,
  sendOrderPreparing,
  sendShippedTehran,
  sendShippedPost,
} from "@/lib/notifications";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toFa } from "@/lib/toFa";

export interface StatusResult {
  ok: boolean;
  error?: string;
}

const STATUS_SMS: Record<string, (orderNumber: string, tracking?: string | null) => string> = {
  [OrderStatus.PROCESSING]: (n) => `سفارش ${n} شما تأیید شد و در حال پردازش است. فروشگاه ورنا`,
  [OrderStatus.DELIVERED]: (n) => `سفارش ${n} تحویل شد. از خرید شما سپاسگزاریم. فروشگاه ورنا`,
  [OrderStatus.CANCELLED]: (n) => `سفارش ${n} لغو شد. در صورت پرداخت، مبلغ حداکثر تا ۷۲ ساعت بازگردانده می‌شود. فروشگاه ورنا`,
  [OrderStatus.REFUNDED]: (n) => `وجه سفارش ${n} بازگردانده شد. فروشگاه ورنا`,
};

export interface ShipOptions {
  /** Tehran courier phone (required when shipping within Tehran). */
  courierPhone?: string;
  /** Postal tracking code (required when shipping outside Tehran). */
  trackingCode?: string;
  /** True when the destination city is Tehran (courier dispatch). */
  isTehran?: boolean;
}

/** Change an order's status with optional note; sends SMS notification. Audited. */
export async function updateOrderStatusAction(
  orderId: string,
  status: string,
  options?: {
    note?: string;
    sendSms?: boolean;
    /** Ship details — only used when status = SHIPPED. */
    ship?: ShipOptions;
  }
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
    include: {
      user: { select: { phone: true } },
      items: { select: { variantId: true, quantity: true } },
    },
  });
  if (!order) return { ok: false, error: "سفارش یافت نشد." };
  if (order.status === status) return { ok: true };

  // Server-side enforcement of the allowed-transition map.
  if (!isTransitionAllowed(order.status, status)) {
    return {
      ok: false,
      error: `تغییر وضعیت از «${ORDER_STATUS_LABELS[order.status as keyof typeof ORDER_STATUS_LABELS] ?? order.status}» به «${ORDER_STATUS_LABELS[status as keyof typeof ORDER_STATUS_LABELS] ?? status}» مجاز نیست.`,
    };
  }

  // Everything that mutates data happens in ONE transaction. Stock restore
  // is guarded by a conditional update (status still = old value) so a
  // concurrent CANCELLED→(already restored) retry never double-restores.
  const stockReleasing = STOCK_RELEASING_STATUSES.includes(status);

  // Shipping validation: courier phone for Tehran, tracking code for the rest.
  let shipUpdate: { trackingCode?: string } = {};
  if (status === OrderStatus.SHIPPED && options?.ship) {
    const { courierPhone, trackingCode, isTehran } = options.ship;
    if (isTehran) {
      if (!courierPhone?.trim()) {
        return { ok: false, error: "برای ارسال در تهران شماره تماس پیک الزامی است." };
      }
      if (!/^09\d{9}$/.test(courierPhone.trim())) {
        return { ok: false, error: "شماره تماس پیک معتبر نیست." };
      }
    } else {
      if (!trackingCode?.trim()) {
        return { ok: false, error: "برای ارسال به شهرستان کد رهگیری پست الزامی است." };
      }
      if (!/^[A-Za-z0-9-]{5,30}$/.test(trackingCode.trim())) {
        return { ok: false, error: "کد رهگیری پست نامعتبر است." };
      }
      shipUpdate = { trackingCode: trackingCode.trim() };
    }
  }

  await prisma.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status }, // optimistic guard
      data: {
        status,
        ...(status === OrderStatus.REFUNDED ? { refundedAt: new Date() } : {}),
        ...shipUpdate,
      },
    });
    if (updated.count === 0) {
      throw new Error("CONCURRENT_STATUS_CHANGE");
    }

    if (stockReleasing) {
      for (const item of order.items) {
        if (!item.variantId) continue;
        const variant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
        if (!variant) continue;
        await tx.productVariant.update({
          where: { id: variant.id },
          data: { stock: { increment: item.quantity } },
        });
        await tx.stockAdjustment.create({
          data: {
            variantId: variant.id,
            adminId: admin.id,
            delta: item.quantity,
            reason: `بازگشت موجودی — لغو/مرجوعی سفارش ${order.orderNumber}`,
          },
        });
      }
    }

    // Release the discount use claimed at order creation — exactly once, since
    // only a successful optimistic claim (old status → cancelling status,
    // never from CANCELLED/REFUNDED back) reaches this point.
    if (STOCK_RELEASING_STATUSES.includes(status) && order.discountCode) {
      await tx.discountCode.updateMany({
        where: { code: order.discountCode, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    await tx.orderEvent.create({
      data: {
        orderId,
        adminId: admin.id,
        type: "STATUS",
        fromStatus: order.status,
        toStatus: status,
        note: options?.note?.trim() || null,
      },
    });
  });

  await audit(admin.id, "UPDATE", "Order", orderId, {
    before: order.status,
    after: status,
    note: options?.note,
  });

  // SMS must NEVER fail or roll back the status change — best-effort only.
  if (options?.sendSms !== false && order.user?.phone) {
    const phone = order.user.phone;
    const n = order.orderNumber;
    try {
      if (status === OrderStatus.SHIPPED && options?.ship) {
        const { courierPhone, trackingCode, isTehran } = options.ship;
        if (isTehran && courierPhone) {
          await sendShippedTehran(phone, n, courierPhone.trim());
        } else if (!isTehran && trackingCode) {
          await sendShippedPost(phone, n, trackingCode.trim());
        }
      } else if (status === OrderStatus.PROCESSING && order.status === OrderStatus.PAID) {
        // PAID → PROCESSING means "approved by admin".
        await sendOrderApproved(phone, n);
      } else if (status === OrderStatus.PROCESSING) {
        // Already approved → "preparing" notification (e.g. PAID→PROCESSING retry).
        await sendOrderPreparing(phone, n);
      } else {
        const smsText = STATUS_SMS[status]?.(n, order.trackingCode);
        if (smsText) {
          await sendPlainSms("STATUS_OTHER", phone, smsText);
        }
      }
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

/**
 * Record that the refund for a NEEDS_REVIEW payment has been handled manually.
 * Marks the payment RESOLVED, writes an OrderEvent and an AuditLog entry.
 */
export async function markReviewRefundHandledAction(orderId: string, note?: string): Promise<StatusResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  const payments = await prisma.payment.findMany({
    where: { orderId, status: "NEEDS_REVIEW" },
    orderBy: { createdAt: "desc" },
  });
  if (payments.length === 0) {
    return { ok: false, error: "پرداختِ در انتظار بررسی برای این سفارش یافت نشد." };
  }

  await prisma.$transaction(async (tx) => {
    for (const p of payments) {
      await tx.payment.update({
        where: { id: p.id },
        data: { status: "RESOLVED", rawResponse: JSON.stringify({ resolvedBy: admin.id, resolvedAt: new Date().toISOString() }) },
      });
    }
    await tx.orderEvent.create({
      data: {
        orderId,
        adminId: admin.id,
        type: "NOTE",
        note: `بازگشت وجه پرداختِ نیازمند بررسی انجام شد. کد پیگیری درگاه: ${payments[0].refId ?? "—"}${note ? ` — ${note.trim()}` : ""}`,
      },
    });
  });

  await audit(admin.id, "UPDATE", "Payment.NEEDS_REVIEW", orderId, {
    action: "refund_handled",
    refIds: payments.map((p) => p.refId),
    note: note?.trim() || null,
  });

  revalidatePath("/admin");
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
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
