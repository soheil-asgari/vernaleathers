import type { Metadata } from "next";
import { Hero } from "@/components/home/Hero";
import { SITE_URL } from "@/lib/siteUrl";
import { openGraphFor } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { FeaturedCarousel } from "@/components/home/FeaturedCarousel";
import { ValueProps } from "@/components/home/ValueProps";
import { BrandStory } from "@/components/home/BrandStory";
import { Testimonials } from "@/components/home/Testimonials";
import { GalleryStrip } from "@/components/home/GalleryStrip";
import { NewsletterCta } from "@/components/home/NewsletterCta";
import { Reveal } from "@/components/home/Reveal";
import { ProductCard } from "@/components/product/ProductCard";
import { getFeaturedProducts, getNewArrivals } from "@/lib/queries";

// Homepage reads featured/new products; ISR keeps it fast without build-time DB access.
export const revalidate = 300;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: openGraphFor({
    path: "/",
    title: "ورنا | فروشگاه کیف چرم اصل",
    description:
      "ورنا، فروشگاه آنلاین کیف‌های چرم طبیعی زنانه و مردانه با ضمانت اصالت چرم و ارسال سریع.",
  }),
};

// Organization structured data for the homepage (Google knowledge panel).
const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "ورنا",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.jpeg`,
};

// WebSite + SearchAction: enables sitelinks search box in Google results.
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "ورنا",
  url: SITE_URL,
  inLanguage: "fa-IR",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/products?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

export default async function HomePage() {
  // Homepage hero copy is admin-editable (falls back to built-in defaults).
  const settings = await getSettings();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }} />
      <Hero title={settings.heroTitle} subtitle={settings.heroSubtitle} />
      <CategoryTiles />
      <FeaturedCarouselServer />
      <ValueProps />
      <NewArrivalsServer />
      <BrandStory />
      <Testimonials />
      <GalleryStrip settings={settings} />
      <NewsletterCta />
    </>
  );
}

async function FeaturedCarouselServer() {
  const products = await getFeaturedProducts(8);
  return <FeaturedCarousel products={products} />;
}

async function NewArrivalsServer() {
  const products = await getNewArrivals(8);
  if (products.length === 0) return null;
  return (
    <section className="container-site py-20 md:py-28">
      <Reveal>
        <div className="mb-10 text-center">
          <p className="text-sm tracking-widest text-gold">تازه رسیده‌ها</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">
            جدیدترین محصولات
          </h2>
        </div>
      </Reveal>
      <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
        {products.slice(0, 8).map((p, i) => (
          <Reveal key={p.id} delay={(i % 4) * 0.06}>
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
