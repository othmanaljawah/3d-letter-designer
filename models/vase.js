import { col, part, rng, sel, tab } from './shared.js';

const VASE_PRESETS = {
  ribbed: { type: 'hollow', profile: 'bottle', surf: 'soft', ribs: 36, depth: 2.2, twist: 0, H: 160, Dm: 100, neck: 'medium' },
  twisted: { type: 'hollow', profile: 'bulb', surf: 'sharp', ribs: 24, depth: 2.6, twist: 120, H: 170, Dm: 110 },
  waves: { type: 'hollow', profile: 'cylinder', surf: 'waves', ribs: 18, depth: 3, twist: 0, H: 150, Dm: 90 },
  gem: { type: 'hollow', profile: 'gem', surf: 'facets', ribs: 10, depth: 3, twist: 36, H: 170, Dm: 110 },
  pen: { type: 'hold', profile: 'cylinder', surf: 'soft', ribs: 30, depth: 1.8, twist: 0, H: 100, Dm: 80, wall: 2 },
  planter: { type: 'hold', profile: 'taper', surf: 'waves', ribs: 14, depth: 2.4, twist: 40, H: 110, Dm: 120, wall: 2.4 },
  candle: { type: 'tealight', profile: 'cylinder', surf: 'soft', ribs: 24, depth: 2, twist: 0, H: 45, Dm: 70 },
};

