"use server";

import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { getCartWithProducts } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { applyDiscountCode } from "@/lib/discount";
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

/**
 * Place an order: validates stock, creates Order (PENDING) + OrderItems with
 * price/name snapshots and decrements variant stock (reservation).
 * Cart clearing and discount usage recording happen after successful payment
 * (see src/lib/payments.ts). Unpaid orders expire after ORDER_EXPIRY_MINUTES
 * and their reservation is released by the release job.
 */
export async function placeOrderAction(input: PlaceOrderInput): Promise<CheckoutResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "برای تکمیل خرید ابتدا وارد حساب شوید." };

  // Resolve address
  let addressSnapshot;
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
    // Persist the address for future orders.
    await prisma.address.create({ data: { ...parsed.data, userId: user.id } });
  } else {
    return { ok: false, error: "آدرس تحویل را انتخاب کنید." };
  }

  // Load cart with stock validation
  const cart = await getUserCart(user.id);
  const lines = await getCartWithProducts(cart.id);
  if (lines.length === 0) return { ok: false, error: "سبد خرید خالی است." };
  const outOfStock = lines.find((l) => !l.inStock);
  if (outOfStock) return { ok: false, error: `موجودی «${outOfStock.name}» کافی نیست.` };

  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);

  // Discount
  let discountTotal = 0;
  let usedCode: string | undefined;
  if (input.discountCode) {
    const dc = await applyDiscountCode(input.discountCode, subtotal);
    if (!dc.ok) return { ok: false, error: dc.error };
    discountTotal = dc.discount;
    usedCode = dc.code;
  }

  // Shipping
  const settings = await getSettings();
  const shippingCost =
    subtotal >= settings.freeShippingThreshold
      ? 0
      : input.shipping === "EXPRESS"
        ? settings.shippingExpress
        : settings.shippingStandard;

  const total = subtotal - discountTotal + shippingCost;
  const orderNumber = `VRN-${Date.now().toString(36).toUpperCase()}`;

  const order = await prisma.order.create({
    data: {
      orderNumber,
      userId: user.id,
      status: "PENDING",
      subtotal,
      shippingCost,
      discountTotal,
      total,
      addressJson: JSON.stringify(addressSnapshot),
      discountCode: usedCode,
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

  // Reserve stock (decrement variant stock)
  for (const l of lines) {
    if (l.variantId) {
      await prisma.productVariant.update({
        where: { id: l.variantId },
        data: { stock: { decrement: l.quantity } },
      });
    }
  }

  return { ok: true, orderNumber: order.orderNumber };
}
