import "server-only";

import { createHash, randomBytes, createHmac } from "crypto";
import { prisma } from "./prisma";
import { sendLoginOtp, sendRegisterOtp } from "./notifications";

const SESSION_SECRET = process.env.AUTH_SECRET ?? "verna-dev-secret-change-me";
const SESSION_TTL_DAYS = 30;
export const SESSION_COOKIE = "verna_session";

/** In-memory OTP rate limiter: max 3 sends per phone per 10 minutes. */
const otpAttempts = new Map<string, number[]>(); // phone -> timestamps

function hashOtp(phone: string, code: string): string {
  return createHash("sha256").update(`${phone}:${code}:${SESSION_SECRET}`).digest("hex");
}

function signSession(userId: string): string {
  const payload = `${userId}.${Date.now()}`;
  const sig = createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, ts, sig] = parts;
  const expected = createHmac("sha256", SESSION_SECRET).update(`${userId}.${ts}`).digest("hex");
  if (sig !== expected) return null;
  const age = Date.now() - Number(ts);
  if (Number.isNaN(age) || age > SESSION_TTL_DAYS * 24 * 3600 * 1000) return null;
  return userId;
}

/** Issue an OTP for the phone. Returns whether sending is allowed. */
export async function requestOtp(phone: string): Promise<{ ok: boolean; error?: string }> {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const attempts = (otpAttempts.get(phone) ?? []).filter((t) => now - t < windowMs);
  if (attempts.length >= 3) {
    return { ok: false, error: "تعداد درخواست کد زیاد است. بعداً تلاش کنید." };
  }
  attempts.push(now);
  otpAttempts.set(phone, attempts);

  const code = String(randomBytes(3).readUIntBE(0, 3) % 1_000_000).padStart(6, "0");
  await prisma.otpCode.deleteMany({ where: { phone, usedAt: null } });
  await prisma.otpCode.create({
    data: {
      phone,
      code: hashOtp(phone, code),
      expiresAt: new Date(now + 5 * 60 * 1000),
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

/** Verify an OTP and return the user id (creating the user if needed). */
export async function verifyOtp(
  phone: string,
  code: string,
  name?: string
): Promise<{ ok: boolean; userId?: string; isNew?: boolean; error?: string }> {
  const record = await prisma.otpCode.findFirst({
    where: { phone, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.code !== hashOtp(phone, code)) {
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

/** Create a signed session token for a user. */
export function createSessionToken(userId: string): string {
  return signSession(userId);
}

/** Resolve the signed-in user id from a session cookie value, or null. */
export function getUserIdFromSession(token: string | undefined): string | null {
  if (!token) return null;
  return verifySessionToken(token);
}

/** Fetch the signed-in user (or null) from the session cookie value. */
export async function getUserFromSession(token: string | undefined) {
  const userId = getUserIdFromSession(token);
  if (!userId) return null;
  return prisma.user.findUnique({ where: { id: userId } });
}
