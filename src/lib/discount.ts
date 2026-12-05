import { prisma } from "./prisma";
import { normalizeFa, toLatinDigits } from "./search";

export interface DiscountValidation {
  ok: boolean;
  discount: number;
  code?: string;
  maxUses?: number | null;
  expiresAt?: Date | null;
  minOrder?: number | null;
  error?: string;
}

/** Validate a discount code and compute the discount amount for a subtotal. */
export async function applyDiscountCode(rawCode: string, subtotal: number): Promise<DiscountValidation> {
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
  return { ok: true, discount, code, maxUses: dc.maxUses, expiresAt: dc.expiresAt, minOrder: dc.minOrder };
}

/**
 * Atomic claim of a discount use INSIDE the order transaction. Conditional
 * increment: only proceeds while usedCount < maxUses (and the code is active),
 * so concurrent orders can never exceed maxUses. Throws a Persian error when
 * the claim fails — the caller's transaction rolls back the whole order.
 */
export async function claimDiscountUse(
  tx: { discountCode: { updateMany(args: unknown): Promise<{ count: number }> } },
  code: string,
  maxUses: number | null | undefined
): Promise<void> {
  const claimed = await tx.discountCode.updateMany({
    where: {
      code,
      isActive: true,
      ...(maxUses !== null && maxUses !== undefined ? { usedCount: { lt: maxUses } } : {}),
    },
    data: { usedCount: { increment: 1 } },
  });
  if (claimed.count === 0) {
    throw new Error("ظرفیت این کد تخفیف تکمیل شده است");
  }
}
