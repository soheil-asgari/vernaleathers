import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "کیف‌های زنانه | ورنا",
  description: "کیف‌های چرم طبیعی زنانه ورنا — دستی، دوشی، کوله پشتی و کیف پول.",
  alternates: { canonical: "/women" },
};

export default async function WomenPage({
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
      basePath="/women"
      params={params}
      title="کیف‌های زنانه"
      gender="WOMEN"
      description="کیف‌های چرم طبیعی زنانه با طراحی‌های مینیمال و لوکس؛ مناسب استایل روزمره و مجالس رسمی."
    />
  );
}
