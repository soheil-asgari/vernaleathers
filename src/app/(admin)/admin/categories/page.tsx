import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { toFa } from "@/lib/toFa";
import { FolderTree } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";

export const metadata = { title: "دسته‌بندی‌ها" };

export default async function AdminCategoriesPage() {
  await requireAdmin();
  const categories = await prisma.category.findMany({
    orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
    include: { parent: { select: { name: true } }, _count: { select: { products: true } } },
  });

  const roots = categories.filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">دسته‌بندی‌ها</h1>

      {categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree size={40} className="text-gold" />}
          title="دسته‌بندی‌ای ثبت نشده"
          description="دسته‌بندی‌ها را از طریق seed یا ابزار ورود اطلاعات اضافه کنید."
        />
      ) : (
        <div className="space-y-3">
          {roots.map((root) => {
            const children = categories.filter((c) => c.parentId === root.id);
            return (
              <section key={root.id} className="rounded-xl border border-elevated bg-surface p-4">
                <header className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FolderTree size={16} className="text-gold" aria-hidden />
                    <span className="font-bold text-foreground">{root.name}</span>
                    <span className="text-xs text-muted">{toFa(root._count.products)} محصول</span>
                  </div>
                  {root.parent && <span className="text-xs text-muted">زیرمجموعه {root.parent.name}</span>}
                </header>
                {children.length > 0 && (
                  <ul className="mt-3 space-y-1.5 pr-6">
                    {children.map((child) => (
                      <li key={child.id} className="flex items-center justify-between rounded-lg bg-elevated/40 px-3 py-2 text-sm">
                        <Link href={`/category/${child.slug}`} className="text-foreground hover:text-gold">
                          {child.name}
                        </Link>
                        <span className="text-xs text-muted">{toFa(child._count.products)} محصول</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
