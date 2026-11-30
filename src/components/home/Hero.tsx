import Link from "next/link";
import { ProductImage } from "@/components/ui/ProductImage";
import { Reveal } from "./Reveal";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      {/* Background placeholder image with gold gradient overlay */}
      <div className="absolute inset-0">
        <div className="h-full w-full opacity-40">
          <ProductImage
            src={null}
            alt="کیف چرم طبیعی ورنا"
            width={1600}
            height={700}
            className="h-full w-full rounded-none border-0 object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-l from-background/95 via-background/80 to-background/40" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-background/60" />
      </div>

      <div className="container-site relative flex min-h-[70vh] flex-col items-start justify-center gap-6 py-24 md:min-h-[78vh]">
        <Reveal>
          <p className="text-sm font-medium tracking-widest text-gold">
            چرم طبیعی — دوخت دست — ضمانت اصالت
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="max-w-2xl font-display text-4xl font-bold leading-[1.3] text-foreground md:text-6xl md:leading-[1.25]">
            هنرِ دست، در قابِ چرم
          </h1>
        </Reveal>
        <Reveal delay={0.2}>
          <p className="max-w-xl leading-8 text-muted md:text-lg">
            هر کیف ورنا از چرم طبیعی گاویِ درجه‌یک و با دوخت دست ساخته می‌شود؛
            قطعه‌ای که با گذر زمان زیباتر می‌شود و سال‌ها همراه شما می‌ماند.
          </p>
        </Reveal>
        <Reveal delay={0.3}>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link
              href="/categories/mens-bags"
              className="inline-flex h-12 items-center rounded-lg bg-gold px-8 font-medium text-background transition-colors hover:bg-gold-light"
            >
              کیف مردانه
            </Link>
            <Link
              href="/categories/womens-bags"
              className="inline-flex h-12 items-center rounded-lg border border-gold px-8 font-medium text-gold transition-colors hover:bg-gold hover:text-background"
            >
              کیف زنانه
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
