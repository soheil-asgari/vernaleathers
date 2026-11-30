import { describe, it, expect } from "vitest";
import {
  paymentRequest,
  paymentVerify,
  startPayUrl,
  gatewayBase,
  errorMessage,
  type ZarinpalHttp,
} from "../src/lib/zarinpal";

const baseCfg = (http: ZarinpalHttp) => ({
  merchantId: "test-merchant-id",
  sandbox: true,
  callbackUrl: "http://localhost:5000/payment/callback",
  http,
});

function mockHttp(
  response: { data?: unknown; errors?: unknown } | null,
  ok = true
): ZarinpalHttp & { calls: { url: string; body: unknown }[] } {
  const calls: { url: string; body: unknown }[] = [];
  const fn = (async (url: string, body: unknown) => {
    calls.push({ url, body });
    return { ok, status: ok ? 200 : 400, json: response };
  }) as ZarinpalHttp & { calls: { url: string; body: unknown }[] };
  fn.calls = calls;
  return fn;
}

describe("zarinpal client", () => {
  it("uses sandbox base url", () => {
    expect(gatewayBase(true)).toContain("sandbox.zarinpal.com");
    expect(gatewayBase(false)).toContain("payment.zarinpal.com");
  });

  it("builds StartPay URL from authority", () => {
    expect(startPayUrl(true, "A0001")).toBe(
      "https://sandbox.zarinpal.com/StartPay/A0001"
    );
  });

  it("paymentRequest converts Toman to Rial and returns authority on code 100", async () => {
    const http = mockHttp({ data: { code: 100, authority: "AUTH123" } });
    const res = await paymentRequest(baseCfg(http), {
      amountToman: 1500000,
      description: "test",
    });
    expect(res.ok).toBe(true);
    expect(res.authority).toBe("AUTH123");
    expect(http.calls[0].body).toMatchObject({ amount: 15000000 });
    expect((http.calls[0].body as Record<string, unknown>).callback_url).toContain(
      "/payment/callback"
    );
  });

  it("paymentRequest includes mobile/email metadata when provided", async () => {
    const http = mockHttp({ data: { code: 100, authority: "A" } });
    await paymentRequest(baseCfg(http), {
      amountToman: 1000,
      description: "d",
      mobile: "09121234567",
      email: "a@b.com",
    });
    expect((http.calls[0].body as Record<string, unknown>).metadata).toEqual({
      mobile: "09121234567",
      email: "a@b.com",
    });
  });

  it("paymentRequest fails on non-100 code without authority", async () => {
    const http = mockHttp({ data: { code: -9 }, errors: { code: -9, message: "invalid" } });
    const res = await paymentRequest(baseCfg(http), { amountToman: 100, description: "d" });
    expect(res.ok).toBe(false);
    expect(res.code).toBe(-9);
  });

  it("paymentRequest fails gracefully when merchant id is missing", async () => {
    const http = mockHttp(null);
    const res = await paymentRequest({ ...baseCfg(http), merchantId: "" }, {
      amountToman: 100,
      description: "d",
    });
    expect(res.ok).toBe(false);
    expect(http.calls.length).toBe(0);
  });

  it("paymentVerify succeeds on code 100 with ref_id and card_pan", async () => {
    const http = mockHttp({ data: { code: 100, ref_id: 987654, card_pan: "6274****1234" } });
    const res = await paymentVerify(baseCfg(http), { amountToman: 1500000, authority: "A" });
    expect(res.ok).toBe(true);
    expect(res.alreadyVerified).toBeFalsy();
    expect(res.refId).toBe("987654");
    expect(res.cardPan).toBe("6274****1234");
    expect(http.calls[0].body).toMatchObject({ amount: 15000000, authority: "A" });
  });

  it("paymentVerify treats code 101 as already verified (idempotent)", async () => {
    const http = mockHttp({ data: { code: 101, ref_id: 111 } });
    const res = await paymentVerify(baseCfg(http), { amountToman: 100, authority: "A" });
    expect(res.ok).toBe(true);
    expect(res.alreadyVerified).toBe(true);
    expect(res.refId).toBe("111");
  });

  it("paymentVerify fails with Persian message on unpaid/failed code", async () => {
    const http = mockHttp({ data: { code: -51 }, errors: { code: -51, message: "failed" } }, false);
    const res = await paymentVerify(baseCfg(http), { amountToman: 100, authority: "A" });
    expect(res.ok).toBe(false);
    expect(res.message).toBe(errorMessage(-51));
  });

  it("network errors never throw (handled http layer returns null json)", async () => {
    const http = mockHttp(null, false);
    const res = await paymentVerify(baseCfg(http), { amountToman: 100, authority: "A" });
    expect(res.ok).toBe(false);
  });
});
