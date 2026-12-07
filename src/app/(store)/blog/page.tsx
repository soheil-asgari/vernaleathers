import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedPosts } from "@/lib/blog";
import { ProductImage } from "@/components/ui/ProductImage";
import { formatJalali } from "@/lib/jalali";
import { openGraphFor } from "@/lib/seo";

const TITLE = "وبلاگ ورنا";
const DESCRIPTION =
  "مقالات ورنا درباره چرم طبیعی، نگهداری از کیف، استایل و راهنمای خرید کیف دستی، دوشی و کوله‌پشتی.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/blog" },
  openGraph: openGraphFor({ path: "/blog", title: TITLE, description: DESCRIPTION }),
};

export default async function BlogIndexPage() {
  const posts = await listPublishedPosts();

  return (
    <div className="container-site py-16 md:py-24">
      <header className="mb-12 text-center">
        <p className="text-sm tracking-widest text-gold">وبلاگ</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">
          از دنیای چرم طبیعی
        </h1>
        <p className="mx-auto mt-4 max-w-2xl leading-8 text-muted">
          مقالاتی درباره تشخیص چرم اصل، نگهداری و استایل با کیف چرم — نوشته‌شده توسط تیم ورنا.
        </p>
      </header>

      {posts.length === 0 ? (
        <p className="text-center text-muted">هنوز مقاله‌ای منتشر نشده است.</p>
      ) : (
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <article key={post.id} className="group flex flex-col overflow-hidden rounded-xl border border-elevated bg-surface transition-colors hover:border-gold/40">
              <Link href={`/blog/${post.slug}`} className="block" tabIndex={-1} aria-hidden>
                <ProductImage
                  src={post.coverImage}
                  alt={post.coverImageAlt ?? post.title}
                  width={800}
                  height={450}
                  className="aspect-video w-full"
                />
              </Link>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <h2 className="font-display text-lg font-bold text-foreground group-hover:text-gold">
                  <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                </h2>
                <p className="flex-1 text-sm leading-7 text-muted">{post.excerpt}</p>
                <time className="text-xs text-gold-dark" dateTime={post.publishedAt?.toISOString()}>
                  {post.publishedAt ? formatJalali(post.publishedAt) : ""}
                </time>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
