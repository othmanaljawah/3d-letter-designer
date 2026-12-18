// ===== Models with their own settings panel (the "letter and name" group) =====
// Each kit has tabs of controls (rendered by script.js) and an async build(p, S)
// that returns print-ready parts in mm, lying flat (z = 0 is the bed).
// S is shapes.js, passed in so this file loads without three.js (store.js uses
// the schemas to validate saved designs).
// The settings were catalogued from the reference site (docs/MODEL-CATALOGUE.md);
// labels are our own wording.
import { LETTER_OK, FONTS } from './data.js';
import { encodeQR } from './qr.js';

// ---------- control helpers ----------
const rng = (k, ar, en, def, min, max, step = 1) => ({ k, type: 'rng', label: [ar, en], def, min, max, step });
const sel = (k, ar, en, def, opts) => ({ k, type: 'sel', label: [ar, en], def, opts });
const font = (k, ar, en, def, keys) => ({ k, type: 'font', label: [ar, en], def, opts: keys });
const txt = (k, ar, en, def, max = 30) => ({ k, type: 'text', label: [ar, en], def, max });
const letter = (k, ar, en, def) => ({ k, type: 'letter', label: [ar, en], def });
const chk = (k, ar, en, def) => ({ k, type: 'chk', label: [ar, en], def });
const col = (k, ar, en, def) => ({ k, type: 'color', label: [ar, en], def });
const tab = (ar, en, ...c) => ({ t: [ar, en], c });

const SCRIPT = ['pacifico', 'lobster', 'kaushan', 'dancing', 'ruqaa', 'rakkas', 'lemonada', 'marhey'];
const ARABIC = ['ruqaa', 'rakkas', 'lalezar', 'reemkufi', 'amiri', 'cairo', 'elmessiri', 'marhey', 'tajawal'];
const LATIN_SCRIPT = ['pacifico', 'lobster', 'dancing', 'kaushan'];
const COLLEGE = ['graduate', 'alfaslab', 'abril', 'playfair', 'bebas', 'titan', 'rakkas', 'cairo', 'lalezar'];
const FOOT = rng('foot', 'تصغير الطبقة الأولى (مم) — يمنع انتفاخها على السرير، 0 يلغيه', 'First-layer shrink (mm) — stops it bulging on the bed, 0 = off', 0.3, 0, 0.8, 0.05);
const PRINT_TAB = tab('تحسينات الطباعة', 'Print fixes', FOOT);

// ---------- shared helpers for builds ----------
// Two solids of one part that only touch would share corners once the export
// welds vertices, leaving edges with 3–4 faces that slicers report as errors.
// So pieces stacked on (or set beside) each other overlap by this much instead.
const SEAM = 0.02;
const box = items => {          // items: [{ cx, cy, bw, bh, pad }]
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const it of items) {
    const p = it.pad ?? 0;
    b.x0 = Math.min(b.x0, it.cx - it.bw / 2 - p); b.x1 = Math.max(b.x1, it.cx + it.bw / 2 + p);
    b.y0 = Math.min(b.y0, it.cy - it.bh / 2 - p); b.y1 = Math.max(b.y1, it.cy + it.bh / 2 + p);
  }
  return b;
};
const part = (label, file, color, geometry, group = 'Model') => (geometry ? { label, file, color, geometry, group } : null);

// A letter with a name across it, as a flat keychain or tag.
// Shared by «ميدالية حرف واسم» and the first style of «حرف كبير مع اسم».
async function letterTag(S, o) {
  await Promise.all([S.loadFont(o.lfont, o.letter), S.loadFont(o.nfont, o.name || 'A')]);
  const L = S.textItem(o.letter, o.lfont, { height: o.H, sx: o.sx });
  const N = o.name.trim() ? S.textItem(o.name.trim(), o.nfont, { width: L.w * o.nw / 100, rot: o.rot }) : null;
  const top = L.h / 2 + Math.max(0, o.lbold);
  const ringR = o.hr + 2.4, ringY = top + o.hr * 0.7;
  const ny = L.h / 2 - L.h * o.ny / 100;
  const pad = 3 + Math.max(0, o.lbold) + o.sw + o.nb;
  const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad }, ...(N ? [{ cx: 0, cy: ny, bw: N.bw, bh: N.bh, pad }] : []),
    ...(o.ring ? [{ cx: 0, cy: ringY, bw: 2 * ringR, bh: 2 * ringR, pad: 2 }] : [])]));
  let Lf = S.draw(g, c => L.draw(c, 0, 0));
  if (o.lbold) Lf = S.redist(S.offset(Lf, o.lbold));
  Lf = S.round(Lf, o.rc);
  let body = Lf;
  if (o.ring) body = S.subtract(S.union(Lf, S.circle(g, 0, ringY, ringR)), S.circle(g, 0, ringY, o.hr));
  let Nf = null, B = null;
  if (N) {
    Nf = S.draw(g, c => N.draw(c, 0, ny));
    if (o.nb) Nf = S.offset(Nf, o.nb);
    B = S.offset(Nf, o.sw);
  }
  const T = o.T, rimH = o.rimH;
  const letterGeo = [S.extrude(B ? S.subtract(body, B) : body, 0, T, o.foot)];
  if (rimH > 0) {
    let rim = S.subtract(Lf, S.offset(Lf, -o.rimW));
    if (B) rim = S.subtract(rim, B);
    letterGeo.push(S.extrude(rim, T - SEAM, T + rimH));
  }
  return [
    part(o.labels[0], 'letter', o.c1, S.merge(letterGeo)),
    B && part(o.labels[1], 'backing', o.c2, S.extrude(S.subtract(B, Nf), 0, T + o.sh, o.foot)),
    Nf && part(o.labels[2], 'name', o.c3, S.extrude(Nf, 0, T + o.sh + o.nameH, o.foot)),
  ].filter(Boolean);
}

