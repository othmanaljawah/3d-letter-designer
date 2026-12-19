import { chk, col, font, letter, letterTag, rng, sel, tab, txt } from './shared.js';


// «ميدالية حرف واسم»: a flat letter keychain with a script name on a light backing.
export const keychain = {
  letterKey: 'letter', nameKey: 'name',
  tabs: [
    tab('الحرف والاسم', 'Letter & name',
      letter('letter', 'الحرف', 'Letter', 'N'),
      font('lfont', 'خط الحرف', 'Letter font', 'graduate', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar']),
      rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 48, 30, 90),
      rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
      rng('lbold', 'سُمك خط الحرف كله (مم) — بالسالب أنحف', 'Whole letter stroke (mm) — negative = thinner', 1, -6, 3, 0.1),
      rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 1, 0, 3, 0.1),
      rng('cs', 'نعومة المنحنيات (مم) — 0 = مثل الخط الأصلي', 'Curve smoothing (mm) — 0 = as the font draws it', 0, 0, 8, 0.5),
      rng('slant', 'سُمك الخطوط المايلة (مم) — + أسمك / − أنحف', 'Slanted strokes (mm) — + thicker / − thinner', 0.75, -2, 2, 0.05),
      rng('up', 'سُمك الخطوط الواقفة (مم) — + أسمك / − أنحف', 'Upright strokes (mm) — + thicker / − thinner', -0.35, -2, 2, 0.05),
      txt('name', 'الاسم', 'Name', 'Name'),
      font('nfont', 'خط الاسم', 'Name font', 'pacifico', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey']),
      rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 90, 60, 140, 5),
      rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 62, 30, 85),
      rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 6, -20, 20),
      rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.3, 0, 1.2, 0.1)),
    tab('الشكل', 'Shape',
      sel('pmode', 'طريقة الطباعة', 'How it prints', 'one', [['one', 'طبعة وحدة بكل الألوان (طابعة متعددة الألوان)', 'One multi-colour print'], ['two', 'طبعتين: الحرف لحاله والاسم لحاله ويتركّب', 'Two prints: the letter, and the name that fits into it']]),
      { ...rng('gap', 'الفراغ حول الاسم عند التركيب (مم)', 'Gap round the name piece (mm)', 0.15, 0.05, 0.4, 0.05), when: p => p.pmode === 'two' },
      rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 2, 0.8, 5, 0.1),
      rng('rimH', 'ارتفاع الحافة البارزة (مم)', 'Raised rim height (mm)', 0.5, 0, 1.6, 0.1),
      rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.1, 0.8, 3, 0.1),
      rng('sw', 'عرض الخلفية الفاتحة حول الاسم (مم)', 'Light backing round the name (mm)', 1.8, 1, 4, 0.1),
      rng('sh', 'ارتفاع الخلفية فوق الحرف (مم)', 'Backing above the letter (mm)', 0.6, 0.4, 2.5, 0.1),
      chk('ring', 'حلقة تعليق فوق', 'Keyring loop on top', true),
      rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2.2, 1.5, 3.5, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8e5bd8'), col('c2', 'خلفية الاسم', 'Name backing', '#f4f1ea'), col('c3', 'الاسم', 'Name', '#1b2a41')),
  ],
  build(p, S) {
    return letterTag(S, { ...p, nameH: 0.6, foot: 0, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
  },
};
