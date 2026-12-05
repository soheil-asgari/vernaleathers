"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { PRICE_MAX, PRICE_MIN, buildCatalogQuery } from "@/lib/catalogParams";
import { runCatalogNav } from "@/lib/catalogPending";

export interface Facets {
  colors: string[];
  materials: string[];
  categories: { name: string; slug: string; parentId: string | null }[];
}

interface FilterPanelProps {
  facets: Facets;
  onClose?: () => void;
}

function FilterBody({ facets, onClose }: FilterPanelProps) {
  const router = useRouter();
  const sp = useSearchParams();
  const [, startTransition] = useTransition();

  const selectedColors = sp.get("colors")?.split(",").filter(Boolean) ?? [];
  const selectedMaterials = sp.get("materials")?.split(",").filter(Boolean) ?? [];
  const inStock = sp.get("stock") === "1";

  const [min, setMin] = useState(() => Number(sp.get("min") ?? PRICE_MIN));
  const [max, setMax] = useState(() => Number(sp.get("max") ?? PRICE_MAX));

  useEffect(() => {
    setMin(Number(sp.get("min") ?? PRICE_MIN));
    setMax(Number(sp.get("max") ?? PRICE_MAX));
  }, [sp]);

  const apply = useCallback(
    (patch: Record<string, string | undefined>) => {
      const qs = buildCatalogQuery(new URLSearchParams(sp.toString()), {
        ...patch,
        page: 1,
      } as unknown as Parameters<typeof buildCatalogQuery>[1]);
      // Transition keeps the current grid visible (no blank refresh) while
      // runCatalogNav shows the skeleton overlay over it.
      startTransition(() => {
        void runCatalogNav(() => router.push(qs ? `?${qs}` : "?", { scroll: false }));
      });
      onClose?.();
    },
    [router, sp, onClose]
  );

  const toggleMulti = (key: "colors" | "materials", value: string) => {
    const current = key === "colors" ? selectedColors : selectedMaterials;
    const next = current.includes(value)
      ? current.filter((v) => v !== value)
      : [...current, value];
    // Pass the array — buildCatalogQuery joins it; joining here too would
    // hand it a string and crash on patch[key].join inside the builder.
    apply({ [key]: next } as never);
  };

  return (
    <div className="space-y-6" role="group" aria-label="فیلتر محصولات">
      {/* Price range */}
      <section>
        <h3 className="mb-3 font-bold text-gold-light">محدوده قیمت (تومان)</h3>
        <input
          type="range"
          min={PRICE_MIN}
          max={PRICE_MAX}
          step={100000}
          value={max}
          onChange={(e) => {
            const v = Number(e.target.value);
            setMax(Math.max(v, min + 100000));
          }}
          className="w-full accent-[#C9A24B]"
          aria-label="حداکثر قیمت"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-muted">
          <span>از {formatPrice(min)}</span>
          <span>تا {formatPrice(max)}</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="mt-3 w-full"
          onClick={() =>
            apply({
              min: min > PRICE_MIN ? String(min) : undefined,
              max: max < PRICE_MAX ? String(max) : undefined,
            } as never)
          }
        >
          اعمال قیمت
        </Button>
      </section>

      {/* Category (only sub-categories as links handled by parent pages; show checkbox-less list) */}
      {facets.categories.filter((c) => c.parentId).length > 0 && (
        <section>
          <h3 className="mb-3 font-bold text-gold-light">دسته‌بندی</h3>
          <ul className="flex flex-wrap gap-2">
            {facets.categories
              .filter((c) => c.parentId)
              .map((c) => (
                <li key={c.slug}>
                  <a
                    href={`/category/${c.slug}`}
                    className="inline-block rounded-full border border-elevated bg-surface px-3 py-1.5 text-xs text-foreground/80 transition-colors hover:border-gold hover:text-gold"
                  >
                    {c.name}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Colors */}
      <section>
        <h3 className="mb-3 font-bold text-gold-light">رنگ</h3>
        <ul className="space-y-2">
          {facets.colors.map((color) => (
            <li key={color}>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground/90">
                <input
                  type="checkbox"
                  checked={selectedColors.includes(color)}
                  onChange={() => toggleMulti("colors", color)}
                  className="h-4 w-4 accent-[#C9A24B]"
                />
                {color}
              </label>
            </li>
          ))}
        </ul>
      </section>

      {/* Materials */}
      <section>
        <h3 className="mb-3 font-bold text-gold-light">جنس</h3>
        <ul className="space-y-2">
          {facets.materials.map((material) => (
            <li key={material}>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground/90">
                <input
                  type="checkbox"
                  checked={selectedMaterials.includes(material)}
                  onChange={() => toggleMulti("materials", material)}
                  className="h-4 w-4 accent-[#C9A24B]"
                />
                {material}
              </label>
            </li>
          ))}
        </ul>
      </section>

      {/* Availability */}
      <section>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground/90">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => apply({ stock: e.target.checked ? "1" : undefined } as never)}
            className="h-4 w-4 accent-[#C9A24B]"
          />
          فقط کالاهای موجود
        </label>
      </section>

      {/* Clear all */}
      <button
        onClick={() => {
          startTransition(() => {
            void runCatalogNav(() => router.push("?", { scroll: false }));
          });
          onClose?.();
        }}
        className="flex items-center gap-1 text-sm text-muted hover:text-gold"
      >
        <X size={14} aria-hidden />
        حذف همه فیلترها
      </button>
    </div>
  );
}

/** Desktop sidebar filter. */
export function FilterSidebar({ facets }: { facets: Facets }) {
  return (
    <aside className="hidden w-64 shrink-0 lg:block" aria-label="فیلترها">
      <div className="sticky top-24 rounded-xl border border-elevated bg-surface p-5">
        <h2 className="mb-5 flex items-center gap-2 font-bold text-foreground">
          <SlidersHorizontal size={18} className="text-gold" aria-hidden />
          فیلترها
        </h2>
        <FilterBody facets={facets} />
      </div>
    </aside>
  );
}

/** Mobile bottom-sheet filter trigger. */
export function FilterMobileButton({ facets }: { facets: Facets }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={16} aria-hidden />
        فیلترها
      </Button>
      {open && (
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          title="فیلترها"
          side="left"
          className="w-85"
        >
          <FilterBody facets={facets} onClose={() => setOpen(false)} />
        </Drawer>
      )}
    </div>
  );
}

export function ResultsCount({ total, page, perPage }: { total: number; page: number; perPage: number }) {
  const from = total === 0 ? 0 : (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  return (
    <p className="text-sm text-muted" aria-live="polite">
      نمایش {toFa(from)} تا {toFa(to)} از {toFa(total)} محصول
    </p>
  );
}
