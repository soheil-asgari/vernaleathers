import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { releaseExpiredOrders } from "@/lib/payments";

/**
 * Scheduled job endpoint: releases stock reservations for expired PENDING
 * orders (marks them CANCELLED and restores variant stock).
 *
 * Protect with CRON_SECRET and call from an external scheduler, e.g.:
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://site/api/cron/release-orders
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const result = await releaseExpiredOrders();
  return NextResponse.json({ ok: true, ...result });
}
