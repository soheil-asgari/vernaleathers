"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/ui/Toast";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { ProductImage } from "@/components/ui/ProductImage";
import { Spinner } from "@/components/ui/Spinner";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { slugifyFa } from "@/lib/textClient";
import { toFa } from "@/lib/toFa";
import { alert } from "@/components/ui/Alert";
import { saveProductAction, uploadProductImagesAction, deleteProductImageByUrlAction, type ProductEditorData } from "./actions";

interface Props {
  initial: ProductEditorData;
  categories: { id: string; name: string }[];
  isNew: boolean;
}

export function ProductEditor({ initial, categories, isNew }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState<ProductEditorData>(initial);
  const [dragOver, setDragOver] = useState(false);

  const set = <K extends keyof ProductEditorData>(key: K, v: ProductEditorData[K]) =>
    setForm((f) => ({ ...f, [key]: v }));

  const save = () => {
    setSaving(true);
    startTransition(async () => {
      const res = await saveProductAction(form);
      setSaving(false);
      if (!res.ok) {
        await alert.error("ذخیره نشد.", res.error ?? "خطایی رخ داد. دوباره تلاش کنید.");
        return;
      }
      await alert.success(
        isNew ? "محصول اضافه شد." : "تغییرات ذخیره شد.",
        isNew ? "محصول جدید با موفقیت ثبت شد." : undefined
      );
      if (isNew && res.productId) {
        router.push(`/admin/products/${res.productId}`);
      } else {
        router.refresh();
      }
    });
  };

  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    const fd = new FormData();
    Array.from(files).slice(0, 10).forEach((f) => fd.append("files", f));
    const res = await uploadProductImagesAction(fd);
    setUploading(false);
    if (!res.ok || !res.urls) {
      await alert.error("آپلود تصویر ناموفق بود.", res.error ?? "خطایی رخ داد. دوباره تلاش کنید.");
      return;
    }
    setForm((f) => ({
      ...f,
      images: [...f.images, ...res.urls!.map((url) => ({ url, alt: f.name }))],
    }));
    await alert.success("تصاویر آپلود شد.", `${res.urls.length} تصویر با موفقیت بارگذاری شد.`);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setForm((f) => {
      const imgs = [...f.images];
      const target = idx + dir;
      if (target < 0 || target >= imgs.length) return f;
      [imgs[idx], imgs[target]] = [imgs[target], imgs[idx]];
      return { ...f, images: imgs };
    });
  };

  const dragImage = useRef<number | null>(null);
  const reorderImage = (from: number, to: number) => {
    if (from === to) return;
    setForm((f) => {
      const imgs = [...f.images];
      const [moved] = imgs.splice(from, 1);
      imgs.splice(to, 0, moved);
      return { ...f, images: imgs };
    });
  };

  const variantsTotal = form.variants.reduce((s, v) => s + (Number.isInteger(v.stock) ? v.stock : 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl text-gold-light">{isNew ? "محصول جدید" : `ویرایش: ${initial.name}`}</h1>
        <div className="flex items-center gap-3">
          {!isNew && form.slug && (
            <Link href={`/${form.slug}`} target="_blank" rel="noopener" className="text-sm text-gold underline">
              پیش‌نمایش در فروشگاه ↗
            </Link>
          )}
          <Button onClick={save} disabled={saving || pending}>
            {saving ? "در حال ذخیره…" : "ذخیره محصول"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* Main column */}
        <div className="space-y-6">
          <section className="space-y-4 rounded-xl border border-elevated bg-surface p-5" aria-label="اطلاعات اصلی">
            <h2 className="text-sm font-bold text-foreground">اطلاعات اصلی</h2>
            <Input label="نام محصول" value={form.name} onChange={(e) => set("name", e.target.value)} required />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="کد محصول (SKU)" value={form.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} dir="ltr" required />
              <Input label="اسلاگ (خودکار اگر خالی)" value={form.slug} onChange={(e) => set("slug", slugifyFa(e.target.value))} dir="ltr" />
            </div>
            <Input label="توضیح کوتاه" value={form.shortDescription} onChange={(e) => set("shortDescription", e.target.value)} required />
            <RichTextEditor value={form.descriptionHtml} onChange={(html) => set("descriptionHtml", html)} />
          </section>

          <section className="space-y-4 rounded-xl border border-elevated bg-surface p-5" aria-label="تصاویر محصول">
            <h2 className="text-sm font-bold text-foreground">تصاویر</h2>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                uploadFiles(e.dataTransfer.files);
              }}
              className={`rounded-lg border-2 border-dashed p-6 text-center text-sm ${dragOver ? "border-gold text-gold" : "border-elevated text-muted"}`}
              role="region"
              aria-label="آپلود تصویر با کشیدن و رها کردن"
            >
              تصاویر را اینجا بکشید یا
              <label className="mx-1 cursor-pointer text-gold underline">
                انتخاب کنید
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} aria-label="انتخاب فایل تصویر" />
              </label>
              {uploading && <span className="mr-2"><Spinner label="آپلود…" /></span>}
            </div>
            <ul className="space-y-2" aria-label="فهرست تصاویر">
              {form.images.map((img, i) => (
                <li
                  key={img.url}
                  draggable
                  onDragStart={() => {
                    dragImage.current = i;
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragImage.current !== null) reorderImage(dragImage.current, i);
                    dragImage.current = null;
                  }}
                  className="flex items-center gap-3 rounded-lg border border-elevated p-2"
                >
                  <span
                    aria-label={`ترتیب تصویر ${i + 1}`}
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${i === 0 ? "bg-gold text-background" : "bg-elevated text-muted"}`}
                  >
                    {toFa(i + 1)}
                  </span>
                  <ProductImage src={img.url} alt={img.alt} width={56} height={56} className="h-14 w-14" />
                  {i === 0 && <span className="rounded-full bg-gold/10 px-2 py-0.5 text-xs text-gold">اصلی</span>}
                  <input
                    value={img.alt}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        images: f.images.map((im, j) => (j === i ? { ...im, alt: e.target.value } : im)),
                      }))
                    }
                    placeholder="متن جایگزین (alt)"
                    aria-label={`متن جایگزین تصویر ${i + 1}`}
                    className="h-9 flex-1 rounded border border-elevated bg-background px-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                  <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0} className="text-muted disabled:opacity-30" aria-label="انتقال به قبل">→</button>
                  <button type="button" onClick={() => moveImage(i, 1)} disabled={i === form.images.length - 1} className="text-muted disabled:opacity-30" aria-label="انتقال به بعد">←</button>
                  <span className="text-muted" aria-hidden title="برای تغییر ترتیب بکشید">⋮⋮</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteProductImageByUrlAction(form.id, img.url);
                      setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }));
                    }}
                    className="text-red-400"
                    aria-label="حذف تصویر"
                  >
                    حذف
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">تصویر شماره ۱ اصلی است. برای تغییر ترتیب، تصاویر را با موس بکشید و رها کنید.</p>
          </section>

          <section className="space-y-4 rounded-xl border border-elevated bg-surface p-5" aria-label="متغیرها">
            <h2 className="flex items-center justify-between text-sm font-bold text-foreground">
              متغیرها (رنگ / موجودی)
              <span className="text-xs text-muted">موجودی کل: {variantsTotal}</span>
            </h2>
            {form.variants.map((v, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_80px_auto] items-end gap-2">
                <Input label="رنگ" value={v.color} onChange={(e) => setForm((f) => ({ ...f, variants: f.variants.map((vv, j) => (j === i ? { ...vv, color: e.target.value } : vv)) }))} />
                <Input label="کد متغیر" value={v.sku} dir="ltr" onChange={(e) => setForm((f) => ({ ...f, variants: f.variants.map((vv, j) => (j === i ? { ...vv, sku: e.target.value.toUpperCase() } : vv)) }))} />
                <Input label="موجودی" value={String(v.stock)} inputMode="numeric" onChange={(e) => setForm((f) => ({ ...f, variants: f.variants.map((vv, j) => (j === i ? { ...vv, stock: parseInt(e.target.value.replace(/[^\d]/g, "")) || 0 } : vv)) }))} />
                <button type="button" onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((_, j) => j !== i) }))} className="mb-1 text-sm text-red-400" aria-label={`حذف متغیر ${i + 1}`}>
                  حذف
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, variants: [...f.variants, { color: "", sku: "", stock: 0 }] }))}
              className="rounded-lg border border-gold px-4 py-2 text-sm text-gold hover:bg-gold hover:text-background"
            >
              افزودن متغیر
            </button>
          </section>

          <section className="space-y-4 rounded-xl border border-elevated bg-surface p-5" aria-label="فیلدهای سئو">
            <h2 className="text-sm font-bold text-foreground">سئو</h2>
            <Input label="عنوان سئو" value={form.seoTitle ?? ""} onChange={(e) => set("seoTitle", e.target.value)} />
            <Input label="توضیح سئو" value={form.seoDescription ?? ""} onChange={(e) => set("seoDescription", e.target.value)} />
          </section>
        </div>

        {/* Sidebar */}
        <aside className="h-fit space-y-6 rounded-xl border border-elevated bg-surface p-5" aria-label="مشخصات">
          <h2 className="text-sm font-bold text-foreground">مشخصات</h2>
          <Input label="قیمت (تومان)" value={String(form.price)} inputMode="numeric" onChange={(e) => set("price", parseInt(e.target.value.replace(/[^\d]/g, "")) || 0)} required />
          <Input
            label="قیمت قبل از تخفیف (تومان)"
            value={form.compareAtPrice != null ? String(form.compareAtPrice) : ""}
            inputMode="numeric"
            onChange={(e) => {
              const n = parseInt(e.target.value.replace(/[^\d]/g, ""));
              set("compareAtPrice", Number.isNaN(n) ? null : n);
            }}
          />
          <div className="space-y-1">
            <label htmlFor="gender" className="text-sm text-muted">جنسیت</label>
            <select id="gender" value={form.gender} onChange={(e) => set("gender", e.target.value)} className="h-10 w-full rounded-lg border border-elevated bg-background px-2 text-sm text-foreground focus:border-gold focus:outline-none">
              <option value="MEN">مردانه</option>
              <option value="WOMEN">زنانه</option>
              <option value="UNISEX">یونیسکس</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="category" className="text-sm text-muted">دسته‌بندی</label>
            <select id="category" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)} className="h-10 w-full rounded-lg border border-elevated bg-background px-2 text-sm text-foreground focus:border-gold focus:outline-none">
              <option value="">انتخاب کنید…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <Input label="جنس" value={form.material} onChange={(e) => set("material", e.target.value)} required />
          <Input label="رنگ" value={form.color} onChange={(e) => set("color", e.target.value)} required />
          <Input label="ابعاد" value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} required />
          <Input
            label="وزن (گرم)"
            value={form.weight != null ? String(form.weight) : ""}
            inputMode="numeric"
            onChange={(e) => {
              const n = parseInt(e.target.value.replace(/[^\d]/g, ""));
              set("weight", Number.isNaN(n) ? null : n);
            }}
          />
          <div className="flex gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="accent-[#C9A24B]" />
              فعال
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} className="accent-[#C9A24B]" />
              ویژه
            </label>
          </div>
        </aside>
      </div>
    </div>
  );
}
