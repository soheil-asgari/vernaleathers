import type { MetadataRoute } from "next";

/**
 * While NEXT_PUBLIC_ENV is not "production" the whole site is noindex
 * (staging). Go-live: set NEXT_PUBLIC_ENV=production and rebuild.
 */
export default function robots(): MetadataRoute.Robots {
  const isProduction = process.env.NEXT_PUBLIC_ENV === "production";
  if (!isProduction) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/checkout", "/api", "/payment"],
      },
    ],
    sitemap: "https://vernaleathers.ir/sitemap.xml",
  };
}
