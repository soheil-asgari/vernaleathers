import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { getCartWithProducts, addItemToCart, updateCartItemQuantity, removeItemByIds } from "@/lib/cart";

/** GET: signed-in user's cart lines. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ lines: [] });
  const cart = await getUserCart(user.id);
  const lines = await getCartWithProducts(cart.id);
  return NextResponse.json({ lines });
}

/** PATCH: update quantity by product+variant for the signed-in user. */
export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const body = await request.json();
  const { productId, variantId, quantity } = body as {
    productId: string;
    variantId: string | null;
    quantity: number;
  };
  const cart = await getUserCart(user.id);
  const item = await prismaCartItemFind(cart.id, productId, variantId);
  if (!item) {
    // create if quantity > 0
    if (quantity > 0) {
      const res = await addItemToCart(cart.id, productId, variantId, quantity);
      if (!res.ok) return NextResponse.json(res, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }
  const res = await updateCartItemQuantity(item.id, quantity);
  if (!res.ok) return NextResponse.json(res, { status: 400 });
  return NextResponse.json({ ok: true });
}

/** DELETE: remove a line by product+variant for the signed-in user. */
export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const body = await request.json();
  const { productId, variantId } = body as { productId: string; variantId: string | null };
  const cart = await getUserCart(user.id);
  await removeItemByIds(cart.id, productId, variantId);
  return NextResponse.json({ ok: true });
}

async function prismaCartItemFind(
  cartId: string,
  productId: string,
  variantId: string | null
) {
  const { prisma } = await import("@/lib/prisma");
  return prisma.cartItem.findFirst({
    where: { cartId, productId, variantId: variantId ?? null },
  });
}
