import { col, fieldBox, font, letter, part, rng, sel, tab, txt } from './shared.js';


// «حرف إطار واسم بالوسط»: a hollow letter outline with a name across the middle, one flat piece: the name
// lies on a dark base joined to the letter's rim, and only its coloured face stands out on top.

// Our own wide block M (the reference's default M is drawn too, not taken from a font): as wide as 1.2 × its
// height like there; our proportions: stems 0.27 of the width, the top notch a point at 0.6 of the height, the
// middle V a point 0.22 above the foot, the stems' inner sides 0.5 high. Points in units of the height, centred.
function blockM(c, H) {
  const W = 1.2, s = 0.27 * W, notch = 0.6, vFoot = 0.22, inner = 0.5;
  const P = [[0, 0], [0, 1], [s, 1], [W / 2, notch], [W - s, 1], [W, 1], [W, 0], [W - s, 0], [W - s, inner],
    [W / 2, vFoot], [s, inner], [s, 0]];
  c.beginPath();
  P.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo']((x - W / 2) * H, (y - 0.5) * H));
  c.closePath(); c.fill();
}
export const frame = {
  letterKey: 'letter', nameKey: 'name',
  tabs: [
    tab('الحرف والاسم', 'Letter & name',
      letter('letter', 'الحرف', 'Letter', 'M'),
      { ...sel('mShape', 'شكل حرف M', 'Shape of the M', 'block', [['block', 'عريض (مرسوم)', 'Wide block (drawn)'], ['font', 'من الخط', 'From the font']]), when: p => p.letter.trim().toUpperCase() === 'M' },
      font('lfont', 'خط الحرف', 'Letter font', 'fredoka', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
      txt('name', 'الاسم (بارز فوق الحرف)', 'Name (raised across the letter)', 'ماريا'),
      font('nfont', 'خط الاسم', 'Name font', 'ruqaa', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'lobster2', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'changa', 'kufam', 'baloobh']),
      rng('H', 'ارتفاع الحرف (مم) — العرض = 1.2 × الارتفاع', 'Letter height (mm) — width = 1.2 × height', 190, 60, 210, 2),
      rng('D', 'سماكة الحرف (مم)', 'Letter depth (mm)', 14, 6, 20),
      rng('rim', 'سمك حافة الحرف (مم)', 'Letter rim width (mm)', 6, 3, 12, 0.5),
      rng('rc', 'نعومة زوايا الحرف (مم)', 'Letter corner rounding (mm)', 5, 1, 9, 0.5),
      rng('ns', 'عرض الاسم نسبة لعرض الحرف', 'Name width as a share of the letter width', 0.8, 0.5, 1.1, 0.05),
      rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 1.2, 0, 3, 0.2),
      rng('ol', 'عرض الحد الداكن حول الاسم (مم)', 'Dark outline round the name (mm)', 2.4, 0.8, 5, 0.2),
      rng('lift', 'بروز الاسم الملوّن (مم)', 'Coloured name stands out by (mm)', 3, 1, 4, 0.2)),
    tab('الألوان', 'Colours', col('c1', 'إطار الحرف', 'Letter frame', '#16161a'), col('c2', 'وجه الاسم', 'Name face', '#ffffff')),
  ],
  async build(p, S) {
    const Lt = (p.letter.trim().slice(0, 1) || 'M').toUpperCase(), name = p.name.trim().slice(0, 12), H = p.H, T = p.D;
    await Promise.all([S.loadFont(p.lfont, Lt), S.loadFont(p.nfont, name || 'A')]);
    const m = Math.max(240, H * 1.32) / 2, g = S.grid({ x0: -m, y0: -m, x1: m, y1: m });
    // the letter: our block M, or the font's letter at 1.35 × the height as its font size (at most 150 mm across)
    let lm;
    if (Lt === 'M' && p.mShape !== 'font') lm = S.draw(g, c => blockM(c, H));
    else {
      const one = S.textItem(Lt, p.lfont, { k: 1 });
      const L = S.textItem(Lt, p.lfont, { k: Math.min(150 / Math.max(one.adv, 1e-3), 1.35 * H / 100) });
      lm = S.draw(g, c => L.draw(c, 0, 0, 0, true));
    }
    const lb = fieldBox(lm);
    if (!isFinite(lb.x0)) return [];
    const open = (a, r) => S.offset(S.redist(S.offset(a, -r)), r);
    // corners rounded, then the rim `rim` wide (at most the depth) inside the outline, its own corners softened
    const rr = p.rc, lm2 = S.close(open(lm, rr), rr * 0.6);
    const hol = S.close(open(S.subtract(lm2, S.offset(lm2, -Math.min(p.rim, T))), 0.8), 1.2);
    if (!name) return [part('إطار الحرف', 'letter', p.c1, S.extrude(hol, 0, T))];
    // the name: `ns` of the letter's width by its advance (more letters, smaller letters), at most 0.8 of its
    // height, centred on the letter; its face grown `nb`, its dark base `ol` more, never below the letter's foot
    const one = S.textItem(name, p.nfont, { k: 1 }), W = lb.x1 - lb.x0;
    const N = S.textItem(name, p.nfont, { k: Math.min(W * p.ns / Math.max(one.adv, 1e-3), 1.35 * 0.8 * (lb.y1 - lb.y0) / 100) });
    let face = S.close(S.offset(S.draw(g, c => N.draw(c, (lb.x0 + lb.x1) / 2, (lb.y0 + lb.y1) / 2, 0, true)), p.nb), 0.6);
    let base = S.close(S.offset(face, p.ol), 1.5);
    const dy = lb.y0 - fieldBox(base).y0;
    if (dy > 0) {
      face = S.draw(g, c => N.draw(c, (lb.x0 + lb.x1) / 2, (lb.y0 + lb.y1) / 2 + dy, 0, true));
      face = S.close(S.offset(face, p.nb), 0.6); base = S.close(S.offset(face, p.ol), 1.5);
    }
    return [
      part('إطار الحرف وخلفية الاسم', 'letter', p.c1, S.extrude(S.union(hol, base), 0, T)),
      part('وجه الاسم البارز', 'name', p.c2, S.extrude(face, T - 0.02, T + p.lift)),
    ];
  },
};
