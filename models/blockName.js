import { PRINT_TAB, SEAM, assembled, chk, col, part, pixelText, rand, rng, tab, txt, upright } from './shared.js';


// «اسم بحروف مكعّبة»: chunky block letters that stand in a grass-topped base.
export const blockName = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name',
      { ...txt('name', 'الاسم (حروف إنجليزية وأرقام)', 'Name (Latin letters and digits)', 'ALEX', 10), chars: /[A-Za-z0-9.!?-]/ },
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 24, 15, 60),
      rng('sx', 'عرض الحروف', 'Letter width', 1.25, 1, 1.8, 0.05),
      rng('depth', 'السماكة (مم)', 'Depth (mm)', 16, 5, 30, 0.5),
      rng('gap', 'المسافة بين الحروف', 'Gap between letters', 1.5, 0, 3, 0.25)),
    tab('الشكل', 'Shape',
      rng('soft', 'نعومة الحواف (مم)', 'Soft edges (mm)', 0.6, 0, 2, 0.1),
      chk('cracks', 'شقوق حجرية', 'Stone cracks', true),
      chk('base', 'قاعدة عشب وتراب (قطعة منفصلة)', 'Grass-and-dirt base (separate piece)', true),
      { ...rng('seed', 'شكل حافة العشب', 'Grass edge pattern', 3, 1, 30), when: p => p.base },
      { ...rng('clr', 'فراغ فتحة القاعدة (مم)', 'Base slot clearance (mm)', 0.3, 0.1, 0.6, 0.05), when: p => p.base }),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#8e8e8e'), col('c2', 'العشب', 'Grass', '#4fa845'), col('c3', 'التراب', 'Dirt', '#8b6a45')),
    PRINT_TAB,
  ],
  // the name lies on its back to print, its front face up, the edges softened in two
  // steps and the cracks 0.8 mm deep; a thinner tab under each letter's foot goes into a slot in the
  // base. The base is tan dirt under a green grass layer with small raised squares on it.
  build(p, S) {
    const { boxes, W } = pixelText(p.name, p.H, p.sx, p.gap);
    if (!boxes.length) return [];
    const H = p.H, D = p.depth, u8 = H / 8, hb = Math.max(5.5, H * 0.27), hg = hb / 2, hd = hb - hg, tol = p.clr;
    const tab = p.base ? Math.min(Math.max(3, H * 0.12), hb * 0.5 - 0.1) : 0;
    const L = W + u8 * 1.6, Wd = D + u8 * 2.4;
    const feet = boxes.flatMap(b => b.feet).filter(([a, b]) => b - a >= 3 * H / 32 * p.sx).map(([a, b]) => [a + 0.4, b - 0.4]);
    const tabs = feet.map(([a, b]) => [a + 0.6, b - 0.6]).filter(([a, b]) => b - a > 1.5);
    const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - tab - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
    const M = S.draw(g, c => boxes.forEach(b => b.cells.forEach(([x, y, w, h]) => c.fillRect(x - 0.06, y - 0.06, w + 0.12, h + 0.12))));
    let front = M;
    if (p.cracks) {
      const rnd = rand([...p.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 11));
      front = S.subtract(M, S.draw(g, c => {
        c.lineWidth = 0.6; c.strokeStyle = '#fff'; c.lineCap = 'round';
        boxes.forEach(b => {
          for (let k = 0; k < 2; k++) {
            let x = b.x0 + rnd() * b.w, y = (rnd() - 0.5) * H;
            c.beginPath(); c.moveTo(x, y);
            for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * b.w * 0.32; y += (rnd() - 0.5) * H * 0.23; c.lineTo(x, y); }
            c.stroke();
          }
        });
      }));
    }
    const bv = Math.min(p.soft, D / 3), cd = Math.max(bv, p.cracks ? 0.8 : 0);
    const geo = [S.extrude(M, 0, D - cd, p.foot)];
    if (cd > 0) geo.push(S.extrude(bv > 0.05 ? S.offset(front, -bv / 2) : front, D - cd - SEAM, D - cd / 2), S.extrude(bv > 0.05 ? S.offset(front, -bv) : front, D - cd / 2 - SEAM, D));
    if (tab && tabs.length) geo.push(S.extrude(S.draw(g, c => tabs.forEach(([a, b]) => c.fillRect(a, -H / 2 - tab, b - a, tab + 0.3))), 1.2, D - 1.2));
    const name = S.merge(geo);
    // standing: the letters' feet on the grass, the tabs down in the slots
    const stand = gm => upright(gm).translate(0, D / 2, H / 2 + hb);
    if (!p.base) return assembled([part('الحروف', 'letters', p.c1, name, 'Letters')], (f, gm) => stand(gm));
    const gb = S.grid({ x0: -L / 2 - 2, y0: -Wd / 2 - 2, x1: L / 2 + 2, y1: Wd / 2 + 2 });
    const full = S.draw(gb, c => c.fillRect(-L / 2, -Wd / 2, L, Wd)), sl = D - 2.4 + 2 * tol, zs = Math.max(hd + 0.01, hb - tab);
    const slots = S.draw(gb, c => tabs.forEach(([a, b]) => c.fillRect(a - tol, -sl / 2, b - a + 2 * tol, sl)));
    // the small raised squares on the grass, none where the letters stand
    const rnd = rand(p.seed * 131 + 7), gq = u8 * 0.7, bh = Math.min(0.8, hg * 0.25);
    const bumps = S.subtract(S.draw(gb, c => {
      for (let a = -L / 2 + 0.3; a < L / 2 - gq; a += gq) for (let y = -Wd / 2 + 0.3; y < Wd / 2 - gq; y += gq) if (rnd() < 0.38) c.fillRect(a + 0.15, y + 0.15, gq - 0.3, gq - 0.3);
    }), S.draw(gb, c => feet.forEach(([a, b]) => c.fillRect(a - 0.8, -D / 2 - 0.6, b - a + 1.6, D + 1.2))));
    const grass = S.merge([S.extrude(full, hd, zs), S.extrude(S.subtract(full, slots), zs - SEAM, hb), S.extrude(bumps, hb - SEAM, hb + bh)]);
    const ny = Wd / 2 + 6 + H / 2 + tab;          // printed: the name lies behind the base
    return assembled([
      part('الحروف', 'letters', p.c1, name.translate(0, ny, 0), 'Letters'),
      part('العشب', 'grass', p.c2, grass, 'Base'),
      part('التراب', 'dirt', p.c3, S.extrude(full, 0, hd, p.foot), 'Base'),
    ], (f, gm) => (f === 'letters' ? stand(gm.translate(0, -ny, 0)) : gm));
  },
};
