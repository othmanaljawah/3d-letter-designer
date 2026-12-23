import { PRINT_TAB, SEAM, assembled, btn, chk, col, fieldBox, font, letter, part, rng, sel, tab, txt } from './shared.js';

// «اسم فوق حرف»: a big letter that stands up, the name set into a pocket across its face (printed beside it,
// or in place), and raised decoration on the face: a border that follows the letter, a lattice of whole
// motifs (or an all-over weave, or a band), a crescent and star, a palm. Laid out as the reference lays it
// out: the letter as large as `size` allows, the name first and the decoration round it.
const INLAY_PATTERNS = [['dm', 'معينات', 'Diamonds'], ['zz', 'متعرّج', 'Zigzag'], ['dt', 'نقاط', 'Dots'], ['ln', 'خطوط', 'Lines'],
  ['sadu', 'سدو سعودي (يغطي الحرف كله)', 'Saudi Sadu (covers the whole letter)'], ['najdi', 'مثلثات نجدية (يغطي الحرف كله)', 'Najdi triangles (cover the whole letter)'],
  ['wv', 'أمواج (يغطي الحرف كله)', 'Waves (cover the whole letter)'], ['dg', 'خطوط مائلة (يغطي الحرف كله)', 'Slanted lines (cover the whole letter)'],
  ['st', 'نجوم', 'Stars'], ['ht', 'قلوب', 'Hearts']];
const ALL_OVER = ['sadu', 'najdi', 'wv', 'dg'], BANDS = ['zz', 'ln'];
// the reference's four templates: colours, fonts, crescent and palm (the letter and the name stay)
const INLAY_TEMPLATES = [
  ['lux', 'عربي فاخر', 'Arabic luxury', { c1: '#1c1c20', c2: '#d4a843', c3: '#ffffff', lfont: 'rakkas', nfont: 'ruqaa', moon: true, palm: true }],
  ['baby', 'مولود', 'Newborn', { c1: '#5b8fb9', c2: '#f4e3b1', c3: '#ffffff', lfont: 'abril', nfont: 'lalezar', moon: true, palm: false }],
  ['gift', 'هدية', 'Gift', { c1: '#b5454e', c2: '#e8c872', c3: '#ffffff', lfont: 'playfair', nfont: 'ruqaa', moon: false, palm: false }],
  ['mukhazzam', 'مخزم', 'Mukhazzam', { c1: '#2e5e4e', c2: '#c9a24b', c3: '#f2efe6', lfont: 'rakkas', nfont: 'reemkufi', moon: true, palm: true }],
];

