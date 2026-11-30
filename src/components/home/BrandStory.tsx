import { ProductImage } from "@/components/ui/ProductImage";
import { Reveal } from "./Reveal";

export function BrandStory() {
  return (
    <section className="container-site grid items-center gap-10 py-20 md:grid-cols-2 md:py-28">
      <Reveal>
        <div>
          <p className="text-sm tracking-widest text-gold">داستان ورنا</p>
          <h2 className="mt-2 font-display text-3xl font-bold leading-snug text-foreground md:text-4xl">
            از یک کارگاه کوچک، تا خانه‌ی چرم ایران
          </h2>
          <div className="mt-6 space-y-4 leading-8 text-muted">
            <p>
              ورنا با یک باور ساده شروع شد: کیف خوب، خریدِ یک‌بار برای سال‌هاست.
              ما در کارگاه خودمان، چرم طبیعی را انتخاب می‌کنیم، برش می‌دهیم و
              با دوخت دست به زندگی می‌آوریم.
            </p>
            <p>
              هر کیف پیش از ارسال، چند مرحله کنترل کیفیت را می‌گذراند؛ از
              یکدست‌بودن رنگ چرم تا روانی زیپ و استحکام بندها. نتیجه، قطعه‌ای
              است که می‌توانید با اطمینان سال‌ها همراه داشته باشید.
            </p>
          </div>
          <p className="mt-8 font-display text-lg text-gold-light">
            «چرم، کهنه نمی‌شود؛ پخته می‌شود.»
          </p>
        </div>
      </Reveal>
      <Reveal delay={0.15}>
        <ProductImage
          src={null}
          alt="کارگاه چرم ورنا"
          width={800}
          height={800}
          className="aspect-square w-full border-gold/20"
        />
      </Reveal>
    </section>
  );
}
