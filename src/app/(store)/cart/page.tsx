import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/session";
import { getUserCart } from "@/lib/session";
import { getCartWithProducts } from "@/lib/cart";
import { CartPageClient } from "@/components/cart/CartPageClient";

export const metadata: Metadata = {
  title: "سبد خرید | ورنا",
  description: "سبد خرید شما در فروشگاه ورنا.",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const user = await getCurrentUser();
  const dbLines = user
    ? await getCartWithProducts((await getUserCart(user.id)).id)
    : null;

  return <CartPageClient signedIn={!!user} initialLines={dbLines} />;
}
