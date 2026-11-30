import { prisma } from "./prisma";
import { normalizeFa, toLatinDigits } from "./search";

/** Validate a discount code and compute the discount amount for a subtotal. */
export async function applyDiscountCode(
  rawCode: string,
  subtotal: number
): Promise<{ ok: boolean; discount: number; code?: string; error?: string }> {
  const code = toLatinDigits(rawCode).trim().toUpperCase();
  if (!code) return { ok: false, discount: 0, error: "کد تخفیف را وارد کنید" };

  const dc = await prisma.discountCode.findUnique({ where: { code } });
  if (!dc || !dc.isActive) return { ok: false, discount: 0, error: "کد تخفیف معتبر نیست" };
  if (dc.expiresAt && dc.expiresAt < new Date()) return { ok: false, discount: 0, error: "این کد منقضی شده است" };
  if (dc.maxUses !== null && dc.maxUses !== undefined && dc.usedCount >= dc.maxUses) {
    return { ok: false, discount: 0, error: "ظرفیت این کد تکمیل شده است" };
  }
  if (dc.minOrder && subtotal < dc.minOrder) {
    return {
      ok: false,
      discount: 0,
      error: `حداقل مبلغ سفارش برای این کد ${new Intl.NumberFormat("fa-IR").format(dc.minOrder)} تومان است`,
    };
  }

  const discount =
    dc.type === "PERCENT" ? Math.floor((subtotal * dc.value) / 100) : Math.min(dc.value, subtotal);
  return { ok: true, discount, code };
}

/** Increment usage count after a successful order. */
export async function recordDiscountUse(code: string) {
  await prisma.discountCode.updateMany({ where: { code }, data: { usedCount: { increment: 1 } } });
}
