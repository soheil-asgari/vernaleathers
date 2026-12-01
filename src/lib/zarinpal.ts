import "server-only";

/**
 * ZarinPal v4 API client with typed responses and an injectable HTTP layer
 * so it can be unit-tested with mocks.
 *
 * Endpoints:
 *   Production: https://payment.zarinpal.com/api/v4/payment/{request|verification}.json
 *   Sandbox:    https://sandbox.zarinpal.com/api/v4/payment/{request|verification}.json
 * StartPay:    {gateway}/StartPay/{authority}
 *
 * Amounts: ZarinPal v4 works in Rials. Store amounts in Toman and convert
 * at the gateway boundary only (x10).
 *
 * Env: ZARINPAL_MERCHANT_ID, ZARINPAL_SANDBOX (true/false), APP_URL
 */

export type ZarinpalHttp = (
  url: string,
  body: Record<string, unknown>
) => Promise<{ ok: boolean; status: number; json: unknown }>;

const PRODUCTION_BASE = "https://payment.zarinpal.com";
const SANDBOX_BASE = "https://sandbox.zarinpal.com";

export interface ZarinpalConfig {
  merchantId: string;
  sandbox: boolean;
  callbackUrl: string; // absolute URL of /payment/callback
  http?: ZarinpalHttp;
}

export interface RequestResult {
  ok: boolean;
  authority?: string;
  code?: number;
  message?: string;
  /** Raw response body (stored in Payment.rawResponse for debugging). */
  raw: unknown;
}

export interface VerifyResult {
  ok: boolean;
  /** true when the gateway reports a verified-but-already-processed transaction (code 101). */
  alreadyVerified?: boolean;
  refId?: string;
  cardPan?: string;
  code?: number;
  message?: string;
  raw: unknown;
}

interface ZarinpalEnvelope {
  data?: { authority?: string; code?: number; ref_id?: number; card_pan?: string; message?: string } | null;
  errors?: { code?: number; message?: string } | unknown[] | null;
}

export function gatewayBase(sandbox: boolean): string {
  return sandbox ? SANDBOX_BASE : PRODUCTION_BASE;
}

export function startPayUrl(sandbox: boolean, authority: string): string {
  return `${gatewayBase(sandbox)}/StartPay/${authority}`;
}

/** Default HTTP layer using fetch. */
const defaultHttp: ZarinpalHttp = async (url, body) => {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    console.error("[ZarinPal] network error:", err instanceof Error ? err.message : err);
    return { ok: false, status: 0, json: null };
  }
};

function extractError(env: ZarinpalEnvelope): { code?: number; message?: string } {
  const e = env.errors;
  if (Array.isArray(e)) return {};
  if (e && typeof e === "object" && !Array.isArray(e)) {
    return { code: e.code, message: e.message };
  }
  return {};
}

function getEnv(key: string): string | undefined {
  return typeof process !== "undefined" ? process.env[key] : undefined;
}

/**
 * Step 1 — payment request. Returns the authority on success.
 * Amount must be in Toman; converted to Rial here (gateway boundary).
 */
export async function paymentRequest(
  cfg: ZarinpalConfig,
  params: {
    amountToman: number;
    description: string;
    mobile?: string;
    email?: string;
  }
): Promise<RequestResult> {
  const http = cfg.http ?? defaultHttp;
  const url = `${gatewayBase(cfg.sandbox)}/api/v4/payment/request.json`;

  if (!cfg.merchantId) {
    return { ok: false, message: "درگاه پرداخت پیکربندی نشده است", raw: null };
  }

  const payload = {
    merchant_id: cfg.merchantId,
    amount: params.amountToman * 10, // Toman -> Rial
    description: params.description,
    callback_url: cfg.callbackUrl,
    metadata: {
      ...(params.mobile ? { mobile: params.mobile } : {}),
      ...(params.email ? { email: params.email } : {}),
    },
  };

  const res = await http(url, payload);
  const env = (res.json ?? {}) as ZarinpalEnvelope;
  const err = extractError(env);

  if (!res.ok || !env.data?.authority || !env.data.code || env.data.code !== 100) {
    return {
      ok: false,
      code: err.code ?? env.data?.code,
      message: err.message ?? env.data?.message ?? "خطا در ایجاد تراکنش",
      raw: res.json,
    };
  }
  return { ok: true, authority: env.data.authority, code: env.data.code, raw: res.json };
}

/** Error codes with Persian explanations for the failure page. */
const ERROR_MESSAGES: Record<number, string> = {
  [-9]: "خطای اعتبارسنجی (فیلدهای ارسالی نادرست است)",
  [-10]: "مرچنت آیدی نامعتبر است",
  [-11]: "درگاه پرداخت برای این پذیرنده فعال نیست",
  [-12]: "تلاش بیش از حد در بازه زمانی کوتاه",
  [-15]: "درگاه پرداخت منقضی شده است",
  [-50]: "مبلغ پرداخت‌شده با مبلغ تراکنش متفاوت است",
  [-51]: "پرداخت انجام نشده یا لغو شده است",
  [-53]: "پرداخت به دلایل مالی انجام نشد",
  [-54]: "تاریخ اعتبار درخواست منقضی شده است",
};

export function errorMessage(code?: number, fallback?: string): string {
  if (code !== undefined && ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  return fallback ?? "خطای نامشخص در درگاه پرداخت";
}

/**
 * Step 2 — verification. Amount must match the stored order total
 * (validated by the caller against the DB, never the query string).
 * Codes: 100 = verified, 101 = already verified (idempotent re-entry).
 */
export async function paymentVerify(
  cfg: ZarinpalConfig,
  params: { amountToman: number; authority: string }
): Promise<VerifyResult> {
  const http = cfg.http ?? defaultHttp;
  const url = `${gatewayBase(cfg.sandbox)}/api/v4/payment/verification.json`;

  if (!cfg.merchantId) {
    return { ok: false, message: "درگاه پرداخت پیکربندی نشده است", raw: null };
  }

  const payload = {
    merchant_id: cfg.merchantId,
    amount: params.amountToman * 10, // Toman -> Rial
    authority: params.authority,
  };

  const res = await http(url, payload);
  const env = (res.json ?? {}) as ZarinpalEnvelope;
  const err = extractError(env);
  const code = err.code ?? env.data?.code;

  if (code === 101) {
    return {
      ok: true,
      alreadyVerified: true,
      refId: env.data?.ref_id?.toString(),
      cardPan: env.data?.card_pan,
      code,
      raw: res.json,
    };
  }
  if (!res.ok || code !== 100) {
    return {
      ok: false,
      code,
      message: errorMessage(code, err.message ?? env.data?.message),
      raw: res.json,
    };
  }
  return {
    ok: true,
    refId: env.data?.ref_id?.toString(),
    cardPan: env.data?.card_pan,
    code,
    raw: res.json,
  };
}

/** Build a config from environment variables. */
export function getZarinpalConfig(): ZarinpalConfig {
  const appUrl =
    getEnv("APP_URL") ??
    getEnv("NEXT_PUBLIC_SITE_URL") ??
    "http://localhost:5000";
  return {
    merchantId: getEnv("ZARINPAL_MERCHANT_ID") ?? "",
    sandbox: (getEnv("ZARINPAL_SANDBOX") ?? "true").toLowerCase() === "true",
    callbackUrl: `${appUrl.replace(/\/$/, "")}/payment/callback`,
  };
}
