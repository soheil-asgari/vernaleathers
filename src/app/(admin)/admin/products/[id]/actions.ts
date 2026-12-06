"use server";

import { revalidatePath } from "next/cache";
import { revalidateStorefrontForProductChange } from "@/lib/revalidate";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { getStorage, validateImageFile } from "@/lib/storage";
import { removeProductImageBackground, isValidBgColor } from "@/lib/bgRemove";
import { sanitizeHtml } from "@/lib/sanitize";
import { Gender } from "@/lib/constants";
import { slugify } from "@/lib/text";

export interface ProductEditorData {
  id?: string;
  sku: string;
  name: string;
  slug: string;
  descriptionHtml: string;
  shortDescription: string;
  price: number;
  compareAtPrice?: number | null;
  gender: string;
  categoryId: string;
  material: string;
  color: string;
  dimensions: string;
  weight?: number | null;
  seoTitle?: string;
  seoDescription?: string;
  isActive: boolean;
  isFeatured: boolean;
  variants: { id?: string; color: string; sku: string; stock: number }[];
  images: { id?: string; url: string; alt: string }[];
}

export interface SaveResult {
  ok: boolean;
  error?: string;
  productId?: string;
}

/** Extract the duplicated unique field(s) from a Prisma P2002 error, if any. */
function uniqueTargets(e: unknown): string[] {
  if (typeof e === "object" && e !== null && "code" in e && (e as { code?: string }).code === "P2002") {
    const meta = (e as { meta?: { target?: unknown } }).meta?.target;
    if (Array.isArray(meta)) return meta.map(String);
    if (typeof meta === "string") return [meta];
  }
  return [];
}

function validate(data: ProductEditorData): string | null {
  if (!data.name.trim()) return "نام محصول الزامی است.";
  if (!data.sku.trim()) return "کد محصول (SKU) الزامی است.";
  if (!data.categoryId) return "دسته‌بندی الزامی است.";
  if (!Object.values(Gender).includes(data.gender as Gender)) return "جنسیت نامعتبر است.";
  if (!Number.isInteger(data.price) || data.price <= 0) return "قیمت باید عددی بزرگ‌تر از صفر باشد.";
  if (data.compareAtPrice != null && (!Number.isInteger(data.compareAtPrice) || data.compareAtPrice <= data.price)) {
    return "قیمت قبل باید بزرگ‌تر از قیمت اصلی باشد.";
  }
  if (!data.shortDescription.trim()) return "توضیح کوتاه الزامی است.";
  if (!data.descriptionHtml.trim()) return "توضیحات الزامی است.";
  if (data.variants.length === 0) return "حداقل یک متغیر (رنگ و موجودی) لازم است.";
  const seenVariantSkus = new Set<string>();
  for (const v of data.variants) {
    if (!v.color.trim() || !v.sku.trim()) return "رنگ و کد همه متغیرها الزامی است.";
    if (!Number.isInteger(v.stock) || v.stock < 0) return "موجودی متغیر باید عددی نامنفی باشد.";
    const sku = v.sku.trim().toUpperCase();
    if (sku === data.sku.trim().toUpperCase()) return `کد متغیر «${sku}» با کد محصول یکی است؛ کد متغیر باید متفاوت باشد.`;
    if (seenVariantSkus.has(sku)) return `کد متغیر «${sku}» در این محصول تکراری است.`;
    seenVariantSkus.add(sku);
  }
  return null;
}

/** Create or update a product. Audited; slug auto-generated when blank. */
/** Return `base`, or `base-2`, `base-3`, … until a slug not used by another product. */
async function resolveUniqueSlug(base: string, excludeId?: string): Promise<string> {
  let slug = base;
  for (let i = 2; ; i++) {
    const existing = await prisma.product.findFirst({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
      select: { id: true },
    });
    if (!existing) return slug;
    slug = `${base}-${i}`;
  }
}

