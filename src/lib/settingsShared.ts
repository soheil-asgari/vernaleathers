/**
 * Client-safe settings types and pure helpers. No server imports — client
 * components (SettingsForm, GalleryManager) import from here; DB access
 * stays in settings.ts, which re-exports these.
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
  /** Workshop / store address shown on the contact page and footer. */
  storeAddress: string;
  /** Ordered gallery images as JSON: GalleryImage[] (max 6). */
  galleryImages: string;
  /** Home page "داستان ورنا" (brand story) section content. */
  brandStoryLabel: string;
  brandStoryHeading: string;
  brandStoryParagraph1: string;
  brandStoryParagraph2: string;
  brandStoryQuote: string;
  /** Brand story image URL (/uploads/...); empty = CSS placeholder shown. */
  brandStoryImage: string;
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
