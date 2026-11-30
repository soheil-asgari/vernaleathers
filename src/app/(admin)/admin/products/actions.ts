"use server";

import { revalidatePath } from "next/cache";
import { revalidateStorefrontForProductChange } from "@/lib/revalidate";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export async function updateProductFieldAction(
  productId: string,
  field: "price" | "compareAtPrice",
  value: number
): Promise<ActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (!Number.isInteger(value) || value < 0 || value > 10_000_000_000) {
    return { ok: false, error: "مقدار قیمت نامعتبر است." };
  }
  const before = await prisma.product.findUnique({ where: { id: productId }, select: { [field]: true } });
  if (!before) return { ok: false, error: "محصول یافت نشد." };
  await prisma.product.update({ where: { id: productId }, data: { [field]: value } });
  await audit(admin.id, "UPDATE", "Product", productId, { field, before, after: value });
  revalidatePath("/admin/products");
  revalidateStorefrontForProductChange();
  return { ok: true };
}

/** Bulk product operations from the list page. Audited. */
export async function bulkProductAction(
  productIds: string[],
  action: "activate" | "deactivate" | "delete" | "change-category" | "price-percent" | "price-fixed",
  options?: { categoryId?: string; percent?: number; amount?: number }
): Promise<ActionResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (!Array.isArray(productIds) || productIds.length === 0) {
    return { ok: false, error: "محصولی انتخاب نشده است." };
  }

  switch (action) {
    case "activate":
    case "deactivate": {
      const isActive = action === "activate";
      const res = await prisma.product.updateMany({ where: { id: { in: productIds } }, data: { isActive } });
      await audit(admin.id, "BULK_UPDATE", "Product", productIds.join(","), { isActive, count: res.count });
      break;
    }
    case "delete": {
      const res = await prisma.product.deleteMany({ where: { id: { in: productIds } } });
      await audit(admin.id, "BULK_DELETE", "Product", productIds.join(","), { count: res.count });
      break;
    }
    case "change-category": {
      if (!options?.categoryId) return { ok: false, error: "دسته‌بندی انتخاب نشده است." };
      const cat = await prisma.category.findUnique({ where: { id: options.categoryId } });
      if (!cat) return { ok: false, error: "دسته‌بندی یافت نشد." };
      const res = await prisma.product.updateMany({
        where: { id: { in: productIds } },
        data: { categoryId: options.categoryId },
      });
      await audit(admin.id, "BULK_UPDATE", "Product", productIds.join(","), { categoryId: options.categoryId, count: res.count });
      break;
    }
    case "price-percent": {
      const percent = options?.percent ?? 0;
      if (!percent || percent < -95 || percent > 500) return { ok: false, error: "درصد تغییر قیمت نامعتبر است." };
      for (const id of productIds) {
        const p = await prisma.product.findUnique({ where: { id }, select: { price: true } });
        if (!p) continue;
        const newPrice = Math.max(1000, Math.round((p.price * (100 + percent)) / 100 / 1000) * 1000);
        await prisma.product.update({ where: { id }, data: { price: newPrice } });
      }
      await audit(admin.id, "BULK_PRICE", "Product", productIds.join(","), { percent });
      break;
    }
    case "price-fixed": {
      const amount = options?.amount ?? 0;
      if (!amount) return { ok: false, error: "مبلغ تغییر قیمت نامعتبر است." };
      for (const id of productIds) {
        const p = await prisma.product.findUnique({ where: { id }, select: { price: true } });
        if (!p) continue;
        const newPrice = Math.max(1000, p.price + amount);
        await prisma.product.update({ where: { id }, data: { price: newPrice } });
      }
      await audit(admin.id, "BULK_PRICE", "Product", productIds.join(","), { amount });
      break;
    }
    default:
      return { ok: false, error: "عملیات نامعتبر است." };
  }

  revalidatePath("/admin/products");
  revalidateStorefrontForProductChange();
  return { ok: true };
}

export async function upsertProductVariantAction(
  productId: string,
  variant: { id?: string; color: string; sku: string; stock: number }
): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (!variant.color.trim() || !variant.sku.trim()) return { ok: false, error: "رنگ و کد متغیر الزامی است." };
  if (!Number.isInteger(variant.stock) || variant.stock < 0) return { ok: false, error: "موجودی نامعتبر است." };
  try {
    if (variant.id) {
      await prisma.productVariant.update({ where: { id: variant.id }, data: { color: variant.color, sku: variant.sku, stock: variant.stock } });
    } else {
      await prisma.productVariant.create({ data: { productId, color: variant.color, sku: variant.sku, stock: variant.stock } });
    }
  } catch {
    return { ok: false, error: "کد متغیر تکراری است." };
  }
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/admin/products");
  revalidateStorefrontForProductChange();
  return { ok: true };
}

export async function deleteProductVariantAction(variantId: string): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  await prisma.productVariant.delete({ where: { id: variantId } });
  revalidatePath("/admin/products");
  revalidateStorefrontForProductChange();
  return { ok: true };
}

