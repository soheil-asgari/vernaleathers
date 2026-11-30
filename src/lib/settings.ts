import { prisma } from "./prisma";

/**
 * DB-backed store settings. Editable later in the admin panel.
 * Keys: storeName, supportPhone, supportEmail, shippingStandard,
 * shippingExpress, freeShippingThreshold (amounts in Toman).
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
}

const DEFAULTS: StoreSettings = {
  storeName: "ورنا",
  supportPhone: "۰۲۱-۹۱۰۰۰۰۰۰",
  supportEmail: "support@verna.example",
  shippingStandard: 60_000,
  shippingExpress: 120_000,
  freeShippingThreshold: 5_000_000,
  lowStockThreshold: 5,
};

export async function getSettings(): Promise<StoreSettings> {
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    storeName: map.storeName ?? DEFAULTS.storeName,
    supportPhone: map.supportPhone ?? DEFAULTS.supportPhone,
    supportEmail: map.supportEmail ?? DEFAULTS.supportEmail,
    shippingStandard: Number(map.shippingStandard ?? DEFAULTS.shippingStandard),
    shippingExpress: Number(map.shippingExpress ?? DEFAULTS.shippingExpress),
    freeShippingThreshold: Number(map.freeShippingThreshold ?? DEFAULTS.freeShippingThreshold),
    lowStockThreshold: Number(map.lowStockThreshold ?? DEFAULTS.lowStockThreshold),
  };
}

export async function setSetting(key: string, value: string) {
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
