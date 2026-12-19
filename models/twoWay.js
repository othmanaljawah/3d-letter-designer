import { SEAM, chk, col, font, glyphs, part, rng, sel, tab, txt } from './shared.js';


// «الاسم من جهتين»: each letter pair is the overlap of two letters extruded at right angles,
// so one name reads from the front-left and the other from the front-right.
export const twoWay = {
  nameKey: 'n1',
  tabs: [
    tab('الاسمان', 'Names',
      txt('n1', 'الاسم الأول (يُقرأ من اليسار)', 'First name (read from the left)', 'KHALID', 10),
      txt('n2', 'الاسم الثاني (يُقرأ من اليمين)', 'Second name (read from the right)', 'AIMA', 10),
      font('font', 'الخط (حروف إنجليزية وأرقام)', 'Font (Latin letters and digits)', 'archivo', ['archivo', 'russo', 'bebas', 'roboto', 'anton', 'poppins']),
      rng('H', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 30, 18, 60),
      rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 2.5, 0, 10, 0.5),
      sel('filler', 'ما يملأ مكان الحروف الناقصة في الاسم الأقصر', 'Fills the missing letters of the shorter name', 'heart', [['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['flower', 'وردة', 'Flower'], ['moon', 'هلال', 'Crescent'], ['dot', 'نقطة', 'Dot']])),
    tab('القاعدة والدقة', 'Base & quality',
      chk('base', 'قاعدة تجمع الحروف', 'Base joining the letters', true),
      { ...rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 2, 6, 0.5), when: p => p.base },
      sel('res', 'الدقة', 'Resolution', 'normal', [['normal', 'عادية (أسرع)', 'Normal (faster)'], ['high', 'عالية', 'High'], ['vhigh', 'عالية جدًا (أبطأ)', 'Very high (slower)']])),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#c8102e'), col('c2', 'القاعدة', 'Base', '#1c1c20')),
  ],
  async build(p, S) {
    const clean = s => [...s.toUpperCase()].filter(ch => /[A-Z0-9]/.test(ch)).slice(0, 10);
    const A = clean(p.n1), B = clean(p.n2);
    if (!A.length || !B.length) return [];
    await S.loadFont(p.font, A.join('') + B.join(''));
    const n = Math.max(A.length, B.length), H = p.H, dz = { normal: 0.5, high: 0.3, vhigh: 0.2 }[p.res];
    // each character (or filler) in its own field, baseline at 0, ink centred on x = 0
    const glyphField = (gl, i) => {
      if (!gl || i >= gl.items.length) {
        const s = H * 0.7, g = S.grid({ x0: -s / 2 - 1, y0: -1, x1: s / 2 + 1, y1: H }, 600, 12);
        const f = p.filler === 'dot' ? S.circle(g, 0, H * 0.35, s * 0.25) : S.symbol(g, p.filler, [[0, H * 0.4]], s);
        return { f, w: p.filler === 'dot' ? s * 0.5 : s };
      }
      const it = gl.items[i], g = S.grid({ x0: -it.w / 2 - 1, y0: -H * 0.3, x1: it.w / 2 + 1, y1: H * 1.3 }, 600, 12);
      return { f: S.draw(g, c => it.draw(c, 0, it.base)), w: it.w };
    };
    const ga = glyphs(S, A, p.font, H), gb = glyphs(S, B, p.font, H);
    const pairs = Array.from({ length: n }, (_, i) => [glyphField(ga, i), glyphField(gb, i)]);
    const cs = [0];
    for (let i = 1; i < n; i++) cs.push(cs[i - 1] + (Math.max(pairs[i - 1][0].w, pairs[i - 1][1].w) + Math.max(pairs[i][0].w, pairs[i][1].w)) / 2 + p.gap);
    const mid = cs[n - 1] / 2, z0 = p.base ? p.bt : 0, boxes = [];
    pairs.forEach(([a, b], i) => {
      const c = cs[i] - mid;
      for (let z = 0; z < H * 1.3; z += dz) {
        const ra = S.runs(a.f, z + dz / 2), rb = S.runs(b.f, z + dz / 2);
        for (const [x0, x1] of ra) for (const [y0, y1] of rb) boxes.push(S.boxGeo(c + x0, c + x1, c + y0, c + y1, Math.max(z0 ? z0 - SEAM : 0, z0 + z - SEAM), z0 + z + dz + SEAM));
      }
    });
    if (!boxes.length) return [];
    const out = [part('الحروف', 'letters', p.c1, S.merge(boxes))];
    if (p.base) {
      // a rounded strip along the diagonal, under every pair
      const r = Math.max(...pairs.map(([a, b]) => (a.w + b.w) / (2 * Math.SQRT2))) + 4, s0 = (cs[0] - mid) * Math.SQRT2 - r, s1 = (cs[n - 1] - mid) * Math.SQRT2 + r;
      const e = Math.max(Math.abs(s0), Math.abs(s1)) + r;
      const g = S.grid({ x0: -e, y0: -e, x1: e, y1: e });
      const base = S.draw(g, c => { c.rotate(Math.PI / 4); c.beginPath(); c.roundRect(s0, -r, s1 - s0, 2 * r, Math.min(6, r)); c.fill(); });
      out.push(part('القاعدة', 'base', p.c2, S.extrude(base, 0, p.bt)));
    }
    // the pairs stand along the diagonal; turned 45° the piece lies lengthwise, as in the reference
    for (const o of out) o.geometry.rotateZ(-Math.PI / 4);
    return out;
  },
};
