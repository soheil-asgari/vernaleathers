"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { addItemToCart, getCartWithProducts, updateCartItemQuantity } from "@/lib/cart";
import { applyDiscountCode } from "@/lib/discount";

export interface CartState {
  ok: boolean;
  error?: string;
}

async function resolveCartId(): Promise<string | null> {
  const user = await getCurrentUser();
  if (user) return (await getUserCart(user.id)).id;
  return null; // guest: handled client-side
}

/** Server-side add-to-cart for signed-in users. */
export async function addToCartAction(
  productId: string,
  variantId: string | null,
  quantity: number
): Promise<CartState> {
  const cartId = await resolveCartId();
  if (!cartId) return { ok: false, error: "guest" };
  const res = await addItemToCart(cartId, productId, variantId, quantity);
  if (res.ok) revalidatePath("/cart");
  return res;
}

/** Update quantity for signed-in users. */
export async function updateQuantityAction(itemId: string, quantity: number): Promise<CartState> {
  const cartId = await resolveCartId();
  if (!cartId) return { ok: false, error: "guest" };
  // Ensure the item belongs to the user's cart.
  const item = await prisma.cartItem.findUnique({ where: { id: itemId } });
  if (!item || item.cartId !== cartId) return { ok: false, error: "آیتم یافت نشد" };
  const res = await updateCartItemQuantity(itemId, quantity);
  if (res.ok) revalidatePath("/cart");
  return res;
}

/** Remove an item for signed-in users. */
export async function removeItemAction(itemId: string): Promise<CartState> {
  const cartId = await resolveCartId();
  if (!cartId) return { ok: false, error: "guest" };
  const item = await prisma.cartItem.findUnique({ where: { id: itemId } });
  if (!item || item.cartId !== cartId) return { ok: false, error: "آیتم یافت نشد" };
  await prisma.cartItem.delete({ where: { id: itemId } });
  revalidatePath("/cart");
  return { ok: true };
}

/** Validate a discount code against the server-computed cart subtotal. */
export async function checkDiscountAction(
  code: string
): Promise<{ ok: boolean; discount?: number; error?: string }> {
  const cart = await getUserCart((await getCurrentUser())!.id);
  const lines = await getCartWithProducts(cart.id);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const res = await applyDiscountCode(code, subtotal);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, discount: res.discount };
}

/** Fetch the signed-in user's cart items (for the mini-cart). */
export async function fetchUserCartAction() {
  const cartId = await resolveCartId();
  if (!cartId) return null;
  return getCartWithProducts(cartId);
}
