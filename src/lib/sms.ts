/**
 * SMS provider abstraction with an sms.ir (verify/template) driver.
 *
 * - If SMSIR_API_KEY is set, messages go through the sms.ir "send/verify"
 *   endpoint (parameterized templates created in the sms.ir panel).
 * - Otherwise a console driver logs the message (dev / staging fallback).
 *
 * Every send attempt is persisted to the SmsLog table for observability.
 * Secrets are only ever read from environment variables — never hardcoded.
 */

import { prisma } from "./prisma";
import { getEnv } from "./env";

export interface SmsTemplateParams {
  [key: string]: string; // e.g. { CODE: "123456" }
}

export interface SmsProvider {
  /** Plain-text message (no template). */
  send(phone: string, message: string): Promise<void>;
  /** Template message; params keys match the template placeholders (#CODE# → CODE). */
  sendTemplate(phone: string, templateId: string, params: SmsTemplateParams): Promise<void>;
}

class ConsoleSmsProvider implements SmsProvider {
  async send(phone: string, message: string): Promise<void> {
    console.log(`[SMS:console] to ${phone}: ${message}`);
  }
  async sendTemplate(phone: string, templateId: string, params: SmsTemplateParams): Promise<void> {
    console.log(`[SMS:console] to ${phone} template ${templateId}:`, params);
  }
}

const SMSIR_VERIFY_URL = "https://api.sms.ir/v1/send/verify";

/** sms.ir driver: parameterized templates via the verify endpoint. */
class SmsIrProvider implements SmsProvider {
  constructor(
    private readonly apiKey: string,
    private readonly lineNumber: string
  ) {}

  async send(phone: string, message: string): Promise<void> {
    // No template → log only. Plain-text sending is not exposed by the
    // verify endpoint; use a template for anything customer-facing.
    console.log(`[SMS:sms.ir] plain text not sent (no template) to ${phone}: ${message}`);
  }

  async sendTemplate(phone: string, templateId: string, params: SmsTemplateParams): Promise<void> {
    // sms.ir verify API expects parameters as [{ name, value }] (NOT { key, value }).
    const payload = {
      mobile: phone,
      templateId: Number(templateId),
      parameters: Object.entries(params).map(([name, value]) => ({ name, value })),
      // lineNumber is optional on sms.ir (defaults to the account's line);
      // send it only when explicitly configured.
      ...(this.lineNumber ? { lineNumber: this.lineNumber } : {}),
    };
    const res = await fetch(SMSIR_VERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-api-key": this.apiKey,
      },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => null)) as { status?: number; message?: string } | null;
    if (!res.ok || body?.status !== 1) {
      // Log the exact outgoing payload (parameter names/values) for debugging.
      console.error(
        `[SMS:sms.ir] send failed: HTTP ${res.status} status=${body?.status} ${body?.message ?? ""} templateId=${templateId} payload=${JSON.stringify(payload)}`
      );
      throw new Error(
        `sms.ir send failed: HTTP ${res.status} status=${body?.status} ${body?.message ?? ""} params=${Object.keys(params).join(",")}`
      );
    }
  }
}

export function getSmsProvider(): SmsProvider {
  const env = getEnv();
  if (env.SMSIR_API_KEY && env.SMSIR_LINE_NUMBER) {
    return new SmsIrProvider(env.SMSIR_API_KEY, env.SMSIR_LINE_NUMBER);
  }
  return new ConsoleSmsProvider();
}

type SmsLogEvent =
  | "LOGIN_OTP"
  | "REGISTER_OTP"
  | "FORGOT_OTP"
  | "CART_REMINDER"
  | "ORDER_PLACED_CUSTOMER"
  | "ORDER_PLACED_ADMIN"
  | "ORDER_APPROVED"
  | "ORDER_PREPARING"
  | "SHIPPED_TEHRAN"
  | "SHIPPED_POST"
  | "STATUS_OTHER"
  | "PAYMENT_REVIEW";

/**
 * Redact OTP codes (and anything secret-shaped) before persisting to SmsLog.
 * Values for sensitive keys (CODE, TOKEN, ...) and 4-8 digit code-like values
 * are replaced so the plain OTP never reaches the database.
 */
function redactParams(params: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    out[k] = /(code|otp|token|secret|password)/i.test(k) || /^\d{4,8}$/.test(v.trim())
      ? "[REDACTED]"
      : v;
  }
  return out;
}

/**
 * Send a template SMS and persist the outcome to SmsLog. Never throws —
 * SMS is best-effort by design and callers should not fail on it.
 * OTP codes are redacted before logging.
 */
export async function sendTemplatedSms(
  event: SmsLogEvent,
  phone: string,
  templateId: string | undefined,
  params: SmsTemplateParams
): Promise<boolean> {
  const provider = getSmsProvider();
  let ok = false;
  let error: string | null = null;
  try {
    if (!templateId) {
      // No template configured → console fallback with the params.
      await provider.sendTemplate(phone, "0", params);
      console.warn(`[SMS] ${event}: template id not configured; logged to console only`);
      ok = false;
      error = "TEMPLATE_NOT_CONFIGURED";
    } else {
      await provider.sendTemplate(phone, templateId, params);
      ok = true;
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    console.error(`[SMS] ${event} to ${phone} failed:`, error);
  }
  try {
    await prisma.smsLog.create({
      data: { phone, event, ok, error, paramsJson: JSON.stringify(redactParams(params)) },
    });
  } catch (e) {
    console.error(`[SMS] logging ${event} failed:`, e);
  }
  return ok;
}

/** Plain-text SMS with logging (status updates that have no template). */
export async function sendPlainSms(event: SmsLogEvent, phone: string, message: string): Promise<boolean> {
  const provider = getSmsProvider();
  let ok = false;
  let error: string | null = null;
  try {
    await provider.send(phone, message);
    ok = true;
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
    console.error(`[SMS] ${event} to ${phone} failed:`, error);
  }
  try {
    await prisma.smsLog.create({
      data: { phone, event, ok, error, paramsJson: JSON.stringify({ message }) },
    });
  } catch (e) {
    console.error(`[SMS] logging ${event} failed:`, e);
  }
  return ok;
}
