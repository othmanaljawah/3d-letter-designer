import { SEAM, chk, col, fieldBox, font, part, rng, sel, tab, txt } from './shared.js';


// «الاسم من جهتين»: each block is the overlap of a letter of the first name and a letter of the second,
// standing at right angles: from the front-left you read one name, from the front-right the other.
// Each block is one smooth surface (a distance field meshed whole), not stacked layers. The blocks
// are spaced so the gap between letters is the same in both views, as in the reference.
const FILL = '*';                                   // a place the filler shape takes
const c45 = Math.SQRT1_2;

// bilinear value of a field at (x, y) mm; far outside where the grid ends
function sd(a, x, y) {
  const { W, H, k, ox, oy } = a.g, fx = (x - ox) * k - 0.5, fy = H - (y - oy) * k - 0.5, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return -5;
  const tx = fx - i, ty = fy - j, f = a.f, r = j * W + i;
  return (f[r] * (1 - tx) + f[r + 1] * tx) * (1 - ty) + (f[r + W] * (1 - tx) + f[r + W + 1] * tx) * ty;
}
// a smooth minimum: rounds the crease where two surfaces meet by about 0.15 mm (nothing a print shows)
const SK = 0.5;
const smin = (a, b) => { const h = Math.max(SK - Math.abs(a - b), 0) / SK; return Math.min(a, b) - h * h * SK / 4; };

