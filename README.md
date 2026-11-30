# ورنا | Verna — فروشگاه کیف چرم

Online store for men's and women's genuine leather bags. Persian (fa-IR), full RTL, black & gold luxury theme.

## Stack

- **Next.js 14** (App Router) + **TypeScript**
- **Tailwind CSS** with design tokens in `tailwind.config.ts` (black/gold palette, single source of truth)
- **Prisma** + **PostgreSQL** (Supabase; `STORAGE_DRIVER=local` keeps local dev simple)
- **Zod** for validation
- **date-fns-jalali** for Jalali dates
- **Vazirmatn** self-hosted in `src/public/fonts/vazirmatn/`

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Add Vazirmatn font files (required, not committed)
# Download .woff2 files from https://github.com/rastikerdar/vazirmatn
# and place them in public/fonts/vazirmatn/:
#   Vazirmatn-Regular.woff2, Vazirmatn-Medium.woff2,
#   Vazirmatn-Bold.woff2, Vazirmatn-Black.woff2

# 3. Configure environment
copy .env.example .env

# 4. Create database and seed
npm run db:push
npm run db:seed

# 5. Run dev server
npm run dev
```

Open http://localhost:5000

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build (runs `prisma generate` first) |
| `npm run lint` | ESLint |
| `npm run db:push` | Push Prisma schema to database |
| `npm run db:seed` | Seed categories + 24 sample products + admin |

## Conventions

- **All user-facing text in Persian.** Code, comments, commit messages in English.
- **Palette**: background `#0B0B0B`, surface `#151515`, elevated `#1E1E1E`, gold `#C9A24B` / light `#E6C877` / dark `#8A6D2B`, text `#F5F1E8`, muted `#9A9A9A` — defined only in `tailwind.config.ts` and `globals.css` variables.
- **Persian digits / prices**: use `toFa()` and `formatPrice()` from `src/lib` — output like «۱٬۲۵۰٬۰۰۰ تومان».
- **Slugs**: `slugify()` supports Persian letters.
- **Jalali dates**: `formatJalali()`, `formatJalaliDateTime()`, `jalaliRelative()`.
- **Images**: always render via `<ProductImage>` (`src/components/ui/ProductImage.tsx`) — it shows an elegant gold placeholder when the image is missing. Never hardcode image paths in pages.
- **Money**: stored as integer Toman everywhere. Convert to Rial only at the ZarinPal gateway boundary.

## Project structure

```
prisma/
  schema.prisma    # All models (User, Category, Product, Order, Payment, ...)
  seed.ts          # 2 category groups, 9 subcategories, 24 products
src/
  app/
    layout.tsx     # lang="fa" dir="rtl", SEO metadata
    page.tsx       # Home
  components/ui/   # Button, Input, Select, Textarea, Badge, Card, Modal,
                   # Drawer, Toast, Skeleton, Breadcrumb, Pagination,
                   # EmptyState, ProductImage
  lib/             # toFa, formatPrice, slugify, jalali, cn, prisma client
  public/fonts/    # Self-hosted Vazirmatn (font-face.css + .woff2 files)
```

## Payment (ZarinPal v4)

Environment variables (see `.env.example`):

| Variable | Purpose |
|---|---|
| `ZARINPAL_MERCHANT_ID` | Merchant ID from the ZarinPal panel |
| `ZARINPAL_SANDBOX` | `true` → `sandbox.zarinpal.com`, `false` → `payment.zarinpal.com` |
| `APP_URL` | Absolute app URL; callback = `APP_URL/payment/callback` |
| `CRON_SECRET` | Bearer token for the stock-release cron endpoint |

### Flow

1. Checkout creates a `PENDING` order (stock reserved) → server action creates a
   `Payment` row and calls ZarinPal `payment/request.json` → user redirects to
   `StartPay`.
2. `GET /payment/callback` (Authority + Status): when Status=OK the server calls
   `payment/verification.json` with the amount from the stored order — never from
   the query string. On success the whole settlement (payment `SUCCESS` + order
   `PAID` + discount use + cart clear) runs in one DB transaction guarded by an
   atomic `PENDING → SUCCESS` claim, so refreshing the callback can never
   double-process (code 101 from the gateway is also treated idempotently).
3. Cancel/failure → payment `FAILED`, order stays `PENDING`. Raw gateway
   responses are stored in `Payment.rawResponse`; logs never include the
   merchant ID or secrets.
4. Expired `PENDING` orders (30 min) are cancelled and stock restored by a cron
   job: `GET /api/cron/release-orders` with `Authorization: Bearer $CRON_SECRET`
   (call it from a scheduler / GitHub Action / server crontab).

### Sandbox testing steps

1. Sign up at https://sandbox.zarinpal.com and copy the sandbox merchant ID.
2. Set in `.env`:
   ```
   ZARINPAL_MERCHANT_ID="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
   ZARINPAL_SANDBOX="true"
   APP_URL="http://localhost:5000"
   ```
3. `npm run dev`, add a product to the cart, complete checkout, press
   «پرداخت آنلاین». You land on the sandbox StartPay page — pay with the sandbox
   test card.
4. The gateway redirects to `/payment/callback`, the app verifies and redirects
   to `/payment/success` (order number + ref id) or `/payment/failed` (retry
   button).
5. Refreshing the success callback URL must not duplicate settlement; check the
   `Payment` row (status/refId/rawResponse) in the database to confirm.

## Tests

```bash
npm test        # vitest — unit tests for the ZarinPal client (mocked HTTP)
```

## TODO (postponed)

- Admin panel (settings editor, product/import management)
- Product photos (to be provided) — placeholders until then
- ZarinPal refund flow (REFUNDED status)
