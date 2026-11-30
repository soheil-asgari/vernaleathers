"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/product/ProductCard";
import { Reveal } from "./Reveal";
import type { StoreProduct } from "@/lib/queries";

export function FeaturedCarousel({ products }: { products: StoreProduct[] }) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (dir: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = Math.min(track.clientWidth * 0.8, 600);
    track.scrollBy({ left: dir * amount, behavior: "smooth" });
  };

  if (products.length === 0) return null;

  return (
    <section className="py-20 md:py-28">
      <div className="container-site">
        <Reveal>
          <div className="mb-10 flex items-end justify-between">
            <div>
              <p className="text-sm tracking-widest text-gold">منتخب ورنا</p>
              <h2 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">
                محصولات ویژه
              </h2>
            </div>
            <div className="hidden gap-2 md:flex">
              {/* RTL: "next" visually goes right → scroll left */}
              <button
                onClick={() => scroll(-1)}
                aria-label="قبلی"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-elevated text-foreground transition-colors hover:border-gold hover:text-gold"
              >
                <ChevronRight size={18} aria-hidden />
              </button>
              <button
                onClick={() => scroll(1)}
                aria-label="بعدی"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-elevated text-foreground transition-colors hover:border-gold hover:text-gold"
              >
                <ChevronLeft size={18} aria-hidden />
              </button>
            </div>
          </div>
        </Reveal>

        <div
          ref={trackRef}
          className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {products.map((p, i) => (
            <div key={p.id} className="w-64 shrink-0 snap-start sm:w-72">
              <ProductCard product={p} priority={i < 2} />
            </div>
          ))}
        </div>

        <Reveal className="mt-8 text-center">
          <Link href="/products" className="text-sm text-gold underline-offset-4 hover:underline">
            مشاهده همه محصولات
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
