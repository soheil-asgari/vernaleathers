import type { Metadata } from "next";
import { openGraphFor } from "@/lib/seo";
import { getStaticPage } from "@/lib/staticPages";

export const metadata: Metadata = {
  title: "شیوه ارسال",
  alternates: { canonical: "/shipping" },
  description: "اطلاعات ارسال سفارش‌های ورنا به سراسر ایران.",
  openGraph: openGraphFor({
    path: "/shipping",
    title: "شیوه ارسال",
    description: "اطلاعات ارسال سفارش‌های ورنا به سراسر ایران.",
  }),
};

// Fallback hardcoded content, used when the page has no DB record yet.
const FALLBACK_HTML = `
  <h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">شیوه ارسال</h1>
  <div class="mt-8 space-y-5 leading-8 text-muted">
    <p>سفارش‌های ثبت‌شده تا ساعت ۱۴، همان روز کاری ارسال می‌شوند.</p>
    <p>برای سفارش‌های بالای ۳٬۰۰۰٬۰۰۰ تومان، ارسال به سراسر ایران رایگان است.</p>
    <p>ارسال با پست پیشتاز یا تیپاکس انجام می‌شود و بسته‌بندی همه محصولات ضدرطوبت و ضربه است.</p>
  </div>
`;

export default async function ShippingPage() {
  const page = await getStaticPage("shipping");
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <div dangerouslySetInnerHTML={{ __html: page?.bodyHtml ?? FALLBACK_HTML }} />
    </div>
  );
}
