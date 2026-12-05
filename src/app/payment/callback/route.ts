import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { handlePaymentCallback } from "@/lib/payments";
import { getEnv } from "@/lib/env";

/**
 * ZarinPal callback. The gateway redirects here with
 * ?Authority=...&Status=OK|NOK. We verify server-side (never trusting the
 * query status for money movement) then redirect to the success/failure page.
 *
 * Redirects use the canonical APP_URL (the origin registered with the
 * gateway), not request.nextUrl.origin: behind Nginx the Node process is
 * reached on 127.0.0.1:3000 and would otherwise send the buyer to localhost.
 */
export async function GET(request: NextRequest) {
  const authority = request.nextUrl.searchParams.get("Authority");
  const status = request.nextUrl.searchParams.get("Status") ?? "NOK";
  const origin = getEnv().APP_URL;

  if (!authority) {
    return NextResponse.redirect(new URL("/payment/status?error=missing-authority", origin));
  }

  try {
    const result = await handlePaymentCallback(authority, status);

    // NEEDS_REVIEW / other non-ok outcomes go to the failure page with the
    // ref id surfaced inside the Persian reason text.
    if (result.ok && result.orderNumber) {
      const params = new URLSearchParams({ order: result.orderNumber });
      if (result.refId) params.set("ref", result.refId);
      return NextResponse.redirect(new URL(`/payment/success?${params.toString()}`, origin));
    }

    const params = new URLSearchParams();
    if (result.orderNumber) params.set("order", result.orderNumber);
    params.set("reason", result.error ?? "خطای نامشخص در درگاه پرداخت");
    return NextResponse.redirect(new URL(`/payment/failed?${params.toString()}`, origin));
  } catch (err) {
    console.error("[Payment] callback error:", err instanceof Error ? err.message : err);
    return NextResponse.redirect(
      new URL("/payment/failed?reason=" + encodeURIComponent("خطای سیستمی در پردازش پرداخت"), origin)
    );
  }
}
