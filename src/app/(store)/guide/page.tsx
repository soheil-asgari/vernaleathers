import type { Metadata } from "next";
import { openGraphFor } from "@/lib/seo";
import { getStaticPage } from "@/lib/staticPages";

export const metadata: Metadata = {
  title: "راهنمای خرید",
  alternates: { canonical: "/guide" },
  description: "راهنمای گام‌به‌گام خرید از فروشگاه ورنا و نگهداری از کیف چرم.",
  openGraph: openGraphFor({
    path: "/guide",
    title: "راهنمای خرید",
    description: "راهنمای گام‌به‌گام خرید از فروشگاه ورنا و نگهداری از کیف چرم.",
  }),
};

// Fallback hardcoded content, used when the page has no DB record yet.
const FALLBACK_HTML = `
  <h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">راهنمای خرید</h1>
  <div class="mt-8 space-y-5 leading-8 text-muted">
    <p>۱. محصول را انتخاب و در سبد خرید قرار دهید؛ برای انتخاب رنگ و موجودی، گزینه‌های محصول را ببینید.</p>
    <p>۲. فرم خرید را تکمیل و پرداخت را از طریق درگاه امن انجام دهید.</p>
    <p>۳. پس از تأیید پرداخت، کد پیگیری سفارش برای شما پیامک می‌شود.</p>
    <p>برای نگهداری کیف چرم، آن را دور از نور مستقیم آفتاب و رطوبت نگه دارید و هر چند ماه با واکس چرم تغذیه کنید.</p>
  </div>
`;

export default async function GuidePage() {
  const page = await getStaticPage("guide");
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <div dangerouslySetInnerHTML={{ __html: page?.bodyHtml ?? FALLBACK_HTML }} />
    </div>
  );
}
