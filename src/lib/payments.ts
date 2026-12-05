import "server-only";

import { prisma } from "./prisma";
import { getZarinpalConfig, paymentRequest, paymentVerify, startPayUrl } from "./zarinpal";
import { PaymentStatus, OrderStatus } from "./constants";
import { getSmsProvider } from "./sms";
import { sendOrderPlacedCustomer, notifyAdminNewOrder, notifyAdminPaymentNeedsReview } from "./notifications";
import { formatPrice } from "./formatPrice";

/** PENDING orders older than this have their stock reservation released. */
export const ORDER_EXPIRY_MINUTES = 30;

export interface StartPaymentResult {
  ok: boolean;
  error?: string;
  redirectUrl?: string;
}

export interface HandleCallbackResult {
  ok: boolean;
  alreadyProcessed?: boolean;
  orderNumber?: string;
  refId?: string;
  error?: string;
}

/**
 * Start a payment for an order: creates a Payment record, requests an
 * authority from ZarinPal and returns the StartPay redirect URL.
 * Amount is validated against the stored order total — never query params.
 */
export async function startPayment(orderId: string): Promise<StartPaymentResult> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, error: "سفارش یافت نشد." };
  if (order.status !== OrderStatus.PENDING) {
    return { ok: false, error: "این سفارش قابل پرداخت نیست." };
  }
  // Expired reservation — refuse and let the release job free the stock.
  if (order.expiresAt && order.expiresAt < new Date()) {
    return { ok: false, error: "مهلت پرداخت این سفارش به پایان رسیده است. لطفاً سفارش جدیدی ثبت کنید." };
  }

  const cfg = getZarinpalConfig();
  const user = order.userId
    ? await prisma.user.findUnique({ where: { id: order.userId } })
    : null;

  const req = await paymentRequest(cfg, {
    amountToman: order.total,
    description: `پرداخت سفارش ${order.orderNumber} - فروشگاه ورنا`,
    mobile: user?.phone,
    email: user?.email ?? undefined,
  });

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      gateway: "ZarinPal",
      amount: order.total,
      status: req.ok ? PaymentStatus.PENDING : PaymentStatus.FAILED,
      authority: req.authority,
      rawResponse: safeJson(req.raw),
    },
  });

  if (!req.ok || !req.authority) {
    console.error(
      `[Payment] request failed for order ${order.orderNumber}: code=${req.code} msg=${req.message}`
    );
    return {
      ok: false,
      error: "ایجاد تراکنش در درگاه پرداخت ناموفق بود. لطفاً دوباره تلاش کنید.",
    };
  }

  return { ok: true, redirectUrl: startPayUrl(cfg.sandbox, req.authority) };
}

/**
 * Handle the gateway callback (GET /payment/callback?Authority=...&Status=...).
 *
 * Idempotency: the Payment row acts as the lock. If a PENDING payment with
 * this authority is already SUCCESS, we short-circuit. State transitions
 * (payment + order + stock + cart + discount) run inside one DB transaction
 * guarded by re-checking the payment status inside it, so refreshing the
 * callback can never double-process.
 */
