import { col, part, rng, sel, tab } from './shared.js';

const VASE_PRESETS = {
  ribbed: { type: 'hollow', profile: 'bottle', surf: 'soft', ribs: 36, depth: 2.2, twist: 0, H: 160, Dm: 100, neck: 'medium' },
  twisted: { type: 'hollow', profile: 'bulb', surf: 'sharp', ribs: 24, depth: 2.5, twist: 180, H: 150, Dm: 100 },
  waves: { type: 'hollow', profile: 'cylinder', surf: 'waves', ribs: 12, depth: 3, twist: 0, H: 160, Dm: 90 },
  gem: { type: 'hollow', profile: 'gem', surf: 'facets', ribs: 10, depth: 0, twist: 60, H: 150, Dm: 110, neck: 'medium' },
  pen: { type: 'hold', profile: 'cylinder', surf: 'sharp', ribs: 30, depth: 1.5, twist: 0, H: 100, Dm: 70 },
  planter: { type: 'hold', profile: 'flare', surf: 'dots', ribs: 24, depth: 2, twist: 0, H: 110, Dm: 120 },
  candle: { type: 'tealight', profile: 'cylinder', surf: 'waves', ribs: 16, depth: 2, twist: 90, H: 60, Dm: 80 },
};

// «صمّم مزهريتك»: a turned vase with a pattern on its surface; hollow, or solid for spiral-vase printing.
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
  build(p, S) {
    const R = p.Dm / 2, H = p.H, b = p.bulge, neck = { narrow: 0.4, medium: 0.6, wide: 0.8 }[p.neck];
    const sm = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
    const prof = {
      bottle: t => (0.9 + 0.1 * sm(t / 0.1)) * (1 - (1 - neck) * sm((t - b - 0.1) / 0.25)),
      bulb: t => (t < b ? 0.72 + 0.28 * Math.sin(Math.PI / 2 * t / b) : neck + (1 - neck) * Math.cos(Math.PI / 2 * (t - b) / (1 - b))),
      cylinder: () => 1, taper: t => 1 - 0.4 * t, flare: t => 0.65 + 0.35 * t * t,
      gem: t => (t < b ? 0.6 + 0.4 * t / b : 1 - (1 - neck) * (t - b) / (1 - b)),
    }[p.profile];
    const n = p.ribs, dep = p.depth, rows = Math.max(2, Math.round(H / (2 * Math.PI * R / n)));
    const sides = Math.max(5, Math.min(24, n));
    const surf = (th, t) => {
      const a = th + p.twist * Math.PI / 180 * t, x = n * a / (2 * Math.PI);
      switch (p.surf) {
        case 'soft': return dep * 0.5 * (1 + Math.cos(n * a));
        case 'sharp': return dep * (1 - Math.abs(2 * (x - Math.floor(x)) - 1));
        case 'waves': return dep * 0.5 * (1 + Math.sin(n * a + 3 * Math.sin(2 * Math.PI * 2 * t)));
        case 'dots': return dep * Math.max(0, Math.cos(n * a) * Math.cos(Math.PI * rows * t));
        default: return 0;
      }
    };
    const facet = (th, t) => {
      if (p.surf !== 'facets') return 1;
      const a = th + p.twist * Math.PI / 180 * t, seg = 2 * Math.PI / sides, m = a - Math.floor(a / seg) * seg;
      return Math.cos(Math.PI / sides) / Math.cos(m - Math.PI / sides);
    };
    const rOut = (th, z) => { const t = z / H; return R * (prof(t) + p.lip * sm((t - 0.85) / 0.15)) * facet(th, t) + surf(th, t); };
    const NT = Math.min(480, Math.max(120, (p.surf === 'facets' ? sides : n) * 8)), NZ = Math.min(220, Math.max(30, Math.round(H / 1.2)));
    const pos = [], idx = [];
    const ring = (z, rf) => { const s = pos.length / 3; for (let j = 0; j < NT; j++) { const th = j * 2 * Math.PI / NT, r = rf(th, z); pos.push(r * Math.cos(th), r * Math.sin(th), z); } return s; };
    const outer = Array.from({ length: NZ + 1 }, (_, k) => ring(H * k / NZ, rOut));
    const J = j => (j + 1) % NT;
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NT; j++) {
      const a = outer[k] + j, bb = outer[k] + J(j), c = outer[k + 1] + J(j), d = outer[k + 1] + j;
      idx.push(a, bb, c, a, c, d);
    }
    const cBot = pos.length / 3; pos.push(0, 0, 0);
    for (let j = 0; j < NT; j++) idx.push(cBot, outer[0] + J(j), outer[0] + j);
    if (p.type === 'solid') {
      const cTop = pos.length / 3; pos.push(0, 0, H);
      for (let j = 0; j < NT; j++) idx.push(cTop, outer[NZ] + j, outer[NZ] + J(j));
    } else {
      // a tea-light holder is solid with a straight 39.6 mm pocket on top (a tea light is 38–39 mm across)
      const tl = p.type === 'tealight';
      const f = tl ? Math.max(2, H - 17) : Math.min(p.type === 'hold' ? Math.max(p.floor, 4) : p.floor, H - 5);
      const rIn = tl ? (th, z) => Math.max(1, Math.min(19.8, rOut(th, z) - 1.6)) : (th, z) => Math.max(1, rOut(th, z) - p.wall);
      const inner = Array.from({ length: NZ + 1 }, (_, k) => ring(f + (H - f) * k / NZ, rIn));
      for (let k = 0; k < NZ; k++) for (let j = 0; j < NT; j++) {
        const a = inner[k] + j, bb = inner[k] + J(j), c = inner[k + 1] + J(j), d = inner[k + 1] + j;
        idx.push(a, c, bb, a, d, c);
      }
      const cF = pos.length / 3; pos.push(0, 0, f);
      for (let j = 0; j < NT; j++) idx.push(cF, inner[0] + j, inner[0] + J(j));
      for (let j = 0; j < NT; j++) {
        const o0 = outer[NZ] + j, o1 = outer[NZ] + J(j), i0 = inner[NZ] + j, i1 = inner[NZ] + J(j);
        idx.push(o0, o1, i1, o0, i1, i0);
      }
    }
    return [part('المزهرية', 'vase', p.c1, S.mesh(pos, idx))];
  },
};
