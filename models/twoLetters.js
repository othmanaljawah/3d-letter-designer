import { PRINT_TAB, SEAM, assembled, col, fieldBox, font, part, rng, sel, tab, txt, upright } from './shared.js';


// «حرفان يتوسطهما قلب»: two or three thick letters standing up, with a brush-drawn heart pressed into a pocket on their face.
export const twoLetters = {
  nameKey: 'letters', carryName: false,   // not a person's name: the name typed in another model is not put here
  tabs: [
    tab('الحروف', 'Letters',
      txt('letters', 'الحروف (2 أو 3)', 'Letters (2 or 3)', 'JR', 3),
      font('font', 'الخط', 'Font', 'archivo', ['archivo', 'poppins', 'playfair', 'roboto', 'russo', 'cairo', 'reemkufi', 'lalezar']),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 100, 50, 180, 5),
      rng('depth', 'السماكة (مم)', 'Depth (mm)', 14, 6, 30),
      rng('gap', 'المسافة بين الحروف (سالب = تداخل) (مم)', 'Gap between letters, negative overlaps (mm)', -4, -20, 15)),
    tab('القلب', 'Heart',
      rng('hw', 'عرض القلب % من الحروف', 'Heart width, % of the letters', 70, 60, 160),
      rng('hh', 'نسبة ارتفاع القلب', 'Heart height factor', 0.95, 0.85, 1.4, 0.05),
      rng('raise', 'رفع القلب (مم)', 'Raise the heart (mm)', 6, -20, 80),
      sel('hs', 'أسلوب الخط', 'Line style', 'brush', [['brush', 'فرشاة: سميك ورفيع', 'Brush: thick and thin'], ['hand', 'مرسوم باليد', 'Hand-drawn'], ['classic', 'كلاسيكي', 'Classic']]),
      rng('line', 'سماكة الخط (مم)', 'Line width (mm)', 6, 3, 14, 0.5),
      rng('tilt', 'ميلان (°)', 'Tilt (°)', 0, -25, 25)),
    tab('التجويف والتركيب', 'Pocket & fit',
      rng('ht', 'سماكة القلب (مم)', 'Heart thickness (mm)', 4, 2, 8, 0.5),
      rng('pocket', 'عمق التجويف (مم)', 'Pocket depth (mm)', 2, 0.5, 5, 0.1),
      rng('fitGap', 'خلوص التركيب (مم)', 'Fit gap (mm)', 0.25, 0, 0.6, 0.05)),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#f4f1ea'), col('c2', 'القلب', 'Heart', '#c8102e')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const chars = [...p.letters].filter(ch => ch.trim()).slice(0, 3);
    if (!chars.length) return [];
    await S.loadFont(p.font, chars.join(''));
    // every letter fitted to a box exactly H tall (see letterBox), so all of them stand on one line and end at one height
    const items = chars.map(ch => S.letterBox(ch, p.font, p.H)).filter(Boolean), total = items.reduce((s, it) => s + it.w, 0) + p.gap * (items.length - 1);
    if (!items.length) return [];
    // the heart: its middle line hw wide (a share of the letters' width) and 0.9 × hh as tall,
    // its top `raise` mm over the letters' top, never lower than their bottom
    const hw = total * p.hw / 100, hh = hw * 0.9 * p.hh, lw = p.line, rot = -p.tilt * Math.PI / 180;
    const e = Math.max(total, hw + lw) / 2 + 4;
    // (low enough for the whole heart before it is raised to the letters' bottom: a clipped one came out short)
    const g = S.grid({ x0: -e, y0: Math.min(-p.H / 2, p.H / 2 + p.raise - hh - lw - hw * Math.abs(Math.sin(rot)) / 2) - 4, x1: e, y1: Math.max(p.H / 2 + p.raise, hh + lw - p.H / 2) + lw + 4 + hw * Math.abs(Math.sin(rot)) / 2 });
    let x = -total / 2;
    const Lf = S.draw(g, c => items.forEach(it => { it.draw(c, x, p.H / 2); x += it.w + p.gap; }));
    // the curve 16 sin³t, 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t (its top 12, bottom −17), as points from the top dip
    const curve = top => {
      const pts = [];
      for (let i = 0; i <= 1600; i++) {
        const t = i / 1600 * 2 * Math.PI, a = 16 * Math.sin(t) ** 3, b = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        pts.push([a / 16 * hw / 2, top - (12 - b) / 29 * hh]);
      }
      if (p.hs === 'hand') {                          // the two ends run on straight past the dip and cross, as a pen drawing does
        const n = pts.length, [cx, cy] = pts[0], u = (q, r) => { const l = Math.hypot(q[0] - r[0], q[1] - r[1]); return [(q[0] - r[0]) / l, (q[1] - r[1]) / l]; };
        const dr = u(pts[12], pts[0]), dl = u(pts[0], pts[n - 13]), L = hh * 0.3;
        for (let i = 1; i <= 120; i++) { const s = i / 120 * L; pts.unshift([cx - dr[0] * s, cy - dr[1] * s]); pts.push([cx + dl[0] * s, cy + dl[1] * s]); }
      }
      return pts;
    };
    const drawHeart = (c, top) => {
      const pts = curve(top), n = pts.length, cy = top - hh / 2;
      c.translate(0, cy); c.rotate(rot); c.translate(0, -cy);
      for (let i = 0; i < n; i++) {
        const [X, Y] = pts[i], q = pts[Math.min(n - 1, i + 1)], r = pts[Math.max(0, i - 1)], ang = Math.atan2(q[1] - r[1], q[0] - r[0]), u = i / (n - 1);
        let w = lw;
        if (p.hs === 'brush') w = lw * (0.32 + 0.68 * Math.abs(Math.sin(ang + 0.22 * Math.PI)));   // a broad nib held at 40°
        if (p.hs === 'hand') w *= 0.45 + 0.55 * Math.min(1, u / 0.05, (1 - u) / 0.05);           // thinner where the pen starts and lifts
        c.beginPath(); c.arc(X, Y, Math.max(w, 1.3) / 2, 0, Math.PI * 2); c.fill();
      }
    };
    let top = p.H / 2 + p.raise, heart = S.draw(g, c => drawHeart(c, top));
    const low = fieldBox(heart).y0;
    if (low < -p.H / 2) { top += -p.H / 2 - low; heart = S.draw(g, c => drawHeart(c, top)); }
    // the letters: solid at the back, and at the front a pocket the heart presses into, fit wider all round
    const dep = p.depth, rd = Math.max(0.3, Math.min(p.pocket, dep - 3, p.ht - 0.6));
    const letters = S.merge([S.extrude(Lf, 0, dep - rd), S.extrude(S.subtract(Lf, S.offset(heart, p.fitGap)), dep - rd - SEAM, dep)]);
    // printed: the letters standing on their bottom edge (their depth centred), the heart flat in front of them
    upright(letters).translate(0, dep / 2, p.H / 2);
    const heartG = S.extrude(heart, 0, p.ht, p.foot), hb = fieldBox(heart);
    return assembled([
      part('الحروف', 'letters', p.c1, letters, 'Letters'),
      part('القلب (يُطبع لحاله)', 'heart', p.c2, heartG?.translate(-(hb.x0 + hb.x1) / 2, -dep / 2 - 8 - hb.y1, 0), 'Heart'),
    ], (f, g2) => (f === 'heart' ? upright(g2.translate((hb.x0 + hb.x1) / 2, dep / 2 + 8 + hb.y1, dep - rd)).translate(0, dep / 2, p.H / 2) : g2));
  },
};
