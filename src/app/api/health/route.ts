import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/**
 * Health endpoint for deploy.sh and monitoring.
 * Returns DB round-trip latency so the release script can verify
 * connectivity before switching the "current" symlink.
 */
export async function GET() {
  const env = getEnv();
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - started;
    return NextResponse.json({
      status: "ok",
      db: "up",
      dbLatencyMs,
      env: process.env.NEXT_PUBLIC_ENV ?? "development",
      time: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      {
        status: "error",
        db: "down",
        env: process.env.NEXT_PUBLIC_ENV ?? "development",
        time: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
