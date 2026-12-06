import "server-only";

import { createHash, randomBytes, createHmac, timingSafeEqual } from "crypto";
import { prisma } from "./prisma";
import { sendLoginOtp, sendRegisterOtp } from "./notifications";
import {
  hitRateLimit,
  OTP_MAX_SENDS_PER_PHONE,
  OTP_MAX_SENDS_PER_IP,
  OTP_MAX_VERIFY_FAILURES_PER_PHONE,
  OTP_MAX_VERIFY_FAILURES_PER_IP,
  OTP_MAX_ATTEMPTS_PER_CODE,
  OTP_WINDOW_MS,
} from "./rateLimit";

// Fail fast: without AUTH_SECRET sessions/OTP hashing would be forgeable.
// env.ts validates length (>=32) and production constraints; this direct read
// keeps module-level constants safe even when getEnv() hasn't run yet.
const SESSION_SECRET = process.env.AUTH_SECRET ?? "";
if (!SESSION_SECRET) {
  throw new Error("AUTH_SECRET تنظیم نشده است.");
}

/** Constant-time string comparison (pads to equal length to avoid length leak). */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) {
    // Still compare against itself to keep timing uniform, then fail.
    timingSafeEqual(ab, ab);
    return false;
  }
  return timingSafeEqual(ab, bb);
}
const SESSION_TTL_DAYS = 30;
export const SESSION_COOKIE = "verna_session";

function hashOtp(phone: string, code: string): string {
  return createHash("sha256").update(`${phone}:${code}:${SESSION_SECRET}`).digest("hex");
}

function signSession(userId: string, sessionVersion: number): string {
  const payload = `${userId}.${sessionVersion}.${Date.now()}`;
  const sig = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

// Returns userId + the sessionVersion embedded in the token signature.
function verifySessionToken(token: string): { userId: string; sessionVersion: number } | null {
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, version, ts, sig] = parts;
  const parsedVersion = Number(version);
  if (!Number.isInteger(parsedVersion) || parsedVersion < 0) return null;
  const expected = createHmac("sha256", SESSION_SECRET)
    .update(`${userId}.${version}.${ts}`)
    .digest("hex");
  if (!safeEqual(sig, expected)) return null;
  const age = Date.now() - Number(ts);
  if (Number.isNaN(age) || age > SESSION_TTL_DAYS * 24 * 3600 * 1000) return null;
  return { userId, sessionVersion: parsedVersion };
}

/**
 * Issue an OTP for the phone. Returns whether sending is allowed.
 * Send rate is limited per phone AND per IP via the DB-backed limiter.
 */
export async function requestOtp(
  phone: string,
  ip?: string
): Promise<{ ok: boolean; error?: string }> {
  // Pre-check without consuming a hit so we don't count blocked attempts.
  const limitedPhone = await hitRateLimit(`otp:send:phone:${phone}`, OTP_MAX_SENDS_PER_PHONE);
  if (limitedPhone) {
    return { ok: false, error: "تعداد درخواست کد زیاد است. بعداً تلاش کنید." };
  }
  if (ip) {
    const limitedIp = await hitRateLimit(`otp:send:ip:${ip}`, OTP_MAX_SENDS_PER_IP);
    if (limitedIp) {
      return { ok: false, error: "تعداد درخواست کد زیاد است. بعداً تلاش کنید." };
    }
  }

  const code = String(randomBytes(3).readUIntBE(0, 3) % 1_000_000).padStart(6, "0");
  await prisma.otpCode.deleteMany({ where: { phone, usedAt: null } });
  await prisma.otpCode.create({
    data: {
      phone,
      code: hashOtp(phone, code),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });
  // Existing user → login template; new phone → registration template.
  const existing = await prisma.user.findUnique({ where: { phone } });
  const sent = existing
    ? await sendLoginOtp(phone, code)
    : await sendRegisterOtp(phone, code);
  if (!sent) {
    return { ok: false, error: "ارسال پیامک ممکن نشد. بعداً تلاش کنید." };
  }
  return { ok: true };
}

/**
 * Verify an OTP and return the user id (creating the user if needed).
 * Wrong attempts are counted per phone AND per IP in the DB (window-limited);
 * the pending code itself is invalidated after 5 wrong attempts.
 */
export async function verifyOtp(
  phone: string,
  code: string,
  name?: string,
  ip?: string
): Promise<{ ok: boolean; userId?: string; isNew?: boolean; error?: string }> {
  const limitedPhone = await hitRateLimit(
    `otp:verify:phone:${phone}`,
    OTP_MAX_VERIFY_FAILURES_PER_PHONE
  );
  const limitedIp = ip
    ? await hitRateLimit(`otp:verify:ip:${ip}`, OTP_MAX_VERIFY_FAILURES_PER_IP)
    : false;
  if (limitedPhone || limitedIp) {
    return { ok: false, error: "تعداد تلاش‌های ناموفق زیاد است. کمی بعد دوباره امتحان کنید." };
  }

  const record = await prisma.otpCode.findFirst({
    where: { phone, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.code !== hashOtp(phone, code)) {
    if (record) {
      // Consume an attempt; invalidate the code once the limit is reached.
      const updated = await prisma.otpCode.updateMany({
        where: { id: record.id, failedAttempts: { lt: OTP_MAX_ATTEMPTS_PER_CODE } },
        data: { failedAttempts: { increment: 1 } },
      });
      if (updated.count === 0) {
        await prisma.otpCode.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        });
      }
    }
    return { ok: false, error: "کد تأیید نامعتبر یا منقضی است" };
  }
  await prisma.otpCode.update({ where: { id: record.id }, data: { usedAt: new Date() } });

  let user = await prisma.user.findUnique({ where: { phone } });
  const isNew = !user;
  if (!user) {
    user = await prisma.user.create({
      data: { name: name?.trim() || "کاربر ورنا", phone },
    });
  }
  return { ok: true, userId: user.id, isNew };
}

/** Create a signed session token for a user (binds the current sessionVersion). */
export async function createSessionToken(userId: string): Promise<string> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { sessionVersion: true },
  });
  return signSession(userId, user?.sessionVersion ?? 0);
}

/** Resolve the signed-in user id from a session cookie value, or null. */
export async function getUserIdFromSession(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const parsed = verifySessionToken(token);
  if (!parsed) return null;
  // Reject sessions whose version no longer matches (password change, reset,
  // sign-out-everywhere bumps sessionVersion).
  const user = await prisma.user.findUnique({
    where: { id: parsed.userId },
    select: { sessionVersion: true },
  });
  if (!user || user.sessionVersion !== parsed.sessionVersion) return null;
  return parsed.userId;
}

/** Fetch the signed-in user (or null) from the session cookie value. */
export async function getUserFromSession(token: string | undefined) {
  const userId = await getUserIdFromSession(token);
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}

/** Invalidate every existing session of a user (call after password change/reset/sign-out-everywhere). */
export async function bumpSessionVersion(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { sessionVersion: { increment: 1 } },
  });
}
