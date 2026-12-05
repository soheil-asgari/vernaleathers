/**
 * Notification layer: maps store events to sms.ir templates.
 *
 * Template IDs come from env (created in the sms.ir panel):
 *   SMSIR_TPL_LOGIN_OTP, SMSIR_TPL_REGISTER_OTP, SMSIR_TPL_FORGOT_OTP,
 *   SMSIR_TPL_CART_REMINDER, SMSIR_TPL_ORDER_PLACED, SMSIR_TPL_ORDER_ADMIN,
 *   SMSIR_TPL_ORDER_APPROVED, SMSIR_TPL_ORDER_PREPARING,
 *   SMSIR_TPL_SHIPPED_TEHRAN, SMSIR_TPL_SHIPPED_POST
 *
 * Template placeholders expected in the sms.ir panel:
 *   #CODE# #NAME# #ORDER_ID# #AMOUNT# #COURIER_PHONE# #TRACKING#
 */

import "server-only";
import { getEnv } from "./env";
import { sendPlainSms, sendTemplatedSms } from "./sms";
import { formatPrice } from "./formatPrice";

/** OTP rate limiting: max 3 sends per phone per 10 minutes (shared by all OTP events). */
const otpAttempts = new Map<string, number[]>();
const OTP_WINDOW_MS = 10 * 60 * 1000;
const OTP_MAX_SENDS = 3;

export function otpRateLimited(phone: string): boolean {
  const now = Date.now();
  const attempts = (otpAttempts.get(phone) ?? []).filter((t) => now - t < OTP_WINDOW_MS);
  if (attempts.length >= OTP_MAX_SENDS) return true;
  attempts.push(now);
  otpAttempts.set(phone, attempts);
  return false;
}

/** Cart-reminder dedup: one reminder per user per 24 hours. */
const CART_REMINDER_TTL_MS = 24 * 3600 * 1000;
const cartReminders = new Map<string, number>(); // userId -> last sent timestamp

export function cartReminderAlreadySent(userId: string): boolean {
  const last = cartReminders.get(userId);
  if (last && Date.now() - last < CART_REMINDER_TTL_MS) return true;
  return false;
}

export function markCartReminderSent(userId: string): void {
  cartReminders.set(userId, Date.now());
}

function tplId(name: keyof ReturnType<typeof getEnv> & string): string | undefined {
  const env = getEnv() as unknown as Record<string, string | undefined>;
  return env[name];
}

/** 1) Login OTP (#CODE#) */
export async function sendLoginOtp(phone: string, code: string): Promise<boolean> {
  if (otpRateLimited(phone)) return false;
  return sendTemplatedSms("LOGIN_OTP", phone, tplId("SMSIR_TPL_LOGIN_OTP"), { CODE: code });
}

/** 2) Registration OTP (#CODE#) */
export async function sendRegisterOtp(phone: string, code: string): Promise<boolean> {
  if (otpRateLimited(phone)) return false;
  return sendTemplatedSms("REGISTER_OTP", phone, tplId("SMSIR_TPL_REGISTER_OTP"), { CODE: code });
}

/** 4) Forgot-password OTP (#CODE#) */
export async function sendForgotOtp(phone: string, code: string): Promise<boolean> {
  if (otpRateLimited(phone)) return false;
  return sendTemplatedSms("FORGOT_OTP", phone, tplId("SMSIR_TPL_FORGOT_OTP"), { CODE: code });
}

/** 3) Abandoned-cart reminder (#NAME#) — deduplicated per user per day. */
export async function sendCartReminder(userId: string, phone: string, name: string): Promise<boolean> {
  if (cartReminderAlreadySent(userId)) return false;
  const ok = await sendTemplatedSms("CART_REMINDER", phone, tplId("SMSIR_TPL_CART_REMINDER"), { NAME: name });
  if (ok) markCartReminderSent(userId);
  return ok;
}

/** 5) Order placed/paid — customer (#NAME#, #ORDER_ID#) */
export async function sendOrderPlacedCustomer(phone: string, name: string, orderNumber: string): Promise<boolean> {
  return sendTemplatedSms("ORDER_PLACED_CUSTOMER", phone, tplId("SMSIR_TPL_ORDER_PLACED"), {
    NAME: name,
    ORDER_ID: orderNumber,
  });
}

/** 6) New order — admin (#ORDER_ID#, #NAME#, #AMOUNT#) */
export async function sendOrderPlacedAdmin(orderNumber: string, customerName: string, totalToman: number): Promise<boolean> {
  const env = getEnv();
  const phone = env.ADMIN_NOTIFY_PHONE;
  if (!phone) return false;
  return sendTemplatedSms("ORDER_PLACED_ADMIN", phone, tplId("SMSIR_TPL_ORDER_ADMIN"), {
    ORDER_ID: orderNumber,
    NAME: customerName,
    AMOUNT: formatPrice(totalToman),
  });
}

/** 7) Order approved by admin (#ORDER_ID#) */
export async function sendOrderApproved(phone: string, orderNumber: string): Promise<boolean> {
  return sendTemplatedSms("ORDER_APPROVED", phone, tplId("SMSIR_TPL_ORDER_APPROVED"), { ORDER_ID: orderNumber });
}

/** 8) Order preparing (#ORDER_ID#) */
export async function sendOrderPreparing(phone: string, orderNumber: string): Promise<boolean> {
  return sendTemplatedSms("ORDER_PREPARING", phone, tplId("SMSIR_TPL_ORDER_PREPARING"), { ORDER_ID: orderNumber });
}

/** 9) Shipped in Tehran with courier phone (#ORDER_ID#, #COURIER_PHONE#) */
export async function sendShippedTehran(phone: string, orderNumber: string, courierPhone: string): Promise<boolean> {
  return sendTemplatedSms("SHIPPED_TEHRAN", phone, tplId("SMSIR_TPL_SHIPPED_TEHRAN"), {
    ORDER_ID: orderNumber,
    COURIER_PHONE: courierPhone,
  });
}

/** 10) Shipped to other cities with postal tracking code (#ORDER_ID#, #TRACKING#) */
export async function sendShippedPost(phone: string, orderNumber: string, tracking: string): Promise<boolean> {
  return sendTemplatedSms("SHIPPED_POST", phone, tplId("SMSIR_TPL_SHIPPED_POST"), {
    ORDER_ID: orderNumber,
    TRACKING: tracking,
  });
}

/** Notify the admin that a payment needs manual review (best-effort, plain SMS). */
export async function notifyAdminPaymentNeedsReview(orderNumber: string, refId?: string): Promise<void> {
  try {
    const env = getEnv();
    const phone = env.ADMIN_NOTIFY_PHONE;
    if (!phone) return;
    await sendPlainSms(
      "PAYMENT_REVIEW",
      phone,
      `پرداخت سفارش ${orderNumber} نیاز به بررسی دستی دارد. کد پیگیری درگاه: ${refId ?? "—"}. فروشگاه ورنا`
    );
  } catch (e) {
    console.error("[SMS] payment-review notify failed:", e);
  }
}

/** Notify the admin about a new order (best-effort, called after payment success). */
export async function notifyAdminNewOrder(orderNumber: string, customerName: string, totalToman: number): Promise<void> {
  try {
    await sendOrderPlacedAdmin(orderNumber, customerName, totalToman);
  } catch (e) {
    console.error("[SMS] admin notify failed:", e);
  }
}
