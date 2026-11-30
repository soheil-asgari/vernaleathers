"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatPrice } from "@/lib/formatPrice";
import { toFa } from "@/lib/toFa";
import { bulkProductAction, updateProductFieldAction } from "./actions";

export interface AdminProductRow {
  id: string;
  name: string;
  slug: string;
  sku: string;
  price: number;
  compareAtPrice: number | null;
  isActive: boolean;
  isFeatured: boolean;
  categoryName: string;
  stock: number;
  imageUrl: string | null;
  imageAlt: string;
}

interface Props {
  products: AdminProductRow[];
  total: number;
  page: number;
  perPage: number;
  categories: { id: string; name: string }[];
}

type SortKey = "newest" | "name" | "price-asc" | "price-desc" | "stock-asc" | "stock-desc";

/** Click-to-edit numeric cell; saves on blur/Enter, optimistic UI. */
function EditableCell({
  productId,
  field,
  value,
  format,
}: {
  productId: string;
  field: "price" | "compareAtPrice";
  value: number | null;
  format: (n: number) => string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [display, setDisplay] = useState(value);
  const router = useRouter();

  const save = async () => {
    setEditing(false);
    const cleaned = draft.replace(/[^\d]/g, "");
    if (!cleaned) return;
    const n = parseInt(cleaned, 10);
    if (n === display) return;
    const prev = display;
    setDisplay(n); // optimistic
    const res = await updateProductFieldAction(productId, field, n);
    if (!res.ok) {
      setDisplay(prev);
      toast.show(res.error ?? "ذخیره ناموفق بود.", "error");
    } else {
      toast.show("ذخیره شد.", "success");
      router.refresh();
    }
  };

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") save();
          if (e.key === "Escape") setEditing(false);
        }}
        inputMode="numeric"
        dir="ltr"
        aria-label="ویرایش مقدار"
        className="w-32 rounded border border-gold bg-background px-2 py-1 text-sm text-foreground focus:outline-none"
      />
    );
  }

  return (
    <button
      onClick={() => {
        setDraft(display !== null ? String(display) : "");
        setEditing(true);
      }}
      className="cursor-text rounded px-1 py-0.5 text-foreground hover:bg-elevated hover:text-gold"
      title="برای ویرایش کلیک کنید"
    >
      {display !== null ? format(display) : "—"}
    </button>
  );
}