// motifs, drawn y-down (as on a page) in mm
function star5(c, x, y, r) {
  c.beginPath();
  for (let a = 0; a < 10; a++) { const rr = a % 2 ? r * 0.45 : r, t = -Math.PI / 2 + a * Math.PI / 5; c[a ? 'lineTo' : 'moveTo'](x + rr * Math.cos(t), y + rr * Math.sin(t)); }
  c.closePath(); c.fill();
}
function heart(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y + s * 0.45);
  c.bezierCurveTo(x - s * 0.62, y + s * 0.05, x - s * 0.5, y - s * 0.5, x, y - s * 0.18);
  c.bezierCurveTo(x + s * 0.5, y - s * 0.5, x + s * 0.62, y + s * 0.05, x, y + s * 0.45); c.fill();
}
function crescent(c, x, y, r) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.clip();
  c.beginPath(); c.rect(x - 2 * r, y - 2 * r, 4 * r, 4 * r); c.moveTo(x + r * 1.3, y - r * 0.15); c.arc(x + r * 0.45, y - r * 0.15, r * 0.85, 0, 2 * Math.PI, true);
  c.fill('evenodd'); c.restore();
  star5(c, x + r * 1.1, y - r * 0.8, r * 0.4);
}
// a weave across the whole letter box (x0..x1, y0..y1 y-down), motif unit u
function allOver(c, kind, x0, x1, y0, y1, u) {
  const hl = y => { c.beginPath(); c.moveTo(x0 - u, y); c.lineTo(x1 + u, y); c.stroke(); };
  if (kind === 'sadu') {
    const per = u * 4.2, w = u * 1.25, h = u * 1.2, sp = u * 3.1;
    for (let y = y0 - per, r = 0; y < y1 + per; y += per, r++) {
      hl(y); hl(y + u * 0.55);
      const yc = y + u * 2.35;
      for (let x = x0 - sp + (r % 2 ? sp / 2 : 0); x < x1 + sp; x += sp) {
        c.beginPath(); c.moveTo(x - w, yc); c.lineTo(x, yc - h); c.lineTo(x + w, yc); c.lineTo(x, yc + h); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(x - w * 0.38, yc); c.lineTo(x, yc - h * 0.38); c.lineTo(x + w * 0.38, yc); c.lineTo(x, yc + h * 0.38); c.closePath(); c.fill();
      }
    }
  } else if (kind === 'najdi') {
    const per = u * 3.4, w = u * 1.5, h = u * 1.7;
    for (let y = y0 - per, r = 0; y < y1 + per; y += per, r++) {
      hl(y);
      const yb = y + u * 0.7;
      for (let x = x0 - w; x < x1 + w; x += w * 1.15) {
        c.beginPath();
        if (r % 2) { c.moveTo(x, yb + h); c.lineTo(x + w / 2, yb); c.lineTo(x + w, yb + h); } else { c.moveTo(x, yb); c.lineTo(x + w / 2, yb + h); c.lineTo(x + w, yb); }
        c.closePath(); c.fill();
      }
    }
  } else if (kind === 'wv') {
    for (let y = y0 - u * 1.9; y < y1 + u * 1.9; y += u * 1.9) {
      c.beginPath();
      for (let x = x0 - u; x < x1 + u * 2; x += u * 0.25) c[x === x0 - u ? 'moveTo' : 'lineTo'](x, y + Math.sin((x - x0) / (u * 0.95)) * u * 0.5);
      c.stroke();
    }
  } else {
    const sp = y1 - y0;
    for (let x = x0 - sp; x < x1 + sp; x += u * 1.7) { c.beginPath(); c.moveTo(x, y1 + u); c.lineTo(x + sp + u, y0 - u); c.stroke(); }
  }
}

// The name's size, tilt and height on the letter that keep most of it on the letter: the reference's
// search (5 sizes × 5 tilts × 5 heights, each scored by ink on the letter less twice the ink off it).
const FITS = new Map();
function autoFit(S, key, L, name, nfont, adv1, bw, bh, yc) {
  if (FITS.has(key)) return FITS.get(key);
  const { g } = L, kc = 2.7, n = Math.ceil(Math.max(g.W, g.H) / g.k * kc), x0 = g.ox, y0 = g.oy;
  const on = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) on[j * n + i] = S.sample(L, x0 + (i + 0.5) / kc, y0 + (n - j - 0.5) / kc) > 0;
  const cv = document.createElement('canvas'); cv.width = cv.height = n;
  const c = cv.getContext('2d', { willReadFrequently: true });
  let best = null;
  for (const sc of [60, 75, 90, 105, 120]) {
    const it = S.textItem(name, nfont, { k: Math.min(bw * 0.92 / adv1, bh * 0.3 / 90) * sc / 100 });
    for (const ang of [-18, -10, -3, 5, 12]) for (const oy of [-24, -12, 0, 12, 24]) {
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n);
      c.setTransform(kc, 0, 0, -kc, -x0 * kc, n + y0 * kc); c.fillStyle = '#000';
      c.translate(0, yc - bh * oy / 100); c.rotate(-ang * Math.PI / 180); it.draw(c, 0, 0, 0, true);
      const a = c.getImageData(0, 0, n, n).data;
      let v = 0;
      for (let i = 0; i < n * n; i++) if (a[i * 4 + 3] > 127) v += on[i] ? 1 : -2;
      if (!best || v > best.v) best = { v, sc, ang, oy };
    }
  }
  FITS.set(key, best);
  return best;
}

