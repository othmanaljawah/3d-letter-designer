import { PRINT_TAB, STYLES, chk, col, font, nameTag, rng, sel, symSel, tab, txt } from './shared.js';

const isClassic = p => p.style === 'classic', notClassic = p => p.style !== 'classic';

// «ميدالية اسم بإطار»: a name keychain whose base follows the letters.
export const medallion = {
  nameKey: 'name',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الكتابة', 'Text',
      // each style has its own set of controls; picking one puts in that style's own starting values
      { ...sel('style', 'الستايل', 'Style', 'classic', STYLES), presets: {
        classic: { size: 32, bold: 0.6, spacing: 0, relief: 0.8, margin: 2, T: 3, ring: 'right', hr: 2.2, c1: '#e0b84c', c2: '#1b2a41' },
        puffy: { caps: false, size: 18, puff: 0.6, spacing: 0.03, relief: 2, margin: 3, T: 2.4, ring: 'left', hr: 2.4, c1: '#f4f1ea', c2: '#f48fb1' },
        sticker: { caps: true, size: 18, bold: 0.6, spacing: 0.03, relief: 1.2, margin: 3, T: 2.4, ring: 'left', hr: 2.4, c1: '#ffffff', c2: '#f48fb1' } } },
      txt('name', 'الاسم', 'Name', 'نورة', 20),
      { ...chk('caps', 'حروف إنجليزية كبيرة (CAPITAL)', 'Latin capitals', false), when: notClassic },
      { ...font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']), when: isClassic },
      { ...font('bfont', 'الخط', 'Font', 'fredoka', ['fredoka', 'baloo', 'lilita', 'chewy', 'titan', 'lemonada', 'baloobh', 'marhey', 'lalezar']), when: notClassic },
      rng('size', 'حجم الخط (مم) — يكبر الاسم والميدالية معه', 'Font size (mm) — the name and the medallion grow with it', 32, 8, 60),
      { ...rng('bold', 'سمك خط الاسم / تسميك الحروف (مم)', 'Name stroke / letters bolder by (mm)', 0.6, 0, 2, 0.1), when: p => p.style !== 'puffy' },
      { ...rng('puff', 'نفخ الحروف (مم)', 'Letter puff (mm)', 0.6, 0, 3, 0.1), when: p => p.style === 'puffy' },
      { ...rng('spacing', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.2, 0.01), when: notClassic },
      { ...symSel('sym', 'رمز بجانب الاسم', 'Symbol beside the name', 'none'), when: isClassic },
      { ...sel('where', 'مكان الرمز', 'Symbol position', 'one', [['one', 'جهة واحدة (عكس الحلقة)', 'One side (opposite the loop)'], ['both', 'الجهتين', 'Both sides']]), when: isClassic },
      { ...rng('symPct', 'حجم الرمز % من حجم الخط', 'Symbol size, % of the font size', 80, 40, 120, 5), when: isClassic }),
    tab('الشكل', 'Shape',
      rng('T', 'سماكة القاعدة / الميدالية (مم)', 'Base / medallion thickness (mm)', 3, 1.6, 5, 0.1),
      { ...sel('body', 'جسم الميدالية', 'Body', 'base', [['base', 'قاعدة تتبع الحروف + حلقة', 'Base following the letters + loop'], ['letters', 'الحروف فقط + حلقة', 'Letters only + loop']]), when: isClassic },
      { ...rng('margin', 'عرض الحافة حول الحروف (مم)', 'Edge round the letters (mm)', 2, 1, 6, 0.1), when: p => p.style !== 'classic' || p.body !== 'letters' },
      { ...rng('link', 'عرض الربط حول الحروف (مم)', 'Link width round the letters (mm)', 1, 0, 3, 0.1), when: p => isClassic(p) && p.body === 'letters' },
      { ...chk('bar', 'شريط يربط الحروف والنقاط', 'A bar joining the letters and dots', false), when: p => isClassic(p) && p.body === 'letters' },
      rng('relief', 'ارتفاع الحروف فوق القاعدة (مم)', 'Letters above the base (mm)', 0.8, 0.3, 4, 0.1),
      sel('ring', 'مكان الحلقة', 'Loop position', 'right', [['left', 'يسار', 'Left'], ['top', 'فوق بالنص', 'Top, centred'], ['right', 'يمين', 'Right'], ['none', 'بدون', 'None']]),
      rng('hr', 'نصف قطر فتحة الحلقة (مم)', 'Loop hole radius (mm)', 2.2, 1.5, 4, 0.1),
      { ...rng('wall', 'سمك جدار الحلقة (مم)', 'Loop wall (mm)', 2, 1, 4, 0.1), when: isClassic }),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#e0b84c'), col('c2', 'الاسم', 'Name', '#1b2a41')),
    PRINT_TAB,
  ],
  // puffy and sticker use their own font list, no symbol, and a base following the letters
  build: (p, S) => nameTag(S, { ...p, labels: ['القاعدة', 'الاسم'], ...(isClassic(p) ? { caps: false, ref: true } : { font: p.bfont, sym: 'none', body: 'base' }) }),
};
