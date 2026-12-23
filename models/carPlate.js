import { PRINT_TAB, SEAM, chk, col, fit, font, part, rng, sel, tab, txt } from './shared.js';

// Saudi plate letters and their Latin twins
const SA_LETTERS = { 'ا': 'A', 'ب': 'B', 'ح': 'J', 'ج': 'J', 'د': 'D', 'ر': 'R', 'س': 'S', 'ص': 'X', 'ط': 'T', 'ع': 'E', 'ق': 'G', 'ك': 'K', 'ل': 'L', 'م': 'Z', 'ن': 'N', 'ه': 'H', 'و': 'U', 'ى': 'V' };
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
const dark = { c1: '#ffffff', c2: '#1c1c20', c5: '#1c1c20' };
const COUNTRY_PRESETS = { sa: { ...dark, c3: '#ffffff', num: '1234', latin: 'barlowc' }, sport: { ...dark, c3: '#ffffff', num: '4211', latin: 'archivo' },
  qa: { ...dark, c3: '#8a1538', num: '123456', latin: 'archivo' }, kw: { ...dark, c3: '#1c1c20', num: '12345', latin: 'archivo' },
  ae: { ...dark, c3: '#c8102e', num: '1234', latin: 'barlowc' }, us: { c1: '#ffffff', c2: '#1b3a8a', c5: '#1b3a8a', c3: '#ffffff', num: '1234', latin: 'barlowc' } };
// plate-size presets set the height as a share of the width
const PLATE_SIZES = { saN: { hp: 46 }, saW: { hp: 36 }, saL: { hp: 24 }, us: { hp: 50 } };


