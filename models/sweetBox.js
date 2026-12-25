import { SEAM, col, fieldBox, font, part, rng, sel, tab, txt } from './shared.js';


// «علبة على شكل حلوى»: a wrapped sweet as an open bowl, in one piece: a hollow body (a rounded square in
// section) with soft wrinkles, an opening on top with a full-thickness lip, pleats gathering into
// closed necks, and ruffled wrapper ends that stand on the table. The name is a piece of its own,
// either set in a recess on the front or a tag with a loop to tie on the neck.
// The surface is our own field, meshed whole (no layers, nothing loose).
const PD = 1.6, PC = 0.3;                            // the name's recess: depth, clearance round the piece
const clamp = v => Math.min(1, Math.max(0, v)), smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };

export const sweetBox = {
  nameKey: 'name',
  tabs: [
    tab('المقاس', 'Size',
      rng('L', 'طول الجسم (مم)', 'Body length (mm)', 90, 50, 150),
      rng('Wd', 'عرض الجسم (مم)', 'Body width (mm)', 86, 40, 110),
      rng('H', 'ارتفاع الجسم (مم)', 'Body height (mm)', 78, 35, 100),
      rng('endR', 'نصف قطر أطراف التغليف (مم)', 'Wrapper end radius (mm)', 42, 22, 55),
      rng('wall', 'سماكة الجدار (مم)', 'Wall (mm)', 1.6, 1.6, 4, 0.1)),
    tab('الشكل', 'Shape',
      rng('wrinkle', 'عمق التجاعيد (مم)', 'Wrinkle depth (mm)', 2.6, 0, 3, 0.1),
      rng('wave', 'تموّج الحافة (مم)', 'Rim wave (mm)', 0, 0, 4, 0.1),
      rng('seed', 'شكل التجاعيد (رقم)', 'Wrinkle pattern (number)', 3, 1, 30)),
    tab('الاسم', 'Name',
      sel('place', 'مكان الاسم', 'Where the name goes', 'side', [['tag', 'ميدالية اسم تنربط بحبل', 'A name tag tied on with a string'],
        ['side', 'اسم بنفس الأسلوب ينلصق على جنب الحلاوة', 'A name piece set in a recess on the side'], ['none', 'بدون', 'None']]),
      { ...txt('name', 'الاسم', 'Name', 'غيث', 20), when: p => p.place !== 'none' },
      { ...font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'reemkufi', 'kufi9', 'ruqaa', 'cairo', 'changa', 'amiri', 'katibeh', 'rakkas', 'marhey', 'lemonada',
        'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous']), when: p => p.place !== 'none' },
      { ...rng('tagW', 'عرض ميدالية الاسم (مم)', 'Name tag width (mm)', 120, 60, 180), when: p => p.place !== 'none' }),
    tab('اللون', 'Colour', col('c2', 'لون الاسم', 'Name', '#ffffff'), col('c3', 'لون الميدالية', 'Name piece', '#f2c200'), col('c1', 'اللون', 'Sweet', '#e0284f')),
  ],
  async build(p, S) {
    const Lb = p.L / 2, b = p.Wd / 2, a = p.H / 2 / 0.92, t = p.wall, A = p.wrinkle, seed = p.seed;
    const z0 = a * 0.84, Tl = Math.min(z0 * 0.92, 25), nk = 9, nl = 5, sN = nk / a, ph = [seed * 1.7, seed * 2.9, seed * 0.6];
    // the section's scale along the sweet: the body, a smooth taper, the neck, then closed in 4 mm
    const sOf = X => (X <= Lb ? 1 : X <= Lb + Tl ? 1 + (sN - 1) * smooth((X - Lb) / Tl) : X <= Lb + Tl + nl ? sN : Math.max(0, sN * (1 - (X - Lb - Tl - nl) / 4)));
    // the wrapper ends: a sheet flaring out from the neck, seven soft waves round it
    const xN = Lb + Tl + nl * 0.45, r0 = nk * 0.6, Rf = Math.max(p.endR, z0 / 0.88 + 2), Ar = 3.2;
    const Re = th => Rf * (1 + 0.1 * Math.sin(7 * th + 1 + seed) + 0.04 * Math.sin(3 * th + 0.7 * seed));
    // the opening: about ±44° round the top, closing in a round end just past the body
    const Xo = Lb + 2, alpha = (x, X) => (X >= Xo ? -1 : (0.76 + 0.03 * Math.cos(X * 2 * Math.PI / 30 + ph[2]) + p.wave / a * Math.sin(x * 2 * Math.PI / 26 + ph[1]))
      * Math.cbrt(Math.max(0, 1 - (X / Xo) ** 3)));

    // ---- the name: the letters, and round them a plate (3.4 mm out, rounded)
    const text = (p.name || '').trim(), side = text && p.place === 'side', out = [];
    let NB = null, piece = null;
    if (text && p.place !== 'none') {
      await S.loadFont(p.font, text);
      const W = side ? Math.min(p.tagW, 2 * Lb - 14) : p.tagW, Hh = side ? Math.min(W * 0.42, a * 1.05) : W * 0.42;
      // the font size is the box's height, or less to keep within its width; a 0.5 mm pen;
      // drawn 0.3 of the height below the middle
      const t1 = S.textItem(text, p.font, { k: 1 }), NT = S.textItem(text, p.font, { k: Math.min(Hh / 100, W / Math.max(t1.adv, 1e-3)) });
      const g = S.grid({ x0: -W / 2 - 14, y0: -Hh - 12, x1: W / 2 + 22, y1: Hh / 2 + 12 }, 1100, 10);
      const N = S.draw(g, c => NT.draw(c, 0, -0.3 * Hh, 0.5, true));
      let B = S.close(S.offset(N, 3.4), 5);
      const bx = fieldBox(B);
      if (!side) {                                    // a loop past its right end, for a ribbon
        let lo = Infinity, hi = -Infinity;
        for (let y = bx.y0; y <= bx.y1; y += 0.1) if (S.sample(B, bx.x1 - 0.3, y) > 0) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
        const cx = bx.x1 + 2.4, cy = Number.isFinite(lo) ? (lo + hi) / 2 : 0;
        B = S.subtract(S.union(B, S.circle(g, cx, cy, 6.5)), S.circle(g, cx, cy, 3.2));
      }
      NB = { f: S.offset(B, PC), cx: (bx.x0 + bx.x1) / 2, cy: (bx.y0 + bx.y1) / 2 };
      piece = { plate: S.extrude(B, 0, 3, p.foot), letters: S.extrude(N, 3 - SEAM, 4.6), box: fieldBox(B), Hh };
    }
    const zc = z0 + a * 0.12;                        // the recess's middle, on the front wall

    // ---- the field: the sweet's wall, its floor and the wrapper ends; positive inside
    const RX = Math.max(b, a) + 2 * A + 2, Rmax = Rf * 1.15 + 1, Xend = Math.max(Lb + Tl + nl + 4, xN + 17 + Ar + 3);
    const x1 = Xend + 2, y1 = Math.max(RX, Rmax) + 1, z1 = Math.max(z0 + RX, z0 + Rmax) + 1;
    const v = Math.max(0.55, Math.cbrt(2 * x1 * 2 * y1 * z1 / 2.2e6)), nx = Math.ceil(2 * x1 / v) + 1, ny = Math.ceil(2 * y1 / v) + 1, nz = Math.ceil(z1 / v) + 2;
    // (the lowest layer lies under the table: negative there, so the cut falls exactly on z = 0)
    const xs = Float64Array.from({ length: nx }, (_, i) => -x1 + i * v), ys = Float64Array.from({ length: ny }, (_, j) => -y1 + j * v), zOf = k => -v / 2 + k * v;
    const colAt = x => {                             // what depends on x alone (p, m: the same a step to either side, once asked for)
      const X = Math.abs(x), s = sOf(X);
      return { x, X, s, n: 2 + 2 * clamp((s - sN) / (1 - sN)), tap: smooth((X - Lb) / Tl), al: alpha(x, X), end: X > xN - 6, p: null, m: null };
    };
    const cols = Array.from(xs, colAt);
    const colOf = x => {                             // kept for the grid's columns, where most points lie
      const i = Math.round((x + x1) / v);
      return i >= 0 && i < nx && xs[i] === x ? cols[i] : colAt(x);
    };
    // the outer surface's distance from the axis at x, round the angle th (cos c, sin sn); zz: the point's height on the axis
    const Rof = (x, q, th, c, sn, zz) => {
      const Rs = q.s * Math.pow(Math.pow(Math.abs(c) / b, q.n) + Math.pow(Math.abs(sn) / a, q.n), -1 / q.n), zr = sn * Rs;
      let env = clamp((zr + z0 - 5) / 10), dent = 0;
      if (NB && c < 0) {
        const pf = recess(x, zz);
        env *= clamp((-pf - 3) / 6); dent = PD * smooth(pf / 0.9 + 0.5) * Math.min(1, -c * 3);
      }
      const d = A * env * (0.7 * Math.sin(0.31 * zr + 0.05 * x + ph[0]) + 0.5 * Math.sin(0.2 * zr - 0.045 * x + ph[1]) + 0.4 * Math.sin(0.11 * x + 2 * th + ph[2])) * (1 - 0.6 * q.tap)
        + q.tap * (1 - 0.35 * q.tap) * A * 2.2 * Math.sin(11 * th + ph[0]) * q.s;
      return Rs + d - dent;
    };
    // the recess's field at (x, zz); the last few kept, as one point asks for the same ones again
    const rk = new Float64Array(8), rv = new Float64Array(4);
    let rn = 0;
    const recess = (x, zz) => {
      for (let i = 0; i < 4; i++) if (rk[2 * i] === x && rk[2 * i + 1] === zz) return rv[i];
      const i = rn++ & 3, f = S.value(NB.f, x + NB.cx, zz - (zc - z0) + NB.cy, -9);
      rk[2 * i] = x; rk[2 * i + 1] = zz; rv[i] = f;
      return f;
    };
    // the field at a point (q: its x's column, when known): min(max(wall ∧ opening, ends), z).
    // sign: only whether it is positive is wanted (iso, given the field itself to place the points, uses
    // no more of the grid's values or its own), so a part that settles that ends it early; and the wall's
    // slope only scales fo down, which can change that only where fo >= t above the floor, so elsewhere
    // it is not worked out. The surface comes out the same, point for point
    const field = (x, y, z, q = colOf(x), sign = false) => {
      if (sign && z <= 0) return z;                 // under the table
      const zz = z - z0, r = Math.hypot(y, zz), th = Math.atan2(zz, y), c = r > 1e-9 ? y / r : 1, sn = r > 1e-9 ? zz / r : 0;
      let fe = -Infinity;
      if (q.end && r < Rmax) {                       // the wrapper ends
        const e = Re(th), w = clamp((r - r0) / (e - r0)), Xm = xN + 17 * w ** 1.2 + Ar * w ** 1.5 * Math.sin(7 * th + 0.7 * Math.sin(3 * th + seed));
        const hw = 1.9 + 0.9 * Math.max(0, 1 - 1.6 * w), slope = 20 / (e - r0);
        fe = Math.min((hw - Math.abs(q.X - Xm)) / Math.sqrt(1 + slope * slope), e - r);
        if (sign && fe > 0) return z;
      }
      let f = -1;
      if (q.s > 0 && r < (q.s * Math.max(a, b) + 3 * A) * 1.5 + 2) {
        const fa = q.al > 0 ? (Math.abs(Math.atan2(-c, sn)) - q.al) * r : Infinity;   // the opening
        if (sign && fa <= 0) return fa;
        const R = Rof(x, q, th, c, sn, zz);
        let fo = R - r;
        if (Math.abs(fo) < t + 2 && (!sign || (fo >= t && z >= t))) {
          // near the wall: its distance measured square to the surface, so the wall is t thick on the taper and the pleats too
          const h = 0.25, e = 0.02, dx = (Rof(x + h, q.p ??= colAt(x + h), th, c, sn, zz) - Rof(x - h, q.m ??= colAt(x - h), th, c, sn, zz)) / (2 * h);
          const dt = (Rof(x, q, th + e, Math.cos(th + e), Math.sin(th + e), zz) - Rof(x, q, th - e, Math.cos(th - e), Math.sin(th - e), zz)) / (2 * e) / Math.max(r, 1);
          fo /= Math.sqrt(1 + dx * dx + dt * dt);
        }
        f = Math.min(Math.max(Math.min(fo, t - fo), Math.min(fo, t - z)), fa);     // the wall, or the floor up to the wall's thickness
      }
      return Math.min(Math.max(f, fe), z);           // cut flat on the table
    };
    const layer = (k, F) => {
      const z = zOf(k);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        F[i + nx * j] = k === nz - 1 || j === 0 || j === ny - 1 || i === 0 || i === nx - 1 ? -1 : field(xs[i], ys[j], z, cols[i], true);
      }
    };
    // about a million triangles at the default size; the grid step stays under the wall's thickness, so no wall breaks
    const shell = S.iso(layer, nx, ny, nz, (i, j, k) => [xs[i], ys[j], zOf(k)], (x, y, z) => field(x, y, z, colOf(x), true));
    if (!shell) return [];
    shell.userData.smooth = true;                    // shaded as the soft surface it is
    const body = S.merge([shell]);
    out.push(part('الحلاوة', 'body', p.c1, body));
    if (piece) {
      // the name piece lies flat in front of the sweet, a little way off
      const dy = -(b + piece.Hh * 0.8 + 18);
      for (const g of [piece.plate, piece.letters]) g.translate(0, dy, 0);
      out.push(part(side ? 'قطعة الاسم' : 'ميدالية الاسم', 'tag', p.c3, piece.plate), part('الاسم', 'name', p.c2, piece.letters));
    }
    return out;
  },
};
