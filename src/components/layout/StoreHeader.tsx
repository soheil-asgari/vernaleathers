import { getCategoryTree } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { Header } from "./Header";

export async function StoreHeader() {
  const [categoryGroups, user] = await Promise.all([getCategoryTree(), getCurrentUser()]);
  return <Header categoryGroups={categoryGroups} signedIn={!!user} userName={user?.name ?? null} />;
}