// ===== Group B: flat plates with text and symbols =====
const ALL_FONTS = Object.keys(FONTS);
const SYMBOLS = [['none', 'بدون', 'None'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['moon', 'هلال', 'Crescent'],
  ['crescentStar', 'هلال ونجمة', 'Crescent and star'], ['sun', 'شمس', 'Sun'], ['crown', 'تاج', 'Crown'], ['gem', 'جوهرة', 'Gem'],
  ['flower', 'وردة', 'Flower'], ['leaf', 'ورقة شجر', 'Leaf'], ['seedling', 'نبتة', 'Seedling'], ['cloud', 'غيمة', 'Cloud'],
  ['drop', 'قطرة', 'Drop'], ['note', 'نوتة موسيقية', 'Music note'], ['paw', 'أثر قطة', 'Paw print'], ['sparkle', 'لمعة', 'Sparkle'],
  ['house', 'بيت', 'House'], ['lantern', 'فانوس', 'Lantern']];
const symSel = (k, ar, en, def) => sel(k, ar, en, def, SYMBOLS);
const PLATES = {
  rect: ['مستطيل بزوايا ناعمة', 'Rounded rectangle'], square: ['مربع حاد', 'Square'], squircle: ['مربع ناعم', 'Soft square'], pill: ['كبسولة', 'Pill'],
  circle: ['دائرة', 'Circle'], oval: ['بيضاوي', 'Oval'], hexagon: ['سداسي', 'Hexagon'], octagon: ['ثماني', 'Octagon'],
  diamond: ['معيّن', 'Diamond'], heart: ['قلب', 'Heart'], star: ['نجمة', 'Star'], star8: ['نجمة ثمانية', 'Eight-point star'],
  shield: ['درع', 'Shield'], arch: ['قوس', 'Arch'], cloud: ['غيمة', 'Cloud'], seal: ['ختم مسنّن', 'Scalloped seal'],
  scallop8: ['وردة', 'Flower'], flower12: ['زهرة ١٢ بتلة', '12-petal flower'], house: ['بيت', 'House'],
  bubble: ['فقاعة كلام', 'Speech bubble'], leaf: ['ورقة شجر', 'Leaf'], tag: ['بطاقة تعليق', 'Tag'],
};
const plateSel = (k, ar, en, def, keys) => sel(k, ar, en, def, keys.map(x => [x, ...PLATES[x]]));
const STYLES = [['classic', 'كلاسيكي: اسم بارز على قاعدة', 'Classic: raised name on a base'],
  ['puffy', 'منفوخ: حروف سميكة ومستديرة', 'Puffy: thick rounded letters'],
  ['sticker', 'ستيكر: الاسم والقاعدة بنفس الارتفاع', 'Sticker: name flush with the base']];
// Text h mm high, narrowed to maxW if it is wider; null when empty.
function fit(S, text, font, h, maxW, o = {}) {
  const t = (text ?? '').trim();
  if (!t) return null;
  const it = S.textItem(t, font, { height: h, ...o });
  return maxW && it.w > maxW ? S.textItem(t, font, { width: maxW, ...o }) : it;
}
// Centres of lines stacked top to bottom with `gap` mm between them, the block centred on y0.
function stack(items, gap, y0 = 0) {
  const live = items.filter(Boolean);
  let y = y0 + (live.reduce((s, it) => s + it.bh, 0) + gap * Math.max(0, live.length - 1)) / 2;
  return items.map(it => { if (!it) return 0; const c = y - it.bh / 2; y -= it.bh + gap; return c; });
}
const sq = (S, g, x, y, w, h) => S.draw(g, c => c.fillRect(x - w / 2, y - h / 2, w, h));   // rectangle centred on (x, y)

// A name on a base that follows the letters, with a keyring loop or a cable clip.
// Shared by «ميدالية الاسم» and «وسم اسم للشاحن».
async function nameTag(S, o) {
  const name = (o.caps ? o.name.toUpperCase() : o.name).trim();
  if (!name) return [];
  await S.loadFont(o.font, name);
  const puff = o.style === 'puffy' ? o.puff : 0, grow = o.bold + puff;
  const N = S.textItem(name, o.font, { height: o.size, spacing: o.spacing });
  const symS = o.sym && o.sym !== 'none' ? o.size * o.symPct / 100 : 0;
  const gap = 1.5 + grow, sides = symS ? (o.where === 'both' ? [-1, 1] : [1]) : [];
  const halfW = N.w / 2 + (symS ? gap + symS : 0), halfH = Math.max(N.h, symS) / 2;
  const margin = o.margin + puff, clip = o.clip;
  const R = clip ? clip.d / 2 + clip.fit + 1.6 : o.hr + o.wall, hole = clip ? clip.d / 2 + clip.fit : o.hr;
  const where = clip ? 'left' : o.ring;
  const rc = where === 'none' ? null : where === 'top' ? [0, halfH + grow + margin + R * 0.55]
    : [(where === 'right' ? 1 : -1) * (halfW + grow + margin + R * 0.55), 0];
  const ex = halfW + grow + margin + 2 * R + 3, ey = halfH + grow + margin + 2 * R + 3;
  const g = S.grid({ x0: -ex, y0: -ey, x1: ex, y1: ey });
  let Tf = S.draw(g, c => N.draw(c, 0, 0));
  if (grow) Tf = S.offset(Tf, grow);
  if (symS) Tf = S.union(Tf, S.symbol(g, o.sym, sides.map(s => [s * (N.w / 2 + gap + symS / 2), 0]), symS));
  let base = S.close(S.offset(Tf, margin), 1.5), ringF = null;
  if (rc) {
    const slot = clip && sq(S, g, rc[0] - R / 2 - 0.5, rc[1], R + 1, clip.d * 0.8);   // the cable snaps in through it
    const cut = f => { f = S.subtract(f, S.circle(g, rc[0], rc[1], hole)); return slot ? S.subtract(f, slot) : f; };
    ringF = cut(S.circle(g, rc[0], rc[1], R));
    base = cut(S.union(base, S.circle(g, rc[0], rc[1], R)));
  }
  const T = o.T, top = T + o.relief * (o.style === 'puffy' ? 1.6 : 1);
  const clipGeo = clip && ringF ? S.extrude(ringF, T - SEAM, T + clip.cap + o.relief) : null;
  if (o.style === 'sticker') {
    return [part(o.labels[0], 'base', o.c1, S.merge([S.extrude(S.subtract(base, Tf), 0, T, o.foot), clipGeo])),
      part(o.labels[1], 'name', o.c2, S.extrude(Tf, 0, T, o.foot))].filter(Boolean);
  }
  return [part(o.labels[0], 'base', o.c1, S.merge([S.extrude(base, 0, T, o.foot), clipGeo])),
    part(o.labels[1], 'name', o.c2, S.extrude(Tf, T - SEAM, top))].filter(Boolean);
}

const PHRASES = [['basmala', 'بسم الله الرحمن الرحيم'], ['mashallah', 'ما شاء الله تبارك الله'], ['hamd', 'الحمد لله'],
  ['tawakkul', 'توكلت على الله'], ['bayt', 'اللهم بارك لنا في بيتنا'], ['rabbi', 'رب اشرح لي صدري']];
// 5×7 block letters: per character, seven rows of five bits (base 32).
const PIXEL_FONT = Object.fromEntries(('Aehhvhhh Buhhuhhu Cehggghe Duhhhhhu Evgguggv Fvgguggg Gehgnhhf Hhhhvhhh Ie44444e J72222ic '
  + 'Khikokih Lggggggv Mhrllhhh Nhhpljhh Oehhhhhe Puhhuggg Qehhhlid Ruhhukih Sfgge11u Tv444444 Uhhhhhhe Vhhhhha4 Whhhllla '
  + 'Xhha4ahh Yhhha444 Zv1248gv 0ehjlphe 14c4444e 2eh1248v 3v2421he 426aiv22 5vgu11he 668guhhe 7v124888 8ehhehhe 9ehhf12c')
  .split(' ').map(s => [s[0], [...s.slice(1)].map(ch => parseInt(ch, 32))]));

const PLATE_KITS = {
  // «قرص خلفي للجوال بالاسم»: a disc with a raised rim and name, for a phone grip.
  grip: {
    nameKey: 'name',
    tabs: [
      tab('الاسم والشكل', 'Name & shape',
        txt('name', 'الاسم (المسافة تقسمه لسطرين)', 'Name (a space splits it into two lines)', 'LUNA', 16),
        font('font', 'الخط', 'Font', 'titan', ['titan', 'fredoka', 'pacifico', 'lobster', 'lemonada', 'marhey', 'lalezar', 'ruqaa']),
        plateSel('shape', 'الشكل', 'Shape', 'scallop8', ['scallop8', 'circle', 'heart', 'squircle']),
        rng('D', 'القطر (مم)', 'Diameter (mm)', 42, 34, 56)),
      tab('الطباعة', 'Print',
        rng('T', 'سماكة القرص (مم)', 'Disc thickness (mm)', 3, 2.4, 5, 0.1),
        chk('recess', 'تجويف في الظهر لقاعدة المسكة (1 مم)', 'Recess in the back for the grip base (1 mm)', true)),
      tab('الألوان', 'Colours', col('c1', 'القرص', 'Disc', '#f6c1d6'), col('c2', 'الحافة', 'Rim', '#ffffff'), col('c3', 'الاسم', 'Name', '#7a2c4f')),
    ],
    async build(p, S) {
      const words = p.name.trim().split(/\s+/).filter(Boolean);
      const lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : words;
      await S.loadFont(p.font, p.name || 'A');
      const D = p.D, lh = lines.length > 1 ? D * 0.2 : D * 0.28;
      const items = lines.map(l => fit(S, l, p.font, lh, D * 0.64));
      const g = S.grid({ x0: -D / 2 - 2, y0: -D / 2 - 2, x1: D / 2 + 2, y1: D / 2 + 2 });
      const disc = S.plate(g, p.shape, 0, 0, D, D);
      const ys = stack(items, lh * 0.22, p.shape === 'heart' ? D * 0.06 : 0);
      const name = items.length ? S.intersect(S.offset(S.draw(g, c => items.forEach((it, i) => it.draw(c, 0, ys[i]))), 0.2), S.offset(disc, -2.2)) : null;
      const body = p.recess
        ? S.merge([S.extrude(S.subtract(disc, S.circle(g, 0, 0, Math.min(D * 0.36, 17))), 0, 1), S.extrude(disc, 1 - SEAM, p.T)])
        : S.extrude(disc, 0, p.T);
      return [
        part('القرص', 'disc', p.c1, body),
        part('الحافة', 'rim', p.c2, S.extrude(S.subtract(disc, S.offset(disc, -1.6)), p.T - SEAM, p.T + 0.8)),
        name && part('الاسم', 'name', p.c3, S.extrude(name, p.T - SEAM, p.T + 0.8)),
      ].filter(Boolean);
    },
  },

  // «ميدالية الاسم»: a name keychain whose base follows the letters.
  medallion: {
    nameKey: 'name',
    tabs: [
      tab('الكتابة', 'Text',
        sel('style', 'الستايل', 'Style', 'classic', STYLES),
        txt('name', 'الاسم', 'Name', 'نورة', 20),
        chk('caps', 'حروف إنجليزية كبيرة', 'Latin capitals', false),
        font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'rakkas', 'lalezar', 'marhey', 'lemonada', 'pacifico', 'lobster', 'fredoka', 'titan']),
        rng('size', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 18, 10, 40),
        rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.3, 0, 2, 0.1),
        rng('puff', 'النفخ في الستايل المنفوخ (مم)', 'Puff in the puffy style (mm)', 1, 0, 3, 0.1),
        rng('spacing', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.3, 0.01),
        symSel('sym', 'رمز بجانب الاسم', 'Symbol beside the name', 'none'),
        sel('where', 'مكان الرمز', 'Symbol position', 'one', [['one', 'جهة واحدة', 'One side'], ['both', 'الجهتين', 'Both sides']]),
        rng('symPct', 'حجم الرمز % من الحروف', 'Symbol size, % of the letters', 80, 40, 140, 5)),
      tab('الشكل', 'Shape',
        rng('T', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 1.6, 5, 0.1),
        rng('margin', 'هامش القاعدة حول الحروف (مم)', 'Base margin round the letters (mm)', 2, 1, 5, 0.1),
        rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 0.8, 0.3, 2.5, 0.1),
        sel('ring', 'مكان الحلقة', 'Loop position', 'left', [['left', 'يسار', 'Left'], ['top', 'فوق', 'Top'], ['right', 'يمين', 'Right'], ['none', 'بدون', 'None']]),
        rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2.2, 1.5, 3.5, 0.1),
        rng('wall', 'سماكة جدار الحلقة (مم)', 'Loop wall (mm)', 2, 1.2, 4, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#1b2a41'), col('c2', 'الاسم', 'Name', '#ffffff')),
      PRINT_TAB,
    ],
    build: (p, S) => nameTag(S, { ...p, labels: ['القاعدة', 'الاسم'] }),
  },

  // «لوحة وأشكال»: a plate in one of many shapes with two lines of text and a symbol.
  plaque: {
    nameKey: 't1',
    tabs: [
      tab('الشكل', 'Shape',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'rect', ['rect', 'pill', 'oval', 'hexagon', 'octagon', 'diamond', 'heart', 'star', 'shield', 'arch', 'cloud', 'seal', 'house', 'bubble', 'tag']),
        rng('W', 'العرض (مم)', 'Width (mm)', 70, 30, 120),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 46, 20, 100),
        rng('B', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.1),
        sel('hole', 'ثقب تعليق', 'Hanging hole', 'none', [['none', 'بدون', 'None'], ['top', 'فوق', 'Top'], ['left', 'يسار', 'Left']]),
        chk('rim', 'حافة بارزة', 'Raised rim', true),
        rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.8, 0.8, 4, 0.1),
        rng('rimH', 'ارتفاع الحافة (مم)', 'Rim height (mm)', 1, 0.4, 2.5, 0.1)),
      tab('الكتابة', 'Text',
        txt('t1', 'النص الرئيسي', 'Main text', 'اسمك', 30), font('f1', 'خطه', 'Its font', 'lalezar', ALL_FONTS),
        rng('s1', 'حجمه (مم)', 'Its size (mm)', 16, 6, 40), rng('y1', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 0, -40, 40, 0.5),
        txt('t2', 'سطر ثانٍ', 'Second line', '', 40), font('f2', 'خطه', 'Its font', 'tajawal', ALL_FONTS),
        rng('s2', 'حجمه (مم)', 'Its size (mm)', 8, 4, 30), rng('y2', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', -14, -40, 40, 0.5),
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.2, 0.4, 2.5, 0.1)),
      tab('الرمز', 'Symbol',
        symSel('sym', 'الرمز', 'Symbol', 'heart'), rng('ss', 'حجمه (مم)', 'Its size (mm)', 12, 4, 40),
        rng('ys', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 14, -40, 40, 0.5),
        rng('sH', 'ارتفاعه (مم)', 'Its height (mm)', 1.2, 0.4, 2.5, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الحافة', 'Rim', '#1b2a41'), col('c3', 'الكتابة', 'Text', '#1b2a41'), col('c4', 'الرمز', 'Symbol', '#e63946')),
      PRINT_TAB,
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.f1, p.t1 || 'A'), S.loadFont(p.f2, p.t2 || 'A')]);
      const { W, H, B } = p, g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
      let pl = S.plate(g, p.shape, 0, 0, W, H), keep = null;
      if (p.hole !== 'none') {
        const [hx, hy] = p.hole === 'top' ? [0, H / 2 - 4.5] : [-W / 2 + 4.5, 0];
        pl = S.subtract(pl, S.circle(g, hx, hy, 2.2)); keep = S.circle(g, hx, hy, 4.6);
      }
      let inner = S.offset(pl, -(p.rim ? p.rimW + 1 : 1.5));
      if (keep) inner = S.subtract(inner, keep);
      const maxW = W - 2 * (p.rim ? p.rimW : 0) - 8;
      const t1 = fit(S, p.t1, p.f1, p.s1, maxW), t2 = fit(S, p.t2, p.f2, p.s2, maxW);
      const text = t1 || t2 ? S.intersect(S.draw(g, c => { t1?.draw(c, 0, p.y1); t2?.draw(c, 0, p.y2); }), inner) : null;
      let sym = p.sym !== 'none' ? S.intersect(S.symbol(g, p.sym, [[0, p.ys]], p.ss), inner) : null;
      if (sym && text) sym = S.subtract(sym, S.offset(text, 0.6));
      return [
        part('اللوحة', 'plate', p.c1, S.extrude(pl, 0, B, p.foot)),
        p.rim && part('الحافة', 'rim', p.c2, S.extrude(S.subtract(pl, S.offset(pl, -p.rimW)), B - SEAM, B + p.rimH)),
        text && part('الكتابة', 'text', p.c3, S.extrude(text, B - SEAM, B + p.tH)),
        sym && part('الرمز', 'symbol', p.c4, S.extrude(sym, B - SEAM, B + p.sH)),
      ].filter(Boolean);
    },
  },

  // «علامات نباتات»: up to 12 stakes with a named head, laid out on the bed.
  markers: {
    tabs: [
      tab('الأسماء', 'Names',
        txt('names', 'أسماء النباتات: افصل بفاصلة (حتى 12)، و«|» لسطر ثانٍ', 'Plant names: comma-separated (up to 12), “|” for a second line', 'نعناع, ريحان, بقدونس, طماطم | كرزية', 200),
        symSel('sym', 'رمز على كل علامة', 'Symbol on each marker', 'seedling'),
        font('font', 'الخط', 'Font', 'lalezar', ALL_FONTS),
        rng('size', 'حجم الكتابة (مم)', 'Text size (mm)', 9, 5, 16, 0.5)),
      tab('شكل العلامة', 'Marker shape',
        plateSel('shape', 'شكل الرأس', 'Head shape', 'rect', ['rect', 'oval', 'leaf', 'tag', 'heart', 'cloud', 'seal', 'house', 'bubble']),
        chk('frame', 'إطار بارز حول الرأس', 'Raised frame round the head', true),
        rng('W', 'عرض الرأس (مم)', 'Head width (mm)', 34, 20, 60),
        rng('H', 'ارتفاع الرأس (مم)', 'Head height (mm)', 26, 16, 50),
        rng('L', 'طول الوتد (مم)', 'Stake length (mm)', 90, 40, 160, 5),
        rng('sw', 'عرض الوتد (مم)', 'Stake width (mm)', 7, 4, 12, 0.5),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 2.4, 1.6, 4, 0.1),
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 0.8, 0.4, 2, 0.1),
        rng('cols', 'عدد الأعمدة على السرير', 'Columns on the bed', 2, 1, 6)),
      tab('الألوان', 'Colours', col('c1', 'العلامة', 'Marker', '#2d6a4f'), col('c2', 'الكتابة والإطار', 'Text and frame', '#ffffff')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const list = p.names.split(/[,،]/).map(x => x.trim()).filter(Boolean).slice(0, 12);
      if (!list.length) return [];
      await S.loadFont(p.font, list.join(' '));
      const { W, H, L, sw, T } = p, cols = Math.min(p.cols, list.length), rows = Math.ceil(list.length / cols);
      const symS = p.sym !== 'none' ? Math.min(H * 0.5, p.size * 1.5) : 0;
      const bodies = [], tops = [];
      list.forEach((nm, i) => {
        const [a, b] = nm.split('|').map(x => x.trim());
        const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - L - 2, x1: W / 2 + 2, y1: H / 2 + 2 }, 900);
        const head = S.plate(g, p.shape, 0, 0, W, H);
        const stake = S.draw(g, c => {
          c.beginPath(); c.moveTo(-sw / 2, -H / 2 + 2); c.lineTo(sw / 2, -H / 2 + 2); c.lineTo(sw / 2, -H / 2 - L + sw);
          c.lineTo(0, -H / 2 - L); c.lineTo(-sw / 2, -H / 2 - L + sw); c.closePath(); c.fill();
        });
        const room = W - (p.frame ? 7 : 4) - (symS ? symS + 1.5 : 0);
        const ta = fit(S, a, p.font, p.size, room), tb = fit(S, b, p.font, p.size * 0.7, room);
        const tw = Math.max(ta?.bw ?? 0, tb?.bw ?? 0), gw = tw + (symS ? symS + 1.5 : 0), ys = stack([ta, tb], 1.2);
        // the symbol comes before the words: on the right for Arabic, on the left for Latin
        const rtl = /[\u0600-\u06FF]/.test(a ?? '');
        const tx = rtl ? -gw / 2 + tw / 2 : gw / 2 - tw / 2, sx = rtl ? gw / 2 - symS / 2 : -gw / 2 + symS / 2;
        let top = S.draw(g, c => { ta?.draw(c, tx, ys[0]); tb?.draw(c, tx, ys[1]); });
        if (symS) top = S.union(top, S.symbol(g, p.sym, [[sx, 0]], symS));
        top = S.intersect(top, S.offset(head, -(p.frame ? 2.6 : 1.4)));
        if (p.frame) top = S.union(top, S.subtract(S.offset(head, -0.9), S.offset(head, -1.9)));
        const dx = (i % cols - (cols - 1) / 2) * (W + 5), dy = ((rows - 1) / 2 - Math.floor(i / cols)) * (H + L + 6);
        bodies.push(S.extrude(S.union(head, stake), 0, T, p.foot)?.translate(dx, dy, 0));
        tops.push(S.extrude(top, T - SEAM, T + p.tH)?.translate(dx, dy, 0));
      });
      return [part('العلامات', 'markers', p.c1, S.merge(bodies)), part('الكتابة والإطار', 'text', p.c2, S.merge(tops))].filter(Boolean);
    },
  },

  // «لوحة خط عربي»: a calligraphy plaque with a frame, ornaments and an optional slot-in stand.
  calligraphy: {
    tabs: [
      tab('النص', 'Text',
        sel('phrase', 'عبارة جاهزة', 'Ready phrase', 'basmala', [...PHRASES.map(([k, t]) => [k, t, t]), ['custom', 'نص خاص (اكتبه في السطر الأول)', 'Own text (type it in line 1)']]),
        txt('l1', 'السطر الأول (للنص الخاص)', 'Line 1 (own text)', '', 60),
        txt('l2', 'السطر الثاني', 'Line 2', '', 60),
        txt('l3', 'السطر الثالث', 'Line 3', '', 60),
        font('font', 'الخط', 'Font', 'amiri', ARABIC),
        rng('s1', 'حجم السطر الأول (مم)', 'Line 1 size (mm)', 26, 10, 60),
        rng('s2', 'حجم السطر الثاني (مم)', 'Line 2 size (mm)', 16, 6, 40),
        rng('s3', 'حجم السطر الثالث (مم)', 'Line 3 size (mm)', 12, 6, 40),
        rng('vy', 'تحريك النص للأعلى (+) والأسفل (−) (مم)', 'Move the text up (+) / down (−) (mm)', 0, -40, 40)),
      tab('الشكل', 'Shape',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'arch', ['arch', 'rect', 'oval', 'shield', 'octagon', 'hexagon']),
        rng('W', 'العرض (مم)', 'Width (mm)', 180, 100, 260, 5),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 240, 120, 300, 5),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 4, 3, 8, 0.5)),
      tab('الزخرفة', 'Decoration',
        sel('frame', 'الإطار', 'Frame', 'double', [['double', 'خطّان', 'Double line'], ['single', 'خط واحد', 'Single line'], ['beads', 'حبات', 'Beads'], ['dashes', 'شرطات', 'Dashes'], ['none', 'بدون', 'None']]),
        rng('fl', 'سماكة خط الإطار (مم)', 'Frame line width (mm)', 1.2, 0.6, 3, 0.1),
        rng('fi', 'بُعد الإطار عن الحافة (مم)', 'Frame inset (mm)', 8, 3, 20, 0.5),
        sel('corners', 'زخرفة الزوايا', 'Corner ornaments', 'arcs', [['arcs', 'أقواس', 'Arcs'], ['stars', 'نجوم', 'Stars'], ['none', 'بدون', 'None']]),
        chk('divider', 'فاصل تحت السطر الأول', 'Divider under line 1', true),
        symSel('topSym', 'رمز فوق النص', 'Symbol above the text', 'star')),
      tab('القاعدة', 'Stand',
        chk('base', 'قاعدة تُركّب فيها اللوحة (قطعة منفصلة)', 'Slot-in stand (a separate piece)', false),
        rng('bx', 'طول إضافي للقاعدة (مم)', 'Extra stand length (mm)', 0, 0, 40),
        rng('bw', 'عمق القاعدة (مم)', 'Stand depth (mm)', 34, 20, 60),
        rng('bh', 'ارتفاع القاعدة (مم)', 'Stand height (mm)', 16, 10, 30),
        rng('sd', 'عمق الشق (مم)', 'Slot depth (mm)', 10, 5, 20),
        rng('clr', 'خلوص الشق (مم)', 'Slot clearance (mm)', 0.1, 0, 0.4, 0.05)),
      tab('الارتفاعات والألوان', 'Heights & colours',
        rng('bold', 'تسميك الكتابة (مم)', 'Text bolder by (mm)', 0.4, 0, 1.2, 0.1),
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.6, 0.6, 3, 0.1),
        rng('dH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.8, 0.4, 2, 0.1),
        col('c1', 'اللوحة', 'Plate', '#f3ead8'), col('c2', 'الكتابة', 'Text', '#1d3b2a'), col('c3', 'الزخرفة', 'Decoration', '#b8892b'), col('c4', 'القاعدة', 'Stand', '#1d3b2a')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const texts = [p.phrase === 'custom' ? p.l1 : PHRASES.find(x => x[0] === p.phrase)[1], p.l2, p.l3];
      await S.loadFont(p.font, texts.join(' ').trim() || 'ا');
      const { W, H, T, fi, fl } = p;
      const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
      const pl = S.plate(g, p.shape, 0, 0, W, H);
      const items = texts.map((t, i) => fit(S, t, p.font, [p.s1, p.s2, p.s3][i], W - 2 * fi - 16));
      const gap = p.divider ? 10 : 6, ys = stack(items, gap, p.vy);
      let text = S.draw(g, c => items.forEach((it, i) => it?.draw(c, 0, ys[i])));
      if (p.bold) text = S.offset(text, p.bold);
      const deco = [], ringAt = d => S.subtract(S.offset(pl, -d), S.offset(pl, -d - fl));
      if (p.frame === 'single') deco.push(ringAt(fi));
      if (p.frame === 'double') deco.push(ringAt(fi), ringAt(fi + fl + 1.8));
      if (p.frame === 'beads' || p.frame === 'dashes') {
        const r = fl * 1.1, pts = S.outlinePoints(S.offset(pl, -fi - r), p.frame === 'beads' ? r * 3 : 3);
        deco.push(S.draw(g, c => pts.forEach((q, i) => {
          if (p.frame === 'beads') { c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill(); return; }
          if (i % 2) return;
          c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-0.2, -fl / 2, 3.4, fl); c.restore();
        })));
      }
      const inside = S.offset(pl, -fi - fl - 2.5);
      const kx = W / 2 - fi - fl, ky = H / 2 - fi - fl, corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
      if (p.corners === 'stars') deco.push(S.intersect(S.symbol(g, 'star', corners.map(([a, b]) => [a * (kx - 9), b * (ky - 9)]), 9), inside));
      if (p.corners === 'arcs') {
        deco.push(S.intersect(S.draw(g, c => {
          c.lineWidth = fl; c.strokeStyle = '#fff';
          for (const [a, b] of corners) for (const r of [10, 15]) { c.beginPath(); c.arc(a * kx, b * ky, r, 0, Math.PI * 2); c.stroke(); }
        }), inside));
      }
      if (p.divider && items[0] && (items[1] || items[2])) {
        const y = ys[0] - items[0].bh / 2 - gap / 2, dw = items[0].bw * 0.8;
        deco.push(S.draw(g, c => { c.fillRect(-dw / 2, y - fl / 2, dw, fl); c.beginPath(); c.moveTo(0, y + 3); c.lineTo(3, y); c.lineTo(0, y - 3); c.lineTo(-3, y); c.closePath(); c.fill(); }));
      }
      if (p.topSym !== 'none' && items.some(Boolean)) {
        const top = Math.max(...items.map((it, i) => (it ? ys[i] + it.bh / 2 : -Infinity)));
        deco.push(S.intersect(S.symbol(g, p.topSym, [[0, top + 12]], 14), inside));
      }
      const decoF = deco.length ? S.subtract(S.union(...deco), S.offset(text, 1)) : null;
      text = S.intersect(text, S.offset(pl, -fi - fl - 1));
      const out = [
        part('اللوحة', 'plate', p.c1, S.extrude(pl, 0, T, p.foot), 'Plaque'),
        part('الكتابة', 'text', p.c2, S.extrude(text, T - SEAM, T + p.tH), 'Plaque'),
        decoF && part('الزخرفة', 'decoration', p.c3, S.extrude(decoF, T - SEAM, T + p.dH), 'Plaque'),
      ];
      // the slot is wider when raised decoration reaches into it
      if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr + (fi < p.sd + 1 ? Math.max(p.tH, p.dH) : 0), bx: p.bx, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr }, p.c4));
      return out.filter(Boolean);
    },
  },

  // «لافتة كتابة واقفة»: two lines of words on a backing that stands, leaning back, on a base.
  standSign: {
    nameKey: 'l1',
    tabs: [
      tab('الكتابة', 'Writing',
        txt('l1', 'السطر الأول', 'Line 1', 'KEEP CALM', 30), rng('h1', 'ارتفاعه (مم)', 'Its height (mm)', 16, 8, 40),
        txt('l2', 'السطر الثاني', 'Line 2', 'CARRY ON', 30), rng('h2', 'ارتفاعه (مم)', 'Its height (mm)', 16, 8, 40),
        rng('lg', 'تقريب (−) أو تبعيد (+) السطرين (مم)', 'Lines closer (−) or apart (+) (mm)', -0.5, -3, 6, 0.5),
        font('font', 'الخط', 'Font', 'bebas', ALL_FONTS),
        rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.4, 0, 2, 0.1),
        rng('spacing', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.3, 0.01)),
      tab('الأيقونة', 'Icon',
        symSel('icon', 'الأيقونة', 'Icon', 'heart'),
        sel('ipos', 'مكانها', 'Position', 'both', [['left', 'يسار', 'Left'], ['right', 'يمين', 'Right'], ['both', 'الجهتين', 'Both sides']]),
        rng('isz', 'حجمها (مم)', 'Size (mm)', 26, 8, 50)),
      tab('الشكل', 'Shape',
        rng('lean', 'ميلان اللوحة للخلف (درجة)', 'Lean back (degrees)', 14, 0, 30),
        rng('st', 'سماكة اللوحة (مم)', 'Sign thickness (mm)', 4, 2.4, 8, 0.2),
        rng('margin', 'هامش الخلفية حول الحروف (مم)', 'Backing margin round the letters (mm)', 0.4, 0, 3, 0.1),
        rng('smooth', 'نعومة الخلفية (مم)', 'Backing smoothing (mm)', 2.5, 0, 6, 0.5),
        sel('baseShape', 'شكل القاعدة', 'Base shape', 'rect', [['rect', 'مستطيل ناعم', 'Rounded rectangle'], ['pill', 'كبسولة', 'Pill']]),
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.1),
        rng('bm', 'هامش القاعدة (مم)', 'Base margin (mm)', 4, 2, 12, 0.5)),
      tab('الألوان', 'Colours', col('c1', 'اللوحة والقاعدة', 'Sign and base', '#1b2a41'), col('c2', 'الحروف', 'Letters', '#ffffff'), col('c3', 'الأيقونة', 'Icon', '#e63946')),
    ],
    async build(p, S) {
      await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
      const it = [fit(S, p.l1, p.font, p.h1, 0, { spacing: p.spacing }), fit(S, p.l2, p.font, p.h2, 0, { spacing: p.spacing })];
      if (!it[0] && !it[1]) return [];
      const ys = stack(it, 3 + p.lg), tw = Math.max(...it.map(x => x?.bw ?? 0)), iS = p.isz, icon = p.icon !== 'none';
      const places = !icon ? [] : (p.ipos === 'both' ? [-1, 1] : [p.ipos === 'left' ? -1 : 1]).map(s => [s * (tw / 2 + 3 + iS / 2), 0]);
      const xmin = Math.min(-tw / 2, ...places.map(([x]) => x - iS / 2)), xmax = Math.max(tw / 2, ...places.map(([x]) => x + iS / 2));
      const top = Math.max(...it.map((x, i) => (x ? ys[i] + x.bh / 2 : -Infinity)), icon ? iS / 2 : -Infinity);
      const bot = Math.min(...it.map((x, i) => (x ? ys[i] - x.bh / 2 : Infinity)), icon ? -iS / 2 : Infinity);
      const pad = p.bold + p.margin + p.smooth + 3;
      const g = S.grid({ x0: xmin - pad, y0: bot - pad, x1: xmax + pad, y1: top + pad });
      let text = S.draw(g, c => it.forEach((x, i) => x?.draw(c, 0, ys[i])));
      if (p.bold) text = S.offset(text, p.bold);
      const iconF = icon ? S.subtract(S.symbol(g, p.icon, places, iS), S.offset(text, 0.6)) : null;
      // backing: the letters merged into one piece, with a flat bottom edge to stand on
      const yb = bot - p.margin - p.bold;
      let back = S.close(S.offset(iconF ? S.union(text, iconF) : text, p.margin), p.smooth);
      back = S.union(back, S.draw(g, c => c.fillRect(xmin + 2, yb, xmax - xmin - 4, 3)));
      back = S.intersect(back, S.draw(g, c => c.fillRect(xmin - pad, yb, xmax - xmin + 2 * pad, top + pad - yb)));
      const st = p.st, lean = p.lean * Math.PI / 180, up = geo => geo && geo.rotateX(Math.PI / 2 - lean);
      const backG = up(S.extrude(back, 0, st)), textG = up(S.extrude(text, st - SEAM, st + 1.2)), iconG = up(iconF && S.extrude(iconF, st - SEAM, st + 1.2));
      backG.computeBoundingBox();
      const bb = backG.boundingBox, lift = Math.max(0, p.bt - 0.6 - st * Math.sin(lean)) - bb.min.z;   // sink the sign 0.6 mm into the base
      [backG, textG, iconG].forEach(x => x?.translate(0, 0, lift));
      backG.computeBoundingBox();
      const b2 = backG.boundingBox, bm = p.bm;
      const x0 = b2.min.x - bm, x1 = b2.max.x + bm, y0 = b2.min.y - bm, y1 = Math.max(b2.max.y + bm, y0 + Math.max(25, (b2.max.z - b2.min.z) * 0.5));
      const g2 = S.grid({ x0: x0 - 2, y0: y0 - 2, x1: x1 + 2, y1: y1 + 2 }, 900);
      const base = S.plate(g2, p.baseShape, (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0);
      return [
        part('اللوحة والقاعدة', 'sign', p.c1, S.merge([backG, S.extrude(base, 0, p.bt)])),
        part('الحروف', 'letters', p.c2, textG),
        iconG && part('الأيقونة', 'icon', p.c3, iconG),
      ].filter(Boolean);
    },
  },

  // «زخرفة دائرية بالاسم»: a round ornament with a geometric pattern round a name.
  ornament: {
    nameKey: 'name',
    tabs: [
      tab('التصميم', 'Design',
        sel('use', 'الاستخدام', 'Use', 'hang', [['hang', 'زينة تعليق', 'Hanging ornament'], ['favour', 'توزيعة صغيرة 50 مم بحلقة', 'Small favour, 50 mm with a loop'], ['coaster', 'قاعدة أكواب', 'Coaster']]),
        plateSel('shape', 'الشكل', 'Shape', 'circle', ['circle', 'scallop8', 'hexagon', 'flower12', 'star8']),
        txt('name', 'الاسم', 'Name', 'ريم', 20),
        sel('density', 'كثافة الزخرفة', 'Pattern density', '1', [['1', 'عادية', 'Normal'], ['2', 'أكثر', 'More'], ['3', 'الأكثر', 'Most']]),
        font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'rakkas', 'lalezar', 'marhey', 'reemkufi', 'pacifico']),
        rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 110, 5),
        rng('D', 'القطر (مم)', 'Diameter (mm)', 90, 60, 160, 5),
        chk('hole', 'ثقب تعليق (لزينة التعليق)', 'Hanging hole (hanging ornament)', true)),
      tab('السماكات', 'Thicknesses',
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.1),
        rng('lw', 'عرض خطوط الزخرفة (مم)', 'Pattern line width (mm)', 1.3, 0.8, 2.4, 0.1),
        rng('gap', 'فراغ حول الاسم (مم)', 'Clear space round the name (mm)', 0.8, 0, 2, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#f5efe6'), col('c2', 'الزخرفة', 'Pattern', '#c9a227'), col('c3', 'الاسم', 'Name', '#7b1e3a'), col('c4', 'الإطار', 'Rim', '#c9a227')),
    ],
    async build(p, S) {
      await S.loadFont(p.font, p.name || 'ا');
      const loop = p.use === 'favour', D = loop ? 50 : p.D, R = D / 2, hole = p.use === 'hang' && p.hole;
      const g = S.grid({ x0: -R - 2, y0: -R - 2, x1: R + 2, y1: R + (loop ? 9 : 2) });
      const disk = S.plate(g, p.shape, 0, 0, D, D);
      let pl = disk, keep = null;
      if (loop) pl = S.subtract(S.union(pl, S.circle(g, 0, R + 2.5, 4.6)), S.circle(g, 0, R + 2.5, 2.2));
      if (hole) { pl = S.subtract(pl, S.circle(g, 0, R - 7.5, 2.4)); keep = S.circle(g, 0, R - 7.5, 4.6); }
      const inner = S.offset(disk, -3);
      const N = fit(S, p.name, p.font, D * 0.32 * p.ns / 100, D * 0.62 * p.ns / 100);
      const name = N && S.intersect(S.offset(S.draw(g, c => N.draw(c, 0, 0)), 0.3), inner);
      const n = [6, 12, 18][+p.density - 1];
      let pat = S.draw(g, c => {
        c.lineWidth = p.lw; c.strokeStyle = '#fff';
        const C = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); };
        for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; C(Math.cos(a) * R / 2, Math.sin(a) * R / 2, R / 2); }
        C(0, 0, R * 0.82);
        if (p.density !== '1') C(0, 0, R * 0.55);
        if (p.density === '3') for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; C(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, R * 0.08); }
      });
      pat = S.intersect(pat, inner);
      if (name) pat = S.subtract(pat, S.close(S.offset(name, p.gap + 1.2), 2));
      if (keep) pat = S.subtract(pat, keep);
      const bt = p.bt;
      return [
        part('القاعدة', 'base', p.c1, S.extrude(pl, 0, bt)),
        part('الزخرفة', 'pattern', p.c2, S.extrude(pat, bt - SEAM, bt + 1)),
        name && part('الاسم', 'name', p.c3, S.extrude(name, bt - SEAM, bt + 1.4)),
        part('الإطار', 'rim', p.c4, S.extrude(S.subtract(disk, S.offset(disk, -2.4)), bt - SEAM, bt + 1.2)),
      ].filter(Boolean);
    },
  },

  // «ميدالية بستايل الألعاب»: bold words in a dark frame with a drop shadow, like a game badge.
  gameBadge: {
    nameKey: 'l1',
    tabs: [
      tab('الكتابة', 'Writing',
        txt('l1', 'السطر الأول', 'Line 1', 'WANTED', 20), txt('l2', 'السطر الثاني', 'Line 2', '', 24),
        font('font', 'الخط', 'Font', 'titan', ['titan', 'alfaslab', 'bebas', 'graduate', 'abril', 'lalezar']),
        rng('size', 'ارتفاع السطر الأول (مم)', 'Line 1 height (mm)', 24, 14, 48),
        rng('tilt', 'الميلان (درجة)', 'Tilt (degrees)', 0, -15, 15),
        sel('align', 'محاذاة السطر الثاني والنجوم', 'Align line 2 and the stars', 'c', [['c', 'وسط', 'Centre'], ['l', 'يسار', 'Left'], ['r', 'يمين', 'Right']])),
      tab('النجوم', 'Stars',
        rng('stars', 'عدد النجوم', 'Number of stars', 0, 0, 6),
        sel('spos', 'مكانها', 'Position', 'above', [['above', 'فوق', 'Above'], ['below', 'تحت', 'Below']])),
      tab('الميدالية', 'Keychain',
        chk('ring', 'حلقة تعليق', 'Keyring loop', true),
        sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]),
        rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 1.5, 0.6, 4, 0.1),
        rng('shadow', 'ظل الإطار (مم)', 'Frame shadow (mm)', 1.3, 0, 4, 0.1),
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.1),
        rng('relief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.6, 0.4, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'الإطار', 'Frame', '#111111'), col('c2', 'الظل', 'Shadow', '#6b4f2a'), col('c3', 'الكتابة', 'Text', '#f2f2f2'), col('c4', 'النجوم', 'Stars', '#f4c430')),
    ],
    async build(p, S) {
      await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
      const t1 = fit(S, p.l1, p.font, p.size, 0, { rot: p.tilt }), t2 = fit(S, p.l2, p.font, p.size * 0.55, 0, { rot: p.tilt });
      if (!t1 && !t2) return [];
      const a = p.tilt * Math.PI / 180, rot = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
      const w1 = t1?.w ?? 0, h1 = t1?.h ?? 0, n = p.stars, ss = p.size * 0.5, rowW = n ? n * ss * 1.25 - ss * 0.25 : 0;
      const ax = w => (p.align === 'l' ? -w1 / 2 + w / 2 : p.align === 'r' ? w1 / 2 - w / 2 : 0);
      const y2 = -h1 / 2 - 2 - (t2?.h ?? 0) / 2, low = t2 ? y2 - t2.h / 2 : -h1 / 2;
      const p2 = t2 ? rot([ax(t2.w), y2]) : null;
      const sy = p.spos === 'above' ? h1 / 2 + 2 + ss / 2 : low - 2 - ss / 2;
      const stars = Array.from({ length: n }, (_, i) => rot([ax(rowW) - rowW / 2 + ss / 2 + i * ss * 1.25, sy]));
      const hw = Math.max(w1, t2?.w ?? 0, rowW) / 2;
      const r = Math.hypot(hw, Math.max(Math.abs(sy) + ss / 2, Math.abs(low), h1 / 2)) + p.frame + p.shadow + 14;
      const g = S.grid({ x0: -r, y0: -r, x1: r, y1: r });
      const texts = (dx, dy) => S.draw(g, c => { t1?.draw(c, dx, dy); t2?.draw(c, p2[0] + dx, p2[1] + dy); });
      const starsAt = (dx, dy) => (n ? S.symbol(g, 'star', stars.map(([x, y]) => [x + dx, y + dy]), ss) : null);
      const outline = (dx, dy) => { const t = texts(dx, dy), s = starsAt(dx, dy); return S.close(S.offset(s ? S.union(t, s) : t, p.frame), p.frame + 1); };
      const text = texts(0, 0), st = starsAt(0, 0);
      let frame = outline(0, 0), shadow = p.shadow > 0 ? outline(p.shadow, -p.shadow) : null;
      if (p.ring) {
        const sgn = p.side === 'R' ? 1 : -1, hw1 = Math.max(w1, t2?.w ?? 0) / 2, [rx, ry] = rot([sgn * (hw1 + p.frame + 3.8), 0]);
        const bar = S.draw(g, c => { c.save(); c.rotate(a); c.fillRect(sgn > 0 ? hw1 - 6 : -hw1 - p.frame - 3.8, -2.4, p.frame + 9.8, 4.8); c.restore(); });
        const hole = S.circle(g, rx, ry, 2.3);
        frame = S.subtract(S.union(frame, bar, S.circle(g, rx, ry, 4.6)), hole);
        if (shadow) shadow = S.subtract(shadow, hole);
      }
      const bt = p.bt, top = bt + p.relief;
      return [
        part('الإطار', 'frame', p.c1, S.extrude(frame, 0, bt)),
        shadow && part('الظل', 'shadow', p.c2, S.extrude(S.subtract(shadow, frame), 0, bt)),
        part('الكتابة', 'text', p.c3, S.extrude(text, bt - SEAM, top)),
        st && part('النجوم', 'stars', p.c4, S.extrude(S.subtract(st, S.offset(text, 0.4)), bt - SEAM, top)),
      ].filter(Boolean);
    },
  },

  // «ميدالية بحروف مكعّبة»: a name in square block letters on a dark frame.
  blockKeychain: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم (حروف إنجليزية وأرقام)', 'Name (Latin letters and digits)', 'NAME', 12),
        rng('H', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 26, 16, 50),
        rng('sx', 'عرض الحروف', 'Letter width', 1.2, 0.8, 1.6, 0.05),
        rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 1.5, 0, 5, 0.5),
        chk('cracks', 'شقوق مثل الحجر', 'Stone cracks', true)),
      tab('الميدالية', 'Keychain',
        chk('ring', 'حلقة تعليق', 'Keyring loop', true),
        rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 2.4, 1, 4, 0.1),
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.1),
        rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 2, 0.8, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#8d8d8d'), col('c2', 'الإطار', 'Frame', '#2b2b2b')),
    ],
    build(p, S) {
      const chars = [...p.name.toUpperCase()].filter(ch => PIXEL_FONT[ch] || ch === ' ');
      if (!chars.some(ch => ch !== ' ')) return [];
      const ch = p.H / 7, cw = ch * p.sx, lw = 5 * cw, total = chars.length * lw + (chars.length - 1) * p.gap;
      const x0 = i => -total / 2 + i * (lw + p.gap), cells = [];
      chars.forEach((c, i) => PIXEL_FONT[c]?.forEach((bits, r) => {
        for (let k = 0; k < 5; k++) if (bits & (16 >> k)) cells.push([x0(i) + k * cw, p.H / 2 - (r + 1) * ch]);
      }));
      const ringX = -total / 2 - p.frame - 3.2;
      const g = S.grid({ x0: -total / 2 - p.frame - 12, y0: -p.H / 2 - p.frame - 2, x1: total / 2 + p.frame + 2, y1: p.H / 2 + p.frame + 2 });
      // square blocks; e grows each one (letters overlap 0.12 mm so corner-touching blocks join)
      const blocks = e => S.draw(g, c => cells.forEach(([x, y]) => c.fillRect(x - e, y - e, cw + 2 * e, ch + 2 * e)));
      let letters = blocks(0.12), frame = S.union(blocks(p.frame), sq(S, g, 0, 0, total, ch * 2));
      if (p.ring) frame = S.subtract(S.union(frame, S.circle(g, ringX, 0, 4.6)), S.circle(g, ringX, 0, 2.3));
      if (p.cracks) {
        let seed = [...p.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
        const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
        letters = S.subtract(letters, S.draw(g, c => {
          c.lineWidth = 0.55; c.strokeStyle = '#fff'; c.lineCap = 'round';
          chars.forEach((chr, i) => {
            if (!PIXEL_FONT[chr]) return;
            for (let k = 0; k < 2; k++) {
              let x = x0(i) + rnd() * lw, y = (rnd() - 0.5) * p.H;
              c.beginPath(); c.moveTo(x, y);
              for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * cw * 1.6; y += (rnd() - 0.5) * ch * 1.6; c.lineTo(x, y); }
              c.stroke();
            }
          });
        }));
      }
      return [
        part('الإطار', 'frame', p.c2, S.extrude(frame, 0, p.bt)),
        part('الحروف', 'letters', p.c1, S.extrude(letters, p.bt - SEAM, p.bt + p.relief)),
      ].filter(Boolean);
    },
  },

  // «وسم اسم للشاحن»: a name tag with a clip that snaps onto a cable.
  cableTag: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        sel('style', 'الستايل', 'Style', 'classic', STYLES),
        txt('name', 'الاسم', 'Name', 'عباس', 16),
        font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'ruqaa', 'rakkas', 'reemkufi', 'cairo', 'marhey', 'lemonada', 'fredoka', 'titan', 'pacifico']),
        chk('caps', 'حروف إنجليزية كبيرة', 'Latin capitals', false),
        rng('size', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 14, 8, 30),
        rng('margin', 'الحد حول الاسم (مم)', 'Border round the name (mm)', 1.8, 0.8, 4, 0.1),
        rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 0.8, 0.3, 2, 0.1),
        rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.2, 0, 1.5, 0.1),
        rng('puff', 'النفخ في الستايل المنفوخ (مم)', 'Puff in the puffy style (mm)', 0.6, 0, 2, 0.1)),
      tab('السلك والتركيب', 'Cable & fit',
        rng('d', 'قطر السلك (مم) — قِسه', 'Cable diameter (mm) — measure it', 3.4, 2, 9, 0.1),
        rng('fit', 'خلوص التركيب (مم)', 'Fit clearance (mm)', 0.1, 0.08, 0.2, 0.01),
        rng('T', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 1.6, 1.2, 3, 0.1),
        rng('cap', 'ارتفاع إضافي للمشبك (مم)', 'Extra clip height (mm)', 1.2, 0, 4, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'القاعدة والمشبك', 'Base and clip', '#1b2a41'), col('c2', 'الاسم', 'Name', '#ffffff')),
    ],
    build: (p, S) => nameTag(S, { ...p, spacing: 0, foot: 0, clip: { d: p.d, fit: p.fit, cap: p.cap }, labels: ['القاعدة والمشبك', 'الاسم'] }),
  },

  // «بطاقة العيدية بالاسم»: an Eid card with the name, “Eid Mubarak” and ornaments.
  eidCard: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم', 'Name', 'دلال', 20),
        font('font', 'الخط', 'Font', 'ruqaa', ARABIC),
        sel('deco', 'الزخرفة حول الاسم', 'Decoration round the name', 'full', [['full', 'كاملة', 'Full'], ['light', 'خفيفة', 'Light'], ['none', 'بدون', 'None']]),
        rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 130, 5)),
      tab('عيد مبارك', 'Eid Mubarak',
        sel('eid', 'شكل «عيد مبارك»', '“Eid Mubarak” style', 'ruqaa', [['ruqaa', 'رقعة', 'Ruqaa'], ['rakkas', 'مزخرف', 'Decorative'], ['reemkufi', 'كوفي', 'Kufi'], ['lalezar', 'عريض', 'Heavy'], ['marhey', 'مرح', 'Playful']]),
        rng('el', 'طولها % من عرض البطاقة', 'Its length, % of the card width', 86, 70, 100)),
      tab('المقاس', 'Size',
        rng('W', 'العرض (مم)', 'Width (mm)', 60.5, 55, 75, 0.5),
        rng('L', 'الطول (مم)', 'Length (mm)', 100, 90, 120),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 1.6, 1.2, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'البطاقة', 'Card', '#0f4c3a'), col('c2', 'الإطار والزخرفة', 'Frame and ornaments', '#d4af37'), col('c3', 'الاسم', 'Name', '#ffffff'), col('c4', 'عيد مبارك', 'Eid Mubarak', '#d4af37')),
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.font, p.name || 'ا'), S.loadFont(p.eid, 'عيد مبارك')]);
      const { W, L, T } = p, g = S.grid({ x0: -W / 2 - 2, y0: -L / 2 - 2, x1: W / 2 + 2, y1: L / 2 + 2 });
      const card = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -L / 2, W, L, 5); c.fill(); });
      const E = fit(S, 'عيد مبارك', p.eid, L * 0.16, (W - 10) * p.el / 100), ey = L / 2 - 8 - E.bh / 2;
      const eid = S.draw(g, c => E.draw(c, 0, ey));
      const N = fit(S, p.name, p.font, L * 0.2 * p.ns / 100, Math.min(W - 12, (W - 16) * p.ns / 100)), ny = -L * 0.06;
      const name = N && S.intersect(S.offset(S.draw(g, c => N.draw(c, 0, ny)), 0.2), S.offset(card, -4.5));
      const deco = [S.subtract(S.offset(card, -2.5), S.offset(card, -3.5))];
      if (N && p.deco !== 'none') {
        const sx = N.bw / 2 + 5, sy = N.bh / 2 + 4;
        deco.push(S.symbol(g, 'sparkle', [[-sx, ny + sy], [sx, ny - sy]], 7));
        if (p.deco === 'full') {
          deco.push(S.symbol(g, 'star', [[sx, ny + sy], [-sx, ny - sy]], 4.5));
          deco.push(S.symbol(g, 'crescentStar', [[0, -L / 2 + 14]], 12));
          deco.push(S.symbol(g, 'lantern', [[-W / 2 + 10, -L / 2 + 16], [W / 2 - 10, -L / 2 + 16]], 11));
        }
      }
      const decoF = S.subtract(S.intersect(S.union(...deco), S.offset(card, -2.5)), S.offset(name ? S.union(eid, name) : eid, 0.8));
      return [
        part('البطاقة', 'card', p.c1, S.extrude(card, 0, T)),
        part('الإطار والزخرفة', 'ornaments', p.c2, S.extrude(decoF, T - SEAM, T + 0.8)),
        name && part('الاسم', 'name', p.c3, S.extrude(name, T - SEAM, T + 1)),
        part('عيد مبارك', 'eid', p.c4, S.extrude(eid, T - SEAM, T + 0.8)),
      ].filter(Boolean);
    },
  },
};

