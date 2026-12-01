import { prisma } from "./prisma";

/**
 * DB-backed store settings. Editable in the admin panel.
 * Amounts are in Toman. SMS config keys are kept here so providers can be
 * swapped without redeploy; ZarinPal status is env-only (read-only in UI).
 */

export interface StoreSettings {
  storeName: string;
  supportPhone: string;
  supportEmail: string;
  shippingStandard: number;
  shippingExpress: number;
  freeShippingThreshold: number;
  /** Low-stock alert threshold (variants with stock <= this are flagged). */
  lowStockThreshold: number;
  /** SMS: provider + origin (api key stays in env). */
  smsProvider: string;
  smsSenderName: string;
  smsOrderUpdates: boolean;
  /** Announcement bar messages, one per line (homepage, above the header). */
  announcementMessages: string;
  /** Homepage content blocks. */
  heroTitle: string;
  heroSubtitle: string;
  showFeatured: boolean;
  showNewArrivals: boolean;
  showTestimonials: boolean;
  showGallery: boolean;
  /** Instagram profile URL for the "ورنا در قاب" gallery links (empty = no links). */
  instagramUrl: string;
  /** Ordered gallery images as JSON: GalleryImage[] (max 6). */
  galleryImages: string;
}

export interface GalleryImage {
  url: string;
  alt: string;
}

/** Parse the gallery JSON setting; invalid entries are dropped, capped at 6. */
export function parseGalleryImages(json: string): GalleryImage[] {
  try {
    const raw: unknown = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (it): it is GalleryImage =>
          !!it &&
          typeof it === "object" &&
          typeof (it as GalleryImage).url === "string" &&
          (it as GalleryImage).url !== ""
      )
      .slice(0, 6)
      .map((it) => ({ url: it.url, alt: typeof it.alt === "string" ? it.alt : "" }));
  } catch {
    return [];
  }
}

const DEFAULTS: StoreSettings = {
  storeName: "ورنا",
  supportPhone: "۰۲۱-۹۱۰۰۰۰۰۰",
  supportEmail: "support@verna.example",
  shippingStandard: 60_000,
  shippingExpress: 120_000,
  freeShippingThreshold: 5_000_000,
  lowStockThreshold: 5,
  smsProvider: "console",
  smsSenderName: "Verna",
  smsOrderUpdates: true,
  announcementMessages: "ارسال رایگان برای سفارش‌های بالای ۵٬۰۰۰٬۰۰۰ تومان\nضمانت اصالت چرم طبیعی\nدوخت دست، تولید ایران",
  heroTitle: "چرم طبیعی، ماندگار و اصیل",
  heroSubtitle: "کیف‌های دست‌ساز ورنا با ضمانت اصالت چرم و ارسال سریع به سراسر کشور",
  showFeatured: true,
  showNewArrivals: true,
  showTestimonials: true,
  showGallery: true,
  instagramUrl: "",
  galleryImages: "[]",
};

const NUMERIC_KEYS = new Set([
  "shippingStandard",
  "shippingExpress",
  "freeShippingThreshold",
  "lowStockThreshold",
]);
const BOOL_KEYS = new Set([
  "smsOrderUpdates",
  "showFeatured",
  "showNewArrivals",
  "showTestimonials",
  "showGallery",
]);

export async function getSettings(): Promise<StoreSettings> {
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULTS } as Record<string, unknown>;
  for (const key of Object.keys(DEFAULTS)) {
    if (!(key in map)) continue;
    if (NUMERIC_KEYS.has(key)) out[key] = Number(map[key]);
    else if (BOOL_KEYS.has(key)) out[key] = map[key] === "true";
    else out[key] = map[key];
  }
  return out as unknown as StoreSettings;
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
