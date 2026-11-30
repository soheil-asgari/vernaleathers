import { getSettings, setSetting } from "@/lib/settings";
import { requireAdmin, audit } from "@/lib/admin";

/** Settings for the admin panel — StoreSettings now includes lowStockThreshold. */
export async function getAdminSettings() {
  return getSettings();
}

export async function updateAdminSettings(values: Record<string, string>) {
  const admin = await requireAdmin();
  const before = await getAdminSettings();
  for (const [key, value] of Object.entries(values)) {
    await setSetting(key, value);
  }
  const after = await getAdminSettings();
  await audit(admin.id, "UPDATE", "Setting", "store-settings", { before, after });
}
