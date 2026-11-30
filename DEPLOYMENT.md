# استقرار (Deployment) — Supabase + Vercel

این سند نحوهٔ اتصال پروژه به Supabase (دیتابیس Postgres + Storage) و استقرار روی Vercel (staging) را توضیح می‌دهد.

---

## ۱. گرفتن Connection String ها از Supabase Connect

در داشبورد Supabase، روی دکمهٔ **Connect** (بالای صفحهٔ پروژه `duotjaaonehntethszpq`) کلیک کنید:

- **Transaction pooler (پورت 6543)** → این همان `DATABASE_URL` است. انتهای آن باید این پارامترها را داشته باشد:
  ```
  ?pgbouncer=true&connection_limit=1
  ```
  (برای سازگاری Prisma با PgBouncer در محیط serverless.)
- **Session pooler یا Direct connection (پورت 5432)** → این همان `DIRECT_URL` است و فقط برای `prisma migrate` و `db push` استفاده می‌شود.

هر دو رشته را در `.env` (محلی) و Environment Variables فروشگاه Vercel قرار دهید. رمز عبور دیتابیس را از همان پنل کپی کنید.

> نکته: هرگز `SUPABASE_SECRET_KEY` را به کلاینت یا گیت کامیت نکنید.

## ۲. متغیرهای محیطی در Vercel

Project Settings → Environment Variables (برای هر Environment: Production / Preview):

| متغیر | توضیح |
|---|---|
| `DATABASE_URL` | Transaction pooler، پورت 6543 با `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | Session pooler / مستقیم، پورت 5432 |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://duotjaaonehntethszpq.supabase.co` |
| `SUPABASE_SECRET_KEY` | کلید سروری از Settings → API (فقط سمت سرور) |
| `STORAGE_DRIVER` | `supabase` |
| `APP_URL` | آدرس سایت (مثلاً `https://verna-staging.vercel.app`) |
| `NEXT_PUBLIC_SITE_URL` | همان مقدار `APP_URL` |
| `AUTH_SECRET` | `openssl rand -hex 32` |
| `ZARINPAL_MERCHANT_ID` | کد پذیرندگی زرین‌پل (برای staging می‌توانید sandbox بمانید) |
| `ZARINPAL_SANDBOX` | `true` برای staging |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `SMS_*` | مقادیر سرویس پیامک (در صورت فعال‌سازی) |

فایل `.env.example` مرجع کامل است. مقادیر واقعی هرگز کامیت نمی‌شوند (`.env*` در `.gitignore` است).

## ۳. اجرای Migration ها

Migration ها در `prisma/migrations` هستند و شامل دو مورد:
1. `20251130000000_init` — ساخت جداول.
2. `20251130000010_enable_rls` — فعال‌سازی Row Level Security روی همهٔ جداول schemaی public **بدون هیچ policy** برای نقش‌های `anon`/`authenticated`؛ بنابراین REST API عمومی Supabase هیچ دسترسی‌ای به داده‌ها ندارد. سرور ما از طریق Prisma با نقش `postgres` (مالک جداول) وصل می‌شود و از RLS عبور می‌کند.

از یک ماشین محلی که `DIRECT_URL` را دارد:

```bash
npm run db:migrate        # prisma migrate deploy — اعمال migration ها روی Supabase
npm run db:seed           # داده‌های اولیه
npm run db:verify         # تست اتصال، شمارش محصولات، آپلود/حذف فایل آزمایشی
```

> `db:verify` وقتی `STORAGE_DRIVER=supabase` باشد، یک فایل آزمایشی در باکت `products` آپلود و سپس حذف می‌کند.

## ۴. باکت‌های Storage

در داشبورد Supabase → Storage دو باکت بسازید (یک‌بار):

- **`products`** — باکت عمومی (Public) برای تصاویر محصولات.
- **`imports`** — باکت خصوصی برای فایل‌های Excel ورود اطلاعات.

`next.config.mjs` از قبل `remotePatterns` برای دامنهٔ `duotjaaonehntethszpq.supabase.co` دارد. تصاویر آپلودی به‌صورت خودکار با sharp تا ۲۰۰۰px کوچک و به WebP تبدیل می‌شوند.

## ۵. مهاجرت بعدی به سرور ایرانی

1. **دیتابیس:** با `pg_dump` از Supabase خروجی بگیرید و روی سرور ایرانی restore کنید:
   ```bash
   pg_dump --schema=public -Fc "$DIRECT_URL" -f verna.dump
   # روی سرور ایرانی:
   pg_restore -Fc -d "$NEW_DATABASE_URL" verna.dump
   ```
   سپس `DATABASE_URL` و `DIRECT_URL` را در سرور ایرانی به دیتابیس جدید تغییر دهید (مقیاس pooling دیگر لازم نیست؛ پارامترهای pgbouncer را حذف کنید).
2. **فایل‌ها:** یا باکت `products` را دانلود و به سرور منتقل کنید، یا موقتاً `STORAGE_DRIVER` را `supabase` نگه دارید (URL های عمومی باکت همچنان کار می‌کنند) و بعداً به درایور محلی/S3 ایرانی سوئیچ کنید. برای انتقال اشیاء می‌توانید از Supabase CLI استفاده کنید:
   ```bash
   supabase storage cp --recursive /products ./products-backup
   ```
3. بعد از تغییر `STORAGE_DRIVER`، حتماً `npm run db:verify` را روی سرور اجرا کنید.
