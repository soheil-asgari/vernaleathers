import { Suspense } from "react";
import { CatalogPendingOverlay } from "@/components/catalog/CatalogPendingOverlay";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductCardSkeleton } from "@/components/ui/Skeleton";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterSidebar, FilterMobileButton, ResultsCount } from "@/components/catalog/Filters";
import { SortSelect } from "@/components/catalog/SortSelect";
import { PER_PAGE, getCatalog, getFacets, type CatalogFilters } from "@/lib/catalog";
import type { CatalogParams } from "@/lib/catalogParams";
import { buildCatalogQuery } from "@/lib/catalogParams";

export async function CatalogView({
  basePath,
  params,
  title,
  description,
  categorySlug,
  gender,
}: {
  basePath: string; // e.g. "/products", "/men", "/category/kif-doshi"
  params: CatalogParams;
  title: string;
  description?: string;
  categorySlug?: string;
  gender?: "MEN" | "WOMEN";
}) {
  const filters: CatalogFilters = {
    q: params.q,
    minPrice: params.min,
    maxPrice: params.max,
    colors: params.colors,
    materials: params.materials,
    inStock: params.stock === "1",
    sort: params.sort,
    page: params.page,
    categorySlug,
    gender,
  };
  const [result, facets] = await Promise.all([
    getCatalog(filters),
    getFacets(),
  ]);

  const currentSp = new URLSearchParams();
  if (params.q) currentSp.set("q", params.q);
  if (params.min) currentSp.set("min", String(params.min));
  if (params.max) currentSp.set("max", String(params.max));
  if (params.colors?.length) currentSp.set("colors", params.colors.join(","));
  if (params.materials?.length) currentSp.set("materials", params.materials.join(","));
  if (params.stock) currentSp.set("stock", params.stock);
  if (params.sort) currentSp.set("sort", params.sort);

  const hrefFor = (page: number) => {
    const qs = buildCatalogQuery(new URLSearchParams(currentSp.toString()), { page });
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="container-site py-10">
      <header className="mb-8">
        <h1 className="font-display text-3xl text-gold-light md:text-4xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-sm leading-7 text-muted">{description}</p>}
      </header>

      <div className="flex gap-8">
        <Suspense fallback={null}>
          <FilterSidebar facets={facets} />
        </Suspense>

        <div className="relative min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Suspense fallback={null}>
              <ResultsCount total={result.total} page={result.page} perPage={PER_PAGE} />
            </Suspense>
            <div className="flex items-center gap-3">
              <Suspense fallback={null}>
                <FilterMobileButton facets={facets} />
              </Suspense>
              <Suspense fallback={null}>
                <SortSelect />
              </Suspense>
            </div>
          </div>

          <CatalogPendingOverlay />

          {result.products.length === 0 ? (
            <EmptyState
              title="محصولی یافت نشد"
              description="فیلترها را تغییر دهید یا عبارت جستجوی دیگری امتحان کنید."
            />
          ) : (
            <Suspense
              fallback={
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: PER_PAGE }).map((_, i) => (
                    <ProductCardSkeleton key={i} />
                  ))}
                </div>
              }
            >
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {result.products.map((p, i) => (
                  <ProductCard key={p.id} product={p} priority={i < 4} />
                ))}
              </div>
            </Suspense>
          )}

          <div className="mt-10 flex justify-center">
            <Pagination page={result.page} totalPages={result.totalPages} onPageChangeHref={hrefFor} />
          </div>
        </div>
      </div>
    </div>
  );
}
