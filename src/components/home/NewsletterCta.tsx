import { NewsletterForm } from "@/components/layout/NewsletterForm";
import { Reveal } from "./Reveal";

export function NewsletterCta() {
  return (
    <section className="container-site pb-24">
      <Reveal>
        <div className="rounded-2xl border border-gold/25 bg-gradient-to-l from-elevated to-surface p-10 text-center md:p-16">
          <h2 className="font-display text-2xl font-bold text-gold-light md:text-3xl">
            از تخفیف‌ها و محصولات تازه زودتر باخبر شوید
          </h2>
          <p className="mx-auto mt-3 max-w-md leading-7 text-muted">
            ایمیل خود را وارد کنید تا کالکشن‌های جدید و پیشنهادهای ویژه ورنا را
            اول از همه ببینید.
          </p>
          <div className="mx-auto mt-8 max-w-md">
            <NewsletterForm />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
