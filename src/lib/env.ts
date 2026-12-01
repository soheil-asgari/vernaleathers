import "server-only";

import { z } from "zod";

/**
 * Central environment-variable validation. Import `env` (server-side only)
 * instead of reading process.env directly so misconfiguration fails fast
 * at startup with a clear Persian error.
 *
 * NEXT_PUBLIC_* variables are read by the Next.js build inliner before this
 * module runs, so they are validated only for presence/format.
 */

const schema = z.object({
  // Database (local PostgreSQL on the server)
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL تنظیم نشده است."),
  DIRECT_URL: z
    .string()
    .min(1, "DIRECT_URL تنظیم نشده است (اتصال مستقیم برای migration)."),

  // App
  APP_URL: z
    .string()
    .url()
    .default("http://localhost:5000")
    .refine(
      (v) =>
        process.env.NEXT_PUBLIC_ENV === "production"
          ? !/localhost|127\.0\.0\.1/.test(v)
          : true,
      "APP_URL در production نمی‌تواند localhost باشد (پشت Nginx)."
    ),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  // Deployment stage: staging (noindex) or production. Set at build time.
  NEXT_PUBLIC_ENV: z.enum(["staging", "production"]).default("staging"),

  // Auth
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET باید حداقل ۱۶ کاراکتر باشد.").optional(),

  // Payment (ZarinPal)
  ZARINPAL_MERCHANT_ID: z.string().default(""),
  ZARINPAL_SANDBOX: z.enum(["true", "false"]).default("true"),

  // Cron
  CRON_SECRET: z.string().optional(),

  // SMS
  SMS_PROVIDER: z.string().optional(),
  KAVENEGAR_API_KEY: z.string().optional(),
  KAVENEGAR_SENDER: z.string().optional(),

  // Seed-only: initial admin credentials. Not required at app runtime —
  // only consumed by `prisma/seed.ts` (validated there via this helper).
  ADMIN_PHONE: z.string().optional(),
  ADMIN_INITIAL_PASSWORD: z.string().optional(),
});

/**
 * Validate seed-only admin variables. Called from prisma/seed.ts, which runs
 * outside the Next.js runtime, so they must not be required at app startup.
 */
export function validateSeedEnv(): { phone: string; password: string } | null {
  const phone = process.env.ADMIN_PHONE?.trim();
  const password = process.env.ADMIN_INITIAL_PASSWORD ?? "";
  if (!phone || !password) {
    return null;
  }
  if (!/^09\d{9}$/.test(phone)) {
    throw new Error("ADMIN_PHONE باید یک شماره موبایل معتبر ایران باشد (مثل 09123456789).");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_INITIAL_PASSWORD باید حداقل ۸ کاراکتر باشد.");
  }
  return { phone, password };
}

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `- ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`متغیرهای محیطی نامعتبرند:\n${details}`);
  }
  const env = parsed.data;

  cached = env;
  return env;
}
