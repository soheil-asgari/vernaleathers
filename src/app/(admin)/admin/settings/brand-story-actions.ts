"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, audit } from "@/lib/admin";
import { getStorage, validateImageFile, processGalleryImage } from "@/lib/storage";
import { getSettings, setSetting } from "@/lib/settings";

export interface BrandStoryImageResult {
  ok: boolean;
  error?: string;
  url?: string;
}

function refreshHome(): void {
  // The brand story section lives on the homepage.
  revalidatePath("/");
  revalidatePath("/admin/settings");
}

/** Upload the brand story image (square 800x800 webp crop via the storage abstraction). */
export async function uploadBrandStoryImageAction(formData: FormData): Promise<BrandStoryImageResult> {
  try {
    await requireAdmin();
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "فایلی انتخاب نشده است." };
    const err = validateImageFile(file.name, file.type, file.size);
    if (err) return { ok: false, error: err };

    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await getStorage().save(buffer, file.name, file.type, processGalleryImage);
    await setSetting("brandStoryImage", url);
    await audit("settings", "UPDATE", "Setting", "brandStoryImage", { url });
    refreshHome();
    return { ok: true, url };
  } catch {
    return { ok: false, error: "آپلود ناموفق بود." };
  }
}

/** Remove the brand story image (deletes the setting and the stored object best-effort). */
export async function removeBrandStoryImageAction(): Promise<BrandStoryImageResult> {
  try {
    await requireAdmin();
    const current = (await getSettings()).brandStoryImage;
    if (current.startsWith("/uploads/")) {
      const { getStorage } = await import("@/lib/storage");
      await getStorage().remove(current);
    }
    await setSetting("brandStoryImage", "");
    await audit("settings", "DELETE", "Setting", "brandStoryImage", { url: current });
    refreshHome();
    return { ok: true };
  } catch {
    return { ok: false, error: "حذف ناموفق بود." };
  }
}
