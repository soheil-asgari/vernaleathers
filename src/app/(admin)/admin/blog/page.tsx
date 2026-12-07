import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { listAllPosts } from "@/lib/blog";
import { formatJalali } from "@/lib/jalali";

export const metadata = { title: "وبلاگ" };

export default async function AdminBlogListPage() {
  await requireAdmin();
  const posts = await listAllPosts();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-gold-light">وبلاگ</h1>
        <Link
          href="/admin/blog/new"
          className="rounded-lg bg-gold px-4 py-2 text-sm font-bold text-background transition-colors hover:bg-gold-light"
        >
          + مقاله جدید
        </Link>
      </div>
      <p className="text-sm text-muted">
        مقالات وبلاگ را از این‌جا مدیریت کنید؛ مقالات منتشرشده در صفحه «وبلاگ» فروشگاه نمایش داده می‌شوند.
      </p>
      <div className="overflow-hidden rounded-xl border border-elevated bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-elevated text-muted">
              <th scope="col" className="px-4 py-3 text-right font-medium">عنوان</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">وضعیت</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">تاریخ انتشار</th>
              <th scope="col" className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {posts.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  هنوز مقاله‌ای ساخته نشده است.
                </td>
              </tr>
            )}
            {posts.map((p) => (
              <tr key={p.id} className="border-b border-elevated/60 last:border-0">
                <td className="px-4 py-3 text-foreground">{p.title}</td>
                <td className="px-4 py-3">
                  {p.isPublished ? (
                    <span className="rounded-full bg-gold/15 px-2 py-0.5 text-xs text-gold">منتشرشده</span>
                  ) : (
                    <span className="rounded-full bg-elevated px-2 py-0.5 text-xs text-muted">پیش‌نویس</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted">
                  {p.publishedAt ? formatJalali(p.publishedAt) : "—"}
                </td>
                <td className="px-4 py-3 text-left">
                  <Link
                    href={`/admin/blog/${p.id}`}
                    className="rounded-lg border border-elevated px-3 py-1.5 text-xs text-gold transition-colors hover:border-gold"
                  >
                    ویرایش
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
