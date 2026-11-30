/**
 * Persian-tolerant text normalization for search.
 * Unifies Arabic/Persian look-alikes (ي→ی، ك→ک) and digits (۰-۹/٠-٩ ↔ 0-9).
 */

const CHAR_MAP: Record<string, string> = {
  "ي": "ی",
  "ى": "ی",
  "ك": "ک",
  "ﻻ": "لا",
  "أ": "ا",
  "إ": "ا",
  "ٱ": "ا",
  "ؤ": "و",
  "ة": "ه",
  "‌": " ", // ZWNJ behaves like a separator
  "ٔ": "",
  "ً": "",
  "ٌ": "",
  "ٍ": "",
  "َ": "",
  "ُ": "",
  "ِ": "",
  "ّ": "",
  "ْ": "",
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Normalize a Persian/Arabic string for tolerant matching. */
export function normalizeFa(input: string): string {
  let out = "";
  for (const ch of input.trim().toLowerCase()) {
    if (CHAR_MAP[ch] !== undefined) {
      out += CHAR_MAP[ch];
    } else if (PERSIAN_DIGITS.includes(ch)) {
      out += String(PERSIAN_DIGITS.indexOf(ch));
    } else if (ARABIC_DIGITS.includes(ch)) {
      out += String(ARABIC_DIGITS.indexOf(ch));
    } else {
      out += ch;
    }
  }
  // Collapse whitespace produced by ZWNJ mapping.
  return out.replace(/\s+/g, " ").trim();
}

/** Convert Persian/Arabic digits in user input (filters, forms) to Latin digits. */
export function toLatinDigits(input: string): string {
  let out = "";
  for (const ch of input) {
    if (PERSIAN_DIGITS.includes(ch)) out += String(PERSIAN_DIGITS.indexOf(ch));
    else if (ARABIC_DIGITS.includes(ch)) out += String(ARABIC_DIGITS.indexOf(ch));
    else out += ch;
  }
  return out;
}

/** Split a query into normalized search tokens. */
export function searchTokens(query: string): string[] {
  return normalizeFa(query).split(" ").filter(Boolean);
}
