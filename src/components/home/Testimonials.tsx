import { Star } from "lucide-react";
import { Reveal } from "./Reveal";

const testimonials = [
  {
    name: "سارا محمدی",
    city: "تهران",
    text: "کیف دستی گلنار را برای تولد خودم خریدم؛ کیفیت چرم و دوختش از انتظارم هم بالاتر بود. بسته‌بندی هم واقعاً شیک بود.",
  },
  {
    name: "امیر حسینی",
    city: "اصفهان",
    text: "کوله داریوش را برای محیط کار گرفتم. لپ‌تاپ جا می‌شود، ظاهرش رسمی است و بعد از شش ماه هنوز مثل روز اول است.",
  },
  {
    name: "نگار کریمی",
    city: "شیراز",
    text: "بوی چرم طبیعی که بسته را باز کردم، همه‌چیز را می‌گفت. ارسال سریع و پشتیبانی هم خیلی خوب پاسخ داد.",
  },
];

export function Testimonials() {
  return (
    <section className="border-y border-elevated bg-surface py-20 md:py-28">
      <div className="container-site">
        <Reveal className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
            نظر مشتریان ورنا
          </h2>
        </Reveal>
        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.map((t, i) => (
            <Reveal key={t.name} delay={i * 0.1}>
              <figure className="flex h-full flex-col gap-4 rounded-xl border border-elevated bg-elevated p-6">
                <div className="flex gap-1 text-gold" aria-label="امتیاز پنج از پنج">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star key={s} size={15} fill="currentColor" aria-hidden />
                  ))}
                </div>
                <blockquote className="flex-1 text-sm leading-7 text-foreground/90">
                  {t.text}
                </blockquote>
                <figcaption className="text-xs text-muted">
                  {t.name} — {t.city}
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
