import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "تماس با ما | ورنا",
  description: "راه‌های ارتباط با پشتیبانی ورنا؛ تلفن، ایمیل و آدرس.",
};

export default function ContactPage() {
  return (
    <div className="container-site max-w-3xl py-16 md:py-24">
      <p className="text-sm tracking-widest text-gold">پشتیبانی</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">تماس با ما</h1>
      <div className="mt-8 space-y-4 leading-8 text-muted">
        <p>تلفن پشتیبانی: ۰۲۱-۹۱۰۰۲۰۳۰ (شنبه تا پنجشنبه، ۹ تا ۱۸)</p>
        <p>ایمیل: support@verna.example</p>
        <p>آدرس کارگاه: تهران، خیابان ولیعصر، کوچه صنعت، پلاک ۱۲</p>
      </div>
    </div>
  );
}
