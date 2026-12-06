/**
 * Safe post-login redirect resolution.
 *
 * Only same-site relative paths are allowed: must start with a single "/",
 * must not be protocol-relative ("//…") or start with "/\" (browser treats
 * both as cross-origin), and must not contain a colon or whitespace that
 * could smuggle a scheme. Absolute URLs and external hosts fall through
 * to the role-based default.
 */

/** Returns the next path if it is a safe same-site relative path, else null. */
export function safeRelativeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/[:\s]/.test(next)) return null; // blocks "javascript:", "http:", control chars
  return next;
}

/**
 * Where to send the user after a successful login:
 * a safe `next` path when given, otherwise /admin for admins and
 * /account for everyone else.
 */
export function resolvePostLoginRedirect(
  role: string | null | undefined,
  next: string | null | undefined
): string {
  return safeRelativeNext(next) ?? (role === "ADMIN" ? "/admin" : "/account");
}
