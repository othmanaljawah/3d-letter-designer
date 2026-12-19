import { PRINT_TAB, SEAM, chk, col, fit, font, part, rng, tab, txt } from './shared.js';


// «منظم مكتب بالاسم»: a tray with compartments and a name front to glue on, letters inlaid.
export const deskOrganiser = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name', txt('name', 'الاسم', 'Name', 'Olivia', 14), font('font', 'الخط', 'Font', 'fredoka', ['fredoka', 'chewy', 'luckiest', 'titan', 'baloobh', 'marhey'])),
    tab('المقاسات', 'Sizes',
      rng('W', 'العرض (مم)', 'Width (mm)', 210, 80, 300),
      rng('H', 'ارتفاع الواجهة (مم)', 'Front height (mm)', 85, 40, 140),
      rng('D', 'العمق (مم)', 'Depth (mm)', 70, 30, 140)),
    tab('الحروف والإطار', 'Letters & frame',
      rng('outline', 'عرض الإطار حول الحروف (مم)', 'Outline round the letters (mm)', 3, 1, 8, 0.5),
      rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.15, 0, 2, 0.05),
      rng('sp', 'تباعد الحروف', 'Letter spacing', 0, -3, 8, 0.5)),
    tab('الأقسام', 'Compartments',
      rng('cols', 'عدد الأقسام', 'Compartments', 3, 1, 8),
      rng('wallH', 'ارتفاع الجدران (مم)', 'Wall height (mm)', 40, 15, 100),
      rng('wall', 'سماكة الجدار والأرضية (مم)', 'Wall and floor thickness (mm)', 2, 1.2, 4, 0.2)),
    tab('التشطيب', 'Finish',
      rng('pocket', 'عمق تجويف الحروف في الواجهة (مم)', 'Letter pocket depth in the front (mm)', 1.6, 0.6, 3, 0.1),
      rng('relief', 'بروز الحروف فوق الواجهة (مم)', 'Letters stand above the front (mm)', 1.6, 0.6, 3, 0.1),
      rng('clr', 'خلوص الحروف في التجويف (مم)', 'Letter clearance in the pocket (mm)', 0.2, 0, 0.6, 0.05),
      chk('show', 'إظهار الحروف (أطفئه لتطبع الواجهة بدونها)', 'Show the letters (turn off to print the front without them)', true),
      { ...rng('explode', 'رفع الحروف فوق مكانها في الواجهة (مم) — 0 يضعها بجانب الواجهة للطباعة', 'Raise the letters over their place in the front (mm) — 0 lays them beside it for printing', 0, 0, 40), when: p => p.show },
      col('c1', 'المنظم والواجهة', 'Organiser and front', '#f4ede3'), col('c2', 'الحروف', 'Letters', '#eaa5b3')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const name = p.name.trim();
    if (!name) return [];
    await S.loadFont(p.font, name);
    const { W, D, wall: w } = p, PT = 4;
    // tray, printed upright
    const gt = S.grid({ x0: -W / 2 - 2, y0: -D / 2 - 2, x1: W / 2 + 2, y1: D / 2 + 2 });
    const outer = S.draw(gt, c => { c.beginPath(); c.roundRect(-W / 2, -D / 2, W, D, 6); c.fill(); });
    const cw = (W - (p.cols + 1) * w) / p.cols;
    const cells = S.draw(gt, c => { for (let i = 0; i < p.cols; i++) { c.beginPath(); c.roundRect(-W / 2 + w + i * (cw + w), -D / 2 + w, cw, D - 2 * w, 3); c.fill(); } });
    const tray = S.merge([S.extrude(outer, 0, w, p.foot), S.extrude(S.subtract(outer, cells), w - SEAM, p.wallH)]);
    // front panel, printed flat below the tray; the letters are printed apart and pressed in
    const N = fit(S, name, p.font, p.H * 0.6, W - 2 * p.outline - 6, { spacing: p.sp / 40 });
    const fy = -D / 2 - 14 - p.H / 2, bar = Math.min(p.wallH, p.H * 0.5);
    const ny = fy + p.H / 2 - N.bh / 2 - p.outline - p.bold;
    const gf = S.grid({ x0: -W / 2 - 2, y0: fy - p.H / 2 - 2, x1: W / 2 + 2, y1: fy + p.H / 2 + 2 });
    let L = S.draw(gf, c => N.draw(c, 0, ny));
    if (p.bold) L = S.offset(L, p.bold);
    const front = S.union(S.offset(L, p.outline), S.draw(gf, c => { c.beginPath(); c.roundRect(-W / 2, fy - p.H / 2, W, bar, 4); c.fill(); }));
    const panel = S.merge([S.extrude(front, 0, PT - p.pocket, p.foot), S.extrude(S.subtract(front, S.offset(L, p.clr)), PT - p.pocket - SEAM, PT)]);
    const lg = p.show ? S.extrude(L, 0, p.pocket + p.relief, p.foot) : null;
    // raised over the front to show how they sit; at 0 they lie beside it, ready to print
    const letters = !lg ? null : p.explode > 0 ? lg.translate(0, 0, PT - p.pocket + p.explode) : lg.translate(0, -p.H - 10, 0);
    return [
      part('المنظم', 'tray', p.c1, tray, 'Tray'),
      part('الواجهة', 'front', p.c1, panel, 'Front'),
      part('الحروف', 'letters', p.c2, letters, 'Letters'),
    ].filter(Boolean);
  },
};
