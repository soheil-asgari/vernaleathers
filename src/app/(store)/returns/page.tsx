import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "بازگشت کالا | ورنا",
  description: "شرایط بازگشت کالا و ضمانت محصولات ورنا.",
};

export default function ReturnsPage() {
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <h1 className="font-display text-3xl font-bold text-foreground md:text-4xl">بازگشت کالا</h1>
      <div className="mt-8 space-y-5 leading-8 text-muted">
        <p>تا ۷ روز پس از تحویل، در صورت استفاده‌نشدن و سالم بودن بسته‌بندی، امکان بازگشت کالا وجود دارد.</p>
        <p>دو سال ضمانت دوخت، زیپ و یراق برای تمام محصولات ورنا اعتبار دارد.</p>
        <p>برای ثبت درخواست بازگشت، با پشتیبانی تماس بگیرید یا به ایمیل support@verna.example پیام دهید.</p>
      </div>
    </div>
  );
}
