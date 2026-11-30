import { ProductImage } from "@/components/ui/ProductImage";
import { Reveal } from "./Reveal";

export function GalleryStrip() {
  return (
    <section className="container-site py-20 md:py-28">
      <Reveal className="mb-10 text-center">
        <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
          ورنا در قاب
        </h2>
        <p className="mt-2 text-sm text-muted">
          لحظه‌های چرم ورنا را در اینستاگرام دنبال کنید
        </p>
      </Reveal>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Reveal key={i} delay={i * 0.05}>
            <ProductImage
              src={null}
              alt={`تصویر گالری ورنا ${i + 1}`}
              width={300}
              height={300}
              className="aspect-square w-full"
            />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
