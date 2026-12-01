import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "شیوه ارسال | ورنا",
  description: "اطلاعات ارسال سفارش‌های ورنا به سراسر ایران.",
};

export default function ShippingPage() {
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <h1 className="font-display text-3xl font-bold text-foreground md:text-4xl">شیوه ارسال</h1>
      <div className="mt-8 space-y-5 leading-8 text-muted">
        <p>سفارش‌های ثبت‌شده تا ساعت ۱۴، همان روز کاری ارسال می‌شوند.</p>
        <p>برای سفارش‌های بالای ۳٬۰۰۰٬۰۰۰ تومان، ارسال به سراسر ایران رایگان است.</p>
        <p>ارسال با پست پیشتاز یا تیپاکس انجام می‌شود و بسته‌بندی همه محصولات ضدرطوبت و ضربه است.</p>
      </div>
    </div>
  );
}
