import { ALL_FONTS, KIT_FOUND, KIT_IMAGES, PIC_MODES, PRINT_TAB, SEAM, TABLER_ICONS, assembled, btn, chk, col, fieldBox, fit, font, img, part, picField, picLayers, rng, sel, stack, tab, tabIf, txt } from './shared.js';

const isPicColors = p => p.mode === 'image' && p.picMode === 'colors';
const EDGE_KINDS = [['none', 'بدون', 'None'], ['round', 'تدوير', 'Rounded'], ['chamfer', 'شطف', 'Chamfer']];
// Text over the clicker picture: up to 5 lines, each with its own font, colour, size and place.
const TEXT_LINE = { t: '', tf: 'lalezar', tc: '#111111', ts: 14, tv: 85, th: 50 };
const textLine = i => {
  const n = i + 1, on = p => p.ntext > i;
  return [
    { ...txt(`t${n}`, `نص ${n}`, `Text ${n}`, '', 30), when: on },
    { ...font(`tf${n}`, 'خطه', 'Its font', 'lalezar', ALL_FONTS), when: on },
    { ...col(`tc${n}`, 'لونه', 'Its colour', '#111111'), when: on },
    { ...rng(`ts${n}`, 'الحجم (% من التصميم)', 'Size (% of the design)', 14, 4, 60), when: on },
    { ...rng(`tv${n}`, 'مكانه رأسياً % (0 = فوق)', 'Up–down place % (0 = top)', 85, 0, 100), when: on },
    { ...rng(`th${n}`, 'مكانه أفقياً % (0 = يسار)', 'Left–right place % (0 = left)', 50, 0, 100), when: on },
    // removing a line moves the ones after it up
    { ...btn(`tdel${n}`, `حذف نص ${n}`, `Remove text ${n}`, q => {
      const out = { ntext: Math.max(0, q.ntext - 1) };
      for (let j = n; j <= 5; j++) for (const k of Object.keys(TEXT_LINE)) out[`${k}${j}`] = j < 5 ? q[`${k}${j + 1}`] : TEXT_LINE[k];
      return out;
    }), when: on },
  ];
};
const PC_CLEAR = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`pc${i + 1}`, '']));   // a tab shown only while `when` holds

function fieldReach(a, cx, cy) {
  const { W, H, k, ox, oy } = a.g; let m = 0;
  for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (a.f[r * W + i] > 0) m = Math.max(m, Math.hypot(ox + (i + 0.5) / k - cx, oy + (H - r - 0.5) / k - cy));
  return m;
}
// How far from (cx, cy) the field's inside reaches along the direction a (radians).
function rayEdge(F, cx, cy, a) {
  const { W, H, k, ox, oy } = F.g, at = (x, y) => { const i = Math.floor((x - ox) * k), r = H - 1 - Math.floor((y - oy) * k); return i >= 0 && r >= 0 && i < W && r < H && F.f[r * W + i] > 0; };
  let d = 0;
  for (let t = 0; t < W + H; t += 0.25) if (at(cx + t * Math.cos(a), cy + t * Math.sin(a))) d = t;
  return d;
}
// A colour mixed with another: t = 0 keeps the first, 1 gives the second.
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// Side textures for a wall: grooves `depth` mm deep in the outer band of `outline`, by height z.
// u runs round the wall (mm, from the angle about the outline's middle); every pattern repeats a
// whole number of times round it, so it meets itself without a seam. Returns z => field of grooves.
const WALL_TEXTURES = [['none', 'بدون', 'None'], ['knurl', 'خشن (شبكة مائلة)', 'Knurled (diagonal grid)'], ['honeycomb', 'خلية نحل', 'Honeycomb'],
  ['brick', 'طوب', 'Brick'], ['lines', 'خطوط عمودية', 'Vertical lines'], ['waves', 'موجات', 'Waves'], ['carbon', 'كربون', 'Carbon weave'],
  ['dimples', 'نقر دائري', 'Round dimples'], ['scales', 'قشور', 'Scales']];
