"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { sanitizeHtml } from "@/lib/sanitize";
import { slugify } from "@/lib/slugify";
import { getStorage, validateImageFile } from "@/lib/storage";

export interface SavePostResult {
  ok: boolean;
  error?: string;
  slug?: string;
}

const TITLE_MAX = 200;
const EXCERPT_MAX = 400;

/**
 * Create or update a blog post. Body HTML is sanitized before storage;
 * the storefront sanitizes again on render (defense in depth).
 */
export async function savePostAction(
  id: string | null,
  data: {
    title: string;
    slug: string;
    excerpt: string;
    bodyHtml: string;
    seoTitle: string;
    seoDescription: string;
    isPublished: boolean;
  }
): Promise<SavePostResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  const title = data.title.trim();
  if (!title) return { ok: false, error: "عنوان الزامی است." };
  if (title.length > TITLE_MAX) return { ok: false, error: "عنوان بیش از حد طولانی است." };

  const slug = slugify(data.slug.trim() || title);
  if (!slug) return { ok: false, error: "نامک (slug) نامعتبر است." };

  const excerpt = data.excerpt.trim();
  if (!excerpt) return { ok: false, error: "خلاصه مقاله الزامی است." };
  if (excerpt.length > EXCERPT_MAX) return { ok: false, error: "خلاصه بیش از حد طولانی است." };

  const bodyHtml = sanitizeHtml(data.bodyHtml);
  if (!bodyHtml.trim()) return { ok: false, error: "محتوای مقاله الزامی است." };

  const seoTitle = data.seoTitle.trim().slice(0, TITLE_MAX) || null;
  const seoDescription = data.seoDescription.trim().slice(0, 300) || null;

  // Slug uniqueness (excluding the post being edited).
  const clash = await prisma.post.findFirst({
    where: { slug, ...(id ? { id: { not: id } } : {}) },
    select: { id: true },
  });
  if (clash) return { ok: false, error: "این نامک قبلاً استفاده شده است." };

  const publishedAt = data.isPublished
    ? // Keep the original publish date when re-publishing an already-published post.
      (id
        ? (await prisma.post.findUnique({ where: { id }, select: { publishedAt: true, isPublished: true } }))
            ?.publishedAt ?? new Date()
        : new Date())
    : null;

  const payload = {
    slug,
    title,
    excerpt,
    bodyHtml,
    seoTitle,
    seoDescription,
    isPublished: data.isPublished,
    publishedAt,
  };

  const post = id
    ? await prisma.post.update({ where: { id }, data: payload })
    : await prisma.post.create({ data: payload });

  await audit(admin.id, id ? "UPDATE" : "CREATE", "Post", post.id, {
    before: null,
    after: { title, slug, isPublished: data.isPublished },
  });

  // Refresh the storefront blog (ISR) and the admin list.
  revalidatePath("/blog");
  revalidatePath(`/blog/${slug}`);
  revalidatePath("/admin/blog");
  if (id && id !== post.slug) revalidatePath("/admin/blog");
  return { ok: true, slug: post.slug };
}

/** Upload a cover image; returns its public URL. */
export async function uploadCoverImageAction(
  formData: FormData
): Promise<{ ok: boolean; error?: string; url?: string }> {
  try {
    await requireAdmin();
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "فایلی انتخاب نشده است." };
    const err = validateImageFile(file.name, file.type, file.size);
    if (err) return { ok: false, error: err };
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await getStorage().save(buffer, file.name, file.type);
    return { ok: true, url };
  } catch {
    return { ok: false, error: "آپلود ناموفق بود." };
  }
}

/** Delete a post (admin only); also removes the cover image best-effort. */
export async function deletePostAction(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const admin = await requireAdmin();
    const post = await prisma.post.delete({ where: { id } });
    if (post.coverImage) {
      const { getStorage } = await import("@/lib/storage");
      await getStorage().remove(post.coverImage);
    }
    await audit(admin.id, "DELETE", "Post", id, { before: { title: post.title, slug: post.slug } });
    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);
    revalidatePath("/admin/blog");
    return { ok: true };
  } catch {
    return { ok: false, error: "حذف ناموفق بود." };
  }
}
