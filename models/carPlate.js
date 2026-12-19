import { PRINT_TAB, SEAM, chk, col, fit, font, part, rng, sel, tab, txt } from './shared.js';

// Saudi plate letters and their Latin twins
const SA_LETTERS = { 'ا': 'A', 'ب': 'B', 'ح': 'J', 'د': 'D', 'ر': 'R', 'س': 'S', 'ص': 'X', 'ط': 'T', 'ع': 'E', 'ق': 'G', 'ك': 'K', 'ل': 'L', 'م': 'Z', 'ن': 'N', 'ه': 'H', 'و': 'U', 'ى': 'V' };
const SA_ALIASES = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ي': 'ى', 'ة': 'ه' };
const EMIRATES = [['ad', 'أبوظبي', 'ABU DHABI'], ['dxb', 'دبي', 'DUBAI'], ['shj', 'الشارقة', 'SHARJAH'], ['ajm', 'عجمان', 'AJMAN'],
  ['uaq', 'أم القيوين', 'UMM AL QAIWAIN'], ['rak', 'رأس الخيمة', 'RAS AL KHAIMAH'], ['fuj', 'الفجيرة', 'FUJAIRAH']];
const toLatinDigits = s => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');
const toArabicDigits = s => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
// Arabic digits drawn as round-ended strokes, wide like a real plate's: each is a list of paths in a
// unit box (x right, y up, 0…1); 'o' marks an ellipse [cx, cy, rx, ry], 'q' a curve point pair.
const PLATE_DIGITS = {
  0: [['d', 0.5, 0.48, 0.13]],
  1: [[[0.5, 0], [0.5, 1]]],
  2: [[[0.2, 1], [0.2, 0.82], [0.82, 0.82], [0.82, 1]], [[0.2, 0.82], [0.52, 0]]],
  3: [[[0.14, 1], [0.14, 0.82], [0.86, 0.82], [0.86, 1]], [[0.5, 0.82], [0.5, 1]], [[0.14, 0.82], [0.48, 0]]],
  4: [['q', [0.82, 0.98], [0.22, 1.04], [0.3, 0.76], [0.36, 0.55], [0.66, 0.56]], ['q', [0.66, 0.56], [0.12, 0.52], [0.18, 0.22], [0.24, -0.02], [0.86, 0.04]]],
  5: [['o', 0.5, 0.42, 0.33, 0.42]],
  6: [[[0.2, 1], [0.76, 1], [0.76, 0]]],
  7: [[[0.14, 1], [0.5, 0], [0.86, 1]]],
  8: [[[0.14, 0], [0.5, 1], [0.86, 0]]],
  9: [['o', 0.44, 0.73, 0.28, 0.27], [[0.72, 0.73], [0.72, 0]]],
};
// Strokes digit `d` with its ink h mm tall, centred on (cx, cy); sw is the stroke width.
function strokeDigit(c, d, cx, cy, h, sw) {
  const ih = h - sw, iw = ih * 0.72, X = u => cx + (u - 0.5) * iw, Y = v => cy + (v - 0.5) * ih;
  c.save(); c.strokeStyle = '#fff'; c.lineWidth = sw; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const path of PLATE_DIGITS[d] ?? []) {
    c.beginPath();
    if (path[0] === 'd') { c.arc(X(path[1]), Y(path[2]), path[3] * ih, 0, Math.PI * 2); c.fill(); continue; }
    if (path[0] === 'o') c.ellipse(X(path[1]), Y(path[2]), path[3] * iw, path[4] * ih, 0, 0, Math.PI * 2);
    else if (path[0] === 'q') {
      c.moveTo(X(path[1][0]), Y(path[1][1]));
      for (let i = 2; i < path.length; i += 2) c.quadraticCurveTo(X(path[i][0]), Y(path[i][1]), X(path[i + 1][0]), Y(path[i + 1][1]));
    } else path.forEach(([u, v], i) => (i ? c.lineTo(X(u), Y(v)) : c.moveTo(X(u), Y(v))));
    c.stroke();
  }
  c.restore();
}
const isCountry = (...c) => p => c.includes(p.country);
// plate-size presets set the height as a share of the width
const PLATE_SIZES = { saN: { hp: 46 }, saW: { hp: 36 }, saL: { hp: 24 }, us: { hp: 50 } };


