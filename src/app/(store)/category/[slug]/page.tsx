import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";
import { prisma } from "@/lib/prisma";

// Storefront catalog data; ISR keeps it fast and avoids DB access at build time.
export const revalidate = 300;

interface Props {
  params: { slug: string };
  searchParams: Record<string, string | string[] | undefined>;
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const category = await prisma.category.findUnique({ where: { slug: params.slug } });
  if (!category) return { title: "دسته‌بندی یافت نشد | ورنا" };
  const canonical = `/category/${category.slug}`;
  const title = category.name;
  // No per-category SEO fields in the schema; unique generated Persian copy per slug.
  const description =
    `خرید ${category.name} چرم طبیعی از فروشگاه ورنا با ارسال سریع به سراسر ایران و ضمانت اصالت چرم.`;
  return {
    title: `${title} | ورنا`,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, locale: "fa_IR" },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const category = await prisma.category.findUnique({
    where: { slug: params.slug },
  });
  if (!category) notFound();

  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0] !== undefined) sp.set(k, v[0]);
  }
  const parsed = parseCatalogParams(sp);

  return (
    <CatalogView
      basePath={`/category/${category.slug}`}
      params={parsed}
      categorySlug={category.slug}
      title={category.name}
      description={`مجموعه ${category.name} چرم طبیعی از فروشگاه ورنا؛ با ضمانت اصالت چرم و ارسال سریع به سراسر کشور.`}
    />
  );
}
