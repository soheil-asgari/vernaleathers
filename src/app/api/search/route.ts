import { NextRequest, NextResponse } from "next/server";
import { getSearchSuggestions } from "@/lib/catalog";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json({ products: [] });

  const products = await getSearchSuggestions(q, 6);
  return NextResponse.json({ products });
}
