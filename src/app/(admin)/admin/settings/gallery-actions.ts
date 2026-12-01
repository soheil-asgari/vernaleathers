"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, audit } from "@/lib/admin";
import { getStorage, validateImageFile, processGalleryImage } from "@/lib/storage";
import { getSettings, setSetting, parseGalleryImages, type GalleryImage } from "@/lib/settings";

export interface GalleryResult {
  ok: boolean;
  error?: string;
  images?: GalleryImage[];
}

const MAX_GALLERY_IMAGES = 6;

async function saveGallery(images: GalleryImage[]): Promise<void> {
  await setSetting("galleryImages", JSON.stringify(images));
  // Gallery lives on the homepage; refresh it immediately.
  revalidatePath("/");
  revalidatePath("/admin/settings");
}

/** Upload one or more images (square 800x800 webp crops) and append to the gallery. */
export async function uploadGalleryImagesAction(formData: FormData): Promise<GalleryResult> {
  try {
    await requireAdmin();
    const files = formData.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length === 0) return { ok: false, error: "فایلی انتخاب نشده است." };

    const current = parseGalleryImages((await getSettings()).galleryImages);
    if (current.length >= MAX_GALLERY_IMAGES) {
      return { ok: false, error: `حداکثر ${MAX_GALLERY_IMAGES} تصویر مجاز است.` };
    }

    const storage = getStorage();
    const added: GalleryImage[] = [];
    for (const file of files.slice(0, MAX_GALLERY_IMAGES - current.length)) {
      const err = validateImageFile(file.name, file.type, file.size);
      if (err) return { ok: false, error: err };
      const buffer = Buffer.from(await file.arrayBuffer());
      const url = await storage.save(buffer, file.name, file.type, processGalleryImage);
      added.push({ url, alt: "" });
    }

    const images = [...current, ...added].slice(0, MAX_GALLERY_IMAGES);
    await saveGallery(images);
    await audit("gallery", "CREATE", "Setting", "galleryImages", { count: added.length });
    return { ok: true, images };
  } catch {
    return { ok: false, error: "آپلود ناموفق بود." };
  }
}

/** Replace alt texts (by index) without touching files. */
export async function updateGalleryAltAction(alts: string[]): Promise<GalleryResult> {
  try {
    await requireAdmin();
    const current = parseGalleryImages((await getSettings()).galleryImages);
    const images = current.map((img, i) => ({ ...img, alt: String(alts[i] ?? "").trim().slice(0, 200) }));
    await saveGallery(images);
    return { ok: true, images };
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
}

/** Reorder the gallery (array of current indexes in the new order). */
export async function reorderGalleryAction(order: number[]): Promise<GalleryResult> {
  try {
    await requireAdmin();
    const current = parseGalleryImages((await getSettings()).galleryImages);
    if (order.length !== current.length || new Set(order).size !== current.length) {
      return { ok: false, error: "ترتیب نامعتبر است." };
    }
    const images = order.map((i) => current[i]);
    await saveGallery(images);
    return { ok: true, images };
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
}

/** Delete a gallery image by index (removes the stored object best-effort). */
export async function deleteGalleryImageAction(index: number): Promise<GalleryResult> {
  try {
    await requireAdmin();
    const current = parseGalleryImages((await getSettings()).galleryImages);
    if (index < 0 || index >= current.length) return { ok: false, error: "تصویر یافت نشد." };
    const [removed] = current.splice(index, 1);
    const { getStorage } = await import("@/lib/storage");
    await getStorage().remove(removed.url);
    await saveGallery(current);
    await audit("gallery", "DELETE", "Setting", "galleryImages", { url: removed.url });
    return { ok: true, images: current };
  } catch {
    return { ok: false, error: "حذف ناموفق بود." };
  }
}
