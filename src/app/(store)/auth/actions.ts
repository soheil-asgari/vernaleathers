"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE } from "@/lib/auth";
import { requestOtp, verifyOtp, createSessionToken, bumpSessionVersion } from "@/lib/auth";
import { getCurrentUser } from "@/lib/session";
import { normalizePhone, phoneSchema, otpSchema, passwordLoginSchema, registerPasswordSchema } from "@/lib/validation";
import { mergeGuestCart } from "@/lib/cart";

const MONTH = 30 * 24 * 3600;

/** Best-effort client IP from proxy headers (for the OTP rate limiter). */
async function clientIp(): Promise<string | undefined> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    undefined
  );
}

export async function sendOtpAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const parsed = phoneSchema.safeParse(String(formData.get("phone") ?? ""));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const result = await requestOtp(parsed.data, await clientIp());
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true };
}

export async function verifyOtpAction(
  formData: FormData
): Promise<{ ok: boolean; error?: string; role?: string }> {
  const phoneParsed = phoneSchema.safeParse(String(formData.get("phone") ?? ""));
  const codeParsed = otpSchema.safeParse(String(formData.get("code") ?? ""));
  const name = String(formData.get("name") ?? "").trim();
  if (!phoneParsed.success) return { ok: false, error: "شماره موبایل معتبر نیست" };
  if (!codeParsed.success) return { ok: false, error: "کد ۶ رقمی را وارد کنید" };

  const result = await verifyOtp(phoneParsed.data, codeParsed.data, name, await clientIp());
  if (!result.ok) return { ok: false, error: result.error };

  await signIn(result.userId!, String(phoneParsed.data));
  const user = await prisma.user.findUnique({
    where: { id: result.userId! },
    select: { role: true },
  });
  return { ok: true, role: user?.role };
}

export async function passwordLoginAction(
  formData: FormData
): Promise<{ ok: boolean; error?: string; mustChangePassword?: boolean; role?: string }> {
  const parsed = passwordLoginSchema.safeParse({
    identifier: String(formData.get("identifier") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const identifier = parsed.data.identifier;
  const user = identifier.includes("@")
    ? await prisma.user.findUnique({ where: { email: identifier.toLowerCase() } })
    : await prisma.user.findUnique({ where: { phone: normalizePhone(identifier) } });

  if (!user?.passwordHash || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return { ok: false, error: "ایمیل/شماره یا رمز عبور اشتباه است" };
  }
  await signIn(user.id, user.phone);
  // Admins seeded with an initial password must change it before proceeding.
  if (user.mustChangePassword) {
    return { ok: true, mustChangePassword: true, role: user.role };
  }
  return { ok: true, role: user.role };
}

export async function passwordRegisterAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const parsed = registerPasswordSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email.toLowerCase() } });
  if (existing) return { ok: false, error: "با این ایمیل قبلاً ثبت‌نام شده است" };

  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: `reg-${randomId()}`, // unique placeholder; phone can be linked via OTP later
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
    },
  });
  await signIn(user.id, user.phone);
  return { ok: true };
}

export async function signOutAction() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/");
}

/** Sign-out-everywhere: bump sessionVersion so every device's session is rejected. */
export async function signOutEverywhereAction() {
  const user = await getCurrentUser();
  if (user) {
    await bumpSessionVersion(user.id);
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/");
}

async function signIn(userId: string, phone: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: MONTH,
    path: "/",
  });
  // Merge guest cart (localStorage) into the user's DB cart after login.
  await mergeGuestCart(userId, phone);
}

function randomId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export async function changePasswordAction(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  if (next.length < 8) return { ok: false, error: "رمز عبور جدید باید حداقل ۸ کاراکتر باشد" };

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "ابتدا وارد شوید" };
  const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
  if (!dbUser?.passwordHash) return { ok: false, error: "این حساب رمز عبور ندارد" };
  if (!(await bcrypt.compare(current, dbUser.passwordHash))) {
    return { ok: false, error: "رمز عبور فعلی اشتباه است" };
  }
  await prisma.user.update({
    where: { id: dbUser.id },
    data: {
      passwordHash: await bcrypt.hash(next, 10),
      mustChangePassword: false,
      sessionVersion: { increment: 1 }, // invalidate sessions on other devices
    },
  });
  // Re-issue this device's session with the new version.
  await signIn(dbUser.id, dbUser.phone);
  return { ok: true };
}
