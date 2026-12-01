import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { listStaticPages } from "@/lib/staticPages";
import { formatJalaliDateTime } from "@/lib/jalali";

export const metadata = { title: "صفحات" };

export default async function AdminPagesListPage() {
  await requireAdmin();
  const pages = await listStaticPages();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">صفحات فروشگاه</h1>
      <p className="text-sm text-muted">
        محتوای صفحات ثابت فروشگاه (درباره ما، تماس، ارسال و…) را از این‌جا ویرایش کنید.
      </p>
      <div className="overflow-hidden rounded-xl border border-elevated bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-elevated text-muted">
              <th scope="col" className="px-4 py-3 text-right font-medium">صفحه</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">عنوان</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">وضعیت</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">آخرین ویرایش</th>
              <th scope="col" className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.slug} className="border-b border-elevated/60 last:border-0">
                <td className="px-4 py-3 text-foreground">{p.label}</td>
                <td className="px-4 py-3 text-muted">{p.title}</td>
                <td className="px-4 py-3">
                  {p.exists ? (
                    <span className="rounded-full bg-gold/15 px-2 py-0.5 text-xs text-gold">سفارشی</span>
                  ) : (
                    <span className="rounded-full bg-elevated px-2 py-0.5 text-xs text-muted">پیش‌فرض</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted" dir="ltr">
                  {p.updatedAt ? formatJalaliDateTime(p.updatedAt) : "—"}
                </td>
                <td className="px-4 py-3 text-left">
                  <Link
                    href={`/admin/pages/${p.slug}`}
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
