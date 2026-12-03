import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserCart } from "@/lib/session";
import { getCartWithProducts } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";

export const metadata: Metadata = {
  title: "تسویه حساب | ورنا",
  robots: { index: false, follow: true },
  description: "تکمیل سفارش و پرداخت در فروشگاه ورنا.",
};

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  const cart = await getUserCart(user.id);
  const lines = await getCartWithProducts(cart.id);
  if (lines.length === 0) redirect("/cart");

  const [addresses, settings] = await Promise.all([
    prisma.address.findMany({
      where: { userId: user.id },
      orderBy: { fullName: "asc" },
    }),
    getSettings(),
  ]);

  return (
    <CheckoutClient
      lines={lines}
      addresses={addresses}
      shippingStandard={settings.shippingStandard}
      shippingExpress={settings.shippingExpress}
      freeShippingThreshold={settings.freeShippingThreshold}
    />
  );
}
