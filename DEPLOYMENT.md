# راهنمای استقرار — vernaleathers.ir

این سند نحوهٔ استقرار، به‌روزرسانی، بازگشت به نسخهٔ قبل و مشاهدهٔ لاگ‌ها را توضیح می‌دهد.

> **قانون کلی:** تمام تغییرات کد **فقط روی سیستم محلی** انجام و از آنجا commit/push می‌شود.
> سرور هیچ‌وقت کد را ویرایش نمی‌کند؛ فقط `git pull --ff-only`، build و restart انجام می‌دهد.
> اگر چیزی روی سرور خراب شد: روی سرور **تشخیص** بدهید، روی سیستم محلی **رفع** کنید، push کنید و دوباره deploy کنید.

---

## ۱. معماری

| جزء | مقدار |
|---|---|
| دامنه | `vernaleathers.ir` (با `www` → ریدایرکت به apex) |
| سرور | Ubuntu، ۲ vCPU / ۲ GB RAM، ۴ GB swap، IP `94.101.186.61` |
| Stack | Node 22 LTS (در `/opt/node`) + systemd + Nginx، بدون Docker |
| دیتابیس | PostgreSQL محلی روی همان سرور (`127.0.0.1:5432`) |
| تصاویر | درایور محلی در `/var/www/verna/shared/uploads` |
| پرداخت | زرین‌پل — فعلاً sandbox |
| مرحله | `NEXT_PUBLIC_ENV=staging` → کل سایت noindex |

### مسیرها روی سرور

```
/var/www/verna/
├── repo/        # کلون فقط‌خواندنی از گیت‌هاب (deploy key)
├── releases/    # هر build یک پوشه: 20261201-094818-<commit>  (۳ نسخهٔ آخر نگه داشته می‌شود)
├── current      # symlink به release فعال
├── shared/
│   ├── .env     # فایل محیطی واقعی (chmod 600، مالک deploy) — هرگز commit نمی‌شود
│   └── uploads/ # تصاویر آپلودی
├── .ssh/        # deploy key فقط‌خواندنی (هرگز commit نمی‌شود)
└── deploy.sh    # symlink به repo/deploy/deploy.sh
```

قالب‌های تنظیمات در ریپو، پوشهٔ [`deploy/`](deploy/) هستند و روی سرور با symlink/copy اعمال می‌شوند.

---

## ۲. راه‌اندازی اولیه (فقط یک‌بار)

این مراحل **قبلاً انجام شده‌اند** و فقط برای مرجع / سرور جدید ثبت شده‌اند.