export async function handlePaymentCallback(
  authority: string,
  gatewayStatus: string
): Promise<HandleCallbackResult> {
  const payment = await prisma.payment.findFirst({
    where: { authority },
    include: { order: true },
  });
  if (!payment) {
    return { ok: false, error: "تراکنش یافت نشد." };
  }

  // Idempotent short-circuit: already fully processed.
  if (payment.status === PaymentStatus.SUCCESS) {
    return {
      ok: true,
      alreadyProcessed: true,
      orderNumber: payment.order.orderNumber,
      refId: payment.refId ?? undefined,
    };
  }

  // Needs manual review: gateway accepted the payment but the order was not
  // claimable (CANCELLED or otherwise already finalized). Recorded once; the
  // customer sees a clear message with the ZarinPal ref id.
  if (payment.status === PaymentStatus.NEEDS_REVIEW) {
    return {
      ok: false,
      alreadyProcessed: true,
      orderNumber: payment.order.orderNumber,
      refId: payment.refId ?? undefined,
      error: "پرداخت شما انجام شده اما سفارش قابل تأیید خودکار نیست. این تراکنش برای بررسی دستی ثبت شد. کد پیگیری درگاه: " + (payment.refId ?? "—"),
    };
  }

  // Cancelled / failed at the gateway.
  if (gatewayStatus.toUpperCase() !== "OK") {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.FAILED, rawResponse: safeJson({ gatewayStatus }) },
    });
    // Order stays PENDING; stock is released by the expiry job.
    return { ok: false, orderNumber: payment.order.orderNumber, error: "پرداخت لغو شد." };
  }

  const cfg = getZarinpalConfig();
  // Verify against the stored order total, never query params.
  const verify = await paymentVerify(cfg, {
    amountToman: payment.order.total,
    authority,
  });

  // Persist the raw response either way (no secrets in the log line).
  await prisma.payment.update({
    where: { id: payment.id },
    data: { rawResponse: safeJson(verify.raw) },
  });

  if (!verify.ok) {
    console.error(`[Payment] verify failed for order ${payment.order.orderNumber}: code=${verify.code}`);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: PaymentStatus.FAILED },
    });
    return {
      ok: false,
      orderNumber: payment.order.orderNumber,
      error: verify.message ?? "تأیید پرداخت ناموفق بود.",
    };
  }

  // Success path inside a transaction. Re-check payment status atomically so
  // concurrent/refreshed callbacks cannot double-apply. Only a PENDING order
  // may become PAID; anything else is recorded for manual review, untouched.
  try {
    await prisma.$transaction(async (tx) => {
      // Atomic claim: only PENDING -> SUCCESS transition proceeds.
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: PaymentStatus.PENDING },
        data: {
          status: PaymentStatus.SUCCESS,
          refId: verify.refId,
          cardPan: verify.cardPan,
          rawResponse: safeJson(verify.raw),
        },
      });
      if (claimed.count === 0) {
        // Another callback already processed it.
        throw new AlreadyProcessedError();
      }

      // Conditional order claim: only PENDING -> PAID. A CANCELLED or already
      // finalized order is never modified; flag the payment for manual review.
      const orderClaimed = await tx.order.updateMany({
        where: { id: payment.orderId, status: OrderStatus.PENDING },
        data: { status: OrderStatus.PAID, gatewayRefId: verify.refId },
      });
      if (orderClaimed.count === 0) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.NEEDS_REVIEW,
            refId: verify.refId,
            rawResponse: safeJson(verify.raw),
          },
        });
        throw new NeedsReviewError();
      }

      // Stock was already reserved at order creation; nothing to decrement.
      // Discount usage is claimed atomically at order creation (checkout
      // transaction) — only the user's cart is cleared here.
      if (payment.order.userId) {
        const cart = await tx.cart.findFirst({ where: { userId: payment.order.userId } });
        if (cart) await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }
    });
  } catch (err) {
    if (err instanceof AlreadyProcessedError) {
      return {
        ok: true,
        alreadyProcessed: true,
        orderNumber: payment.order.orderNumber,
        refId: verify.refId,
      };
    }
    if (err instanceof NeedsReviewError) {
      console.error(
        `[Payment] order ${payment.order.orderNumber} not claimable (status=${payment.order.status}); payment flagged NEEDS_REVIEW, refId=${verify.refId}`
      );
      // Best-effort admin SMS — never fails the callback flow.
      await notifyAdminPaymentNeedsReview(payment.order.orderNumber, verify.refId);
      return {
        ok: false,
        alreadyProcessed: true,
        orderNumber: payment.order.orderNumber,
        refId: verify.refId,
        error:
          "پرداخت شما با موفقیت انجام شده اما سفارش قابل تأیید خودکار نیست. این تراکنش برای بررسی دستی ثبت شد و کارشناسان ما با شما تماس می‌گیرند. کد پیگیری درگاه: " +
          (verify.refId ?? "—"),
      };
    }
    throw err;
  }

  // Order confirmation SMS: customer (#NAME#, #ORDER_ID#) + admin (#ORDER_ID#,
  // #NAME#, #AMOUNT#). Templates configured via SMSIR_TPL_ORDER_PLACED /
  // SMSIR_TPL_ORDER_ADMIN. Never fails the payment flow.
  try {
    if (payment.order.userId) {
      const user = await prisma.user.findUnique({ where: { id: payment.order.userId } });
      if (user) {
        await sendOrderPlacedCustomer(user.phone, user.name, payment.order.orderNumber);
        await notifyAdminNewOrder(payment.order.orderNumber, user.name, payment.order.total);
      }
    }
  } catch (err) {
    console.error("[SMS] order-placed notification failed:", err instanceof Error ? err.message : err);
  }

  return { ok: true, orderNumber: payment.order.orderNumber, refId: verify.refId };
}

/**
 * Release stock reservations for expired PENDING orders (cron/scheduled job;
 * call from an external scheduler hitting a secured endpoint, or a cron worker).
 * Restores variant stock and marks orders CANCELLED. Never touches PAID orders.
 */
export async function releaseExpiredOrders(): Promise<{ released: number }> {
  const cutoff = new Date(Date.now() - ORDER_EXPIRY_MINUTES * 60_000);
  const expired = await prisma.order.findMany({
    where: {
      status: OrderStatus.PENDING,
      createdAt: { lt: cutoff },
    },
    include: { items: true },
  });

  let released = 0;
  for (const order of expired) {
    try {
      await prisma.$transaction(async (tx) => {
        // Only cancel if still PENDING (atomic guard).
        const claimed = await tx.order.updateMany({
          where: { id: order.id, status: OrderStatus.PENDING },
          data: { status: OrderStatus.CANCELLED },
        });
        if (claimed.count === 0) return;

        for (const item of order.items) {
          if (item.variantId) {
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
        // Release the discount use claimed at order creation — exactly once,
        // since only a successful PENDING→CANCELLED claim reaches this point.
        if (order.discountCode) {
          await tx.discountCode.updateMany({
            where: { code: order.discountCode, usedCount: { gt: 0 } },
            data: { usedCount: { decrement: 1 } },
          });
        }
        released++;
      });
    } catch (err) {
      console.error(`[Payment] failed to release order ${order.orderNumber}:`, err instanceof Error ? err.message : err);
    }
  }
  return { released };
}

/** Serialize to a JSON string for Payment.rawResponse. */
function safeJson(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

class AlreadyProcessedError extends Error {
  constructor() {
    super("payment already processed");
  }
}

/** Gateway verified the payment but the order was not PENDING: manual review. */
class NeedsReviewError extends Error {
  constructor() {
    super("order not claimable; payment needs manual review");
  }
}