/** Create or update a product. Audited; slug auto-generated when blank. */
export async function saveProductAction(data: ProductEditorData): Promise<SaveResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  const err = validate(data);
  if (err) return { ok: false, error: err };

  const description = sanitizeHtml(data.descriptionHtml);
  const slug = await resolveUniqueSlug(
    slugify(data.slug || data.name) || `product-${Date.now().toString(36)}`,
    data.id || undefined
  );

  try {
    let productId: string;
    if (data.id) {
      const before = await prisma.product.findUnique({ where: { id: data.id } });
      if (!before) return { ok: false, error: "محصول یافت نشد." };
      const updated = await prisma.product.update({
        where: { id: data.id },
        data: {
          sku: data.sku.trim().toUpperCase(),
          name: data.name.trim(),
          slug,
          description,
          shortDescription: data.shortDescription.trim(),
          price: data.price,
          compareAtPrice: data.compareAtPrice ?? null,
          gender: data.gender,
          categoryId: data.categoryId,
          material: data.material.trim(),
          color: data.color.trim(),
          dimensions: data.dimensions.trim(),
          weight: data.weight ?? null,
          seoTitle: data.seoTitle?.trim() || null,
          seoDescription: data.seoDescription?.trim() || null,
          isActive: data.isActive,
          isFeatured: data.isFeatured,
        },
      });
      productId = updated.id;
      await audit(admin.id, "UPDATE", "Product", productId, {
        before: { name: before.name, price: before.price, isActive: before.isActive },
        after: { name: data.name, price: data.price, isActive: data.isActive },
      });
    } else {
      const dupSku = await prisma.product.findFirst({ where: { sku: { equals: data.sku.trim().toUpperCase(), mode: "insensitive" } } });
      if (dupSku) return { ok: false, error: "کد محصول تکراری است." };
      const created = await prisma.product.create({
        data: {
          sku: data.sku.trim().toUpperCase(),
          name: data.name.trim(),
          slug,
          description,
          shortDescription: data.shortDescription.trim(),
          price: data.price,
          compareAtPrice: data.compareAtPrice ?? null,
          gender: data.gender,
          categoryId: data.categoryId,
          material: data.material.trim(),
          color: data.color.trim(),
          dimensions: data.dimensions.trim(),
          weight: data.weight ?? null,
          seoTitle: data.seoTitle?.trim() || null,
          seoDescription: data.seoDescription?.trim() || null,
          isActive: data.isActive,
          isFeatured: data.isFeatured,
        },
      });
      productId = created.id;
      await audit(admin.id, "CREATE", "Product", productId, { name: data.name, sku: data.sku });
    }

    // Sync variants: keep existing (by id), create new, delete removed.
    const existingVariants = await prisma.productVariant.findMany({ where: { productId }, select: { id: true } });
    const keepIds = new Set(data.variants.filter((v) => v.id).map((v) => v.id!));
    for (const ev of existingVariants) {
      if (!keepIds.has(ev.id)) await prisma.productVariant.delete({ where: { id: ev.id } });
    }
    for (const v of data.variants) {
      try {
        if (v.id) {
          await prisma.productVariant.update({ where: { id: v.id }, data: { color: v.color, sku: v.sku.toUpperCase(), stock: v.stock } });
        } else {
          await prisma.productVariant.create({ data: { productId, color: v.color, sku: v.sku.toUpperCase(), stock: v.stock } });
        }
      } catch (ve) {
        const t = uniqueTargets(ve);
        if (t.some((x) => x.toLowerCase().includes("sku"))) {
          return { ok: false, error: `کد متغیر «${v.sku.toUpperCase()}» قبلاً برای محصول دیگری ثبت شده است.` };
        }
        throw ve;
      }
    }

    // Sync images (url list in order → sortOrder).
    const existingImages = await prisma.productImage.findMany({ where: { productId }, select: { id: true, url: true } });
    const keepUrls = new Set(data.images.map((i) => i.url));
    for (const img of existingImages) {
      if (!keepUrls.has(img.url)) await prisma.productImage.delete({ where: { id: img.id } });
    }
    for (let i = 0; i < data.images.length; i++) {
      const img = data.images[i];
      const existing = existingImages.find((e) => e.url === img.url);
      if (existing) {
        await prisma.productImage.update({ where: { id: existing.id }, data: { alt: img.alt || data.name, sortOrder: i } });
      } else {
        await prisma.productImage.create({ data: { productId, url: img.url, alt: img.alt || data.name, sortOrder: i } });
      }
    }

    revalidatePath("/admin/products");
    revalidateStorefrontForProductChange(slug);
    return { ok: true, productId };
  } catch (e) {
    const t = uniqueTargets(e);
    if (t.some((x) => x.toLowerCase().includes("sku"))) return { ok: false, error: "کد محصول تکراری است." };
    if (t.some((x) => x.toLowerCase().includes("slug"))) return { ok: false, error: "اسلاگ تکراری است." };
    return { ok: false, error: "ذخیره محصول ناموفق بود." };
  }
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

