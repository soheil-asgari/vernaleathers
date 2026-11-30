"use client";

import { useState, useTransition } from "react";
import { updateSettingsAction } from "@/app/(admin)/admin/settings/actions";
import { toast } from "@/components/ui/Toast";
import { formatPrice } from "@/lib/formatPrice";

interface Settings {
  storeName: string;
  supportPhone: string;
  supportEmail: string;
  shippingStandard: number;
  shippingExpress: number;
  freeShippingThreshold: number;
  lowStockThreshold: number;
}

export function SettingsForm({ settings }: { settings: Settings }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = (formData: FormData) => {
    setError(null);
    const values = {
      storeName: String(formData.get("storeName") ?? "").trim(),
      supportPhone: String(formData.get("supportPhone") ?? "").trim(),
      supportEmail: String(formData.get("supportEmail") ?? "").trim(),
      shippingStandard: String(Number(formData.get("shippingStandard") ?? 0)),
      shippingExpress: String(Number(formData.get("shippingExpress") ?? 0)),
      freeShippingThreshold: String(Number(formData.get("freeShippingThreshold") ?? 0)),
      lowStockThreshold: String(Number(formData.get("lowStockThreshold") ?? 5)),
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

  const field = "h-10 w-full rounded-lg border border-elevated bg-elevated/60 px-3 text-sm text-foreground focus:border-gold focus:outline-none";
  const label = "mb-1 block text-xs text-muted";

  return (
    <form action={submit} className="max-w-xl space-y-4 rounded-xl border border-elevated bg-surface p-5">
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
