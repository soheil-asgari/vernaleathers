"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { sanitizeHtml } from "@/lib/sanitize";
import { getStaticPageDef } from "@/lib/staticPagesShared";

export interface SaveStaticPageResult {
  ok: boolean;
  error?: string;
}

/** Create or update a static page. Sanitizes HTML, audits, revalidates the storefront page. */
export async function saveStaticPageAction(
  slug: string,
  data: { title: string; bodyHtml: string }
): Promise<SaveStaticPageResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }

  const def = getStaticPageDef(slug);
  if (!def) return { ok: false, error: "صفحه نامعتبر است." };
  const title = data.title.trim();
  if (!title) return { ok: false, error: "عنوان الزامی است." };
  if (!data.bodyHtml.trim()) return { ok: false, error: "محتوای صفحه الزامی است." };

  const bodyHtml = sanitizeHtml(data.bodyHtml);

  const before = await prisma.staticPage.findUnique({ where: { slug } });
  await prisma.staticPage.upsert({
    where: { slug },
    update: { title, bodyHtml },
    create: { slug, title, bodyHtml },
  });

  await audit(admin.id, before ? "UPDATE" : "CREATE", "StaticPage", slug, {
    before: before ? { title: before.title } : null,
    after: { title },
  });

  revalidatePath(def.href);
  revalidatePath("/admin/pages");
  revalidatePath(`/admin/pages/${slug}`);
  // Footer shows contact info on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}
