"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin, audit } from "@/lib/admin";
import { revalidateStorefrontForCategoryChange } from "@/lib/revalidate";
import { slugify } from "@/lib/slugify";

export interface CategoryResult {
  ok: boolean;
  error?: string;
}

export interface CategoryInput {
  name: string;
  parentId?: string | null;
}

function uniqueSlug(name: string): string {
  return slugify(name);
}

async function slugTaken(slug: string, excludeId?: string): Promise<boolean> {
  const existing = await prisma.category.findUnique({ where: { slug } });
  return !!existing && existing.id !== excludeId;
}

/** Create a category. Audited + storefront revalidation. */
export async function createCategoryAction(input: CategoryInput): Promise<CategoryResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const name = input.name.trim();
  if (!name) return { ok: false, error: "نام دسته‌بندی را وارد کنید." };
  if (input.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
    if (!parent) return { ok: false, error: "دسته والد یافت نشد." };
    if (parent.parentId) return { ok: false, error: "فقط یک سطح زیرمجموعه پشتیبانی می‌شود." };
  }

  let slug = uniqueSlug(name);
  if (await slugTaken(slug)) slug = `${slug}-${Date.now().toString(36)}`;

  const last = await prisma.category.findFirst({
    where: { parentId: input.parentId ?? null },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  // Image is managed exclusively via uploadCategoryImageAction after creation.
  const created = await prisma.category.create({
    data: {
      name,
      slug,
      parentId: input.parentId ?? null,
      image: null,
      sortOrder: (last?.sortOrder ?? -1) + 1,
    },
  });
  await audit(admin.id, "CREATE", "Category", created.id, created);

  revalidatePath("/admin/categories");
  revalidateStorefrontForCategoryChange(created.slug);
  return { ok: true };
}

/** Update a category (name, parent). Image is managed exclusively by uploadCategoryImageAction/removeCategoryImageAction. Audited + storefront revalidation. */
export async function updateCategoryAction(id: string, input: CategoryInput): Promise<CategoryResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const before = await prisma.category.findUnique({ where: { id } });
  if (!before) return { ok: false, error: "دسته‌بندی یافت نشد." };

  const name = input.name.trim();
  if (!name) return { ok: false, error: "نام دسته‌بندی را وارد کنید." };
  if (input.parentId) {
    if (input.parentId === id) return { ok: false, error: "دسته نمی‌تواند والد خودش باشد." };
    const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
    if (!parent) return { ok: false, error: "دسته والد یافت نشد." };
    if (parent.parentId) return { ok: false, error: "فقط یک سطح زیرمجموعه پشتیبانی می‌شود." };
  }

  let slug = before.slug;
  if (name !== before.name) {
    slug = uniqueSlug(name);
    if (await slugTaken(slug, id)) slug = `${slug}-${Date.now().toString(36)}`;
  }

  // NOTE: intentionally does NOT touch `image` — the tile image is uploaded
  // immediately via uploadCategoryImageAction; writing input.image here would
  // reset it to null on every form save.
  const updated = await prisma.category.update({
    where: { id },
    data: {
      name,
      slug,
      parentId: input.parentId ?? null,
    },
  });
  await audit(admin.id, "UPDATE", "Category", id, { before, after: updated });

  revalidatePath("/admin/categories");
  revalidateStorefrontForCategoryChange(before.slug);
  if (slug !== before.slug) revalidateStorefrontForCategoryChange(slug);
  return { ok: true };
}

/** Delete a category (products must be reassigned first). Audited + revalidation. */
export async function deleteCategoryAction(id: string): Promise<CategoryResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  const before = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (!before) return { ok: false, error: "دسته‌بندی یافت نشد." };
  if (before._count.products > 0) {
    return { ok: false, error: `ابتدا ${before._count.products} محصول این دسته را جابه‌جا کنید.` };
  }
  if (before._count.children > 0) {
    return { ok: false, error: "ابتدا زیرمجموعه‌ها را حذف یا جابه‌جا کنید." };
  }

  await prisma.category.delete({ where: { id } });
  await audit(admin.id, "DELETE", "Category", id, before);

  revalidatePath("/admin/categories");
  revalidateStorefrontForCategoryChange(before.slug);
  return { ok: true };
}

/** Reorder categories within their parent level (drag-and-drop). Audited + revalidation. */
export async function reorderCategoriesAction(
  orderedIds: string[]
): Promise<CategoryResult> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
    return { ok: false, error: "ترتیبی ارسال نشده است." };
  }

  const categories = await prisma.category.findMany({
    where: { id: { in: orderedIds } },
    select: { id: true, slug: true },
  });
  const byId = new Map(categories.map((c) => [c.id, c.slug]));

  await prisma.$transaction(
    orderedIds.map((id, i) =>
      prisma.category.update({ where: { id }, data: { sortOrder: i } })
    )
  );
  await audit(admin.id, "REORDER", "Category", orderedIds.join(","), { orderedIds });

  revalidatePath("/admin/categories");
  revalidateStorefrontForCategoryChange();
  for (const id of orderedIds) {
    const slug = byId.get(id);
    if (slug) revalidateStorefrontForCategoryChange(slug);
  }
  return { ok: true };
}
