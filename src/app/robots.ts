import type { MetadataRoute } from "next";

/**
 * robots.txt for crawlers. Public pages are always allowed; private,
 * account, checkout and API routes are disallowed. Staging noindex is
 * enforced separately via metadata in layout.tsx (robots: index:false),
 * not by blocking the whole site here — that previously broke Search
 * Console's sitemap fetch.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/checkout", "/api", "/payment", "/auth", "/cart", "/wishlist"],
      },
    ],
    sitemap: "https://vernaleathers.ir/sitemap.xml",
  };
}
