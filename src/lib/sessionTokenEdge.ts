/**
 * Edge-compatible session token verification (Web Crypto HMAC-SHA256).
 *
 * Mirrors the token format issued in src/lib/auth.ts:
 *   `${userId}.${sessionVersion}.${timestamp}.${hmacHex(payload)}`
 *
 * No database access here — the sessionVersion match is enforced
 * server-side in getUserIdFromSession/requireAdmin. This module only
 * checks structure, signature and expiry so the middleware can gate
 * /admin fast without touching Prisma.
 */

export const SESSION_COOKIE = "verna_session";
export const SESSION_TTL_DAYS = 30;
const SESSION_TTL_MS = SESSION_TTL_DAYS * 24 * 3600 * 1000;

const encoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Constant-time hex string comparison (fixed loop over the max length). */
function safeEqualHex(a: string, b: string): boolean {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

async function hmacHex(payload: string, key: CryptoKey): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return bytesToHex(new Uint8Array(sig));
}

/** Sign a session token with Web Crypto (same format as auth.ts signSession). */
export async function signSessionToken(
  userId: string,
  sessionVersion: number,
  secret: string,
  issuedAtMs = Date.now()
): Promise<string> {
  const payload = `${userId}.${sessionVersion}.${issuedAtMs}`;
  const key = await hmacKey(secret);
  const sig = await hmacHex(payload, key);
  return `${payload}.${sig}`;
}

/**
 * Verify structure, HMAC signature and expiry. Returns the embedded
 * userId + sessionVersion, or null when the token is invalid/expired.
 */
export async function verifySessionTokenEdge(
  token: string | undefined,
  secret: string
): Promise<{ userId: string; sessionVersion: number } | null> {
  if (!token || !secret) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [userId, version, ts, sig] = parts;
  if (!userId || !version || !ts || !sig) return null;
  const parsedVersion = Number(version);
  if (!Number.isInteger(parsedVersion) || parsedVersion < 0) return null;
  const issuedAt = Number(ts);
  if (!Number.isFinite(issuedAt)) return null;
  const key = await hmacKey(secret);
  const expected = await hmacHex(`${userId}.${version}.${ts}`, key);
  if (!safeEqualHex(sig, expected)) return null;
  const age = Date.now() - issuedAt;
  // Future timestamps are also rejected (clock skew beyond 1 minute).
  if (age > SESSION_TTL_MS || age < -60_000) return null;
  return { userId, sessionVersion: parsedVersion };
}
