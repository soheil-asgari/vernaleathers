import "server-only";

import { prisma } from "./prisma";
import {
  parseGalleryImages,
  type GalleryImage,
  type StoreSettings,
} from "./settingsShared";

/**
 * DB-backed store settings. Editable in the admin panel.
 * Amounts are in Toman. SMS config keys are kept here so providers can be
 * swapped without redeploy; ZarinPal status is env-only (read-only in UI).
 */

export * from "./settingsShared";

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
  storeAddress: "تهران، خیابان ولیعصر، کوچه صنعت، پلاک ۱۲",
  galleryImages: "[]",
  brandStoryLabel: "داستان ورنا",
  brandStoryHeading: "از یک کارگاه کوچک، تا خانه‌ی چرم ایران",
  brandStoryParagraph1:
    "ورنا با یک باور ساده شروع شد: کیف خوب، خریدِ یک‌بار برای سال‌هاست. ما در کارگاه خودمان، چرم طبیعی را انتخاب می‌کنیم، برش می‌دهیم و با دوخت دست به زندگی می‌آوریم.",
  brandStoryParagraph2:
    "هر کیف پیش از ارسال، چند مرحله کنترل کیفیت را می‌گذراند؛ از یکدست‌بودن رنگ چرم تا روانی زیپ و استحکام بندها. نتیجه، قطعه‌ای است که می‌توانید با اطمینان سال‌ها همراه داشته باشید.",
  brandStoryQuote: "«چرم، کهنه نمی‌شود؛ پخته می‌شود.»",
  brandStoryImage: "",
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
