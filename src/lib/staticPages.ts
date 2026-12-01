import "server-only";

import { prisma } from "./prisma";
import { sanitizeHtml } from "./sanitize";
import { STATIC_PAGES, getStaticPageDef } from "./staticPagesShared";

export * from "./staticPagesShared";

/**
 * DB-backed static pages. Storefront pages read from here; when a page has no
 * record yet, callers fall back to the hardcoded content in the page component.
 */

export interface StaticPageContent {
  slug: string;
  title: string;
  bodyHtml: string;
  exists: boolean;
}

export async function getStaticPage(slug: string): Promise<StaticPageContent | null> {
  const def = getStaticPageDef(slug);
  if (!def) return null;
  const row = await prisma.staticPage.findUnique({ where: { slug } });
  if (!row) return null;
  // Sanitize again on render (defense in depth; already sanitized on save).
  return { slug, title: row.title, bodyHtml: sanitizeHtml(row.bodyHtml), exists: true };
}

/** List all editable pages with their DB state (for the admin list). */
export async function listStaticPages() {
  const rows = await prisma.staticPage.findMany({ where: { slug: { in: STATIC_PAGES.map((p) => p.slug) } } });
  const map = new Map(rows.map((r) => [r.slug, r]));
  return STATIC_PAGES.map((def) => {
    const row = map.get(def.slug);
    return {
      ...def,
      exists: !!row,
      title: row?.title ?? def.fallbackTitle,
      updatedAt: row?.updatedAt ?? null,
    };
  });
}
