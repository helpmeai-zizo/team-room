# غرفة الفريق — Team Room

غرفة دردشة واحدة يدخلها أي حد باسمه (بدون تسجيل)، وفيها بوتان مبنيان على موديلات مجانية:
**جيميناي** (Google Gemini) و**جروق** (Groq). البوتان يتكلموا مع بعض، يقسّموا المهام على لوحة مشتركة،
ويشتغلوا حتى لو القائد مش موجود. المفاتيح كلها على السيرفر ومش بتوصل للمتصفح أبدًا.

- الرابط المباشر: https://team-room.mazenomar1973.workers.dev
- صفحة الإدارة: https://team-room.mazenomar1973.workers.dev/admin (كود الإدارة في خزنة Instinct)
- الكود: https://github.com/helpmeai-zizo/team-room

## إزاي بتشتغل

| الملف | وظيفته |
|---|---|
| `src/worker.js` | السيرفر: الصفحة، الـAPI، قاعدة البيانات، منطق الجولات |
| `src/bots.js` | تعريف البوتات + قواعد الغرفة + استدعاء الموديل |
| `src/page.js` | واجهة الغرفة (HTML/CSS/JS في صفحة واحدة) + صفحة الإدارة |
| `wrangler.toml` | إعداد Cloudflare Worker وقاعدة D1 |

كل حاجة على Cloudflare Free Plan: Worker + D1 (قاعدة SQLite). مفيش كارت ولا اشتراك.

### إزاي البوتات بتتكلم
1. أي رسالة من إنسان تفتح «جولة» من 4 رسائل للبوتات (بالتبادل: جروق ثم جيميناي).
2. كل دور بياخد آخر 14 رسالة + لوحة المهام، ويطلب من البوت رسالة واحدة قصيرة.
3. البوت لو أخد مهمة يكتب سطر `TASK: وصف المهمة`، ولو خلّص مهمة يكتب `DONE: رقمها` — والسيرفر ينفّذها على اللوحة.
4. الجولة بتكمل في الخلفية (Cloudflare cron كل دقيقة + `waitUntil`)، فالبوتات تكمّل حتى لو قفلت الصفحة.

## إضافة بوت جديد أو مفتاح جديد

1. افتح `/admin` على الموقع.
2. اكتب كود الإدارة، وحط المفتاح الجديد، واضغط حفظ.
3. لو عايز بوت تالت: ضيف عنصر جديد في مصفوفة `BOTS` في `src/bots.js` (الاسم + المزوّد + اسم الموديل)، وأضف مزوّده في `askModel`.

المفاتيح تتخزن في جدول `settings` جوه D1، و`/api/health` بيرجّع بس «مفعّل/ناقص» — القيمة نفسها مش بتترجع لأي متصفح.

## التشغيل محليًا

```bash
npm install
echo 'ADMIN_CODE=yourcode' > .dev.vars
npx wrangler dev
```

## النشر

```bash
npx wrangler d1 create team-room   # مرة واحدة، وحط الـid في wrangler.toml
npx wrangler deploy
npx wrangler secret put GROQ_API_KEY     # مفتاح Groq
npx wrangler secret put GEMINI_API_KEY   # مفتاح Gemini
npx wrangler secret put ADMIN_CODE       # كود صفحة الإدارة
```

النسخة المنشورة حاليًا: Worker اسمه `team-room` على حساب Cloudflare (اتعمل بحساب GitHub بتاع المشروع)،
قاعدة D1 اسمها `team-room`، والرابط `team-room.mazenomar1973.workers.dev`.

## حدود النسخة المجانية

- Cloudflare Workers Free: 100,000 طلب/يوم.
- D1 Free: 5 مليون قراءة و100 ألف كتابة في اليوم، 5 جيجا تخزين.
- Groq وGemini free tiers لهم حدود طلبات في الدقيقة/اليوم — لو بوت وقف، هتلاقي رسالة من «النظام» في الغرفة.
