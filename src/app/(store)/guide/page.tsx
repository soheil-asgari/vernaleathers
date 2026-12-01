import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "راهنمای خرید | ورنا",
  description: "راهنمای گام‌به‌گام خرید از فروشگاه ورنا و نگهداری از کیف چرم.",
};

export default function GuidePage() {
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <h1 className="font-display text-3xl font-bold text-foreground md:text-4xl">راهنمای خرید</h1>
      <div className="mt-8 space-y-5 leading-8 text-muted">
        <p>۱. محصول را انتخاب و در سبد خرید قرار دهید؛ برای انتخاب رنگ و موجودی، گزینه‌های محصول را ببینید.</p>
        <p>۲. فرم خرید را تکمیل و پرداخت را از طریق درگاه امن انجام دهید.</p>
        <p>۳. پس از تأیید پرداخت، کد پیگیری سفارش برای شما پیامک می‌شود.</p>
        <p>برای نگهداری کیف چرم، آن را دور از نور مستقیم آفتاب و رطوبت نگه دارید و هر چند ماه با واکس چرم تغذیه کنید.</p>
      </div>
    </div>
  );
}
