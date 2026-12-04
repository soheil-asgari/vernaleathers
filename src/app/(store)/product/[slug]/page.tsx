import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchase, StickyMobileBar } from "@/components/product/ProductPurchase";
import { ProductTabs } from "@/components/product/ProductTabs";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { TrackProductView } from "@/components/product/TrackProductView";
import { getProductBySlug, getRelatedProducts } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";
import { OG_IMAGE, openGraphFor, stripBrandSuffix } from "@/lib/seo";
import { toFa } from "@/lib/toFa";
import { SITE_URL } from "@/lib/siteUrl";

// Product data (price/stock) must stay fresh; revalidate on admin writes too.
export const revalidate = 300;

interface Props {
  params: Promise<{ slug: string }>;
}

/** Decode percent-encoded dynamic params; fall back to the raw value. */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = safeDecode(rawSlug);
  const product = await prisma.product.findUnique({
    where: { slug },
    select: {
      slug: true,
      name: true,
      seoTitle: true,
      seoDescription: true,
      shortDescription: true,
      sku: true,
      images: { select: { url: true }, orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product) return { title: "محصول یافت نشد", robots: { index: false, follow: true } };
  const canonical = `/product/${product.slug}`;
  // seoTitle often already ends with "| ورنا" — strip it so the root title
  // template appends the brand exactly once.
  const title = stripBrandSuffix(product.seoTitle ?? product.name);
  // Fallback chain: explicit SEO description → short description → generic copy.
  const description =
    product.seoDescription ??
    product.shortDescription ??
    `${product.name} — کیف چرم طبیعی از فروشگاه ورنا با ضمانت اصالت چرم و ارسال سریع به سراسر ایران.`;
  // Product photos when available, otherwise the default OG image.
  const images = product.images.length > 0 ? product.images.map((img) => img.url) : [OG_IMAGE];
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: openGraphFor({ path: canonical, title, description, images }),
    other: { product_sku: product.sku },
  };
}

export default async function ProductPage({ params }: Props) {
  // Next.js App Router delivers dynamic params percent-encoded for non-ASCII
  // slugs (e.g. Persian) — decode before the DB lookup.
  const { slug: rawSlug } = await params;
  const slug = safeDecode(rawSlug);
  const [product, user] = await Promise.all([
    getProductBySlug(slug),
    getCurrentUser(),
  ]);
  if (!product || !product.isActive) notFound();
  const signedIn = !!user;

  const related = await getRelatedProducts(product.categoryId, product.id, 4);
  const { parent } = product.category;

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "خانه", item: SITE_URL },
      // Parent category links to its real /category/<slug> page, not the
      // legacy top-level path that 301-redirects (next.config redirects).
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
        name: product.category.name,
        item: `${SITE_URL}/category/${product.category.slug}`,
      },
      {
        "@type": "ListItem",
        position: parent ? 4 : 3,
        name: product.name,
        item: `${SITE_URL}/product/${product.slug}`,
      },
    ],
  };

  // Prices are stored in Toman; schema.org requires ISO 4217, so emit IRR
  // (1 Toman = 10 Rial) at the structured-data boundary.
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.shortDescription,
    // Google requires ≥1 image for Product rich results; fall back to the
    // default OG image when a product has no photos yet.
    image:
      product.images.length > 0
        ? product.images.map((img) => (img.url.startsWith("http") ? img.url : `${SITE_URL}${img.url}`))
        : [`${SITE_URL}${OG_IMAGE}`],
    brand: { "@type": "Brand", name: "ورنا" },
    material: product.material,
    color: product.color,
    offers: (() => {
      // Prices are stored in Toman; emit IRR (1 Toman = 10 Rial).
      const variantPrices = product.variants.map((v) => v.priceOverride ?? product.price);
      const availability = product.variants.some((v) => v.stock > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock";
      // Single effective price -> plain Offer (no offerCount); multiple prices
      // -> AggregateOffer with integer offerCount (number of variants).
      if (product.variants.length === 0 || new Set(variantPrices).size === 1) {
        return {
          "@type": "Offer",
          priceCurrency: "IRR",
          price: variantPrices[0] !== undefined ? variantPrices[0] * 10 : product.price * 10,
          availability,
        };
      }
      return {
        "@type": "AggregateOffer",
        priceCurrency: "IRR",
        lowPrice: Math.min(...variantPrices) * 10,
        highPrice: Math.max(...variantPrices) * 10,
        offerCount: product.variants.length,
        availability,
      };
    })(),
  };

  return (
    <div className="container-site pb-24 py-8 md:pb-10">
      <TrackProductView
        product={{
          id: product.id,
          slug: product.slug,
          name: product.name,
          price: product.price,
          image: product.images[0]?.url ?? null,
        }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />

      <div className="mb-6">
        <Breadcrumb
          items={[
            { label: "خانه", href: "/" },
            ...(parent ? [{ label: parent.name, href: `/${parent.slug}` }] : []),
            { label: product.category.name, href: `/category/${product.category.slug}` },
            { label: product.name },
          ]}
        />
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductGallery
          images={product.images.map((img) => ({ url: img.url, alt: img.alt }))}
          productName={product.name}
        />

        <div className="space-y-6">
          <header>
            <p className="mb-2 text-xs text-muted">کد کالا: {toFa(product.sku)}</p>
            <h1 className="font-display text-2xl leading-relaxed text-foreground md:text-3xl">
              {product.name}
            </h1>
            <p className="mt-3 text-sm leading-7 text-muted">{product.shortDescription}</p>
          </header>

          <ProductPurchase product={product} signedIn={signedIn} />
        </div>
      </div>

      <div className="mt-14">
        <ProductTabs product={product} />
      </div>

      {related.length > 0 && (
        <section aria-label="محصولات مرتبط" className="mt-16">
          <h2 className="mb-6 font-display text-2xl text-gold-light">محصولات مرتبط</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={{ ...p, variants: p.variants }} />
            ))}
          </div>
        </section>
      )}

      <RecentlyViewed excludeId={product.id} />

      <StickyMobileBar product={product} signedIn={signedIn} />
    </div>
  );
}

