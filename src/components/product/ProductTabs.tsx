"use client";

import { useState } from "react";
import type { ProductDetail } from "@/lib/catalog";
import { cn } from "@/lib/cn";

const tabs = [
  { id: "description", label: "توضیحات" },
  { id: "specs", label: "مشخصات" },
  { id: "care", label: "راهنمای نگهداری از چرم" },
  { id: "shipping", label: "ارسال و بازگشت" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function ProductTabs({ product }: { product: ProductDetail }) {
  const [active, setActive] = useState<TabId>("description");

  const specs = [
    { label: "جنس", value: product.material },
    { label: "رنگ", value: product.color },
    { label: "ابعاد", value: product.dimensions },
    { label: "وزن", value: product.weight ? `${new Intl.NumberFormat("fa-IR").format(product.weight)} گرم` : null },
    { label: "کد کالا", value: product.sku },
  ].filter((s) => s.value);

  return (
    <section aria-label="اطلاعات تکمیلی محصول">
      {/* Tab buttons */}
      <div className="flex gap-2 overflow-x-auto border-b border-elevated" role="tablist" aria-label="تب‌های محصول">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => setActive(t.id)}
            className={cn(
              "whitespace-nowrap border-b-2 px-4 py-3 text-sm transition-colors",
              active === t.id
                ? "border-gold text-gold font-bold"
                : "border-transparent text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Panels */}
      <div className="py-6">
        {active === "description" && (
          <div
            className="prose-invert space-y-4 text-sm leading-8 text-foreground/85"
            role="tabpanel"
            dangerouslySetInnerHTML={{ __html: product.description }}
          />
        )}

        {active === "specs" && (
          <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2" role="tabpanel">
            {specs.map((s) => (
              <div key={s.label} className="flex justify-between rounded-lg bg-surface px-4 py-3">
                <dt className="text-muted">{s.label}</dt>
                <dd className="font-medium text-foreground">{s.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {active === "care" && (
          <div className="space-y-4 text-sm leading-8 text-foreground/85" role="tabpanel">
            <p>چرم طبیعی یک مادۀ زنده است؛ با کمی مراقبت، سال‌ها زیبا و بادوام می‌ماند:</p>
            <ul className="list-inside list-disc space-y-2">
              <li>از تماس مستقیم با آب، شوینده‌ها و الکل خودداری کنید؛ در صورت خیس شدن، با پارچه نرم و خشک کنید.</li>
              <li>هر چند ماه از کرم مرطوب‌کننده مخصوص چرم استفاده کنید تا چرم ترک نخورد.</li>
              <li>کیف را دور از نور مستقیم خورشید و حرارت نگه دارید تا رنگ آن ثابت بماند.</li>
              <li>هنگام عدم استفاده، داخل کیف را با کاغذ نرم پر کنید و در کیسه پارچه‌ای نگه دارید.</li>
              <li>برای تمیز کردن، فقط از دستمال نرم و خشک یا کمی وازلین استفاده کنید.</li>
            </ul>
          </div>
        )}

        {active === "shipping" && (
          <div className="space-y-4 text-sm leading-8 text-foreground/85" role="tabpanel">
            <p>
              سفارش‌های ثبت‌شده تا پیش از ساعت ۱۴، همان روز کاری پردازش و ارسال می‌شوند. ارسال به سراسر ایران
              بین ۲ تا ۵ روز کاری زمان می‌برد.
            </p>
            <ul className="list-inside list-disc space-y-2">
              <li>ارسال با پست پیشتاز و تیپاکس؛ هزینه ارسال بر اساس مقصد محاسبه می‌شود.</li>
              <li>خرید بالای ۵٬۰۰۰٬۰۰۰ تومان، ارسال رایگان دارد.</li>
              <li>تا ۷ روز پس از تحویل، در صورت عدم استفاده و سالم بودن کالا، امکان بازگشت کالا وجود دارد.</li>
              <li>اصالت چرم تضمین می‌شود؛ در صورت مغایرت، هزینه بازگشت با ما است.</li>
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
