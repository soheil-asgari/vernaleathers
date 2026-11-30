"use server";

import { revalidatePath } from "next/cache";
import { updateAdminSettings } from "@/app/(admin)/admin/settings";
import { requireAdmin } from "@/lib/admin";

export interface SettingsResult {
  ok: boolean;
  error?: string;
}

/** Save store settings from the admin settings form. Audited. */
export async function updateSettingsAction(values: Record<string, string>): Promise<SettingsResult> {
  try {
    await requireAdmin();
    await updateAdminSettings(values);
  } catch {
    return { ok: false, error: "دسترسی ندارید." };
  }
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  // Settings (prices, shipping, banners) affect the whole storefront.
  revalidatePath("/", "layout");
  return { ok: true };
}
