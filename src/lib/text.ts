/**
 * Persian-aware text normalization helpers.
 * Shared by Excel import, admin forms and search to make input tolerant:
 * Persian digits, Arabic ی/ک variants, stray separators and extra whitespace
 * are all normalized to canonical values before validation/storage.
 */

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Convert Persian/Arabic digits to Latin digits. */
export function toEnDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => {
    const fa = FA_DIGITS.indexOf(d);
    if (fa >= 0) return String(fa);
    return String(AR_DIGITS.indexOf(d));
  });
}

/** Normalize Arabic yeh/kaf and remove tatweel; does not touch digits. */
export function normalizeArabicChars(input: string): string {
  return input.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u0640/g, "");
}

/** Collapse all whitespace runs (incl. newlines) to single spaces and trim. */
export function collapseWhitespace(input: string): string {
  return input.replace(/\s+/g, " ").trim();
}

/**
 * Full text normalization for names/titles: Arabic chars + digits are kept,
 * whitespace collapsed, edges trimmed.
 */
export function normalizeText(input: string): string {
  return collapseWhitespace(normalizeArabicChars(input));
}

/**
 * Parse a price-like string into an integer Toman amount.
 * Accepts Persian digits and ٬ , , separators, spaces and surrounding text.
 * Returns null when no digits are present.
 */
export function parsePrice(input: string): number | null {
  const cleaned = toEnDigits(normalizeArabicChars(input))
    .replace(/[٬,،\s]/g, "")
    .replace(/[^\d]/g, "");
  if (!cleaned) return null;
  return parseInt(cleaned, 10);
}

/** Parse an integer (stock, weight…) from a tolerant string. */
export function parseIntSafe(input: string): number | null {
  const price = parsePrice(input);
  return price === null ? null : price;
}

/**
 * STRICT integer parse for imported numeric fields (price, stock, weight).
 * Accepts only digits with ٬ , ، separators/whitespace (Persian digits OK).
 * Anything else — leading +/-/=/@, letters, formula-looking text, the
 * exporter's apostrophe prefix left in — returns null so the row is
 * rejected with a Persian validation error instead of silently mis-parsed.
 */
export function parseStrictInt(input: string): number | null {
  const v = toEnDigits(normalizeArabicChars(input)).trim();
  if (!/^\d[\d٬,،\s]*$/.test(v)) return null;
  const cleaned = v.replace(/[٬,،\s]/g, "");
  if (!cleaned) return null;
  return parseInt(cleaned, 10);
}

/** Parse "true/false/1/0/yes/no/فعال" style booleans; null when unclear. */
export function parseBool(input: string): boolean | null {
  const v = collapseWhitespace(normalizeArabicChars(toEnDigits(input))).toLowerCase();
  if (["1", "true", "yes", "y", "فعال", "بله", "دارد", "active"].includes(v)) return true;
  if (["0", "false", "no", "n", "غیرفعال", "خیر", "ندارد", "inactive"].includes(v)) return false;
  return null;
}

/** URL-safe slug from Persian/English text (keeps Persian letters). */
export function slugify(input: string): string {
  return normalizeArabicChars(input)
    .toLowerCase()
    .trim()
    .replace(/[\u200c]+/g, "-") // ZWNJ → hyphen
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
