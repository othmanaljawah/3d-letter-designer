import { PRINT_TAB, SEAM, assembled, btn, chk, col, fieldBox, fit, font, letter, part, rng, sel, sq, tab, txt } from './shared.js';

// ---------- the kits ----------
// «حرف واسم»: pattern kinds (the last two cover the whole letter) and the four templates.
const INLAY_PATTERNS = [['dm', 'معينات', 'Diamonds'], ['zz', 'متعرّج', 'Zigzag'], ['dt', 'نقاط', 'Dots'], ['ln', 'خطوط', 'Lines'],
  ['sadu', 'سدو سعودي (يغطي الحرف كله)', 'Saudi Sadu (covers the whole letter)'], ['najdi', 'مثلثات نجدية (يغطي الحرف كله)', 'Najdi triangles (cover the whole letter)']];
const INLAY_ALL = ['sadu', 'najdi'];
// The reference names these four; what each one sets is this copy's own choice.
const INLAY_TEMPLATES = [
  ['lux', 'عربي فاخر', 'Arabic luxury', { lfont: 'rakkas', nfont: 'ruqaa', pat: true, ptype: 'sadu', psize: 100, frame: true, rim: true, moon: true, palm: false, c1: '#1b2a41', c2: '#e0b84c', c3: '#f7f3e8' }],
  ['baby', 'مولود', 'Newborn', { lfont: 'pacifico', nfont: 'lalezar', pat: true, ptype: 'dt', prows: 2, ppos: 72, frame: true, rim: false, moon: false, palm: false, c1: '#f2b8c6', c2: '#ffffff', c3: '#f7f3e8' }],
  ['gift', 'هدية', 'Gift', { lfont: 'abril', nfont: 'reemkufi', pat: true, ptype: 'dm', prows: 1, ppos: 72, frame: true, rim: true, moon: false, palm: false, c1: '#8a1538', c2: '#e0b84c', c3: '#ffffff' }],
  ['mukhazzam', 'مخزم', 'Mukhazzam', { lfont: 'rakkas', nfont: 'amiri', pat: true, ptype: 'najdi', psize: 90, frame: true, rim: false, moon: true, palm: true, c1: '#3d2b1f', c2: '#c9a24a', c3: '#f7f3e8' }],
];
// Draws a pattern between x0..x1 and y0..y1 (mm, y up), motif size m, line width `line`.
function inlayPattern(c, kind, x0, x1, y0, y1, m, line) {
  c.lineWidth = line; c.strokeStyle = '#fff'; c.lineJoin = 'round';
  // dots: a staggered field of them, 0.75 motif apart
  if (kind === 'dt') {
    const st = m * 0.75; c.beginPath();
    for (let y = y0 + st / 2, j = 0; y < y1; y += st, j++) for (let x = x0 + (j % 2) * st / 2; x <= x1; x += st) { c.moveTo(x + m * 0.22, y); c.arc(x, y, m * 0.22, 0, Math.PI * 2); }
    c.fill(); return;
  }
  const rows = Math.max(1, Math.round((y1 - y0) / m)), rh = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const ya = y0 + r * rh, yb = ya + rh, ym = (ya + yb) / 2;
    c.beginPath();
    if (kind === 'ln') { c.moveTo(x0, ym); c.lineTo(x1, ym); }
    if (kind === 'zz') { for (let x = x0, i = 0; x <= x1 + m; x += m / 2, i++) (i ? c.lineTo(x, i % 2 ? yb - line : ya + line) : c.moveTo(x, ya + line)); }
    if (kind === 'dm' || kind === 'sadu') {
      for (let x = x0; x <= x1; x += m) { c.moveTo(x, ym + rh / 2 - line / 2); c.lineTo(x + m / 2, ym); c.lineTo(x, ym - rh / 2 + line / 2); c.lineTo(x - m / 2, ym); c.closePath(); }
      if (kind === 'sadu') { c.stroke(); c.beginPath(); for (let x = x0 + m / 2; x <= x1; x += m) { c.moveTo(x + m * 0.12, ya); c.arc(x, ya, m * 0.12, 0, Math.PI * 2); } c.fill(); continue; }
    }
    if (kind === 'najdi') { for (let x = x0 + (r % 2) * m / 2; x <= x1; x += m) { c.moveTo(x - m * 0.4, ya + line); c.lineTo(x + m * 0.4, ya + line); c.lineTo(x, yb - line); c.closePath(); } c.fill(); continue; }
    c.stroke();
  }
}

