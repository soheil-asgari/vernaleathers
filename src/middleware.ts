import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionTokenEdge, SESSION_COOKIE } from "@/lib/sessionTokenEdge";

/**
 * Edge middleware: fast gate for /admin — verifies the session token
 * signature (Web Crypto HMAC-SHA256) and expiry, WITHOUT database access.
 * Full role verification (including the sessionVersion match) happens
 * server-side in src/lib/admin.ts (`requireAdmin`) on every page and action.
 */
export async function middleware(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.AUTH_SECRET ?? "";
  const session = await verifySessionTokenEdge(token, secret);

  if (!session) {
    const loginUrl = new URL("/auth/login", publicOrigin(request));
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.next();
}

/**
 * Absolute origin as seen by the browser. Behind Nginx the Node process is
 * reached on 127.0.0.1:3000, so request.nextUrl.origin would redirect users
 * to localhost — rebuild it from the proxy headers instead.
 */
function publicOrigin(request: NextRequest): URL {
  const proto = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  return new URL(`${proto}://${host}`);
}

export const config = {
  matcher: ["/admin/:path*"],
};
