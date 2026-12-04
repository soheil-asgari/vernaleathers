import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";
import { canonicalWithPage, openGraphFor, pageFromSearchParams } from "@/lib/seo";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

const TITLE = "همه محصولات";
const DESCRIPTION = "مجموعه کامل کیف‌های چرم طبیعی ورنا — مردانه، زنانه و یونیسکس.";

// Paginated pages self-canonicalize with ?page=N (not to page 1).
export function generateMetadata({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}): Metadata {
  const canonical = canonicalWithPage("/products", pageFromSearchParams(searchParams));
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical },
    openGraph: openGraphFor({ path: canonical, title: TITLE, description: DESCRIPTION }),
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(searchParams)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0] !== undefined) sp.set(k, v[0]);
  }
  const params = parseCatalogParams(sp);

  return (
    <CatalogView
      basePath="/products"
      params={params}
      title={params.q ? `نتایج جستجو برای «${params.q}»` : "همه محصولات"}
      description={
        params.q
          ? "محصولات مطابق با جستجوی شما در فروشگاه ورنا."
          : "کیف‌های چرم طبیعی دست‌ساز برای سلیقه‌های متفاوت؛ از کیف‌های اداری رسمی تا کیف‌های روزمره اسپرت."
      }
    />
  );
}
