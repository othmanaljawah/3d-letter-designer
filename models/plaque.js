import { PRINT_TAB, SEAM, chk, col, fit, font, part, plateSel, rng, sel, symSel, tab, txt } from './shared.js';


// «لوحة اسم مع رسومات»: a plate in one of many shapes with two lines of text and a symbol.
export const plaque = {
  nameKey: 't1',
  tabs: [
    tab('الشكل', 'Shape',
      plateSel('shape', 'شكل اللوحة', 'Plate shape', 'rect', ['rect', 'pill', 'oval', 'hexagon', 'octagon', 'diamond', 'heart', 'star', 'shield', 'arch', 'cloud', 'seal', 'house', 'bubble', 'tag']),
      rng('W', 'العرض (مم)', 'Width (mm)', 70, 30, 120),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 46, 20, 100),
      rng('B', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      sel('hole', 'ثقب تعليق', 'Hanging hole', 'none', [['none', 'بدون', 'None'], ['top', 'فوق', 'Top'], ['left', 'يسار', 'Left']]),
      chk('rim', 'حافة بارزة', 'Raised rim', true),
      rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.8, 1, 4, 0.2),
      rng('rimH', 'ارتفاع الحافة (مم)', 'Rim height (mm)', 1, 0.4, 2, 0.1)),
    tab('الكتابة', 'Text',
      txt('t1', 'النص الرئيسي', 'Main text', 'اسمك', 30), font('f1', 'خطه', 'Its font', 'ruqaa', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
      rng('s1', 'حجمه (مم)', 'Its size (mm)', 16, 6, 40), rng('y1', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 0, -30, 30),
      txt('t2', 'سطر ثانٍ', 'Second line', '', 40), font('f2', 'خطه', 'Its font', 'amiri', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
      rng('s2', 'حجمه (مم)', 'Its size (mm)', 8, 4, 24), rng('y2', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', -14, -40, 40),
      rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.2, 0.4, 2.5, 0.1)),
    tab('الرمز', 'Symbol',
      symSel('sym', 'الرمز', 'Symbol', 'none'), rng('ss', 'حجمه (مم)', 'Its size (mm)', 12, 6, 40),
      rng('ys', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 12, -30, 30),
      rng('sH', 'ارتفاعه (مم)', 'Its height (mm)', 1.2, 0.4, 2.5, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#e0b84c'), col('c2', 'الحافة', 'Rim', '#1b2a41'), col('c3', 'الكتابة', 'Text', '#1b2a41'), col('c4', 'الرمز', 'Symbol', '#1b2a41')),
    PRINT_TAB,
  ],
  async build(p, S) {
    await Promise.all([S.loadFont(p.f1, p.t1 || 'A'), S.loadFont(p.f2, p.t2 || 'A')]);
    const { W, H, B } = p, g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
    let pl = S.plate(g, p.shape, 0, 0, W, H), keep = null;
    if (p.hole !== 'none') {
      const [hx, hy] = p.hole === 'top' ? [0, H / 2 - 4.5] : [-W / 2 + 4.5, 0];
      pl = S.subtract(pl, S.circle(g, hx, hy, 2.2)); keep = S.circle(g, hx, hy, 4.6);
    }
    let inner = S.offset(pl, -(p.rim ? p.rimW + 1 : 1.5));
    if (keep) inner = S.subtract(inner, keep);
    const maxW = W - 2 * (p.rim ? p.rimW : 0) - 8;
    const t1 = fit(S, p.t1, p.f1, p.s1, maxW), t2 = fit(S, p.t2, p.f2, p.s2, maxW);
    const text = t1 || t2 ? S.intersect(S.draw(g, c => { t1?.draw(c, 0, p.y1); t2?.draw(c, 0, p.y2); }), inner) : null;
    let sym = p.sym !== 'none' ? S.intersect(S.symbol(g, p.sym, [[0, p.ys]], p.ss), inner) : null;
    if (sym && text) sym = S.subtract(sym, S.offset(text, 0.6));
    return [
      part('اللوحة', 'plate', p.c1, S.extrude(pl, 0, B, p.foot)),
      p.rim && part('الحافة', 'rim', p.c2, S.extrude(S.subtract(pl, S.offset(pl, -p.rimW)), B - SEAM, B + p.rimH)),
      text && part('الكتابة', 'text', p.c3, S.extrude(text, B - SEAM, B + p.tH)),
      sym && part('الرمز', 'symbol', p.c4, S.extrude(sym, B - SEAM, B + p.sH)),
    ].filter(Boolean);
  },
};
