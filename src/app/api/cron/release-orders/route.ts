import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { timingSafeEqual } from "crypto";
import { releaseExpiredOrders } from "@/lib/payments";

/**
 * Scheduled job endpoint: releases stock reservations for expired PENDING
 * orders (marks them CANCELLED and restores variant stock).
 *
 * Protect with CRON_SECRET and call from an external scheduler, e.g.:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://site/api/cron/release-orders
 */
/** Constant-time comparison with equal-length padding to avoid length leak. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const result = await releaseExpiredOrders();
  return NextResponse.json({ ok: true, ...result });
}