export function ProductsTable({ products, total, page, perPage, categories }: Props) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, startTransition] = useTransition();
  const [bulkOpen, setBulkOpen] = useState(false);

  const sortKey = useMemo(() => {
    const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
    return (params.get("sort") as SortKey) || "newest";
  }, []);

  const toggle = (id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  const allSelected = products.length > 0 && products.every((p) => selected.has(p.id));

  const runBulk = (action: Parameters<typeof bulkProductAction>[1], options?: Parameters<typeof bulkProductAction>[2]) => {
    startTransition(async () => {
      const res = await bulkProductAction([...selected], action, options);
      if (!res.ok) {
        toast.show(res.error ?? "عملیات ناموفق بود.", "error");
        return;
      }
      toast.show("عملیات انجام شد.", "success");
      setSelected(new Set());
      setBulkOpen(false);
      router.refresh();
    });
  };

  if (products.length === 0) {
    return (
      <EmptyState
        title="محصولی یافت نشد"
        description="محصول جدیدی اضافه کنید یا فیلترها را تغییر دهید."
        icon={<Link href="/admin/products/new" className="text-gold underline">افزودن محصول</Link>}
      />
    );
  }

  return (
    <div className="space-y-4">
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/40 bg-gold/5 p-3 text-sm">
          <span className="text-gold">{toFa(selected.size)} محصول انتخاب شده</span>
          <button onClick={() => runBulk("activate")} disabled={pending} className="rounded-lg border border-elevated px-3 py-1.5 hover:border-gold">فعال‌سازی</button>
          <button onClick={() => runBulk("deactivate")} disabled={pending} className="rounded-lg border border-elevated px-3 py-1.5 hover:border-gold">غیرفعال‌سازی</button>
          <select
            aria-label="تغییر دسته‌بندی گروهی"
            defaultValue=""
            disabled={pending}
            onChange={(e) => e.target.value && runBulk("change-category", { categoryId: e.target.value })}
            className="h-8 rounded-lg border border-elevated bg-background px-2 text-foreground"
          >
            <option value="">تغییر دسته‌بندی…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            onClick={() => {
              const pct = prompt("درصد تغییر قیمت (مثلاً ۱۰ یا -۵):");
              if (pct !== null && pct !== "") runBulk("price-percent", { percent: Number(pct.replace(/[^\d.-]/g, "")) });
            }}
            disabled={pending}
            className="rounded-lg border border-elevated px-3 py-1.5 hover:border-gold"
          >
            تغییر قیمت درصدی
          </button>
          <button
            onClick={() => {
              const amt = prompt("مبلغ تغییر قیمت به تومان (مثلاً ۵۰۰۰۰ یا -۱۰۰۰۰):");
              if (amt !== null && amt !== "") runBulk("price-fixed", { amount: Number(amt.replace(/[^\d.-]/g, "")) });
            }}
            disabled={pending}
            className="rounded-lg border border-elevated px-3 py-1.5 hover:border-gold"
          >
            تغییر قیمت مبلغ ثابت
          </button>
          <button
            onClick={() => {
              if (confirm(`${toFa(selected.size)} محصول حذف شود؟ این عمل قابل بازگشت نیست.`)) runBulk("delete");
            }}
            disabled={pending}
            className="rounded-lg border border-red-500/50 px-3 py-1.5 text-red-400 hover:bg-red-500/10"
          >
            حذف
          </button>
          <button onClick={() => setSelected(new Set())} className="text-muted underline">لغو انتخاب</button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-elevated bg-surface">
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="text-xs text-muted">
              <th className="p-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(products.map((p) => p.id)))}
                  aria-label="انتخاب همه"
                  className="accent-[#C9A24B]"
                />
              </th>
              <th className="p-3 text-right font-medium">محصول</th>
              <th className="p-3 text-right font-medium">دسته</th>
              <th className="p-3 text-right font-medium">قیمت</th>
              <th className="p-3 text-right font-medium">قیمت قبل</th>
              <th className="p-3 text-right font-medium">موجودی</th>
              <th className="p-3 text-right font-medium">وضعیت</th>
              <th className="p-3 text-right font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} className="border-t border-elevated hover:bg-elevated/30">
                <td className="p-3">
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`انتخاب ${p.name}`} className="accent-[#C9A24B]" />
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <ProductImage src={p.imageUrl} alt={p.imageAlt || p.name} className="h-12 w-12 rounded-lg" />
                    <div>
                      <div className="text-foreground">{p.name}</div>
                      <div className="text-xs text-muted" dir="ltr">{p.sku}</div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-muted">{p.categoryName}</td>
                <td className="p-3"><EditableCell productId={p.id} field="price" value={p.price} format={(n) => formatPrice(n)} /></td>
                <td className="p-3"><EditableCell productId={p.id} field="compareAtPrice" value={p.compareAtPrice} format={(n) => formatPrice(n)} /></td>
                <td className="p-3 text-foreground">{toFa(p.stock)}</td>
                <td className="p-3">
                  {p.isActive ? (
                    <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-400">فعال</span>
                  ) : (
                    <span className="rounded-full bg-red-500/10 px-2.5 py-1 text-xs text-red-400">غیرفعال</span>
                  )}
                  {p.isFeatured && <span className="mr-2 rounded-full bg-gold/10 px-2.5 py-1 text-xs text-gold">ویژه</span>}
                </td>
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="text-gold hover:underline">ویرایش</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / perPage))}
        onPageChangeHref={(p) => {
          const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
          params.set("page", String(p));
          return `/admin/products?${params.toString()}`;
        }}
      />
      <span className="hidden">{sortKey}</span>
    </div>
  );
}
