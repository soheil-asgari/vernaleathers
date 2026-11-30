"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { startPayment } from "@/lib/payments";

export interface PayResult {
  ok: boolean;
  error?: string;
  redirectUrl?: string;
}

/**
 * Initiate the ZarinPal payment for a pending order owned by the current user.
 * Returns the gateway StartPay URL to redirect to.
 */
export async function startPaymentAction(orderNumber: string): Promise<PayResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "برای پرداخت ابتدا وارد حساب شوید." };

  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order || order.userId !== user.id) return { ok: false, error: "سفارش یافت نشد." };

  const result = await startPayment(order.id);
  if (!result.ok) return { ok: false, error: result.error };

  return { ok: true, redirectUrl: result.redirectUrl };
}

/**
 * Retry payment for a failed/pending order (failure page button).
 * Same guardrails as the original payment.
 */
export async function retryPaymentAction(orderNumber: string): Promise<PayResult> {
  return startPaymentAction(orderNumber);
}
