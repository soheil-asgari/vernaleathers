import Image from "next/image";
import { ShoppingBag } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ProductImageProps {
  src?: string | null;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
}

/**
 * Shared product image component.
 * Renders an elegant placeholder (dark surface, gold border, bag icon)
 * whenever the image URL is missing — never hardcode image paths in pages.
 */
export function ProductImage({
  src,
  alt,
  width = 400,
  height = 400,
  className,
  priority = false,
}: ProductImageProps) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex items-center justify-center rounded-lg border border-gold/25 bg-elevated",
          className
        )}
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        <ShoppingBag size={48} className="text-gold-dark" aria-hidden />
      </div>
    );
  }

  // Uploaded files under /uploads/ are served directly by Nginx (immutable,
  // 1-year cache). Routing them through /_next/image makes the optimizer
  // re-fetch them via Node's static handler, which 400s during deploy windows
  // — so skip optimization for them (same policy as GalleryManager).
  const unoptimized = src.startsWith("/uploads/");

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      loading={priority ? undefined : "lazy"}
      unoptimized={unoptimized}
      className={cn("rounded-lg object-cover", className)}
    />
  );
}
