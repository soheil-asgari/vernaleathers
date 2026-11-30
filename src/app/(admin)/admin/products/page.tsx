import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { toFa } from "@/lib/toFa";
import { ProductsTable, type AdminProductRow } from "./ProductsTable";

export const metadata = { title: "محصولات" };
const PER_PAGE = 20;

const SORTS: Record<string, object> = {
  newest: { createdAt: "desc" as const },
  name: { name: "asc" as const },
  "price-asc": { price: "asc" as const },
  "price-desc": { price: "desc" as const },
};

interface Props {
  searchParams: {
    q?: string;
    page?: string;
    status?: string;
    gender?: string;
    category?: string;
    sort?: string;
    stock?: string;
  };
}

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireAdmin();
  const page = Math.max(1, Number(searchParams.page ?? 1));

  const where: Record<string, unknown> = {};
  if (searchParams.q) {
    const q = searchParams.q.trim();
    where.OR = [{ name: { contains: q } }, { sku: { contains: q.toUpperCase() } }, { slug: { contains: q } }];
  }
  if (searchParams.status === "active") where.isActive = true;
  if (searchParams.status === "inactive") where.isActive = false;
  if (searchParams.gender) where.gender = searchParams.gender;
  if (searchParams.category) where.categoryId = searchParams.category;
  if (searchParams.stock === "out") where.variants = { every: { stock: 0 } };
  if (searchParams.stock === "low") where.variants = { some: { stock: { gt: 0, lte: 5 } } };

  const orderBy = SORTS[searchParams.sort ?? "newest"] ?? SORTS.newest;

  const [products, total, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: {
        id: true,
        name: true,
        slug: true,
        sku: true,
        price: true,
        compareAtPrice: true,
        isActive: true,
        isFeatured: true,
        category: { select: { id: true, name: true } },
        images: { take: 1, orderBy: { sortOrder: "asc" }, select: { url: true, alt: true } },
        variants: { select: { stock: true } },
      },
    }),
    prisma.product.count({ where }),
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const rows: AdminProductRow[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    categoryName: p.category.name,
    stock: p.variants.reduce((s, v) => s + v.stock, 0),
    imageUrl: p.images[0]?.url ?? null,
    imageAlt: p.images[0]?.alt ?? p.name,
  }));

  const qs = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { ...searchParams, ...patch };
    Object.entries(merged).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    return `/admin/products?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">محصولات ({toFa(total)})</h1>
        <div className="flex gap-2">
          <Link href="/admin/products/new" className="rounded-lg bg-gold px-4 py-2 text-sm font-medium text-background hover:bg-gold-light">
            محصول جدید
          </Link>
          <Link href="/admin/import" className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold hover:text-background">
            ورود اطلاعات از اکسل
          </Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-xl border border-elevated bg-surface p-4" role="search" aria-label="فیلتر محصولات">
        <div className="space-y-1">
          <label htmlFor="q" className="text-xs text-muted">جستجو</label>
          <input
            id="q"
            type="search"
            name="q"
            defaultValue={searchParams.q}
            placeholder="نام یا کد محصول…"
            className="h-10 w-64 rounded-lg border border-elevated bg-background px-3 text-sm text-foreground placeholder:text-muted focus:border-gold focus:outline-none"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="status" className="text-xs text-muted">وضعیت</label>
          <select id="status" name="status" defaultValue={searchParams.status ?? ""} className="h-10 rounded-lg border border-elevated bg-background px-2 text-sm text-foreground">
            <option value="">همه</option>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="gender" className="text-xs text-muted">جنسیت</label>
          <select id="gender" name="gender" defaultValue={searchParams.gender ?? ""} className="h-10 rounded-lg border border-elevated bg-background px-2 text-sm text-foreground">
            <option value="">همه</option>
            <option value="MEN">مردانه</option>
            <option value="WOMEN">زنانه</option>
            <option value="UNISEX">یونیسکس</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="category" className="text-xs text-muted">دسته‌بندی</label>
          <select id="category" name="category" defaultValue={searchParams.category ?? ""} className="h-10 max-w-48 rounded-lg border border-elevated bg-background px-2 text-sm text-foreground">
            <option value="">همه</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="stock" className="text-xs text-muted">موجودی</label>
          <select id="stock" name="stock" defaultValue={searchParams.stock ?? ""} className="h-10 rounded-lg border border-elevated bg-background px-2 text-sm text-foreground">
            <option value="">همه</option>
            <option value="out">ناموجود</option>
            <option value="low">کمتر از ۵</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="sort" className="text-xs text-muted">ترتیب</label>
          <select id="sort" name="sort" defaultValue={searchParams.sort ?? "newest"} className="h-10 rounded-lg border border-elevated bg-background px-2 text-sm text-foreground">
            <option value="newest">جدیدترین</option>
            <option value="name">نام</option>
            <option value="price-asc">ارزان‌ترین</option>
            <option value="price-desc">گران‌ترین</option>
          </select>
        </div>
        <button type="submit" className="h-10 rounded-lg bg-gold px-4 text-sm font-medium text-background hover:bg-gold-light">
          اعمال فیلتر
        </button>
        <Link href={qs({})} className="h-10 leading-10 text-sm text-muted underline">حذف فیلترها</Link>
      </form>

      <ProductsTable products={rows} total={total} page={page} perPage={PER_PAGE} categories={categories} />
    </div>
  );
}