// «حرف واسم»: a big letter that stands up, the name set into a pocket across its face (printed beside it,
// or in place), raised decorations on the face: an inner frame, a band of patterns, a crescent, a palm.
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
      txt('name', 'الاسم', 'Name', 'عائشة', 30),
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
      { ...rng('stAng', 'زاوية الثبات المطلوبة °', 'Steadiness wanted °', 20, 10, 40), when: p => p.cut && p.autoT }),
    tab('الحفر والتركيب', 'Pocket & fit',
      chk('pocket', 'حفر مكان الاسم في الحرف', 'Cut a pocket for the name in the letter', true),
      chk('bridge', 'ربط نقاط الاسم (i و j والنقاط العربية) ليطلع قطعة وحدة', 'Join the name\'s dots (i, j and Arabic dots) so it prints as one piece', true),
      chk('sep', 'الاسم مفصول بجانب الحرف للطباعة', 'Name printed beside the letter', true),
      { ...rng('clr', 'الخلوص حول الاسم (مم)', 'Clearance round the name (mm)', 0.15, 0, 0.4, 0.05), when: p => p.pocket },
      { ...rng('depth', 'عمق الحفر (مم)', 'Pocket depth (mm)', 1.2, 0.6, 2.5, 0.1), when: p => p.pocket },
      rng('decoH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.4, 0, 1.5, 0.1),
      rng('nameH', 'ارتفاع الاسم الكلي (مم)', 'Total name height (mm)', 2.4, 1, 6, 0.2)),
    tab('الزخرفة', 'Decoration',
      chk('rim', 'إطار بارز على حافة الحرف', 'Raised rim on the letter\'s edge', false),
      { ...rng('rimW', 'عرض الإطار البارز (مم)', 'Rim width (mm)', 2.5, 1.5, 5, 0.5), when: p => p.rim },
      { ...rng('rimH', 'ارتفاع الإطار البارز (مم)', 'Rim height (mm)', 1.2, 0.6, 3, 0.2), when: p => p.rim },
      chk('frame', 'إطار داخلي يتبع شكل الحرف', 'Inner frame following the letter', true),
      chk('pat', 'نقوش هندسية', 'Geometric patterns', true),
      { ...sel('ptype', 'نمط النقوش', 'Pattern', 'dt', INLAY_PATTERNS), when: p => p.pat },
      { ...rng('prows', 'عدد الصفوف', 'Rows', 1, 1, 3), when: p => p.pat && !INLAY_ALL.includes(p.ptype) },
      { ...rng('ppos', 'موضع النقوش %', 'Pattern position %', 72, 30, 90), when: p => p.pat && !INLAY_ALL.includes(p.ptype) },
      { ...rng('psize', 'حجم النقوش %', 'Pattern size %', 100, 60, 160), when: p => p.pat },
      { ...rng('pline', 'سمك خط النقوش (مم)', 'Pattern line (mm)', 1, 0.4, 2, 0.1), when: p => p.pat || p.frame },
      chk('moon', 'هلال ونجمة', 'Crescent and star', true),
      { ...rng('moonS', 'حجم الهلال %', 'Crescent size %', 100, 50, 200, 5), when: p => p.moon },
      chk('palm', 'نخلة', 'Palm tree', false),
      { ...rng('palmS', 'حجم النخلة %', 'Palm size %', 100, 50, 200, 5), when: p => p.palm }),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#1b2a41'), col('c2', 'الزخرفة', 'Decoration', '#e0b84c'), col('c3', 'الاسم', 'Name', '#f7f3e8')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const ch = p.letter, arabic = /[\u0600-\u06FF]/.test(ch), lf = arabic ? 'rakkas' : p.lfont;   // only Rakkas of the list draws Arabic
    const name = p.name.trim();
    await Promise.all([S.loadFont(lf, ch), name && S.loadFont(p.nfont, name)]);
    const size = p.size;
    const LI = fit(S, ch, lf, size, size);
    if (!LI) return [];
    const ext = size * 0.75 + 20, g = S.grid({ x0: -ext, y0: -size * 0.6 - 10, x1: ext, y1: size * 0.6 + 10 });
    let L = S.draw(g, c => LI.draw(c, 0, 0));
    if (S.isEmpty(L)) return [];
    let b = fieldBox(L);
    // a flat foot: cut from the bottom until the contact is wide enough
    let yCut = b.y0;
    if (p.cut) {
      const want = (b.x1 - b.x0) * p.minBase / 100;
      for (let y = b.y0 + 0.2; y < b.y0 + (b.y1 - b.y0) * 0.45; y += 0.2) {
        const r = S.runs(L, y);
        if (r.length && r[r.length - 1][1] - r[0][0] >= want) { yCut = y; break; }
      }
      if (yCut > b.y0) { L = S.intersect(L, sq(S, g, 0, (yCut + b.y1 + 20) / 2, 4 * ext, b.y1 + 20 - yCut)); b = fieldBox(L); }
    }
    // thick enough to stand: its centre of mass above the foot within the wanted angle
    let T = p.T;
    if (p.cut && p.autoT) {
      const { W, H, k, oy } = L.g; let n = 0, sy = 0;
      for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (L.f[r * W + i] > 0) { n++; sy += oy + (H - r - 0.5) / k; }
      const hcm = n ? sy / n - b.y0 : 0;
      T = Math.min(60, Math.max(T, 2 * hcm * Math.tan(p.stAng * Math.PI / 180)));
    }
    // the name: across the letter where it is fullest (auto), or in its middle; sliders adjust on top
    let N = null;
    if (name) {
      let cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, span = b.x1 - b.x0;
      if (p.auto) {
        let best = -1;
        for (let t = 0.3; t <= 0.75; t += 0.025) {
          const y = b.y0 + (b.y1 - b.y0) * t, r = S.runs(L, y);
          if (!r.length) continue;
          const w = r[r.length - 1][1] - r[0][0], fill = r.reduce((s, [a, z]) => s + z - a, 0) / w, score = w * fill * fill;
          if (score > best) { best = score; cx = (r[0][0] + r[r.length - 1][1]) / 2; cy = y; span = w; }
        }
      }
      const NI = fit(S, name, p.nfont, size * 0.3, span * p.ns / 100);
      if (NI) {
        N = S.draw(g, c => { c.translate(cx + p.nx, cy + p.ny); c.rotate(p.tilt * Math.PI / 180); NI.draw(c, 0, 0); });
        if (p.bold) N = S.offset(N, p.bold / 2);
        // dots join their letters through a closing just wide enough to reach them
        if (p.bridge) N = S.union(N, S.close(N, Math.min(1.4, NI.bh * 0.07)));
        if (S.isEmpty(N)) N = null;
      }
    }
    const P = N && p.pocket ? S.intersect(S.offset(N, p.clr), L) : null, depth = P ? Math.min(p.depth, T - 1) : 0;
    // decoration, kept clear of the rim, the pocket and each other
    const inset = (p.rim ? p.rimW : 0) + 1.2, keep = S.offset(L, -inset - p.pline - 1.2), clear = N ? S.offset(N, 1.5) : null;
    const deco = [];
    if (p.frame) deco.push(S.subtract(S.offset(L, -inset), S.offset(L, -inset - p.pline)));
    if (p.pat) {
      const m = 6 * p.psize / 100, all = INLAY_ALL.includes(p.ptype), yc = b.y0 + (b.y1 - b.y0) * p.ppos / 100, half = all ? b.y1 - b.y0 : p.prows * m * (p.ptype === 'dt' ? 3 : 1) / 2;
      const lo = all ? b.y0 : yc - half, hi = all ? b.y1 : yc + half;
      const pf = S.draw(g, c => inlayPattern(c, p.ptype, b.x0 - m, b.x1 + m, lo, hi, m, p.pline));
      deco.push(S.intersect(pf, keep));
    }
    // crescent and palm where the letter is widest away from the name
    let free = S.subtract(keep, clear ?? S.offset(L, -1e3));
    const place = (kind, pct, upper) => {
      const { W, H, k, ox, oy } = free.g; let bi = -1, bd = 0;
      for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) {
        const d = free.f[r * W + i], y = oy + (H - r - 0.5) / k;
        if (d > bd && (upper ? y > (b.y0 + b.y1) / 2 : y <= (b.y0 + b.y1) / 2)) { bd = d; bi = r * W + i; }
      }
      if (bi < 0 || bd < 2) return;
      const x = ox + (bi % W + 0.5) / k, y = oy + (H - Math.floor(bi / W) - 0.5) / k, s = Math.min(1.8 * bd, size * 0.2 * pct / 100);
      const f = S.symbol(g, kind, [[x, y]], s);
      deco.push(f); free = S.subtract(free, S.offset(f, 1.5));
    };
    if (p.moon) place('crescentStar', p.moonS, true);
    if (p.palm) place('palm', p.palmS, false);
    let D = deco.length && p.decoH >= 0.1 ? deco.reduce((a, c) => S.union(a, c)) : null;
    if (D && clear) D = S.subtract(D, clear);
    if (D && S.isEmpty(D)) D = null;
    // the body: below the pocket whole, above it with the pocket cut out; the rim on top
    const geo = [];
    if (P) geo.push(S.extrude(L, 0, T - depth, p.foot), S.extrude(S.subtract(L, P), T - depth - SEAM, T));
    else geo.push(S.extrude(L, 0, T, p.foot));
    if (p.rim) geo.push(S.extrude(S.subtract(L, S.offset(L, -p.rimW)), T - SEAM, T + p.rimH));
    const out = [part('جسم الحرف', 'body', p.c1, S.merge(geo), `Letter ${ch}`)];
    if (D) out.push(part('الزخرفة', 'decoration', p.c2, S.extrude(D, T - SEAM, T + p.decoH), `Letter ${ch}`));
    if (N) {
      const z0 = P ? T - depth : T, nm = S.extrude(N, 0, p.nameH, p.sep ? p.foot : 0);
      const nb = fieldBox(N), dx = b.x1 + 8 - nb.x0;
      out.push(part('الاسم', 'name', p.c3, p.sep ? nm?.translate(dx, 0, 0) : nm?.translate(0, 0, z0), p.sep ? 'Name' : `Letter ${ch}`));
      // put together: the name printed apart back in its place on the letter
      if (p.sep) return assembled(out, (f, g) => (f === 'name' ? g.translate(-dx, 0, z0) : g));
    }
    return out.filter(Boolean);
  },
};
