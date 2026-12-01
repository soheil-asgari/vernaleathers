import type { Metadata } from "next";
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

// Staging (NEXT_PUBLIC_ENV !== "production"): keep the site out of search
// indexes until go-live. Inlined at build time.
const isProduction = process.env.NEXT_PUBLIC_ENV === "production";

export const metadata: Metadata = {
  ...(isProduction ? {} : { robots: { index: false, follow: false } }),
  title: {
    default: "ورنا | فروشگاه کیف چرم اصل",
    template: "%s | ورنا",
  },
  description:
    "ورنا، فروشگاه آنلاین کیف‌های چرم طبیعی زنانه و مردانه. کیف دوشی، کوله‌پشتی، کیف دستی و کیف اداری با ضمانت اصالت چرم.",
  keywords: ["کیف چرم", "کیف چرم طبیعی", "کیف دستی زنانه", "کوله پشتی مردانه", "ورنا"],
  icons: { icon: "/logo.jpeg" },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    siteName: "ورنا",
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
