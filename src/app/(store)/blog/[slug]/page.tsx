import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedPost } from "@/lib/blog";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatJalali } from "@/lib/jalali";
import { absoluteUrl, OG_IMAGE, openGraphFor, stripBrandSuffix } from "@/lib/seo";
import { SITE_URL } from "@/lib/siteUrl";

// Blog posts are ISR-cached; admin writes revalidate the exact paths.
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
  const post = await getPublishedPost(safeDecode(rawSlug));
  if (!post) return { title: "مقاله یافت نشد", robots: { index: false, follow: true } };
  const canonical = `/blog/${post.slug}`;
  const title = stripBrandSuffix(post.seoTitle ?? post.title);
  const description = post.seoDescription ?? post.excerpt;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: openGraphFor({
      path: canonical,
      title,
      description,
      images: post.coverImage ? [post.coverImage] : [OG_IMAGE],
    }),
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug: rawSlug } = await params;
  const post = await getPublishedPost(safeDecode(rawSlug));
  if (!post) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.seoDescription ?? post.excerpt,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    inLanguage: "fa-IR",
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    image: post.coverImage ? [absoluteUrl(post.coverImage)] : [`${SITE_URL}${OG_IMAGE}`],
    author: { "@type": "Organization", name: "ورنا", url: SITE_URL },
    publisher: { "@type": "Organization", name: "ورنا", url: SITE_URL, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.jpeg` } },
  };

  return (
    <article className="container-site max-w-3xl py-16 md:py-24">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />
      <header className="mb-8">
        <p className="text-sm tracking-widest text-gold">وبلاگ ورنا</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">{post.title}</h1>
        {post.publishedAt && (
          <time className="mt-3 block text-xs text-gold-dark" dateTime={post.publishedAt.toISOString()}>
            {formatJalali(post.publishedAt)}
          </time>
        )}
      </header>
      <ProductImage
        src={post.coverImage}
        alt={post.coverImageAlt ?? post.title}
        width={1200}
        height={675}
        priority
        className="mb-10 aspect-video w-full"
      />
      <div
        className="prose-invert space-y-5 leading-8 text-muted [&_h3]:mt-8 [&_h3]:font-display [&_h3]:text-xl [&_h3]:text-foreground [&_img]:rounded-lg [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pe-6 [&_ol]:list-decimal [&_ol]:pe-6"
        dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
      />
    </article>
  );
}
