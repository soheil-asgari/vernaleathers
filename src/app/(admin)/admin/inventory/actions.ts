"use server";

import { revalidatePath } from "next/cache";
import { revalidateStorefrontForProductChange } from "@/lib/revalidate";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";

export interface StockResult {
  ok: boolean;
  error?: string;
}

/** Update a variant's stock (admin inventory editor). Audited. */
export async function updateStockAction(variantId: string, stock: number): Promise<StockResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    return { ok: false, error: "موجودی باید عددی نامنفی باشد." };
  }

  const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
  if (!variant) return { ok: false, error: "متغیر محصول یافت نشد." };

  await prisma.productVariant.update({ where: { id: variantId }, data: { stock } });
  await audit(admin.id, "UPDATE", "ProductVariant", variantId, {
    before: variant.stock,
    after: stock,
  });

  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  revalidateStorefrontForProductChange();
  return { ok: true };
}
