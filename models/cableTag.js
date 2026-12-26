import { STYLES, chk, col, font, nameTag, rng, sel, tab, txt } from './shared.js';


// «وسم اسم للشاحن»: a name tag with a clip that snaps onto a cable.
export const cableTag = {
  nameKey: 'name',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الاسم', 'Name',
      sel('style', 'الستايل', 'Style', 'classic', STYLES),
      txt('name', 'الاسم', 'Name', 'عباس', 16),
      font('font', 'الخط', 'Font', 'lalezar', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas', 'fredoka', 'baloo', 'lilita', 'chewy', 'titan', 'lemonada', 'baloobh', 'marhey']),
      chk('caps', 'حروف إنجليزية كبيرة', 'Latin capitals', false),
      rng('size', 'حجم الحروف (مم)', 'Letter size (mm)', 14, 8, 30),
      rng('level', 'تسوية ميل الاسم العربي (لخطوط تطلع أو تنزل مثل الرقعة)', 'Level a sloping Arabic name (fonts like Ruqaa)', 0.8, 0, 1, 0.1),
      rng('drop', 'إنزال آخر حرف في الاسم العربي (مم)', 'Lower the last Arabic letter (mm)', 0, 0, 3, 0.1),
      rng('margin', 'الحد حول الاسم (مم)', 'Border round the name (mm)', 1.8, 0.8, 4, 0.1),
      rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 0.8, 0.4, 1.6, 0.2),
      rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.2, 0, 1.5, 0.1),
      rng('puff', 'النفخ في الستايل المنفوخ (مم)', 'Puff in the puffy style (mm)', 0.6, 0, 2, 0.1)),
    tab('الكيبل والتركيب', 'Cable & fit',
      rng('d', 'قطر الكيبل (مم) — قيسه عند الكيبل نفسه', 'Cable diameter (mm) — measure the cable itself', 3.4, 2, 9, 0.1),
      rng('fit', 'الفراغ بين القطعتين (مم) — 0.10 إلى 0.15 يناسب أغلب الطابعات، زِده لو ضيق', 'Gap between the pieces (mm) — 0.10–0.15 suits most printers; raise it if tight', 0.1, 0.08, 0.2, 0.01),
      rng('T', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 1.6, 1.4, 5, 0.1),
      rng('cap', 'زيادة سماكة الغطاء (مم)', 'Extra cap thickness (mm)', 1.2, 0, 3, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'القاعدة والغطاء', 'Base and cap', '#1f6f8b'), col('c2', 'الاسم', 'Name', '#f2c14e')),
    tab('العرض', 'View', chk('explode', 'عرض مفكك (يرفع الغطاء فوق القاعدة للتوضيح)', 'Exploded view (lifts the cap over the base to show the fit)', false)),
  ],
  // the letters are drawn at 1.1 × the size
  build: (p, S) => nameTag(S, { ...p, size: p.size * 1.1, spacing: 0, foot: 0, clip: { d: p.d, fit: p.fit, cap: p.cap }, labels: ['القاعدة', 'الغطاء', 'الاسم'] }),
};
