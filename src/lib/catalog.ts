import { prisma } from "./prisma";
import { normalizeFa, searchTokens } from "./search";

export const PER_PAGE = 12;
export const PRICE_MIN = 0;
export const PRICE_MAX = 20_000_000;

export type SortKey = "newest" | "cheapest" | "expensive" | "bestselling" | "popular";

export const SORT_LABELS: Record<SortKey, string> = {
  newest: "جدیدترین",
  cheapest: "ارزان‌ترین",
  expensive: "گران‌ترین",
  bestselling: "پرفروش‌ترین",
  popular: "محبوب‌ترین",
};

export interface CatalogFilters {
  categorySlug?: string; // slug of a parent or child category
  gender?: "MEN" | "WOMEN" | "UNISEX";
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  colors?: string[];
  materials?: string[];
  inStock?: boolean;
  sort?: SortKey;
  page?: number;
}

export interface CatalogResult {
  products: CatalogProduct[];
  total: number;
  page: number;
  totalPages: number;
}

export type CatalogProduct = {
  id: string;
  slug: string;
  name: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  shortDescription: string;
  color: string;
  material: string;
  category: { name: string; slug: string };
  images: { url: string; alt: string }[];
  /** Optional: home-page queries omit variants; quick add falls back to base price. */
  variants?: { id: string; color: string; stock: number; priceOverride: number | null }[];
};

import type { Prisma } from "@prisma/client";

function buildWhere(f: CatalogFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = { isActive: true };

  if (f.gender) where.gender = { in: [f.gender, "UNISEX"] };

  if (f.categorySlug) {
    // Match either the category itself or any of its children.
    where.OR = [
      { category: { slug: f.categorySlug } },
      { category: { parent: { slug: f.categorySlug } } },
    ];
  }

  const tokens = f.q ? searchTokens(f.q) : [];
  if (tokens.length > 0) {
    // Persian-tolerant matching is applied in-memory after fetch when needed;
    // here we cast a wide net with contains filters on name/sku/category.
    const nameOr = tokens.map((t) => ({ name: { contains: t } }));
    where.OR = [
      ...(where.OR ?? []),
      ...nameOr,
      { sku: { contains: f.q!.trim() } },
      { category: { name: { contains: f.q!.trim() } } },
    ];
  }

  if (f.minPrice !== undefined || f.maxPrice !== undefined) {
    where.price = {
      ...(f.minPrice !== undefined ? { gte: f.minPrice } : {}),
      ...(f.maxPrice !== undefined ? { lte: f.maxPrice } : {}),
    };
  }

  if (f.colors?.length) where.color = { in: f.colors };
  if (f.materials?.length) where.material = { in: f.materials };

  if (f.inStock) {
    where.variants = { some: { stock: { gt: 0 } } };
  }

  return where;
}

type ProductOrderBy = Prisma.ProductOrderByWithRelationInput | Prisma.ProductOrderByWithRelationInput[];

function orderBy(sort: SortKey | undefined): ProductOrderBy {
  switch (sort) {
    case "cheapest":
      return { price: "asc" };
    case "expensive":
      return { price: "desc" };
    case "bestselling":
      // No sales aggregation yet; approximate by featured flag then newest.
      return [{ isFeatured: "desc" }, { createdAt: "desc" }];
    case "popular":
    case "newest":
    default:
      return { createdAt: "desc" };
  }
}

/**
 * Full catalog query. For `q` searches, results are re-filtered in memory
 * with normalizeFa so Arabic/Persian look-alikes and digits match.
 */
export async function getCatalog(f: CatalogFilters): Promise<CatalogResult> {
  const page = Math.max(1, f.page ?? 1);
  const where = buildWhere(f);

  // Wide fetch for search: contains may miss normalized variants, so for
  // searches we fetch a bounded set and filter in memory.
  if (f.q) {
    const all = await prisma.product.findMany({
      where: { ...where, OR: undefined },
      include: productInclude,
      orderBy: orderBy(f.sort),
      take: 500,
    });
    const filtered = filterByQuery(all, f.q!);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
    const start = (page - 1) * PER_PAGE;
    return {
      products: filtered.slice(start, start + PER_PAGE),
      total,
      page,
      totalPages,
    };
  }

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: productInclude,
      orderBy: orderBy(f.sort),
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / PER_PAGE)),
  };
}

export const productInclude = {
  category: { select: { name: true, slug: true } },
  images: { orderBy: { sortOrder: "asc" as const }, take: 1 },
  variants: { select: { id: true, color: true, stock: true, priceOverride: true } },
} as const;

function filterByQuery<T extends { name: string; sku: string; category: { name: string } }>(
  products: T[],
  q: string
): T[] {
  const tokens = searchTokens(q);
  if (tokens.length === 0) return products;
  return products.filter((p) => {
    const haystack = normalizeFa(`${p.name} ${p.sku} ${p.category.name}`);
    return tokens.every((t) => haystack.includes(t));
  });
}

/** Distinct filter facet values for the sidebar. */
export async function getFacets() {
  const [colors, materials, categories] = await Promise.all([
    prisma.product.findMany({
      where: { isActive: true },
      select: { color: true },
      distinct: ["color"],
      orderBy: { color: "asc" },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      select: { material: true },
      distinct: ["material"],
      orderBy: { material: "asc" },
    }),
    prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
      select: { name: true, slug: true, parentId: true },
    }),
  ]);
  return {
    colors: colors.map((c) => c.color),
    materials: materials.map((m) => m.material),
    categories,
  };
}

/** Single product by slug for the detail page. */
export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      category: {
        select: { name: true, slug: true, parent: { select: { name: true, slug: true } } },
      },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { color: "asc" } },
    },
  });
}

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;

export async function getRelatedProducts(categoryId: string, excludeId: string, limit = 4) {
  return prisma.product.findMany({
    where: { categoryId, isActive: true, id: { not: excludeId } },
    include: productInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getSearchSuggestions(q: string, limit = 6) {
  const tokens = searchTokens(q);
  if (tokens.length === 0) return [];
  const candidates = await prisma.product.findMany({
    where: {
      isActive: true,
      OR: [
        ...tokens.map((t) => ({ name: { contains: t } })),
        { sku: { contains: q.trim() } },
      ],
    },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
    },
    take: 30,
    orderBy: { createdAt: "desc" },
  });
  const norm = normalizeFa(q);
  return candidates
    .filter(
      (p) =>
        normalizeFa(p.name).includes(norm) ||
        normalizeFa(p.sku).includes(norm) ||
        normalizeFa(p.category.name).includes(norm)
    )
    .slice(0, limit);
}
