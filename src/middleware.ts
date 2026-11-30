import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Edge middleware: fast gate for /admin — must have an admin session cookie.
 * Full role verification (HMAC + DB lookup) happens server-side in
 * src/lib/admin.ts (`requireAdmin`) on every page and action.
 */
export function middleware(request: NextRequest) {
  const token = request.cookies.get("verna_session")?.value;
  const isSignedIn = Boolean(token && token.split(".").length === 3);

  if (!isSignedIn) {
    const loginUrl = new URL("/auth/login", request.nextUrl.origin);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
