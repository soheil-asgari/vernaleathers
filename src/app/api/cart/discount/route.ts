import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { getCartWithProducts } from "@/lib/cart";
import { applyDiscountCode } from "@/lib/discount";

/**
 * Validate a discount code. The subtotal is ALWAYS computed server-side from
 * the signed-in user's real cart — client-sent amounts are never trusted.
 */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const code = (body as { code?: unknown } | null)?.code;
  if (typeof code !== "string" || !code.trim()) {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "برای استفاده از کد تخفیف ابتدا وارد حساب شوید." }, { status: 401 });
  }
  const cart = await getUserCart(user.id);
  const lines = await getCartWithProducts(cart.id);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  if (lines.length === 0) {
    return NextResponse.json({ ok: false, error: "سبد خرید خالی است." }, { status: 400 });
  }

  const res = await applyDiscountCode(code, subtotal);
  if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, discount: res.discount, code: res.code, subtotal });
}
