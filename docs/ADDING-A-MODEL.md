# إضافة نموذج جديد

كل نموذج في ملف واحد داخل `models/`. إضافة نموذج = **ملف جديد + سطران**.

## الخطوات

1. **أنشئ الملف** `models/<المفتاح>.js`. المفتاح كلمة إنجليزية واحدة، مثل `nameLamp`. انسخ القالب أدناه.
2. **سجّله في `kits.js`** بسطرين:
   ```js
   import { nameLamp } from './models/nameLamp.js';
   // ثم داخل KITS، في مكانه من القائمة:
   nameLamp,
   ```
3. **أضفه لقائمة النماذج في `data.js`** (مصفوفة `MODELS`):
   ```js
   ['مصباح بالاسم', 'Name lamp', '1.0', 'nameLamp'],
   ```
   الترتيب في `MODELS` هو ترتيب الظهور في القائمة.
4. **إن استعمل خطاً جديداً،** أضفه إلى `FONTS` في `data.js`، وضع ملف الخط ورخصته في `vendor/fonts/`. الخطوط المقبولة مفتوحة الرخصة فقط (OFL).
5. **شغّل الفحص والاختبارات:**
   ```powershell
   npx eslint .
   ```
   ```powershell
   npm test
   ```
   الاختبارات تبني كل نموذج بإعداداته الافتراضية، وتفحص أن قطعه صالحة للطباعة وتُصدَّر بلا أخطاء.

## القالب

```js
import { PRINT_TAB, col, fit, font, part, rng, tab, txt } from './shared.js';

// «مصباح بالاسم»: وصف قصير لما يبنيه النموذج.
export const nameLamp = {
  nameKey: 'name',                 // الحقل الذي يُعرض كاسم التصميم في «تصاميمي»
  tabs: [
    tab('الاسم', 'Name',
      txt('name', 'الاسم', 'Name', 'سارة', 16),
      font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'ruqaa', 'cairo']),
      rng('W', 'العرض (مم)', 'Width (mm)', 120, 60, 200)),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#ffffff'), col('c2', 'الاسم', 'Name', '#1c1c20')),
    PRINT_TAB,                     // «تحسينات الطباعة»: تصغير الطبقة الأولى
  ],
  // p: قيم كل الحقول بمفاتيحها. S: محرّك الأشكال (shapes.js).
  // يُرجع قطعاً جاهزة للطباعة بالمليمتر، مستلقية على السرير (z = 0).
  async build(p, S) {
    await S.loadFont(p.font, p.name || 'A');
    const it = fit(S, p.name, p.font, 30, p.W - 10);          // نص بارتفاع 30 مم، لا يتجاوز العرض
    const g = S.grid({ x0: -p.W / 2 - 2, y0: -25, x1: p.W / 2 + 2, y1: 25 });
    const base = S.plate(g, 'rect', 0, 0, p.W, 40);            // لوح مستطيل بزوايا ناعمة (الأشكال: PLATES في shared.js)
    const name = S.draw(g, c => it.draw(c, 0, 0));
    return [
      part('القاعدة', 'base', p.c1, S.extrude(base, 0, 3)),
      part('الاسم', 'name', p.c2, S.extrude(name, 3 - 0.02, 5)),
    ];
  },
};
```

## أنواع الحقول (من `models/shared.js`)

| الدالة | الحقل |
|---|---|
| `txt(k, عربي, English, افتراضي, أقصى طول)` | نص |
| `rng(k, عربي, English, افتراضي, أدنى, أقصى, خطوة)` | منزلق رقمي |
| `sel(k, عربي, English, افتراضي, [[قيمة, عربي, English], …])` | قائمة اختيار |
| `font(k, عربي, English, افتراضي, [مفاتيح الخطوط])` | اختيار خط |
| `chk(k, عربي, English, true/false)` | مربع اختيار |
| `col(k, عربي, English, '#rrggbb')` | لون |
| `letter(k, عربي, English, 'A')` | حرف واحد |
| `img(k, عربي, English)` | رفع صورة |
| `tab(عربي, English, …حقول)` | تبويب |
| `tabIf(p => شرط, عربي, English, …حقول)` | تبويب يظهر بشرط |

ولإخفاء حقل بشرط: `{ ...rng(...), when: p => p.style === 'x' }`.

## محرّك الأشكال (`S`، من `shapes.js`)

كل الأشكال حقول ثنائية الأبعاد على شبكة بالمليمتر، ثم تُرفع لمجسّمات:

| المجموعة | الدوال |
|---|---|
| الشبكة | `S.grid({x0, y0, x1, y1})` |
| رسم على الشبكة (canvas بالمليمتر، y للأعلى) | `S.draw(g, c => …)` |
| أشكال جاهزة | `S.plate(g, شكل, cx, cy, w, h)` · `S.circle(g, cx, cy, r)` · `S.symbol(...)` |
| عمليات | `S.union` · `S.subtract` · `S.intersect` · `S.offset(a, مم)` · `S.round` |
| النص | `await S.loadFont(مفتاح, النص)` · `S.textItem(...)`، أو `fit(...)` من `shared.js` |
| المجسّمات | `S.extrude(a, z0, z1)` · `S.merge([...])` |

## أين يوضع الكود

- **ما يخص نموذجاً واحداً** (ثوابته ودواله المساعدة): في ملفه، فوق `export const`.
- **ما يستعمله أكثر من نموذج:** في `models/shared.js`.
- **لا تعدّل `kits.js`** إلا لتسجيل النموذج. فيه السجل والتحقق من القيم المحفوظة فقط.
