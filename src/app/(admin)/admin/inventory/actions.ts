"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { revalidateStorefrontForProductChange } from "@/lib/revalidate";

export interface StockResult {
  ok: boolean;
  error?: string;
}

/** Quick stock set/adjust with a mandatory reason; writes StockAdjustment + AuditLog. */
export async function updateStockAction(
  variantId: string,
  value: number,
  options?: { reason?: string; mode?: "set" | "add" }
): Promise<StockResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  if (!Number.isInteger(value) || value < 0 || value > 1_000_000) {
    return { ok: false, error: "موجودی باید عددی نامنفی باشد." };
  }
  const reason = options?.reason?.trim();
  if (!reason) {
    return { ok: false, error: "ذکر دلیل تغییر موجودی الزامی است." };
  }

  const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!variant) return { ok: false, error: "متغیر محصول یافت نشد." };

  const before = variant.stock;
  const newStock = options?.mode === "add" ? before + value : value;
  if (newStock < 0 || newStock > 1_000_000) {
    return { ok: false, error: "موجودی نهایی خارج از محدوده مجاز است." };
  }
  const delta = newStock - before;

  await prisma.productVariant.update({ where: { id: variantId }, data: { stock: newStock } });
  await prisma.stockAdjustment.create({
    data: { variantId, adminId: admin.id, delta, reason },
  });
  await audit(admin.id, "STOCK_ADJUST", "ProductVariant", variantId, {
    before,
    after: newStock,
    delta,
    reason,
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  revalidateStorefrontForProductChange();
  return { ok: true };
}
