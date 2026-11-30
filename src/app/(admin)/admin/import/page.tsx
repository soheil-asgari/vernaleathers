import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { formatJalaliDateTime } from "@/lib/jalali";
import { toFa } from "@/lib/toFa";
import { EmptyState } from "@/components/ui/EmptyState";
import { ImportClient } from "./ImportClient";

export const metadata = { title: "ورود اطلاعات از اکسل" };

export default async function AdminImportPage() {
  await requireAdmin();
  const logs = await prisma.importLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { admin: { select: { name: true } } },
  });

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">ورود اطلاعات از اکسل</h1>

      <ImportClient />

      <section aria-label="سابقه ورود اطلاعات" className="rounded-xl border border-elevated bg-surface p-4">
        <h2 className="mb-4 text-sm font-bold text-foreground">سابقه ورود اطلاعات</h2>
        {logs.length === 0 ? (
          <EmptyState title="سابقه‌ای نیست" description="هنوز فایلی وارد نشده است." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted">
                <th className="pb-2 text-right font-medium">فایل</th>
                <th className="pb-2 text-right font-medium">مدیر</th>
                <th className="pb-2 text-right font-medium">ایجاد / به‌روزرسانی / خطا</th>
                <th className="pb-2 text-right font-medium">تاریخ</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-t border-elevated">
                  <td className="py-2 text-foreground" dir="ltr">{l.fileName}</td>
                  <td className="py-2 text-muted">{l.admin.name}</td>
                  <td className="py-2">
                    <span className="text-emerald-400">{toFa(l.createdCount)}</span>
                    {" / "}
                    <span className="text-gold">{toFa(l.updatedCount)}</span>
                    {" / "}
                    <span className="text-red-400">{toFa(l.failedCount)}</span>
                  </td>
                  <td className="py-2 text-muted">{formatJalaliDateTime(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
