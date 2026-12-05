"use server";

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { getCartWithProducts } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { applyDiscountCode, claimDiscountUse } from "@/lib/discount";
import { addressSchema } from "@/lib/validation";
import { ORDER_EXPIRY_MINUTES } from "@/lib/payments";

export interface CheckoutResult {
  ok: boolean;
  error?: string;
  orderNumber?: string;
}

interface PlaceOrderInput {
  addressId?: string;
  newAddress?: {
    fullName: string;
    phone: string;
    province: string;
    city: string;
    postalCode: string;
    addressLine: string;
  };
  shipping: "STANDARD" | "EXPRESS";
  discountCode?: string;
}

interface AddressSnapshot {
  fullName: string;
  phone: string;
  province: string;
  city: string;
  postalCode: string;
  addressLine: string;
}

/** Collision-safe order number: timestamp + random suffix. */
function generateOrderNumber(): string {
  const suffix = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `VRN-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

/** Create the address only after cart validation; reuse an identical existing one. */
async function resolveOrCreateAddress(userId: string, snapshot: AddressSnapshot): Promise<void> {
  const existing = await prisma.address.findFirst({
    where: {
      userId,
      fullName: snapshot.fullName,
      phone: snapshot.phone,
      province: snapshot.province,
      city: snapshot.city,
      postalCode: snapshot.postalCode,
      addressLine: snapshot.addressLine,
    },
  });
  if (!existing) {
    await prisma.address.create({ data: { ...snapshot, userId } });
  }
}

/**
 * Create the order, its items and the stock decrement atomically.
 * Each variant stock decrement is conditional (stock >= quantity); if it would
 * go negative the transaction is rolled back and the caller receives a Persian
 * "موجودی کافی نیست" error. Retries on orderNumber unique conflicts.
 */
async function createOrderWithReservation(params: {
  userId: string;
  addressSnapshot: AddressSnapshot;
  lines: {
    productId: string;
    variantId: string | null;
    name: string;
    price: number;
    quantity: number;
  }[];
  subtotal: number;
  shippingCost: number;
  discountTotal: number;
  discountCode?: string;
  discountMaxUses?: number | null;
}): Promise<{ ok: true; orderNumber: string } | { ok: false; error: string }> {
  const { userId, addressSnapshot, lines, subtotal, shippingCost, discountTotal, discountCode, discountMaxUses } = params;
  const total = subtotal - discountTotal + shippingCost;

  // Retry loop for unique-constraint collisions on orderNumber.
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = generateOrderNumber();
    try {
      await prisma.$transaction(async (tx) => {
        // Conditional stock decrement first: fail fast before creating anything.
        for (const l of lines) {
          if (l.variantId) {
            const res = await tx.productVariant.updateMany({
              where: { id: l.variantId, stock: { gte: l.quantity } },
              data: { stock: { decrement: l.quantity } },
            });
            if (res.count === 0) {
              throw new Error("موجودی کافی نیست");
            }
          }
        }

        // Atomic discount claim: conditional increment inside the same
        // transaction — maxUses can never be exceeded by concurrent orders.
        if (discountCode) {
          await claimDiscountUse(tx, discountCode, discountMaxUses);
        }

        await tx.order.create({
          data: {
            orderNumber,
            userId,
            status: "PENDING",
            subtotal,
            shippingCost,
            discountTotal,
            total,
            addressJson: JSON.stringify(addressSnapshot),
            discountCode,
            expiresAt: new Date(Date.now() + ORDER_EXPIRY_MINUTES * 60_000),
            items: {
              create: lines.map((l) => ({
                productId: l.productId,
                variantId: l.variantId,
                nameSnapshot: l.name,
                priceSnapshot: l.price,
                quantity: l.quantity,
              })),
            },
          },
        });
      });
      return { ok: true, orderNumber };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        continue; // orderNumber collision — retry with a new number
      }
      if (err instanceof Error && err.message === "موجودی کافی نیست") {
        return { ok: false, error: "موجودی کافی نیست" };
      }
      if (err instanceof Error && err.message.includes("کد تخفیف")) {
        return { ok: false, error: err.message };
      }
      throw err;
    }
  }
  return { ok: false, error: "خطا در ثبت سفارش، لطفا دوباره تلاش کنید." };
}

/**
 * Place an order: validates stock, creates Order (PENDING) + OrderItems with
 * price/name snapshots and decrements variant stock (reservation) in ONE
 * transaction. Cart clearing and discount usage recording happen after
 * successful payment (see src/lib/payments.ts). Unpaid orders expire after
 * ORDER_EXPIRY_MINUTES and their reservation is released by the release job.
 */
export async function placeOrderAction(input: PlaceOrderInput): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "برای تکمیل خرید ابتدا وارد حساب شوید." };

  // Resolve address snapshot (persisting happens after cart validation)
  let addressSnapshot: AddressSnapshot;
  if (input.addressId) {
    const addr = await prisma.address.findFirst({ where: { id: input.addressId, userId: user.id } });
    if (!addr) return { ok: false, error: "آدرس انتخابی معتبر نیست." };
    addressSnapshot = {
      fullName: addr.fullName,
      phone: addr.phone,
      province: addr.province,
      city: addr.city,
      postalCode: addr.postalCode,
      addressLine: addr.addressLine,
    };
  } else if (input.newAddress) {
    const parsed = addressSchema.safeParse(input.newAddress);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    addressSnapshot = parsed.data;
  } else {
    return { ok: false, error: "آدرس تحویل را انتخاب کنید." };
  }

  // Load cart with stock validation
  const cart = await getUserCart(user.id);
  const lines = await getCartWithProducts(cart.id);
  if (lines.length === 0) return { ok: false, error: "سبد خرید خالی است." };
  const outOfStock = lines.find((l) => !l.inStock);
  if (outOfStock) return { ok: false, error: `موجودی «${outOfStock.name}» کافی نیست.` };

  // Persist the address only after cart validation, reusing an identical one.
  if (input.newAddress) {
    await resolveOrCreateAddress(user.id, addressSnapshot);
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

  // Discount: computed on the server from the real cart subtotal.
  // Client-sent amounts are never trusted; usage is claimed atomically
  // inside the order transaction (see createOrderWithReservation).
  let discountTotal = 0;
  let usedCode: string | undefined;
  let discountMaxUses: number | null | undefined;
  if (input.discountCode) {
    const dc = await applyDiscountCode(input.discountCode, subtotal);
    if (!dc.ok) return { ok: false, error: dc.error };
    discountTotal = dc.discount;
    usedCode = dc.code;
    discountMaxUses = dc.maxUses;
  }

  // Shipping
  const settings = await getSettings();
  const shippingCost =
    subtotal >= settings.freeShippingThreshold
      ? 0
      : input.shipping === "EXPRESS"
        ? settings.shippingExpress
        : settings.shippingStandard;

  const result = await createOrderWithReservation({
    userId: user.id,
    addressSnapshot,
    lines: lines.map((l) => ({
      productId: l.productId,
      variantId: l.variantId,
      name: l.name,
      price: l.price,
      quantity: l.quantity,
    })),
    subtotal,
    shippingCost,
    discountTotal,
    discountCode: usedCode,
    discountMaxUses,
  });

  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, orderNumber: result.orderNumber };
}