```bash
# --- Swap
fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/99-verna.conf && sysctl -p /etc/sysctl.d/99-verna.conf

# --- بسته‌ها
apt update && apt upgrade -y
apt install -y nginx certbot git unattended-upgrades fail2ban chrony ufw curl
timedatectl set-timezone Asia/Tehran

# --- فایروال (قبل از enable، پورت SSH را باز کنید؛ جلسهٔ فعلی را باز نگه دارید)
ufw allow 22/tcp && ufw allow 2222/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw --force enable

# --- Node 22 LTS (tarball رسمی)
curl -fsSLO https://nodejs.org/dist/v22.21.1/node-v22.21.1-linux-x64.tar.xz
mkdir -p /opt/node && tar -xJf node-v22.21.1-linux-x64.tar.xz -C /opt/node --strip-components=1
ln -sf /opt/node/bin/{node,npm,npx} /usr/local/bin/

# --- کاربر اجرای برنامه (بدون لاگین SSH)
adduser --disabled-password --gecos "Verna app" --shell /usr/sbin/nologin deploy
mkdir -p /var/www/verna && chown deploy:deploy /var/www/verna

# --- Deploy key (فقط public key را در GitHub → Settings → Deploy keys با دسترسی read-only اضافه کنید)
mkdir -p /var/www/verna/.ssh && chmod 700 /var/www/verna/.ssh
ssh-keygen -t ed25519 -N "" -C "verna-deploy" -f /var/www/verna/.ssh/deploy_key
cat /var/www/verna/.ssh/deploy_key.pub
printf 'Host github.com\n  IdentityFile /var/www/verna/.ssh/deploy_key\n  IdentitiesOnly yes\n  StrictHostKeyChecking accept-new\n' > /var/www/verna/.ssh/config
chown -R deploy:deploy /var/www/verna/.ssh
ssh-keyscan -t ed25519,rsa,ecdsa github.com >> /root/.ssh/known_hosts

# --- کلون
GIT_SSH_COMMAND='ssh -F /var/www/verna/.ssh/config' git clone git@github.com:soheil-asgari/vernaleathers.git /var/www/verna/repo
cd /var/www/verna/repo && git config core.autocrlf input
chown -R deploy:deploy /var/www/verna/repo

# --- پوشه‌های shared
mkdir -p /var/www/verna/{releases,shared/uploads}
chown -R deploy:deploy /var/www/verna/{releases,shared}

# --- فایل محیطی (مقادیر مخفی را خودتان وارد کنید؛ هرگز در ریپو قرار نگیرد)
install -o deploy -g deploy -m 600 deploy/.env.example /var/www/verna/shared/.env
nano /var/www/verna/shared/.env

# --- اجازهٔ restart سرویس برای کاربر deploy (فقط همین یک دستور)
install -m 440 deploy/sudoers-verna /etc/sudoers.d/verna-deploy && visudo -cf /etc/sudoers.d/verna-deploy

# --- systemd
cp deploy/verna.service /etc/systemd/system/verna.service
systemctl daemon-reload && systemctl enable verna

# --- Nginx: ابتدا HTTP-only، بعد از صدور گواهی نسخهٔ کامل
ln -sf /var/www/verna/repo/deploy/nginx-verna-http.conf /etc/nginx/sites-available/verna
ln -sf /etc/nginx/sites-available/verna /etc/nginx/sites-enabled/verna
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# --- گواهی TLS (فقط بعد از اینکه `dig vernaleathers.ir` و `dig www.vernaleathers.ir` به این سرور resolve شوند)
certbot certonly --webroot -w /var/www/html -d vernaleathers.ir -d www.vernaleathers.ir --non-interactive --agree-tos --register-unsafely-without-email
ln -sf /var/www/verna/repo/deploy/nginx-verna.conf /etc/nginx/sites-available/verna
install -m 755 deploy/certbot-renew-hook.sh /etc/letsencrypt/renewal-hooks/deploy/verna-reload.sh
nginx -t && systemctl reload nginx

# --- Cron و Logrotate
crontab deploy/crontab
cp deploy/logrotate-verna /etc/logrotate.d/verna

# --- اولین deploy
ln -sf /var/www/verna/repo/deploy/deploy.sh /var/www/verna/deploy.sh
sudo -u deploy PATH=/opt/node/bin:$PATH /var/www/verna/deploy.sh
```

---

## ۳. فایل محیطی (`/var/www/verna/shared/.env`)

| متغیر | توضیح |
|---|---|
| `DATABASE_URL` | PostgreSQL محلی روی سرور (`127.0.0.1:5432`). تعداد اتصال و timeoutها در [`withPoolParams()`](src/lib/prisma.ts) به‌صورت کد تعیین می‌شوند (۴ اتصال، pool_timeout ۲۰ ثانیه). |
| `DIRECT_URL` | اتصال مستقیم به همان دیتابیس — برای `prisma migrate deploy` از سیستم محلی. |
| `APP_URL` / `NEXT_PUBLIC_SITE_URL` | `https://vernaleathers.ir` |
| `NEXT_PUBLIC_ENV` | `staging` (noindex) — در go-live به `production` تغییر کنید و **دوباره build بگیرید** (در build time در کد درج می‌شود). |
| `AUTH_SECRET` | `openssl rand -hex 32` |
| `ZARINPAL_MERCHANT_ID` / `ZARINPAL_SANDBOX` | کد پذیرندگی و `true` تا go-live |
| `CRON_SECRET` | `openssl rand -hex 32` |
| `SMSIR_API_KEY` | کلید API پنل sms.ir (خالی = پیامک فقط در لاگ کنسول) |
| `SMSIR_LINE_NUMBER` | خط ارسال پیش‌فرض: `30002108004940` |
| `ADMIN_NOTIFY_PHONE` | موبایل مدیر برای اطلاع‌رسانی سفارش جدید |
| `SMSIR_TPL_*` | شناسه‌های قالب پیامک از پنل sms.ir (ورود/ثبت‌نام/فراموشی رمز، یادآوری سبد، ثبت سفارش مشتری/مدیر، تأیید، آماده‌سازی، ارسال تهران/شهرستان) |

