/**
 * AuditLog redaction: strips sensitive values (passwords, hashes, tokens, OTP
 * codes, API keys, card data) from any object written to the audit trail.
 * Deep-walks plain objects/arrays and replaces matching keys' values with
 * "[REDACTED]". Sensitive KEYS are detected by pattern; sensitive VALUES
 * (card-like number sequences, bearer-style tokens) are also scrubbed.
 */

const SENSITIVE_KEY_PATTERN =
  /(password|passwd|pwd|hash|token|secret|otp|api[-_]?key|apikey|authorization|auth|card|pan|cvv|cvc|pin|cookie|session)/i;

const KEY_REDACTED = "[REDACTED]";

/** True if a string value itself looks like sensitive data (card PAN, bearer token). */
function looksSensitiveValue(value: string): boolean {
  // 13-19 consecutive digits with optional spaces/dashes → card-like PAN
  if (/^\d[\d -]{11,23}\d$/.test(value.replace(/\s+/g, " ").trim())) {
    const digits = value.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19) return true;
  }
  // Long opaque tokens (JWT-ish or hex/base64 blobs ≥ 32 chars)
  if (/^(bearer\s+)?[A-Za-z0-9._\-+/=]{32,}$/.test(value.trim())) return true;
  return false;
}

/** Recursively redact sensitive keys/values from `value` (safe for JSON). */
export function redact<T>(value: T, depth = 0): T | string {
  if (value === null || value === undefined) return value;
  if (depth > 12) return "[DEPTH_LIMIT]";
  if (typeof value === "string") {
    return looksSensitiveValue(value) ? KEY_REDACTED : value;
  }
  if (Array.isArray(value)) {
    return value.map((v) => redact(v, depth + 1)) as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = KEY_REDACTED;
      } else {
        out[k] = redact(v, depth + 1);
      }
    }
    return out as unknown as T;
  }
  return value;
}
