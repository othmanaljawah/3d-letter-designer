import { TABLER_ICONS, col, fit, font, part, rng, sel, stack, tab, txt } from './shared.js';

// True when every separate piece of the field reaches down to height y (so each one can stand on the base).
function piecesReachBottom(a, y) {
  const { W, H, k, oy } = a.g, seen = new Uint8Array(W * H), rowY = r => oy + (H - r - 0.5) / k;
  for (let i = 0; i < W * H; i++) {
    if (seen[i] || a.f[i] <= 0) continue;
    let low = Infinity; const stack = [i]; seen[i] = 1;
    while (stack.length) {
      const j = stack.pop(), x = j % W, r = (j / W) | 0;
      low = Math.min(low, rowY(r));
      for (const n of [x > 0 && j - 1, x < W - 1 && j + 1, r > 0 && j - W, r < H - 1 && j + W]) if (n !== false && !seen[n] && a.f[n] > 0) { seen[n] = 1; stack.push(n); }
    }
    if (low > y) return false;
  }
  return true;
}


// «لافتة كتابة واقفة»: two lines of words on a backing that stands, leaning back, on a base.
export const standSign = {
  nameKey: 'l1',
  tabs: [
    tab('الكتابة', 'Writing',
      txt('l1', 'السطر الأول', 'Line 1', 'KEEP CALM', 30), rng('h1', 'ارتفاعه (مم)', 'Its height (mm)', 16, 8, 40),
      txt('l2', 'السطر الثاني', 'Line 2', 'CARRY ON', 30), rng('h2', 'ارتفاعه (مم)', 'Its height (mm)', 16, 8, 40),
      rng('lg', 'تقريب (−) أو تبعيد (+) السطرين (مم)', 'Lines closer (−) or apart (+) (mm)', -0.5, -3, 6, 0.5),
      font('font', 'الخط', 'Font', 'anton', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
      rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.4, 0, 2, 0.1),
      rng('spacing', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.3, 0.01)),
    tab('الأيقونة', 'Icon',
      sel('icon', 'الأيقونة / الإيموجي', 'Icon / emoji', 't-crown', [['none', 'بدون', 'None'], ...TABLER_ICONS]),
      sel('ipos', 'مكانها', 'Position', 'left', [['left', 'يسار', 'Left'], ['right', 'يمين', 'Right'], ['both', 'الجهتين', 'Both sides']]),
      rng('isz', 'حجمها (مم)', 'Size (mm)', 26, 8, 50)),
    tab('الشكل', 'Shape',
      rng('lean', 'ميلان الكتابة للخلف (درجة) — حتى ما تحتاج دعامات', 'Lean back (degrees) — so it needs no supports', 14, 0, 30),
      rng('bend', 'زاوية الانحناء للخلف (درجة) — أقل = أسهل طباعة', 'Bend back angle (degrees) — lower is easier to print', 88, 30, 88),
      sel('backing', 'خلفية تمسك الحروف والنقاط والسطرين', 'Backing that holds the letters, dots and both lines', 'auto', [['auto', 'تلقائي (فقط لو في قطعة ما توصل للقاعدة)', 'Automatic (only if a piece would not reach the base)'], ['always', 'دائماً', 'Always'], ['none', 'بدون (الحروف نفسها هي اللوحة)', 'None (the letters are the sign)']]),
      { ...rng('margin', 'هامش الخلفية حول الحروف (مم)', 'Backing margin round the letters (mm)', 0.4, 0, 4, 0.2), when: p => p.backing !== 'none' },
      { ...rng('smooth', 'نعومة الخلفية (مم)', 'Backing smoothing (mm)', 2.5, 2, 10, 0.5), when: p => p.backing !== 'none' },
      sel('baseShape', 'شكل القاعدة', 'Base shape', 'rect', [['rect', 'مستطيل ناعم', 'Rounded rectangle'], ['pill', 'كبسولة', 'Pill']]),
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('bm', 'حافة القاعدة (مم)', 'Base edge (mm)', 4, 1, 12, 0.5)),
    tab('الألوان', 'Colours', col('c1', 'الخلفية', 'Backing', '#f4f1ea'), col('c2', 'الحروف', 'Letters', '#2f6fd6'), col('c3', 'الأيقونة', 'Icon', '#f5c518'), col('c4', 'القاعدة', 'Base', '#1b2a41')),
  ],
  async build(p, S) {
    await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
    const it = [fit(S, p.l1, p.font, p.h1, 0, { spacing: p.spacing }), fit(S, p.l2, p.font, p.h2, 0, { spacing: p.spacing })];
    if (!it[0] && !it[1]) return [];
    const ys = stack(it, p.lg), tw = Math.max(...it.map(x => x?.bw ?? 0)), iS = p.isz, icon = p.icon !== 'none';
    const places = !icon ? [] : (p.ipos === 'both' ? [-1, 1] : [p.ipos === 'left' ? -1 : 1]).map(s => [s * (tw / 2 + 3 + iS / 2), 0]);
    const xmin = Math.min(-tw / 2, ...places.map(([x]) => x - iS / 2)), xmax = Math.max(tw / 2, ...places.map(([x]) => x + iS / 2));
    const top = Math.max(...it.map((x, i) => (x ? ys[i] + x.bh / 2 : -Infinity)), icon ? iS / 2 : -Infinity);
    const bot = Math.min(...it.map((x, i) => (x ? ys[i] - x.bh / 2 : Infinity)), icon ? -iS / 2 : Infinity);
    const pad = p.bold + p.margin + p.smooth + 3;
    const g = S.grid({ x0: xmin - pad, y0: bot - pad, x1: xmax + pad, y1: top + pad });
    let text = S.draw(g, c => it.forEach((x, i) => x?.draw(c, 0, ys[i])));
    if (p.bold) text = S.offset(text, p.bold);
    const iconF = icon ? S.subtract(S.symbol(g, p.icon, places, iS), S.offset(text, 0.6)) : null;
    // backing: the letters merged into one piece, with a flat bottom edge to stand on.
    // «auto» adds it only when some piece of the writing would not reach the base by itself.
    const yb = bot - p.margin - p.bold, ink = iconF ? S.union(text, iconF) : text;
    const none = p.backing === 'none' || (p.backing === 'auto' && piecesReachBottom(ink, yb + p.margin + p.bold + 1.5));
    let back = null;
    if (!none) {
      back = S.union(S.close(S.offset(ink, p.margin), p.smooth), S.draw(g, c => c.fillRect(xmin + 2, yb, xmax - xmin - 4, 3)));
      back = S.intersect(back, S.draw(g, c => c.fillRect(xmin - pad, yb, xmax - xmin + 2 * pad, top + pad - yb)));
      back = S.subtract(back, ink);                   // the letters and icon go right through it, in their own colours
    }
    // as in the reference, the writing is bent back round a line 1.6 mm under its bottom edge: the front
    // leans back by «lean», the back lies at the bend angle
    const lean = Math.min(p.lean, p.bend - 10) * Math.PI / 180, t1 = p.bend * Math.PI / 180;
    const r0 = 1.6, yAx = (none ? bot - p.bold : yb) - r0;
    const bendG = f => f && S.sweep(f, yAx, lean, t1, Math.max(6, Math.round((t1 - lean) * 16)));
    const backG = bendG(back), textG = bendG(text), iconG = bendG(iconF);
    const all = [backG, textG, iconG].filter(Boolean);
    const box = () => {
      const b = { min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } };
      for (const x of all) { x.computeBoundingBox(); for (const k of 'xyz') { b.min[k] = Math.min(b.min[k], x.boundingBox.min[k]); b.max[k] = Math.max(b.max[k], x.boundingBox.max[k]); } }
      return b;
    };
    const lift = p.bt - r0 + r0 * Math.cos(t1) - box().min.z;     // the bend's axis sits r0 under the top of the base
    all.forEach(x => x.translate(0, 0, lift));
    const b2 = box(), bm = p.bm;
    const x0 = b2.min.x - bm, x1 = b2.max.x + bm, y0 = b2.min.y - bm * 0.7, y1 = b2.max.y + bm * 0.5;
    const g2 = S.grid({ x0: x0 - 2, y0: y0 - 2, x1: x1 + 2, y1: y1 + 2 }, 900);
    const base = S.plate(g2, p.baseShape, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
    return [
      backG && part('اللوحة', 'sign', p.c1, backG),
      part('القاعدة', 'base', p.c4, S.extrude(base, 0, p.bt)),
      part('الحروف', 'letters', p.c2, textG),
      iconG && part('الأيقونة', 'icon', p.c3, iconG),
    ].filter(Boolean);
  },
};
