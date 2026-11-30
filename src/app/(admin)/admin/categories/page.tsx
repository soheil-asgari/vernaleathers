import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { CategoriesManager, type CategoryNode } from "@/components/admin/CategoriesManager";

export const metadata = { title: "دسته‌بندی‌ها" };

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const categories = await prisma.category.findMany({
    orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    include: { _count: { select: { products: true } } },
  });

  const nodes: CategoryNode[] = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    parentId: c.parentId,
    image: c.image,
    productCount: c._count.products,
  }));

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">دسته‌بندی‌ها</h1>
      <p className="text-sm text-muted">
        برای تغییر ترتیب، دسته‌ها را بکشید و رها کنید یا از دکمه‌های ↑/↓ استفاده کنید.
      </p>
      <CategoriesManager categories={nodes} />
    </div>
  );
}
