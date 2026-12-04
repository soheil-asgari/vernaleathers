import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";
import { canonicalWithPage, openGraphFor, pageFromSearchParams } from "@/lib/seo";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

const TITLE = "کیف‌های مردانه";
const DESCRIPTION = "کیف‌های چرم طبیعی مردانه ورنا — اداری، دوشی، کوله پشتی و کیف پول.";

// Paginated pages self-canonicalize with ?page=N (not to page 1).
export function generateMetadata({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}): Metadata {
  const canonical = canonicalWithPage("/men", pageFromSearchParams(searchParams));
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical },
    openGraph: openGraphFor({ path: canonical, title: TITLE, description: DESCRIPTION }),
  };
}

export default async function MenPage({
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
      basePath="/men"
      params={params}
      title="کیف‌های مردانه"
      gender="MEN"
      description="مجموعه‌ای از کیف‌های چرم طبیعی مردانه؛ طراحی رسمی و اسپرت با دوخت دستی و یراق‌آلات درجه یک."
    />
  );
}