// ===== Group C: plates with special content (QR code, car plate) =====
// A block with a slot for a plaque to stand in, printed below the plaque on the bed.
function slotStand(S, { W, H, slotW, bx = 0, bw, bh, sd, clr }, color) {
  const Lb = W + 10 + bx, by = -H / 2 - 10 - bw / 2;
  const g = S.grid({ x0: -Lb / 2 - 2, y0: by - bw / 2 - 2, x1: Lb / 2 + 2, y1: by + bw / 2 + 2 });
  const blk = S.draw(g, c => { c.beginPath(); c.roundRect(-Lb / 2, by - bw / 2, Lb, bw, 4); c.fill(); });
  return part('القاعدة', 'stand', color, S.merge([S.extrude(blk, 0, bh - sd),
    S.extrude(S.subtract(blk, sq(S, g, 0, by, W + 2 * clr, slotW)), bh - sd - SEAM, bh)]), 'Stand');
}
// Decoration lines that follow a plate's outline, `inset` mm in from its edge.
function outlineDeco(S, g, plateF, style, inset, line) {
  const ring = d => S.subtract(S.offset(plateF, -d), S.offset(plateF, -d - line));
  if (style === 'line') return ring(inset);
  if (style === 'double') return S.union(ring(inset), ring(inset + line + 1.4));
  if (style === 'beads' || style === 'dashes') {
    const r = line * 1.1, pts = S.outlinePoints(S.offset(plateF, -inset - r), style === 'beads' ? r * 3 : 3);
    return S.draw(g, c => pts.forEach((q, i) => {
      if (style === 'beads') { c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill(); return; }
      if (i % 2) return;
      c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-0.2, -line / 2, 3.4, line); c.restore();
    }));
  }
  return null;
}

