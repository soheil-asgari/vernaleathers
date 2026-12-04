import type { Metadata } from "next";
import { openGraphFor } from "@/lib/seo";
import { getStaticPage } from "@/lib/staticPages";

export const metadata: Metadata = {
  title: "درباره ما",
  description: "داستان ورنا؛ خانه کیف‌های چرم طبیعی با دوخت دست و ضمانت اصالت.",
  alternates: { canonical: "/about" },
  openGraph: openGraphFor({
    path: "/about",
    title: "درباره ما",
    description: "داستان ورنا؛ خانه کیف‌های چرم طبیعی با دوخت دست و ضمانت اصالت.",
  }),
};

// Fallback hardcoded content, used when the page has no DB record yet.
const FALLBACK_HTML = `
  <p class="text-sm tracking-widest text-gold">داستان ورنا</p>
  <h1 class="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">از یک کارگاه کوچک، تا خانه‌ی چرم ایران</h1>
  <div class="mt-8 space-y-5 leading-8 text-muted">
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
  <p class="mt-10 font-display text-lg text-gold-light">«چرم، کهنه نمی‌شود؛ پخته می‌شود.»</p>
`;

export default async function AboutPage() {
  const page = await getStaticPage("about");
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <div dangerouslySetInnerHTML={{ __html: page?.bodyHtml ?? FALLBACK_HTML }} />
    </div>
  );
}