/** Best-effort removal of an image object from storage when dropped in the editor. */
export async function deleteProductImageByUrlAction(
  productId: string | undefined,
  url: string
): Promise<ActionResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (productId) {
    await prisma.productImage.deleteMany({ where: { productId, url } });
  }
  if (url.startsWith("/uploads/")) {
    const { getStorage } = await import("@/lib/storage");
    await getStorage().remove(url);
  }
  revalidatePath("/admin/products");
  return { ok: true };
}

export interface UploadResult {
  ok: boolean;
  error?: string;
  urls?: string[];
}

/** Upload product images via the storage abstraction. */
export async function uploadProductImagesAction(formData: FormData): Promise<UploadResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const files = formData.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return { ok: false, error: "فایلی انتخاب نشده است." };

  const storage = getStorage();
  const urls: string[] = [];
  for (const file of files.slice(0, 10)) {
    const vErr = validateImageFile(file.name, file.type, file.size);
    if (vErr) return { ok: false, error: vErr };
    const buffer = Buffer.from(await file.arrayBuffer());
    urls.push(await storage.save(buffer, file.name, file.type));
  }
  return { ok: true, urls };
}

export interface SaveProcessedImageResult {
  ok: boolean;
  error?: string;
  url?: string;
}

export interface PreviewBgRemovalResult {
  ok: boolean;
  error?: string;
  /** Processed WebP as a data URL for the before/after preview. */
  dataUrl?: string;
}

/**
 * Run the background-removal pipeline for ONE image and return the result as
 * a data URL for the admin preview. Images are queued server-side with
 * concurrency 1. Nothing is persisted here — the admin either saves the
 * processed image or the original afterwards.
 */
export async function previewBgRemovalAction(formData: FormData): Promise<PreviewBgRemovalResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "فایلی ارسال نشده است." };
  const vErr = validateImageFile(file.name, file.type, file.size);
  if (vErr) return { ok: false, error: vErr };
  const colorRaw = formData.get("bgColor");
  if (!isValidBgColor(colorRaw)) return { ok: false, error: "رنگ پس‌زمینه نامعتبر است." };
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const processed = await removeProductImageBackground(buffer, colorRaw);
    return { ok: true, dataUrl: `data:image/webp;base64,${processed.toString("base64")}` };
  } catch (e) {
    console.error("bg-removal failed:", e);
    return { ok: false, error: "حذف پس‌زمینه ناموفق بود. دوباره تلاش کنید." };
  }
}

/**
 * Persist a single already-processed image (background-removed WebP produced
 * in the browser preview, or the untouched original when the admin chose
 * "use original"). Only product-image uploads go through this path.
 */
export async function saveProcessedImageAction(
  formData: FormData
): Promise<SaveProcessedImageResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "فایلی ارسال نشده است." };
  const vErr = validateImageFile(file.name, file.type || "image/webp", file.size);
  if (vErr) return { ok: false, error: vErr };
  const buffer = Buffer.from(await file.arrayBuffer());
  const url = await getStorage().save(buffer, file.name, file.type || "image/webp");
  return { ok: true, url };
}
