import { z } from "zod";

/** Normalize Persian/Arabic digits to Latin, strip non-digits. */
export function normalizePhone(raw: string): string {
  let out = "";
  for (const ch of raw) {
    if (/[۰-۹]/.test(ch)) out += String("۰۱۲۳۴۵۶۷۸۹".indexOf(ch));
    else if (/[٠-٩]/.test(ch)) out += String("٠١٢٣٤٥٦٧٨٩".indexOf(ch));
    else out += ch;
  }
  return out.replace(/\D/g, "").replace(/^98/, "0");
}

export const phoneSchema = z
  .string()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^09\d{9}$/, "شماره موبایل معتبر نیست"));

export const otpSchema = z.string().regex(/^\d{6}$/, "کد تأیید ۶ رقمی است");

export const registerSchema = z.object({
  name: z.string().min(2, "نام باید حداقل ۲ حرف باشد").max(80),
  phone: phoneSchema,
});

export const passwordLoginSchema = z.object({
  identifier: z.string().min(3, "ایمیل یا شماره موبایل را وارد کنید"),
  password: z.string().min(6, "رمز عبور باید حداقل ۶ کاراکتر باشد"),
});

export const registerPasswordSchema = z.object({
  name: z.string().min(2, "نام باید حداقل ۲ حرف باشد").max(80),
  email: z.string().email("ایمیل معتبر نیست"),
  password: z.string().min(6, "رمز عبور باید حداقل ۶ کاراکتر باشد"),
});

export const addressSchema = z.object({
  fullName: z.string().min(2, "نام گیرنده را وارد کنید").max(80),
  phone: phoneSchema,
  province: z.string().min(1, "استان را انتخاب کنید"),
  city: z.string().min(1, "شهر را انتخاب کنید"),
  postalCode: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^\d{10}$/, "کد پستی باید ۱۰ رقم باشد")),
  addressLine: z.string().min(10, "نشانی را کامل وارد کنید").max(500),
});

export type AddressInput = z.infer<typeof addressSchema>;
