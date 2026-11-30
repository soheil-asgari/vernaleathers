/**
 * Convert a string to a URL-friendly slug.
 * Supports Persian/Arabic characters: keeps them intact, replaces
 * Arabic Yeh/Kaf with Persian forms, and normalizes separators.
 */
export function slugify(input: string): string {
  return input
    .trim()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u200c\s]+/g, "-") // ZWNJ and whitespace -> hyphen
    .replace(/[^\p{L}\p{N}-]+/gu, "") // strip non letter/number/hyphen
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
