import { SEAM, chk, col, font, part, rng, tab, txt } from './shared.js';


// «ميدالية بمفاصل متحركة»: letter tiles joined by hinges that print already assembled (print in place).
export const hingeName = {
  nameKey: 'name',
  maxLen: 90,   // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself)
  tabs: [
    tab('الاسم', 'Name',
      { ...txt('name', 'الاسم (حروف إنجليزية أو أرقام، حتى 8)', 'Name (Latin letters or digits, up to 8)', 'SANAD', 8), chars: /[A-Za-z0-9]/ },
      font('font', 'الخط', 'Font', 'luckiest', ['luckiest', 'titan', 'chewy', 'lilita', 'bangers', 'fredoka']),
      rng('h', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 14.8, 12, 22, 0.2),
      chk('ring', 'حلقة مفاتيح', 'Keyring loop', true)),
    tab('الألوان', 'Colours', col('c1', 'وجه الحروف', 'Letter faces', '#f4f4f4'), col('c2', 'جسم الحروف', 'Letter bodies', '#d9442b')),
  ],
  // Sized and spaced: capitals `h` tall, letters thickened to 4.7 mm stems, the edges of
  // neighbours 1.2 mm apart at mid height (0.9 at least anywhere), 10 mm thick with a 1 mm face. The
  // joints are our own print-in-place hinge: a vertical pin on the right letter turns in a fork of the
  // left one (two plates, 0–3.2 and 6.4–9 mm), its own plate between them (3.6–6 mm), 0.4 mm clear all round.
  async build(p, S) {
    const chars = [...p.name.toUpperCase()].filter(ch => /[A-Z0-9]/.test(ch)).slice(0, 8);
    if (!chars.length) return [];
    await S.loadFont(p.font, chars.join('') + 'H');
    const h = Math.max(12, p.h), T = 10, GP = 1.2, R = 3, CL = 0.4, RP = 1.3, RC = R + CL;
    const k = h / S.textItem('H', p.font, { k: 1 }).h;
    // the stem of this font's H, so every letter can be thickened to 4.7 mm
    const H0 = S.textItem('H', p.font, { k }), gH = S.grid({ x0: -h, y0: -h, x1: h, y1: h });
    const stem = Math.min(...S.runs(S.draw(gH, c => H0.draw(c, 0, 0)), 0).map(([a, b]) => b - a));
    const pen = Math.max(0, 4.7 - stem);
    // each letter on its own: its left and right edge at every height
    const L = chars.map(ch => {
      const it = S.textItem(ch, p.font, { k }), g = S.grid({ x0: -h, y0: -h, x1: 2 * h, y1: h });
      const f = S.draw(g, c => it.draw(c, it.w / 2, -h / 2 + it.base, pen)), rows = [];
      for (let y = -h / 2 - 1; y <= h / 2 + 1; y += 0.25) { const r = S.runs(f, y); if (r.length) rows.push([y, r[0][0], r.at(-1)[1]]); }
      const band = rows.filter(([y]) => Math.abs(y) <= 2.9);
      return { it, rows, l: Math.min(...rows.map(r => r[1])), r: Math.max(...rows.map(r => r[2])),
        lb: band.length ? Math.max(...band.map(r => r[1])) : 0, eb: band.length ? Math.min(...band.map(r => r[2])) : 0 };
    });
    // placement, and a pin between every two letters (pins at least 6.8 mm apart so their plates never meet)
    L[0].o = 0;
    const pins = [];
    for (let i = 1; i < L.length; i++) {
      const A = L[i - 1], B = L[i];
      const pin = Math.max(A.o + A.eb + GP / 2, pins.length ? pins.at(-1) + 2 * R + 2 * CL : -Infinity);
      let o = pin + GP / 2 - B.lb;
      for (const [y, , ra] of A.rows) {
        const rb = B.rows.find(q => Math.abs(q[0] - y) < 0.01);
        if (rb) o = Math.max(o, A.o + ra + 0.9 - rb[1]);
      }
      B.o = o; pins.push(pin);
    }
    const x0 = Math.min(...L.map(q => q.o + q.l)), x1 = Math.max(...L.map(q => q.o + q.r)), off = -(x0 + x1) / 2;
    L.forEach(q => { q.o += off; }); pins.forEach((v, i) => { pins[i] = v + off; });
    const ringX = L[0].o + L[0].l - 3.4;
    const g = S.grid({ x0: x0 + off - (p.ring ? 9 : 2), y0: -h / 2 - 3, x1: x1 + off + 2, y1: h / 2 + 3 });
    const disk = (x, r) => S.circle(g, x, 0, r);
    const glyph = L.map((q, i) => {
      let f = S.draw(g, c => q.it.draw(c, q.o + q.it.w / 2, -h / 2 + q.it.base, pen));
      if (i === 0 && p.ring) f = S.subtract(S.union(f, disk(ringX, 4.4), S.draw(g, c => c.fillRect(ringX, -3, L[0].o + L[0].l + 1 - ringX, 6))), disk(ringX, 2.1));
      return f;
    });
    // bands of height: the fork plates, the gaps, the turning plate, up to the face
    const Z = [0, 3.2, 3.6, 6.0, 6.4, 8.6, 9];
    const fork = z => z < 3.2 || z >= 6.4, plate = z => z >= 3.6 && z < 6.0, pinUp = z => z < 8.6;
    const material = (i, z) => {
      let f = glyph[i];
      const left = i > 0 ? pins[i - 1] : null, right = i < L.length - 1 ? pins[i] : null;
      if (right != null && !fork(z)) f = S.subtract(f, disk(right, RC));       // over and under the next letter's plate
      if (left != null && !plate(z)) f = S.subtract(f, disk(left, RC));        // round the last letter's fork
      if (right != null && fork(z)) f = S.subtract(S.union(f, disk(right, R)), disk(right, RP + CL));
      if (left != null && plate(z)) f = S.union(f, disk(left, R));
      if (left != null && pinUp(z)) f = S.union(f, disk(left, RP));
      return f;
    };
    const bodies = [];
    for (let b = 0; b < Z.length - 1; b++) {
      const f = L.map((_, i) => material(i, Z[b])).reduce((a, c) => S.union(a, c));
      bodies.push(S.extrude(f, b ? Z[b] - SEAM : 0, Z[b + 1], b ? 0 : p.foot ?? 0));
    }
    const face = L.map((_, i) => (i > 0 ? S.subtract(glyph[i], disk(pins[i - 1], RC)) : glyph[i])).reduce((a, c) => S.union(a, c));
    return [
      part('جسم الحروف', 'bodies', p.c2, S.merge(bodies)),
      part('وجه الحروف', 'faces', p.c1, S.extrude(face, T - 1 - SEAM, T)),
    ];
  },
};