function wallTexture(S, outline, kind, depth = 0.5, size = 4) {
  // the grooves reach 0.3 mm past the outside, so their edge never lies on the wall's own outline
  // (a straight wall along the pixel grid otherwise leaves the solid not closed)
  const band = S.subtract(S.offset(outline, 0.3), S.offset(outline, -depth)), { W, H, k, ox, oy } = band.g, b = fieldBox(outline);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, idx = [], ang = [];
  let rs = 0;
  for (let i = 0; i < W * H; i++) {
    if (band.f[i] <= 0) continue;
    const x = ox + (i % W + 0.5) / k - cx, y = oy + (H - ((i / W) | 0) - 0.5) / k - cy;
    idx.push(i); ang.push(Math.atan2(y, x)); rs += Math.hypot(x, y);
  }
  const L = 2 * Math.PI * rs / Math.max(1, idx.length) / (size / 4), per = p => L / Math.max(1, Math.round(L / p));
  const fr = x => x - Math.floor(x), sc = size / 4;
  const pat = {
    knurl: (() => { const P = per(2.4); return (u, z) => fr((u + z) / P) < 0.25 || fr((u - z) / P) < 0.25; })(),
    honeycomb: (() => {
      const w = per(2.6), s = w / Math.sqrt(3);                         // pointy hexagons, w across the flats
      return (u, z) => {
        const r = Math.round(z / (1.5 * s)), q = Math.round(u / w - (r & 1) / 2);
        let best = Infinity;
        for (const dr of [-1, 0, 1]) for (const dq of [-1, 0, 1]) {
          const rr = r + dr, cu = (q + dq + (rr & 1) / 2) * w, cz = rr * 1.5 * s;
          best = Math.min(best, Math.hypot(u - cu, z - cz));
        }
        // near a cell edge when the nearest two centres are about equally far: approximated by distance
        return best > s * 0.68;
      };
    })(),
    brick: (() => { const Wb = per(4); return (u, z) => { const row = Math.floor(z / 2); return fr(z / 2) < 0.25 || fr(u / Wb + (row & 1) / 2) < 0.12; }; })(),
    lines: (() => { const P = per(2); return u => fr(u / P) < 0.4; })(),
    waves: (() => { const P = per(6); return (u, z) => fr((z + 0.7 * Math.sin(2 * Math.PI * u / P)) / 2) < 0.3; })(),
    carbon: (() => { const c = per(1.6); return (u, z) => { const i = Math.floor(u / c), j = Math.floor(z / 1.6); return (i + j) & 1 ? fr(u / c) < 0.3 : fr(z / 1.6) < 0.3; }; })(),
    dimples: (() => { const P = per(2.2); return (u, z) => { const row = Math.round(z / 1.9), off = (row & 1) / 2; return Math.hypot(u - (Math.round(u / P - off) + off) * P, z - row * 1.9) < 0.7; }; })(),
    scales: (() => {
      const w = per(3.2), h = 1.6, r = w / 2;
      return (u, z) => {
        for (const row of [Math.floor(z / h), Math.floor(z / h) - 1]) {
          const sh = (row & 1) * w / 2, cu = (Math.floor((u - sh) / w) + 0.5) * w + sh, d = Math.hypot(u - cu, z - row * h);
          if (z >= row * h && Math.abs(d - r) < 0.2) return true;
        }
        return false;
      };
    })(),
  }[kind];
  if (!pat) return null;
  return z => {
    const cov = new Float32Array(W * H);
    for (let n = 0; n < idx.length; n++) {
      const a = ang[n], u = (a < 0 ? a + 2 * Math.PI : a) / (2 * Math.PI) * L;
      if (pat(u / sc, z / sc)) cov[idx[n]] = 1;
    }
    return S.intersect(S.coverage(band.g, cov), band);
  };
}
// A solid from z0 to z1 whose outline at height z is at(z, d): d is how far a rounded or chamfered edge
// ({ kind: 'round' | 'chamfer', a }) pulls the outline in near the bottom (bot) and the top (top).
// It is built in thin slices there; `breaks` are heights where at() changes. Slices overlap by SEAM.
function edgedStack(S, at, z0, z1, bot, top, breaks = [], foot = 0) {
  const inset = (e, u) => (!e || u >= e.a ? 0 : e.kind === 'chamfer' ? e.a - u : e.a - Math.sqrt(e.a * e.a - (e.a - u) ** 2));
  const cuts = new Set([z0, z1, ...breaks.filter(z => z > z0 && z < z1)]);
  for (const [e, from, dir] of [[bot, z0, 1], [top, z1, -1]]) {
    if (!e) continue;
    const n = Math.max(2, Math.ceil(e.a / 0.2));
    for (let i = 1; i < n; i++) cuts.add(from + dir * e.a * i / n);
    cuts.add(from + dir * e.a);
  }
  const zs = [...cuts].filter(z => z >= z0 && z <= z1).sort((a, b) => a - b), geos = [];
  for (let i = 0; i < zs.length - 1; i++) {
    const za = zs[i], zb = zs[i + 1];
    if (zb - za < 1e-3) continue;
    const zm = (za + zb) / 2, d = Math.max(inset(bot, zm - z0), inset(top, z1 - zm)), f = at(zm, d);
    if (f && !S.isEmpty(f)) geos.push(S.extrude(f, za - (i ? SEAM : 0), zb, i ? 0 : foot));
  }
  return S.merge(geos);
}

const isMode = (...m) => p => m.includes(p.mode);
// An MX-style switch as the reference fits it (mm): the plate's hole and lip (1.4 thick, its top at height 0),
// the hollow under it for the switch's body, the floor; the button's skirt foot and stem (flared where it
// meets the slab), the cross socket, the room each switch needs, the face standing PROUD over the walls.
const HOLE = 13.86, CAV = 15.5, CAV_R = 1.8, LIP = 1.4, CHAMF = 0.53, DEEP = 7.85, FLOOR = 1.6;
const STEM_BOT = 4.35, STEM_TOP = 9.99, STEM_R = 2.75, FLARE_R = 3.9, FLARE_Z = 8.3, CROSS_L = 4.14, CROSS_W = 1.29;
const CLEAR = 18.54, CLEAR_R = 3.5, GUARD = 14.8, SKIRT = 1.4, PROUD = 4;
// The example shown until a picture is picked: our own small badge, a pointer clicking.
const SAMPLE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 64 64"><rect x="4" y="4" width="56" height="56" rx="13" fill="#2fa58f"/>'
  + '<path d="M25 15v31l7.2-7 5 11.2 5-2.2-5-11h10z" fill="#ffffff"/><path d="M13 16h6M16.5 8.5l3.8 3.8M25 7v4.5" stroke="#f2c14e" stroke-width="3.2" stroke-linecap="round"/></svg>';
let samplePic = null;
const samplePicture = () => (samplePic ??= (async () => {
  const url = URL.createObjectURL(new Blob([SAMPLE_SVG], { type: 'image/svg+xml' }));
  try { const im = new Image(); im.src = url; await im.decode(); return await createImageBitmap(im); } finally { URL.revokeObjectURL(url); }
})());

