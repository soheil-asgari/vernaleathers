"use server";

import { requireAdmin } from "@/lib/admin";
import { getStorage, validateImageFile, processGalleryImage } from "@/lib/storage";
import { revalidateStorefrontForCategoryChange } from "@/lib/revalidate";
import { prisma } from "@/lib/prisma";

export interface CategoryImageUploadResult {
  ok: boolean;
  error?: string;
  url?: string;
}

/**
 * Upload one image for a category tile (square 800x800 webp crop, same
 * processing as the homepage gallery) and attach it to the category.
 */
export async function uploadCategoryImageAction(
  categoryId: string,
  formData: FormData
): Promise<CategoryImageUploadResult> {
  try {
    await requireAdmin();
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "فایلی انتخاب نشده است." };
    const err = validateImageFile(file.name, file.type, file.size);
    if (err) return { ok: false, error: err };

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) return { ok: false, error: "دسته‌بندی یافت نشد." };

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await getStorage().save(buffer, file.name, file.type, processGalleryImage);
    await prisma.category.update({ where: { id: categoryId }, data: { image: url } });
    await revalidateStorefrontForCategoryChange(category.slug);
    return { ok: true, url };
  } catch {
    return { ok: false, error: "آپلود ناموفق بود." };
  }
}

/** Remove a category image (DB reference only; file cleanup best-effort). */
export async function removeCategoryImageAction(categoryId: string): Promise<CategoryImageUploadResult> {
  try {
    await requireAdmin();
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) return { ok: false, error: "دسته‌بندی یافت نشد." };
    await prisma.category.update({ where: { id: categoryId }, data: { image: null } });
    await revalidateStorefrontForCategoryChange(category.slug);
    return { ok: true };
  } catch {
    return { ok: false, error: "حذف تصویر ناموفق بود." };
  }
}
