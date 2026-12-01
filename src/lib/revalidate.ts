import { revalidatePath } from "next/cache";

/**
 * Revalidate the storefront pages affected by product/catalog changes.
 * Storefront pages render dynamically, but revalidatePath keeps cached
 * route entries (client router cache) fresh so admin changes appear immediately.
 */
export function revalidateStorefrontForProductChange(slug?: string | null) {
  revalidatePath("/", "layout");
  revalidatePath("/products");
  revalidatePath("/men");
  revalidatePath("/women");
  if (slug) revalidatePath(`/product/${slug}`);
}

/** Revalidate everything affected by category create/update/delete/reorder. */
export function revalidateStorefrontForCategoryChange(slug?: string | null) {
  revalidatePath("/", "layout"); // header shows the category tree
  revalidatePath("/products");
  revalidatePath("/men");
  revalidatePath("/women");
  if (slug) revalidatePath(`/category/${slug}`);
}
