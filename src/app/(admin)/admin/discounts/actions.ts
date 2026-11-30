"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { DiscountType } from "@/lib/constants";

export interface DiscountResult {
  ok: boolean;
  error?: string;
}

export interface DiscountInput {
  code: string;
  type: string; // DiscountType
  value: number;
  minOrder?: number | null;
  maxUses?: number | null;
  expiresAt?: string | null; // ISO date
  isActive?: boolean;
}

function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/\s+/g, "-");
}

function validate(input: DiscountInput): string | null {
  if (!input.code.trim()) return "کد تخفیف را وارد کنید.";
  if (!(input.type in DiscountType)) return "نوع تخفیف نامعتبر است.";
  if (!Number.isInteger(input.value) || input.value <= 0) return "مقدار تخفیف نامعتبر است.";
  if (input.type === DiscountType.PERCENT && input.value > 90) return "درصد تخفیف حداکثر ۹۰ است.";
  if (input.minOrder !== null && input.minOrder !== undefined && (!Number.isInteger(input.minOrder) || input.minOrder < 0))
    return "حداقل سفارش نامعتبر است.";
  if (input.maxUses !== null && input.maxUses !== undefined && (!Number.isInteger(input.maxUses) || input.maxUses <= 0))
    return "سقف استفاده نامعتبر است.";
  return null;
}

/** Create a discount code. Audited. */
export async function createDiscountAction(input: DiscountInput): Promise<DiscountResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const err = validate(input);
  if (err) return { ok: false, error: err };

  const code = normalizeCode(input.code);
  const dup = await prisma.discountCode.findUnique({ where: { code } });
  if (dup) return { ok: false, error: "این کد قبلاً ثبت شده است." };

  const created = await prisma.discountCode.create({
    data: {
      code,
      type: input.type,
      value: input.value,
      minOrder: input.minOrder ?? null,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      isActive: input.isActive ?? true,
    },
  });
  await audit(admin.id, "CREATE", "DiscountCode", created.id, created);

  revalidatePath("/admin/discounts");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Update a discount code. Audited. */
export async function updateDiscountAction(id: string, input: DiscountInput): Promise<DiscountResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const err = validate(input);
  if (err) return { ok: false, error: err };

  const before = await prisma.discountCode.findUnique({ where: { id } });
  if (!before) return { ok: false, error: "کد تخفیف یافت نشد." };

  const code = normalizeCode(input.code);
  const dup = await prisma.discountCode.findUnique({ where: { code } });
  if (dup && dup.id !== id) return { ok: false, error: "این کد قبلاً ثبت شده است." };

  const updated = await prisma.discountCode.update({
    where: { id },
    data: {
      code,
      type: input.type,
      value: input.value,
      minOrder: input.minOrder ?? null,
      maxUses: input.maxUses ?? null,
      expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      isActive: input.isActive ?? before.isActive,
    },
  });
  await audit(admin.id, "UPDATE", "DiscountCode", id, { before, after: updated });

  revalidatePath("/admin/discounts");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Toggle a discount code active/inactive. Audited. */
export async function toggleDiscountAction(id: string): Promise<DiscountResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const before = await prisma.discountCode.findUnique({ where: { id } });
  if (!before) return { ok: false, error: "کد تخفیف یافت نشد." };

  await prisma.discountCode.update({ where: { id }, data: { isActive: !before.isActive } });
  await audit(admin.id, "UPDATE", "DiscountCode", id, { before: before.isActive, after: !before.isActive });

  revalidatePath("/admin/discounts");
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Delete a discount code. Audited. */
export async function deleteDiscountAction(id: string): Promise<DiscountResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const before = await prisma.discountCode.findUnique({ where: { id } });
  if (!before) return { ok: false, error: "کد تخفیف یافت نشد." };

  await prisma.discountCode.delete({ where: { id } });
  await audit(admin.id, "DELETE", "DiscountCode", id, before);

  revalidatePath("/admin/discounts");
  revalidatePath("/", "layout");
  return { ok: true };
}
