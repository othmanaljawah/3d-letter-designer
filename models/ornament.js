import { SEAM, chk, col, font, part, rng, sel, tab, txt } from './shared.js';


// «زينة مستديرة بالاسم»: a lace mandala in four colours: the base, light lace pieces on it, raised lines
// round and through them, and the name raised over all with a clear space round it. Five layouts.
// Sizes and layers follow the reference; the drawing is our own.

// ---- drawing helpers, on a canvas in mm with y up, the mandala's middle at (0, 0) ----
// A petal along +y from r0 to r1, w at its widest.
function petal(c, r0, r1, w) {
  const L = r1 - r0;
  c.beginPath(); c.moveTo(0, r0);
  c.bezierCurveTo(w * 1.02, r0 + L * 0.16, w * 0.74, r0 + L * 0.74, 0, r1);
  c.bezierCurveTo(-w * 0.74, r0 + L * 0.74, -w * 1.02, r0 + L * 0.16, 0, r0);
  c.closePath();
}
const disc = (c, r, x = 0, y = 0) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); };
// A leaf's veins: the middle rib and three pairs slanting out to the tip.
function veins(c, r0, r1, w, lw) {
  const L = r1 - r0;
  c.lineWidth = lw; c.lineCap = 'round'; c.beginPath();
  c.moveTo(0, r0 + L * 0.06); c.lineTo(0, r0 + L * 0.9);
  for (const t of [0.28, 0.48, 0.66]) for (const g of [-1, 1]) { c.moveTo(0, r0 + L * t); c.lineTo(g * w * 0.5 * (1.1 - t * 0.6), r0 + L * (t + 0.16)); }
  c.stroke();
}
// Rows of small arcs like fish scales filling a disc of radius rm, sp apart.
function scales(c, rm, sp, lw) {
  c.lineWidth = lw; c.lineCap = 'round';
  for (let r = sp * 0.85, row = 0; r < rm; r += sp * 0.8, row++) {
    const n = Math.max(6, Math.round(2 * Math.PI * r / sp)), off = (row & 1) * Math.PI / n;
    for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, sp * 0.45, a - 1.9, a + 1.9); c.stroke(); }
  }
}
function spiral(c, x, y, r, turns) {
  c.beginPath();
  const n = Math.round(50 * turns);
  for (let i = 0; i <= n; i++) { const a = i / n * turns * Math.PI * 2, q = r * i / n; i ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x, y); }
  c.stroke();
}
const each = (n, f, a0 = 0) => { for (let i = 0; i < n; i++) f(a0 + i / n * Math.PI * 2, i); };

