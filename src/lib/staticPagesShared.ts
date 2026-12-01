/** Client-safe static page definitions shared by admin and storefront. */

export interface StaticPageDef {
  slug: string;
  /** Persian label shown in the admin list. */
  label: string;
  /** Storefront path. */
  href: string;
  /** Fallback SEO description when no DB record exists. */
  fallbackTitle: string;
  fallbackDescription: string;
}

export const STATIC_PAGES: StaticPageDef[] = [
  {
    slug: "about",
    label: "درباره ما",
    href: "/about",
    fallbackTitle: "درباره ما",
    fallbackDescription: "داستان ورنا؛ خانه کیف‌های چرم طبیعی با دوخت دست و ضمانت اصالت.",
  },
  {
    slug: "contact",
    label: "تماس با ما",
    href: "/contact",
    fallbackTitle: "تماس با ما",
    fallbackDescription: "راه‌های ارتباط با پشتیبانی ورنا؛ تلفن، ایمیل و آدرس.",
  },
  {
    slug: "shipping",
    label: "شیوه ارسال",
    href: "/shipping",
    fallbackTitle: "شیوه ارسال",
    fallbackDescription: "اطلاعات ارسال سفارش‌های ورنا به سراسر ایران.",
  },
  {
    slug: "returns",
    label: "بازگشت کالا",
    href: "/returns",
    fallbackTitle: "بازگشت کالا",
    fallbackDescription: "شرایط بازگشت کالا و ضمانت محصولات ورنا.",
  },
  {
    slug: "guide",
    label: "راهنمای خرید",
    href: "/guide",
    fallbackTitle: "راهنمای خرید",
    fallbackDescription: "راهنمای گام‌به‌گام خرید از فروشگاه ورنا و نگهداری از کیف چرم.",
  },
];

export function getStaticPageDef(slug: string): StaticPageDef | undefined {
  return STATIC_PAGES.find((p) => p.slug === slug);
}