export const letterInlay = {
  nameKey: 'name',
  letterKey: 'letter',
  tabs: [
    tab('قوالب جاهزة', 'Templates',
      // a template changes the look and keeps the letter and the name
      ...INLAY_TEMPLATES.map(([k, ar, en, set]) => btn(`tpl-${k}`, ar, en, () => ({ ...set })))),
    tab('النص', 'Text',
      letter('letter', 'الحرف', 'Letter', 'A'),
      font('lfont', 'خط الحرف', 'Letter font', 'rakkas', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico']),
      txt('name', 'الاسم', 'Name', 'عائشة', 14),
      font('nfont', 'خط الاسم', 'Name font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']),
      rng('bold', 'سمك خط الاسم (مم)', 'Name stroke (mm)', 0.6, 0, 1.5, 0.1)),
    tab('الشكل والمقاس', 'Shape & size',
      chk('auto', 'ضبط تلقائي لموضع وحجم وميلان الاسم داخل الحرف (الأزرار تحته تعدّل فوقه)', 'Place, size and tilt the name in the letter automatically (the sliders below adjust on top)', true),
      rng('size', 'أقصى حجم للحرف (مم) — الاسم والزخرفة يكبرون معه بنفس النسبة', 'Largest letter size (mm) — the name and decoration grow with it', 90, 40, 200),
      rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 25, 2.4, 30, 0.2),
      rng('ns', 'حجم الاسم % (طول الاسم)', 'Name size % (name length)', 75, 30, 130),
      rng('tilt', 'ميلان الاسم °', 'Name tilt °', -9, -40, 40),
      rng('ny', 'موضع الاسم رأسياً', 'Name height', 2, -40, 40),
      rng('nx', 'إزاحة الاسم أفقياً (مم)', 'Name shift sideways (mm)', 0, -40, 40),
      chk('cut', 'قص قاعدة الحرف ليقف بثبات (أطفئه للتعليق على الجدار)', 'Cut the letter\'s foot flat so it stands (turn off to hang it on a wall)', true),
      { ...rng('minBase', 'أقل عرض ملامسة للقاعدة % من عرض الحرف', 'Least contact width, % of the letter width', 40, 20, 70), when: p => p.cut },
      { ...chk('autoT', 'زيادة السماكة تلقائياً لتحقيق الثبات', 'Thicken automatically to stand steadily', true), when: p => p.cut },
      { ...rng('stAng', 'زاوية الثبات المطلوبة °', 'Steadiness wanted °', 20, 10, 40), when: p => p.cut }),
    tab('الحفر والتركيب', 'Pocket & fit',
      chk('pocket', 'حفر مكان الاسم في الحرف', 'Cut a pocket for the name in the letter', true),
      chk('bridge', 'ربط نقاط الاسم (i و j والنقاط العربية) ليطلع قطعة وحدة', 'Join the name\'s dots (i, j and Arabic dots) so it prints as one piece', true),
      chk('sep', 'الاسم مفصول بجانب الحرف للطباعة (زر "عرض بعد التركيب" يعرضه راكب في الحرف)', 'Name printed beside the letter (the "Assembled view" button shows it seated in the letter)', true),
      rng('clr', 'الخلوص حول الاسم (مم)', 'Clearance round the name (mm)', 0.15, 0, 0.4, 0.05),
      { ...rng('depth', 'عمق الحفر (مم)', 'Pocket depth (mm)', 1.2, 0.6, 2.5, 0.1), when: p => p.pocket },
      rng('decoH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.4, 0, 1.5, 0.1),
      rng('nameH', 'ارتفاع الاسم الكلي (مم)', 'Total name height (mm)', 2.4, 1, 6, 0.2)),
    tab('الزخرفة', 'Decoration',
      chk('rim', 'إطار بارز على حافة الحرف', 'Raised rim on the letter\'s edge', false),
      { ...rng('rimW', 'عرض الإطار البارز (مم)', 'Rim width (mm)', 2.5, 1.5, 5, 0.5), when: p => p.rim },
      { ...rng('rimH', 'ارتفاع الإطار البارز (مم)', 'Rim height (mm)', 1.2, 0.6, 3, 0.2), when: p => p.rim },
      chk('frame', 'إطار داخلي يتبع شكل الحرف', 'Inner border following the letter', true),
      chk('pat', 'نقوش هندسية', 'Geometric patterns', true),
      { ...sel('ptype', 'نمط النقوش', 'Pattern', 'dt', INLAY_PATTERNS), when: p => p.pat },
      { ...rng('prows', 'عدد الصفوف', 'Rows', 1, 1, 3), when: p => p.pat && BANDS.includes(p.ptype) },
      { ...rng('ppos', 'موضع النقوش %', 'Pattern position %', 72, 30, 90), when: p => p.pat && BANDS.includes(p.ptype) },
      { ...rng('psize', 'حجم النقوش %', 'Pattern size %', 100, 60, 160), when: p => p.pat },
      rng('pline', 'سمك خط النقوش (مم)', 'Pattern line (mm)', 1, 0.4, 2, 0.1),
      chk('moon', 'هلال ونجمة', 'Crescent and star', true),
      { ...rng('moonS', 'حجم الهلال %', 'Crescent size %', 100, 50, 200, 5), when: p => p.moon },
      chk('palm', 'نخلة', 'Palm tree', false),
      { ...rng('palmS', 'حجم النخلة %', 'Palm size %', 100, 50, 200, 5), when: p => p.palm }),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#1b2a41'), col('c2', 'الزخرفة', 'Decoration', '#e0b84c'), col('c3', 'الاسم', 'Name', '#f7f3e8')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const ch = p.letter, arabic = /[\u0600-\u06FF]/.test(ch), lf = arabic ? 'rakkas' : p.lfont;   // only Rakkas of the list draws Arabic
    const name = p.name.trim().slice(0, 14);
    await Promise.all([S.loadFont(lf, ch), name && S.loadFont(p.nfont, name)]);
    const size = p.size, half = size / 2 + 8;
    // the letter: its ink as large as `size` allows either way, centred (sized from the ink as drawn:
    // the font's own measure of it is a little off)
    const L1 = S.textItem(ch, lf, { k: 1 });
    if (!(L1.w > 0.01)) return [];
    const k1 = size / Math.max(L1.w, L1.h), g = S.grid({ x0: -half, y0: -half, x1: half, y1: half }, 1100, 7);
    const fb = fieldBox(S.draw(g, c => S.textItem(ch, lf, { k: k1 }).draw(c, 0, 0)));
    if (!(fb.x1 > fb.x0)) return [];
    const f = size / Math.max(fb.x1 - fb.x0, fb.y1 - fb.y0), LI = S.textItem(ch, lf, { k: k1 * f });
    let L = S.draw(g, c => LI.draw(c, -(fb.x0 + fb.x1) / 2 * f, -(fb.y0 + fb.y1) / 2 * f));
    const bw = (fb.x1 - fb.x0) * f, bx0 = -bw / 2, bx1 = bw / 2, by1 = (fb.y1 - fb.y0) * f / 2;
    let by0 = -by1;
    // a flat foot: from the bottom up until the letter is `minBase` % of its width there (at most 14 % of
    // its height); not when a dot sits under it (ب ت ج …), which the cut would take away
    if (p.cut) {
      const need = bw * p.minBase / 100, step = 1 / g.k;
      let xmn = Infinity, xmx = -Infinity, seen = false, gap = 0, at = null;
      for (let y = by0 + step / 2; y < by1; y += step) {
        const r = S.runs(L, y);
        if (r.length) { seen = true; gap = 0; xmn = Math.min(xmn, r[0][0]); xmx = Math.max(xmx, r[r.length - 1][1]); } else if (seen && ++gap > 0.8 * g.k) { at = null; break; }
        if (xmx - xmn >= need) { at = y; break; }
      }
      const cut = at === null ? 0 : Math.min(at - by0, (by1 - by0) * 0.14);
      if (cut > 1.2) {
        const yc = by0 + cut, { W, H, k, oy } = g;
        L = { g, f: L.f.map((v, i) => Math.min(v, oy + (H - Math.floor(i / W) - 0.5) / k - yc)) };
        by0 = yc;
      }
    }
    const bh = by1 - by0, ks = Math.max(1, size / 90);   // line widths grow with the letter (never thinner than at 9 cm)
    let cx = 0, cy = 0, cn = 0;
    for (let r = 0; r < g.H; r += 2) for (let i = 0; i < g.W; i += 2) if (L.f[r * g.W + i] > 0) { cx += g.ox + (i + 0.5) / g.k; cy += g.oy + (g.H - r - 0.5) / g.k; cn++; }
    cx /= cn || 1; cy /= cn || 1;
    // thick enough to stand: tipping it `stAng` ° must not take its centre past the foot's edge
    let T = p.T;
    if (p.cut && p.autoT) T = Math.max(T, Math.min(45, 2 * (cy - by0) * Math.tan(p.stAng * Math.PI / 180)));
    // the name first: sized to the letter, centred on it (or where the search puts it), the sliders on top
    let N = null;
    if (name) {
      const adv1 = S.textItem(name, p.nfont, { k: 1 }).adv || 1, ym = (by0 + by1) / 2;
      const af = p.auto ? autoFit(S, [ch, lf, size, p.cut, p.minBase, name, p.nfont].join('|'), L, name, p.nfont, adv1, bw, bh, ym) : null;
      const ns = af ? af.sc * p.ns / 100 : p.ns, tilt = af ? af.ang + p.tilt + 9 : p.tilt, ny = af ? af.oy + p.ny - 2 : p.ny;
      const NI = S.textItem(name, p.nfont, { k: Math.min(bw * 0.92 / adv1, bh * 0.3 / 90) * ns / 100 });
      N = S.draw(g, c => { c.translate(p.nx, ym - bh * ny / 100); c.rotate(-tilt * Math.PI / 180); NI.draw(c, 0, 0, p.bold * ks, true); });
      // dots join their letters through a closing just wide enough to reach them
      if (p.bridge) N = S.union(N, S.close(N, Math.min(1.4, NI.bh * 0.07)));
      if (S.isEmpty(N)) N = null;
    }
    // the decoration: in a field kept clear of the edge (and the rim) and of the name
    const rimW = p.rim ? p.rimW : 0, NZ = N ? S.offset(N, 1.6) : null, less = (a, b) => (b ? S.subtract(a, b) : a);
    const brd = 1.5 * ks + rimW, bww = Math.max(p.pline * ks, 0.9), lw = Math.max(p.pline * ks, 1.2);
    const F = less(S.offset(L, -(Math.max(0.8, p.pline * ks * 0.8) + rimW)), NZ);
    const Fin = S.redist(less(S.offset(L, -(brd + bww + 1)), NZ));
    // drawn as on a page (y down), so motifs and rows run from the letter's top as the reference's do
    const flip = by0 + by1, down = fn => S.draw(g, c => { c.translate(0, flip); c.scale(1, -1); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = lw; fn(c); });
    const room = (x, y) => S.sample(Fin, x, flip - y);
    const pick = (tx, ty, r) => {
      let best = Infinity, at = null;
      for (let j = 0; j < g.H; j += 2) for (let i = 0; i < g.W; i += 2) {
        if (Fin.f[j * g.W + i] < r) continue;
        const x = g.ox + (i + 0.5) / g.k, y = flip - (g.oy + (g.H - j - 0.5) / g.k), e = (x - tx) ** 2 + (y - ty) ** 2;
        if (e < best) { best = e; at = [x, y]; }
      }
      return at;
    };
    const parts = [];
    if (p.frame) parts.push(less(S.subtract(S.offset(L, -brd), S.offset(L, -(brd + bww))), NZ));
    let zone = null;
    if (p.moon) {
      const r = bh * 0.07 * p.moonS / 100, at = pick(cx, by0 + bh * 0.2, r * 1.9);
      if (at) { zone = { x: at[0], y: at[1], r: r * 2.4 }; parts.push(down(c => crescent(c, at[0], at[1], r))); }
    }
    if (p.pat) {
      if (ALL_OVER.includes(p.ptype)) {
        const u = Math.max(2.6, Math.min(6, bh * 0.05)) * p.psize / 100;
        parts.push(down(c => {
          c.lineWidth = Math.max(p.pline * ks, 0.9); c.lineJoin = 'miter';
          allOver(c, p.ptype, bx0, bx1, by0, by1, u);
          if (zone) { c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(zone.x, zone.y, zone.r, 0, 2 * Math.PI); c.fill(); }
        }));
      } else if (BANDS.includes(p.ptype)) {
        const hs = bh * 0.055 * p.psize / 100, step = hs * 2.8, nb = p.prows, gb = hs * 5.2;
        parts.push(down(c => {
          for (let i = 0; i < nb; i++) {
            const yb = by0 + bh * p.ppos / 100 + (i - (nb - 1) / 2) * gb;
            if (p.ptype === 'zz') { c.beginPath(); for (let x = bx0, u = 0; x < bx1 + step; x += step / 2, u++) c[u ? 'lineTo' : 'moveTo'](x, yb + (u % 2 ? hs * 0.7 : -hs * 0.7)); c.stroke(); }
            else for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(bx0, yb + s * hs * 0.9); c.lineTo(bx1, yb + s * hs * 0.9); c.stroke(); }
          }
        }));
      } else {
        // a hex-packed lattice of whole motifs, only where one fits completely
        const s = Math.max(2.4, Math.min(4.4, bh * 0.035)) * p.psize / 100 * (p.ptype === 'st' || p.ptype === 'ht' ? 1.5 : 1), rowH = s * 0.866, rad = s * 0.3;
        parts.push(down(c => {
          for (let y = by0 + rad, rj = 0; y < by1; y += rowH, rj++) {
            for (let x = bx0 + (rj % 2 ? s / 2 : 0) + rad; x < bx1; x += s) {
              if (room(x, y) < rad * 1.3 || (zone && Math.hypot(x - zone.x, y - zone.y) < zone.r)) continue;
              if (p.ptype === 'st') star5(c, x, y, rad * 1.5);
              else if (p.ptype === 'ht') heart(c, x, y, rad * 2.9);
              else { c.beginPath(); if (p.ptype === 'dt') c.arc(x, y, rad, 0, 2 * Math.PI); else { c.moveTo(x - rad * 1.3, y); c.lineTo(x, y - rad * 1.3); c.lineTo(x + rad * 1.3, y); c.lineTo(x, y + rad * 1.3); c.closePath(); } c.fill(); }
            }
          }
        }));
      }
    }
    if (p.palm) {
      const h = bh * 0.16 * p.palmS / 100, at = pick(cx, by0 + bh * 0.74, h * 0.5);
      if (at) {
        const [px, py] = at, top = py - h;
        parts.push(down(c => {
          c.lineWidth = lw * 1.3; c.beginPath(); c.moveTo(px, py); c.lineTo(px, top); c.stroke();
          for (const a of [-165, -135, -110, -90, -70, -45, -15]) {
            const t = a * Math.PI / 180, ca = Math.cos(t), sa = Math.sin(t);
            c.beginPath(); c.moveTo(px, top); c.quadraticCurveTo(px + ca * h * 0.6, top + sa * h * 0.6 - h * 0.1, px + ca * h * 0.75, top + sa * h * 0.75 + h * 0.2); c.stroke();
          }
        }));
      }
    }
    // the pocket: the name's shape `clr` wider, `depth` deep (leaving 0.8 mm under it)
    const P = N && p.pocket ? S.offset(N, p.clr) : null, depth = P ? Math.min(p.depth, T - 0.8) : 0, base = T - depth;
    let D = parts.length && p.decoH >= 0.1 ? S.intersect(S.union(...parts), F) : null;
    if (D && (P || (N && !p.sep))) D = S.subtract(D, P ?? N);
    if (D && S.isEmpty(D)) D = null;
    const body = P ? S.merge([S.extrude(L, 0, base, p.foot), S.extrude(S.subtract(L, P), base - SEAM, T)]) : S.extrude(L, 0, T, p.foot);
    const out = [part('جسم الحرف', 'body', p.c1, body, `Letter ${ch}`)];
    if (D) out.push(part('الزخرفة', 'decoration', p.c2, S.extrude(D, T - SEAM, T + p.decoH), `Letter ${ch}`));
    if (p.rim) {
      const R = less(S.subtract(L, S.offset(L, -p.rimW)), N && S.offset(N, p.clr + 1.2));
      if (!S.isEmpty(R)) out.push(part('الإطار البارز', 'rim', p.c2, S.extrude(R, T - SEAM, T + p.rimH), `Letter ${ch}`));
    }
    if (N) {
      if (!p.sep) { out.push(part('الاسم', 'name', p.c3, S.extrude(N, base, base + p.nameH), `Letter ${ch}`)); return out; }
      // printed flat 8 mm to the letter's side, level with its middle; put together, back in its pocket
      const nb = fieldBox(N), dx = bx1 - nb.x0 + 8, dy = (by0 + by1) / 2 - (nb.y0 + nb.y1) / 2;
      out.push(part('الاسم', 'name', p.c3, S.extrude(N, 0, p.nameH, p.foot).translate(dx, dy, 0), 'Name'));
      return assembled(out, (f, geo) => (f === 'name' ? geo.translate(-dx, -dy, base) : geo));
    }
    return out;
  },
};
