import { SEAM, chk, col, font, part, rng, sel, tab, txt } from './shared.js';

// «قرص خلفي للجوال بالاسم»: a disc with a raised rim and name, for a phone grip.
export const grip = {
  nameKey: 'name',
  tabs: [
    tab('الاسم والشكل', 'Name & shape',
      txt('name', 'الاسم (المسافة تقسمه لسطرين)', 'Name (a space splits it into two lines)', 'LUNA', 16),
      font('font', 'الخط', 'Font', 'luckiest', ['luckiest', 'titan', 'chewy', 'lilita', 'bangers', 'fredoka', 'baloobh', 'lalezar']),
      sel('shape', 'الشكل', 'Shape', 'scallop8', [['scallop8', 'زهرة', 'Flower'], ['circle', 'دائرة', 'Circle'], ['heart', 'قلب', 'Heart'], ['squircle', 'مربع ناعم', 'Soft square']]),
      rng('D', 'القطر (مم)', 'Diameter (mm)', 42, 34, 56)),
    tab('الطباعة', 'Print',
      rng('T', 'سماكة القرص (مم)', 'Disc thickness (mm)', 3, 2.4, 5, 0.2),
      chk('recess', 'تجويف خلفي للتركيب (12.4 مم)', 'Recess in the back to fit it (12.4 mm)', true)),
    tab('الألوان', 'Colours', col('c1', 'القرص', 'Disc', '#f4a7c3'), col('c2', 'الحافة', 'Rim', '#d6336c'), col('c3', 'الاسم', 'Name', '#ffffff')),
  ],
  // As the reference builds it: the flower is eight circles round a middle one (so it is a little wider than
  // the diameter), the name as large as 0.7 of the disc allows (two lines when it has a space and more than
  // five letters), grown 0.2 and kept 1.4 inside the rim; the name and its edge are domed in ten steps of a
  // quarter circle; the back has a round recess 12.4 across and 2 deep.
  async build(p, S) {
    const txt0 = p.name.trim().slice(0, 12) || 'LUNA', words = txt0.split(/\s+/);
    await S.loadFont(p.font, txt0);
    const D = p.D, Z = p.T, m = D * 0.56 + 2, g = S.grid({ x0: -m, y0: -m, x1: m, y1: m });
    const shape = S.draw(g, c => {
      c.beginPath();
      if (p.shape === 'circle') c.arc(0, 0, D / 2, 0, 2 * Math.PI);
      else if (p.shape === 'heart') {
        for (let i = 0; i <= 120; i++) {
          const t = i / 120 * 2 * Math.PI, s2 = D / 33;
          c.lineTo(16 * Math.sin(t) ** 3 * s2, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2.5) * s2);
        }
      } else if (p.shape === 'squircle') c.roundRect(-D / 2, -D / 2, D, D, D * 0.3);
      else {
        for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(Math.cos(a) * D * 0.31 + D * 0.2, Math.sin(a) * D * 0.31); c.arc(Math.cos(a) * D * 0.31, Math.sin(a) * D * 0.31, D * 0.2, 0, 2 * Math.PI); }
        c.moveTo(D * 0.36, 0); c.arc(0, 0, D * 0.36, 0, 2 * Math.PI);
      }
      c.closePath(); c.fill();
    });
    // a line of the name at most w wide and h (as the font size × 1.35) high, centred on y
    const line = (t, y, w, h) => {
      const one = S.textItem(t, p.font, { k: 1 }), it = S.textItem(t, p.font, { k: Math.min(w / Math.max(one.adv, 1e-3), 1.35 * h / 100) });
      return c => it.draw(c, 0, y, 0, true);
    };
    const draws = words.length > 1 && txt0.length > 5
      ? [line(words[0], D * 0.1, D * 0.64, D * 0.2), line(words.slice(1).join(' '), -D * 0.12, D * 0.64, D * 0.2)]
      : [line(txt0, 0, D * 0.7, D * 0.4)];
    const name = S.offset(S.intersect(S.offset(S.draw(g, c => draws.forEach(d => d(c))), 0.5), shape), -0.3);
    const inner = S.offset(shape, -1.4), nm = S.intersect(name, inner), ol = S.subtract(S.intersect(S.offset(nm, 0.9), inner), nm);
    const hz = Math.min(2, Z - 0.8);
    const body = S.merge([S.extrude(p.recess ? S.subtract(shape, S.circle(g, 0, 0, 6.2)) : shape, 0, hz), S.extrude(shape, hz - SEAM, Z)]);
    // a quarter-circle dome: ten layers, each shrunk by R (1 − cos θ) and topped at H sin θ
    const dome = (mask, H, R) => {
      const L = [];
      let zp = 0;
      for (let j = 1; j <= 10; j++) {
        const th = j / 10 * Math.PI / 2, e = R * (1 - Math.cos(th)), zj = H * Math.sin(th);
        if (zj - zp < 0.02) continue;
        const mk = e > 0.02 ? S.offset(mask, -e) : mask;
        if (S.isEmpty(mk)) break;
        L.push(S.extrude(mk, Z + zp - (zp ? SEAM : 0), Z + zj));
        zp = zj;
      }
      return L.length ? S.merge(L) : null;
    };
    return [
      part('القرص', 'disc', p.c1, body),
      part('الحافة', 'rim', p.c2, S.extrude(S.subtract(shape, inner), Z - SEAM, Z + 1.2)),
      part('حافة الاسم', 'name-edge', p.c2, dome(ol, 1.8, 0.7)),
      part('الاسم', 'name', p.c3, dome(nm, 3, 1.2)),
    ].filter(Boolean);
  },
};