const QR_TYPES = [['url', 'رابط أو نص', 'Link or text'], ['wifi', 'شبكة Wi-Fi', 'Wi-Fi network'], ['whatsapp', 'واتساب', 'WhatsApp'],
  ['phone', 'رقم هاتف', 'Phone number'], ['email', 'بريد إلكتروني', 'Email'], ['map', 'موقع على الخريطة', 'Map location'],
  ['vcard', 'بطاقة تواصل', 'Contact card'], ['social', 'حساب تواصل اجتماعي', 'Social account']];
const SOCIAL_URL = { instagram: 'https://instagram.com/', x: 'https://x.com/', tiktok: 'https://www.tiktok.com/@', snapchat: 'https://www.snapchat.com/add/', youtube: 'https://www.youtube.com/@' };
const QR_PRESETS = {
  menu: { type: 'url', url: 'https://example.com/menu', title: 'المنيو', caption: 'امسح لعرض المنيو', logo: 'none' },
  wifi: { type: 'wifi', title: 'Wi-Fi', caption: 'امسح للاتصال بالشبكة', logo: 'none' },
  whatsapp: { type: 'whatsapp', title: 'واتساب', caption: 'راسلنا على واتساب', logo: 'none' },
  review: { type: 'url', url: 'https://example.com/review', title: 'قيّمنا', caption: 'رأيك يهمنا', logo: 'symbol', logoSym: 'star' },
  table: { type: 'url', url: 'https://example.com/order?table=1', title: 'طاولة 1', caption: 'امسح للطلب', logo: 'none' },
  social: { type: 'social', title: 'تابعنا', caption: '', logo: 'symbol', logoSym: 'heart' },
  contact: { type: 'vcard', title: '', caption: 'احفظ رقمي', logo: 'none' },
  location: { type: 'map', title: 'موقعنا', caption: 'امسح للوصول', logo: 'none' },
};
// What the code holds, built from the fields of the chosen type ('' when incomplete).
export function qrPayload(p) {
  const esc = s => s.replace(/([\\;,:"])/g, '\\$1');
  const tx = s => (s ?? '').trim();
  switch (p.type) {
    case 'wifi': return tx(p.ssid) ? `WIFI:T:${p.enc};S:${esc(tx(p.ssid))};${p.enc === 'nopass' ? '' : `P:${esc(p.pass)};`};` : '';
    case 'whatsapp': { const n = p.waNum.replace(/\D/g, ''); return n ? `https://wa.me/${n}${tx(p.waMsg) ? `?text=${encodeURIComponent(tx(p.waMsg))}` : ''}` : ''; }
    case 'phone': { const n = p.tel.replace(/[^\d+]/g, ''); return n ? `tel:${n}` : ''; }
    case 'email': return tx(p.email) ? `mailto:${tx(p.email)}${tx(p.subject) ? `?subject=${encodeURIComponent(tx(p.subject))}` : ''}` : '';
    case 'map': { const a = parseFloat(p.lat), b = parseFloat(p.lng); return Number.isFinite(a) && Number.isFinite(b) ? `https://maps.google.com/?q=${a},${b}` : ''; }
    case 'vcard': return tx(p.vName) ? ['BEGIN:VCARD', 'VERSION:3.0', `N:${tx(p.vName)};;;;`, `FN:${tx(p.vName)}`, tx(p.vTel) && `TEL:${tx(p.vTel)}`, tx(p.vEmail) && `EMAIL:${tx(p.vEmail)}`, 'END:VCARD'].filter(Boolean).join('\n') : '';
    case 'social': { const h = tx(p.handle).replace(/^@/, ''); return h ? SOCIAL_URL[p.net] + h : ''; }
    default: return tx(p.url);
  }
}
const isType = (...t) => p => t.includes(p.type);

// Saudi plate letters and their Latin twins
const SA_LETTERS = { 'ا': 'A', 'ب': 'B', 'ح': 'J', 'د': 'D', 'ر': 'R', 'س': 'S', 'ص': 'X', 'ط': 'T', 'ع': 'E', 'ق': 'G', 'ك': 'K', 'ل': 'L', 'م': 'Z', 'ن': 'N', 'ه': 'H', 'و': 'U', 'ى': 'V' };
const SA_ALIASES = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ي': 'ى', 'ة': 'ه' };
const EMIRATES = [['ad', 'أبوظبي', 'ABU DHABI'], ['dxb', 'دبي', 'DUBAI'], ['shj', 'الشارقة', 'SHARJAH'], ['ajm', 'عجمان', 'AJMAN'],
  ['uaq', 'أم القيوين', 'UMM AL QAIWAIN'], ['rak', 'رأس الخيمة', 'RAS AL KHAIMAH'], ['fuj', 'الفجيرة', 'FUJAIRAH']];
const toLatinDigits = s => s.replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');
const toArabicDigits = s => s.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const isCountry = (...c) => p => c.includes(p.country);

const SPECIAL_KITS = {
  // «لوحة QR»: a plate with a scannable QR code, title, caption, logo and optional stand.
  qrPlaque: {
    nameKey: 'title',
    tabs: [
      tab('المحتوى', 'Content',
        { k: 'preset', type: 'sel', label: ['قالب جاهز (يملأ عدة حقول)', 'Ready-made (fills several fields)'], def: 'none', presets: QR_PRESETS,
          opts: [['none', 'بدون', 'None'], ['menu', 'منيو مقهى', 'Café menu'], ['wifi', 'شبكة Wi-Fi', 'Wi-Fi'], ['whatsapp', 'واتساب', 'WhatsApp'],
            ['review', 'طلب تقييم', 'Ask for a review'], ['table', 'رقم طاولة', 'Table number'], ['social', 'تابعنا', 'Follow us'],
            ['contact', 'بطاقة تواصل', 'Contact card'], ['location', 'موقعنا', 'Our location']] },
        sel('type', 'نوع المحتوى', 'Content type', 'url', QR_TYPES),
        { ...txt('url', 'الرابط أو النص', 'Link or text', 'https://example.com', 200), when: isType('url') },
        { ...txt('ssid', 'اسم الشبكة', 'Network name', 'MyNetwork', 32), when: isType('wifi') },
        { ...txt('pass', 'كلمة المرور (تُطبع داخل الكود وتُحفظ في هذا المتصفح فقط)', 'Password (printed in the code; kept in this browser only)', '', 63), when: isType('wifi'), secret: true },
        { ...sel('enc', 'نوع الحماية', 'Security', 'WPA', [['WPA', 'WPA/WPA2', 'WPA/WPA2'], ['WEP', 'WEP', 'WEP'], ['nopass', 'بدون كلمة مرور', 'No password']]), when: isType('wifi') },
        { ...txt('waNum', 'رقم واتساب بالصيغة الدولية', 'WhatsApp number, international format', '966500000000', 20), when: isType('whatsapp') },
        { ...txt('waMsg', 'رسالة جاهزة (اختياري)', 'Ready message (optional)', '', 80), when: isType('whatsapp') },
        { ...txt('tel', 'رقم الهاتف', 'Phone number', '+966500000000', 20), when: isType('phone') },
        { ...txt('email', 'البريد الإلكتروني', 'Email address', 'name@example.com', 80), when: isType('email') },
        { ...txt('subject', 'الموضوع (اختياري)', 'Subject (optional)', '', 60), when: isType('email') },
        { ...txt('lat', 'خط العرض', 'Latitude', '24.7136', 12), when: isType('map') },
        { ...txt('lng', 'خط الطول', 'Longitude', '46.6753', 12), when: isType('map') },
        { ...txt('vName', 'الاسم', 'Name', 'الاسم', 40), when: isType('vcard') },
        { ...txt('vTel', 'الهاتف', 'Phone', '', 20), when: isType('vcard') },
        { ...txt('vEmail', 'البريد', 'Email', '', 60), when: isType('vcard') },
        { ...sel('net', 'المنصة', 'Platform', 'instagram', [['instagram', 'Instagram', 'Instagram'], ['x', 'X', 'X'], ['tiktok', 'TikTok', 'TikTok'], ['snapchat', 'Snapchat', 'Snapchat'], ['youtube', 'YouTube', 'YouTube']]), when: isType('social') },
        { ...txt('handle', 'اسم الحساب', 'Account name', 'username', 40), when: isType('social') },
        sel('ecl', 'تصحيح الأخطاء (مع الشعار يصبح H دائمًا)', 'Error correction (always H with a logo)', 'M', [['L', 'منخفض L', 'Low L'], ['M', 'متوسط M', 'Medium M'], ['Q', 'عالٍ Q', 'High Q'], ['H', 'الأعلى H', 'Highest H']]),
        txt('title', 'عنوان فوق الكود', 'Title above the code', '', 30),
        txt('caption', 'سطر تحت الكود', 'Line under the code', 'امسح الكود', 40),
        font('tfont', 'خط الكتابة', 'Text font', 'cairo', ['cairo', 'tajawal', 'lalezar', 'reemkufi', 'elmessiri', 'marhey', 'fredoka', 'bebas'])),
      tab('شكل الكود', 'Code style',
        sel('mod', 'المربعات الصغيرة', 'Modules', 'square', [['square', 'مربعة', 'Square'], ['rounded', 'مستديرة الأطراف', 'Rounded'], ['dots', 'نقاط', 'Dots']]),
        sel('eye', 'العيون الثلاث', 'The three eyes', 'square', [['square', 'مربعة', 'Square'], ['rounded', 'ناعمة', 'Rounded'], ['round', 'دائرية', 'Round']]),
        sel('inlay', 'طريقة الطباعة', 'How it is printed', 'raised', [['raised', 'الكود بارز فوق اللوحة', 'Code raised on the plate'], ['flush', 'الكود مدمج بمستوى اللوحة', 'Code flush with the plate']]),
        sel('logo', 'شعار في الوسط', 'Logo in the middle', 'none', [['none', 'بدون', 'None'], ['symbol', 'رمز', 'Symbol'], ['letters', 'حروف (حتى 3)', 'Letters (up to 3)']]),
        { ...symSel('logoSym', 'الرمز', 'Symbol', 'heart'), when: p => p.logo === 'symbol' },
        { ...txt('logoText', 'الحروف', 'Letters', 'QR', 3), when: p => p.logo === 'letters' },
        { ...rng('logoSize', 'حجم الشعار % من الكود', 'Logo size, % of the code', 22, 14, 30), when: p => p.logo !== 'none' },
        { ...chk('logoRing', 'إطار حول الشعار', 'Ring round the logo', true), when: p => p.logo !== 'none' }),
      tab('الشكل والمقاس', 'Shape & size',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'squircle', ['squircle', 'square', 'circle', 'hexagon', 'octagon', 'shield', 'arch', 'seal', 'pill', 'bubble']),
        rng('code', 'عرض الكود (مم)', 'Code width (mm)', 70, 30, 100),
        rng('margin', 'الهامش حول الكود (مم)', 'Margin round the code (mm)', 8, 4, 14, 0.5),
        rng('T', 'سماكة اللوحة (مم)', 'Plate thickness (mm)', 2.4, 1.6, 5, 0.1),
        rng('h', 'بروز الكود والكتابة (مم)', 'Code and text height (mm)', 1, 0.4, 2, 0.1),
        sel('hole', 'ثقب تعليق', 'Hanging hole', 'none', [['none', 'بدون', 'None'], ['top', 'فوق', 'Top'], ['corner', 'زاوية', 'Corner'], ['two', 'ثقبان', 'Two']]),
        sel('border', 'الإطار', 'Border', 'line', [['none', 'بدون', 'None'], ['line', 'خط', 'Line'], ['double', 'خطّان', 'Double line'], ['beads', 'حبات', 'Beads'], ['dashes', 'شرطات', 'Dashes']]),
        { ...rng('bs', 'بُعد الإطار عن الحافة (مم)', 'Border inset (mm)', 3.6, 1.5, 8, 0.1), when: p => p.border !== 'none' }),
      tab('القاعدة', 'Stand',
        chk('base', 'قاعدة طاولة تُركّب فيها اللوحة (قطعة منفصلة)', 'Table stand (a separate piece)', false),
        { ...rng('bw', 'عمق القاعدة (مم)', 'Stand depth (mm)', 34, 20, 60), when: p => p.base },
        { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Stand height (mm)', 14, 10, 30), when: p => p.base },
        { ...rng('sd', 'عمق الشق (مم)', 'Slot depth (mm)', 9, 5, 20), when: p => p.base },
        { ...rng('clr', 'خلوص الشق (مم)', 'Slot clearance (mm)', 0.1, 0, 0.4, 0.05), when: p => p.base }),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكود', 'Code', '#111111'), col('c3', 'الإطار', 'Border', '#111111'),
        col('c4', 'الكتابة', 'Text', '#111111'), col('c5', 'الشعار', 'Logo', '#e63946')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const payload = qrPayload(p);
      if (!payload) return [];
      const q = encodeQR(payload, p.logo !== 'none' ? 'H' : p.ecl);   // a logo hides part of the code: only H recovers that reliably
      if (!q) throw Object.assign(new Error('QR content too long'), { kitMsg: 'qr.tooLong' });
      const title = p.title.trim(), caption = p.caption.trim();
      if (title || caption) await S.loadFont(p.tfont, title + caption);
      if (p.logo === 'letters' && p.logoText.trim()) await S.loadFont('titan', p.logoText);
      const N = q.size, m = p.code / N, quiet = Math.max(p.margin, 2 * m);
      const tH = title ? Math.max(5, p.code * 0.11) : 0, cH = caption ? Math.max(4, p.code * 0.08) : 0;
      const edge = p.border !== 'none' ? p.bs + 2.6 : 1, holeRoom = p.hole !== 'none' ? 8 : 0;
      const cw = p.code + 2 * (quiet + edge), up = (title ? tH + 2 : 0) + holeRoom, down = caption ? cH + 2 : 0;
      const ch = p.code + 2 * (quiet + edge) + up + down;
      // plate big enough for the content box (cw × ch) in each shape, and where the box sits in it
      const hyp = Math.hypot(cw, ch);
      const [W, H, dy] = {
        circle: [hyp, hyp, 0], seal: [hyp * 1.08, hyp * 1.08, 0], hexagon: [hyp * 1.12, hyp * 1.12, 0], octagon: [hyp * 1.06, hyp * 1.06, 0],
        shield: [cw * 1.1, ch * 1.35, ch * 0.14], arch: [cw * 1.1, ch + cw * 0.45, -cw * 0.2], pill: [cw + ch * 0.5, ch, 0], bubble: [cw, ch / 0.8, ch * 0.1],
      }[p.shape] ?? [cw, ch, 0];
      const cy = dy + (down - up) / 2;                       // code centre
      const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
      let plateF = S.plate(g, p.shape, 0, 0, W, H);
      const x0 = -p.code / 2, top = cy + p.code / 2;
      const X = x => x0 + x * m, Y = y => top - (y + 1) * m;   // module (x, y) → lower-left corner in mm
      // logo area cleared from the code
      const ls = p.code * p.logoSize / 100, logo = p.logo !== 'none';
      const zone = logo ? S.draw(g, c => { c.beginPath(); c.roundRect(-ls / 2, cy - ls / 2, ls, ls, ls * 0.22); c.fill(); }) : null;
      let mods = S.draw(g, c => {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
          if (!q.dark(x, y) || q.finder(x, y)) continue;
          if (p.mod === 'dots') { c.beginPath(); c.arc(X(x) + m / 2, Y(y) + m / 2, m * 0.46, 0, Math.PI * 2); c.fill(); } else c.fillRect(X(x) - 0.02, Y(y) - 0.02, m + 0.04, m + 0.04);
        }
      });
      if (p.mod === 'rounded') mods = S.round(mods, m * 0.3);
      const eyes = S.draw(g, c => {
        for (const [ex, ey] of [[0, 0], [N - 7, 0], [0, N - 7]]) {
          const cx = X(ex) + 3.5 * m, cyy = Y(ey) + m - 3.5 * m;
          const shape = (r, rr) => { c.beginPath(); if (p.eye === 'round') c.arc(cx, cyy, r, 0, Math.PI * 2); else c.roundRect(cx - r, cyy - r, 2 * r, 2 * r, p.eye === 'rounded' ? rr : 0); c.fill(); };
          shape(3.5 * m, 1.8 * m);
          c.globalCompositeOperation = 'destination-out'; shape(2.5 * m, 1.2 * m); c.globalCompositeOperation = 'source-over';
          shape(1.5 * m, 0.7 * m);
        }
      });
      let code = S.union(mods, eyes);
      if (zone) code = S.subtract(code, S.offset(zone, m * 0.5));
      // holes in the top strip
      const holes = p.hole === 'none' ? [] : { top: [[0]], corner: [[-W / 2 + 7]], two: [[-W / 2 + 7], [W / 2 - 7]] }[p.hole]
        .map(([hx]) => [hx, top + quiet + edge + up - 4.5]);          // up includes the 8 mm hole strip
      let keep = null;
      for (const [hx, hy] of holes) {
        plateF = S.subtract(plateF, S.circle(g, hx, hy, 2.4));
        keep = keep ? S.union(keep, S.circle(g, hx, hy, 4.6)) : S.circle(g, hx, hy, 4.6);
      }
      let border = outlineDeco(S, g, plateF, p.border, p.bs, 1.2);
      if (border && keep) border = S.subtract(border, keep);
      const tItem = title ? fit(S, title, p.tfont, tH, p.code + quiet) : null;
      const cItem = caption ? fit(S, caption, p.tfont, cH, p.code + quiet) : null;
      const text = tItem || cItem ? S.draw(g, c => {
        tItem?.draw(c, 0, top + quiet + 1 + tH / 2);
        cItem?.draw(c, 0, top - p.code - quiet - 1 - cH / 2);
      }) : null;
      let logoF = null;
      if (logo) {
        const li = p.logo === 'letters' && p.logoText.trim() ? fit(S, p.logoText, 'titan', ls * 0.42, ls * 0.74) : null;
        logoF = p.logo === 'symbol' ? S.symbol(g, p.logoSym, [[0, cy]], ls * 0.68) : li ? S.offset(S.draw(g, c => li.draw(c, 0, cy)), 0.2) : null;
        if (p.logoRing) { const ring = S.subtract(zone, S.offset(zone, -Math.max(0.8, m * 0.45))); logoF = logoF ? S.union(logoF, ring) : ring; }
      }
      const { T, h } = p, flush = p.inlay === 'flush';
      const out = [
        part('اللوحة', 'plate', p.c1, S.extrude(flush ? S.subtract(plateF, code) : plateF, 0, T, p.foot), 'Plaque'),
        part('الكود', 'code', p.c2, flush ? S.extrude(code, 0, T, p.foot) : S.extrude(code, T - SEAM, T + h), 'Plaque'),
        border && part('الإطار', 'border', p.c3, S.extrude(border, T - SEAM, T + h), 'Plaque'),
        text && part('الكتابة', 'text', p.c4, S.extrude(text, T - SEAM, T + h), 'Plaque'),
        logoF && part('الشعار', 'logo', p.c5, S.extrude(logoF, T - SEAM, T + h), 'Plaque'),
      ];
      if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr + h, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr }, p.c1));
      return out.filter(Boolean);
    },
  },

  // «ميدالية لوحة سيارة»: a keychain-size car plate in simplified Gulf or US layouts.
  carPlate: {
    nameKey: 'num',
    tabs: [
      tab('الدولة والأرقام', 'Country & numbers',
        sel('country', 'الدولة', 'Country', 'sa', [['sa', 'السعودية', 'Saudi Arabia'], ['us', 'أمريكية', 'United States'], ['qa', 'قطر', 'Qatar'], ['kw', 'الكويت', 'Kuwait'], ['ae', 'الإمارات', 'UAE']]),
        txt('num', 'الأرقام', 'Numbers', '1234', 5),
        { ...txt('saLetters', 'الحروف (حتى 3 من: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'Letters (up to 3 of: ا ب ح د ر س ص ط ع ق ك ل م ن ه و ى)', 'ا ب ح', 8), when: isCountry('sa') },
        { ...txt('usTop', 'الكلمة فوق اللوحة', 'Word across the top', 'USA', 16), when: isCountry('us') },
        { ...txt('usPre', 'الحروف قبل الأرقام', 'Letters before the numbers', 'ABC', 4), when: isCountry('us') },
        { ...txt('code', 'الرمز', 'Code', '12', 3), when: isCountry('kw', 'ae') },
        { ...sel('emirate', 'الإمارة', 'Emirate', 'dxb', EMIRATES), when: isCountry('ae') }),
      tab('الشكل والمقاس', 'Shape & size',
        rng('W', 'العرض (مم)', 'Width (mm)', 75, 50, 200),
        rng('hp', 'الارتفاع % من العرض', 'Height, % of the width', 46, 15, 70),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 3, 1.6, 6, 0.1),
        rng('lh', 'بروز الكتابة (مم)', 'Text height (mm)', 1.2, 0.4, 2.5, 0.1),
        rng('rad', 'استدارة الزوايا (مم)', 'Corner radius (mm)', 6, 0, 15, 0.5),
        rng('fl', 'عرض خط الإطار (مم)', 'Frame line (mm)', 1.2, 0, 3, 0.1),
        rng('dl', 'عرض الخطوط الفاصلة (مم)', 'Divider lines (mm)', 0.8, 0, 2, 0.1),
        chk('double', 'إطار مزدوج', 'Double frame', false),
        font('latin', 'خط الأرقام والحروف الإنجليزية', 'Font for digits and Latin letters', 'bebas', ['bebas', 'cairo', 'graduate', 'alfaslab', 'tajawal', 'titan']),
        font('arabic', 'الخط العربي', 'Arabic font', 'cairo', ['cairo', 'tajawal', 'reemkufi', 'lalezar', 'amiri', 'elmessiri']),
        rng('bold', 'تسميك الكتابة (مم)', 'Text bolder by (mm)', 0.4, 0, 1.2, 0.1)),
      tab('الشريط', 'Side strip',
        { ...sel('stripPos', 'مكان الشريط', 'Strip position', 'right', [['right', 'يمين', 'Right'], ['middle', 'الوسط', 'Middle']]), when: isCountry('sa') },
        { ...sel('mark', 'علامة أسفل الشريط', 'Mark at the bottom of the strip', 'circle', [['none', 'بدون', 'None'], ['circle', 'دائرة', 'Circle'], ['triangle', 'مثلث', 'Triangle']]), when: isCountry('sa') },
        chk('cells', 'خطوط فاصلة بين الخانات', 'Lines between the boxes', true)),
      tab('الحلقة', 'Keyring',
        sel('ring', 'نوع الحلقة', 'Loop type', 'tab', [['none', 'بدون', 'None'], ['tab', 'لسان جانبي', 'Side tab'], ['corner', 'حلقة في الزاوية', 'Corner loop']]),
        { ...sel('side', 'الجهة', 'Side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]), when: p => p.ring !== 'none' },
        { ...rng('ts', 'حجم اللسان (مم)', 'Tab size (mm)', 10, 7, 16, 0.5), when: p => p.ring === 'tab' },
        { ...rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2, 1.5, 3.5, 0.1), when: p => p.ring !== 'none' }),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكتابة والإطار', 'Text and frame', '#111111'),
        col('c3', 'الشريط', 'Strip', '#0b4ea2'), col('c4', 'كتابة الشريط', 'Strip text', '#ffffff')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const W = p.W, H = W * p.hp / 100, num = toLatinDigits(p.num);
      await Promise.all([S.loadFont(p.latin, 'ABC 0123456789'), S.loadFont(p.arabic, 'السعودية الكويت قطر ٠١٢٣٤٥٦٧٨٩')]);
      const side = p.side === 'R' ? 1 : -1, ts = p.ts;
      const g = S.grid({ x0: -W / 2 - ts - 3, y0: -H / 2 - 3, x1: W / 2 + ts + 3, y1: H / 2 + 3 });
      const rect = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, Math.min(p.rad, H / 2)); c.fill(); });
      let plateF = rect, holeF = null;
      if (p.ring === 'tab') {
        const tx = side * (W / 2 + ts / 2 - 2);
        plateF = S.union(plateF, S.draw(g, c => { c.beginPath(); c.roundRect(tx - (ts + 4) / 2, -ts / 2, ts + 4, ts, ts * 0.35); c.fill(); }));
        holeF = S.circle(g, side * (W / 2 + ts / 2 - 0.5), 0, p.hr);
      }
      if (p.ring === 'corner') {
        const [rx, ry] = [side * (W / 2 - 1), H / 2 - 1];
        plateF = S.union(plateF, S.circle(g, rx, ry, p.hr + 2.2));
        holeF = S.circle(g, rx, ry, p.hr);
      }
      if (holeF) plateF = S.subtract(plateF, holeF);
      // frame and text area
      const fi = 0.8, m = fi + p.fl + 1.2 + (p.double ? p.fl + 1 : 0);
      const xl = -W / 2 + m, xr = W / 2 - m, yt = H / 2 - m, yb = -H / 2 + m;
      const ink = [], stripInk = [], lines = [], strips = [];
      const put = (list, text, font, cx, cy, bw, bh, o = {}) => { const it = fit(S, text, font, bh * 0.8, bw * 0.9, o); if (it) list.push(c => it.draw(c, cx, cy)); };
      const vline = x => lines.push([x - p.dl / 2, yb, p.dl, yt - yb]), hline = (y, a, b) => lines.push([a, y - p.dl / 2, b - a, p.dl]);
      if (p.country === 'sa') {
        const ar = [...p.saLetters.replace(/\s/g, '')].map(ch => SA_ALIASES[ch] ?? ch).filter(ch => SA_LETTERS[ch]).slice(0, 3);
        const sw = (xr - xl) * 0.14, mid = p.stripPos === 'middle';
        const [s0, s1] = mid ? [-sw / 2, sw / 2] : [xr - sw, xr];
        const [n0, n1, l0, l1] = mid ? [xl, s0, s1, xr] : [xl, (xl + s0) / 2, (xl + s0) / 2, s0];
        const rows = [(yt + 0) / 2, (0 + yb) / 2], rh = (yt - yb) / 2;
        // one cell per character, so each Arabic digit and letter sits over its Latin twin;
        // letters read right to left, so the first one typed is the rightmost
        // all cells of a row share one size and one baseline
        const cells = (chars, font, a0, a1, y, n, rtl) => {
          const w = (a1 - a0) / n, row = chars.length && S.textItem(chars.join(''), font, { height: rh * 0.66 });
          if (!row) return;
          const k = Math.min(row.k, ...chars.map(ch => row.k * w * 0.86 / S.textItem(ch, font, { k: row.k }).w)), line = y - row.base * k / row.k;
          chars.forEach((ch, i) => {
            const it = S.textItem(ch, font, { k }), at = (n - chars.length) / 2 + i + 0.5;
            ink.push(c => it.draw(c, rtl ? a1 - w * at : a0 + w * at, line + it.base));
          });
        };
        const digits = num.split(''), nd = Math.max(4, digits.length);
        cells(digits.map(toArabicDigits), p.arabic, n0, n1, rows[0], nd);
        cells(digits, p.latin, n0, n1, rows[1], nd);
        cells(ar, p.arabic, l0, l1, rows[0], 3, true);
        cells(ar.map(ch => SA_LETTERS[ch]), p.latin, l0, l1, rows[1], 3, true);
        strips.push([s0, yb, s1 - s0, yt - yb]);
        const sx = (s0 + s1) / 2, sh = yt - yb;
        put(stripInk, 'السعودية', p.arabic, sx, yt - sh * 0.12, sw, sh * 0.2);
        ['K', 'S', 'A'].forEach((ch, i) => put(stripInk, ch, p.latin, sx, yt - sh * (0.34 + i * 0.17), sw, sh * 0.17));
        if (p.mark !== 'none') {
          const r = Math.min(sw * 0.28, sh * 0.07), my = yb + sh * 0.1;
          stripInk.push(c => { c.beginPath(); if (p.mark === 'circle') c.arc(sx, my, r, 0, Math.PI * 2); else { c.moveTo(sx, my + r); c.lineTo(sx + r, my - r * 0.8); c.lineTo(sx - r, my - r * 0.8); c.closePath(); } c.fill(); });
        }
        if (p.cells) { if (mid) { vline(s0); vline(s1); } else { vline(n1); vline(s0); } hline(0, n0, n1); hline(0, l0, l1); }
      } else if (p.country === 'us') {
        put(ink, p.usTop.trim().toUpperCase(), p.latin, 0, yt - (yt - yb) * 0.14, xr - xl, (yt - yb) * 0.28);
        put(ink, [p.usPre.trim().toUpperCase(), num].filter(Boolean).join(' '), p.latin, 0, yb + (yt - yb) * 0.36, xr - xl, (yt - yb) * 0.66);
      } else if (p.country === 'qa') {
        const sw = (xr - xl) * 0.22, s0 = xl, s1 = xl + sw, sh = yt - yb;
        strips.push([s0, yb, sw, sh]);
        put(stripInk, 'قطر', p.arabic, (s0 + s1) / 2, yt - sh * 0.3, sw, sh * 0.45);
        put(stripInk, 'QATAR', p.latin, (s0 + s1) / 2, yb + sh * 0.22, sw, sh * 0.3);
        put(ink, num, p.latin, (s1 + xr) / 2, (yt + yb) / 2, xr - s1, sh);
      } else if (p.country === 'kw') {
        const bh = (yt - yb) * 0.3, by = yt - bh, codeW = (xr - xl) * 0.28;
        strips.push([xl, by, xr - xl, bh]);
        put(stripInk, 'KUWAIT', p.latin, xl + (xr - xl) * 0.25, by + bh / 2, (xr - xl) * 0.45, bh);
        put(stripInk, 'الكويت', p.arabic, xl + (xr - xl) * 0.75, by + bh / 2, (xr - xl) * 0.45, bh);
        put(ink, toLatinDigits(p.code), p.latin, xl + codeW / 2, (by + yb) / 2, codeW, by - yb);
        put(ink, num, p.latin, (xl + codeW + xr) / 2, (by + yb) / 2, xr - xl - codeW, by - yb);
        if (p.cells) lines.push([xl + codeW - p.dl / 2, yb, p.dl, by - yb]);
      } else {
        const em = EMIRATES.find(e => e[0] === p.emirate) ?? EMIRATES[1], bw = (xr - xl) * 0.32, sh = yt - yb;
        put(ink, toLatinDigits(p.code) || p.code.trim().toUpperCase(), p.latin, xl + bw / 2, yt - sh * 0.3, bw, sh * 0.55);
        put(ink, em[1], p.arabic, xl + bw / 2, yb + sh * 0.28, bw, sh * 0.22);
        put(ink, em[2], p.latin, xl + bw / 2, yb + sh * 0.09, bw, sh * 0.16);
        put(ink, num, p.latin, (xl + bw + xr) / 2, (yt + yb) / 2, xr - xl - bw, sh);
        if (p.cells) lines.push([xl + bw - p.dl / 2, yb, p.dl, sh]);
      }
      let text = ink.length || lines.length ? S.draw(g, c => { ink.forEach(f => f(c)); lines.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h)); }) : null;
      if (text && p.bold) text = S.offset(text, p.bold);
      if (p.fl > 0) {
        const ring = d => S.subtract(S.offset(rect, -d), S.offset(rect, -d - p.fl));
        const fr = p.double ? S.union(ring(fi), ring(fi + p.fl + 1)) : ring(fi);
        text = text ? S.union(text, fr) : fr;
      }
      if (text && holeF) text = S.subtract(text, S.offset(holeF, 1.5));
      const stripF = strips.length ? S.draw(g, c => strips.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h))) : null;
      let stripText = stripInk.length ? S.draw(g, c => stripInk.forEach(f => f(c))) : null;
      if (stripText && p.bold) stripText = S.intersect(S.offset(stripText, p.bold * 0.6), S.offset(stripF, -0.4));
      if (text && stripF) text = S.subtract(text, S.offset(stripF, 0.01));
      const { T, lh } = p;
      return [
        part('اللوحة', 'plate', p.c1, S.extrude(stripF ? S.subtract(plateF, stripF) : plateF, 0, T, p.foot)),
        text && part('الكتابة والإطار', 'text', p.c2, S.extrude(text, T - SEAM, T + lh)),
        stripF && part('الشريط', 'strip', p.c3, S.extrude(stripF, 0, T, p.foot)),
        stripText && part('كتابة الشريط', 'striptext', p.c4, S.extrude(stripText, T - SEAM, T + lh)),
      ].filter(Boolean);
    },
  },
};

