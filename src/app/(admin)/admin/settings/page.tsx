import { getAdminSettings } from "@/app/(admin)/admin/settings";
import { requireAdmin } from "@/lib/admin";
import { SettingsForm } from "@/components/admin/SettingsForm";

export const metadata = { title: "تنظیمات" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const settings = await getAdminSettings();

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl text-gold-light">تنظیمات فروشگاه</h1>
      <SettingsForm settings={settings} />
    </div>
  );
}
