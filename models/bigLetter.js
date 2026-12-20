import { keychain } from './keychain.js';
import { SEAM, box, chk, col, font, letter, part, rng, sel, tab, tabIf, txt } from './shared.js';


// «حرف كبير مع اسم (22 سم)»: a large standing letter with a thick name.
export const bigLetter = {
  letterKey: 'letter', nameKey: 'name',
  tabs: [
    tab('الحرف والاسم', 'Letter & name',
      sel('style', 'شكل الحرف', 'Style', 'ln', [['ln', 'الشكل الأول: مثل ميدالية حرف واسم (اسم بخلفية فاتحة)', 'First style: like the letter keychain (name on a light backing)'], ['tr', 'الشكل الثاني: حرف كلاسيكي واسم سميك ملصوق', 'Second style: classic letter with a thick name glued on']]),
      letter('letter', 'الحرف', 'Letter', 'N'),
      { ...font('lfont', 'خط الحرف', 'Letter font', 'abril', ['abril', 'playfair', 'alfaslab', 'ultra', 'cinzel', 'graduate', 'titan']), when: p => p.style === 'tr' },
      rng('H', 'ارتفاع الحرف (مم) — 220 أو أكثر', 'Letter height (mm) — 220 or more', 220, 220, 250),
      { ...rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1, 0.8, 1.4, 0.05), when: p => p.style === 'tr' },
      { ...rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 0.5, 0, 4, 0.5), when: p => p.style === 'tr' },
      txt('name', 'الاسم', 'Name', 'Nicolas'),
      { ...font('nfont', 'خط الاسم', 'Name font', 'pacifico', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey']), when: p => p.style === 'tr' },
      { ...rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 105, 60, 150, 5), when: p => p.style === 'tr' },
      { ...rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 64, 30, 85), when: p => p.style === 'tr' },
      { ...rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 12, -20, 25), when: p => p.style === 'tr' },
      { ...rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.8, 0, 3, 0.1), when: p => p.style === 'tr' }),
    tabIf(p => p.style === 'ln', 'الشكل الأول', 'First style',
      font('lf1', 'خط الحرف', 'Letter font', 'graduate', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar']),
      rng('sx1', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
      font('nf1', 'خط الاسم', 'Name font', 'pacifico', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey']),
      rng('nw1', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 88, 60, 140, 5),
      rng('ny1', 'مكان الاسم (من فوق لتحت %)', 'Name position (top to bottom, %)', 62, 30, 85),
      rng('rot1', 'ميلان الاسم', 'Name tilt', 6, -20, 20),
      sel('pm1', 'طريقة الطباعة', 'How it prints', 'two', [['two', 'جزئين: الحرف لحاله والاسم لحاله', 'Two parts: the letter, and the name apart'], ['one', 'طبعة وحدة بكل الألوان', 'One multi-colour print']]),
      chk('edge1', 'حواف طالعة حول الحرف', 'Raised edge round the letter', true),
      { ...rng('rimH1', 'ارتفاع الحافة (مم)', 'Edge height (mm)', 2.2, 0.6, 4, 0.1), when: p => p.edge1 },
      rng('T1', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 8, 4, 20, 0.5),
      rng('sw1', 'عرض الخلفية البيضاء حول الاسم (مم)', 'White backing round the name (mm)', 8, 3, 14, 0.5),
      rng('nh1', 'ارتفاع الاسم فوق الحرف (مم)', 'Name above the letter (mm)', 2.5, 1, 6, 0.5)),
    tabIf(p => p.style === 'tr', 'الشكل', 'Shape',
      sel('mode', 'طريقة الطباعة', 'How to print', 'two', [['two', 'جزئين: الحرف لحاله والاسم لحاله ويُلصق', 'Two parts: letter and name printed apart, then glued'], ['one', 'طبعة واحدة بكل الألوان', 'One print with all colours']]),
      rng('D', 'عمق الحرف (مم)', 'Letter depth (mm)', 20, 8, 30),
      rng('nt', 'سماكة الاسم (مم)', 'Name thickness (mm)', 6, 2, 10, 0.5),
      chk('edge', 'حواف طالعة حول الحرف', 'Raised edge round the letter', false),
      { ...rng('rimH', 'ارتفاع الحافة (مم)', 'Edge height (mm)', 1.6, 0.6, 4, 0.1), when: p => p.edge },
      { ...rng('rimW', 'عرض الحافة (مم)', 'Edge width (mm)', 3, 1.5, 8, 0.5), when: p => p.edge }),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8e5bd8'), col('c2', 'الاسم', 'Name', '#f4f1ea'), { ...col('c3', 'كتابة الاسم', 'Name text', '#1b2a41'), when: p => p.style === 'ln' }),
  ],
  async build(p, S) {
    if (p.style === 'ln') {
      // as the reference: the letter keychain itself, its letter's pen, strokes, corners, rim and name pen
      // grown with the height (s = H / 48, the keychain's own height), no loop
      const H = Math.max(220, p.H), s = H / 48;
      return keychain.build({ letter: p.letter, lfont: p.lf1, H, sx: p.sx1, lbold: s, rc: s, cs: 0, slant: 0.75 * s, up: -0.35 * s,
        name: p.name, nfont: p.nf1, nw: p.nw1, ny: p.ny1, rot: p.rot1, nb: 0.3 * s, pmode: p.pm1, gap: 0.2, T: p.T1,
        rimH: p.edge1 ? p.rimH1 : 0, rimW: 1.1 * s, sw: p.sw1, sh: p.nh1, ring: false, hr: 2.2, c1: p.c1, c2: p.c2, c3: p.c3 }, S);
    }
    await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
    const L = S.textItem(p.letter, p.lfont, { height: p.H, sx: p.sx });
    const name = p.name.trim();
    const N = name ? S.textItem(name, p.nfont, { width: L.w * p.nw / 100, rot: p.rot }) : null;
    const two = p.mode === 'two';
    const ny = two ? -L.h / 2 - 10 - (N?.bh ?? 0) / 2 : L.h / 2 - L.h * p.ny / 100;
    const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad: 4 }, ...(N ? [{ cx: 0, cy: ny, bw: N.bw, bh: N.bh, pad: 4 + p.nb }] : [])]));
    const Lf = S.round(S.draw(g, c => L.draw(c, 0, 0)), p.rc);
    let Nf = N && S.draw(g, c => N.draw(c, 0, ny));
    if (Nf && p.nb) Nf = S.offset(Nf, p.nb);
    const letterGeo = [S.extrude(Nf && !two ? S.subtract(Lf, Nf) : Lf, 0, p.D)];
    if (p.edge) {
      let rim = S.subtract(Lf, S.offset(Lf, -p.rimW));
      if (Nf && !two) rim = S.subtract(rim, Nf);
      letterGeo.push(S.extrude(rim, p.D - SEAM, p.D + p.rimH));
    }
    return [
      part('الحرف', 'letter', p.c1, S.merge(letterGeo), 'Letter'),
      Nf && part('الاسم', 'name', p.c2, S.extrude(Nf, 0, two ? p.nt : p.D + p.nt), two ? 'Name' : 'Letter'),
    ].filter(Boolean);
  },
};
