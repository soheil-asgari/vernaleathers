"use client";

import { useState } from "react";
import { ProductImage } from "@/components/ui/ProductImage";
import { cn } from "@/lib/cn";

interface GalleryImage {
  url: string | null;
  alt: string;
}

/**
 * Product image gallery with thumbnails and hover zoom.
 * Placeholder-aware: a single null image renders the elegant placeholder.
 */
export function ProductGallery({ images, productName }: { images: GalleryImage[]; productName: string }) {
  const items: GalleryImage[] = images.length > 0 ? images : [{ url: null, alt: productName }];
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  return (
    <div className="flex flex-col-reverse gap-4 sm:flex-row">
      {/* Thumbnails */}
      {items.length > 1 && (
        <div className="flex gap-3 sm:flex-col" role="tablist" aria-label="تصاویر محصول">
          {items.map((img, i) => (
            <button
              key={i}
              role="tab"
              aria-selected={i === active}
              aria-label={`تصویر ${i + 1} از ${items.length}`}
              onClick={() => setActive(i)}
              className={cn(
                "h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition-colors",
                i === active ? "border-gold" : "border-elevated hover:border-gold/50"
              )}
            >
              <ProductImage src={img.url} alt={img.alt} width={80} height={80} className="h-full w-full" />
            </button>
          ))}
        </div>
      )}

      {/* Main image with hover zoom */}
      <div
        className="relative flex-1 overflow-hidden rounded-xl border border-elevated bg-surface"
        onMouseEnter={() => setZoom(true)}
        onMouseLeave={() => setZoom(false)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * 100;
          const y = ((e.clientY - rect.top) / rect.height) * 100;
          setOrigin(`${x}% ${y}%`);
        }}
      >
        <div
          className="transition-transform duration-200"
          style={{
            transform: zoom && items[active].url ? "scale(1.8)" : "scale(1)",
            transformOrigin: origin,
          }}
        >
          <ProductImage
            src={items[active].url}
            alt={items[active].alt}
            width={800}
            height={800}
            priority
            className="aspect-square w-full"
          />
        </div>
        {items[active].url && (
          <span className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-background/80 px-3 py-1 text-xs text-muted">
            برای بزرگ‌نمایی، نشانگر را روی تصویر نگه دارید
          </span>
        )}
      </div>
    </div>
  );
}
