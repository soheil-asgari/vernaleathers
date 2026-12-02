"use client";

/**
 * Client-side cart store. Guests: localStorage; signed-in users: DB via
 * server actions (this module detects the signed-in state passed by layout).
 *
 * All items share one shape so the mini-cart/cart page work for both.
 */

import { addToCartAction, removeItemAction, updateQuantityAction } from "@/app/(store)/cart/actions";

export interface CartLine {
  productId: string;
  variantId?: string | null;
  slug: string;
  name: string;
  price: number;
  quantity: number;
  image?: string | null;
  color?: string;
}

const KEY = "cart";

export function readLocalCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as CartLine[];
  } catch {
    return [];
  }
}

function writeLocalCart(items: CartLine[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("cart:changed"));
}

export function localAdd(item: Omit<CartLine, "quantity">, quantity = 1) {
  const cart = readLocalCart();
  const idx = cart.findIndex(
    (i) => i.productId === item.productId && (i.variantId ?? null) === (item.variantId ?? null)
  );
  if (idx >= 0) cart[idx].quantity += quantity;
  else cart.push({ ...item, quantity });
  writeLocalCart(cart);
}

export function localRemove(productId: string, variantId?: string | null) {
  writeLocalCart(
    readLocalCart().filter((i) => !(i.productId === productId && (i.variantId ?? null) === (variantId ?? null)))
  );
}

export function localSetQuantity(productId: string, variantId: string | null | undefined, quantity: number) {
  const cart = readLocalCart();
  const idx = cart.findIndex((i) => i.productId === productId && (i.variantId ?? null) === (variantId ?? null));
  if (idx >= 0) {
    if (quantity <= 0) cart.splice(idx, 1);
    else cart[idx].quantity = quantity;
    writeLocalCart(cart);
  }
}

/** Signed-in user: add via server action; guest: localStorage. */
export async function addLine(
  signedIn: boolean,
  item: Omit<CartLine, "quantity">,
  quantity: number
): Promise<{ ok: boolean; error?: string }> {
  if (!signedIn) {
    localAdd(item, quantity);
    return { ok: true };
  }
  const res = await addToCartAction(item.productId, item.variantId ?? null, quantity);
  // Notify Header (and any other listener) so the cart count updates without a page refresh.
  if (res.ok) window.dispatchEvent(new Event("cart:server-changed"));
  return res;
}

export async function removeLine(signedIn: boolean, line: CartLine) {
  if (!signedIn) return localRemove(line.productId, line.variantId);
  // DB item id equals `${productId}:${variantId ?? "-"}` mapping used by cart page.
  void line;
}

export async function setLineQuantity(signedIn: boolean, itemId: string, quantity: number) {
  if (!signedIn) return;
  return updateQuantityAction(itemId, quantity);
}