// «مزهرية بنقشك»: a turned vase with a pattern on its surface; hollow, or solid for spiral-vase printing.
export const vase = {
  tabs: [
    tab('النوع والشكل', 'Type & shape',
      { k: 'preset', type: 'sel', label: ['تصميم جاهز (اختر وعدّل عليه)', 'Ready-made (pick one, then adjust)'], def: 'ribbed', presets: VASE_PRESETS,
        opts: [['ribbed', 'مزهرية بضلوع', 'Ribbed vase'], ['twisted', 'منفوخة ملتوية', 'Twisted bulb'], ['waves', 'أسطوانة أمواج', 'Wavy cylinder'], ['gem', 'ماسة بأوجه', 'Faceted gem'],
          ['pen', 'حامل أقلام', 'Pen holder'], ['planter', 'أصيص زرع', 'Planter'], ['candle', 'حامل شمعة', 'Candle holder'], ['custom', 'بدون — أعدّل بنفسي', 'None — my own settings']] },
      sel('type', 'النوع', 'Type', 'hollow', [['hollow', 'مزهرية مجوفة مفتوحة من فوق', 'Hollow vase, open on top'], ['solid', 'مزهرية مصمتة (لطباعة الحلزون vase mode)', 'Solid vase (for spiral vase mode)'], ['hold', 'حامل أقلام / أصيص (أرضية أسمك)', 'Pen holder / planter (thicker floor)'], ['tealight', 'حامل شمعة صغيرة (تجويف 40 مم بعمق 17 مم)', 'Tea-light holder (40 mm pocket, 17 mm deep)']]),
      sel('profile', 'الشكل', 'Profile', 'bottle', [['bottle', 'زجاجة', 'Bottle'], ['bulb', 'منتفخة', 'Bulb'], ['cylinder', 'أسطوانة', 'Cylinder'], ['taper', 'تضيق للأعلى', 'Taper'], ['flare', 'تتسع للأعلى', 'Flare'], ['gem', 'جوهرة', 'Gem']]),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 160, 30, 250, 5),
      rng('Dm', 'القطر (مم)', 'Diameter (mm)', 100, 40, 160, 2),
      sel('neck', 'الفوهة', 'Neck', 'medium', [['narrow', 'ضيقة', 'Narrow'], ['medium', 'متوسطة', 'Medium'], ['wide', 'واسعة', 'Wide']]),
      rng('bulge', 'مكان الانتفاخ (تحت ← فوق)', 'Bulge position (bottom ← top)', 0.5, 0.25, 0.75, 0.01),
      rng('lip', 'فتحة الفم للخارج', 'Mouth flares out by', 0, 0, 0.4, 0.01)),
    tab('النقشة', 'Pattern',
      sel('surf', 'السطح', 'Surface', 'soft', [['soft', 'ضلوع ناعمة', 'Soft ribs'], ['sharp', 'ضلوع حادة', 'Sharp ribs'], ['waves', 'أمواج', 'Waves'], ['dots', 'نقاط', 'Dots'], ['facets', 'أوجه', 'Facets'], ['smooth', 'أملس', 'Smooth']]),
      rng('ribs', 'عدد الضلوع', 'Ribs', 36, 6, 90),
      rng('depth', 'عمق النقشة (مم)', 'Pattern depth (mm)', 2.2, 0, 5, 0.1),
      rng('twist', 'لفة النقشة (درجة)', 'Pattern twist (degrees)', 0, -360, 360, 5),
      { ...rng('wall', 'سماكة الجدار (مم)', 'Wall (mm)', 1.8, 1.2, 4, 0.2), when: p => p.type === 'hollow' || p.type === 'hold' },
      { ...rng('floor', 'سماكة الأرضية (مم)', 'Floor (mm)', 2.4, 1.2, 6, 0.2), when: p => p.type === 'hollow' || p.type === 'hold' }),
    tab('اللون', 'Colour', col('c1', 'اللون', 'Colour', '#e9e4d8')),
  ],
  // As the reference turns it: the outside is the profile less the pattern depth plus the pattern (so the
  // ribs' tops are the diameter); the inside is the plain profile a wall in (no pattern), from the floor
  // up; a tea-light holder is at most 45 mm, with a 40.4 mm pocket 17 mm deep.
  build(p, S) {
    const tl = p.type === 'tealight', H = tl ? Math.min(p.H, 45) : p.H, R = p.Dm / 2, nk = { narrow: 0.32, medium: 0.42, wide: 0.55 }[p.neck];
    const gb = Math.log(0.5) / Math.log(Math.min(0.8, Math.max(0.2, p.bulge)));
    const base = t => {
      switch (p.profile) {
        case 'cylinder': return 1;
        case 'taper': return 1 - 0.35 * t;
        case 'flare': return 0.62 + 0.38 * t * t;
        case 'bulb': return Math.max(nk, 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t / 0.85)));
        case 'gem': return 0.55 + 0.45 * (1 - Math.abs(t - 0.5) * 2) ** 0.8;
        default: {                                   // bottle: a round body, shoulders, a neck and a small lip
          if (t < 0.62) { const u = t / 0.62; return 0.72 + 0.28 * Math.sin(Math.PI * 0.5 * (0.25 + 0.75 * u)) * (1 - 0.15 * (u - 0.6) ** 2); }
          if (t < 0.86) { const u = (t - 0.62) / 0.24, e = u * u * (3 - 2 * u); return (1 - e) * 0.98 + e * nk; }
          const u = (t - 0.86) / 0.14; return nk * (1 + 0.18 * u * u);
        }
      }
    };
    // the bulge moved up or down, and the mouth flared out over the top 18%
    const prof = t0 => base(t0 ** gb) * (1 + p.lip * Math.max(0, (t0 - 0.82) / 0.18) ** 2);
    const n = p.ribs | 0, d = p.depth;
    const surf = (th, t) => {
      const a = th + p.twist * Math.PI / 180 * t, f = ((n * a / (2 * Math.PI)) % 1 + 1) % 1;
      switch (p.surf) {
        case 'soft': return d * (0.5 + 0.5 * Math.cos(n * a));
        case 'sharp': return d * (1 - Math.abs(f - 0.5) * 2);
        case 'waves': return d * (0.5 + 0.5 * Math.sin(n * a + Math.sin(t * Math.PI * 3) * 2.2));
        case 'dots': return d * Math.max(0, Math.cos(n * a)) * Math.max(0, Math.cos(t * Math.PI * n * 0.5));
        case 'facets': return -d * (f - 0.5) ** 2 * 4;
        default: return 0;
      }
    };
    const NT = 360, NZ = Math.max(60, Math.round(H / 1.2)), pos = [], idx = [];
    const ring = (z, rf) => { const s0 = pos.length / 3; for (let j = 0; j < NT; j++) { const th = j / NT * 2 * Math.PI, r = rf(th); pos.push(r * Math.cos(th), r * Math.sin(th), z); } return s0; };
    const J = j => (j + 1) % NT;
    const outer = Array.from({ length: NZ + 1 }, (_, k) => { const t = k / NZ; return ring(t * H, th => R * prof(t) + surf(th, t) - d); });
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NT; j++) {
      const a = outer[k] + j, b = outer[k] + J(j), c = outer[k + 1] + J(j), e = outer[k + 1] + j;
      idx.push(a, b, c, a, c, e);
    }
    const cap = (rs, z, up) => { const c = pos.length / 3; pos.push(0, 0, z); for (let j = 0; j < NT; j++) (up ? idx.push(c, rs + j, rs + J(j)) : idx.push(c, rs + J(j), rs + j)); };
    cap(outer[0], 0, false);
    if (p.type === 'solid') cap(outer[NZ], H, true);
    else {
      const fl = tl ? Math.max(2, H - 17) : p.floor;
      const inner = [];
      for (let k = 0; k <= NZ; k++) { const t = k / NZ, z = t * H; if (z >= fl) inner.push(ring(z, () => (tl ? 20.2 : Math.max(4, R * prof(t) - d - p.wall)))); }
      for (let q = 0; q < inner.length - 1; q++) for (let j = 0; j < NT; j++) idx.push(inner[q] + j, inner[q + 1] + j, inner[q + 1] + J(j), inner[q] + j, inner[q + 1] + J(j), inner[q] + J(j));
      const top = outer[NZ], it = inner.at(-1);
      for (let j = 0; j < NT; j++) idx.push(top + j, top + J(j), it + J(j), top + j, it + J(j), it + j);
      cap(inner[0], pos[inner[0] * 3 + 2], true);
    }
    return [part('المزهرية', 'vase', p.c1, S.mesh(pos, idx))];
  },
};
