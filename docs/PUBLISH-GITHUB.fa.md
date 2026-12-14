# گذاشتن الون روی گیت‌هاب و دیدنش در مرورگر

سه راه دارد. راه ۱ آسان‌ترین است و به cPanel کاری ندارد.

## راه ۱ — GitHub Pages (رایگان، https، بدون cPanel)

مخزن `elven1` از قبل همه‌چیز را دارد، از جمله یک workflow آماده:
`.github/workflows/pages.yml`. فقط یک سوئیچ را باید **یک‌بار** روشن کنید، چون گیت‌هاب اجازه نمی‌دهد
یک گردش‌کار خودش برای اولین بار Pages را بسازد (خطای `Resource not accessible by integration`).

1. برو به `https://github.com/tomy6911pro-sudo/elven1/settings/pages`
   (از صفحهٔ مخزن: **Settings** → در ستون چپ **Pages**).
2. در بخش **Build and deployment** → **Source** گزینهٔ **GitHub Actions** را انتخاب کن.
   (همین؛ شاخه و پوشه لازم نیست.)
3. برو به تب **Actions** → گردش‌کار **Deploy to GitHub Pages** → **Run workflow** → `main` → Run.
   از این به بعد هر push خودش deploy می‌شود.
4. حدود یک دقیقه بعد بازی اینجا زنده است:
   `https://tomy6911pro-sudo.github.io/elven1/`
   و نسخهٔ تک‌فایلی دانش‌آموز:
   `https://tomy6911pro-sudo.github.io/elven1/ELVEN.html`

اگر مرحلهٔ ۳ را انجام ندهید، با اولین push بعدی هم خودش اجرا می‌شود.

### اگر راه ۱ را نمی‌خواهید (حالت شاخه)
اگر در همان صفحهٔ **Source** گزینهٔ `Deploy from a branch` را انتخاب کردید، شاخه `main` و پوشه
`/ (root)` را بدهید. در این حالت فایل `.github/workflows/pages.yml` را پاک کنید (یا در تب Actions
غیرفعالش کنید)، وگرنه هر push یک اجرای قرمز بی‌فایده می‌سازد.

### اگر آدرس هاست عوض شد
آدرس هاست در `host.config.json` و در یک خط از `ELVEN.html` (`var HOST = "..."`) نوشته شده است.
```bash
python3 tools/build_launcher.py https://tomy6911pro-sudo.github.io/elven1/
```
یا بدون Python: همان خط `var HOST` را در `ELVEN.html` دستی عوض کنید (و `host.config.json` را
هم‌تراز نگه دارید). بعد commit و push؛ دانش‌آموز **فایل جدید نمی‌خواهد**، هر بار آخرین نسخه از هاست می‌آید.

### نکته‌های Pages
- مخزن باید **Public** باشد (یا حساب Pro برای Pages خصوصی).
- حجم هر فایل تا ۱۰۰ مگابایت و حجم کل سایت ۱ گیگابایت است؛ پروژهٔ فعلی (~۴۶ مگابایت) جا می‌شود.
- فایل `.nojekyll` در ریشه هست تا Pages هیچ فایلی را حذف/پردازش نکند؛ آن را پاک نکنید.
- گیت‌هاب برای فایل‌های ثابت `Cache-Control` حدوداً ۱۰ دقیقه می‌گذارد؛ پس «آپلود کردم ولی عوض نشد»
  معمولاً چند دقیقه صبر یا یک بار `Hard refresh` می‌خواهد.

## راه ۲ — همان cPanel فعلی (روش دانش‌آموز)
آدرس فعلی داخل پروژه `https://happym1899.ir/elven/` است. برای به‌روزرسانی فقط فایل‌های عوض‌شده را
روی هاست بگذارید. جزئیات: `docs/INSTALL-CPANEL.fa.md`.

## راه ۳ — دیدن فوری روی همین گوشی/کامپیوتر
در ریشهٔ پروژه:
```bash
python3 -m http.server 8000
```
سپس `http://localhost:8000/` را باز کنید. (فایل را با دوبار کلیک از `file://` باز نکنید؛ ES modules
روی `file://` اجرا نمی‌شوند — برای همین حالت `ELVEN.html` ساخته شده است.)

## بعد از هر تغییر، قبل از push
اگر فایلی اضافه/حذف/تغییر کرد:
```bash
python3 tools/build_launcher.py     # آدرس هاست را می‌نویسد و launcher/manifest.json را از نو می‌سازد
```
`launcher/manifest.json` فقط برای نوار درصد و پیش‌دانلود است؛ اگر کهنه بماند بازی از کار نمی‌افتد،
ولی نوار پیشرفت عدد غلط نشان می‌دهد.

## اگر بازی باز نشد، کد خطا را ببینید
| نشانه | معنی |
|---|---|
| صفحه کاملاً سفید | کنسول مرورگر (Safari: از Mac وصل شوید؛ Chrome Android: chrome://inspect) |
| `404` روی `/elven1/` | Pages روشن نشده (مرحلهٔ ۲ راه ۱) یا اجرای Actions شکست خورده |
| اجرای قرمز در تب Actions با پیام `Resource not accessible by integration` | Pages را روشن نکرده‌اید: Settings → Pages → Source: GitHub Actions |
| `NOT_CONFIGURED` در ELVEN.html | خط `var HOST` هنوز آدرس قدیمی/جای‌نگهدار است |
| `CORS_BLOCKED` | روی هاستی غیر از Pages هستید و `.htaccess` اعمال نشده |
| بازی روی Pages باز می‌شود ولی نسخهٔ قدیمی است | حافظهٔ موقت (~۱۰ دقیقه)؛ یک بار refresh کامل یا آدرس را با `?v=2` باز کنید |
