import { SEAM, assembled, chk, col, fieldBox, font, letter, part, rng, sel, smoothField, strokeBold, tab, txt } from './shared.js';


// «ميدالية بحرفك واسمك»: a flat letter keychain with a script name on a light backing.
export const keychain = {
  letterKey: 'letter', nameKey: 'name',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الحرف والاسم', 'Letter & name',
      letter('letter', 'الحرف', 'Letter', 'N'),
      font('lfont', 'خط الحرف', 'Letter font', 'graduate', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar']),
      rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 48, 30, 90),
      rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
      rng('lbold', 'سُمك خط الحرف كله (مم) — بالسالب أنحف', 'Whole letter stroke (mm) — negative = thinner', 1, -6, 3, 0.1),
      rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 1, 0, 3, 0.1),
      rng('cs', 'نعومة المنحنيات (مم) — 0 = مثل الخط الأصلي', 'Curve smoothing (mm) — 0 = as the font draws it', 0, 0, 8, 0.5),
      rng('slant', 'سُمك الخطوط المايلة (مم) — + أسمك / − أنحف', 'Slanted strokes (mm) — + thicker / − thinner', 0.75, -2, 2, 0.05),
      rng('up', 'سُمك الخطوط الواقفة (مم) — + أسمك / − أنحف', 'Upright strokes (mm) — + thicker / − thinner', -0.35, -2, 2, 0.05),
      txt('name', 'الاسم', 'Name', 'Name'),
      font('nfont', 'خط الاسم', 'Name font', 'pacifico', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey']),
      rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 88, 60, 140, 5),
      rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 62, 30, 85),
      rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 6, -20, 20),
      rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.3, 0, 1.2, 0.1)),
    tab('الشكل', 'Shape',
      sel('pmode', 'طريقة الطباعة', 'How it prints', 'one', [['one', 'طبعة وحدة بكل الألوان (طابعة متعددة الألوان)', 'One multi-colour print'], ['two', 'طبعتين: الحرف لحاله والاسم لحاله ويتركّب', 'Two prints: the letter, and the name that fits into it']]),
      { ...rng('gap', 'الفراغ حول الاسم عند التركيب (مم)', 'Gap round the name piece (mm)', 0.15, 0.05, 0.4, 0.05), when: p => p.pmode === 'two' },
      rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 2, 0.8, 5, 0.1),
      rng('rimH', 'ارتفاع الحافة البارزة (مم)', 'Raised rim height (mm)', 0.5, 0, 1.6, 0.1),
      rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.1, 0.8, 3, 0.1),
      rng('sw', 'عرض الخلفية الفاتحة حول الاسم (مم)', 'Light backing round the name (mm)', 1.8, 1, 4, 0.1),
      rng('sh', 'ارتفاع الخلفية فوق الحرف (مم)', 'Backing above the letter (mm)', 0.6, 0.4, 2.5, 0.1),
      chk('ring', 'حلقة تعليق فوق', 'Keyring loop on top', true),
      rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2.2, 1.5, 3.5, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8e5bd8'), col('c2', 'خلفية الاسم', 'Name backing', '#f4f1ea'), col('c3', 'الاسم', 'Name', '#1b2a41')),
  ],
  // The letter exactly H tall, thickened by a pen `lbold` wide (half of it
  // outside), its upright and slanted sides moved apart, its corners rounded; the name as wide as `nw`% of
  // the letter (by its advance), on a light backing grown round it and closed; heights: the letter `T`
  // with a raised rim along its edge, the backing `sh` higher, the name's colour 0.4 mm on top of it.
  // The loop is a ring over the part of the letter's top nearest the middle, lower than the letter.
  async build(p, S) {
    const name = p.name.trim() || 'Name';
    await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, name)]);
    // Q: an O with a classic slanted tail across its lower right in place of the font's own
    // tail (the fonts whose Q is already like that keep it)
    const QQ = p.letter === 'Q' && !['rakkas', 'cairo', 'lalezar'].includes(p.lfont);
    if (QQ) await S.loadFont(p.lfont, 'O');
    const H = p.H, Lt = S.textItem(QQ ? 'O' : p.letter, p.lfont, { height: H, sx: p.sx });
    const one = S.textItem(name, p.nfont, { k: 1 });
    const m = Math.max(Lt.w, H) / 2 + 20, g = S.grid({ x0: -m, y0: -m, x1: m, y1: m });
    let LT = S.draw(g, c => {
      Lt.draw(c, 0, 0);
      if (QQ) { c.lineCap = 'butt'; c.lineWidth = H * 0.085; c.beginPath(); c.moveTo(Lt.w * 0.12, H * -0.2); c.lineTo(Lt.w * 0.46, H * -0.6); c.stroke(); }
    });
    if (p.lbold) LT = S.redist(S.offset(LT, p.lbold / 2));
    LT = smoothField(S, strokeBold(S, LT, p.up ?? 0, p.slant ?? 0), p.cs);
    if (p.rc > 0) LT = S.offset(S.redist(S.offset(S.redist(S.offset(S.redist(S.offset(LT, -p.rc)), p.rc)), Math.max(0.6, p.rc))), -Math.max(0.6, p.rc));
    const lb = fieldBox(LT);
    // the name
    const nmW = Math.max(lb.x1 - lb.x0, H * 0.8) * p.nw / 100;
    const N = S.textItem(name, p.nfont, { k: Math.min(H * 0.36 / 100, nmW / Math.max(one.adv, 1e-3)), rot: p.rot });
    const ny = lb.y1 - (lb.y1 - lb.y0) * p.ny / 100;
    const NM = S.draw(g, c => N.draw(c, 0, ny, p.nb, true));
    const STK = S.close(S.offset(NM, p.sw), 1.2);
    // the ring
    let ring = null, hole = null;
    if (p.ring) {
      const mid = (lb.x0 + lb.x1) / 2, hr = p.hr, Ro = hr + 2.2;
      let tx = mid, ty = lb.y1, best = Infinity;
      for (let x = lb.x0; x <= lb.x1; x += 0.1) {
        let y = lb.y1;
        while (y > lb.y1 - 2.5 && S.value(LT, x, y) <= 0) y -= 0.05;
        if (y > lb.y1 - 2.5 && Math.abs(x - mid) < best) { best = Math.abs(x - mid); tx = x; ty = y; }
      }
      const run = S.runs(LT, ty).find(([a, b]) => a <= tx + 0.1 && b >= tx - 0.1);
      if (run) { const [a, b] = run; tx = b - a < 2 * (hr + 0.6) ? (a + b) / 2 : Math.max(a + hr + 0.6, Math.min(b - hr - 0.6, tx)); }
      const cy = ty + Ro - 1.4;
      hole = S.circle(g, tx, cy, hr);
      ring = S.subtract(S.subtract(S.circle(g, tx, cy, Ro), hole), LT);
    }
    const t = p.T, rimH = p.rimH, nmH = 0.4, edge = S.subtract(LT, S.offset(LT, -p.rimW));
    const ringGeo = ring && S.extrude(ring, 0, Math.max(1.4, t - 0.4));
    if (p.pmode === 'two') {
      // two prints: the name piece drops into a shallow pocket in the letter, `gap` wider all round
      const pd = Math.min(1, t - 1), PK = S.intersect(S.offset(STK, p.gap), LT), sh = pd + p.sh;
      const letterG = S.merge([S.extrude(LT, 0, t - pd), S.extrude(S.subtract(LT, PK), t - pd - SEAM, t),
        rimH > 0 && S.extrude(S.subtract(edge, S.offset(STK, p.gap + 0.4)), t - SEAM, t + rimH), ringGeo].filter(Boolean));
      const sb = fieldBox(STK), dy = -((lb.y1 - lb.y0) / 2 + (sb.y1 - sb.y0) / 2 + 8);
      const stick = S.extrude(STK, 0, sh), nameG = S.extrude(S.intersect(NM, STK), sh - SEAM, sh + nmH);
      const out = [part('الحرف', 'letter', p.c1, letterG, 'Letter'),
        part('خلفية الاسم', 'backing', p.c2, stick.translate(0, dy, 0), 'Name'), part('الاسم', 'name', p.c3, nameG.translate(0, dy, 0), 'Name')];
      return assembled(out, (f, gm) => (f === 'letter' ? gm : gm.translate(0, -dy, t - pd)));
    }
    const stH = t + p.sh;
    return [
      part('الحرف', 'letter', p.c1, S.merge([S.extrude(S.subtract(LT, STK), 0, t), rimH > 0 && S.extrude(S.subtract(edge, STK), t - SEAM, t + rimH), ringGeo].filter(Boolean))),
      part('خلفية الاسم', 'backing', p.c2, S.extrude(hole ? S.subtract(STK, hole) : STK, 0, stH)),
      part('الاسم', 'name', p.c3, S.extrude(S.intersect(NM, STK), stH - SEAM, stH + nmH)),
    ];
  },
};
