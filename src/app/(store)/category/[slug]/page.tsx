import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";
import { OG_IMAGE, canonicalWithPage, openGraphFor, pageFromSearchParams } from "@/lib/seo";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/siteUrl";

// Storefront catalog data; ISR keeps it fast and avoids DB access at build time.
export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const { slug } = await params;
  const sp0 = await searchParams;
  const category = await prisma.category.findUnique({ where: { slug } });
  if (!category) return { title: "دسته‌بندی یافت نشد", robots: { index: false, follow: true } };
  // Paginated pages self-canonicalize with ?page=N (not to page 1).
  const canonical = canonicalWithPage(
    `/category/${category.slug}`,
    pageFromSearchParams(sp0)
  );
  const title = category.name;
  // No per-category SEO fields in the schema; unique generated Persian copy per slug.
  const description =
    `خرید ${category.name} چرم طبیعی از فروشگاه ورنا با ارسال سریع به سراسر ایران و ضمانت اصالت چرم.`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: openGraphFor({ path: canonical, title, description, images: [OG_IMAGE] }),
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const raw = await searchParams;
  const category = await prisma.category.findUnique({
    where: { slug },
    include: { parent: true },
  });
  if (!category) notFound();

  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0] !== undefined) sp.set(k, v[0]);
  }
  const parsed = parseCatalogParams(sp);

  // BreadcrumbList structured data: خانه → root category → this category.
  const parent = category.parent;
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "خانه", item: SITE_URL },
      ...(parent
        ? [
            {
              "@type": "ListItem",
              position: 2,
              name: parent.name,
              item: `${SITE_URL}/category/${parent.slug}`,
            },
          ]
        : []),
      {
        "@type": "ListItem",
        position: parent ? 3 : 2,
        name: category.name,
        item: `${SITE_URL}/category/${category.slug}`,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <CatalogView
        basePath={`/category/${category.slug}`}
        params={parsed}
        categorySlug={category.slug}
        title={category.name}
        description={`مجموعه ${category.name} چرم طبیعی از فروشگاه ورنا؛ با ضمانت اصالت چرم و ارسال سریع به سراسر کشور.`}
      />
    </>
  );
}
