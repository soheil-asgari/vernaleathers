import type { Metadata } from "next";
import { CatalogView } from "@/components/catalog/CatalogView";
import { parseCatalogParams } from "@/lib/catalogParams";

// Catalog reads the DB at request time; never prerendered at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "همه محصولات | ورنا",
  description: "مجموعه کامل کیف‌های چرم طبیعی ورنا — مردانه، زنانه و یونیسکس.",
  alternates: { canonical: "/products" },
};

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
