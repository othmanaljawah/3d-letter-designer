import { PRINT_TAB, SEAM, assembled, chk, col, font, part, rng, sel, tab, txt } from './shared.js';

// Arabic letters in their joined forms (Unicode presentation forms B), so a name put one letter per key
// still reads joined. BOTH: letters that join on both sides (isolated, final, initial, medial follow
// in order); RIGHT: letters that join only to the letter before them (isolated, final).
const BOTH = { 'ب': 0xFE8F, 'ت': 0xFE95, 'ث': 0xFE99, 'ج': 0xFE9D, 'ح': 0xFEA1, 'خ': 0xFEA5, 'س': 0xFEB1, 'ش': 0xFEB5,
  'ص': 0xFEB9, 'ض': 0xFEBD, 'ط': 0xFEC1, 'ظ': 0xFEC5, 'ع': 0xFEC9, 'غ': 0xFECD, 'ف': 0xFED1, 'ق': 0xFED5, 'ك': 0xFED9,
  'ل': 0xFEDD, 'م': 0xFEE1, 'ن': 0xFEE5, 'ه': 0xFEE9, 'ي': 0xFEF1, 'ئ': 0xFE89 };
const RIGHT = { 'ا': 0xFE8D, 'أ': 0xFE83, 'إ': 0xFE87, 'آ': 0xFE81, 'د': 0xFEA9, 'ذ': 0xFEAB, 'ر': 0xFEAD, 'ز': 0xFEAF,
  'و': 0xFEED, 'ؤ': 0xFE85, 'ة': 0xFE93, 'ى': 0xFEEF };
const joined = chars => chars.map((c, i) => {
  const before = i > 0 && chars[i - 1] in BOTH, after = i < chars.length - 1 && (chars[i + 1] in BOTH || chars[i + 1] in RIGHT);
  if (c in BOTH) return String.fromCharCode(BOTH[c] + (before && after ? 3 : before ? 1 : after ? 2 : 0));
  if (c in RIGHT) return String.fromCharCode(RIGHT[c] + (before ? 1 : 0));
  return c;
});
const SYM = { '♥': 'heart', '❤': 'heart', '*': 'heart', '★': 'star', '☆': 'star' };
// A heart s wide-ish (0.84 s × 0.73 s) centred on (x, y): two curves from its tip, meeting in the dip.
const heart = (c, x, y, s) => {
  c.beginPath(); c.moveTo(x, y - 0.45 * s);
  c.bezierCurveTo(x - 0.62 * s, y - 0.05 * s, x - 0.5 * s, y + 0.5 * s, x, y + 0.18 * s);
  c.bezierCurveTo(x + 0.5 * s, y + 0.5 * s, x + 0.62 * s, y - 0.05 * s, x, y - 0.45 * s);
  c.fill();
};

// A rounded square, half-size h and corner radius r, at height z: n points a corner, anticlockwise.
function ring(cx, h, r, z, n = 10) {
  const c = h - r, pts = [];
  for (const [ox, oy, a] of [[c, -c, -90], [c, c, 0], [-c, c, 90], [-c, -c, 180]]) {
    for (let q = 0; q < n; q++) { const t = (a + q * 90 / (n - 1)) * Math.PI / 180; pts.push(cx + ox + r * Math.cos(t), oy + r * Math.sin(t), z); }
  }
  return pts;
}
// A smooth surface through a stack of rings (each ring's points in order); `out`: facing outward.
function tube(S, rings, out) {
  const n = rings[0].length / 3, pos = rings.flat(), idx = [];
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n, c = b + n, d = a + n;
      if (out) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    }
  }
  return S.mesh(pos, idx, true);
}
// A flat face filling a ring (up: facing up), or the band between two rings of the same count.
function fan(S, r, up) {
  const n = r.length / 3, idx = [];
  let cx = 0, cy = 0;
  for (let i = 0; i < n; i++) { cx += r[i * 3] / n; cy += r[i * 3 + 1] / n; }
  for (let i = 0; i < n; i++) { const b = (i + 1) % n; if (up) idx.push(n, i, b); else idx.push(n, b, i); }
  return S.mesh([...r, cx, cy, r[2]], idx);
}
function band(S, outer, inner) {
  const n = outer.length / 3, idx = [];
  for (let i = 0; i < n; i++) { const b = (i + 1) % n; idx.push(b, i, n + i, b, n + i, n + b); }
  return S.mesh([...outer, ...inner], idx);
}