// «ميدالية بشكل لوحة مركبة»: a keychain-size car plate in simplified Gulf or US layouts.
export const carPlate = {
  nameKey: 'num',
  tabs: [
    tab('الدولة والأرقام', 'Country & numbers',
      { ...sel('country', 'الدولة', 'Country', 'sa', [['sa', 'السعودية', 'Saudi Arabia'], ['us', 'أمريكية', 'United States'],
        ['sport', 'سعودية رياضية (أرقام وحروف لاتينية كبيرة)', 'Saudi sport (large Latin digits and letters)'], ['qa', 'قطر', 'Qatar'], ['kw', 'الكويت', 'Kuwait'], ['ae', 'الإمارات', 'UAE']]),
        // choosing a country sets its numbers and colours, as the reference does
        presets: COUNTRY_PRESETS },
      txt('num', 'الأرقام', 'Numbers', '1234', 7),
      { ...sel('lmode', 'أكتب حروف اللوحة بـ', 'Type the plate letters in', 'ar', [['ar', 'العربي (والإنجليزي يطلع تلقائياً)', 'Arabic (the Latin twins are added)'],
        ['en', 'الإنجليزي (والعربي يطلع تلقائياً)', 'Latin (the Arabic twins are added)'], ['free', 'حر: أكتب العربي والإنجليزي كل واحد لحاله', 'Free: type the Arabic and the Latin separately']]), when: isCountry('sa') },
      { ...txt('saLetters', 'الحروف (حتى 3 من: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'Letters (up to 3 of: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'ا ب ج', 8), when: p => p.country === 'sa' && p.lmode === 'ar' },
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
      font('latin', 'خط الأرقام والحروف اللاتينية', 'Font for digits and Latin letters', 'barlowc', ['barlowc', 'archivo', 'roboto', 'inter', 'cairo']),
      font('arabic', 'خط الأرقام والحروف العربية', 'Font for Arabic digits and letters', 'kufi', ['kufi', 'kufi4', 'kufi9', 'kufi8', 'plexar', 'almarai', 'cairo', 'reemkufi']),
      { ...sel('order', 'ترتيب الحروف العربية', 'Arabic letter order', 'match', [['match', 'فوق نظيرها الإنجليزي مباشرة', 'Each over its Latin twin'],
        ['mirror', 'معكوس مثل اللوحة الحقيقية', 'Mirrored, as on a real plate']]), when: isCountry('sa') },
      { ...sel('adig', 'شكل الأرقام العربية (لوحة السعودية)', 'Arabic digit shape (Saudi plate)', 'font', [['font', 'من الخط', 'From the font'],
        ['drawn', 'مرسومة (مستديرة عريضة)', 'Drawn (round and wide)']]), when: isCountry('sa') },
      rng('bold', 'تثخين الأرقام والحروف (مم)', 'Digits and letters bolder by (mm)', 0.4, 0, 1.2, 0.1),
      rng('thin', 'تنحيف الأرقام (مم) — يوازنها مع الحروف', 'Digits thinner by (mm) — balances them with the letters', 0, 0, 1.6, 0.1)),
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
    tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكتابة', 'Text', '#1c1c20'), col('c5', 'الإطار', 'Frame', '#1c1c20'),
      col('c3', 'الشريط (بلون اللوحة = بدون قطعة)', 'Strip (the plate colour = no separate piece)', '#ffffff'), col('c4', 'كتابة الشريط', 'Strip text', '#ffffff')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const sa = p.country === 'sa', sport = p.country === 'sport', num = toLatinDigits(p.num), H = p.W * p.hp / 100;
    // the Saudi plate thickens its characters by half the setting, as the reference does with its plate letters
    const bold = sa ? p.bold * 0.5 : p.bold;
    // as in the reference, the width is that of the numbers and letters; the Saudi strip is added beside them
    // as in the reference, a Saudi plate with four digits grows by a third of its digits' room, so they keep their size
    const fi = p.fi, thinL = Math.max(0.6, p.fl * 0.5), m = fi + p.fl + 1.2 + (p.double ? 0.8 + thinL : 0), UU0 = p.W - (fi + p.fl) - m;
    const PEX = sa && p.stripPos !== 'middle' && num.length >= 4 ? UU0 * 0.86 * 4 / 7 / 3 : 0, W = p.W + PEX;
    const free = sa && p.lmode === 'free';
    await Promise.all([S.loadFont('archivo', 'KSA'), S.loadFont(p.latin, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789' + (free ? p.freeEn.toUpperCase() : '')),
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
    const xl = -W / 2 + m, xr = W / 2 - m, yt = H / 2 - m, yb = -H / 2 + m;
    const ink = [], inkD = [], stripInk = [], lines = [], strips = [];   // inkD: digits, which can be made thinner
    const put = (list, text, font, cx, cy, bw, bh, o = {}) => { const it = text && fit(S, text, font, bh * 0.8, bw * 0.9, o); if (it) list.push(c => it.draw(c, cx, cy)); };
    const vline = x => lines.push([x - p.dl / 2, yb, p.dl, yt - yb]);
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
      // the reference's layout: the digits take 4/7 of the room beside the strip, the letters the rest; every
      // digit and letter has its own column, the Arabic one over its Latin one, all of a row one height
      const mid = p.stripPos === 'middle', Hi = yt - yb, fe = W / 2 - fi - p.fl, UU = mid ? xr - xl : fe - xl;
      const sw = PEX ? UU0 * 0.14 : UU * (mid ? 0.12 : 0.14), R = UU - sw, dw = PEX ? UU0 * 0.86 * 4 / 7 * 4 / 3 : R * 4 / 7, lw = R - dw;
      const dcx = xl + dw / 2, scx = mid ? xl + dw + sw / 2 : xl + dw + lw + sw / 2, lcx = mid ? xl + dw + sw + lw / 2 : xl + dw + lw / 2;
      const gp = p.gap / 100, ry = Hi * (gp + (0.43 - gp) / 2), rows = [ry, -ry], rh = Hi * (0.43 - gp);
      // each character is sized so that with the thickening added it is h tall and at most w wide
      const gD = Math.max(0, bold - p.thin), gL = bold;
            const one = (list, ch, font, x, y, h, w, o) => { const gr = list === inkD ? gD : gL, it = fit(S, ch, font, h - 2 * gr, w - 2 * gr, o); if (it) list.push(c => it.draw(c, x, y)); };
      const digits = num.slice(0, 4).split(''), nD = Math.max(digits.length, 1), cwD = dw / Math.max(nD, 3), HD = Math.min(rh, cwD * 1.08);
      digits.forEach((d, i) => {
        const x = dcx + (i - (nD - 1) / 2) * cwD;
        one(inkD, d, p.latin, x, rows[1], HD * 0.87, cwD * 0.92);
        if (p.adig === 'font') one(inkD, toArabicDigits(d), p.arabic, x, rows[0], HD * 0.72, cwD * 0.92);
        else inkD.push(c => strokeDigit(c, d, x, rows[0], HD * 0.87 - 2 * gD, HD * 0.15));
      });
      // Arabic letters share one size (an alef 0.74 of the row's letter height, as the reference's are) and one
      // baseline, the row's ink centred on the row
      const arabicRow = (chars, xs, h, w) => {
        const alef = S.textItem('ا', p.arabic, { height: h * 0.74 - 2 * gL });
        w -= 2 * gL;
        const its = chars.map(ch => { const it = S.textItem(ch, p.arabic, { k: alef.k }); return it.w > w ? S.textItem(ch, p.arabic, { k: alef.k * w / it.w }) : it; });
        if (!its.length) return;
        const top = Math.max(...its.map(it => it.base + it.h / 2)), bot = Math.min(...its.map(it => it.base - it.h / 2)), line = rows[0] - (top + bot) / 2;
        its.forEach((it, i) => ink.push(c => it.draw(c, xs[i], line + it.base)));
      };
      if (free && !p.sep) {
        one(ink, p.freeAr.trim(), p.arabic, lcx, rows[0], rh, lw * 0.9);
        one(ink, p.freeEn.trim().toUpperCase(), p.latin, lcx, rows[1], rh, lw * 0.9);
      } else if (free) {                               // one column per character, the Arabic read right to left
        const n = Math.max(ar.length, la.length, 3), cw = lw / n, HF = Math.min(rh, cw * 1.1);
        arabicRow(ar, ar.map((_, i) => lcx + ((ar.length - 1) / 2 - i) * cw), HF, cw * 0.92);
        la.forEach((ch, i) => one(ink, ch, p.latin, lcx + (i - (la.length - 1) / 2) * cw, rows[1], HF, cw * 0.92));
      } else {
        const nL = Math.max(la.length, 1), cwL = lw / Math.max(nL, 3), HL = Math.min(rh, cwL * 1.1), xs = la.map((_, i) => lcx + (i - (nL - 1) / 2) * cwL);
        la.forEach((ch, i) => one(ink, ch, p.latin, xs[i], rows[1], HL * 0.88, cwL * 0.92));
        // over its own Latin letter, or mirrored as on a real plate
        arabicRow(p.order === 'mirror' ? [...ar].reverse() : ar, xs, HL, cwL * 0.92);
      }
      // the strip: K, S and A stacked (raised a little when a mark sits under them), in Archivo as there, in the
      // text's colour, or in the strip text's when the strip has a colour of its own
      const kl = p.c3.toLowerCase() !== p.c1.toLowerCase() ? stripInk : ink;
      const ky = Hi * p.ksaY / 100 + (p.mark !== 'none' ? Hi * 0.1 : 0);
      // (their font size is 0.18 of the box's height, narrowed to 0.7 of the strip if need be)
      const kk = Math.min(Hi * 0.18 / 100, ...['K', 'S', 'A'].map(ch => S.textItem(ch, 'archivo', { width: sw * 0.7 }).k));
      ['K', 'S', 'A'].forEach((ch, i) => { const it = S.textItem(ch, 'archivo', { k: kk }); kl.push(c => it.draw(c, scx, ky + Hi * (0.22 - i * 0.22))); });
      if (p.mark !== 'none') {
        const r = Hi * 0.05, my = -Hi * 0.38;
        kl.push(c => { c.beginPath(); if (p.mark === 'circle') c.arc(scx, my, r, 0, Math.PI * 2); else { c.moveTo(scx - r, my + r * 0.8); c.lineTo(scx + r, my + r * 0.8); c.lineTo(scx, my - r * 0.9); c.closePath(); } c.fill(); });
      }
      strips.push([scx - sw / 2, yb, sw, Hi]);
      // the strip's edge always; the row line and the digits' edge as the boxes' lines
      const fT = H / 2 - fi - p.fl + 0.05, fL = -fe - 0.05, full = x => lines.push([x - p.dl / 2, -fT, p.dl, 2 * fT]);
      full(scx - sw / 2); if (mid) full(scx + sw / 2);
      if (p.cells) {
        if (mid) { lines.push([fL, -p.dl / 2, xl + dw - fL, p.dl], [xl + dw + sw, -p.dl / 2, fe + 0.05 - (xl + dw + sw), p.dl]); }
        else { lines.push([fL, -p.dl / 2, scx - sw / 2 - fL, p.dl]); full(xl + dw); }
      }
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
    let text = join([grow(drawAll(ink), bold), grow(drawAll(inkD), bold - p.thin), lines.length && S.draw(g, c => lines.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h)))]);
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
    // a strip in the plate's own colour is no separate piece (the reference's default Saudi strip)
    const stripF = strips.length && p.c3.toLowerCase() !== p.c1.toLowerCase() ? S.draw(g, c => strips.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h))) : null;
    let stripText = drawAll(stripInk);
    if (stripText && p.bold) stripText = S.intersect(S.offset(stripText, p.bold * 0.6), S.offset(stripF, -0.4));
    if (text && stripF) text = S.subtract(text, S.offset(stripF, 0.01));
    if (text) text = S.subtract(text, S.offset(frame, 0.05));        // letters and frame have their own heights
    const cut = (f, d = 0) => (f && cutAll ? S.subtract(f, d ? S.offset(cutAll, d) : cutAll) : f);
    const { T, lh, fh } = p;
    // [label, file, colour, [[field, z0, z1, on the bed]]]
    const layers = [
      ['اللوحة', 'plate', p.c1, [[cut(stripF ? S.subtract(outline, stripF) : outline), 0, T, true]]],
      ['الإطار', 'rim', p.c5, [[cut(frame), T - SEAM, T + fh]]],
      ['الكتابة', 'text', p.c2, [[cut(text, 1.2), T - SEAM, T + lh]]],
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
