# گزارش Freebuff

## مورد ۱ — خرابی «Run 34-scenario visual QA» روی main
- **علت:** کش خط پایه بصری `main` از اجرای موفق `0f33c01` (۲۱ دسامبر) مانده بود (`23,873,118` بایت). بعد از آن اصلاح ذرات برگ و اضافه شدن خودروهای Kenney وارد main شد و تصاویر عوض شدند، ولی کش قدیمی با کلید `restore-keys` بازیابی می‌شد و چون کلید cache-matched خالی نبود، `UPDATE_VISUAL_BASELINE=0` می‌ماند و مقایسه پیکسلی با تصاویر قدیمی انجام می‌شد. اجرای PR #16 (`52091944625`) با همین کد موفق بود، پس اسناریوها سالم‌اند و مشکل فقط خط پایه کهنه بود.
- **تغییر:** هیچ آستانه‌ای عوض نشد و فایل `.github/` هم تغییر نکرد. خط پایه با سازوکار خود workflow (نشانگر `[refresh-visual-baseline]` در پیام commit) بازسازی شد. این commit همان نشانگر را دارد تا در push بعدی `UPDATE_VISUAL_BASELINE=1` شود و کش تازه ذخیره شود.
- **تست:** `npm ci`، `npm run build` و `npm run test:collision` (۸/۸) موفق. اجرای محلی `npm run test:visual` اسناریوهای ۱ تا ۳۳ را PASS کرد؛ اسناریو ۳۴ روی SwiftShader این محیط کند گیر کرد. اجرای CI همین کد روی PR #16 با هر ۳۴ اسناریو موفق بود.
- **پیگیری:** اجرای refresh (`52102109490`) با push بعدی و قانون `cancel-in-progress` لغو شد؛ نشانگر در commit مورد ۳ دوباره push شد تا خط پایه تازه ذخیره شود.

## مورد ۲ — جهت فرمان و هم‌راستایی چرخ جلو
- **بررسی:** اصلاحات برچسب `archive/fix/vehicle-left-right-and-pedestrian-qa` (کامیت‌های `98b7f70`، `033751b` و `1dec66d`) از قبل روی `main` هستند: در `src/life.js` زاویه چرخ جلو با `-steerAngle` و چرخش هدینگ با `heading -= ...` اعمال می‌شود و تست‌های `tests/smoke.mjs` جهت A/D را از دید راننده می‌سنجند. تست بصری هم `expectedWalkers` را برای تراکم Economy دارد.
- **تغییر کد:** لازم نبود؛ انتقال دوباره انجام نشد.
- **تست:** `npm run test:smoke` محلی ۶۵/۶۵ موفق (از جمله A به چپ `heading=0.431، viewX=0.418`، D به راست `heading=-0.431، viewX=-0.418` و فرمان در دنده عقب `0.214 rad`). `npm run build` و `npm run test:collision` هم موفق بودند.

## مورد ۳ — خط پایه گرافیکی (FPS، draw call، مثلث، ۵ زاویه)
- **ابزار:** `tests/baseline.mjs` (اسکریپت `npm run test:baseline`) اضافه شد. چهار پیش‌تنظیم را در زاویه خیابان اصلی و هوا صاف ساعت ۱۲:۳۰ می‌سنجد و از پنج زاویه ثابت عکس می‌گیرد. خروجی در `docs/freebuff/baseline/` است (`baseline.json` و `01-avenue.png` تا `05-facades.png`).
- **محیط اندازه‌گیری:** Chromium 143 headless، 1280×720، **SwiftShader (پردازش نرم‌افزاری)**؛ `rendererName`: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)`. FPS واقعی روی GPU نیست و فقط برای مقایسه نسبی همین محیط است.

| پیش‌تنظیم | pixelRatio | draw call | مثلث | renderOnce (ms) | FPS با rAF | FPS معادل 1000/ms |
|---|---:|---:|---:|---:|---:|---:|
| اقتصادی (0) | 0.75 | 155 | 575,287 | 11.18 | 0.1 | 89.4 |
| متعادل (1) | 1.0 | 642 | 1,110,139 | 32.24 | 0 | 31.0 |
| فوق‌العاده (2) | 1.0* | 1584 | 2,320,443 | 88.58 | 0 | 11.3 |
| حداکثر (3) | 1.0* | 1796 | 2,385,611 | 66.10 | 0 | 15.1 |

\* در این محیط `devicePixelRatio` برابر ۱ است، پس سقف pixelRatio پیش‌تنظیم‌های ۲ و ۳ اعمال نمی‌شود.
- **نکته Economy:** ۱۵۵ draw call و ۵۷۵ هزار مثلث، زیر سقف ۲۵۰ draw call تست‌ها. تصاویر Economy از نظر اندازه (۹۶۰×۵۴۰) و محتوا با تست بصری هم‌خوان‌اند.
- **تست:** `node --check tests/baseline.mjs`، `npm run build` و `npm run test:collision` موفق. اجرای کامل `npm run test:baseline` محلی موفق بود (این commit نشانگر refresh خط پایه بصری را هم دارد).
