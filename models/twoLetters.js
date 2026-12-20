import { PRINT_TAB, SEAM, assembled, col, font, glyphs, part, rand, rng, sel, tab, txt, upright } from './shared.js';


// «حرفين وقلب»: two or three thick letters with a heart outline pressed into a pocket on their face.
export const twoLetters = {
  nameKey: 'letters',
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
    const gl = glyphs(S, chars, p.font, p.H), total = gl.items.reduce((s, it) => s + it.w, 0) + p.gap * (chars.length - 1);
    const Wh = total * p.hw / 100, hx = 16, hy = 15;
    const e = Math.max(total, Wh) / 2 + p.line + 4;
    const g = S.grid({ x0: -e, y0: -p.H * 0.75 - 4, x1: e, y1: p.H * 0.75 + Math.max(0, p.raise) + Wh / 2 });
    let x = -total / 2;
    const Lf = S.draw(g, c => gl.items.forEach(it => { it.draw(c, x + it.w / 2, -gl.base + it.base); x += it.w + p.gap; }));
    const sx = (Wh - p.line) / (2 * hx), sy = sx * p.hh, rnd = rand(5), wob = Array.from({ length: 6 }, () => rnd() * 2 * Math.PI);
    const heart = S.draw(g, c => {
      c.translate(0, p.raise); c.rotate(-p.tilt * Math.PI / 180);
      for (let i = 0; i < 720; i++) {
        const t = i / 720 * 2 * Math.PI, st = Math.sin(t);
        let px = sx * 16 * st ** 3, py = sy * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * hy;
        let w = p.line / 2;
        if (p.hs === 'brush') w *= 0.45 + 0.8 * Math.abs(Math.sin(t + 0.6));
        if (p.hs === 'hand') { px += Math.sin(5 * t + wob[0]) * 0.8 + Math.sin(11 * t + wob[1]) * 0.4; py += Math.sin(7 * t + wob[2]) * 0.8; }
        c.beginPath(); c.arc(px, py, w, 0, Math.PI * 2); c.fill();
      }
    });
    const dep = p.depth;
    const letters = S.merge([S.extrude(Lf, 0, dep - p.pocket, p.foot), S.extrude(S.subtract(Lf, S.offset(heart, p.fitGap)), dep - p.pocket - SEAM, dep)]);
    // put together: the heart in its pocket, the letters standing on their bottom edge
    letters.computeBoundingBox();
    const y0 = letters.boundingBox.min.y;
    return assembled([
      part('الحروف', 'letters', p.c1, letters, 'Letters'),
      part('القلب', 'heart', p.c2, S.extrude(heart, 0, p.ht, p.foot)?.translate(2 * e + 10, 0, 0), 'Heart'),
    ], (f, g) => upright(f === 'heart' ? g.translate(-2 * e - 10, 0, dep - p.pocket) : g).translate(0, 0, -y0));
  },
};
