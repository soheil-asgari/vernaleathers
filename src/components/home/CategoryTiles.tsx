import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ProductImage } from "@/components/ui/ProductImage";
import { Reveal } from "./Reveal";

/**
 * Homepage collection tiles. Images come from the Category records
 * (editable in admin → دسته‌بندی‌ها); missing images get the placeholder.
 */
export async function CategoryTiles() {
  const roots = await prisma.category.findMany({
    where: { parentId: null },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true, image: true },
  });

  const subtitles: Record<string, string> = {
    "mens-bags": "کوله، دوشی، اداری، کیف پول و کمربند",
    "womens-bags": "دستی، دوشی، کوله و کیف پول",
  };

  const tiles = roots.slice(0, 2).map((c) => ({
    href: `/${c.slug === "mens-bags" ? "men" : c.slug === "womens-bags" ? "women" : `category/${c.slug}`}`,
    title: c.name,
    subtitle: subtitles[c.slug] ?? "",
    image: c.image,
  }));

  return (
    <section className="container-site grid gap-6 py-20 md:grid-cols-2 md:py-28">
      {tiles.map((tile, i) => (
        <Reveal key={tile.href} delay={i * 0.1}>
          <Link
            href={tile.href}
            className="group relative block overflow-hidden rounded-2xl border border-elevated bg-surface"
          >
            <ProductImage
              src={tile.image}
              alt={tile.title}
              width={800}
              height={520}
              className="aspect-[8/5] w-full rounded-none border-0 transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/30 to-transparent" />
            <div className="absolute bottom-0 right-0 p-7">
              <h2 className="font-display text-2xl font-bold text-gold-light md:text-3xl">
                {tile.title}
              </h2>
              {tile.subtitle && <p className="mt-1 text-sm text-muted">{tile.subtitle}</p>}
              <span className="mt-4 inline-flex items-center gap-1 text-sm text-gold transition-colors group-hover:text-gold-light">
                مشاهده کلکسیون
                <ChevronLeft size={16} aria-hidden />
              </span>
            </div>
          </Link>
        </Reveal>
      ))}
    </section>
  );
}
