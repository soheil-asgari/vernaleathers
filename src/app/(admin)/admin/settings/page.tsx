import { getAdminSettings } from "@/app/(admin)/admin/settings";
import { requireAdmin } from "@/lib/admin";
import { getEnv } from "@/lib/env";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const metadata = { title: "تنظیمات" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getAdminSettings();

  let zarinpalStatus = "غیرفعال (مرچنت‌کد تنظیم نشده)";
  try {
    const env = getEnv();
    zarinpalStatus = env.ZARINPAL_MERCHANT_ID ? "متصل" : zarinpalStatus;
  } catch {
    /* env incomplete — show default */
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">تنظیمات فروشگاه</h1>
      <SettingsForm settings={{ ...settings, zarinpalStatus }} />
    </div>
  );
}
