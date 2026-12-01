import Link from "next/link";
import Image from "next/image";
import { Phone, Mail, MapPin, ShieldCheck } from "lucide-react";
import { NewsletterForm } from "./NewsletterForm";
import { getSettings } from "@/lib/settings";

const quickLinks = [
  { href: "/products", label: "همه محصولات" },
  { href: "/men", label: "کیف مردانه" },
  { href: "/women", label: "کیف زنانه" },
  { href: "/about", label: "درباره ما" },
  { href: "/contact", label: "تماس با ما" },
];

const serviceLinks = [
  { href: "/shipping", label: "ارسال" },
  { href: "/returns", label: "بازگشت کالا" },
  { href: "/guide", label: "راهنمای خرید" },
];

export async function Footer() {
  const settings = await getSettings();
  return (
    <footer className="border-t border-elevated bg-surface">
      <div className="container-site grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-4">
        {/* About */}
        <div>
          <div className="flex items-center gap-3">
            <Image src="/logo.jpeg" alt="لوگوی ورنا" width={44} height={44} className="h-11 w-11 rounded-full border border-gold-dark object-cover" />
            <p className="font-display text-2xl font-bold text-gold-light">ورنا</p>
          </div>
          <p className="mt-4 text-sm leading-7 text-muted">
            ورنا، خانه کیف‌های چرم طبیعی؛ هر کیف با دست دوخته می‌شود و از
            بهترین چرم گاوی تولید می‌گردد تا سال‌ها همراه شما باشد.
          </p>
        </div>

        {/* Quick links */}
        <nav aria-label="دسترسی سریع">
          <p className="mb-4 font-bold text-foreground">دسترسی سریع</p>
          <ul className="flex flex-col gap-2">
            {quickLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-sm text-muted transition-colors hover:text-gold">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Customer service */}
        <nav aria-label="خدمات مشتریان">
          <p className="mb-4 font-bold text-foreground">خدمات مشتریان</p>
          <ul className="flex flex-col gap-2">
            {serviceLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="text-sm text-muted transition-colors hover:text-gold">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-5 flex flex-col gap-2 text-sm text-muted">
            <li className="flex items-center gap-2">
              <Phone size={15} className="text-gold" aria-hidden />
              {settings.supportPhone}
            </li>
            <li className="flex items-center gap-2">
              <Mail size={15} className="text-gold" aria-hidden />
              {settings.supportEmail}
            </li>
            <li className="flex items-center gap-2">
              <MapPin size={15} className="text-gold" aria-hidden />
              {settings.storeAddress}
            </li>
          </ul>
        </nav>

        {/* Newsletter + trust */}
        <div>
          <p className="mb-4 font-bold text-foreground">خبرنامه ورنا</p>
          <NewsletterForm />
          <div className="mt-8 flex items-center gap-3">
            <div
              role="img"
              aria-label="نماد اعتماد الکترونیکی (اینماد)"
              className="flex h-16 w-16 items-center justify-center rounded-lg border border-elevated bg-elevated text-center text-[10px] text-muted"
            >
              اینماد
            </div>
            <div
              role="img"
              aria-label="نماد ساماندهی"
              className="flex h-16 w-16 items-center justify-center rounded-lg border border-elevated bg-elevated text-center text-[10px] text-muted"
            >
              ساماندهی
            </div>
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-muted">
            <ShieldCheck size={15} className="text-gold" aria-hidden />
            پرداخت امن با زرین‌پال
          </p>
        </div>
      </div>

      <div className="border-t border-elevated py-5 text-center text-xs text-muted">
        © ۱۴۰۴ فروشگاه ورنا — تمامی حقوق محفوظ است.
      </div>
    </footer>
  );
}
