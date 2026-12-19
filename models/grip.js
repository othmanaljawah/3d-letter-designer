import { SEAM, chk, col, fit, font, part, plateSel, rng, stack, tab, txt } from './shared.js';

// «قرص خلفي للجوال بالاسم»: a disc with a raised rim and name, for a phone grip.
export const grip = {
  nameKey: 'name',
  tabs: [
    tab('الاسم والشكل', 'Name & shape',
      txt('name', 'الاسم (المسافة تقسمه لسطرين)', 'Name (a space splits it into two lines)', 'LUNA', 16),
      font('font', 'الخط', 'Font', 'luckiest', ['luckiest', 'titan', 'chewy', 'lilita', 'bangers', 'fredoka', 'baloobh', 'lalezar']),
      plateSel('shape', 'الشكل', 'Shape', 'scallop8', ['scallop8', 'circle', 'heart', 'squircle']),
      rng('D', 'القطر (مم)', 'Diameter (mm)', 42, 34, 56)),
    tab('الطباعة', 'Print',
      rng('T', 'سماكة القرص (مم)', 'Disc thickness (mm)', 3, 2.4, 5, 0.2),
      chk('recess', 'تجويف في الظهر لقاعدة المسكة (1 مم)', 'Recess in the back for the grip base (1 mm)', true)),
    tab('الألوان', 'Colours', col('c1', 'القرص', 'Disc', '#f4a7c3'), col('c2', 'الحافة', 'Rim', '#d6336c'), col('c3', 'الاسم', 'Name', '#ffffff')),
  ],
  async build(p, S) {
    const words = p.name.trim().split(/\s+/).filter(Boolean);
    const lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : words;
    await S.loadFont(p.font, p.name || 'A');
    const D = p.D, lh = lines.length > 1 ? D * 0.2 : D * 0.28;
    const items = lines.map(l => fit(S, l, p.font, lh, D * 0.64));
    const g = S.grid({ x0: -D / 2 - 2, y0: -D / 2 - 2, x1: D / 2 + 2, y1: D / 2 + 2 });
    const disc = S.plate(g, p.shape, 0, 0, D, D);
    const ys = stack(items, lh * 0.22, p.shape === 'heart' ? D * 0.06 : 0);
    const name = items.length ? S.intersect(S.offset(S.draw(g, c => items.forEach((it, i) => it.draw(c, 0, ys[i]))), 0.2), S.offset(disc, -2.2)) : null;
    const body = p.recess
      ? S.merge([S.extrude(S.subtract(disc, S.circle(g, 0, 0, Math.min(D * 0.36, 17))), 0, 1), S.extrude(disc, 1 - SEAM, p.T)])
      : S.extrude(disc, 0, p.T);
    return [
      part('القرص', 'disc', p.c1, body),
      part('الحافة', 'rim', p.c2, S.extrude(S.subtract(disc, S.offset(disc, -1.6)), p.T - SEAM, p.T + 0.8)),
      // as in the reference, the name stands 3 mm proud, edged in the rim colour
      name && part('حافة الاسم', 'name-edge', p.c2, S.extrude(S.subtract(S.offset(name, 0.9), name), p.T - SEAM, p.T + 2.6)),
      name && part('الاسم', 'name', p.c3, S.extrude(name, p.T - SEAM, p.T + 3)),
    ].filter(Boolean);
  },
};
