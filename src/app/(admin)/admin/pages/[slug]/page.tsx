import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { getStaticPage, getStaticPageDef } from "@/lib/staticPages";
import { StaticPageEditor } from "./StaticPageEditor";

export const metadata = { title: "ویرایش صفحه" };

export default async function AdminStaticPageEditorPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireAdmin();
  const { slug } = await params;
  const def = getStaticPageDef(slug);
  if (!def) notFound();

  const page = await getStaticPage(slug);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl text-gold-light">ویرایش صفحه: {def.label}</h1>
        <Link href="/admin/pages" className="text-sm text-muted hover:text-gold">
          ← بازگشت به فهرست
        </Link>
      </div>
      {slug === "contact" && (
        <p className="rounded-lg border border-elevated bg-surface p-3 text-xs text-muted">
          تلفن، ایمیل و آدرس صفحه تماس از «تنظیمات» خوانده می‌شود؛ این محتوا پس از اطلاعات تماس نمایش داده می‌شود.
        </p>
      )}
      <StaticPageEditor
        slug={slug}
        label={def.label}
        href={def.href}
        initialTitle={page?.title ?? def.fallbackTitle}
        initialBody={page?.bodyHtml ?? ""}
      />
    </div>
  );
}
