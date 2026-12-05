import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Toaster } from "@/components/ui/Toast";

// Self-hosted Vazirmatn — no CDN/external font requests.
const vazirmatn = localFont({
  src: [
    { path: "../fonts/vazirmatn/Vazirmatn-Thin.woff2", weight: "100", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-ExtraLight.woff2", weight: "200", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-Light.woff2", weight: "300", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-Regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-Medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-SemiBold.woff2", weight: "600", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-Bold.woff2", weight: "700", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-ExtraBold.woff2", weight: "800", style: "normal" },
    { path: "../fonts/vazirmatn/Vazirmatn-Black.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-vazirmatn",
  display: "swap",
  preload: true,
});

import { OG_IMAGE } from "@/lib/seo";
import { SITE_URL } from "@/lib/siteUrl";

// Staging (NEXT_PUBLIC_ENV !== "production"): keep the site out of search
// indexes until go-live. Inlined at build time. Production pages are fully
// indexable.
const isProduction = process.env.NEXT_PUBLIC_ENV === "production";

// Native viewport: without this the browser renders at a desktop width on
// mobile and the user must pinch-zoom out to see the full layout.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  ...(isProduction
    ? { robots: { index: true, follow: true } }
    : { robots: { index: false, follow: false } }),
  title: {
    default: "ورنا | فروشگاه کیف چرم اصل",
    template: "%s | ورنا",
  },
  description:
    "ورنا، فروشگاه آنلاین کیف‌های چرم طبیعی زنانه و مردانه. کیف دوشی، کوله‌پشتی، کیف دستی و کیف اداری با ضمانت اصالت چرم.",
  keywords: ["کیف چرم", "کیف چرم طبیعی", "کیف دستی زنانه", "کوله پشتی مردانه", "ورنا"],
  icons: { icon: "/logo.jpeg" },
  // No root canonical / og:url: every indexable page declares its own.
  // A root-level canonical: "/" was inherited by non-home pages and pointed
  // their canonical at the homepage.
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "ورنا",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "ورنا | فروشگاه کیف چرم اصل",
    description:
      "کیف‌های چرم طبیعی زنانه و مردانه با ضمانت اصالت و ارسال سریع.",
    images: [OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.variable}>
      <body className="min-h-screen bg-background text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
