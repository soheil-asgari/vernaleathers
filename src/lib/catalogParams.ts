import { toLatinDigits } from "./search";
import { PER_PAGE, PRICE_MAX, PRICE_MIN, type SortKey, SORT_LABELS } from "./catalogShared";

export interface CatalogParams {
  q?: string;
  min?: number;
  max?: number;
  colors?: string[];
  materials?: string[];
  stock?: "1";
  sort?: SortKey;
  page?: number;
}

const SORT_KEYS = new Set(Object.keys(SORT_LABELS));

/** Parse URL search params into typed catalog filters. */
export function parseCatalogParams(sp: URLSearchParams): CatalogParams {
  const sortRaw = sp.get("sort") ?? undefined;
  const minRaw = toLatinDigits(sp.get("min") ?? "");
  const maxRaw = toLatinDigits(sp.get("max") ?? "");
  const pageRaw = toLatinDigits(sp.get("page") ?? "");
  return {
    q: sp.get("q")?.trim() || undefined,
    min: minRaw ? Math.max(PRICE_MIN, Number(minRaw) || 0) : undefined,
    max: maxRaw ? Math.min(PRICE_MAX, Number(maxRaw) || PRICE_MAX) : undefined,
    colors: sp.get("colors")?.split(",").filter(Boolean),
    materials: sp.get("materials")?.split(",").filter(Boolean),
    stock: sp.get("stock") === "1" ? "1" : undefined,
    sort: sortRaw && SORT_KEYS.has(sortRaw) ? (sortRaw as SortKey) : "newest",
    page: pageRaw ? Math.max(1, Number(pageRaw) || 1) : 1,
  };
}

/** Build a shareable query string from filters, preserving other keys. */
export function buildCatalogQuery(
  current: URLSearchParams,
  patch: Partial<CatalogParams> & { page?: number }
): string {
  const sp = new URLSearchParams(current.toString());
  const setOrDelete = (key: string, value?: string | number) => {
    if (value === undefined || value === null || value === "" || value === 0) sp.delete(key);
    else sp.set(key, String(value));
  };

  setOrDelete("q", patch.q);
  setOrDelete("min", patch.min);
  setOrDelete("max", patch.max);
  setOrDelete("colors", patch.colors?.length ? patch.colors.join(",") : undefined);
  setOrDelete("materials", patch.materials?.length ? patch.materials.join(",") : undefined);
  setOrDelete("stock", patch.stock);
  setOrDelete("sort", patch.sort);
  setOrDelete("page", patch.page && patch.page > 1 ? patch.page : undefined);

  return sp.toString();
}

export { PER_PAGE, PRICE_MAX, PRICE_MIN };
