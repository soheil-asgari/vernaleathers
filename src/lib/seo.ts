import { SITE_URL } from "./siteUrl";
import { toLatinDigits } from "./search";

/**
 * Shared SEO helpers. Metadata objects in Next.js REPLACE (never deep-merge)
 * the parent's, so pages that declare `openGraph` must build the complete
 * object — they do it here so siteName/locale/images stay consistent.
 */

/** Default social preview image, also used when a page has none. */
export const OG_IMAGE = "/images/hero.jpg";

/** Trailing brand suffix: DB seoTitle fields often already carry "| ورنا". */
const TITLE_SUFFIX = /\s*\|\s*ورنا\s*$/u;

/** Remove a trailing "| ورنا" so the root title template appends it once. */
export function stripBrandSuffix(title: string): string {
  return title.replace(TITLE_SUFFIX, "").trim();
}

/** Absolute URL for canonical / og:url from a root-relative path. */
export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Self-canonical for paginated catalogs: page > 1 includes ?page=N so
 * paginated pages are not treated as duplicates of page 1.
 */
export function canonicalWithPage(path: string, page?: number): string {
  return page && page > 1 ? `${path}?page=${page}` : path;
}

/** Extract a meaningful page number (>1) from raw searchParams. */
export function pageFromSearchParams(
  searchParams: Record<string, string | string[] | undefined>
): number | undefined {
  const raw = Array.isArray(searchParams.page) ? searchParams.page[0] : searchParams.page;
  const n = Number(toLatinDigits(raw ?? ""));
  return Number.isFinite(n) && n > 1 ? Math.floor(n) : undefined;
}

interface OpenGraphInput {
  path: string;
  title: string;
  description?: string;
  /** Root-relative (/uploads/...) or absolute image URLs. */
  images?: string[];
}

/** Complete openGraph object for a page (replaces the inherited one). */
export function openGraphFor({ path, title, description, images }: OpenGraphInput) {
  return {
    type: "website" as const,
    locale: "fa_IR",
    siteName: "ورنا",
    url: absoluteUrl(path),
    title,
    description,
    images: images ?? [OG_IMAGE],
  };
}
