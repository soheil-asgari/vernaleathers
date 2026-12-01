import Image from "next/image";
import Link from "next/link";
import { parseGalleryImages, type StoreSettings } from "@/lib/settings";
import { Reveal } from "./Reveal";

/**
 * "ورنا در قاب" homepage gallery — fully self-hosted (no Instagram embed/API).
 * Images link to the store's Instagram URL when set; elegant CSS placeholders
 * (no icons) are shown until images are uploaded.
 */
export function GalleryStrip({ settings }: { settings: StoreSettings }) {
  const images = parseGalleryImages(settings.galleryImages);
  const url = settings.instagramUrl.trim();
  const linkProps = {
    target: "_blank",
    rel: "noopener noreferrer nofollow",
  } as const;

  return (
    <section className="container-site py-20 md:py-28">
      <Reveal className="mb-10 text-center">
        <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
          ورنا در قاب
        </h2>
        <p className="mt-2 text-sm text-muted">
          {url ? (
            <Link
              href={url}
              {...linkProps}
              className="text-gold transition-colors hover:text-gold-light"
            >
              لحظه‌های چرم ورنا را در اینستاگرام دنبال کنید
            </Link>
          ) : (
            "لحظه‌های چرم ورنا را دنبال کنید"
          )}
        </p>
      </Reveal>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {images.length === 0
          ? Array.from({ length: 6 }).map((_, i) => (
              <Reveal key={i} delay={(i % 6) * 0.05}>
                <div
                  className="aspect-square w-full rounded-lg border border-gold/20 bg-[radial-gradient(ellipse_60%_60%_at_50%_45%,rgba(201,162,75,0.14)_0%,rgba(21,21,21,1)_75%)]"
                  role="img"
                  aria-label={`تصویر گالری ورنا ${i + 1} (به‌زودی)`}
                />
              </Reveal>
            ))
          : images.map((img, i) => {
              const inner = (
                <>
                  <Image
                    src={img.url}
                    alt={img.alt || `تصویر گالری ورنا ${i + 1}`}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 17vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    unoptimized={img.url.startsWith("/uploads/")}
                  />
                  <div className="absolute inset-0 bg-gold/0 transition-colors duration-300 group-hover:bg-gold/10" />
                  <div className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-gold/0 transition-all duration-300 group-hover:ring-gold/60" />
                </>
              );
              return (
                <Reveal key={img.url} delay={(i % 6) * 0.05}>
                  {url ? (
                    <Link href={url} {...linkProps} className="group relative block aspect-square overflow-hidden rounded-lg border border-elevated" aria-label={`مشاهده در اینستاگرام — ${img.alt || `تصویر ${i + 1}`}`}>
                      {inner}
                    </Link>
                  ) : (
                    <div className="group relative aspect-square overflow-hidden rounded-lg border border-elevated">
                      {inner}
                    </div>
                  )}
                </Reveal>
              );
            })}
      </div>

      {url && (
        <Reveal className="mt-8 text-center">
          <Link
            href={url}
            {...linkProps}
            className="inline-flex h-11 items-center rounded-lg border border-gold px-8 text-sm font-medium text-gold transition-colors hover:bg-gold hover:text-background"
          >
            دنبال کنید
          </Link>
        </Reveal>
      )}
    </section>
  );
}
