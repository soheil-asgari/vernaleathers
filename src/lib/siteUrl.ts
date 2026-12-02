/**
 * Canonical absolute site URL, single source of truth for metadata,
 * sitemap, robots and JSON-LD. Set NEXT_PUBLIC_SITE_URL in .env
 * (e.g. https://vernaleathers.ir); falls back to the production domain.
 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://vernaleathers.ir"
).replace(/\/$/, "");