// ---------- the kits ----------
export const KITS = {
  // «اسم بلغتين»: a thick Arabic name with an English script name riding on its left.
  bilingual: {
    nameKey: 'ar',
    tabs: [
      tab('الأسماء', 'Names',
        txt('ar', 'الاسم بالعربي', 'Arabic name', 'جود'),
        font('arFont', 'خط العربي', 'Arabic font', 'ruqaa', ARABIC),
        sel('tilt', 'ميلان الاسم', 'Name slant', 'L', [['L', 'مائل: طرفه الأيسر أوطى', 'Tilted: left end lower'], ['C', 'مستقيم', 'Straight'], ['R', 'مائل: طرفه الأيمن أوطى', 'Tilted: right end lower']]),
        rng('arW', 'عرض الاسم العربي (مم)', 'Arabic name width (mm)', 250, 100, 400, 5),
        txt('en', 'الاسم بالإنجليزي', 'English name', 'Joud'),
        font('enFont', 'خط الإنجليزي (خط يد)', 'English font (script)', 'pacifico', LATIN_SCRIPT),
        rng('enH', 'ارتفاع الإنجليزي (مم)', 'English height (mm)', 32, 16, 80)),
      tab('التركيب', 'Assembly',
        sel('mode', 'طبقات اللون الثاني', 'Second-colour layers', 'thru', [['thru', 'من أول طبقة: يمتد في كل السماكة', 'From the first layer: through the whole depth'], ['after', 'فوق الوجه فقط: يبدأ بعد انتهاء العربي', 'On top only: starts where the Arabic ends']]),
        chk('auto', 'مكان الإنجليزي تلقائي (يسار الاسم ومتداخل معه)', 'Place the English automatically (left of the name, overlapping)', true),
        rng('enX', 'تحريك الإنجليزي يسار (−) ويمين (+) (مم)', 'Move the English left (−) / right (+) (mm)', 0, -150, 150),
        rng('enY', 'تحريك الإنجليزي تحت (−) وفوق (+) (مم)', 'Move the English down (−) / up (+) (mm)', 0, -60, 60),
        rng('lift', 'بروز الإنجليزي فوق العربي (مم)', 'English stands above the Arabic (mm)', 2.5, 0.5, 8, 0.5),
        rng('enMax', 'أقصى عرض للإنجليزي % من العربي', 'Max English width, % of the Arabic', 55, 15, 80)),
      tab('السماكة', 'Thickness',
        rng('d1', 'سماكة الاسم العربي (مم)', 'Arabic name depth (mm)', 20, 6, 40),
        rng('d2', 'سماكة الإنجليزي خارج العربي (مم)', 'English depth outside the Arabic (mm)', 5, 3, 12, 0.5)),
      tab('الألوان', 'Colours', col('c1', 'العربي', 'Arabic', '#c8102e'), col('c2', 'الإنجليزي', 'English', '#ffffff')),
      PRINT_TAB,
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.arFont, p.ar || 'ا'), S.loadFont(p.enFont, p.en || 'A')]);
      const ar = p.ar.trim(), en = p.en.trim();
      if (!ar && !en) return [];
      const tilt = { L: 7, C: 0, R: -7 }[p.tilt];
      const A = ar ? S.textItem(ar, p.arFont, { width: p.arW, rot: tilt }) : null;
      let E = en ? S.textItem(en, p.enFont, { height: p.enH }) : null;
      const maxW = (A ? A.w : p.arW) * p.enMax / 100;
      if (E && E.w > maxW) E = S.textItem(en, p.enFont, { width: maxW });
      const ex = (p.auto && A && E ? -A.bw / 2 + E.w * 0.42 : 0) + p.enX;   // over the Arabic's left end
      const ey = (p.auto && A && E ? -A.bh * 0.18 : 0) + p.enY;
      const g = S.grid(box([...(A ? [{ cx: 0, cy: 0, bw: A.bw, bh: A.bh, pad: 3 }] : []), ...(E ? [{ cx: ex, cy: ey, bw: E.bw, bh: E.bh, pad: 3 }] : [])]));
      const Af = A && S.draw(g, c => A.draw(c, 0, 0));
      const Ef = E && S.draw(g, c => E.draw(c, ex, ey));
      const top = p.d1 + p.lift;
      const red = Af && (Ef && p.mode === 'thru' ? S.subtract(Af, Ef) : Af);
      const white = Ef && S.merge([
        Af ? S.extrude(S.offset(S.intersect(Ef, Af), SEAM), p.mode === 'thru' ? 0 : p.d1, top, p.foot) : null,
        S.extrude(Af ? S.subtract(Ef, Af) : Ef, 0, Af ? p.d2 : top, p.foot),
      ]);
      return [
        red && part('الاسم العربي', 'arabic', p.c1, S.extrude(red, 0, p.d1, p.foot)),
        white && part('الاسم الإنجليزي', 'english', p.c2, white),
      ].filter(Boolean);
    },
  },

  // «حرف إطار واسم بالوسط»: a hollow letter outline with a name across the middle.
  frame: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        letter('letter', 'الحرف', 'Letter', 'M'),
        font('lfont', 'خط الحرف', 'Letter font', 'fredoka', ['fredoka', 'titan', 'lemonada', 'bebas', 'abril', 'alfaslab', 'graduate', 'cairo', 'lalezar']),
        txt('name', 'الاسم (بارز فوق الحرف)', 'Name (raised across the letter)', 'ماريا'),
        font('nfont', 'خط الاسم', 'Name font', 'ruqaa', SCRIPT),
        rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 190, 60, 210, 2),
        rng('D', 'سماكة الحرف (مم)', 'Letter depth (mm)', 14, 6, 20),
        rng('rim', 'سمك حافة الحرف (مم)', 'Letter rim width (mm)', 6, 3, 12, 0.5),
        rng('rc', 'نعومة زوايا الحرف (مم)', 'Letter corner rounding (mm)', 5, 1, 9, 0.5),
        rng('ns', 'عرض الاسم نسبة لعرض الحرف', 'Name width as a share of the letter width', 0.8, 0.5, 1.1, 0.05),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 1.2, 0, 3, 0.2),
        rng('ol', 'عرض الحد الداكن حول الاسم (مم)', 'Dark outline round the name (mm)', 2.4, 0.8, 5, 0.2),
        rng('lift', 'بروز الاسم الملوّن (مم)', 'Coloured name stands out by (mm)', 3, 1, 4, 0.2)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#16161a'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'حد الاسم', 'Name outline', '#16161a')),
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
      const L = S.textItem(p.letter, p.lfont, { height: p.H });
      const name = p.name.trim();
      const N = name ? S.textItem(name, p.nfont, { width: L.w * p.ns }) : null;
      const pad = 3 + p.nb + p.ol;
      const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad }, ...(N ? [{ cx: 0, cy: 0, bw: N.bw, bh: N.bh, pad }] : [])]));
      const Lf = S.round(S.draw(g, c => L.draw(c, 0, 0)), p.rc);
      let frame = S.subtract(Lf, S.offset(Lf, -p.rim));
      const out = [];
      if (N) {
        let Nf = S.draw(g, c => N.draw(c, 0, 0));
        if (p.nb) Nf = S.offset(Nf, p.nb);
        const B = S.offset(Nf, p.ol);
        frame = S.subtract(frame, B);
        out.push(part('حد الاسم', 'outline', p.c3, S.extrude(S.subtract(B, Nf), 0, p.D)));
        out.push(part('الاسم', 'name', p.c2, S.extrude(Nf, 0, p.D + p.lift)));
      }
      out.unshift(part('الحرف', 'letter', p.c1, S.extrude(frame, 0, p.D)));
      return out.filter(Boolean);
    },
  },

  // «ميدالية حرف واسم»: a flat letter keychain with a script name on a light backing.
  keychain: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        letter('letter', 'الحرف', 'Letter', 'N'),
        font('lfont', 'خط الحرف', 'Letter font', 'graduate', COLLEGE),
        rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 48, 30, 90),
        rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
        rng('lbold', 'سُمك خط الحرف (مم) — بالسالب أنحف', 'Letter stroke (mm) — negative = thinner', 1, -3, 3, 0.1),
        rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 1, 0, 3, 0.1),
        txt('name', 'الاسم', 'Name', 'Name'),
        font('nfont', 'خط الاسم', 'Name font', 'pacifico', SCRIPT),
        rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 88, 60, 140, 2),
        rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 62, 30, 85),
        rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 6, -20, 20),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.3, 0, 1.2, 0.1)),
      tab('الشكل', 'Shape',
        rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 2, 0.8, 5, 0.1),
        rng('rimH', 'ارتفاع الحافة البارزة (مم)', 'Raised rim height (mm)', 0.5, 0, 1.6, 0.1),
        rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.1, 0.8, 3, 0.1),
        rng('sw', 'عرض الخلفية الفاتحة حول الاسم (مم)', 'Light backing round the name (mm)', 1.8, 1, 4, 0.1),
        rng('sh', 'ارتفاع الخلفية فوق الحرف (مم)', 'Backing above the letter (mm)', 0.6, 0.4, 2.5, 0.1),
        chk('ring', 'حلقة تعليق فوق', 'Keyring loop on top', true),
        rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2.2, 1.5, 3.5, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8e5bd8'), col('c2', 'خلفية الاسم', 'Name backing', '#f4f1ea'), col('c3', 'الاسم', 'Name', '#1b2a41')),
    ],
    build(p, S) {
      return letterTag(S, { ...p, nameH: 0.6, foot: 0, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
    },
  },

  // «حرف كبير مع اسم (22 سم)»: a large standing letter with a thick name.
  bigLetter: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        sel('style', 'شكل الحرف', 'Style', 'tr', [['tr', 'حرف كلاسيكي واسم سميك ملصوق', 'Classic letter with a thick name on it'], ['ln', 'مثل ميدالية حرف واسم (اسم بخلفية فاتحة)', 'Like the letter keychain (name on a light backing)']]),
        letter('letter', 'الحرف', 'Letter', 'N'),
        font('lfont', 'خط الحرف', 'Letter font', 'abril', ['abril', 'playfair', 'alfaslab', 'graduate', 'titan', 'bebas', 'cairo', 'lalezar']),
        rng('H', 'ارتفاع الحرف (مم) — 220 أو أكثر', 'Letter height (mm) — 220 or more', 220, 220, 250),
        rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1, 0.8, 1.4, 0.05),
        rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 0.5, 0, 4, 0.5),
        txt('name', 'الاسم', 'Name', 'Nicolas'),
        font('nfont', 'خط الاسم', 'Name font', 'pacifico', SCRIPT),
        rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 105, 60, 150, 5),
        rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 64, 30, 85),
        rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 12, -20, 25),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.8, 0, 3, 0.1)),
      tab('الشكل', 'Shape',
        sel('mode', 'طريقة الطباعة', 'How to print', 'two', [['two', 'جزئين: الحرف لحاله والاسم لحاله ويُلصق', 'Two parts: letter and name printed apart, then glued'], ['one', 'طبعة واحدة بكل الألوان', 'One print with all colours']]),
        rng('D', 'عمق الحرف (مم)', 'Letter depth (mm)', 20, 8, 30),
        rng('nt', 'سماكة الاسم (مم)', 'Name thickness (mm)', 6, 2, 10, 0.5),
        chk('edge', 'حافة بارزة حول الحرف', 'Raised edge round the letter', false),
        rng('rimH', 'ارتفاع الحافة (مم)', 'Edge height (mm)', 1.6, 0.6, 4, 0.1),
        rng('rimW', 'عرض الحافة (مم)', 'Edge width (mm)', 3, 1.5, 8, 0.5),
        rng('sw', 'عرض الخلفية الفاتحة حول الاسم (للشكل الثاني) (مم)', 'Light backing round the name (second style) (mm)', 8, 3, 14, 0.5)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8fcbe8'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'كتابة الاسم (للشكل الثاني)', 'Name text (second style)', '#1b2a41')),
    ],
    async build(p, S) {
      if (p.style === 'ln') {
        return letterTag(S, { letter: p.letter, lfont: p.lfont, H: p.H, sx: p.sx, lbold: 0, rc: p.rc, name: p.name, nfont: p.nfont,
          nw: p.nw, ny: p.ny, rot: p.rot, nb: p.nb, T: p.D, rimH: p.edge ? p.rimH : 0, rimW: p.rimW, sw: p.sw, sh: 2.5, nameH: 1.2,
          ring: false, hr: 2, foot: 0, c1: p.c1, c2: p.c2, c3: p.c3, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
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
  },
  ...PLATE_KITS,
  ...SPECIAL_KITS,
};

// ---------- defaults and validation (also used for saved designs) ----------
export const kitDefaults = key => Object.fromEntries(KITS[key].tabs.flatMap(tb => tb.c).map(c => [c.k, c.def]));
export function cleanParams(key, raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const c of KITS[key].tabs.flatMap(tb => tb.c)) {
    const v = o[c.k];
    if (c.type === 'rng') out[c.k] = Number.isFinite(+v) && v !== '' && v !== null ? Math.min(c.max, Math.max(c.min, Math.round(+v / c.step) * c.step)) : c.def;
    else if (c.type === 'sel') out[c.k] = c.opts.some(([x]) => x === v) ? v : c.def;
    else if (c.type === 'font') out[c.k] = c.opts.includes(v) ? v : c.def;
    else if (c.type === 'text') out[c.k] = typeof v === 'string' ? v.slice(0, c.max) : c.def;
    else if (c.type === 'letter') out[c.k] = typeof v === 'string' && LETTER_OK.test(v) ? v : c.def;
    else if (c.type === 'chk') out[c.k] = typeof v === 'boolean' ? v : c.def;
    else if (c.type === 'color') out[c.k] = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : c.def;
    if (c.type === 'rng') out[c.k] = Math.round(out[c.k] * 1000) / 1000;
  }
  return out;
}