export const twoWay = {
  nameKey: 'n1',
  tabs: [
    tab('الاسمان', 'Names',
      txt('n1', 'الاسم الأول (يُقرأ من اليسار)', 'First name (read from the left)', 'KHALID', 10),
      txt('n2', 'الاسم الثاني (يُقرأ من اليمين)', 'Second name (read from the right)', 'AIMA', 10),
      font('font', 'الخط (حروف إنجليزية وأرقام)', 'Font (Latin letters and digits)', 'archivo', ['archivo', 'russo', 'bebas', 'roboto', 'anton', 'poppins']),
      rng('H', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 30, 18, 60),
      rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 2.5, 0, 10, 0.5),
      sel('filler', 'الشكل الذي يكمّل الاسم الأقصر (أو مكان المسافة)', 'The shape that pads the shorter name (or takes a space)', 'heart',
        [['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['flower', 'وردة', 'Flower'], ['moon', 'هلال', 'Crescent'], ['dot', 'دائرة', 'Circle']])),
    tab('القاعدة والدقة', 'Base & quality',
      chk('base', 'قاعدة تحت الحروف', 'Base under the letters', true),
      { ...rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 2, 6, 0.5), when: p => p.base },
      sel('res', 'الدقة', 'Resolution', 'high', [['normal', 'عادية (أسرع)', 'Normal (faster)'], ['high', 'عالية', 'High'], ['vhigh', 'عالية جدًا (أبطأ)', 'Very high (slower)']])),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#c8102e'), col('c2', 'القاعدة', 'Base', '#1c1c20')),
  ],
  async build(p, S) {
    const clean = s => [...(s || '').toUpperCase().trim()].map(ch => (ch === ' ' ? FILL : ch)).filter(ch => ch === FILL || /[A-Z0-9]/.test(ch)).slice(0, 10);
    const A0 = clean(p.n1), B0 = clean(p.n2), A = A0.length ? A0 : ['A'], B = B0.length ? B0 : ['B'];
    await S.loadFont(p.font, A.join('') + B.join(''));
    // the shorter name gets the filler at its ends, one at the end, the next at the start, and so on
    const n = Math.max(A.length, B.length);
    const pad = L => { const o = L.slice(); for (let q = 0; o.length < n; q++) q % 2 ? o.unshift(FILL) : o.push(FILL); return o; };
    const AA = pad(A), BB = pad(B), H = p.H, v = { normal: 0.5, high: 0.38, vhigh: 0.3 }[p.res] ?? 0.38;
    // each letter (or the filler) as a field: its ink exactly H tall from 0, centred on 0 across
    const cache = new Map();
    const glyph = ch => {
      if (cache.has(ch)) return cache.get(ch);
      let f, w;
      if (ch === FILL) {
        const g0 = S.grid({ x0: -H, y0: -H, x1: H, y1: H }, 500, 10);
        const draw = (gg, s, x, y) => (p.filler === 'dot' ? S.circle(gg, x, y, s * 0.4) : S.symbol(gg, p.filler, [[x, y]], s));
        const b = fieldBox(draw(g0, H, 0, 0)), sc = H / (b.y1 - b.y0);
        w = (b.x1 - b.x0) * sc;
        const g = S.grid({ x0: -w / 2 - 2, y0: -2, x1: w / 2 + 2, y1: H + 2 }, 800, 14);
        f = draw(g, H * sc, -(b.x0 + b.x1) / 2 * sc, H / 2 - (b.y0 + b.y1) / 2 * sc);
      } else {
        const it = S.textItem(ch, p.font, { height: H });
        w = Math.max(H * 0.2, it.w);
        const g = S.grid({ x0: -w / 2 - 2, y0: -2, x1: w / 2 + 2, y1: H + 2 }, 800, 14);
        f = S.draw(g, c => it.draw(c, 0, H / 2));
      }
      const r = { f, w }; cache.set(ch, r); return r;
    };
    // the blocks: A reads along u, B along w; u and w are the floor's diagonals (X = c45 (u + w), Y = c45 (w − u))
    const blocks = [];
    let U = 0, V = 0;
    for (let i = 0; i < n; i++) {
      const a = glyph(AA[i]), b = glyph(BB[i]);
      if (i) { U += (glyph(AA[i - 1]).w + a.w) / 2 + p.gap; V += (glyph(BB[i - 1]).w + b.w) / 2 + p.gap; }
      // the field on a grid along u, w and z: the walls of each letter fall on grid planes
      const nu = Math.ceil((a.w + 4 * v) / v) + 1, nw = Math.ceil((b.w + 4 * v) / v) + 1, nz = Math.ceil((H + 3 * v) / v) + 1;
      const u0 = -a.w / 2 - 2 * v, w0 = -b.w / 2 - 2 * v, z0 = -1.5 * v;
      const zc = z => Math.min(H - 0.3, Math.max(0.3, z));
      const fa = new Float32Array(nu * nz), fb = new Float32Array(nw * nz);
      for (let k = 0; k < nz; k++) {
        const z = zc(z0 + k * v);
        for (let i2 = 0; i2 < nu; i2++) fa[k * nu + i2] = sd(a.f, u0 + i2 * v, z);
        for (let j = 0; j < nw; j++) fb[k * nw + j] = sd(b.f, w0 + j * v, z);
      }
      const F = new Float32Array(nu * nw * nz);
      for (let k = 0; k < nz; k++) {
        const z = z0 + k * v, top = H - z;
        for (let j = 0; j < nw; j++) for (let i2 = 0; i2 < nu; i2++) {
          const edge = k === 0 || k === nz - 1 || j === 0 || j === nw - 1 || i2 === 0 || i2 === nu - 1;
          F[i2 + nu * (j + nw * k)] = edge ? -1 : Math.min(smin(smin(fa[k * nu + i2], fb[k * nw + j]), top), z);
        }
      }
      const Uc = U, Vc = V;
      const geo = S.iso(F, nu, nw, nz, (i2, j, k) => {
        const uu = Uc + u0 + i2 * v, ww = Vc + w0 + j * v;
        return [c45 * (uu + ww), c45 * (ww - uu), z0 + k * v];
      });
      if (geo) blocks.push(geo);
    }
    if (!blocks.length) return [];
    const letters = S.merge(blocks);
    letters.computeBoundingBox();
    const bb = letters.boundingBox;
    letters.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0);
    const out = [part('الحروف', 'letters', p.c1, letters)];
    if (p.base) {
      // a rounded base, each block seated 1.2 mm (or less on a thin base) in a pocket 0.25 mm round its foot
      const L = bb.max.x - bb.min.x + 12, Wd = Math.max(bb.max.y - bb.min.y, 10) + 12, T = p.bt, dp = Math.min(1.2, T - 0.8);
      const g = S.grid({ x0: -L / 2 - 1, y0: -Wd / 2 - 1, x1: L / 2 + 1, y1: Wd / 2 + 1 }, 1200, 4);
      const M = S.draw(g, c => { c.beginPath(); c.roundRect(-L / 2, -Wd / 2, L, Wd, Wd / 2); c.fill(); });
      const P = letters.getAttribute('position');            // merged: three corners per triangle, in order
      const foot = S.draw(g, c => {
        const at = q => [P.getX(q), P.getY(q), P.getZ(q)];
        for (let t = 0; t < P.count; t += 3) {
          const [a, b, d] = [at(t), at(t + 1), at(t + 2)];
          if (Math.min(a[2], b[2], d[2]) > 1.25) continue;
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill();
        }
      });
      out.push(part('القاعدة', 'base', p.c2, S.merge([S.extrude(M, 0, T - dp, p.foot), S.extrude(S.subtract(M, S.offset(foot, 0.25)), T - dp - SEAM, T)])));
      letters.translate(0, 0, T - dp);
    }
    return out;
  },
};
