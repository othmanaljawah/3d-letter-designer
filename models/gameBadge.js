import { SEAM, chk, col, font, part, rng, sel, tab, txt } from './shared.js';


// A field with its holes filled: what the outside cannot reach becomes inside.
function fillHoles(a) {
  const { W, H } = a.g, N = W * H, out = new Uint8Array(N), q = [];
  for (let i = 0; i < W; i++) q.push(i, N - W + i);
  for (let r = 0; r < H; r++) q.push(r * W, r * W + W - 1);
  for (let h = 0; h < q.length; h++) {
    const i = q[h];
    if (out[i] || a.f[i] > 0) continue;
    out[i] = 1; const x = i % W;
    if (x) q.push(i - 1); if (x < W - 1) q.push(i + 1); if (i >= W) q.push(i - W); if (i < N - W) q.push(i + W);
  }
  const b = { ...a, f: Float32Array.from(a.f) };
  for (let i = 0; i < N; i++) if (!out[i] && b.f[i] <= 0) b.f[i] = 0.5 / a.g.k;
  return b;
}

// «ميدالية بستايل الألعاب»: bold words in a dark frame with a drop shadow, like a game badge.
export const gameBadge = {
  nameKey: 'l1',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الكتابة', 'Writing',
      txt('l1', 'السطر الأول', 'Line 1', 'WANTED', 20), txt('l2', 'السطر الثاني', 'Line 2', '', 24),
      font('font', 'الخط', 'Font', 'titan', ['titan', 'alfaslab', 'bebas', 'graduate', 'abril', 'lalezar']),
      rng('size', 'حجم الاسم (مم)', 'Name size (mm)', 24, 14, 48),
      rng('tilt', 'الميلان (درجة)', 'Tilt (degrees)', 0, -15, 15),
      sel('align', 'محاذاة السطر الثاني والنجوم', 'Align line 2 and the stars', 'c', [['c', 'وسط', 'Centre'], ['l', 'يسار', 'Left'], ['r', 'يمين', 'Right']])),
    tab('النجوم', 'Stars',
      rng('stars', 'عدد النجوم', 'Number of stars', 0, 0, 6),
      sel('spos', 'مكانها', 'Position', 'above', [['above', 'فوق', 'Above'], ['below', 'تحت', 'Below']])),
    tab('الميدالية', 'Keychain',
      chk('ring', 'حلقة تعليق', 'Keyring loop', true),
      sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]),
      rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 1.5, 0.8, 5, 0.1),
      rng('shadow', 'ظل الإطار (مم) — يمين وتحت', 'Frame shadow (mm) — right and down', 1.3, 0, 3, 0.1),
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('relief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.6, 0.8, 3, 0.2)),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#16161a'), col('c3', 'الاسم', 'Name', '#f4f4f4'), col('c2', 'السطر الثاني', 'Line 2', '#2fb36b'), col('c4', 'النجوم', 'Stars', '#ffc21a')),
  ],
  // the name's capitals are 0.8 of its size and line 2 is 0.62 of it, the rows (stars,
  // name, line 2) 2.6 mm apart; the tilt slants the letters; the dark base is everything grown by the
  // frame and thickened down and right by the shadow, in one piece, with a round loop by the name
  async build(p, S) {
    await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
    const l1 = p.l1.trim(), l2 = p.l2.trim(), h1 = p.size, h2 = h1 * 0.62, n = p.stars, ss = h1 * 0.55, gp = 2.6, od = p.frame;
    const capK = S.textItem('H', p.font, { k: 1 }).h, sx = 0.87;
    const t1 = l1 ? S.textItem(l1, p.font, { k: h1 * 0.8 / capK, sx }) : null, t2 = l2 ? S.textItem(l2, p.font, { k: h2 * 0.8 / capK, sx }) : null;
    if (!t1 && !t2) return [];
    const wst = n > 0 ? n * ss * 1.12 : 0, W = Math.max(t1?.w ?? 0, t2?.w ?? 0, wst, 10);
    const rows = [n > 0 && p.spos === 'above' && { k: 'st', h: ss, w: wst }, t1 && { k: 't1', h: h1 * 0.82, w: t1.w },
      t2 && { k: 't2', h: h2 * 0.82, w: t2.w }, n > 0 && p.spos === 'below' && { k: 'st', h: ss, w: wst }].filter(Boolean);
    const H = rows.reduce((a, b) => a + b.h, 0) + gp * (rows.length - 1);
    let y = H / 2, y1 = 0;
    for (const r of rows) { r.y = y - r.h / 2; r.x = r.k === 't1' ? 0 : p.align === 'l' ? -W / 2 + r.w / 2 : p.align === 'r' ? W / 2 - r.w / 2 : 0; if (r.k === 't1') y1 = r.y; y -= r.h + gp; }
    const m = Math.max(W, H) / 2 + od + p.shadow + 14, g = S.grid({ x0: -m, y0: -m, x1: m, y1: m }), tn = Math.tan(p.tilt * Math.PI / 180);
    // each row slanted about its own centre
    const rowsFn = {
      t1: c => t1.draw(c, 0, 0, 0.5), t2: c => t2.draw(c, 0, 0, 0.5),
      st: (c, r) => {
        c.fillStyle = c.strokeStyle = '#000'; c.lineWidth = 0.5; c.lineJoin = 'round';
        for (let i = 0; i < n; i++) {
          const x0 = -r.w / 2 + ss * 1.12 * (i + 0.5), rr = ss / 2;
          c.beginPath();
          for (let q = 0; q < 10; q++) { const R = q % 2 ? rr * 0.42 : rr, an = Math.PI / 2 + q * Math.PI / 5; c.lineTo(x0 + R * Math.cos(an), R * Math.sin(an) - rr * 0.06); }
          c.closePath(); c.fill(); c.stroke();
        }
      },
    };
    const drawRow = (c, r) => { c.save(); c.translate(r.x, r.y); c.transform(1, 0, tn, 1, 0, 0); rowsFn[r.k](c, r); c.restore(); };
    const drawRows = c => rows.forEach(r => drawRow(c, r));
    const layer = kind => { const r = rows.find(q => q.k === kind); return r ? S.draw(g, c => drawRow(c, r)) : null; };
    const A = layer('t1'), B = layer('t2'), St = layer('st');
    // the base: everything, and everything moved down and right by the shadow, grown by the frame, holes filled
    const both = S.union(...[A, B, St].filter(Boolean), ...(p.shadow > 0 ? [S.draw(g, c => { c.translate(p.shadow, -p.shadow); drawRows(c); })] : []));
    let base = fillHoles(S.offset(S.redist(S.offset(both, od + 1)), -1));
    if (p.ring) {
      const rx = (p.side === 'R' ? 1 : -1) * (W / 2 + od + 3.4);
      base = S.subtract(S.union(base, S.circle(g, rx, y1, 5.6)), S.circle(g, rx, y1, 2.2));
    }
    const inside = S.offset(base, -0.3), bt = p.bt, top = bt + p.relief, on = f => f && S.extrude(S.intersect(f, inside), bt - SEAM, top);
    return [
      part('القاعدة', 'frame', p.c1, S.extrude(base, 0, bt)),
      A && part('الاسم', 'text', p.c3, on(A)),
      B && part('السطر الثاني', 'line2', p.c2, on(B)),
      St && part('النجوم', 'stars', p.c4, on(St)),
    ].filter(Boolean);
  },
};