> ⚠️ هر خط باید به شکل `KEY="value"` باشد. خطوط اضافی (مثل دستورات تست) باعث شکست `source .env` و توقف deploy می‌شوند.
> فایل را با `nano` ویرایش کنید و مقدارها را در نقل‌قول دوتایی بگذارید.

پس از هر تغییر در `.env`: `sudo systemctl restart verna` (و برای `NEXT_PUBLIC_*` یک deploy کامل).

---

## ۴. به‌روزرسانی (روتین روزانه)

```bash
# روی سیستم محلی
git add -A && git commit -m "..." && git push origin main

# روی سرور
sudo -u deploy PATH=/opt/node/bin:$PATH /var/www/verna/deploy.sh
```

مراحل [`deploy.sh`](deploy/deploy.sh):

1. `git pull --ff-only` — اگر درخت ریپو dirty باشد یا merge fast-forward نباشد، **با پیام واضح متوقف می‌شود** (بدون `reset --hard` یا stash خودکار).
2. `npm ci`
3. `prisma generate`
4. **پشتیبان دیتابیس** (`pg_dump` از طریق [`db-backup.sh`](deploy/db-backup.sh)) — اگر شکست بخورد deploy متوقف می‌شود
5. `prisma migrate deploy` با env از `/var/www/verna/shared/.env` (سِکِرتها هرگز چاپ نمی‌شوند) — اگر شکست بخورد deploy متوقف می‌شود
6. `next build` با `NODE_OPTIONS=--max-old-space-size=1536` و `NEXT_PUBLIC_*` از `.env`
7. ساخت release جدید: کپی standalone + `.next/static` + `public` + symlink آپلودها
8. تعویض symlink `current` و `systemctl restart verna`
9. بررسی `/api/health` تا ۶۰ ثانیه → اگر OK نشود **خودکار** به release قبلی برمی‌گردد

**اگر build شکست بخورد، سایتِ فعال دست‌نخورده باقی می‌ماند** (سایت قبلی روی `current` سالم است؛ فقط `EXIT=1` می‌بینید).

> هر build حدود ۵ تا ۷ دقیقه روی این سرور طول می‌کشد. اگر ترمینال بسته شد، لاگ را با `tail -f /var/log/verna-deploy.log` دنبال کنید (اگر deploy با `nohup` اجرا شده باشد).

---

## ۵. بازگشت به نسخهٔ قبل (Rollback)

خودکار: اگر health check شکست بخورد، [`deploy.sh`](deploy/deploy.sh) خودش `current` را به release قبلی برمی‌گرداند.

دستی:

```bash
ls -1t /var/www/verna/releases          # قدیمی‌ترین پایین است؛ یکی را انتخاب کنید
ln -sfn /var/www/verna/releases/<NAME> /var/www/verna/current
sudo systemctl restart verna
curl -s http://127.0.0.1:3000/api/health
```

بعد از rollback، مشکل را روی سیستم محلی رفع کنید، push کنید و دوباره deploy بگیرید.

---

## ۶. Migration دیتابیس

Migrationها به‌صورت **خودکار در هر deploy** اجرا می‌شوند: بعد از `npm ci` و `prisma generate`، اسکریپت ابتدا با [`db-backup.sh`](deploy/db-backup.sh) یک `pg_dump` می‌گیرد و سپس `prisma migrate deploy` را با env از `/var/www/verna/shared/.env` اجرا می‌کند (سِکِرتها هرگز در خروجی چاپ نمی‌شوند). اگر پشتیبان‌گیری یا migration شکست بخورد، deploy با پیام واضح متوقف می‌شود و release فعال دست‌نخورده می‌ماند.

**هرگز** از `prisma migrate dev` / `db push` / `reset` روی دیتابیس production استفاده نکنید. seed و داده‌های تست را **هرگز روی سرور اجرا نکنید** (ادمین از قبل وجود دارد).

> پیش‌نیاز: `postgresql-client` روی سرور نصب باشد (`apt install -y postgresql-client`) تا `pg_dump` در دسترس باشد.

---

## ۷. مشاهدهٔ لاگ‌ها

```bash
# لاگ برنامه (Next.js) — آخرین ۱۰۰ خط و ادامهٔ زنده
journalctl -u verna -n 100 --no-pager
journalctl -u verna -f

# خطاهای Prisma / پرداخت
journalctl -u verna --since "1 hour ago" --no-pager | grep -iE "P20|error|payment"

# لاگ Nginx (access / error)
tail -f /var/log/nginx/access.log
tail -f /var/log/nginx/error.log

# لاگ deploy
tail -f /var/log/verna-deploy.log

# لاگ cron (هر ۵ دقیقه یک خط HTTP status)
tail -f /var/log/verna-cron.log

# وضعیت سرویس، حافظه و swap
systemctl status verna
free -m
```

