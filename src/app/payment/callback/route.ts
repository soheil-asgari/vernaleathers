import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { handlePaymentCallback } from "@/lib/payments";

/**
 * ZarinPal callback. The gateway redirects here with
 * ?Authority=...&Status=OK|NOK. We verify server-side (never trusting the
 * query status for money movement) then redirect to the success/failure page.
 */
export async function GET(request: NextRequest) {
  const authority = request.nextUrl.searchParams.get("Authority");
  const status = request.nextUrl.searchParams.get("Status") ?? "NOK";

  if (!authority) {
    return NextResponse.redirect(new URL("/payment/status?error=missing-authority", request.nextUrl.origin));
  }

  try {
    const result = await handlePaymentCallback(authority, status);

    if (result.ok && result.orderNumber) {
      const params = new URLSearchParams({ order: result.orderNumber });
      if (result.refId) params.set("ref", result.refId);
      return NextResponse.redirect(
        new URL(`/payment/success?${params.toString()}`, request.nextUrl.origin)
      );
    }

    const params = new URLSearchParams();
    if (result.orderNumber) params.set("order", result.orderNumber);
    params.set("reason", result.error ?? "خطای نامشخص در درگاه پرداخت");
    return NextResponse.redirect(
      new URL(`/payment/failed?${params.toString()}`, request.nextUrl.origin)
    );
  } catch (err) {
    console.error("[Payment] callback error:", err instanceof Error ? err.message : err);
    return NextResponse.redirect(
      new URL("/payment/failed?reason=" + encodeURIComponent("خطای سیستمی در پردازش پرداخت"), request.nextUrl.origin)
    );
  }
}
