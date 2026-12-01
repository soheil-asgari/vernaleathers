import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "درباره ما | ورنا",
  description: "داستان ورنا؛ خانه کیف‌های چرم طبیعی با دوخت دست و ضمانت اصالت.",
};

export default function AboutPage() {
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <p className="text-sm tracking-widest text-gold">داستان ورنا</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">از یک کارگاه کوچک، تا خانه‌ی چرم ایران</h1>
      <div className="mt-8 space-y-5 leading-8 text-muted">
        <p>
          ورنا با یک باور ساده شروع شد: کیف خوب، خریدِ یک‌بار برای سال‌هاست. ما در کارگاه خودمان چرم طبیعی را انتخاب
          می‌کنیم، برش می‌دهیم و با دوخت دست به زندگی می‌آوریم.
        </p>
        <p>
          هر کیف پیش از ارسال، چند مرحله کنترل کیفیت را می‌گذراند؛ از یکدست‌بودن رنگ چرم تا روانی زیپ و استحکام بندها.
          نتیجه، قطعه‌ای است که می‌توانید با اطمینان سال‌ها همراه داشته باشید.
        </p>
        <p>
          همه محصولات ورنا از چرم طبیعی گاویِ دباغی‌شده تولید می‌شوند و با دو سال ضمانت دوخت، زیپ و یراق عرضه می‌گردند.
        </p>
      </div>
      <p className="mt-10 font-display text-lg text-gold-light">«چرم، کهنه نمی‌شود؛ پخته می‌شود.»</p>
    </div>
  );
}
