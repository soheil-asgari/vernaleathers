import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "کیف‌های مردانه | ورنا",
  description: "کیف‌های چرم طبیعی مردانه ورنا — اداری، دوشی، کوله پشتی و کیف پول.",
  alternates: { canonical: "/men" },
};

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