// The elements of a layout, back to front: each { at: angle (or none), shape, cut: lace carved out of it,
// lines: drawn over it }. The silhouette is the whole outline. hy: where the hanging hole goes.
function layout(style, R, lw, more) {
  const E = [], add = (shape, cut, lines, at = 0) => E.push({ at, shape, cut, lines });
  const ring = (n, f, a0) => each(n, a => f(a), a0);
  let sil, hy = R - 3.6, extra = null;
  if (style === 'star') {
    sil = c => { each(8, a => { c.save(); c.rotate(a); petal(c, 0, R, 0.345 * R); c.fill(); c.restore(); }); disc(c, 0.3 * R); c.fill(); };
    ring(8, a => add(c => petal(c, 0.1 * R, 0.985 * R, 0.34 * R), c => {
      c.save(); petal(c, 0.16 * R, 0.9 * R, 0.27 * R); c.clip(); c.lineWidth = lw * 0.8; c.beginPath();
      for (let y = 0.26; y < 0.9; y += 0.075) { c.moveTo(-0.3 * R, y * R); c.lineTo(0, (y + 0.07) * R); c.lineTo(0.3 * R, y * R); }
      c.stroke(); c.restore(); petal(c, 0.46 * R, 0.62 * R, 0.07 * R); c.fill();
    }, c => { petal(c, 0.14 * R, 0.9 * R, 0.28 * R); c.stroke(); }, a));
    add(c => disc(c, 0.5 * R), c => { c.save(); disc(c, 0.5 * R); c.clip(); scales(c, 0.5 * R, 0.07 * R, lw * 0.5); c.restore(); });
    ring(8, a => add(c => petal(c, 0.05 * R, 0.66 * R, 0.23 * R), c => veins(c, 0.06 * R, 0.62 * R, 0.22 * R, lw * 0.7), c => veins(c, 0.08 * R, 0.6 * R, 0.2 * R, lw * 0.4), a), Math.PI / 8);
    add(c => disc(c, 0.17 * R), c => { each(8, a => { disc(c, 0.022 * R, Math.cos(a) * 0.1 * R, Math.sin(a) * 0.1 * R); c.fill(); }); disc(c, 0.03 * R); c.fill(); });
    hy = R - 5.2; extra = { n: 8, r0: 0.42, r1: 0.9, w: 0.1, a0: 0 };
  } else if (style === 'flower') {
    const RL = 0.79 * R, rl = 0.21 * R;
    sil = c => { disc(c, 0.8 * R); c.fill(); each(12, a => { disc(c, rl, Math.cos(a) * RL, Math.sin(a) * RL); c.fill(); }); };
    ring(12, a => add(c => disc(c, rl * 0.96, 0, RL), c => { disc(c, rl * 0.5, 0, RL); c.fill(); }, c => { disc(c, rl * 0.72, 0, RL); c.stroke(); }, a), -Math.PI / 2);
    add(c => disc(c, 0.66 * R), c => { c.save(); disc(c, 0.66 * R); c.clip(); scales(c, 0.66 * R, 0.08 * R, lw * 0.5); c.restore(); });
    ring(12, a => add(c => petal(c, 0.1 * R, 0.6 * R, 0.2 * R), c => veins(c, 0.12 * R, 0.56 * R, 0.18 * R, lw * 0.6), null, a), Math.PI / 12);
    add(c => disc(c, 0.14 * R), null, c => { disc(c, 0.07 * R); c.stroke(); });
    hy = R - 3.4;
  } else if (style === 'khatam') {
    const sq = (c, s, a) => { c.save(); c.rotate(a); c.beginPath(); c.rect(-s, -s, 2 * s, 2 * s); c.restore(); };
    sil = c => { sq(c, 0.71 * R, 0); c.fill(); sq(c, 0.71 * R, Math.PI / 4); c.fill(); disc(c, 0.74 * R); c.fill(); };
    for (const a of [0, Math.PI / 4]) add(c => sq(c, 0.69 * R, a), c => { sq(c, 0.6 * R, a); c.fill(); }, null);
    add(() => {}, null, c => { for (const a of [0, Math.PI / 4]) { c.lineWidth = lw; sq(c, 0.69 * R, a); c.stroke(); c.lineWidth = lw * 0.7; sq(c, 0.62 * R, a); c.stroke(); } });
    add(c => disc(c, 0.56 * R), c => { c.save(); disc(c, 0.56 * R); c.clip(); scales(c, 0.56 * R, 0.075 * R, lw * 0.5); c.restore(); }, c => { disc(c, 0.56 * R); c.stroke(); });
    ring(8, a => add(c => petal(c, 0.08 * R, 0.52 * R, 0.24 * R), c => veins(c, 0.1 * R, 0.48 * R, 0.22 * R, lw * 0.6), null, a), Math.PI / 8);
    add(c => disc(c, 0.13 * R), null, c => { disc(c, 0.065 * R); c.stroke(); });
    hy = R - 5.5;
  } else if (style === 'hex') {
    const RL = 0.64 * R, rl = 0.36 * R, A0 = Math.PI / 2;
    sil = c => { each(6, a => { disc(c, rl, Math.cos(A0 + a) * RL, Math.sin(A0 + a) * RL); c.fill(); }); disc(c, 0.7 * R); c.fill(); };
    each(6, a => {
      const x = Math.cos(A0 + a) * RL, y = Math.sin(A0 + a) * RL;
      add(c => disc(c, rl * 0.97, x, y), c => {
        c.save(); disc(c, rl * 0.97, x, y); c.clip(); c.lineWidth = lw * 0.8;
        for (const f of [0.8, 0.56]) { disc(c, rl * f, x, y); c.stroke(); }
        c.lineWidth = lw * 0.7; c.beginPath();
        each(8, t => { c.moveTo(x + Math.cos(t) * rl * 0.3, y + Math.sin(t) * rl * 0.3); c.lineTo(x + Math.cos(t) * rl * 0.44, y + Math.sin(t) * rl * 0.44); });
        c.stroke(); c.restore();
      }, c => { disc(c, rl * 0.97, x, y); c.stroke(); });
    });
    add(c => disc(c, 0.72 * R), c => { c.save(); disc(c, 0.72 * R); c.clip(); scales(c, 0.72 * R, 0.09 * R, lw * 0.55); c.restore(); });
    ring(6, a => add(c => petal(c, 0.08 * R, 0.8 * R, 0.43 * R), c => veins(c, 0.1 * R, 0.74 * R, 0.42 * R, lw * 0.75), null, a), Math.PI / 6);
    ring(6, a => add(c => petal(c, 0.06 * R, 0.6 * R, 0.3 * R), c => veins(c, 0.08 * R, 0.54 * R, 0.3 * R, lw * 0.7), null, a), 0);
    add(c => disc(c, 0.15 * R), null, c => { disc(c, 0.08 * R); c.stroke(); });
    hy = R - 4.2; extra = { n: 6, r0: 0.7, r1: 0.9, w: 0.12, a0: -Math.PI / 2 };
  } else {                                            // round
    sil = c => { disc(c, R); c.fill(); };
    ring(16, a => add(c => petal(c, 0.64 * R, 0.9 * R, 0.3 * R), c => {
      c.lineWidth = lw * 0.5;
      for (const f of [0.73, 0.46]) { petal(c, 0.64 * R + 0.26 * R * (1 - f) * 0.3, 0.9 * R - 0.26 * R * (1 - f) * 0.42, 0.3 * R * f); c.stroke(); }
      c.lineWidth = lw * 0.62; spiral(c, 0, 0.77 * R, 0.05 * R, 2.2);
      c.beginPath(); c.moveTo(0, 0.82 * R); c.lineTo(0, 0.87 * R); c.stroke();
    }, null, a));
    add(() => {}, null, c => { c.lineWidth = lw * 1.2; disc(c, 0.945 * R); c.stroke(); c.lineWidth = lw * 0.7; disc(c, 0.915 * R); c.stroke(); });
    // a ring of fine spokes, then the scales, eight leaves and a dotted middle
    add(c => disc(c, 0.62 * R), c => {
      disc(c, 0.44 * R); c.fill();
      c.lineWidth = lw * 0.8; c.beginPath();
      each(48, a => { c.moveTo(Math.cos(a) * 0.47 * R, Math.sin(a) * 0.47 * R); c.lineTo(Math.cos(a) * 0.595 * R, Math.sin(a) * 0.595 * R); });
      c.stroke();
    }, c => { disc(c, 0.44 * R); c.stroke(); });
    add(c => disc(c, 0.44 * R), c => { c.save(); disc(c, 0.44 * R); c.clip(); scales(c, 0.44 * R, 0.075 * R, lw * 0.5); c.restore(); }, null);
    ring(8, a => add(c => petal(c, 0.08 * R, 0.44 * R, 0.33 * R), c => { petal(c, 0.14 * R, 0.37 * R, 0.15 * R); c.fill(); }, c => veins(c, 0.1 * R, 0.4 * R, 0.3 * R, lw * 0.55), a));
    add(c => disc(c, 0.12 * R), c => each(8, a => { disc(c, 0.02 * R, Math.cos(a) * 0.075 * R, Math.sin(a) * 0.075 * R); c.fill(); }));
    extra = { n: 16, r0: 0.66, r1: 0.9, w: 0.085, a0: 0, beads: true };
  }
  // more ornament: small veined leaves between the main ones, and (round, most) a ring of beads by the rim
  if (more >= 1 && extra) {
    const { n, r0, r1, w, a0 } = extra, ph = Math.PI / n;
    ring(n, a => add(c => petal(c, r0 * R, r1 * R, w * R), c => { petal(c, (r0 + 0.05) * R, (r1 - 0.05) * R, w * 0.5 * R); c.fill(); },
      c => veins(c, (r0 + 0.03) * R, (r1 - 0.03) * R, w * R * 0.9, lw * 0.5), a), a0 + ph);
    if (more >= 2 && extra.beads) ring(2 * n, a => add(c => petal(c, 0.915 * R, 0.975 * R, 0.03 * R), c => { petal(c, 0.925 * R, 0.965 * R, 0.012 * R); c.fill(); }, null, a), ph / 2);
  }
  return { E, sil, hy };
}

