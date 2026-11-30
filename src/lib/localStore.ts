"use client";

/**
 * Client-side localStorage store for guest cart and wishlist.
 * Keys: "cart" (synced by cart feature), "wishlist", "recently-viewed".
 */

export interface LocalCartItem {
  productId: string;
  variantId?: string;
  slug: string;
  name: string;
  price: number;
  image?: string | null;
  quantity: number;
}

function read<T>(key: string): T[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "[]") as T[];
  } catch {
    return [];
  }
}

function write<T>(key: string, value: T[]) {
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(`${key}:changed`));
}

// --- Cart ---

export function getCart(): LocalCartItem[] {
  return read<LocalCartItem>("cart");
}

export function addToCart(item: Omit<LocalCartItem, "quantity">, quantity = 1) {
  const cart = getCart();
  const idx = cart.findIndex((i) => i.productId === item.productId && i.variantId === item.variantId);
  if (idx >= 0) cart[idx].quantity += quantity;
  else cart.push({ ...item, quantity });
  write("cart", cart);
}

export function removeFromCart(productId: string, variantId?: string) {
  write(
    "cart",
    getCart().filter((i) => !(i.productId === productId && i.variantId === variantId))
  );
}

// --- Wishlist ---

export interface WishlistItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  image?: string | null;
}

export function getWishlist(): WishlistItem[] {
  return read<WishlistItem>("wishlist");
}

export function isInWishlist(productId: string): boolean {
  return getWishlist().some((i) => i.productId === productId);
}

export function toggleWishlist(item: WishlistItem): boolean {
  const wishlist = getWishlist();
  const exists = wishlist.some((i) => i.productId === item.productId);
  if (exists) write("wishlist", wishlist.filter((i) => i.productId !== item.productId));
  else write("wishlist", [...wishlist, item]);
  return !exists;
}

// --- Recently viewed ---

export function getRecentlyViewed(): WishlistItem[] {
  return read<WishlistItem>("recently-viewed");
}

export function pushRecentlyViewed(item: WishlistItem, limit = 8) {
  const items = getRecentlyViewed().filter((i) => i.productId !== item.productId);
  items.unshift(item);
  write("recently-viewed", items.slice(0, limit));
}
