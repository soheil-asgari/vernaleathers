import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";
import { canonicalWithPage, openGraphFor, pageFromSearchParams } from "@/lib/seo";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

const TITLE = "کیف‌های زنانه";
const DESCRIPTION = "کیف‌های چرم طبیعی زنانه ورنا — دستی، دوشی، کوله پشتی و کیف پول.";

// Paginated pages self-canonicalize with ?page=N (not to page 1).
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const sp0 = await searchParams;
  const canonical = canonicalWithPage("/women", pageFromSearchParams(sp0));
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical },
    openGraph: openGraphFor({ path: canonical, title: TITLE, description: DESCRIPTION }),
  };
}

export default async function WomenPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string") sp.set(k, v);
    else if (Array.isArray(v) && v[0] !== undefined) sp.set(k, v[0]);
  }
  const params = parseCatalogParams(sp);

  return (
    <CatalogView
      basePath="/women"
      params={params}
      title="کیف‌های زنانه"
      gender="WOMEN"
      description="کیف‌های چرم طبیعی زنانه با طراحی‌های مینیمال و لوکس؛ مناسب استایل روزمره و مجالس رسمی."
    />
  );
}
