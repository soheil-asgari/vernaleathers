-- Editable storefront pages (about, contact, shipping, returns, guide).
CREATE TABLE "StaticPage" (
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaticPage_pkey" PRIMARY KEY ("slug")
);

-- RLS: same lockdown pattern as 20251130000010_enable_rls — the app connects
-- as the table owner (postgres) which bypasses RLS; anon/authenticated get nothing.
ALTER TABLE public."StaticPage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."StaticPage" FROM anon, authenticated;

-- Seed with the current hardcoded Persian content so nothing changes visually.
-- ON CONFLICT DO NOTHING: never overwrite admin edits on re-deploy.
INSERT INTO "StaticPage" ("slug", "title", "bodyHtml", "updatedAt") VALUES
(
  'about',
  'درباره ما',
  '<p class="text-sm tracking-widest text-gold">داستان ورنا</p><h1 class="mt-2 font-display text-3xl font-bold text-foreground md:text-4xl">از یک کارگاه کوچک، تا خانه‌ی چرم ایران</h1><div class="mt-8 space-y-5 leading-8 text-muted"><p>ورنا با یک باور ساده شروع شد: کیف خوب، خریدِ یک‌بار برای سال‌هاست. ما در کارگاه خودمان چرم طبیعی را انتخاب می‌کنیم، برش می‌دهیم و با دوخت دست به زندگی می‌آوریم.</p><p>هر کیف پیش از ارسال، چند مرحله کنترل کیفیت را می‌گذراند؛ از یکدست‌بودن رنگ چرم تا روانی زیپ و استحکام بندها. نتیجه، قطعه‌ای است که می‌توانید با اطمینان سال‌ها همراه داشته باشید.</p><p>همه محصولات ورنا از چرم طبیعی گاویِ دباغی‌شده تولید می‌شوند و با دو سال ضمانت دوخت، زیپ و یراق عرضه می‌گردند.</p></div><p class="mt-10 font-display text-lg text-gold-light">«چرم، کهنه نمی‌شود؛ پخته می‌شود.»</p>',
  NOW()
),
(
  'shipping',
  'شیوه ارسال',
  '<h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">شیوه ارسال</h1><div class="mt-8 space-y-5 leading-8 text-muted"><p>سفارش‌های ثبت‌شده تا ساعت ۱۴، همان روز کاری ارسال می‌شوند.</p><p>برای سفارش‌های بالای ۳٬۰۰۰٬۰۰۰ تومان، ارسال به سراسر ایران رایگان است.</p><p>ارسال با پست پیشتاز یا تیپاکس انجام می‌شود و بسته‌بندی همه محصولات ضدرطوبت و ضربه است.</p></div>',
  NOW()
),
(
  'returns',
  'بازگشت کالا',
  '<h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">بازگشت کالا</h1><div class="mt-8 space-y-5 leading-8 text-muted"><p>تا ۷ روز پس از تحویل، در صورت استفاده‌نشدن و سالم بودن بسته‌بندی، امکان بازگشت کالا وجود دارد.</p><p>دو سال ضمانت دوخت، زیپ و یراق برای تمام محصولات ورنا اعتبار دارد.</p><p>برای ثبت درخواست بازگشت، با پشتیبانی تماس بگیرید یا به ایمیل support@verna.example پیام دهید.</p></div>',
  NOW()
),
(
  'guide',
  'راهنمای خرید',
  '<h1 class="font-display text-3xl font-bold text-foreground md:text-4xl">راهنمای خرید</h1><div class="mt-8 space-y-5 leading-8 text-muted"><p>۱. محصول را انتخاب و در سبد خرید قرار دهید؛ برای انتخاب رنگ و موجودی، گزینه‌های محصول را ببینید.</p><p>۲. فرم خرید را تکمیل و پرداخت را از طریق درگاه امن انجام دهید.</p><p>۳. پس از تأیید پرداخت، کد پیگیری سفارش برای شما پیامک می‌شود.</p><p>برای نگهداری کیف چرم، آن را دور از نور مستقیم آفتاب و رطوبت نگه دارید و هر چند ماه با واکس چرم تغذیه کنید.</p></div>',
  NOW()
)
ON CONFLICT ("slug") DO NOTHING;