// «كليكر بزر كيبورد»: a button cap with your design over a mechanical key switch, in a small housing.
export const clicker = {
  nameKey: 'word',
  tabs: [
    tab('التصميم', 'Design',
      { ...sel('mode', 'نوع التصميم', 'Design type', 'image', [['image', 'صورة أو شعار — ارفع أي صورة', 'Picture or logo — upload any picture'], ['letter', 'حرف — حرف كبير مميز', 'Letter — one big letter'], ['word', 'اسم أو كلمة — بأي خط', 'Name or word — in any font'], ['symbol', 'أيقونة — قلب، نجمة…', 'Icon — heart, star…']]),
        presets: { image: { olOn: false }, letter: { olOn: true }, word: { olOn: true }, symbol: { olOn: false } } },
      { ...txt('letter', 'الحرف (حرف أو حرفين)', 'The letter (one or two)', 'K', 2), when: isMode('letter') },
      { ...rng('lh', 'حجم الحرف: الارتفاع (مم) — 0 = تلقائي', 'Letter size: height (mm) — 0 = automatic', 0, 0, 80), when: isMode('letter') },
      { ...txt('word', 'اكتب الاسم أو الكلمة (حط / عشان تنزل سطر)', 'Type the name or word (/ starts a new line)', 'تخصيص', 16), when: isMode('word') },
      { ...sel('wpiece', 'شكل القطعة', 'Piece shape', 'auto', [['auto', 'تلقائي (حسب الكلمة)', 'Automatic (from the word)'], ['letters', 'على شكل الحروف', 'Following the letters'], ['pill', 'كبسولة أنيقة', 'Neat capsule']]), when: isMode('word') },
      { ...rng('wh', 'حجم الكلمة: ارتفاع الحروف (مم) — 0 = تلقائي', 'Word size: letter height (mm) — 0 = automatic', 0, 0, 60), when: isMode('word') },
      { ...rng('wsp', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.4, 0.01), when: isMode('word') },
      { ...font('font', 'الخط', 'Font', 'lalezar', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'marker', 'blackops', 'changa', 'kufam']), when: isMode('letter', 'word') },
      { ...sel('sym', 'الأيقونة', 'Icon', 't-heart', TABLER_ICONS), when: isMode('symbol') },
      { ...img('pic', 'الصورة (PNG أو JPG)', 'Picture (PNG or JPG)'), when: isMode('image') },
      { ...sel('picMode', 'ما يُطبع من الصورة', 'Which parts of the picture', 'colors', [['colors', 'الصورة بألوانها (عدة ألوان)', 'The picture in its colours (several colours)'], ...PIC_MODES]), when: isMode('image') },
      { ...chk('bgAuto', 'شيل الخلفية تلقائياً', 'Remove the background automatically', true), when: p => p.mode === 'image' && p.picMode === 'colors' && !p.keepAll },
      { ...rng('bgSens', 'حساسية إزالة الخلفية — 0 = تلقائي (زِدها لو بقي شيء من الخلفية، نقّصها لو انحذف لون فاتح)', 'Background removal strength — 0 = automatic (raise it if some background is left, lower it if a light colour went)', 0, 0, 30), when: p => p.mode === 'image' && p.picMode === 'colors' && p.bgAuto && !p.keepAll },
      { ...chk('keepAll', 'خلّ الصورة كاملة بخلفيتها', 'Keep the whole picture with its background', false), when: p => p.mode === 'image' && p.picMode === 'colors' },
      { ...rng('level', 'حد الداكن %', 'Dark threshold %', 50, 10, 90), when: p => p.mode === 'image' && (p.picMode === 'dark' || p.picMode === 'light') },
      rng('bold', 'سماكة الحروف / تسميك التصميم (مم)', 'Letters / design bolder by (mm)', 0, 0, 1.5, 0.1),
      chk('olOn', 'إطار حول التصميم (Outline) — مثل الستيكر', 'Outline round the design — like a sticker', false),
      { ...rng('outl', 'عرض الإطار (مم)', 'Outline width (mm)', 1.8, 0.6, 4, 0.1), when: p => p.olOn },
      rng('rot', 'تدوير (°)', 'Rotate (°)', 0, -180, 180, 5)),
    tabIf(isMode('image'), 'تعديل الصورة', 'Edit picture',
      ...[0, 1, 2, 3, 4].flatMap(textLine),
      { ...btn('ntext', 'إضافة نص فوق الصورة (حتى 5 أسطر)', 'Add text over the picture (up to 5 lines)', q => ({ ntext: Math.min(5, q.ntext + 1) })), def: 0, max: 5, when: p => p.ntext < 5 },
      sel('crop', 'القص', 'Crop', 'none', [['none', 'بدون قص', 'No crop'], ['1:1', 'مربع 1:1', 'Square 1:1'], ['4:3', '4:3', '4:3'], ['3:2', '3:2', '3:2'], ['16:9', '16:9', '16:9']]),
      rng('exp', 'التعريض', 'Exposure', 1, 0.5, 1.5, 0.05),
      rng('con', 'التباين', 'Contrast', 1, 0.5, 1.5, 0.05),
      rng('sat', 'تشبّع الألوان', 'Saturation', 1, 0, 2, 0.05),
      rng('bri', 'السطوع', 'Brightness', 1, 0.5, 1.5, 0.05),
      rng('wb', 'توازن الأبيض (دافئ ↔ بارد)', 'White balance (warm ↔ cool)', 1, 0.7, 1.3, 0.02),
      rng('hi', 'الإضاءات العالية', 'Highlights', 1, 0.5, 1.5, 0.05),
      rng('sh', 'الظلال', 'Shadows', 1, 0.5, 1.5, 0.05)),
    tab('الشكل والمقاس', 'Shape & size',
      sel('shape', 'شكل الزر', 'Button shape', 'outline', [['outline', 'حسب حدود التصميم', 'Follows the design'], ['circle', 'دائرة', 'Circle'], ['square', 'مربع', 'Square'], ['hexagon', 'سداسي', 'Hexagon'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['oval', 'بيضة', 'Egg']]),
      rng('size', 'مقاس التصميم (مم) — كل ما زاد صار فيه مكان لكليكات أكثر', 'Design size (mm) — bigger leaves room for more switches', 35, 20, 160),
      rng('top', 'سماكة وجه الزر (مم)', 'Button face thickness (mm)', 1.5, 1, 4, 0.1),
      rng('cd', 'عمق ألوان الصورة / بروز التصميم (مم)', 'Picture colour depth / design relief (mm)', 0.8, 0.2, 3, 0.1),
      sel('wshape', 'شكل الجدران حول الصورة', 'Wall shape round the picture', 'follow', [['follow', 'تتبع حدود الصورة', 'Follows the picture'], ['rect', 'مستطيل بزوايا مدوّرة', 'Rounded rectangle'], ['pill', 'كبسولة', 'Pill'], ['circle', 'دائرة', 'Circle'], ['hexagon', 'سداسي', 'Hexagon']]),
      { ...rng('wr', 'تدوير زوايا الجدار (مم) — للمستطيل', 'Wall corner rounding (mm) — rectangle', 4, 0, 25), when: p => p.wshape === 'rect' },
      rng('wt', 'سماكة الجدار (مم) — 0 = تلقائي', 'Wall thickness (mm) — 0 = automatic', 0, 0, 12, 0.5),
      sel('bEdge', 'حافة الزر العلوية', 'Button top edge', 'none', EDGE_KINDS),
      { ...rng('bEa', 'مقدارها (مم)', 'By (mm)', 0.6, 0.2, 2.5, 0.1), when: p => p.bEdge !== 'none' },
      sel('hEdge', 'حواف القاعدة (فوق وتحت)', 'Base edges (top and bottom)', 'round', EDGE_KINDS),
      { ...rng('hEa', 'مقدارها (مم)', 'By (mm)', 1.2, 0.2, 2.5, 0.1), when: p => p.hEdge !== 'none' },
      sel('tex', 'ملمس الجدار الجانبي', 'Side wall texture', 'none', WALL_TEXTURES),
      { ...rng('texD', 'عمق الملمس (مم)', 'Texture depth (mm)', 0.6, 0.3, 1.2, 0.1), when: p => p.tex !== 'none' },
      { ...rng('texS', 'حجم نقشة الملمس (مم)', 'Texture pattern size (mm)', 4, 2, 8, 0.5), when: p => p.tex !== 'none' }),
    tab('السويتش والقياس', 'Switch & fit',
      sel('nsw', 'عدد السويتشات', 'Number of switches', 'auto', [['auto', 'تلقائي حسب حجم التصميم', 'Automatic from the design size'], ...[1, 2, 3, 4, 5, 6, 7].map(n => [String(n), n === 1 ? 'سويتش واحد' : n === 2 ? 'سويتشين' : `${n} سويتشات`, n === 1 ? 'One switch' : `${n} switches`])]),
      rng('gapB', 'خلوص الزر داخل القاعدة (مم) — 0 = المضبوط، زِد لو يحك', 'Button clearance in the base (mm) — 0 = standard; raise it if it rubs', 0, -0.3, 0.6, 0.05),
      rng('clr', 'خلوص ساق الزر على السويتش — زِد لو ضيق', 'Stem fit on the switch — raise it if tight', 0, -1, 1, 0.2),
      chk('test', 'قطعة اختبار المقاس (اطبعها أول مرة)', 'Fit test piece (print it the first time)', false)),
    tab('الميدالية', 'Keyring',
      chk('ring', 'أضف حلقة ميدالية', 'Add a keyring loop', false),
      { ...sel('rtype', 'النوع', 'Type', 'loop', [['loop', 'حلقة خارجية', 'Outside loop'], ['hole', 'فتحة في القاعدة', 'Hole in the base']]), when: p => p.ring },
      { ...sel('rang', 'مكان الحلقة', 'Loop position', '90', [['90', 'فوق', 'Top'], ['0', 'يمين', 'Right'], ['180', 'يسار', 'Left'], ['270', 'تحت', 'Bottom'], ['45', 'فوق يمين', 'Top right'], ['135', 'فوق يسار', 'Top left'], ['315', 'تحت يمين', 'Bottom right'], ['225', 'تحت يسار', 'Bottom left'], ...[15, 30, 60, 75, 105, 120, 150, 165].map(d => [String(d), `${d}°`, `${d}°`])]), when: p => p.ring },
      { ...rng('roff', 'إزاحة جانبية (مم)', 'Sideways shift (mm)', 0, -10, 10, 0.5), when: p => p.ring },
      { ...rng('rd', 'قطر الفتحة (مم)', 'Hole diameter (mm)', 5.2, 3, 8, 0.1), when: p => p.ring }),
    tab('العرض', 'View',
      chk('showMX', 'اعرض سويتش MX للتأكد من التركيب', 'Show an MX switch to check the fit', false),
      chk('explode', 'عرض مفكوك (الزر مرفوع فوق القاعدة)', 'Exploded view (button lifted over the base)', false)),
    tab('الألوان', 'Colours',
      { ...chk('colAuto', 'عدد ألوان الصورة تلقائي (حسب صورتك)', 'Number of picture colours: automatic (from your picture)', true), when: p => p.mode === 'image' && p.picMode === 'colors' },
      { ...rng('ncol', 'عدد الألوان', 'Number of colours', 4, 2, 12), when: p => p.mode === 'image' && p.picMode === 'colors' && !p.colAuto },
      { ...rng('detail', 'حفظ التفاصيل الصغيرة (عيون، خطوط رفيعة، كتابة صغيرة) — زِدها لو اختفى شيء', 'Keep small details (eyes, thin lines, small text) — raise it if something is lost', 0.85, 0, 1, 0.05), when: p => p.mode === 'image' && p.picMode === 'colors' },
      { ...rng('smoothE', 'تنعيم الحواف', 'Edge smoothing', 0.15, 0, 1, 0.05), when: p => p.mode === 'image' && p.picMode === 'colors' },
      // one picker per colour found in the picture; empty means «the picture's own colour»
      ...Array.from({ length: 12 }, (_, i) => ({ ...col(`pc${i + 1}`, `لون ${i + 1} من الصورة`, `Picture colour ${i + 1}`, ''),
        when: p => isPicColors(p) && (KIT_FOUND.get('clicker')?.length ?? 0) > i, auto: () => KIT_FOUND.get('clicker')?.[i] })),
      { ...btn('picCols', 'ألوان الصورة الأصلية', 'The picture\'s own colours', () => PC_CLEAR), when: isPicColors },
      { ...btn('fewer', 'ألوان أقل', 'Fewer colours', (p, f) => ({ colAuto: false, ncol: Math.max(2, (f?.length ?? p.ncol) - 1), ...PC_CLEAR })), when: isPicColors },
      { ...btn('more', 'ألوان أكثر', 'More colours', (p, f) => ({ colAuto: false, ncol: Math.min(12, Math.max(f?.length ?? 0, p.colAuto ? 0 : p.ncol) + 1), ...PC_CLEAR })), when: isPicColors },
      chk('bevel', 'شطف حواف الأجزاء المرفوعة', 'Chamfer the edges of the raised parts', false),
      sel('scheme', 'تنسيق ألوان الزر والقاعدة', 'Button and base colours', 'auto', [['auto', 'درجات من نفس اللون (تلقائي)', 'Shades of the same colour (automatic)'], ['dark', 'قاعدة داكنة أنيقة', 'Neat dark base'], ['light', 'قاعدة فاتحة ناعمة', 'Soft light base'], ['design', 'القاعدة بلون التصميم', 'Base in the design colour'], ['custom', 'ألوان أختارها بنفسي', 'Colours I pick']]),
      { ...col('c1', 'العلبة', 'Housing', '#161616'), when: p => p.scheme === 'custom' }, { ...col('c2', 'الزر', 'Button', '#f7f7f5'), when: p => p.scheme === 'custom' },
      { ...col('c3', 'التصميم', 'Design', '#1b2a41'), when: p => !(p.mode === 'image' && p.picMode === 'colors') },
      { ...col('c4', 'الإطار حول التصميم', 'Outline round the design', '#f7f7f5'), when: p => p.olOn }),
    PRINT_TAB,
  ],
  viewOnly: ['showMX', 'explode'],
  async build(p, S) {
    // the fit test: a switch plate with one hole, and a button stem on a small disc
    if (p.test) {
      const gt = S.grid({ x0: -14, y0: -14, x1: 44, y1: 14 }), cS = p.clr / 10, cw = CROSS_W + 2 * cS, cl = CROSS_L + 2 * cS;
      const plate = S.subtract(S.draw(gt, c => { c.beginPath(); c.roundRect(-12, -12, 24, 24, 3); c.fill(); }), S.draw(gt, c => c.fillRect(-HOLE / 2, -HOLE / 2, HOLE, HOLE)));
      const stemT = S.subtract(S.circle(gt, 30, 0, STEM_R), S.draw(gt, c => { c.fillRect(30 - cl / 2, -cw / 2, cl, cw); c.fillRect(30 - cw / 2, -cl / 2, cw, cl); }));
      return [part('اختبار — لوحة السويتش', 'test-plate', '#f7f7f5', S.extrude(plate, 0, LIP, p.foot), 'Plate'),
        part('اختبار — ساق الزر', 'test-stem', '#f7f7f5', S.merge([S.extrude(S.circle(gt, 30, 0, 7), 0, 1.5, p.foot), S.extrude(stemT, 1.5 - SEAM, 6.5)]), 'Stem')].filter(Boolean);
    }
    // the design fits the button's size less its margin (the outline's width, or a little plain edge)
    const isText = p.mode === 'letter' || p.mode === 'word', ow = p.olOn ? p.outl : 0, margin = ow ? ow + 0.35 : isText ? 1.6 : 0.9, TOL = 0.4 + p.gapB;
    const s = Math.max(6, p.size - 2 * margin), rot = p.rot * Math.PI / 180, R = Math.max(10.5, (p.size + 8) / 2);
    const Rg = R * 1.5 + 3, g = S.grid({ x0: -Rg - 16, y0: -Rg - 16, x1: Rg + 16, y1: Rg + 16 });
    let design, layers = null;
    if (p.mode === 'letter' || p.mode === 'word') {
      const lines = (p.mode === 'letter' ? p.letter : p.word).split('/').map(x => x.trim()).filter(Boolean);
      if (!lines.length) return [];
      await S.loadFont(p.font, lines.join(''));
      const fixedH = p.mode === 'letter' ? p.lh : p.wh, sp = p.mode === 'word' ? { spacing: p.wsp } : {};
      const its = lines.map(l => fit(S, l, p.font, fixedH || s * 0.8 / lines.length, fixedH ? 0 : s, sp));
      const ys = stack(its, s * 0.08, 0);
      design = S.draw(g, c => { c.rotate(rot); its.forEach((it, i) => it.draw(c, 0, ys[i])); });
    } else if (p.mode === 'symbol') design = S.symbol(g, p.sym, [[0, 0]], s, rot);
    else {
      // until a picture is picked, our example badge stands in
      const pic = (p.pic && KIT_IMAGES.get('clicker.pic')) || await samplePicture();
      // the picture w mm wide centred on (cx, cy): one field per colour (each prints in its own colour), or one field
      const drawPic = (w, cx, cy) => {
        if (p.picMode !== 'colors') { layers = null; design = picField(S, g, pic, cx, cy, w, p.picMode, p.level, rot); return; }
        layers = picLayers(pic, p).map(l => ({ f: S.image(g, l.mask, cx, cy, w, { mode: 'alpha', rot }), color: l.color, area: l.n })).filter(l => !S.isEmpty(l.f));
        design = layers.length ? layers.map(l => l.f).reduce((a, b) => S.union(a, b)) : null;
      };
      drawPic(s, 0, 0);
      if (!design || S.isEmpty(design)) return [];
      // sized by what prints of it (not its empty or removed surroundings): its longer side is s, centred
      const pb = fieldBox(design), f = s / Math.max(pb.x1 - pb.x0, pb.y1 - pb.y0);
      if (Math.abs(f - 1) > 0.01 || Math.hypot(pb.x0 + pb.x1, pb.y0 + pb.y1) > 0.4) drawPic(s * f, -(pb.x0 + pb.x1) / 2 * f, -(pb.y0 + pb.y1) / 2 * f);
      if (!design || S.isEmpty(design)) return [];
      if (layers) {
        KIT_FOUND.set('clicker', layers.map(l => l.color));
        layers.forEach((l, i) => { if (p[`pc${i + 1}`]) l.color = p[`pc${i + 1}`]; });   // a colour changed by hand
      }
      // text over the picture: each line its own part, in front of the picture (later lines in front)
      const lines = Array.from({ length: Math.min(5, p.ntext || 0) }, (_, i) => i + 1).filter(n => p[`t${n}`]?.trim());
      if (lines.length) {
        await Promise.all(lines.map(n => S.loadFont(p[`tf${n}`], p[`t${n}`])));
        if (!layers) layers = [{ f: design, color: p.c3, area: Infinity }];
        for (const n of lines) {
          const it = fit(S, p[`t${n}`].trim(), p[`tf${n}`], s * p[`ts${n}`] / 100, s * 1.4);
          const T = it && S.draw(g, c => { c.rotate(rot); it.draw(c, (p[`th${n}`] / 100 - 0.5) * s, (0.5 - p[`tv${n}`] / 100) * s); });
          if (!T || S.isEmpty(T)) continue;
          for (const l of layers) l.f = S.subtract(l.f, T);
          layers.push({ f: T, color: p[`tc${n}`], area: 0 });
          design = S.union(design, T);
        }
        layers = layers.filter(l => !S.isEmpty(l.f));
      }
    }
    const inkF = design;                                  // the design before bolding and outline
    if (p.bold) design = S.offset(design, p.bold);
    const outline = ow > 0 ? S.subtract(S.offset(design, ow), design) : null;
    if (outline) design = S.union(design, outline);
    // in colour mode each colour grows into the bolding ring round it, smallest colours first
    // (so thin details keep their own colour and get thicker); colours never overlap
    if (layers && p.bold) {
      let rest = S.subtract(S.offset(inkF, p.bold), inkF);
      for (const l of [...layers].sort((a, b) => a.area - b.area)) {
        const take = S.intersect(S.offset(l.f, p.bold), rest);
        l.f = S.union(l.f, take); rest = S.subtract(rest, take);
      }
    }
    // ---- the button's outline: round the design (its margin, its hollows closed), a capsule, or a shape
    const shp = p.mode === 'word' && p.wpiece !== 'auto' ? (p.wpiece === 'pill' ? 'pill' : 'outline') : p.shape;
    const kind = { circle: 'circle', square: 'squircle', hexagon: 'hexagon', heart: 'heart', star: 'star8', oval: 'oval' }[shp];
    const db = fieldBox(design);
    let cap = shp === 'pill' ? S.plate(g, 'pill', (db.x0 + db.x1) / 2, (db.y0 + db.y1) / 2, db.x1 - db.x0 + 2 * margin + 4.4, Math.max(db.y1 - db.y0 + 2 * margin + 2, CLEAR + 2 * TOL + 2.2))
      : kind ? S.plate(g, kind, 0, 0, p.size * 1.2, p.size * 1.2 * (p.shape === 'oval' ? 1.2 : 1))
        : S.close(S.offset(design, ow ? 0.35 : margin), isText ? 2.5 : 4);
    // switches: one, or several in a row along the button's long side (19.05 mm apart at least)
    const cb0 = fieldBox(cap), along = cb0.x1 - cb0.x0 >= cb0.y1 - cb0.y0, Lc = Math.max(cb0.x1 - cb0.x0, cb0.y1 - cb0.y0);
    const nS = Math.max(1, Math.min(p.nsw === 'auto' ? (Lc <= 62 ? 1 : Lc <= 110 ? 2 : 3) : +p.nsw, 1 + Math.floor(Math.max(0, Lc - 22) / 19.05)));
    const pitch = nS > 1 ? (Lc - 22) / (nS - 1) : 0, ccx = (cb0.x0 + cb0.x1) / 2, ccy = (cb0.y0 + cb0.y1) / 2;
    const sw = Array.from({ length: nS }, (_, i) => { const o = (i - (nS - 1) / 2) * pitch; return along ? [ccx + o, ccy] : [ccx, ccy + o]; });
    const atSw = (w, h = w, r = 0) => S.draw(g, c => sw.forEach(([x, y]) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2)); c.fill(); }));
    // the button always covers its switches whole
    if (shp === 'outline') cap = S.close(S.union(cap, atSw(CLEAR + 2 * TOL + 0.2, CLEAR + 2 * TOL + 0.2, CLEAR_R + TOL + 0.3)), 2);
    const face = S.offset(cap, -(ow ? 0.35 : margin));               // where the design's colours lie

    // ---- heights, from the top of the switch plate (the reference's): the cap's skirt and stems from
    // STEM_BOT to STEM_TOP, its slab above with the colours set flush in its top `cd` mm; the base from
    // its floor up to PROUD below the button's face
    const slabB = STEM_TOP, imgB = slabB + p.top, slabT = imgB + p.cd, bodyT = slabT - PROUD, bodyB = -(DEEP + FLOOR), Hb = bodyT - bodyB;
    // ---- base: floor, a hollow for the switch's body, the 1.4 mm plate it clips into, then walls round a well
    const well = S.union(S.offset(cap, TOL), atSw(CLEAR, CLEAR, CLEAR_R));
    const wall = p.wt > 0 ? p.wt : isText ? 3.5 : 2.6;
    let houseF = S.offset(well, wall);
    if (p.wshape !== 'follow') {
      const b = fieldBox(well), w = b.x1 - b.x0 + 2 * wall, h = b.y1 - b.y0 + 2 * wall, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      const rr = r => S.draw(g, c => { c.beginPath(); c.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(r, w / 2, h / 2)); c.fill(); });
      const reach = () => fieldReach(well, cx, cy) + wall;
      houseF = S.union(houseF, p.wshape === 'rect' ? rr(p.wr) : p.wshape === 'pill' ? rr(Math.min(w, h) / 2)
        : p.wshape === 'circle' ? S.circle(g, cx, cy, reach()) : S.plate(g, 'hexagon', cx, cy, reach() * 2.32, reach() * 2.32));
    }
    // keyring: a loop out from the base's foot, or a lobe with a hole, in the chosen direction
    let foot = houseF, outer = houseF, ringHole = null;
    const loopT = Math.max(2.5, Math.min(4, Hb * 0.35));
    if (p.ring) {
      const a = +p.rang * Math.PI / 180, hb0 = fieldBox(houseF), r = p.rd / 2;
      const ox0 = (hb0.x0 + hb0.x1) / 2 - Math.sin(a) * p.roff, oy0 = (hb0.y0 + hb0.y1) / 2 + Math.cos(a) * p.roff, e = rayEdge(houseF, ox0, oy0, a);
      const arm = (d, hw) => S.draw(g, c => { c.translate(ox0, oy0); c.rotate(a); c.beginPath(); c.roundRect(0, -hw, d + hw, 2 * hw, hw); c.fill(); });
      if (p.rtype === 'loop') {
        const d = e + r + 1.9, hx = ox0 + d * Math.cos(a), hy = oy0 + d * Math.sin(a);
        ringHole = S.circle(g, hx, hy, r); foot = S.subtract(S.union(houseF, arm(d, r + 2.2)), ringHole);
      } else {
        // pushed out until the hole clears the well by 0.9 mm
        let d = e - r * 0.2;
        for (let i = 0; i < 40 && S.sample(S.offset(well, r + 0.9), ox0 + d * Math.cos(a), oy0 + d * Math.sin(a)) > 0; i++) d += 0.25;
        const hx = ox0 + d * Math.cos(a), hy = oy0 + d * Math.sin(a);
        ringHole = S.circle(g, hx, hy, r); outer = S.union(houseF, S.circle(g, hx, hy, r + 2.2)); foot = S.subtract(outer, ringHole);
      }
    }
    // the base's top and bottom edges rounded or chamfered (never deeper than the wall allows)
    const hb = p.hEdge !== 'none' ? { kind: p.hEdge, a: Math.min(p.hEa, Hb * 0.3, 2.5, Math.max(0.2, wall - 0.4)) } : null;
    const tex = p.tex !== 'none' ? wallTexture(S, outer, p.tex, Math.min(p.texD, wall * 0.6), p.texS) : null;
    const tz0 = (hb ? hb.a : 0) + 0.35, tz1 = Hb - (hb ? hb.a : 0) - 0.35;
    const zp = z => z + bodyB;                                         // print height → height from the plate's top
    const bz = [FLOOR, FLOOR + DEEP - LIP - CHAMF, FLOOR + DEEP - LIP - CHAMF * 2 / 3, FLOOR + DEEP - LIP - CHAMF / 3, FLOOR + DEEP - LIP, FLOOR + DEEP];
    if (p.ring && p.rtype === 'loop') bz.push(loopT);
    if (tex) { for (let z = tz0; z < tz1; z += 0.4) bz.push(z); bz.push(tz1); }
    const house = edgedStack(S, (z, d) => {
      const h = zp(z), lip = -(LIP + CHAMF);
      let f = S.offset(p.ring && p.rtype === 'loop' && z < loopT ? foot : outer, -d);
      if (h >= -DEEP) {                                                // the floor is whole; above it the hollows
        const cut = h < lip ? atSw(CAV, CAV, CAV_R) : h < -LIP ? (t => atSw(CAV - (CAV - HOLE) * t, CAV - (CAV - HOLE) * t, CAV_R * (1 - t)))((h - lip) / CHAMF)
          : h < 0 ? atSw(HOLE) : well;
        f = S.subtract(f, cut);
      }
      if (ringHole) f = S.subtract(f, ringHole);
      return tex && !d && z > tz0 && z < tz1 ? S.subtract(f, tex(z)) : f;
    }, 0, Hb, hb, hb, bz, p.foot);

    // ---- the button: a skirt round its edge and a stem on each switch (a cross socket), the slab over them
    const SB = S.union(cap, atSw(GUARD));
    const skirt = S.union(S.subtract(SB, S.offset(SB, -SKIRT)), S.subtract(SB, cap));
    const cS = p.clr / 10, cw = CROSS_W + 2 * cS, cl = CROSS_L + 2 * cS, cross = S.union(atSw(cl, cw), atSw(cw, cl));
    const stemR = h => (h < FLARE_Z ? STEM_R : STEM_R + (FLARE_R - STEM_R) * (1 - Math.sqrt(Math.max(0, 1 - ((h - FLARE_Z) / (STEM_TOP - FLARE_Z)) ** 2))));
    const stemAt = h => S.subtract(S.union(...sw.map(([x, y]) => S.circle(g, x, y, stemR(h)))), cross);
    const c0 = STEM_BOT, capH = slabT - c0;                           // the button's own heights start at its skirt's foot
    const tb = p.bEdge !== 'none' ? { kind: p.bEdge, a: Math.min(p.bEa, (p.top + p.cd) * 0.4, 2.5) } : null;
    const fz = Array.from({ length: 6 }, (_, i) => FLARE_Z + (STEM_TOP - FLARE_Z) * i / 5 - c0);
    // the colours, one part each: picture colours (or the design) and the outline, set flush into the top
    const arts = (layers ?? [{ f: outline ? S.subtract(design, outline) : design, color: p.c3, design: true }]).map(l => ({ ...l, f: S.intersect(l.f, face) }));
    if (outline) arts.push({ f: S.intersect(outline, face), color: p.c4, ol: true });
    const inlay = S.union(...arts.map(a => a.f));
    const capGeo = S.merge([
      edgedStack(S, (z, d) => (z + c0 < slabB ? S.union(skirt, stemAt(z + c0)) : z + c0 < imgB ? S.offset(SB, -d) : S.subtract(S.offset(SB, -d), inlay)),
        0, capH, null, tb, [slabB - c0, imgB - c0, ...fz]),
    ]);
    // each colour's own top edge bevelled 0.3 mm when asked
    // (the button's rounded top edge trims them only along the button's own edge)
    const artGeo = f => edgedStack(S, (z, d) => (tb ? S.intersect(f, S.offset(SB, -d)) : S.offset(f, -d)), imgB - c0, capH, null, tb ?? (p.bevel ? { kind: 'chamfer', a: 0.3 } : null));
    // ---- layout on the bed: the base on the left, the button 6 mm to its right
    const hbx = fieldBox(foot === houseF ? outer : S.union(outer, foot)), cbx = fieldBox(SB);
    const dB = -hbx.x1 - 3, dC = -cbx.x0 + 3;
    // the button prints face down on the bed (its colours sharp and flat, no bridging under the slab);
    // the screen shows it face up
    const cx = (cbx.x0 + cbx.x1) / 2 + dC;
    const faceDown = geo => geo && geo.clone().translate(-cx, 0, 0).rotateY(Math.PI).translate(cx, 0, capH);
    const btnPart = (label, file, color, geo) => { const q = part(label, file, color, geo?.translate(dC, 0, 0), 'Button'); if (q) q.printGeometry = faceDown(q.geometry); return q; };
    // button and base colours: shades of the design's colour, a dark or light base, the design's colour, or picked
    const dc = layers ? [...layers].sort((a, b) => b.area - a.area)[0]?.color || p.c3 : p.c3;
    const [cH, cB] = { auto: [mixHex(dc, '#ffffff', 0.55), mixHex(dc, '#ffffff', 0.3)], dark: ['#161616', '#f7f7f5'], light: ['#f7f7f5', '#ffffff'],
      design: [dc, '#f7f7f5'], custom: [p.c1, p.c2] }[p.scheme] ?? [p.c1, p.c2];
    // a see-through MX switch in each hole, to check the fit (never exported)
    const mx = p.showMX && S.merge([S.extrude(atSw(13.8), -5.5 - bodyB, -bodyB), S.extrude(atSw(15.4, 15.4, 1), -bodyB - SEAM, 4 - bodyB),
      S.extrude(S.union(atSw(4.1, 1.17), atSw(1.17, 4.1)), 4 - bodyB - SEAM, STEM_BOT + 3.6 - bodyB)]);
    const out = [
      part('العلبة', 'housing', cH, house?.translate(dB, 0, 0), 'Housing'),
      btnPart('الزر', 'button', cB, capGeo),
      ...arts.map((a, i) => btnPart(a.ol ? 'الإطار حول التصميم' : a.design ? 'التصميم' : `لون ${i + 1}`, a.ol ? 'outline' : a.design ? 'design' : `color-${i + 1}`, a.color, artGeo(a.f))),
      mx && { ...part('سويتش MX (للعرض فقط)', 'mx', '#9aa0a6', mx.translate(dB, 0, 0)), view: true },
    ];
    // after assembly: the button in the base's well, its face PROUD mm over the walls (lifted when exploded)
    const up = STEM_BOT - bodyB + (p.explode ? 14 : 0);
    return assembled(out, (file, geo) => (file === 'housing' || file === 'mx' ? geo.translate(-dB, 0, 0) : geo.translate(-dC, 0, up)));
  },
};
