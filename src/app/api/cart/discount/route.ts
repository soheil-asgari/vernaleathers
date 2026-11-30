import { NextRequest, NextResponse } from "next/server";
import { applyDiscountCode } from "@/lib/discount";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { code, subtotal } = body as { code: string; subtotal: number };
  if (typeof code !== "string" || typeof subtotal !== "number") {
    return NextResponse.json({ ok: false, error: "درخواست نامعتبر" }, { status: 400 });
  }
  const res = await applyDiscountCode(code, subtotal);
  if (!res.ok) return NextResponse.json({ ok: false, error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, discount: res.discount, code: res.code });
}
