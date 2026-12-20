import { PIXEL_FONT, PRINT_TAB, SEAM, assembled, chk, col, part, rand, rng, tab, txt, upright } from './shared.js';


// «اسم بحروف مكعّبة»: chunky block letters that stand in a grass-topped base.
export const blockName = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name',
      txt('name', 'الاسم (حروف إنجليزية وأرقام)', 'Name (Latin letters and digits)', 'ALEX', 10),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 24, 15, 60),
      rng('sx', 'عرض الحروف', 'Letter width', 1.25, 1, 1.8, 0.05),
      rng('depth', 'السماكة (مم)', 'Depth (mm)', 16, 5, 30, 0.5),
      rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 1.5, 0, 3, 0.25)),
    tab('الشكل', 'Shape',
      rng('soft', 'نعومة الحواف (مم)', 'Soft edges (mm)', 0.6, 0, 2, 0.1),
      chk('cracks', 'شقوق حجرية', 'Stone cracks', true),
      chk('base', 'قاعدة عشب وتراب (قطعة منفصلة)', 'Grass-and-dirt base (separate piece)', true),
      { ...rng('seed', 'شكل حافة العشب', 'Grass edge pattern', 3, 1, 30), when: p => p.base },
      { ...rng('clr', 'خلوص شقوق القاعدة (مم)', 'Base slot clearance (mm)', 0.3, 0.1, 0.6, 0.05), when: p => p.base }),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#8e8e8e'), col('c2', 'العشب', 'Grass', '#4fa845'), col('c3', 'التراب', 'Dirt', '#8b6a45')),
    PRINT_TAB,
  ],
  build(p, S) {
    const chars = [...p.name.toUpperCase()].filter(ch => PIXEL_FONT[ch]);
    if (!chars.length) return [];
    const n = chars.length, ch = p.H / 7, cw = ch * p.sx, lw = 5 * cw, total = n * lw + (n - 1) * p.gap, dep = p.depth;
    const x0 = i => -total / 2 + i * (lw + p.gap);
    const g = S.grid({ x0: -total / 2 - 2, y0: -p.H / 2 - 2, x1: total / 2 + 2, y1: p.H / 2 + 2 });
    let letters = S.draw(g, c => chars.forEach((chr, i) => PIXEL_FONT[chr].forEach((bits, r) => {
      for (let k = 0; k < 5; k++) if (bits & (16 >> k)) c.fillRect(x0(i) + k * cw - 0.12, p.H / 2 - (r + 1) * ch - 0.12, cw + 0.24, ch + 0.24);
    })));
    if (p.soft) letters = S.round(letters, p.soft);
    const geo = [];
    if (p.cracks) {
      const rnd = rand([...p.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 11));
      const cracks = S.draw(g, c => {
        c.lineWidth = 0.6; c.strokeStyle = '#fff'; c.lineCap = 'round';
        chars.forEach((_, i) => {
          for (let k = 0; k < 2; k++) {
            let x = x0(i) + rnd() * lw, y = (rnd() - 0.5) * p.H;
            c.beginPath(); c.moveTo(x, y);
            for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * cw * 1.6; y += (rnd() - 0.5) * ch * 1.6; c.lineTo(x, y); }
            c.stroke();
          }
        });
      });
      geo.push(S.extrude(letters, 0, dep - 0.7, p.foot), S.extrude(S.subtract(letters, cracks), dep - 0.7 - SEAM, dep));
    } else geo.push(S.extrude(letters, 0, dep, p.foot));
    const out = [part('الحروف', 'letters', p.c1, S.merge(geo), 'Letters')];
    if (p.base) {
      // the letters stand on their bottom edge in slots 3 mm deep
      const bl = total + 4, bw = dep + 12, by = -p.H / 2 - 12 - bw / 2;        // about as long as the name, as in the reference
      const gb = S.grid({ x0: -bl / 2 - 4, y0: by - bw / 2 - 4, x1: bl / 2 + 4, y1: by + bw / 2 + 4 });
      const dirt = S.draw(gb, c => { c.beginPath(); c.roundRect(-bl / 2, by - bw / 2, bl, bw, 5); c.fill(); });
      const rnd = rand(p.seed * 7919);
      // grass: the base outline with a jagged edge, a little proud of the dirt
      const grass = S.union(dirt, S.draw(gb, c => {
        const per = [[-bl / 2, by - bw / 2], [bl / 2, by - bw / 2], [bl / 2, by + bw / 2], [-bl / 2, by + bw / 2]];
        c.beginPath();
        per.forEach(([xa, ya], e) => {
          const [xb, yb] = per[(e + 1) % 4], len = Math.hypot(xb - xa, yb - ya), m = Math.max(2, Math.round(len / 2.5));
          const nx = (yb - ya) / len, ny = -(xb - xa) / len;          // outward normal
          for (let i = 0; i < m; i++) { const t = i / m, w = 0.3 + rnd() * 1.8; c.lineTo(xa + (xb - xa) * t + nx * w, ya + (yb - ya) * t + ny * w); }
        });
        c.closePath(); c.fill();
      }));
      const slots = S.draw(gb, c => chars.forEach((_, i) => c.fillRect(x0(i) - p.clr, by - dep / 2 - p.clr, lw + 2 * p.clr, dep + 2 * p.clr)));
      out.push(part('التراب', 'dirt', p.c3, S.merge([S.extrude(dirt, 0, 3, p.foot), S.extrude(S.subtract(dirt, slots), 3 - SEAM, 4)]), 'Base'));
      out.push(part('العشب', 'grass', p.c2, S.extrude(S.subtract(grass, slots), 4 - SEAM, 6), 'Base'));
      // put together: the letters standing in their slots, 3 mm down
      return assembled(out, (f, g) => (f === 'letters' ? upright(g).translate(0, by + dep / 2, 3 + p.H / 2) : g));
    }
    return out.filter(Boolean);
  },
};
