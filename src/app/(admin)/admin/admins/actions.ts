"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { Role } from "@/lib/constants";
import { toLatinDigits } from "@/lib/excel/exportService";

export interface AdminActionResult {
  ok: boolean;
  error?: string;
}

/** Create a new admin user (only admins can). Audited. */
export async function createAdminAction(
  name: string,
  phone: string,
  password: string
): Promise<AdminActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const cleanName = name.trim();
  const cleanPhone = toLatinDigits(phone.trim());
  if (!cleanName) return { ok: false, error: "نام را وارد کنید." };
  if (!/^09\d{9}$/.test(cleanPhone)) return { ok: false, error: "شماره موبایل معتبر نیست (۰۹…)." };
  if (password.length < 8) return { ok: false, error: "رمز عبور باید حداقل ۸ کاراکتر باشد." };

  const dup = await prisma.user.findUnique({ where: { phone: cleanPhone } });
  if (dup) return { ok: false, error: "این شماره قبلاً ثبت شده است." };

  const created = await prisma.user.create({
    data: {
      name: cleanName,
      phone: cleanPhone,
      passwordHash: await bcrypt.hash(password, 10),
      role: Role.ADMIN,
      mustChangePassword: true, // force password change on first login
    },
  });
  await audit(admin.id, "CREATE", "User(Admin)", created.id, { name: created.name, phone: created.phone });

  revalidatePath("/admin/admins");
  return { ok: true };
}

/** Change another admin's password. Audited. */
export async function resetAdminPasswordAction(
  userId: string,
  newPassword: string
): Promise<AdminActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (newPassword.length < 8) return { ok: false, error: "رمز عبور باید حداقل ۸ کاراکتر باشد." };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.role !== Role.ADMIN) return { ok: false, error: "کاربر یافت نشد." };

  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await bcrypt.hash(newPassword, 10),
      mustChangePassword: true,
      sessionVersion: { increment: 1 }, // invalidate all sessions of the target admin
    },
  });
  await audit(admin.id, "PASSWORD_RESET", "User(Admin)", userId, { name: target.name });

  revalidatePath("/admin/admins");
  return { ok: true };
}

/** Remove admin role from a user (demote to customer). Audited. */
export async function demoteAdminAction(userId: string): Promise<AdminActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (userId === admin.id) return { ok: false, error: "نمی‌توانید نقش خودتان را تغییر دهید." };

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target || target.role !== Role.ADMIN) return { ok: false, error: "کاربر یافت نشد." };

  const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
  if (adminCount <= 1) return { ok: false, error: "حداقل یک مدیر باید باقی بماند." };

  await prisma.user.update({ where: { id: userId }, data: { role: Role.CUSTOMER } });
  await audit(admin.id, "DEMOTE", "User(Admin)", userId, { name: target.name });

  revalidatePath("/admin/admins");
  return { ok: true };
}
