import { SEAM, chk, col, fit, font, part, plateSel, rng, sel, tab, txt } from './shared.js';


// «زخرفة دائرية بالاسم»: a round ornament with a geometric pattern round a name.
export const ornament = {
  nameKey: 'name',
  tabs: [
    tab('التصميم', 'Design',
      sel('use', 'الاستخدام', 'Use', 'hang', [['hang', 'زينة تعليق', 'Hanging ornament'], ['favour', 'توزيعة صغيرة 50 مم بحلقة', 'Small favour, 50 mm with a loop'], ['coaster', 'قاعدة أكواب', 'Coaster']]),
      plateSel('shape', 'الشكل', 'Shape', 'circle', ['circle', 'scallop8', 'hexagon', 'flower12', 'star8']),
      txt('name', 'الاسم', 'Name', 'ريم', 20),
      sel('density', 'كثافة الزخرفة', 'Pattern density', '1', [['1', 'عادية', 'Normal'], ['2', 'أكثر', 'More'], ['3', 'الأكثر', 'Most']]),
      font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'lalezar', 'rakkas', 'marhey', 'baloobh', 'fredoka']),
      rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 110),
      rng('D', 'القطر (مم)', 'Diameter (mm)', 90, 60, 160),
      chk('hole', 'ثقب تعليق (لزينة التعليق)', 'Hanging hole (hanging ornament)', true)),
    tab('السماكات', 'Thicknesses',
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('lw', 'عرض خطوط الزخرفة (مم)', 'Pattern line width (mm)', 1.3, 0.8, 2.4, 0.1),
      rng('gap', 'فراغ حول الاسم (مم)', 'Clear space round the name (mm)', 0.8, 0, 2, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#f5efe6'), col('c2', 'الزخرفة', 'Pattern', '#c9a227'), col('c3', 'الاسم', 'Name', '#7b1e3a'), col('c4', 'الإطار', 'Rim', '#c9a227')),
  ],
  async build(p, S) {
    await S.loadFont(p.font, p.name || 'ا');
    const loop = p.use === 'favour', D = loop ? 50 : p.D, R = D / 2, hole = p.use === 'hang' && p.hole;
    const g = S.grid({ x0: -R - 2, y0: -R - 2, x1: R + 2, y1: R + (loop ? 9 : 2) });
    const disk = S.plate(g, p.shape, 0, 0, D, D);
    let pl = disk, keep = null;
    if (loop) pl = S.subtract(S.union(pl, S.circle(g, 0, R + 2.5, 4.6)), S.circle(g, 0, R + 2.5, 2.2));
    if (hole) { pl = S.subtract(pl, S.circle(g, 0, R - 7.5, 2.4)); keep = S.circle(g, 0, R - 7.5, 4.6); }
    const inner = S.offset(disk, -3);
    const N = fit(S, p.name, p.font, D * 0.32 * p.ns / 100, D * 0.62 * p.ns / 100);
    const name = N && S.intersect(S.offset(S.draw(g, c => N.draw(c, 0, 0)), 0.3), inner);
    const n = [6, 12, 18][+p.density - 1];
    let pat = S.draw(g, c => {
      c.lineWidth = p.lw; c.strokeStyle = '#fff';
      const C = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); };
      for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; C(Math.cos(a) * R / 2, Math.sin(a) * R / 2, R / 2); }
      C(0, 0, R * 0.82);
      if (p.density !== '1') C(0, 0, R * 0.55);
      if (p.density === '3') for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; C(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, R * 0.08); }
    });
    pat = S.intersect(pat, inner);
    if (name) pat = S.subtract(pat, S.close(S.offset(name, p.gap + 1.2), 2));
    if (keep) pat = S.subtract(pat, keep);
    const bt = p.bt;
    return [
      part('القاعدة', 'base', p.c1, S.extrude(pl, 0, bt)),
      part('الزخرفة', 'pattern', p.c2, S.extrude(pat, bt - SEAM, bt + 1)),
      name && part('الاسم', 'name', p.c3, S.extrude(name, bt - SEAM, bt + 1.4)),
      part('الإطار', 'rim', p.c4, S.extrude(S.subtract(disk, S.offset(disk, -2.4)), bt - SEAM, bt + 1.2)),
    ].filter(Boolean);
  },
};