---

## ۸. Cron و پشتیبان‌گیری

قالب در [`deploy/crontab`](deploy/crontab)؛ با `crontab -l` ببینید.

| زمان | کار | اسکریپت |
|---|---|---|
| هر deploy | پشتیبان `pg_dump` دیتابیس → `shared/backups/db-YYYYMMDD-HHMMSS.sql.gz` (۷ نسخهٔ آخر نگه داشته می‌شود)؛ قبل از هر `prisma migrate deploy`. | [`db-backup.sh`](deploy/db-backup.sh) |
| هر ۵ دقیقه | فراخوانی `/api/cron/release-orders` با هدر `Authorization: Bearer $CRON_SECRET` (آزادسازی موجودی سفارش‌های معلق). فقط پاسخ‌های غیر-۲۰۰ در `/var/log/verna-cron.log` ثبت می‌شوند. | [`cron-release-orders.sh`](deploy/cron-release-orders.sh) |
| یکشنبه ۰۳:۰۰ | آرشیو `shared/uploads` → `uploads-YYYYMMDD.tar.gz` (۴ نسخهٔ آخر نگه داشته می‌شود). لاگ در `/var/log/verna-backup.log` | [`backup-uploads.sh`](deploy/backup-uploads.sh) |

چرخش لاگ‌ها (`verna-*.log`) توسط logrotate با قالب [`deploy/logrotate-verna`](deploy/logrotate-verna) انجام می‌شود (هفتگی، ۸ نسخه، فشرده).

گواهی TLS: `certbot renew` توسط systemd timer اجرا می‌شود و بعد از تمدید، Nginx با hook reload می‌شود. تست: `certbot renew --dry-run`.

---

## ۹. چک‌لیست go-live

- [ ] `NEXT_PUBLIC_ENV=production` در `.env` و deploy مجدد (حذف noindex)
- [ ] `ZARINPAL_SANDBOX=false` و کد پذیرندگی واقعی
- [ ] سوییچ درگاه و `APP_URL` در پنل زرین‌پل به `https://vernaleathers.ir/payment/callback`
- [ ] تست یک پرداخت واقعی با مبلغ کم
- [ ] هاردنینگ SSH (غیرفعال کردن root/password login) و حذف پورت ۲۲۲۲ از ufw در صورت تمایل
- [ ] reboot سرور (kernel به‌روز شده)

---

## ۱۰. فهرست موارد نصب/تغییریافته روی سرور

| مورد | مسیر / دستور |
|---|---|
| Swap ۴ GB + `vm.swappiness=10` | `/swapfile`, `/etc/fstab`, `/etc/sysctl.d/99-verna.conf` |
| بسته‌ها | nginx, certbot, git, unattended-upgrades, fail2ban, chrony, ufw |
| Timezone | `Asia/Tehran` |
| فایروال | ufw فعال: 22, 2222, 80, 443 |
| Node v22 (LTS) | `/opt/node`، symlink در `/usr/local/bin` |
| کاربر `deploy` | بدون shell، بدون رمز، مالک `/var/www/verna` |
| sudoers | `/etc/sudoers.d/verna-deploy` — فقط `systemctl restart verna` |
| Deploy key | `/var/www/verna/.ssh/` (ed25519، فقط‌خواندنی در GitHub) |
| ریپو | `/var/www/verna/repo` (`core.autocrlf=input`) |
| فایل محیطی | `/var/www/verna/shared/.env` (600، deploy) |
| systemd | `/etc/systemd/system/verna.service` — bind روی `127.0.0.1:3000` |
| Nginx | `/etc/nginx/sites-available/verna` → symlink از `repo/deploy/nginx-verna.conf` |
| TLS | `/etc/letsencrypt/live/vernaleathers.ir/`، hook در `renewal-hooks/deploy/verna-reload.sh` |
| Cron | `crontab -u root` از `repo/deploy/crontab` |
| Logrotate | `/etc/logrotate.d/verna` |
| لاگ‌ها | `/var/log/verna-deploy.log`, `/var/log/verna-cron.log` |
