import type { Metadata } from "next";
import { WishlistGrid } from "@/components/product/WishlistGrid";

export const metadata: Metadata = {
  title: "علاقه‌مندی‌ها | ورنا",
  description: "محصولات مورد علاقه شما در فروشگاه ورنا.",
  robots: { index: false, follow: true },
};

export default function WishlistPage() {
  return (
    <div className="container-site py-10">
      <header className="mb-8">
        <h1 className="font-display text-3xl text-gold-light md:text-4xl">علاقه‌مندی‌ها</h1>
        <p className="mt-3 text-sm text-muted">
          محصولاتی که پسندیده‌اید اینجا ذخیره می‌شوند؛ پس از ورود به حساب کاربری، به پروفایل شما متصل خواهد شد.
        </p>
      </header>
      <WishlistGrid />
    </div>
  );
}
