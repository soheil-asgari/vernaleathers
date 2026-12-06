import { ProductImage } from "@/components/ui/ProductImage";
import { getSettings } from "@/lib/settings";
import { Reveal } from "./Reveal";

/**
 * Home page "داستان ورنا" (brand story) section. All copy and the image are
 * editable from admin settings; the CSS placeholder shows only when no image
 * is uploaded (ProductImage renders it for a null src).
 */
export async function BrandStory() {
  const s = await getSettings();
  const image = s.brandStoryImage || null;
  return (
    <section className="container-site grid items-center gap-10 py-20 md:grid-cols-2 md:py-28">
      <Reveal>
        <div>
          <p className="text-sm tracking-widest text-gold">{s.brandStoryLabel}</p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-snug text-foreground md:text-4xl">
            {s.brandStoryHeading}
          </h2>
          <div className="mt-6 space-y-4 leading-8 text-muted">
            <p>{s.brandStoryParagraph1}</p>
            <p>{s.brandStoryParagraph2}</p>
          </div>
          <p className="mt-8 font-display text-lg text-gold-light">{s.brandStoryQuote}</p>
        </div>
      </Reveal>
      <Reveal delay={0.15}>
        <ProductImage
          src={image}
          alt="کارگاه چرم ورنا"
          width={800}
          height={800}
          className="aspect-square w-full border-gold/20"
        />
      </Reveal>
    </section>
  );
}