// «ميدالية بأزرار كيبورد»: a keychain case with one keyboard key switch per letter, and a key per letter
// that clips onto its switch. Sizes: 19 mm between keys, 18 mm keys with a smooth
// curved side, legends raised on their flat tops.
export const keyName = {
  nameKey: 'name',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الحروف', 'Letters',
      { ...txt('name', 'الحروف: زر لكل حرف (♥ و ★ مسموحة)', 'Letters: one key each (♥ and ★ allowed)', 'M♥A', 10), allow: '♥★\ufe0f' },
      font('font', 'الخط', 'Font', 'fredoka', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'marker', 'blackops', 'changa', 'kufam', 'dancing']),
      rng('size', 'حجم الحرف % من الزر', 'Letter size, % of the key', 70, 40, 90)),
    tab('النوع', 'Type',
      sel('style', 'شكل الزر', 'Key style', 'ribbed', [['ribbed', 'سميك مضلّع', 'Chunky, ribbed'], ['flat', 'ناعم مسطح', 'Smooth and flat']]),
      rng('keyH', 'ارتفاع الزر (مم)', 'Key height (mm)', 7, 5, 10, 0.5),
      rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 1, 0.4, 2, 0.1),
      sel('sep', 'الفواصل بين الأزرار', 'Between the keys', 'none', [['none', 'بدون (مفتوح كامل)', 'Nothing (fully open)'], ['line', 'خط فاصل بين كل زر وزر', 'A dividing line between keys']]),
      sel('deco', 'زخرفة جسم الميدالية', 'Body decoration', 'ribs', [['ribs', 'أضلاع', 'Ribs'], ['plain', 'سادة', 'Plain']]),
      rng('clr', 'توسعة فتحة الساق (مم) — زِدها لو الزر ضيق على السويتش', 'Stem socket clearance (mm) — raise it if a key is tight on its switch', 0.06, 0, 0.2, 0.02),
      chk('ring', 'حلقة تعليق', 'Keyring loop', true),
      { ...sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]), when: p => p.ring }),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#1c1c20'), col('c2', 'الأزرار', 'Keys', '#ffffff'), col('c3', 'الحروف', 'Letters', '#1c1c20'), col('c4', 'القلب', 'Heart', '#d32f2f')),
    PRINT_TAB,
  ],
  async build(p, S) {
    let chars = [...p.name.trim()].filter(c => c !== ' ' && c !== '\uFE0F').slice(0, 10);
    if (!chars.length) return [];
    const ar = chars.some(c => /[\u0600-\u06FF]/.test(c));
    // Arabic: each letter in its joined form, the first letter on the right
    if (ar) chars = joined(chars).reverse(); else chars = chars.map(c => c.toUpperCase());
    const text = chars.filter(c => !SYM[c]);
    if (text.length) await S.loadFont(p.font, text.join(''));
    const chunky = p.style !== 'flat', wall = p.sep === 'line', n = chars.length;
    const pitch = 19 + (wall ? 1.4 : 0), cap = chunky ? 18 : 17.6, rimW = 1.6, gap = chunky ? 0.9 : 0.6;
    const W = n * pitch - 1.4 + 2 * (gap + rimW), Hh = cap + 2 * (gap + rimW), kx = i => (i - (n - 1) / 2) * pitch;
    // the switch sockets (MX): 13.86 mm through the 1.4 mm plate, a chamfer, and the switch body's room below
    const plateZ = 9.45, rimTop = plateZ + (chunky ? 7.4 : 8), d = p.side === 'R' ? 1 : -1;
    const ky = -(Hh / 2 + cap / 2 + 8);                  // printed: the keys in a row in front of the case
    const g = S.grid({ x0: -W / 2 - 12, y0: ky - cap / 2 - 2, x1: W / 2 + 12, y1: Hh / 2 + 2 }, 1700, 12);
    const rr = (x, y, w, h, r) => S.draw(g, c => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); c.fill(); });
    const sockets = (s, r) => S.draw(g, c => chars.forEach((_, i) => { c.beginPath(); c.roundRect(kx(i) - s / 2, -s / 2, s, s, r); c.fill(); }));
    const O = rr(0, 0, W, Hh, 4);
    // ribs: 1 mm grooves every 2.2 mm round the outside, 0.9 mm deep
    const OR = p.deco === 'ribs' ? S.subtract(O, S.intersect(S.draw(g, c => {
      for (let t = -W / 2 + 1.4; t < W / 2 - 0.8; t += 2.2) c.fillRect(t - 0.5, -Hh / 2 - 1, 1, Hh + 2);
      for (let t = -Hh / 2 + 1.4; t < Hh / 2 - 0.8; t += 2.2) c.fillRect(-W / 2 - 1, t - 0.5, W + 2, 1);
    }), S.subtract(O, S.offset(O, -0.9)))) : O;
    // (each layer starts SEAM into the one below, so the case is one closed solid)
    const lug = p.ring ? S.subtract(rr(d * (W / 2 + 3), 0, 9, 9, 4.5), S.circle(g, d * (W / 2 + 3.4), 0, 2.3)) : null;
    const caseGeo = [S.extrude(lug ? S.union(O, lug) : O, 0, 1.6, p.foot),
      S.extrude(S.subtract(OR, sockets(15.5, 1.8)), 1.6 - SEAM, plateZ - 1.93),
      S.extrude(S.subtract(OR, sockets(14.68, 1)), plateZ - 1.93 - SEAM, plateZ - 1.4),
      S.extrude(S.subtract(OR, sockets(13.86, 0.3)), plateZ - 1.4 - SEAM, plateZ),
      S.extrude(S.subtract(OR, S.offset(O, -rimW)), plateZ - SEAM, rimTop)];
    if (lug) caseGeo.push(S.extrude(S.subtract(lug, S.offset(O, -0.5)), 1.6 - SEAM, 4));   // the loop, 4 mm tall
    if (wall && n > 1) caseGeo.push(S.extrude(S.draw(g, c => { for (let i = 0; i < n - 1; i++) c.fillRect((kx(i) + kx(i + 1)) / 2 - 0.5, -(Hh / 2 - rimW + 0.3), 1, Hh - 2 * rimW + 0.6); }), plateZ - SEAM, rimTop));

    // a key: a smooth shell from its 18 mm foot to its flat top (drafting in, then rounding over to level),
    // hollow inside 1.2 mm in from it, with the cross socket that clips onto the switch's stem
    const hc = p.keyH, top = 0.27 * (hc - 1.6) + 1.3, zIn = hc - 1.6;
    const bez = t => { const u = 1 - t; return [3 * u * u * t * 0.27 * hc * 0.45 + 3 * u * t * t * (top - 1.5) + t ** 3 * top, 3 * u * u * t * hc * 0.45 + 3 * u * t * t * hc + t ** 3 * hc]; };
    const prof = Array.from({ length: 61 }, (_, q) => bez(q / 60));            // [inset, z] from foot to top
    const keyAt = x => {
      const outer = prof.map(([dd, z]) => ring(x, cap / 2 - dd, Math.max(0.8, 3.8 - 0.5 * dd), z));
      const inner = prof.filter(([, z]) => z <= zIn + 1e-6).map(([dd, z]) => ring(x, cap / 2 - dd - 1.2, Math.max(0.5, 3.8 - 0.5 * dd - 1.2), z));
      return [tube(S, outer, true), fan(S, outer[outer.length - 1], true), tube(S, inner, false), fan(S, inner[inner.length - 1], false), band(S, outer[0], inner[0])];
    };
    const f = 1 + p.clr / 1.29, cl = 4.14 * f, cw = 1.29 * f;
    const stems = S.subtract(S.draw(g, c => chars.forEach((_, i) => { c.beginPath(); c.arc(kx(i), 0, 2.75, 0, Math.PI * 2); c.fill(); })),
      S.draw(g, c => chars.forEach((_, i) => { c.fillRect(kx(i) - cl / 2, -cw / 2, cl, cw); c.fillRect(kx(i) - cw / 2, -cl / 2, cw, cl); })));
    const keys = S.merge([...chars.flatMap((_, i) => keyAt(kx(i))), S.extrude(stems, 0, zIn + 0.4)]);

    // legends: each letter its own size, as tall as the key allows, centred on its ink, kept inside the top face
    const ins = chunky ? top : 0.9, lim = cap - 2 * ins - 1.8, fs = Math.min(cap * p.size / 100, lim);
    const face = S.offset(sockets(cap - 2 * ins, chunky ? Math.max(0.8, 3.8 - ins / 2) : Math.max(0.6, 2.6 - ins)), -0.8);
    const L = text.length ? S.intersect(S.draw(g, c => chars.forEach((ch, i) => {
      if (SYM[ch]) return;
      let it = S.textItem(ch, p.font, { height: fs });
      if (it.w > lim) it = S.textItem(ch, p.font, { width: lim });
      it.draw(c, kx(i), 0);
    })), face) : null;
    const Hs = chars.some(ch => SYM[ch]) ? S.intersect(S.union(...chars.map((ch, i) => SYM[ch] && (SYM[ch] === 'heart'
      ? S.draw(g, c => heart(c, kx(i), fs * 0.07, fs * 0.95)) : S.symbol(g, 'star', [[kx(i), 0]], fs * 0.95))).filter(Boolean)), face) : null;

    const moveKeys = geo => geo?.translate(0, ky, 0);
    return assembled([
      part('القاعدة', 'case', p.c1, S.merge(caseGeo), 'Case'),
      part('الأزرار', 'keys', p.c2, moveKeys(keys), 'Keys'),
      L && part('الحروف', 'letters', p.c3, moveKeys(S.extrude(L, hc, hc + p.relief)), 'Keys'),
      Hs && part('القلب', 'heart', p.c4, moveKeys(S.extrude(Hs, hc, hc + p.relief)), 'Keys'),
    ], (file, geo) => (file === 'case' ? geo : geo.translate(0, -ky, plateZ + 4.8)));   // put together: each key on its switch
  },
};
