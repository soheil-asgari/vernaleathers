import type { Metadata } from "next";
import { openGraphFor } from "@/lib/seo";
import { getStaticPage } from "@/lib/staticPages";

export const metadata: Metadata = {
  alternates: { canonical: "/returns" },
  title: "بازگشت کالا",
  description: "شرایط بازگشت کالا و ضمانت محصولات ورنا.",
  openGraph: openGraphFor({
    path: "/returns",
    title: "بازگشت کالا",
    description: "شرایط بازگشت کالا و ضمانت محصولات ورنا.",
  }),
};

// Fallback hardcoded content, used when the page has no DB record yet.
const FALLBACK_HTML = `
  <h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">بازگشت کالا</h1>
  <div class="mt-8 space-y-5 leading-8 text-muted">
    <p>تا ۷ روز پس از تحویل، در صورت استفاده‌نشدن و سالم بودن بسته‌بندی، امکان بازگشت کالا وجود دارد.</p>
    <p>دو سال ضمانت دوخت، زیپ و یراق برای تمام محصولات ورنا اعتبار دارد.</p>
    <p>برای ثبت درخواست بازگشت، با پشتیبانی تماس بگیرید یا به ایمیل support@verna.example پیام دهید.</p>
  </div>
`;

export default async function ReturnsPage() {
  const page = await getStaticPage("returns");
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <div dangerouslySetInnerHTML={{ __html: page?.bodyHtml ?? FALLBACK_HTML }} />
    </div>
  );
}
