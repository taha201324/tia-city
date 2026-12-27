# سازمان توسعه چندعاملی TIA CITY

همه چیز روی GitHub Actions اجرا می‌شود. هیچ مدلی روی کامپیوتر شما اجرا یا دانلود نمی‌شود.

## جریان کار

`Actions → AI Organisation - run task` و نوشتن وظیفه (فارسی یا انگلیسی):

1. **implement** — Technical Director برنامه می‌ریزد و یک مهندس را انتخاب می‌کند (برای کار پیچیده «شورای طراحی» تشکیل می‌شود: دو طرح مستقل، ترجیحاً از دو مدل، و تصمیم مدیر). مهندس فایل‌ها را ویرایش می‌کند.
2. **test** — بدون هیچ کلیدی: syntax، type check، build، collision، smoke.
3. **review** — Independent Reviewer و Security Reviewer، در صورت امکان با مدلی غیر از نویسنده. اگر اختلاف داشته باشند مدیر داوری می‌کند.
4. **publish** — شاخه `ai/task-…` و Pull Request (اگر تست یا بازبینی رد شود، Draft). **ادغام همیشه با شماست.**

## راه‌اندازی (یک بار)

1. `Settings → Actions → General → Allow GitHub Actions to create and approve pull requests`
2. `Settings → Secrets and variables → Actions` (هر دو اختیاری):
   - `OPENROUTER_API_KEY` — از openrouter.ai، بدون خرید اعتبار
   - `OPENCODE_API_KEY` — از کنسول OpenCode، اگر مدل‌های رایگان بدون کلید کار نکردند
3. `Actions → AI Organisation - provider status` را اجرا کنید. تنها همین اجرا نشان می‌دهد کدام اتصال واقعاً کار می‌کند.
4. برای `main` قانون حفاظت بگذارید: الزام PR، الزام موفقیت تست‌ها، ممنوعیت force push.

## ارائه‌دهندگان (بررسی‌شده در دسامبر ۲۰۲۶)

| سرویس | وضعیت | دلیل |
|---|---|---|
| OpenCode Zen | فعال | مدل‌های رایگانِ «مدت محدود»؛ فقط از داخل OpenCode قابل استفاده |
| OpenRouter `:free` | فعال با کلید | ۲۰ درخواست در دقیقه، ۵۰ در روز بدون خرید اعتبار |
| Groq | فعال با کلید (`GROQ_API_KEY`) | سقف 8K توکن در دقیقه ممکن است برای عامل‌ها کم باشد |
| Gemini | فعال با کلید (`GOOGLE_GENERATIVE_AI_API_KEY`) | داده‌ی سطح رایگان برای بهبود محصولات Google استفاده می‌شود؛ شرایط منطقه با صاحب حساب است |
| Z.AI | فعال با کلید (`ZHIPU_API_KEY`) | مدل‌های Flash رایگان؛ یک درخواست هم‌زمان |
| Cloudflare Workers AI | فعال با `CLOUDFLARE_API_KEY` و `CLOUDFLARE_ACCOUNT_ID` | ۱۰٬۰۰۰ Neuron در روز؛ فقط حساب Workers Free رایگان می‌ماند |
| OpenAI / Claude | مسدود | API پولی |
| DeepSeek / Qwen | مسدود | API پولی (Qwen فقط سهمیه آزمایشی موقت دارد) |
| Freebuff | متصل نشده | API عمومی ندارد |

GitHub Models هم از ۳۰ ژوئیه ۲۰۲۶ بازنشسته شده است. شرایط استفاده هر سرویسی را که ثبت‌نام می‌کنید، برای محل سکونت خودتان بخوانید.

## Freebuff

Freebuff API عمومی ندارد، پس شما آن را اجرا می‌کنید: قوانین در `FREEBUFF.md` و صف کارها در `docs/freebuff/TASKS.md` است.
Pull Requestهای شاخه‌های `freebuff/…` بعد از تمام شدن CI خودکار با `AI Organisation - review pull request` بازبینی می‌شوند (اجرای دستی هم دارد).

## تنظیمات

- غیرفعال کردن سرویس: متغیر مخزن `TIA_DISABLED_PROVIDERS` (مثلاً `openrouter`) یا `enabled` در `providers.json`.
- تغییر مدل هر عامل: `roles.json` (مدل باید در allowlist همان سرویس باشد).
- اگر مدلی حذف شد، فهرست `providers.json` و `roles.json` را به‌روز کنید.

## کنترل هزینه و امنیت

- فقط مدل‌های داخل allowlist سرویس‌های `tier: free` صدا زده می‌شوند. سرویس پولی حتی با داشتن کلید مسدود است.
- هر کار GitHub Actions حداکثر ۱۰ فراخوانی عامل دارد (هر فراخوانی عامل می‌تواند چند درخواست API باشد). سقف روزانه را خود سرویس اعمال می‌کند.
- برای رایگان ماندن، به هیچ حسابی کارت بانکی یا اعتبار اضافه نکنید.
- هر فرایند مدل فقط کلید همان سرویس را می‌بیند. عامل‌ها shell و وب ندارند. مهندس‌ها فقط `src/`، `index.html` و `style.css` (و QA فقط `tests/`) را تغییر می‌دهند.
- Runner رایگان GitHub برای مخزن عمومی استفاده می‌شود.
- متن وظیفه و کد به سرویس مدل فرستاده می‌شود؛ رمز یا اطلاعات شخصی در وظیفه ننویسید.

## تست خود سیستم

`npm run test:ai-org` (برای تست سیم‌کشی OpenCode متغیر `OPENCODE_BIN` را تنظیم کنید). سرور داخل `e2e.test.mjs` یک **بدل آزمایشی** است و چیزی درباره سرویس‌های واقعی ثابت نمی‌کند.