// «ميدالية لوحة سيارة»: a keychain-size car plate in simplified Gulf or US layouts.
export const carPlate = {
  nameKey: 'num',
  tabs: [
    tab('الدولة والأرقام', 'Country & numbers',
      sel('country', 'الدولة', 'Country', 'sa', [['sa', 'السعودية', 'Saudi Arabia'], ['us', 'أمريكية', 'United States'],
        ['sport', 'سعودية رياضية (أرقام وحروف لاتينية كبيرة)', 'Saudi sport (large Latin digits and letters)'], ['qa', 'قطر', 'Qatar'], ['kw', 'الكويت', 'Kuwait'], ['ae', 'الإمارات', 'UAE']]),
      txt('num', 'الأرقام', 'Numbers', '1234', 7),
      { ...sel('lmode', 'أكتب حروف اللوحة بـ', 'Type the plate letters in', 'ar', [['ar', 'العربي (والإنجليزي يطلع تلقائياً)', 'Arabic (the Latin twins are added)'],
        ['en', 'الإنجليزي (والعربي يطلع تلقائياً)', 'Latin (the Arabic twins are added)'], ['free', 'حر: أكتب العربي والإنجليزي كل واحد لحاله', 'Free: type the Arabic and the Latin separately']]), when: isCountry('sa') },
      { ...txt('saLetters', 'الحروف (حتى 3 من: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'Letters (up to 3 of: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'ا ب ح', 8), when: p => p.country === 'sa' && p.lmode === 'ar' },
      { ...txt('saLatin', 'الحروف (حتى 3 من: A B J D R S X T E G K L Z N H U V)', 'Letters (up to 3 of: A B J D R S X T E G K L Z N H U V)', 'A B J', 8), when: p => p.country === 'sa' && p.lmode === 'en' },
      { ...txt('freeAr', 'النص العربي (مثال: وطن)', 'Arabic text (e.g. وطن)', 'وطن', 8), when: p => p.country === 'sa' && p.lmode === 'free' },
      { ...txt('freeEn', 'النص الإنجليزي (مثال: KSA)', 'Latin text (e.g. KSA)', 'KSA', 8), when: p => p.country === 'sa' && p.lmode === 'free' },
      { ...chk('sep', 'الحروف منفصلة حرف حرف (مثل اللوحة الحقيقية)', 'Separate letters, one per box (like a real plate)', true), when: p => p.country === 'sa' && p.lmode === 'free' },
      { ...txt('usTop', 'الكلمة فوق اللوحة', 'Word across the top', 'USA', 16), when: isCountry('us') },
      { ...txt('usPre', 'الحروف قبل الأرقام', 'Letters before the numbers', 'ABC', 4), when: isCountry('us') },
      { ...txt('qaTop', 'النص العلوي', 'Top text', 'قطر', 12), when: isCountry('qa') },
      { ...txt('kwTop', 'النص العلوي', 'Top text', 'دولة الكويت', 16), when: isCountry('kw') },
      { ...txt('code', 'الرمز', 'Code', '12', 3), when: isCountry('kw', 'ae') },
      { ...sel('emirate', 'الإمارة', 'Emirate', 'dxb', EMIRATES), when: isCountry('ae') }),
    tab('الشكل والمقاس', 'Shape & size',
      { k: 'sizeP', type: 'sel', label: ['مقاس اللوحة (يضبط النسبة)', 'Plate size (sets the proportions)'], def: 'saN', presets: PLATE_SIZES,
        opts: [['saN', 'سعودي عادي', 'Saudi standard'], ['saW', 'سعودي عريض', 'Saudi wide'], ['saL', 'سعودي طويل', 'Saudi long'], ['us', 'أمريكي 12×6', 'US 12×6']] },
      rng('W', 'العرض (مم) — 520 = المقاس الحقيقي', 'Width (mm) — 520 = real size', 75, 50, 520, 5),
      chk('split', 'قسّم اللوحة لو أكبر من سرير الطابعة (تُلصق على قطع خلفية)', 'Split the plate if it is bigger than the printer bed (glued onto back pieces)', true),
      rng('hp', 'الارتفاع % من العرض', 'Height, % of the width', 46, 15, 70),
      rng('T', 'السماكة (مم)', 'Thickness (mm)', 3, 1.6, 5, 0.2),
      rng('lh', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 1.2, 0.6, 3, 0.1),
      rng('rad', 'استدارة الزوايا (مم)', 'Corner radius (mm)', 6, 0, 20),
      rng('fl', 'عرض خط الإطار (مم)', 'Frame line (mm)', 1.2, 0.6, 5, 0.1),
      rng('dl', 'سمك خطوط التقسيم (مم) — أقل شيء للطباعة 0.6', 'Divider lines (mm) — 0.6 is the thinnest that prints', 0.8, 0.6, 2, 0.1),
      rng('fi', 'بُعد الإطار عن الحافة (مم)', 'Frame inset from the edge (mm)', 0, 0, 5, 0.1),
      chk('double', 'إطار مزدوج (خط داخلي رفيع)', 'Double frame (thin inner line)', false),
      rng('fh', 'ارتفاع الإطار (مم)', 'Frame height (mm)', 1, 0.4, 2, 0.1),
      font('latin', 'خط الأرقام والحروف اللاتينية', 'Font for digits and Latin letters', 'archivo', ['barlowc', 'archivo', 'roboto', 'inter', 'cairo']),
      font('arabic', 'خط الأرقام والحروف العربية', 'Font for Arabic digits and letters', 'kufi', ['kufi', 'kufi4', 'kufi9', 'kufi8', 'plexar', 'almarai', 'cairo', 'reemkufi']),
      { ...sel('order', 'ترتيب الحروف العربية', 'Arabic letter order', 'match', [['match', 'فوق نظيرها الإنجليزي مباشرة', 'Each over its Latin twin'],
        ['mirror', 'معكوس مثل اللوحة الحقيقية', 'Mirrored, as on a real plate']]), when: isCountry('sa') },
      { ...sel('adig', 'شكل الأرقام العربية (لوحة السعودية)', 'Arabic digit shape (Saudi plate)', 'drawn', [['drawn', 'مرسومة (مستديرة عريضة مثل اللوحة)', 'Drawn (round and wide, as on the plate)'],
        ['font', 'من الخط', 'From the font']]), when: isCountry('sa') },
      rng('bold', 'تثخين الأرقام والحروف (مم)', 'Digits and letters bolder by (mm)', 0.4, 0, 1.2, 0.1),
      rng('thin', 'تنحيف الأرقام (مم) — يوازنها مع الحروف', 'Digits thinner by (mm) — balances them with the letters', 0.5, 0, 1.6, 0.1)),
    tab('شريط السعودية', 'Saudi strip',
      { ...sel('stripPos', 'مكان الشريط', 'Strip position', 'right', [['right', 'يمين', 'Right'], ['middle', 'الوسط', 'Middle']]), when: isCountry('sa') },
      { ...rng('ksaY', 'موضع KSA رأسياً % (0 = بالوسط)', 'KSA vertical position, % (0 = centred)', 0, -35, 35), when: isCountry('sa', 'sport') },
      { ...sel('mark', 'علامة أسفل الشريط', 'Mark at the bottom of the strip', 'none', [['none', 'بدون', 'None'], ['circle', 'دائرة', 'Circle'], ['triangle', 'مثلث', 'Triangle']]), when: isCountry('sa') },
      chk('cells', 'خطوط فاصلة بين الخانات', 'Lines between the boxes', true),
      { ...rng('gap', 'المسافة بين الفاصل والحروف/الأرقام %', 'Space between the dividers and the characters, %', 9, 3, 16, 0.5), when: isCountry('sa') }),
    tab('حلقة الميدالية', 'Keyring',
      sel('ring', 'نوع الحلقة', 'Loop type', 'tab', [['none', 'بدون', 'None'], ['tab', 'لسان مصمت بارز', 'Solid side tab'], ['two', 'لسانين (يمين ويسار)', 'Two tabs (right and left)'],
        ['corner', 'حلقة في الزاوية', 'Corner loop'], ['cornerX', 'حلقة في الزاوية مع طرف زائد', 'Corner loop on an arm']]),
      { ...sel('side', 'الجهة', 'Side', 'R', [['R', 'يمين', 'Right'], ['L', 'يسار', 'Left']]), when: p => p.ring !== 'none' && p.ring !== 'two' },
      { ...sel('edge', 'حافة بلون الإطار', 'Edge in the frame colour', 'both', [['both', 'حول الثقب وحول الحلقة', 'Round the hole and the loop'], ['hole', 'حول الثقب فقط', 'Round the hole only'],
        ['outer', 'حول الحلقة فقط', 'Round the loop only'], ['none', 'بدون', 'None']]), when: p => p.ring !== 'none' },
      { ...rng('ts', 'بروز اللسان / حجم الحلقة (مم)', 'Tab reach / loop size (mm)', 10, 8, 20, 0.5), when: p => p.ring !== 'none' },
      { ...rng('th', 'ارتفاع اللسان (مم)', 'Tab height (mm)', 10, 8, 24, 0.5), when: p => p.ring === 'tab' || p.ring === 'two' },
      { ...rng('trad', 'استدارة زوايا اللسان (مم)', 'Tab corner radius (mm)', 3.5, 0, 8, 0.5), when: p => p.ring === 'tab' || p.ring === 'two' },
      { ...rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2, 1.5, 4, 0.1), when: p => p.ring !== 'none' },
      { ...rng('ext', 'طول الطرف الزائد (مم)', 'Arm length (mm)', 9, 0, 20), when: p => p.ring === 'cornerX' },
      chk('mount', 'فتحتا تثبيت في اللوحة', 'Two mounting holes in the plate', false)),
    tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكتابة والإطار', 'Text and frame', '#1c1c20'),
      col('c3', 'الشريط', 'Strip', '#1c1c20'), col('c4', 'كتابة الشريط', 'Strip text', '#ffffff')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const sa = p.country === 'sa', sport = p.country === 'sport', num = toLatinDigits(p.num), H = p.W * p.hp / 100;
    // as in the reference, the width is that of the numbers and letters; the Saudi strip is added beside them
    const W = sa ? p.W + H * 0.34 : p.W;
    const free = sa && p.lmode === 'free';
    await Promise.all([S.loadFont(p.latin, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789' + (free ? p.freeEn.toUpperCase() : '')),
      S.loadFont(p.arabic, 'السعودية الكويت قطر ٠١٢٣٤٥٦٧٨٩' + (free ? p.freeAr : '') + (p.qaTop ?? '') + (p.kwTop ?? ''))]);
    // ---- the outline, with its keyring ----
    const ring = p.ring, side = p.side === 'R' ? 1 : -1, ts = p.ts, tabLike = ring === 'tab' || ring === 'two';
    const ext = ring === 'cornerX' ? p.ext : 0, reach = ring === 'none' ? 0 : ts + ext + 2;
    const g = S.grid({ x0: -W / 2 - reach - 2, y0: -H / 2 - reach - 2, x1: W / 2 + reach + 2, y1: H / 2 + reach + 2 });
    const rect = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, Math.min(p.rad, H / 2)); c.fill(); });
    const th = Math.min(p.th, H), holes = [];
    const hr = Math.max(1, Math.min(p.hr, ts / 2 - 1.2, tabLike ? th / 2 - 1.2 : 99));
    let loop = null;
    const tabAt = s => {
      const r = Math.min(p.trad, th / 2, ts / 2), x0 = s > 0 ? W / 2 - 3 : -W / 2 - ts;
      holes.push([s * (W / 2 + ts / 2), 0]);
      return S.draw(g, c => { c.beginPath(); c.roundRect(x0, -th / 2, ts + 3, th, r); c.fill(); });
    };
    if (ring === 'tab') loop = tabAt(side);
    if (ring === 'two') loop = S.union(tabAt(1), tabAt(-1));
    if (ring === 'corner' || ring === 'cornerX') {
      // a rounded loop sticking out of the corner at 45°; the arm adds `ext` mm between plate and hole
      const d = Math.min(p.rad, H / 2) * (1 - Math.SQRT1_2), u = [side * Math.SQRT1_2, Math.SQRT1_2], R = ts / 2;
      const c0 = [side * (W / 2 - d), H / 2 - d], c1 = [c0[0] + u[0] * (ext + R * 0.4), c0[1] + u[1] * (ext + R * 0.4)];
      holes.push(c1);
      loop = S.draw(g, c => {
        c.strokeStyle = '#fff'; c.lineWidth = ts; c.lineCap = 'round';
        c.beginPath(); c.moveTo(c0[0] - u[0] * R * 0.6, c0[1] - u[1] * R * 0.6); c.lineTo(c1[0], c1[1]); c.stroke();
      });
    }
    const holeF = holes.length ? S.draw(g, c => holes.forEach(([x, y]) => { c.beginPath(); c.arc(x, y, hr, 0, Math.PI * 2); c.fill(); })) : null;
    const outline = loop ? S.union(rect, loop) : rect;
    // ---- frame and the box the content sits in ----
    const fi = p.fi, thinL = Math.max(0.6, p.fl * 0.5), m = fi + p.fl + 1.2 + (p.double ? 0.8 + thinL : 0);
    const xl = -W / 2 + m, xr = W / 2 - m, yt = H / 2 - m, yb = -H / 2 + m;
    const ink = [], inkD = [], stripInk = [], lines = [], strips = [];   // inkD: digits, which can be made thinner
    const put = (list, text, font, cx, cy, bw, bh, o = {}) => { const it = text && fit(S, text, font, bh * 0.8, bw * 0.9, o); if (it) list.push(c => it.draw(c, cx, cy)); };
    const vline = x => lines.push([x - p.dl / 2, yb, p.dl, yt - yb]), hline = (y, a, b) => lines.push([a, y - p.dl / 2, b - a, p.dl]);
    if (sa) {
      let ar, la;
      if (p.lmode === 'en') {
        const rev = Object.fromEntries(Object.entries(SA_LETTERS).map(([k, v]) => [v, k]));
        la = [...p.saLatin.toUpperCase().replace(/[^A-Z]/g, '')].filter(ch => rev[ch]).slice(0, 3); ar = la.map(ch => rev[ch]);
      } else if (free) {
        ar = [...p.freeAr.replace(/\s/g, '')]; la = [...p.freeEn.toUpperCase().replace(/\s/g, '')];
      } else {
        ar = [...p.saLetters.replace(/\s/g, '')].map(ch => SA_ALIASES[ch] ?? ch).filter(ch => SA_LETTERS[ch]).slice(0, 3); la = ar.map(ch => SA_LETTERS[ch]);
      }
      const sw = (xr - xl) * 0.14, mid = p.stripPos === 'middle', fill = 1 - 2 * p.gap / 100;
      const [s0, s1] = mid ? [-sw / 2, sw / 2] : [xr - sw, xr];
      const [n0, n1, l0, l1] = mid ? [xl, s0, s1, xr] : [xl, (xl + s0) / 2, (xl + s0) / 2, s0];
      const rows = [yt / 2, yb / 2], rh = (yt - yb) / 2;
      // one cell per character, so each Arabic digit and letter sits over its Latin twin;
      // Arabic letters read right to left, so the first one typed is the rightmost.
      // All cells of a row share one size and one baseline.
      const cells = (list, chars, font, a0, a1, y, n, rtl) => {
        const w = (a1 - a0) / n, row = chars.length && S.textItem(chars.join(''), font, { height: rh * 0.66 });
        if (!row) return;
        const k = Math.min(row.k, ...chars.map(ch => row.k * w * fill / S.textItem(ch, font, { k: row.k }).w)), line = y - row.base * k / row.k;
        chars.forEach((ch, i) => {
          const it = S.textItem(ch, font, { k }), at = (n - chars.length) / 2 + i + 0.5;
          list.push(c => it.draw(c, rtl ? a1 - w * at : a0 + w * at, line + it.base));
        });
      };
      const digits = num.split(''), nd = Math.max(4, digits.length);
      if (p.adig === 'font') cells(inkD, digits.map(toArabicDigits), p.arabic, n0, n1, rows[0], nd);
      else {
        // drawn digits: as tall as the font's would be, narrowed to fit their cell
        const w = (n1 - n0) / nd, h = Math.min(rh * 0.66, w * fill / 0.86), sw = h * 0.15;
        digits.forEach((d, i) => { const x = n0 + w * ((nd - digits.length) / 2 + i + 0.5); inkD.push(c => strokeDigit(c, d, x, rows[0], h, sw)); });
      }
      cells(inkD, digits, p.latin, n0, n1, rows[1], nd);
      if (free && !p.sep) {
        put(ink, p.freeAr.trim(), p.arabic, (l0 + l1) / 2, rows[0], (l1 - l0) * fill, rh);
        put(ink, p.freeEn.trim().toUpperCase(), p.latin, (l0 + l1) / 2, rows[1], (l1 - l0) * fill, rh);
      } else {
        const nl = Math.max(3, ar.length, la.length);
        cells(ink, ar, p.arabic, l0, l1, rows[0], nl, true);
        cells(ink, la, p.latin, l0, l1, rows[1], nl, !free && p.order !== 'mirror');   // free text always reads normally
      }
      strips.push([s0, yb, s1 - s0, yt - yb]);
      const sx = (s0 + s1) / 2, sh = yt - yb;
      // K, S and A stacked; ksaY moves the stack within the room between the word above and the mark below
      const ky = Math.max(-0.08, Math.min(0.03, p.ksaY / 100)) * sh;
      put(stripInk, 'السعودية', p.arabic, sx, yt - sh * 0.12, sw, sh * 0.2);
      ['K', 'S', 'A'].forEach((ch, i) => put(stripInk, ch, p.latin, sx, (yt + yb) / 2 - sh * 0.03 + ky + sh * 0.16 * (1 - i), sw, sh * 0.16));
      if (p.mark !== 'none') {
        const r = Math.min(sw * 0.28, sh * 0.07), my = yb + sh * 0.1;
        stripInk.push(c => { c.beginPath(); if (p.mark === 'circle') c.arc(sx, my, r, 0, Math.PI * 2); else { c.moveTo(sx, my + r); c.lineTo(sx + r, my - r * 0.8); c.lineTo(sx - r, my - r * 0.8); c.closePath(); } c.fill(); });
      }
      if (p.cells) { if (mid) { vline(s0); vline(s1); } else { vline(n1); vline(s0); } hline(0, n0, n1); hline(0, l0, l1); }
    } else if (sport) {
      // one row of large Latin characters, and the country in a box on the right
      const big = p.num.toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim() || '1234';
      const sw = (xr - xl) * 0.2, s0 = xr - sw, sh = yt - yb, sx = (s0 + xr) / 2, ky = p.ksaY / 100 * sh * 0.5;
      put(inkD, big, p.latin, (xl + s0) / 2, (yt + yb) / 2, s0 - xl, sh * 1.1);
      put(ink, 'السعودية', p.arabic, sx, (yt + yb) / 2 + sh * 0.14 + ky, sw, sh * 0.24);
      put(ink, 'KSA', p.latin, sx, (yt + yb) / 2 - sh * 0.14 + ky, sw, sh * 0.26);
      if (p.cells) vline(s0);
    } else if (p.country === 'us') {
      put(ink, p.usTop.trim().toUpperCase(), p.latin, 0, yt - (yt - yb) * 0.14, xr - xl, (yt - yb) * 0.28);
      put(inkD, [p.usPre.trim().toUpperCase(), num].filter(Boolean).join(' '), p.latin, 0, yb + (yt - yb) * 0.36, xr - xl, (yt - yb) * 0.66);
    } else if (p.country === 'qa') {
      const sw = (xr - xl) * 0.22, s0 = xl, s1 = xl + sw, sh = yt - yb;
      strips.push([s0, yb, sw, sh]);
      put(stripInk, p.qaTop.trim(), p.arabic, (s0 + s1) / 2, yt - sh * 0.3, sw, sh * 0.45);
      put(stripInk, 'QATAR', p.latin, (s0 + s1) / 2, yb + sh * 0.22, sw, sh * 0.3);
      put(inkD, num, p.latin, (s1 + xr) / 2, (yt + yb) / 2, xr - s1, sh);
    } else if (p.country === 'kw') {
      const bh = (yt - yb) * 0.3, by = yt - bh, codeW = (xr - xl) * 0.28;
      strips.push([xl, by, xr - xl, bh]);
      put(stripInk, 'KUWAIT', p.latin, xl + (xr - xl) * 0.22, by + bh / 2, (xr - xl) * 0.4, bh);
      put(stripInk, p.kwTop.trim(), p.arabic, xl + (xr - xl) * 0.72, by + bh / 2, (xr - xl) * 0.52, bh);
      put(inkD, toLatinDigits(p.code), p.latin, xl + codeW / 2, (by + yb) / 2, codeW, by - yb);
      put(inkD, num, p.latin, (xl + codeW + xr) / 2, (by + yb) / 2, xr - xl - codeW, by - yb);
      if (p.cells) lines.push([xl + codeW - p.dl / 2, yb, p.dl, by - yb]);
    } else {
      const em = EMIRATES.find(e => e[0] === p.emirate) ?? EMIRATES[1], bw = (xr - xl) * 0.32, sh = yt - yb;
      put(inkD, toLatinDigits(p.code) || p.code.trim().toUpperCase(), p.latin, xl + bw / 2, yt - sh * 0.3, bw, sh * 0.55);
      put(ink, em[1], p.arabic, xl + bw / 2, yb + sh * 0.28, bw, sh * 0.22);
      put(ink, em[2], p.latin, xl + bw / 2, yb + sh * 0.09, bw, sh * 0.16);
      put(inkD, num, p.latin, (xl + bw + xr) / 2, (yt + yb) / 2, xr - xl - bw, sh);
      if (p.cells) lines.push([xl + bw - p.dl / 2, yb, p.dl, sh]);
    }
    // ---- fields ----
    const drawAll = l => (l.length ? S.draw(g, c => l.forEach(f => f(c))) : null);
    const grow = (f, d) => (f && d ? S.offset(f, d) : f);
    const join = fs => fs.filter(Boolean).reduce((a, b) => (a ? S.union(a, b) : b), null);
    let text = join([grow(drawAll(ink), p.bold), grow(drawAll(inkD), p.bold - p.thin), lines.length && S.draw(g, c => lines.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h)))]);
    const band = (f, d, w) => S.subtract(S.offset(f, -d), S.offset(f, -d - w));
    let frame = band(rect, fi, p.fl);
    if (p.double) frame = S.union(frame, band(rect, fi + p.fl + 0.8, thinL));
    if (loop && p.edge !== 'none') {
      const w = Math.max(0.6, Math.min(p.fl, 1.6));
      if (p.edge !== 'hole') frame = S.union(frame, S.subtract(band(outline, 0, w), rect));
      if (p.edge !== 'outer') frame = S.union(frame, S.subtract(S.offset(holeF, w), holeF));
    }
    // mounting holes on the middle line, left and right
    const mr = Math.max(1.5, Math.min(2.5, H * 0.06));
    const mount = p.mount ? S.draw(g, c => [-1, 1].forEach(sx => { c.beginPath(); c.arc(sx * (xr - xl) * 0.3, 0, mr, 0, Math.PI * 2); c.fill(); })) : null;
    const cutAll = holeF && mount ? S.union(holeF, mount) : holeF ?? mount;
    const stripF = strips.length ? S.draw(g, c => strips.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h))) : null;
    let stripText = drawAll(stripInk);
    if (stripText && p.bold) stripText = S.intersect(S.offset(stripText, p.bold * 0.6), S.offset(stripF, -0.4));
    if (text && stripF) text = S.subtract(text, S.offset(stripF, 0.01));
    if (text) text = S.subtract(text, S.offset(frame, 0.05));        // letters and frame have their own heights
    const cut = (f, d = 0) => (f && cutAll ? S.subtract(f, d ? S.offset(cutAll, d) : cutAll) : f);
    const { T, lh, fh } = p;
    // [label, file, colour, [[field, z0, z1, on the bed]]]
    const layers = [
      ['اللوحة', 'plate', p.c1, [[cut(stripF ? S.subtract(outline, stripF) : outline), 0, T, true]]],
      ['الكتابة والإطار', 'text', p.c2, [[cut(text, 1.2), T - SEAM, T + lh], [cut(frame), T - SEAM, T + fh]]],
      ['الشريط', 'strip', p.c3, [[cut(stripF), 0, T, true]]],
      ['كتابة الشريط', 'striptext', p.c4, [[cut(stripText, 1.2), T - SEAM, T + lh]]],
    ];
    const make = (mask, label) => layers.map(([lb, file, color, list]) => {
      const geos = list.map(([f, z0, z1, bed]) => {
        const ff = f && mask ? S.intersect(f, mask) : f;
        return ff && !S.isEmpty(ff) ? S.extrude(ff, z0, z1, bed ? p.foot : 0) : null;
      }).filter(Boolean);
      return geos.length ? { lb: lb + label, file, color, geo: S.merge(geos) } : null;
    }).filter(Boolean);
    // ---- too wide for the bed: cut into pieces laid out one under another, plus back strips to glue across the joins ----
    const bed = p._bed ?? [256, 256, 256], room = Math.max(bed[0], bed[1]) - 6;
    const spanX = W + (ring === 'two' ? 2 * reach : reach), n = p.split && spanX > room ? Math.ceil(spanX / room) : 1;
    if (n === 1) return make(null, '').map(q => part(q.lb, q.file, q.color, q.geo));
    const out = [], step = H + (ring === 'none' ? 0 : 2 * reach) + 10, cutsX = Array.from({ length: n + 1 }, (_, i) => -W / 2 + i * W / n);
    for (let i = 0; i < n; i++) {
      const a0 = i ? cutsX[i] : -W / 2 - reach - 4, a1 = i < n - 1 ? cutsX[i + 1] : W / 2 + reach + 4;
      const mask = S.draw(g, c => c.fillRect(a0, -H / 2 - reach - 4, a1 - a0, H + 2 * reach + 8));
      const dx = -(cutsX[i] + cutsX[i + 1]) / 2, dy = -i * step;
      for (const q of make(mask, ` ${i + 1}`)) out.push(part(q.lb, `${q.file}-${i + 1}`, q.color, q.geo.translate(dx, dy, 0), `Piece ${i + 1}`));
    }
    // a thin plate behind each join, half on each piece
    const jw = Math.min(W / n * 0.6, 100), jh = H * 0.6;
    const gj = S.grid({ x0: -jw / 2 - 1, y0: -jh / 2 - 1, x1: jw / 2 + 1, y1: jh / 2 + 1 });
    const jf = S.draw(gj, c => { c.beginPath(); c.roundRect(-jw / 2, -jh / 2, jw, jh, 3); c.fill(); });
    for (let j = 0; j < n - 1; j++) {
      out.push(part(`قطعة خلفية ${j + 1}`, `back-${j + 1}`, p.c1, S.extrude(jf, 0, 1.6, p.foot).translate((j - (n - 2) / 2) * (jw + 8), -n * step, 0), 'Back pieces'));
    }
    return out;
  },
};
