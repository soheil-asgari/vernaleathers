import type { Metadata } from "next";
import { openGraphFor } from "@/lib/seo";
import { getStaticPage } from "@/lib/staticPages";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = {
  alternates: { canonical: "/contact" },
  title: "تماس با ما",
  description: "راه‌های ارتباط با پشتیبانی ورنا؛ تلفن، ایمیل و آدرس.",
  openGraph: openGraphFor({
    path: "/contact",
    title: "تماس با ما",
    description: "راه‌های ارتباط با پشتیبانی ورنا؛ تلفن، ایمیل و آدرس.",
  }),
};

export default async function ContactPage() {
  // Contact info always comes from store settings (editable in admin settings).
  const settings = await getSettings();
  // Optional extra body edited in the admin panel; shown after the contact info.
  const page = await getStaticPage("contact");

  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <p className="text-sm tracking-widest text-gold">پشتیبانی</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">تماس با ما</h1>
      <div className="mt-8 space-y-4 leading-8 text-muted">
        <p>تلفن پشتیبانی: {settings.supportPhone}</p>
        <p>
          ایمیل:{" "}
          <a href={`mailto:${settings.supportEmail}`} className="text-gold hover:text-gold-light" dir="ltr">
            {settings.supportEmail}
          </a>
        </p>
        <p>آدرس کارگاه: {settings.storeAddress || "تهران، ایران"}</p>
      </div>
      {page?.bodyHtml && (
        <div className="mt-8" dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
      )}
    </div>
  );
}
