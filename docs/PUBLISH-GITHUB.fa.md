# گذاشتن الون روی گیت‌هاب و دیدنش در مرورگر

سه راه دارد. راه ۱ برای «فقط ببینم روی گوشی/کامپیوتر باز می‌شود» کافی است،
راه ۲ همان چیزی است که به دانش‌آموز می‌دهید، راه ۳ فقط برای دیدن فوری خودتان است.

## راه ۱ — GitHub Pages (رایگان، https، بدون cPanel)

1. اگر پروژه هنوز فقط روی گوشی/کامپیوتر است: روی گیت‌هاب یک مخزن بسازید (مثلاً `elven1`) و فایل‌ها را push کنید.
   ```bash
   git remote add origin https://github.com/USERNAME/elven1.git   # اگر هنوز remote ندارد
   git add -A
   git commit -m "Fix launcher, music path, quality setting"
   git push -u origin main
   ```
2. در گیت‌هاب: **Settings → Pages**.
   - Source: `Deploy from a branch`
   - Branch: `main` و پوشهٔ `/ (root)`
   - Save.
3. یک تا دو دقیقه بعد آدرس آماده است:
   `https://USERNAME.github.io/elven1/`
   همین آدرس باید **بازی** را باز کند (`index.html` ریشه). اگر صفحهٔ ۴۰۴ دیدید، یعنی Pages هنوز
   deploy نشده یا شاخه/پوشه را اشتباه انتخاب کرده‌اید.
4. لانچر تک‌فایلی هم آنجا کار می‌کند:
   `https://USERNAME.github.io/elven1/ELVEN.html`
   GitHub Pages خودش هدر `Access-Control-Allow-Origin: *` می‌فرستد، پس همان کاری را که `.htaccess`
   روی cPanel انجام می‌دهد اینجا خودکار انجام می‌شود (`.htaccess` روی Pages نادیده گرفته می‌شود و ضرری ندارد).

### اگر آدرس هاست عوض شد
آدرس هاست در `host.config.json` و در یک خط از `ELVEN.html` (`var HOST = "..."`) نوشته شده است.
```bash
python3 tools/build_launcher.py https://USERNAME.github.io/elven1/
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
| `404` روی `/elven1/` | Pages هنوز deploy نشده یا شاخه اشتباه است |
| `NOT_CONFIGURED` در ELVEN.html | خط `var HOST` هنوز آدرس قدیمی/جای‌نگهدار است |
| `CORS_BLOCKED` | روی هاستی غیر از Pages هستید و `.htaccess` اعمال نشده |
