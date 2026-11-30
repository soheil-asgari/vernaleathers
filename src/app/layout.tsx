import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ورنا | فروشگاه کیف چرم اصل",
    template: "%s | ورنا",
  },
  description:
    "ورنا، فروشگاه آنلاین کیف‌های چرم طبیعی زنانه و مردانه. کیف دوشی، کوله‌پشتی، کیف دستی و کیف اداری با ضمانت اصالت چرم.",
  keywords: ["کیف چرم", "کیف چرم طبیعی", "کیف دستی زنانه", "کوله پشتی مردانه", "ورنا"],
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
    <html lang="fa" dir="rtl">
      <head>
        <link rel="stylesheet" href="/fonts/vazirmatn/font-face.css" />
      </head>
      <body className="min-h-screen bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
