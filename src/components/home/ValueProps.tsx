import { Award, Hand, ShieldCheck, Truck } from "lucide-react";
import { Reveal } from "./Reveal";

const props = [
  {
    icon: Award,
    title: "۱۰۰٪ چرم طبیعی",
    text: "همه کیف‌ها از چرم طبیعی گاویِ دباغی‌شده تولید می‌شوند و اصالت آن‌ها تضمین‌شده است.",
  },
  {
    icon: Hand,
    title: "دوخت دست",
    text: "هر قطعه با دقت و صبر، دست‌دوز و توسط استادکاران چرم تکمیل می‌شود.",
  },
  {
    icon: ShieldCheck,
    title: "ضمانت دوخت و یراق",
    text: "دو سال ضمانت دوخت، زیپ و یراق برای تمام محصولات ورنا.",
  },
  {
    icon: Truck,
    title: "ارسال رایگان",
    text: "برای سفارش‌های بالای ۳٬۰۰۰٬۰۰۰ تومان، ارسال به سراسر ایران رایگان است.",
  },
];

export function ValueProps() {
  return (
    <section className="border-y border-elevated bg-surface py-20 md:py-28">
      <div className="container-site">
        <Reveal className="mb-12 text-center">
          <h2 className="font-display text-3xl font-bold text-foreground md:text-4xl">
            چرا چرم طبیعی؟
          </h2>
          <p className="mx-auto mt-3 max-w-lg leading-7 text-muted">
            چرم طبیعی با گذر زمان «زنده» می‌ماند؛ هر روز که می‌گذرد زیباتر و
            نرم‌تر از روز اول می‌شود.
          </p>
        </Reveal>
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {props.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.08}>
              <div className="flex flex-col items-center gap-4 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-gold/30 bg-elevated">
                  <p.icon size={26} className="text-gold" aria-hidden />
                </span>
                <h3 className="font-bold text-foreground">{p.title}</h3>
                <p className="text-sm leading-7 text-muted">{p.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
