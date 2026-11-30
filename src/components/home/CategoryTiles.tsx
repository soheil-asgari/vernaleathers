import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { ProductImage } from "@/components/ui/ProductImage";
import { Reveal } from "./Reveal";

export function CategoryTiles() {
  const tiles = [
    {
      href: "/categories/mens-bags",
      title: "کیف مردانه",
      subtitle: "کوله، دوشی، اداری و لپ‌تاپ",
    },
    {
      href: "/categories/womens-bags",
      title: "کیف زنانه",
      subtitle: "دستی، دوشی، کوله و کیف پول",
    },
  ];

  return (
    <section className="container-site grid gap-6 py-20 md:grid-cols-2 md:py-28">
      {tiles.map((tile, i) => (
        <Reveal key={tile.href} delay={i * 0.1}>
          <Link
            href={tile.href}
            className="group relative block overflow-hidden rounded-2xl border border-elevated bg-surface"
          >
            <ProductImage
              src={null}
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
              <p className="mt-1 text-sm text-muted">{tile.subtitle}</p>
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
