import { prisma } from "./prisma";

/** Category tree with children, for nav mega menu. */
export async function getCategoryTree() {
  const parents = await prisma.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    include: {
      children: { orderBy: { sortOrder: "asc" }, select: { name: true, slug: true } },
    },
  });
  return parents.map((p) => ({
    name: p.name,
    slug: p.slug,
    children: p.children,
  }));
}

export async function getFeaturedProducts(limit = 8) {
  return prisma.product.findMany({
    where: { isFeatured: true, isActive: true },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      // ProductCard's quick-add needs variants to determine stock availability.
      variants: { select: { id: true, color: true, stock: true, priceOverride: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function getNewArrivals(limit = 8) {
  return prisma.product.findMany({
    where: { isActive: true },
    include: {
      category: { select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      // ProductCard's quick-add needs variants to determine stock availability.
      variants: { select: { id: true, color: true, stock: true, priceOverride: true } },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export type StoreProduct = AsyncReturnType<typeof getFeaturedProducts>[number];

type AsyncReturnType<T extends (...args: never[]) => Promise<unknown>> =
  T extends (...args: never[]) => Promise<infer R> ? R : never;
