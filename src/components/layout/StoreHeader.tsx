import { getCategoryTree } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { toFa } from "@/lib/toFa";
import { Header } from "./Header";

export async function StoreHeader() {
  const [categoryGroups, user] = await Promise.all([getCategoryTree(), getCurrentUser()]);

  // Announcement messages are admin-editable store settings (one per line).
  // The header renders them on the homepage only.
  const settings = await getSettings();
  const announcements = settings.announcementMessages
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line.replace(
        /(\d[\d,،_]*)/,
        (m) => toFa(m.replace(/[,،_]/g, "٬"))
      )
    );

  return (
    <Header
      categoryGroups={categoryGroups}
      signedIn={!!user}
      userName={user?.name ?? null}
      announcements={announcements}
    />
  );
}
