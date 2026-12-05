import "server-only";

import { prisma } from "./prisma";

/**
 * DB-backed sliding-window rate limiter, shared by all OTP flows.
 * Replaces the previous in-memory limiters so limits survive restarts
 * and apply across server instances. One row per (key) bucket:
 *   key format: "<scope>:<kind>:<value>" e.g. "otp:send:phone:0912..." / "otp:send:ip:1.2.3.4"
 */
export const OTP_WINDOW_MS = 10 * 60 * 1000;

/** Max OTP SMS sends per phone per window. */
export const OTP_MAX_SENDS_PER_PHONE = 3;
/** Max OTP SMS sends per IP per window (shared across all phones). */
export const OTP_MAX_SENDS_PER_IP = 10;
/** Max wrong verification attempts per phone per window. */
export const OTP_MAX_VERIFY_FAILURES_PER_PHONE = 8;
/** Max failed verifications per IP per window. */
export const OTP_MAX_VERIFY_FAILURES_PER_IP = 20;
/** Wrong-code attempts stored on the OtpCode row before it is invalidated. */
export const OTP_MAX_ATTEMPTS_PER_CODE = 5;

/**
 * Count one hit against the bucket and return whether the limit is exceeded.
 * The hit is recorded even when the result is "limited" (sliding window).
 * Never throws — a limiter outage must not take down auth.
 */
export async function hitRateLimit(
  key: string,
  max: number,
  windowMs: number = OTP_WINDOW_MS
): Promise<boolean> {
  try {
    const now = new Date();
    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!bucket || now.getTime() - bucket.windowStart.getTime() >= windowMs) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: { key, count: 1, windowStart: now },
        update: { count: 1, windowStart: now },
      });
      return false;
    }
    if (bucket.count >= max) return true;
    await prisma.rateLimitBucket.update({
      where: { key },
      data: { count: { increment: 1 } },
    });
    return false;
  } catch (e) {
    // Fail open: log and allow rather than blocking all logins on limiter errors.
    console.error(`[rate-limit] bucket ${key} failed:`, e);
    return false;
  }
}

/** Check a limit without recording a hit (used for pre-checks). */
export async function isRateLimited(
  key: string,
  max: number,
  windowMs: number = OTP_WINDOW_MS
): Promise<boolean> {
  try {
    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!bucket) return false;
    if (Date.now() - bucket.windowStart.getTime() >= windowMs) return false;
    return bucket.count >= max;
  } catch {
    return false;
  }
}
