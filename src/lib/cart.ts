import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { getUserCart } from "./session";
import { normalizeFa } from "./search";

export const GUEST_COOKIE = "verna_cart";

/** Validate stock and refresh prices for the user cart; returns items with live data. */
export async function getCartWithProducts(cartId: string) {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    include: {
      product: {
        include: {
          images: { orderBy: { sortOrder: "asc" }, take: 1 },
          category: { select: { name: true } },
        },
      },
      variant: true,
    },
    orderBy: { id: "asc" },
  });
  return items.map((item) => {
    const price = item.variant?.priceOverride ?? item.product.price;
    const stock = item.variant?.stock ?? 0;
    return {
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      name: item.product.name,
      slug: item.product.slug,
      sku: item.product.sku,
      price,
      quantity: item.quantity,
      stock,
      inStock: stock >= item.quantity && item.product.isActive,
      image: item.product.images[0]?.url ?? null,
      color: item.variant?.color ?? item.product.color,
    };
  });
}

/** Add an item to a cart with stock validation. */
export async function addItemToCart(
  cartId: string,
  productId: string,
  variantId: string | null,
  quantity: number
): Promise<{ ok: boolean; error?: string }> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { variants: variantId ? { where: { id: variantId } } : false },
  });
  if (!product || !product.isActive) return { ok: false, error: "محصول یافت نشد" };

  let stock: number;
  if (variantId) {
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant || variant.productId !== productId) return { ok: false, error: "گونه محصول نامعتبر است" };
    stock = variant.stock;
  } else {
    stock = product.variants.reduce((s, v) => s + v.stock, 0);
  }

  const existing = await prisma.cartItem.findFirst({
    where: { cartId, productId, variantId },
  });
  const newQty = (existing?.quantity ?? 0) + quantity;
  if (newQty > stock) return { ok: false, error: `فقط ${stock} عدد از این محصول موجود است` };

  if (existing) {
    await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: newQty } });
  } else {
    await prisma.cartItem.create({ data: { cartId, productId, variantId, quantity } });
  }
  return { ok: true };
}

/** Update quantity with stock validation. */
export async function updateCartItemQuantity(
  itemId: string,
  quantity: number
): Promise<{ ok: boolean; error?: string }> {
  const item = await prisma.cartItem.findUnique({ where: { id: itemId }, include: { variant: true } });
  if (!item) return { ok: false, error: "آیتم یافت نشد" };
  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
    return { ok: true };
  }
  const stock = item.variant?.stock ?? 0;
  if (quantity > stock) return { ok: false, error: `فقط ${stock} عدد موجود است` };
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
  return { ok: true };
}

/** Guest cart is kept in a cookie (list of {productId, variantId, quantity}); users get a DB cart. */

interface GuestCartItem {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export async function readGuestCart(): Promise<GuestCartItem[]> {
  const store = await cookies();
  try {
    return JSON.parse(store.get(GUEST_COOKIE)?.value ?? "[]") as GuestCartItem[];
  } catch {
    return [];
  }
}

export async function writeGuestCart(items: GuestCartItem[]) {
  const store = await cookies();
  store.set(GUEST_COOKIE, JSON.stringify(items), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 30 * 24 * 3600,
    path: "/",
  });
}

/** Merge the guest cart cookie into the user's DB cart after login. */
export async function mergeGuestCart(userId: string, _phone: string) {
  const guestItems = await readGuestCart();
  const cart = await getUserCart(userId);
  for (const gi of guestItems) {
    // Look up the variant by sku-like mapping from localStorage item? The
    // cookie stores product+variant ids directly (kept in sync client-side).
    await addItemToCart(cart.id, gi.productId, gi.variantId ?? null, gi.quantity);
  }
  await writeGuestCart([]);
}

/** Remove a line by product+variant ids. */
export async function removeItemByIds(cartId: string, productId: string, variantId: string | null) {
  await prisma.cartItem.deleteMany({
    where: { cartId, productId, variantId: variantId ?? null },
  });
}