// Only the piece joined to the middle (or else the largest piece) of a field: nothing loose prints on its own.
function joined(S, a) {
  const { W, H, k } = a.g, n = W * H, seen = new Uint8Array(n), keep = new Uint8Array(n);
  const mid = Math.floor(H / 2) * W + Math.floor(W / 2);
  let best = null;
  for (let s = -1; s < n; s++) {
    const start = s < 0 ? mid : s;
    if (a.f[start] <= 0 || seen[start]) continue;
    const list = [start]; seen[start] = 1;
    for (let q = 0; q < list.length; q++) {
      const i = list[q], x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < n && !seen[j] && a.f[j] > 0) { seen[j] = 1; list.push(j); }
    }
    if (!best || list.length > best.length) best = list;
    if (s < 0) break;
  }
  if (!best) return a;
  for (const i of best) keep[i] = 1;
  return S.redist({ g: a.g, f: a.f.map((v, i) => (keep[i] || v <= 0 ? v : -1 / k)) });
}

export const ornament = {
  nameKey: 'name',
  tabs: [
    tab('التصميم', 'Design',
      sel('use', 'الاستخدام', 'Use', 'hang', [['hang', 'تعليق / ميدالية', 'Hanging / keyring'], ['favour', 'توزيعات (صغيرة 50 مم بحلقة، للكميات)', 'Favours (small, 50 mm with a hole, for many)'], ['coaster', 'تحت الكوب (قاعدة أكواب مسطحة)', 'Coaster (flat)']]),
      sel('style', 'الشكل', 'Shape', 'round', [['round', 'دائرية', 'Round'], ['star', 'نجمة زهرة', 'Flower star'], ['hex', 'سداسية بالأوراق', 'Six lobes with leaves'], ['flower', 'وردة مسننة (12 فص)', 'Scalloped flower (12 lobes)'], ['khatam', 'نجمة ثمانية', 'Eight-point star']]),
      txt('name', 'الاسم', 'Name', 'ريم', 14),
      sel('density', 'كثافة الزخارف', 'Ornament', '2', [['0', 'عادية', 'Normal'], ['1', 'زخارف إضافية', 'Extra ornament'], ['2', 'زخارف كثيرة (الأكثر)', 'Most ornament']]),
      font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'lalezar', 'rakkas', 'marhey', 'baloobh', 'fredoka']),
      rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 110),
      rng('D', 'القطر (مم)', 'Diameter (mm)', 90, 60, 160),
      chk('hole', 'فتحة تعليق', 'Hanging hole', true)),
    tab('السماكات', 'Thicknesses',
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('lw', 'سماكة الخطوط (مم)', 'Line width (mm)', 1.3, 0.8, 2.4, 0.1),
      rng('gap', 'الفراغ حول الاسم (مم)', 'Clear space round the name (mm)', 0.8, 0, 2, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#6b3fa0'), col('c2', 'الزخرفة الفاتحة', 'Light lace', '#f0c9da'),
      col('c3', 'الخطوط', 'Lines', '#6b3fa0'), col('c4', 'الاسم', 'Name', '#fff4e4')),
  ],
  async build(p, S) {
    const text = (p.name || '').trim() || 'اسم';
    await S.loadFont(p.font, text);
    const favour = p.use === 'favour', cup = p.use === 'coaster';
    const D = favour ? Math.min(p.D, 55) : p.D, R = D / 2, T = favour ? Math.min(p.bt, 2.2) : p.bt, lw = favour ? Math.min(p.lw, 1.1) : p.lw;
    const g = S.grid({ x0: -R - 3, y0: -R - 3, x1: R + 3, y1: R + 3 }, 1500, 10);
    const { E, sil, hy } = layout(p.style, R, lw, favour ? 0 : +p.density);
    const run = (c, e, fn) => { c.save(); c.rotate(e.at); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; fn(c); c.restore(); };
    // lace: each piece filled and its windows carved; lines: under each piece cleared, then its outline and details
    const LA = S.draw(g, c => E.forEach(e => run(c, e, q => {
      e.shape(q); q.fill();
      if (e.cut) { q.globalCompositeOperation = 'destination-out'; e.cut(q); }
    })));
    const LI = S.draw(g, c => E.forEach(e => run(c, e, q => {
      q.globalCompositeOperation = 'destination-out'; e.shape(q); q.fill();
      q.globalCompositeOperation = 'source-over'; q.lineWidth = lw; e.shape(q); q.stroke();
      if (e.lines) e.lines(q);
    })));
    const SIL = S.draw(g, c => { c.fillStyle = '#fff'; sil(c); });
    // the name in the middle, sized by its ink to fit 1.42 R × 1.05 R (at 100 %), with a 0.5 mm pen
    const t1 = S.textItem(text, p.font, { height: 10 }), sz = p.ns / 100;
    const NT = S.textItem(text, p.font, { height: Math.min(1.05 * R * sz, 1.42 * R * sz * t1.h / t1.w) });
    const NM = S.draw(g, c => NT.draw(c, 0, 0, 0.5));
    const hole = (p.hole || favour) && !cup;
    const HO = S.circle(g, 0, hy, 1.9), BO = S.circle(g, 0, hy, 3.2);
    // the base: the outline and every lace piece, only what joins the middle
    let base = joined(S, S.union(SIL, LA, ...(hole ? [BO] : [])));
    const rim = S.subtract(base, S.offset(base, -lw * 1.3)), gapF = S.offset(NM, p.gap);
    let lines = S.subtract(S.union(LI, rim, ...(hole ? [BO] : [])), S.union(gapF, NM));
    let lace = S.subtract(LA, S.union(LI, gapF, NM, lines));
    lace = S.intersect(lace, S.offset(base, -0.25)); lines = S.intersect(lines, base);
    lace = S.offset(S.redist(S.offset(lace, -0.1)), 0.1);      // no lace sliver thinner than 0.2 mm (none prints)
    let name = S.intersect(NM, base);
    if (hole) { base = S.subtract(base, HO); lace = S.subtract(lace, HO); lines = S.subtract(lines, HO); name = S.subtract(name, HO); }
    return [
      part('القاعدة', 'base', p.c1, S.extrude(base, 0, T, p.foot)),
      part('الزخرفة الفاتحة', 'lace', p.c2, S.extrude(lace, T - SEAM, T + 1)),
      part('الخطوط البارزة', 'lines', p.c3, S.extrude(lines, T - SEAM, T + 2)),
      part('الاسم', 'name', p.c4, S.extrude(name, T - SEAM, T + (cup ? 2 : 3.2))),
    ].filter(Boolean);
  },
};
