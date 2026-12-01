/**
 * Client-safe catalog constants and types. No server imports — this module
 * is bundled into client components (SortSelect, Filters, ProductCard...).
 * Server query functions stay in catalog.ts, which re-exports these.
 */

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
