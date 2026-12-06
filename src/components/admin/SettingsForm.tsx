"use client";

import { useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/(admin)/admin/settings/actions";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";
import { GalleryManager } from "@/components/admin/GalleryManager";
import { BrandStoryImageManager } from "@/components/admin/BrandStoryImageManager";
import { parseGalleryImages } from "@/lib/settingsShared";

export interface SettingsFormValues {
  storeName: string;
  supportPhone: string;
  supportEmail: string;
  shippingStandard: number;
  shippingExpress: number;
  freeShippingThreshold: number;
  lowStockThreshold: number;
  smsProvider: string;
  smsSenderName: string;
  smsOrderUpdates: boolean;
  announcementMessages: string;
  heroTitle: string;
  heroSubtitle: string;
  showFeatured: boolean;
  showNewArrivals: boolean;
  showTestimonials: boolean;
  showGallery: boolean;
  instagramUrl: string;
  storeAddress: string;
  galleryImages: string;
  brandStoryLabel: string;
  brandStoryHeading: string;
  brandStoryParagraph1: string;
  brandStoryParagraph2: string;
  brandStoryQuote: string;
  brandStoryImage: string;
  zarinpalStatus: string;
}

const field =
  "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";
const label = "mb-1 block text-xs text-muted";
const card = "space-y-4 rounded-xl border border-elevated bg-surface p-5";

export function SettingsForm({ settings }: { settings: SettingsFormValues }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (formData: FormData) => {
    setError(null);
    const values: Record<string, string> = {
      storeName: String(formData.get("storeName") ?? "").trim(),
      supportPhone: String(formData.get("supportPhone") ?? "").trim(),
      supportEmail: String(formData.get("supportEmail") ?? "").trim(),
      shippingStandard: String(Number(formData.get("shippingStandard") ?? 0)),
      shippingExpress: String(Number(formData.get("shippingExpress") ?? 0)),
      freeShippingThreshold: String(Number(formData.get("freeShippingThreshold") ?? 0)),
      lowStockThreshold: String(Number(formData.get("lowStockThreshold") ?? 5)),
      smsProvider: String(formData.get("smsProvider") ?? "console"),
      smsSenderName: String(formData.get("smsSenderName") ?? "").trim(),
      smsOrderUpdates: formData.get("smsOrderUpdates") === "on" ? "true" : "false",
      announcementMessages: String(formData.get("announcementMessages") ?? "").trim(),
      heroTitle: String(formData.get("heroTitle") ?? "").trim(),
      heroSubtitle: String(formData.get("heroSubtitle") ?? "").trim(),
      showFeatured: formData.get("showFeatured") === "on" ? "true" : "false",
      showNewArrivals: formData.get("showNewArrivals") === "on" ? "true" : "false",
      showTestimonials: formData.get("showTestimonials") === "on" ? "true" : "false",
      showGallery: formData.get("showGallery") === "on" ? "true" : "false",
      instagramUrl: String(formData.get("instagramUrl") ?? "").trim(),
      storeAddress: String(formData.get("storeAddress") ?? "").trim(),
      brandStoryLabel: String(formData.get("brandStoryLabel") ?? "").trim(),
      brandStoryHeading: String(formData.get("brandStoryHeading") ?? "").trim(),
      brandStoryParagraph1: String(formData.get("brandStoryParagraph1") ?? "").trim(),
      brandStoryParagraph2: String(formData.get("brandStoryParagraph2") ?? "").trim(),
      brandStoryQuote: String(formData.get("brandStoryQuote") ?? "").trim(),
    };
    if (!values.storeName) return setError("نام فروشگاه را وارد کنید.");
    if (!values.supportPhone) return setError("شماره پشتیبانی را وارد کنید.");
    if (Number(values.shippingStandard) < 0 || Number(values.shippingExpress) < 0)
      return setError("هزینه ارسال نمی‌تواند منفی باشد.");

    startTransition(async () => {
      const res = await updateSettingsAction(values);
      if (!res.ok) setError(res.error ?? "خطا در ذخیره تنظیمات");
      else toast.success("تنظیمات ذخیره شد");
    });
  };

  const checkbox = (name: string, labelText: string, checked: boolean) => (
    <label className="flex items-center gap-2 text-sm text-foreground">
      <input type="checkbox" name={name} defaultChecked={checked} className="accent-[#C9A24B]" />
      {labelText}
    </label>
  );

  return (
    <form action={submit} className="max-w-2xl space-y-6">
      {/* Store info */}
      <section className={card}>
        <h2 className="text-sm font-bold text-gold">اطلاعات فروشگاه</h2>
        <div>
          <label htmlFor="storeName" className={label}>نام فروشگاه</label>
          <input id="storeName" name="storeName" defaultValue={settings.storeName} className={field} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="supportPhone" className={label}>تلفن پشتیبانی</label>
            <input id="supportPhone" name="supportPhone" defaultValue={settings.supportPhone} className={field} dir="ltr" />
          </div>
          <div>
            <label htmlFor="supportEmail" className={label}>ایمیل پشتیبانی</label>
            <input id="supportEmail" name="supportEmail" defaultValue={settings.supportEmail} className={field} dir="ltr" />
          </div>
        </div>
        <div>
          <label htmlFor="storeAddress" className={label}>آدرس فروشگاه</label>
          <textarea id="storeAddress" name="storeAddress" defaultValue={settings.storeAddress} rows={2} className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none" />
          <p className="mt-1 text-[11px] text-muted">در صفحه تماس با ما و فوتر نمایش داده می‌شود.</p>
        </div>
      </section>

      {/* Shipping */}
      <section className={card}>
        <h2 className="text-sm font-bold text-gold">قوانین ارسال</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="shippingStandard" className={label}>ارسال عادی (تومان)</label>
            <input id="shippingStandard" name="shippingStandard" type="number" min={0} defaultValue={settings.shippingStandard} className={field} dir="ltr" />
            <p className="mt-1 text-[11px] text-muted">فعلی: {formatPrice(settings.shippingStandard)}</p>
          </div>
          <div>
            <label htmlFor="shippingExpress" className={label}>ارسال اکسپرس (تومان)</label>
            <input id="shippingExpress" name="shippingExpress" type="number" min={0} defaultValue={settings.shippingExpress} className={field} dir="ltr" />
            <p className="mt-1 text-[11px] text-muted">فعلی: {formatPrice(settings.shippingExpress)}</p>
          </div>
          <div>
            <label htmlFor="freeShippingThreshold" className={label}>سقف ارسال رایگان (تومان)</label>
            <input id="freeShippingThreshold" name="freeShippingThreshold" type="number" min={0} defaultValue={settings.freeShippingThreshold} className={field} dir="ltr" />
            <p className="mt-1 text-[11px] text-muted">فعلی: {formatPrice(settings.freeShippingThreshold)}</p>
          </div>
        </div>
        <div>
          <label htmlFor="lowStockThreshold" className={label}>حد هشدار موجودی کم</label>
          <input id="lowStockThreshold" name="lowStockThreshold" type="number" min={0} defaultValue={settings.lowStockThreshold} className={`${field} w-32`} dir="ltr" />
        </div>
      </section>

      {/* SMS */}
      <section className={card}>
        <h2 className="text-sm font-bold text-gold">پیامک</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="smsProvider" className={label}>سرویس‌دهنده</label>
            <select id="smsProvider" name="smsProvider" defaultValue={settings.smsProvider} className={field}>
              <option value="console">کنسول (توسعه)</option>
              <option value="kavenegar">کاوه‌نگار</option>
              <option value="smsir">SMS.ir</option>
            </select>
          </div>
          <div>
            <label htmlFor="smsSenderName" className={label}>نام فرستنده</label>
            <input id="smsSenderName" name="smsSenderName" defaultValue={settings.smsSenderName} className={field} dir="ltr" />
          </div>
        </div>
        {checkbox("smsOrderUpdates", "ارسال پیامک تغییر وضعیت سفارش", settings.smsOrderUpdates)}
        <p className="text-[11px] text-muted">کلید API سرویس پیامک از متغیرهای محیطی خوانده می‌شود و در این فرم ذخیره نمی‌شود.</p>
      </section>

      {/* ZarinPal (read-only env status) */}
      <section className={card}>
        <h2 className="text-sm font-bold text-gold">درگاه پرداخت زرین‌پال</h2>
        <p className="text-sm">
          وضعیت: <span className={settings.zarinpalStatus === "متصل" ? "text-emerald-400" : "text-amber-400"}>{settings.zarinpalStatus}</span>
        </p>
        <p className="text-[11px] text-muted">مرچنت‌کد زرین‌پال فقط از طریق متغیر محیطی ZARINPAL_MERCHANT_ID تنظیم می‌شود و از پنل قابل تغییر نیست.</p>
      </section>

      {/* Homepage blocks */}
      <section className={card}>
        <h2 className="text-sm font-bold text-gold">محتوای صفحه اصلی</h2>
        <div>
          <label htmlFor="announcementMessages" className={label}>پیام‌های نوار اطلاع‌رسانی (هر خط یک پیام)</label>
          <textarea
            id="announcementMessages"
            name="announcementMessages"
            defaultValue={settings.announcementMessages}
            rows={3}
            className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-muted">این پیام‌ها به‌صورت چرخشی بالای هدر صفحه اصلی نمایش داده می‌شوند.</p>
        </div>
        <div>
          <label htmlFor="heroTitle" className={label}>تیتر اصلی (Hero)</label>
          <input id="heroTitle" name="heroTitle" defaultValue={settings.heroTitle} className={field} />
        </div>
        <div>
          <label htmlFor="heroSubtitle" className={label}>زیرتیتر (Hero)</label>
          <textarea id="heroSubtitle" name="heroSubtitle" defaultValue={settings.heroSubtitle} rows={2} className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none" />
        </div>
        <div>
          <label htmlFor="instagramUrl" className={label}>آدرس صفحه اینستاگرام (برای گالری «ورنا در قاب»)</label>
          <input id="instagramUrl" name="instagramUrl" defaultValue={settings.instagramUrl} dir="ltr" placeholder="https://instagram.com/verna.leather" className={field} />
          <p className="mt-1 text-[11px] text-muted">در صورت خالی بودن، تصاویر گالری لینک نخواهند بود.</p>
        </div>
        <div>
          <label className={label}>گالری «ورنا در قاب»</label>
          <GalleryManager initialImages={parseGalleryImages(settings.galleryImages)} />
        </div>
        <div className="space-y-4 rounded-lg border border-elevated p-4">
          <p className="text-sm font-bold text-foreground">بخش «داستان ورنا»</p>
          <BrandStoryImageManager initialUrl={settings.brandStoryImage} />
          <div>
            <label htmlFor="brandStoryLabel" className={label}>برچسب کوچک</label>
            <input id="brandStoryLabel" name="brandStoryLabel" defaultValue={settings.brandStoryLabel} className={field} />
          </div>
          <div>
            <label htmlFor="brandStoryHeading" className={label}>تیتر بخش</label>
            <input id="brandStoryHeading" name="brandStoryHeading" defaultValue={settings.brandStoryHeading} className={field} />
          </div>
          <div>
            <label htmlFor="brandStoryParagraph1" className={label}>پاراگراف اول</label>
            <textarea id="brandStoryParagraph1" name="brandStoryParagraph1" defaultValue={settings.brandStoryParagraph1} rows={3} className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label htmlFor="brandStoryParagraph2" className={label}>پاراگراف دوم</label>
            <textarea id="brandStoryParagraph2" name="brandStoryParagraph2" defaultValue={settings.brandStoryParagraph2} rows={3} className="w-full rounded-lg border border-elevated bg-elevated/60 p-3 text-sm text-foreground focus:border-gold focus:outline-none" />
          </div>
          <div>
            <label htmlFor="brandStoryQuote" className={label}>نقل‌قول</label>
            <input id="brandStoryQuote" name="brandStoryQuote" defaultValue={settings.brandStoryQuote} className={field} />
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {checkbox("showFeatured", "نمایش بخش «منتخب فروشگاه»", settings.showFeatured)}
          {checkbox("showNewArrivals", "نمایش بخش «تازه رسیده‌ها»", settings.showNewArrivals)}
          {checkbox("showTestimonials", "نمایش نظرات مشتریان", settings.showTestimonials)}
          {checkbox("showGallery", "نمایش گالری تصاویر", settings.showGallery)}
        </div>
      </section>

      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-lg bg-gold px-6 text-sm font-medium text-background hover:bg-gold-light disabled:opacity-50"
      >
        {pending ? "در حال ذخیره…" : "ذخیره تنظیمات"}
      </button>
    </form>
  );
}
