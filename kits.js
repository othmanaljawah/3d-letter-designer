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
const tabIf = (when, ar, en, ...c) => ({ ...tab(ar, en, ...c), when });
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

const LATIN_SCRIPT = ['pacifico', 'lobster', 'dancing', 'kaushan'];
// the bilingual name's Arabic list, as in the original (Latin fonts fall back to Tajawal for Arabic letters)
const BILINGUAL_AR = ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada'];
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
// A button in a panel: act(state, found) returns the settings it changes.
const btn = (k, ar, en, act) => ({ k, type: 'btn', label: [ar, en], act });

// A letter with a name across it, as a flat keychain or tag.
// Shared by «ميدالية حرف واسم» and the first style of «حرف كبير مع اسم».
// Smooths a shape's curves by blurring its distance field over about `mm` (straight edges stay put).
function smoothField(S, a, mm) {
  if (!(mm > 0)) return a;
  const { W, H, k } = a.g, r = Math.max(1, Math.round(mm * k / 2)), n = 2 * r + 1;
  const f = Float32Array.from(a.f), t = new Float32Array(f.length), cl = (v, m) => Math.min(m - 1, Math.max(0, v));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) {
      const row = y * W; let sum = 0;
      for (let x = -r; x <= r; x++) sum += f[row + cl(x, W)];
      for (let x = 0; x < W; x++) { t[row + x] = sum / n; sum += f[row + cl(x + r + 1, W)] - f[row + cl(x - r, W)]; }
    }
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += t[cl(y, H) * W + x];
      for (let y = 0; y < H; y++) { f[y * W + x] = sum / n; sum += t[cl(y + r + 1, H) * W + x] - t[cl(y - r, H) * W + x]; }
    }
  }
  return S.redist({ g: a.g, f });
}
// Thickens (+) or thins (−) strokes by their direction: upright strokes by `up` mm and slanted ones by
// `slant` mm on each side (horizontal strokes keep their width).
function strokeBold(S, a, up, slant) {
  if (!up && !slant) return a;
  const { W, H } = a.g, f = new Float32Array(a.f.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const gx = a.f[x < W - 1 ? i + 1 : i] - a.f[x > 0 ? i - 1 : i], gy = a.f[y < H - 1 ? i + W : i] - a.f[y > 0 ? i - W : i];
    const deg = Math.atan2(Math.abs(gy), Math.abs(gx)) * 180 / Math.PI;   // 0 = an upright stroke's side, 90 = a flat one's
    f[i] = a.f[i] + up * Math.max(0, 1 - deg / 22.5) + slant * Math.max(0, 1 - Math.abs(deg - 45) / 22.5);
  }
  return S.redist({ g: a.g, f });
}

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
  Lf = strokeBold(S, smoothField(S, Lf, o.cs), o.up ?? 0, o.slant ?? 0);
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
  const T = o.T, rimH = o.rimH, two = o.pmode === 'two' && B;
  // two prints: the name piece drops into a pocket in the letter, `gap` wider all round, over a thin floor
  const hole = B && (two ? S.offset(B, o.gap) : B), floor = two ? Math.min(0.8, T / 2) : 0;
  const letterGeo = [S.extrude(hole ? S.subtract(body, hole) : body, floor, T, floor ? 0 : o.foot)];
  if (floor) letterGeo.push(S.extrude(body, 0, floor + SEAM, o.foot));
  if (rimH > 0) {
    let rim = S.subtract(Lf, S.offset(Lf, -o.rimW));
    if (hole) rim = S.subtract(rim, hole);
    letterGeo.push(S.extrude(rim, T - SEAM, T + rimH));
  }
  // printed apart, the name piece lies `apart` mm below the letter
  const dy = two ? -(L.h / 2 + ny + N.bh / 2 + o.sw + (o.apart ?? 8)) : 0, grp = two ? 'Name' : undefined;
  return [
    part(o.labels[0], 'letter', o.c1, S.merge(letterGeo), two ? 'Letter' : undefined),
    B && part(o.labels[1], 'backing', o.c2, S.extrude(S.subtract(B, Nf), 0, T + o.sh - floor, o.foot)?.translate(0, dy, 0), grp),
    Nf && part(o.labels[2], 'name', o.c3, S.extrude(Nf, 0, T + o.sh + o.nameH - floor, o.foot)?.translate(0, dy, 0), grp),
  ].filter(Boolean);
}

// ===== Group B: flat plates with text and symbols =====
const ALL_FONTS = Object.keys(FONTS).filter(k => !FONTS[k].extra);
const SYMBOLS = [['none', 'بدون', 'None'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['moon', 'هلال', 'Crescent'],
  ['crescentStar', 'هلال ونجمة', 'Crescent and star'], ['sun', 'شمس', 'Sun'], ['crown', 'تاج', 'Crown'], ['gem', 'جوهرة', 'Gem'],
  ['flower', 'وردة', 'Flower'], ['leaf', 'ورقة شجر', 'Leaf'], ['seedling', 'نبتة', 'Seedling'], ['cloud', 'غيمة', 'Cloud'],
  ['drop', 'قطرة', 'Drop'], ['note', 'نوتة موسيقية', 'Music note'], ['paw', 'أثر قطة', 'Paw print'], ['sparkle', 'لمعة', 'Sparkle'],
  ['house', 'بيت', 'House'], ['lantern', 'فانوس', 'Lantern'], ['forkKnife', 'شوكة وسكين', 'Fork and knife'], ['wifi', 'واي فاي', 'Wi-Fi'],
  ['handset', 'سماعة هاتف', 'Phone handset'], ['pin', 'دبوس موقع', 'Map pin'], ['palm', 'نخلة', 'Palm tree'], ['star8', 'نجمة ثمانية', 'Eight-point star'],
  ['butterfly', 'فراشة', 'Butterfly'], ['bow', 'فيونكة', 'Bow'], ['tulip', 'توليب', 'Tulip'], ['plane', 'طائرة', 'Plane'], ['book', 'كتاب', 'Book'],
  ['coffee', 'فنجان قهوة', 'Coffee cup'], ['gamepad', 'يد تحكم', 'Game controller'], ['ball', 'كرة', 'Ball'], ['chat', 'فقاعة رسالة', 'Chat bubble']];
const symSel = (k, ar, en, def) => sel(k, ar, en, def, SYMBOLS);
// The reference's 127 icons for the sign and the clicker (Tabler, filled): [key, Arabic, English]
const TABLER_ICONS = [
  ["t-heart", "قلب", "Heart"], ["t-star", "نجمة", "Star"], ["t-moon", "هلال", "Moon"], ["t-sun", "شمس", "Sun"],
  ["t-crown", "تاج", "Crown"], ["t-diamond", "ألماس", "Diamond"], ["t-flower", "وردة", "Flower"], ["t-leaf", "ورقة شجر", "Leaf"],
  ["t-clover", "برسيم", "Clover"], ["t-seedling", "نبتة", "Seedling"], ["t-cactus", "صبّار", "Cactus"], ["t-christmas-tree", "شجرة", "Christmas tree"],
  ["t-mountain", "جبل", "Mountain"], ["t-cloud", "غيمة", "Cloud"], ["t-droplet", "قطرة", "Droplet"], ["t-flame", "نار", "Flame"],
  ["t-bolt", "برق", "Bolt"], ["t-sparkles", "لمعة", "Sparkles"], ["t-stars", "نجوم", "Stars"], ["t-umbrella", "مظلة", "Umbrella"],
  ["t-paw", "مخلب", "Paw"], ["t-butterfly", "فراشة", "Butterfly"], ["t-feather", "ريشة", "Feather"], ["t-bone", "عظمة", "Bone"],
  ["t-fish-bone", "سمكة", "Fish bone"], ["t-ghost", "شبح", "Ghost"], ["t-alien", "فضائي", "Alien"], ["t-mood-smile", "وجه مبتسم", "Mood smile"],
  ["t-mood-happy", "وجه سعيد", "Mood happy"], ["t-mood-kid", "طفل", "Mood kid"], ["t-mood-crazy-happy", "ضحكة", "Mood crazy happy"], ["t-thumb-up", "إعجاب", "Thumb up"],
  ["t-trophy", "كأس", "Trophy"], ["t-award", "وسام", "Award"], ["t-rosette", "شارة", "Rosette"], ["t-laurel-wreath", "إكليل", "Laurel wreath"],
  ["t-military-rank", "رتبة", "Military rank"], ["t-shield", "درع", "Shield"], ["t-shield-check", "درع وصح", "Shield check"], ["t-flag", "علم", "Flag"],
  ["t-home", "بيت", "Home"], ["t-car", "سيارة", "Car"], ["t-car-suv", "جيب", "Car suv"], ["t-motorbike", "دباب", "Motorbike"],
  ["t-bike", "دراجة", "Bike"], ["t-plane", "طيارة", "Plane"], ["t-helicopter", "هليكوبتر", "Helicopter"], ["t-train", "قطار", "Train"],
  ["t-truck", "شاحنة", "Truck"], ["t-ferry", "سفينة", "Ferry"], ["t-ufo", "صحن طائر", "Ufo"], ["t-key", "مفتاح", "Key"],
  ["t-lock", "قفل", "Lock"], ["t-bell", "جرس", "Bell"], ["t-gift", "هدية", "Gift"], ["t-balloon", "بالون", "Balloon"],
  ["t-confetti", "احتفال", "Confetti"], ["t-mug", "كوب", "Mug"], ["t-pizza", "بيتزا", "Pizza"], ["t-cookie", "كوكيز", "Cookie"],
  ["t-apple", "تفاحة", "Apple"], ["t-cherry", "كرز", "Cherry"], ["t-lemon-2", "ليمون", "Lemon 2"], ["t-melon", "بطيخ", "Melon"],
  ["t-mushroom", "فطر", "Mushroom"], ["t-egg-fried", "بيضة", "Egg fried"], ["t-bread", "خبز", "Bread"], ["t-device-gamepad", "يد تحكم", "Device gamepad"],
  ["t-device-gamepad-2", "قيمنق", "Device gamepad 2"], ["t-headphones", "سماعة", "Headphones"], ["t-microphone", "مايك", "Microphone"], ["t-camera", "كاميرا", "Camera"],
  ["t-palette", "ألوان", "Palette"], ["t-pencil", "قلم", "Pencil"], ["t-book", "كتاب", "Book"], ["t-school", "تخرج", "School"],
  ["t-briefcase", "شنطة عمل", "Briefcase"], ["t-ball-bowling", "بولينج", "Ball bowling"], ["t-golf", "جولف", "Golf"], ["t-barbell", "حديد", "Barbell"],
  ["t-chess-knight", "حصان شطرنج", "Chess knight"], ["t-chess-king", "ملك شطرنج", "Chess king"], ["t-dice", "نرد", "Dice"], ["t-puzzle", "بازل", "Puzzle"],
  ["t-clubs", "سباتي", "Clubs"], ["t-spade", "بستوني", "Spade"], ["t-diamonds", "ديناري", "Diamonds"], ["t-map-pin", "موقع", "Map pin"],
  ["t-world", "الكرة الأرضية", "World"], ["t-compass", "بوصلة", "Compass"], ["t-ticket", "تذكرة", "Ticket"], ["t-shopping-cart", "سلة", "Shopping cart"],
  ["t-phone", "جوال", "Phone"], ["t-mail", "رسالة", "Mail"], ["t-message-circle", "محادثة", "Message circle"], ["t-bulb", "لمبة", "Bulb"],
  ["t-settings", "ترس", "Settings"], ["t-chef-hat", "طباخ", "Chef hat"], ["t-scale", "ميزان", "Scale"], ["t-hourglass", "ساعة رملية", "Hourglass"],
  ["t-alarm", "منبه", "Alarm"], ["t-clock", "ساعة", "Clock"], ["t-calendar", "تقويم", "Calendar"], ["t-atom-2", "ذرة", "Atom 2"],
  ["t-flask", "مختبر", "Flask"], ["t-microscope", "مجهر", "Microscope"], ["t-baby-carriage", "عربة طفل", "Baby carriage"], ["t-user", "شخص", "User"],
  ["t-campfire", "نار مخيم", "Campfire"], ["t-windmill", "طاحونة", "Windmill"], ["t-guitar-pick", "ريشة جيتار", "Guitar pick"], ["t-play-card-star", "كرت", "Play card star"],
  ["t-medical-cross", "إسعاف", "Medical cross"], ["t-pill", "دواء", "Pill"], ["t-bandage", "لاصق", "Bandage"], ["t-tag", "بطاقة", "Tag"],
  ["t-coin", "عملة", "Coin"], ["t-gas-station", "بنزين", "Gas station"], ["t-steering-wheel", "دركسون", "Steering wheel"], ["t-device-watch", "ساعة ذكية", "Device watch"],
  ["t-fidget-spinner", "فدجت", "Fidget spinner"], ["t-meteor", "نيزك", "Meteor"], ["t-sun-high", "شمس ساطعة", "Sun high"], ["t-sunset", "غروب", "Sunset"],
  ["t-cardboards", "نظارة VR", "Cardboards"], ["t-eyeglass", "نظارة", "Eyeglass"], ["t-shirt", "قميص", "Shirt"],
];
const PLATES = {
  rect: ['مستطيل بزوايا ناعمة', 'Rounded rectangle'], square: ['مربع حاد', 'Square'], squircle: ['مربع ناعم', 'Soft square'], pill: ['كبسولة', 'Pill'],
  circle: ['دائرة', 'Circle'], oval: ['بيضاوي', 'Oval'], hexagon: ['سداسي', 'Hexagon'], octagon: ['ثماني', 'Octagon'],
  diamond: ['معيّن', 'Diamond'], heart: ['قلب', 'Heart'], star: ['نجمة', 'Star'], star8: ['نجمة ثمانية', 'Eight-point star'],
  shield: ['درع', 'Shield'], arch: ['قوس', 'Arch'], cloud: ['غيمة', 'Cloud'], seal: ['ختم مسنّن', 'Scalloped seal'],
  scallop8: ['وردة', 'Flower'], flower12: ['زهرة ١٢ بتلة', '12-petal flower'], house: ['بيت', 'House'],
  bubble: ['فقاعة كلام', 'Speech bubble'], leaf: ['ورقة شجر', 'Leaf'], tag: ['بطاقة تعليق', 'Tag'],
};
const isClassic = p => p.style === 'classic', notClassic = p => p.style !== 'classic';
const plateSel = (k, ar, en, def, keys) => sel(k, ar, en, def, keys.map(x => [x, ...PLATES[x]]));
const STYLES = [['classic', 'كلاسيكي: اسم بارز على قاعدة', 'Classic: raised name on a base'],
  ['puffy', 'فقاعي منفوخ (حروف مدوّرة كاملة)', 'Puffy bubble (fully rounded letters)'],
  ['sticker', 'ستيكر مسطّح (قاعدة بيضاء وحروف ملونة)', 'Flat sticker (white base, coloured letters)']];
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
// The box round a field's inside, in mm; and the farthest inside point from (cx, cy).
// How a name's written line runs (dy/dx), as in the reference: a line through the middle of the ink of every
// column, each column weighted by how much ink it has.
function lineSlope(F) {
  const { W, H, k, ox, oy } = F.g; let Wt = 0, sx = 0, sy = 0; const cols = [];
  for (let i = 0; i < W; i++) {
    let n = 0, sm = 0; for (let r = 0; r < H; r++) if (F.f[r * W + i] > 0) { n++; sm += oy + (H - r - 0.5) / k; }
    if (n) { const x = ox + (i + 0.5) / k; cols.push([x, sm / n, n]); Wt += n; sx += n * x; sy += sm; }
  }
  if (!Wt) return 0;
  const X = sx / Wt, Y = sy / Wt; let num = 0, den = 0;
  for (const [x, m, n] of cols) { num += n * (x - X) * (m - Y); den += n * (x - X) * (x - X); }
  return den ? num / den : 0;
}
function fieldBox(a) {
  const { W, H, k, ox, oy } = a.g, b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) {
    if (a.f[r * W + i] <= 0) continue;
    const x = ox + (i + 0.5) / k, y = oy + (H - r - 0.5) / k;
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
  }
  return b;
}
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
// The convex hull of points [x, y], anticlockwise (monotone chain).
// Coverage (0…1 per pixel) of a field.
const covOf = F => F.f.map(v => Math.min(1, Math.max(0, 0.5 + v * F.g.k)));
// A field turned by `a` (radians, anticlockwise) about (0, 0) and resampled onto grid g.
function turnField(S, F, g, a) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H), cs = Math.cos(a), sn = Math.sin(a);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k, u = x * cs + y * sn, w = -x * sn + y * cs;
      const fx = (u - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx = fx - i0, ty = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty;
    }
  }
  return S.coverage(g, cov);
}
// A field turned by a about the origin and then moved by (tx, ty), resampled into grid g.
function placeField(S, F, g, tx, ty, a) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H), cs = Math.cos(a), sn = Math.sin(a);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k - ty;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k - tx, u = x * cs + y * sn, w = -x * sn + y * cs;
      const fx = (u - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx2 = fx - i0, ty2 = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx2) + at(i0 + 1, r0) * tx2) * (1 - ty2) + (at(i0, r0 + 1) * (1 - tx2) + at(i0 + 1, r0 + 1) * tx2) * ty2;
    }
  }
  return S.coverage(g, cov);
}
// A field sheared upright (y → y + v·x), resampled into grid g: the letters stay upright and the line slopes.
function shearField(S, F, g, v) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k, w = y - v * x;
      const fx = (x - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx = fx - i0, ty = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty;
    }
  }
  return S.coverage(g, cov);
}
// The loose pieces of a name (dots, letters that don't join the next one) pulled straight onto the
// rest, nearest first, until each overlaps it by `over` mm (or by over(area in mm²) for each piece): the
// name prints as one piece.
function attachPieces(S, F, over = 1.2) {
  // as the reference does it: the pieces are found (8-connected, more than half covered); the loose piece
  // nearest the biggest one (nearest pair among evenly spaced samples of their outlines, taken in scan order:
  // 2500 on the biggest, 300 on each loose one) is pulled along that line until it overlaps it by `over` mm
  // (a function of the piece's area in mm²), taking its soft edge with it; then all is looked at again,
  // up to 14 times, so a piece joined to the body counts as part of it from then on
  const { W, H, k } = F.g, n = W * H, out = Float32Array.from(covOf(F)), IN = 127.5 / 255;
  const ovOf = typeof over === 'function' ? over : () => over;
  const thin = (a, m) => { if (a.length <= m) return a; const r = [], st = a.length / m; for (let i = 0; i < m; i++) r.push(a[Math.floor(i * st)]); return r; };
  for (let it = 0; it < 14; it++) {
    const lab = new Int32Array(n), sz = [0]; let nl = 0;
    for (let s0 = 0; s0 < n; s0++) {
      if (out[s0] <= IN || lab[s0]) continue;
      nl++; let c = 0; const st = [s0]; lab[s0] = nl;
      while (st.length) {
        const p = st.pop(); c++; const i = p % W, r = (p - i) / W;
        for (let dr = -1; dr <= 1; dr++) for (let di = -1; di <= 1; di++) {
          if (!di && !dr) continue; const ii = i + di, rr = r + dr; if (ii < 0 || rr < 0 || ii >= W || rr >= H) continue;
          const q = rr * W + ii; if (out[q] > IN && !lab[q]) { lab[q] = nl; st.push(q); }
        }
      }
      sz.push(c);
    }
    if (nl < 2) break;
    let big = 1; for (let l = 2; l <= nl; l++) if (sz[l] > sz[big]) big = l;
    const edge = Array.from({ length: nl + 1 }, () => []);
    for (let p = 0; p < n; p++) { const l = lab[p]; if (!l) continue; const i = p % W;
      if (i === 0 || i === W - 1 || p < W || p >= n - W || !lab[p - 1] || !lab[p + 1] || !lab[p - W] || !lab[p + W]) edge[l].push(p); }
    const B = thin(edge[big], 2500);
    let bd = Infinity, bl = 0, bx = 0, by = 0, cx = 0, cy = 0;
    for (let l = 1; l <= nl; l++) {
      if (l === big) continue;
      for (const p of thin(edge[l], 300)) { const px = p % W, py = (p - px) / W;
        for (const q of B) { const qx = q % W, qy = (q - qx) / W, dd = (px - qx) ** 2 + (py - qy) ** 2; if (dd < bd) { bd = dd; bl = l; bx = qx; by = qy; cx = px; cy = py; } } }
    }
    if (!bl) break;
    const dist = Math.sqrt(bd) || 1, mv = dist + ovOf(sz[bl] / k / k) * k, sx = Math.round((bx - cx) / dist * mv), sy = Math.round((by - cy) / dist * mv);
    // the piece with its soft rim (the partly covered pixels round it), each keeping its own cover
    const mark = new Uint8Array(n), keep = [], al = [];
    for (let p = 0; p < n; p++) if (lab[p] === bl) { mark[p] = 1; const i = p % W, r = (p - i) / W;
      for (let dr = -1; dr <= 1; dr++) for (let di = -1; di <= 1; di++) { const ii = i + di, rr = r + dr; if (ii < 0 || rr < 0 || ii >= W || rr >= H) continue;
        const q = rr * W + ii; if (!mark[q] && !lab[q] && out[q] > 0) mark[q] = 2; } }
    for (let p = 0; p < n; p++) if (mark[p]) { keep.push(p); al.push(out[p]); out[p] = 0; }
    keep.forEach((p, m) => { const i = p % W + sx, r = Math.floor(p / W) + sy; if (i >= 0 && r >= 0 && i < W && r < H) out[r * W + i] = Math.max(out[r * W + i], al[m]); });
  }
  return S.coverage(F.g, out);
}
function convexHull(P) {
  const q = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of q) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of q.reverse()) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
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

// A name on a base that follows the letters, with a keyring loop or a cable clip.
// Shared by «ميدالية الاسم» and «وسم اسم للشاحن».
async function nameTag(S, o) {
  const name = (o.caps ? o.name.toUpperCase() : o.name).trim();
  if (!name) return [];
  await S.loadFont(o.font, name);
  const puff = o.style === 'puffy' ? o.puff : 0, grow = o.bold + puff;
  // the size is the font size, as in the reference (the letters' own height is a little less)
  const N = S.textItem(name, o.font, { k: o.size / 100, spacing: o.spacing });
  const drop = /[\u0600-\u06FF]/.test(name) && name.length > 1 ? o.drop ?? 0 : 0;
  const symS = o.sym && o.sym !== 'none' ? o.size * o.symPct / 100 : 0;
  const gap = 1.5 + grow, sides = symS ? (o.where === 'both' ? [-1, 1] : [o.ring === 'right' ? -1 : 1]) : [];
  const halfW = N.w / 2 + (symS ? gap + symS : 0), halfH = Math.max(N.h, symS) / 2;
  const lettersOnly = o.body === 'letters' && !o.clip, margin = (lettersOnly ? o.link : o.margin) + puff, clip = o.clip;
  const R = clip ? 0 : o.hr + o.wall, hole = o.hr;
  const where = clip ? 'none' : o.ring;
  // each side reaches as far as the name, plus the symbol if one is on that side (the loop sits against it)
  const sideW = sd => N.w / 2 + (sides.includes(sd) ? gap + symS : 0);
  const rc = where === 'none' ? null : where === 'top' ? [0, halfH + grow + margin + R * 0.55]
    : [(where === 'right' ? 1 : -1) * (sideW(where === 'right' ? 1 : -1) + grow + margin + R * 0.55), 0];
  const ex = halfW + grow + margin + 2 * R + 3, ey = halfH + grow + margin + 2 * R + 3 + drop;
  const g = S.grid({ x0: -ex, y0: -ey, x1: ex, y1: ey });
  // Arabic fonts like Ruqaa climb or fall along a word: measure the slope of the ink
  // (its middle height near each end) and shear it back by o.level (0 = as drawn, 1 = level).
  let shear = 0;
  if (o.level && /[\u0600-\u06FF]/.test(name)) {
    const raw = S.draw(g, c => N.draw(c, 0, 0)), q = N.w * 0.3, ends = [[], []];
    for (let y = -N.h / 2; y <= N.h / 2; y += 0.25) {
      for (const [a, b] of S.runs(raw, y)) {
        if (a < -N.w / 2 + q) ends[0].push([y, Math.min(b, -N.w / 2 + q) - a]);
        if (b > N.w / 2 - q) ends[1].push([y, b - Math.max(a, N.w / 2 - q)]);
      }
    }
    const mid = e => e.reduce((s, [y, w]) => s + y * w, 0) / Math.max(1e-6, e.reduce((s, [, w]) => s + w, 0));
    if (ends[0].length && ends[1].length) shear = -o.level * (mid(ends[1]) - mid(ends[0])) / (N.w - q);
  }
  // the last Arabic letter is the leftmost one; it is drawn on its own, `drop` mm lower
  const xb = drop ? N.w / 2 - S.textItem(name.slice(0, -1) + '\u200d', o.font, { k: N.k, spacing: o.spacing }).w : 0;
  const drawName = c => {
    const pass = (clipX, dy) => {
      c.save(); c.beginPath(); c.rect(clipX[0], -ey * 3, clipX[1] - clipX[0], ey * 6); c.clip();
      c.translate(0, -dy); c.transform(1, shear, 0, 1, 0, 0); N.draw(c, 0, 0); c.restore();
    };
    if (!drop) { pass([-ex * 3, ex * 3], 0); return; }
    pass([xb, ex * 3], 0); pass([-ex * 3, xb], drop);
  };
  let Tf = S.draw(g, drawName);
  if (grow) Tf = S.offset(Tf, grow);
  if (symS) Tf = S.union(Tf, S.symbol(g, o.sym, sides.map(s => [s * (N.w / 2 + gap + symS / 2), 0]), symS));
  let base = S.close(S.offset(Tf, margin), 1.5);
  // a bar along the middle of the name keeps separate letters and dots joined
  if (lettersOnly && o.bar) base = S.union(base, sq(S, g, 0, 0, N.w, Math.max(1.4, o.size * 0.12)));
  if (clip) return cablePieces(S, o, g, Tf, base, halfH + grow + margin);
  if (rc) {
    base = S.subtract(S.union(base, S.circle(g, rc[0], rc[1], R)), S.circle(g, rc[0], rc[1], hole));
  }
  const T = o.T, top = T + o.relief;
  return [part(o.labels[0], 'base', o.c1, S.extrude(base, 0, T, o.foot)),
    part(o.labels[1], 'name', o.c2, S.extrude(Tf, T - SEAM, top))].filter(Boolean);
}

// «نيم تاج للشاحن»: two pieces that slide together round the cable, printed without supports.
// The base is a plate in the tag's outline with a rail along its length: the rail's sides flare
// outward 30° (a dovetail) and its top holds the lower half of a round channel for the cable.
// The cap has the matching slot and the upper half of the channel, and the name on top.
// Both are built in 0.2 mm steps, one print layer each. halfY: how far the outline reaches from y = 0.
function cablePieces(S, o, g, Tf, outline, halfY) {
  const { d, fit, cap } = o.clip, T = o.T, step = 0.2;
  const rc = d / 2 + 0.1, wall = 1.4, wt = 2 * rc + 2 * wall, hr = rc + 0.6;
  const wb = wt - 2 * hr * Math.tan(Math.PI / 6), zc = T + hr;             // zc: the cable's centre line
  const band = w => (w > 0 ? S.draw(g, c => c.fillRect(-1e4, -w / 2, 2e4, w)) : null);
  const railW = z => wb + (wt - wb) * (z - T) / hr;
  const inner = S.offset(outline, -0.8);
  const baseGeo = [S.extrude(outline, 0, T, o.foot)];
  for (let z = T; z < zc - 1e-6; z += step) {
    const z1 = Math.min(zc, z + step), zm = (z + z1) / 2;
    let f = S.intersect(inner, band(railW(zm)));
    if (zm > zc - rc) f = S.subtract(f, band(2 * Math.sqrt(rc * rc - (zc - zm) ** 2)));
    baseGeo.push(S.extrude(f, z - SEAM, z1));
  }
  // the cap, as assembled: it rests `fit` above the base plate, its slot `fit` wider all round
  const zb = T + fit, ceil = zc + rc + fit, ztop = ceil + cap + 0.8, sticker = o.style === 'sticker';
  const capGeo = [];
  for (let z = zb; z < ceil - 1e-6; z += step) {
    const z1 = Math.min(ceil, z + step), zm = (z + z1) / 2;
    const w = zm < zc ? railW(zm) + 2 * fit : 2 * Math.sqrt(Math.max(0, (rc + fit) ** 2 - (zm - zc) ** 2));
    const f = w > 0 ? S.subtract(outline, band(w)) : outline;
    capGeo.push(S.extrude(f, z === zb ? z : z - SEAM, z1));
  }
  const inlay = sticker ? 0.6 : 0;
  capGeo.push(S.extrude(outline, ceil - SEAM, ztop - inlay));
  if (sticker) capGeo.push(S.extrude(S.subtract(outline, Tf), ztop - inlay - SEAM, ztop));
  const nameF = S.intersect(Tf, outline);
  const nameGeo = sticker ? S.extrude(nameF, ztop - inlay, ztop)
    : S.extrude(nameF, ztop - SEAM, ztop + o.relief * (o.style === 'puffy' ? 1.6 : 1));
  // laid out for printing: the cap beside the base, slot down on the bed; or lifted over the base to show the fit
  const [dy, dz] = o.explode ? [0, 12] : [-(2 * halfY + 8), -zb];
  const capG = S.merge(capGeo)?.translate(0, dy, dz), nameG = nameGeo?.translate(0, dy, dz);
  return [
    part(o.labels[0], 'base', o.c1, S.merge(baseGeo), 'Base'),
    part(o.labels[1], 'cap', o.c1, capG, 'Cap'),
    part(o.labels[2], 'name', o.c2, nameG, 'Cap'),
  ].filter(Boolean);
}

const PHRASES = [['basmala', 'بسم الله الرحمن الرحيم'], ['mashallah', 'ما شاء الله تبارك الله'], ['hamd', 'الحمد لله'],
  ['akbar', 'الله أكبر'], ['tahlil', 'لا إله إلا الله'], ['rabbi', 'رب اشرح لي صدري'], ['ilm', 'وقل رب زدني علماً'],
  ['hasbi', 'حسبي الله ونعم الوكيل'], ['fadl', 'هذا من فضل ربي'], ['sabr', 'إن الله مع الصابرين'], ['bayt', 'اللهم بارك لنا في بيتنا']];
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
        font('font', 'الخط', 'Font', 'luckiest', ['luckiest', 'titan', 'chewy', 'lilita', 'bangers', 'fredoka', 'baloobh', 'lalezar']),
        plateSel('shape', 'الشكل', 'Shape', 'scallop8', ['scallop8', 'circle', 'heart', 'squircle']),
        rng('D', 'القطر (مم)', 'Diameter (mm)', 42, 34, 56)),
      tab('الطباعة', 'Print',
        rng('T', 'سماكة القرص (مم)', 'Disc thickness (mm)', 3, 2.4, 5, 0.2),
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
        // as in the reference, the name stands 3 mm proud, edged in the rim colour
        name && part('حافة الاسم', 'name-edge', p.c2, S.extrude(S.subtract(S.offset(name, 0.9), name), p.T - SEAM, p.T + 2.6)),
        name && part('الاسم', 'name', p.c3, S.extrude(name, p.T - SEAM, p.T + 3)),
      ].filter(Boolean);
    },
  },

  // «ميدالية الاسم»: a name keychain whose base follows the letters.
  medallion: {
    nameKey: 'name',
    tabs: [
      tab('الكتابة', 'Text',
        // each style has its own set of controls; picking one puts in that style's own starting values
        { ...sel('style', 'الستايل', 'Style', 'classic', STYLES), presets: {
          classic: { size: 32, bold: 0.6, spacing: 0, relief: 0.8, margin: 2, T: 3, ring: 'right', hr: 2.2, c1: '#e0b84c', c2: '#1b2a41' },
          puffy: { caps: false, size: 18, puff: 0.6, spacing: 0.03, relief: 2, margin: 3, T: 2.4, ring: 'left', hr: 2.4, c1: '#f4f1ea', c2: '#f48fb1' },
          sticker: { caps: true, size: 18, bold: 0.6, spacing: 0.03, relief: 1.2, margin: 3, T: 2.4, ring: 'left', hr: 2.4, c1: '#ffffff', c2: '#f48fb1' } } },
        txt('name', 'الاسم', 'Name', 'نورة', 20),
        { ...chk('caps', 'حروف إنجليزية كبيرة (CAPITAL)', 'Latin capitals', false), when: notClassic },
        { ...font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']), when: isClassic },
        { ...font('bfont', 'الخط', 'Font', 'fredoka', ['fredoka', 'baloo', 'lilita', 'chewy', 'titan', 'lemonada', 'baloobh', 'marhey', 'lalezar']), when: notClassic },
        rng('size', 'حجم الخط (مم) — يكبر الاسم والميدالية معه', 'Font size (mm) — the name and the medallion grow with it', 32, 8, 60),
        { ...rng('bold', 'سمك خط الاسم / تسميك الحروف (مم)', 'Name stroke / letters bolder by (mm)', 0.6, 0, 2, 0.1), when: p => p.style !== 'puffy' },
        { ...rng('puff', 'نفخ الحروف (مم)', 'Letter puff (mm)', 0.6, 0, 3, 0.1), when: p => p.style === 'puffy' },
        { ...rng('spacing', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.2, 0.01), when: notClassic },
        { ...symSel('sym', 'رمز بجانب الاسم', 'Symbol beside the name', 'none'), when: isClassic },
        { ...sel('where', 'مكان الرمز', 'Symbol position', 'one', [['one', 'جهة واحدة (عكس الحلقة)', 'One side (opposite the loop)'], ['both', 'الجهتين', 'Both sides']]), when: isClassic },
        { ...rng('symPct', 'حجم الرمز % من حجم الخط', 'Symbol size, % of the font size', 80, 40, 120, 5), when: isClassic }),
      tab('الشكل', 'Shape',
        rng('T', 'سماكة القاعدة / الميدالية (مم)', 'Base / medallion thickness (mm)', 3, 1.6, 5, 0.1),
        { ...sel('body', 'جسم الميدالية', 'Body', 'base', [['base', 'قاعدة تتبع الحروف + حلقة', 'Base following the letters + loop'], ['letters', 'الحروف فقط + حلقة', 'Letters only + loop']]), when: isClassic },
        { ...rng('margin', 'عرض الحافة حول الحروف (مم)', 'Edge round the letters (mm)', 2, 1, 6, 0.1), when: p => p.style !== 'classic' || p.body !== 'letters' },
        { ...rng('link', 'عرض الربط حول الحروف (مم)', 'Link width round the letters (mm)', 1, 0, 3, 0.1), when: p => isClassic(p) && p.body === 'letters' },
        { ...chk('bar', 'شريط يربط الحروف والنقاط', 'A bar joining the letters and dots', false), when: p => isClassic(p) && p.body === 'letters' },
        rng('relief', 'ارتفاع الحروف فوق القاعدة (مم)', 'Letters above the base (mm)', 0.8, 0.3, 4, 0.1),
        sel('ring', 'مكان الحلقة', 'Loop position', 'right', [['left', 'يسار', 'Left'], ['top', 'فوق بالنص', 'Top, centred'], ['right', 'يمين', 'Right'], ['none', 'بدون', 'None']]),
        rng('hr', 'نصف قطر فتحة الحلقة (مم)', 'Loop hole radius (mm)', 2.2, 1.5, 4, 0.1),
        { ...rng('wall', 'سمك جدار الحلقة (مم)', 'Loop wall (mm)', 2, 1, 4, 0.1), when: isClassic }),
      tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#e0b84c'), col('c2', 'الاسم', 'Name', '#1b2a41')),
      PRINT_TAB,
    ],
    // puffy and sticker use their own font list, no symbol, and a base following the letters
    build: (p, S) => nameTag(S, { ...p, labels: ['القاعدة', 'الاسم'], ...(isClassic(p) ? { caps: false } : { font: p.bfont, sym: 'none', body: 'base' }) }),
  },

  // «لوحة وأشكال»: a plate in one of many shapes with two lines of text and a symbol.
  plaque: {
    nameKey: 't1',
    tabs: [
      tab('الشكل', 'Shape',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'rect', ['rect', 'pill', 'oval', 'hexagon', 'octagon', 'diamond', 'heart', 'star', 'shield', 'arch', 'cloud', 'seal', 'house', 'bubble', 'tag']),
        rng('W', 'العرض (مم)', 'Width (mm)', 70, 30, 120),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 46, 20, 100),
        rng('B', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
        sel('hole', 'ثقب تعليق', 'Hanging hole', 'none', [['none', 'بدون', 'None'], ['top', 'فوق', 'Top'], ['left', 'يسار', 'Left']]),
        chk('rim', 'حافة بارزة', 'Raised rim', true),
        rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.8, 1, 4, 0.2),
        rng('rimH', 'ارتفاع الحافة (مم)', 'Rim height (mm)', 1, 0.4, 2, 0.1)),
      tab('الكتابة', 'Text',
        txt('t1', 'النص الرئيسي', 'Main text', 'اسمك', 30), font('f1', 'خطه', 'Its font', 'ruqaa', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
        rng('s1', 'حجمه (مم)', 'Its size (mm)', 16, 6, 40), rng('y1', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 0, -30, 30),
        txt('t2', 'سطر ثانٍ', 'Second line', '', 40), font('f2', 'خطه', 'Its font', 'amiri', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
        rng('s2', 'حجمه (مم)', 'Its size (mm)', 8, 4, 24), rng('y2', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', -14, -40, 40),
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.2, 0.4, 2.5, 0.1)),
      tab('الرمز', 'Symbol',
        symSel('sym', 'الرمز', 'Symbol', 'none'), rng('ss', 'حجمه (مم)', 'Its size (mm)', 12, 6, 40),
        rng('ys', 'تحريكه للأعلى (+) والأسفل (−) (مم)', 'Move it up (+) / down (−) (mm)', 12, -30, 30),
        rng('sH', 'ارتفاعه (مم)', 'Its height (mm)', 1.2, 0.4, 2.5, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#e0b84c'), col('c2', 'الحافة', 'Rim', '#1b2a41'), col('c3', 'الكتابة', 'Text', '#1b2a41'), col('c4', 'الرمز', 'Symbol', '#1b2a41')),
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
        font('font', 'الخط', 'Font', 'ruqaa', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
        rng('size', 'حجم الكتابة (مم)', 'Text size (mm)', 9, 5, 16, 0.5)),
      tab('شكل العلامة', 'Marker shape',
        plateSel('shape', 'شكل الرأس', 'Head shape', 'rect', ['rect', 'oval', 'leaf', 'tag', 'heart', 'cloud', 'seal', 'house', 'bubble']),
        chk('frame', 'إطار بارز حول الرأس', 'Raised frame round the head', true),
        rng('W', 'عرض الرأس (مم)', 'Head width (mm)', 34, 20, 60),
        rng('H', 'ارتفاع الرأس (مم)', 'Head height (mm)', 26, 16, 50),
        rng('L', 'طول الوتد (مم)', 'Stake length (mm)', 90, 40, 160, 5),
        rng('sw', 'عرض الوتد (مم)', 'Stake width (mm)', 7, 4, 12, 0.5),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 2.4, 1.6, 4, 0.2),
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 0.8, 0.4, 1.6, 0.1),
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
        sel('phrase', 'عبارة جاهزة', 'Ready phrase', 'custom', [['custom', 'نص أكتبه بنفسي', 'My own text'], ...PHRASES.map(([k, t]) => [k, t, t])]),
        { ...txt('l1', 'السطر الرئيسي (آية، دعاء، اسم)', 'Main line (verse, prayer, name)', 'بسم الله الرحمن الرحيم', 60), when: p => p.phrase === 'custom' },
        txt('l2', 'سطر ثانٍ (اختياري)', 'Second line (optional)', '', 60),
        txt('l3', 'سطر ثالث (اختياري)', 'Third line (optional)', '', 60),
        font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'amiri', 'katibeh', 'mirza', 'scheherazade', 'lateef', 'markazi', 'jomhuria', 'harmattan', 'naskh', 'reemkufi', 'lalezar']),
        rng('s1', 'حجم السطر الأول (مم)', 'Line 1 size (mm)', 26, 10, 60),
        rng('s2', 'حجم السطر الثاني (مم)', 'Line 2 size (mm)', 16, 8, 40),
        rng('s3', 'حجم السطر الثالث (مم)', 'Line 3 size (mm)', 12, 6, 30),
        rng('vy', 'تحريك النص للأعلى (+) والأسفل (−) (مم)', 'Move the text up (+) / down (−) (mm)', 0, -40, 40)),
      tab('الشكل', 'Shape',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'arch', ['arch', 'rect', 'oval', 'shield', 'octagon', 'hexagon']),
        rng('W', 'العرض (مم)', 'Width (mm)', 180, 100, 260, 5),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 240, 120, 300, 5),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 4, 3, 8, 0.5)),
      tab('الزخرفة', 'Decoration',
        sel('frame', 'الإطار', 'Frame', 'double', [['double', 'خطّان', 'Double line'], ['single', 'خط واحد', 'Single line'], ['beads', 'حبات', 'Beads'], ['dashes', 'شرطات', 'Dashes'], ['none', 'بدون', 'None']]),
        rng('fl', 'سماكة خط الإطار (مم)', 'Frame line width (mm)', 1.2, 0.8, 3, 0.1),
        rng('fi', 'بُعد الإطار عن الحافة (مم)', 'Frame inset (mm)', 8, 4, 20),
        sel('corners', 'زخرفة الزوايا', 'Corner ornaments', 'arcs', [['arcs', 'أقواس', 'Arcs'], ['stars', 'نجوم', 'Stars'], ['none', 'بدون', 'None']]),
        chk('divider', 'فاصل تحت السطر الأول', 'Divider under line 1', true),
        symSel('topSym', 'رمز فوق النص', 'Symbol above the text', 'star')),
      tab('القاعدة', 'Stand',
        chk('base', 'قاعدة تُركّب فيها اللوحة (قطعة منفصلة)', 'Slot-in stand (a separate piece)', true),
        rng('bx', 'طول إضافي للقاعدة (مم) — صفر = بعرض اللوحة', 'Extra stand length (mm) — 0 = as wide as the plate', 0, 0, 40, 2),
        rng('bw', 'عمق القاعدة (مم)', 'Stand depth (mm)', 34, 24, 70, 2),
        rng('bh', 'ارتفاع القاعدة (مم)', 'Stand height (mm)', 16, 10, 30),
        rng('sd', 'عمق الشق (مم)', 'Slot depth (mm)', 10, 5, 20),
        rng('clr', 'خلوص الشق (مم) — زِده لو دخلت ضيقة', 'Slot clearance (mm) — raise it if the fit is tight', 0.1, 0.1, 0.6, 0.05),
        col('c4', 'القاعدة', 'Stand', '#1b2a41')),
      tab('جودة الطباعة', 'Print quality',
        rng('bold', 'تسميك الكتابة (مم)', 'Text bolder by (mm)', 0.4, 0, 1.2, 0.1),
        rng('comp', 'تعويض تمدد الطباعة (مم) — يصغّر الخطوط والزخارف وحجم القطع قليلاً', 'Print expansion compensation (mm) — shrinks lines, ornaments and pieces slightly', 0.1, 0, 0.3, 0.05)),
      tab('الارتفاعات والألوان', 'Heights & colours',
        rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.6, 0.8, 3, 0.1),
        rng('dH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.8, 0.4, 2, 0.1),
        col('c2', 'الكتابة', 'Text', '#1b2a41'), col('c3', 'الزخرفة', 'Decoration', '#e0b84c'), col('c1', 'اللوحة', 'Plate', '#f7f3e8')),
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
      let decoF = deco.length ? S.subtract(S.union(...deco), S.offset(text, 1)) : null;
      text = S.intersect(text, S.offset(pl, -fi - fl - 1));
      // plastic spreads a little as it prints: lines, ornaments and the plate are drawn that much smaller
      if (p.comp) { text = S.offset(text, -p.comp); decoF = decoF && S.offset(decoF, -p.comp); }
      const plate = p.comp ? S.offset(pl, -p.comp) : pl;
      const out = [
        part('اللوحة', 'plate', p.c1, S.extrude(plate, 0, T, p.foot), 'Plaque'),
        part('الكتابة', 'text', p.c2, S.extrude(text, T - SEAM, T + p.tH), 'Plaque'),
        decoF && part('الزخرفة', 'decoration', p.c3, S.extrude(decoF, T - SEAM, T + p.dH), 'Plaque'),
      ];
      // the slot is wider when raised decoration reaches into it
      if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr + (fi < p.sd + 1 ? Math.max(p.tH, p.dH) : 0), bx: p.bx, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr, extra: 0, apart: 17 }, p.c4));   // as wide as the board, as in the reference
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
        font('font', 'الخط', 'Font', 'ruqaa', ['ruqaa', 'lalezar', 'rakkas', 'marhey', 'baloobh', 'fredoka']),
        rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 110),
        rng('D', 'القطر (مم)', 'Diameter (mm)', 90, 60, 160),
        chk('hole', 'ثقب تعليق (لزينة التعليق)', 'Hanging hole (hanging ornament)', true)),
      tab('السماكات', 'Thicknesses',
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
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
        rng('size', 'حجم الاسم (مم) — ارتفاع الميدالية مع إطارها', 'Name size (mm) — the badge height with its frame', 24, 14, 48),
        rng('tilt', 'الميلان (درجة)', 'Tilt (degrees)', 0, -15, 15),
        sel('align', 'محاذاة السطر الثاني والنجوم', 'Align line 2 and the stars', 'c', [['c', 'وسط', 'Centre'], ['l', 'يسار', 'Left'], ['r', 'يمين', 'Right']])),
      tab('النجوم', 'Stars',
        rng('stars', 'عدد النجوم', 'Number of stars', 0, 0, 6),
        sel('spos', 'مكانها', 'Position', 'above', [['above', 'فوق', 'Above'], ['below', 'تحت', 'Below']])),
      tab('الميدالية', 'Keychain',
        chk('ring', 'حلقة تعليق', 'Keyring loop', true),
        sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]),
        rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 1.5, 0.8, 5, 0.1),
        rng('shadow', 'ظل الإطار (مم)', 'Frame shadow (mm)', 1.3, 0, 4, 0.1),
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
        rng('relief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.6, 0.8, 3, 0.2)),
      tab('الألوان', 'Colours', col('c1', 'الإطار', 'Frame', '#16161a'), col('c2', 'الظل', 'Shadow', '#16161a'), col('c3', 'الكتابة', 'Text', '#f4f4f4'), col('c4', 'النجوم', 'Stars', '#ffc21a')),
    ],
    async build(p, S) {
      await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
      // as in the reference: the size is the badge's height with its frame and shadow, and the lettering is narrow
      const th = Math.max(6, p.size - 2 * p.frame - p.shadow), o = { rot: p.tilt, sx: 0.8 };
      const t1 = fit(S, p.l1, p.font, th, 0, o), t2 = fit(S, p.l2, p.font, th * 0.55, 0, o);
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
        rng('sx', 'عرض الحروف', 'Letter width', 1.2, 1, 1.8, 0.05),
        rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 1.5, 0, 5, 0.5),
        chk('cracks', 'شقوق مثل الحجر', 'Stone cracks', true)),
      tab('الميدالية', 'Keychain',
        chk('ring', 'حلقة تعليق', 'Keyring loop', true),
        rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 2.4, 1.4, 5, 0.2),
        rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
        rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 2, 0.8, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#58c23f'), col('c2', 'الإطار', 'Frame', '#16161a')),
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
        font('font', 'الخط', 'Font', 'lalezar', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas', 'fredoka', 'baloo', 'lilita', 'chewy', 'titan', 'lemonada', 'baloobh', 'marhey']),
        chk('caps', 'حروف إنجليزية كبيرة', 'Latin capitals', false),
        rng('size', 'حجم الحروف (مم)', 'Letter size (mm)', 14, 8, 30),
        rng('level', 'تسوية ميل الاسم العربي (لخطوط تطلع أو تنزل مثل الرقعة)', 'Level a sloping Arabic name (fonts like Ruqaa)', 0.8, 0, 1, 0.1),
        rng('drop', 'إنزال آخر حرف في الاسم العربي (مم)', 'Lower the last Arabic letter (mm)', 0, 0, 3, 0.1),
        rng('margin', 'الحد حول الاسم (مم)', 'Border round the name (mm)', 1.8, 0.8, 4, 0.1),
        rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 0.8, 0.4, 1.6, 0.2),
        rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.2, 0, 1.5, 0.1),
        rng('puff', 'النفخ في الستايل المنفوخ (مم)', 'Puff in the puffy style (mm)', 0.6, 0, 2, 0.1)),
      tab('الكيبل والتركيب', 'Cable & fit',
        rng('d', 'قطر الكيبل (مم) — قيسه عند الكيبل نفسه', 'Cable diameter (mm) — measure the cable itself', 3.4, 2, 9, 0.1),
        rng('fit', 'الفراغ بين القطعتين (مم) — 0.10 إلى 0.15 يناسب أغلب الطابعات، زِده لو ضيق', 'Gap between the pieces (mm) — 0.10–0.15 suits most printers; raise it if tight', 0.1, 0.08, 0.2, 0.01),
        rng('T', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 1.6, 1.4, 5, 0.1),
        rng('cap', 'زيادة سماكة الغطاء (مم)', 'Extra cap thickness (mm)', 1.2, 0, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'القاعدة والغطاء', 'Base and cap', '#1b2a41'), col('c2', 'الاسم', 'Name', '#ffffff')),
      tab('العرض', 'View', chk('explode', 'عرض مفكك (يرفع الغطاء فوق القاعدة للتوضيح)', 'Exploded view (lifts the cap over the base to show the fit)', false)),
    ],
    build: (p, S) => nameTag(S, { ...p, spacing: 0, foot: 0, clip: { d: p.d, fit: p.fit, cap: p.cap }, labels: ['القاعدة', 'الغطاء', 'الاسم'] }),
  },

  // «بطاقة العيدية بالاسم»: an Eid card with the name, “Eid Mubarak” and ornaments.
  eidCard: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم', 'Name', 'دلال', 20),
        font('font', 'الخط', 'Font', 'ruqaa', ['amiriquran', 'katibeh', 'ruqaa', 'gulzar', 'nastaliq', 'amiri', 'scheherazade', 'lateef', 'mirza', 'qahiri', 'ruwudu', 'harmattan', 'reemkufi', 'kufam', 'rakkas', 'marhey', 'lalezar']),
        sel('harakat', 'تشكيل الاسم (الحركات)', 'Name diacritics', 'auto', [['auto', 'تلقائي للأسماء الشائعة — وأي اسم اكتب حركاته بنفسك', 'Automatic for common names — type them yourself for any other'], ['none', 'بدون تشكيل', 'None']]),
        sel('deco', 'زخرفة حول الاسم', 'Decoration round the name', 'none', [['full', 'كاملة', 'Full'], ['light', 'خفيفة', 'Light'], ['none', 'بدون', 'None']]),
        rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 130)),
      tab('عيد مبارك', 'Eid Mubarak',
        sel('eid', 'شكل «عيد مبارك»', '“Eid Mubarak” style', 'ruqaa', [['ruqaa', 'رقعة', 'Ruqaa'], ['rakkas', 'مزخرف', 'Decorative'], ['reemkufi', 'كوفي', 'Kufi'], ['lalezar', 'عريض', 'Heavy'], ['marhey', 'مرح', 'Playful']]),
        rng('el', 'طول «عيد مبارك» % (أقل = أقل مطّ)', '“Eid Mubarak” length % (less = less stretch)', 86, 70, 100)),
      tab('المقاس', 'Size',
        rng('W', 'العرض (مم)', 'Width (mm)', 60.5, 55, 75, 0.5),
        rng('L', 'الطول (مم)', 'Length (mm)', 100, 90, 120),
        rng('T', 'السماكة (مم)', 'Thickness (mm)', 1.6, 1.2, 3, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'البطاقة', 'Card', '#f4f1ea'), col('c2', 'الإطار والزخرفة', 'Frame and ornaments', '#1b2a5c'), col('c3', 'الاسم', 'Name', '#b8962e'), col('c4', 'عيد مبارك', 'Eid Mubarak', '#d4af37')),
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.font, p.name || 'ا'), S.loadFont(p.eid, 'عيد مبارك')]);
      const { W, L, T } = p, g = S.grid({ x0: -W / 2 - 2, y0: -L / 2 - 2, x1: W / 2 + 2, y1: L / 2 + 2 });
      const cardF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -L / 2, W, L, 5); c.fill(); });
      // a long slot near one edge holds the folded money
      const card = S.subtract(cardF, S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2 + 5, -L / 2 + 10, 4, L - 20, 2); c.fill(); }));
      const E = fit(S, 'عيد مبارك', p.eid, L * 0.16, (W - 22) * p.el / 100), ey = L / 2 - 8 - E.bh / 2;
      const eid = S.draw(g, c => E.draw(c, 0, ey));
      const nm = p.harakat === 'auto' ? withHarakat(p.name) : p.name.replace(/[\u064B-\u0652]/g, '');
      if (nm !== p.name) await S.loadFont(p.font, nm);
      const N = fit(S, nm, p.font, L * 0.2 * p.ns / 100, Math.min(W - 24, (W - 26) * p.ns / 100)), ny = -L * 0.06;
      const name = N && S.intersect(S.offset(S.draw(g, c => N.draw(c, 0, ny)), 0.2), S.offset(cardF, -4.5));
      const deco = p.deco === 'none' ? [] : [S.subtract(S.offset(cardF, -2.5), S.offset(cardF, -3.5))];
      if (N && p.deco !== 'none') {
        const sx = N.bw / 2 + 5, sy = N.bh / 2 + 4;
        deco.push(S.symbol(g, 'sparkle', [[-sx, ny + sy], [sx, ny - sy]], 7));
        if (p.deco === 'full') {
          deco.push(S.symbol(g, 'star', [[sx, ny + sy], [-sx, ny - sy]], 4.5));
          deco.push(S.symbol(g, 'crescentStar', [[0, -L / 2 + 14]], 12));
          deco.push(S.symbol(g, 'lantern', [[-W / 2 + 10, -L / 2 + 16], [W / 2 - 10, -L / 2 + 16]], 11));
        }
      }
      const decoF = deco.length ? S.subtract(S.intersect(S.union(...deco), S.offset(card, -2.5)), S.offset(name ? S.union(eid, name) : eid, 0.8)) : null;
      return [
        part('البطاقة', 'card', p.c1, S.extrude(card, 0, T)),
        decoF && part('الإطار والزخرفة', 'ornaments', p.c2, S.extrude(decoF, T - SEAM, T + 0.8)),
        name && part('الاسم', 'name', p.c3, S.extrude(name, T - SEAM, T + 1)),
        part('عيد مبارك', 'eid', p.c4, S.extrude(eid, T - SEAM, T + 0.8)),
      ].filter(Boolean);
    },
  },
};

// Common names with their vowel marks, for «بطاقة العيدية». A name typed with its own marks is kept as typed.
const HARAKAT = Object.fromEntries(('دلال:دَلَال محمد:مُحَمَّد أحمد:أَحْمَد فاطمة:فَاطِمَة عائشة:عَائِشَة نورة:نُورَة سارة:سَارَة مريم:مَرْيَم '
  + 'ليان:لَيَان جود:جُود ريم:رِيم هند:هِنْد علي:عَلِيّ عمر:عُمَر خالد:خَالِد عبدالله:عَبْدُالله عبدالرحمن:عَبْدُالرَّحْمَن '
  + 'عبدالعزيز:عَبْدُالعَزِيز فهد:فَهْد سلمان:سَلْمَان يوسف:يُوسُف إبراهيم:إِبْرَاهِيم سعود:سُعُود تركي:تُرْكِي ناصر:نَاصِر '
  + 'سلطان:سُلْطَان حمد:حَمَد راشد:رَاشِد لمى:لَمَى رهف:رَهَف غلا:غَلَا شهد:شَهْد رنا:رَنَا دانة:دَانَة حصة:حِصَّة '
  + 'منيرة:مُنِيرَة لطيفة:لَطِيفَة جواهر:جَوَاهِر العنود:العَنُود أمل:أَمَل غيث:غَيْث عباس:عَبَّاس زياد:زِيَاد ياسر:يَاسِر '
  + 'ماجد:مَاجِد بدر:بَدْر مشاري:مِشَارِي نواف:نَوَّاف فيصل:فَيْصَل حسن:حَسَن حسين:حُسَيْن مها:مَهَا نوف:نُوف '
  + 'جنى:جَنَى تالا:تَالَا لين:لِين رغد:رَغَد وعد:وَعْد ديما:دِيمَا هيا:هَيَا نايف:نَايِف بندر:بَنْدَر طلال:طَلَال '
  + 'مازن:مَازِن هاني:هَانِي سامي:سَامِي كريم:كَرِيم مالك:مَالِك آدم:آدَم سلمى:سَلْمَى ملك:مَلَك جمانة:جُمَانَة')
  .split(' ').map(x => x.split(':')));
const withHarakat = name => name.trim().split(/\s+/).map(w => (/[\u064B-\u0652]/.test(w) ? w : HARAKAT[w] ?? w)).join(' ');

// ===== Group C: plates with special content (QR code, car plate) =====
// A block with a slot for a plaque to stand in, printed below the plaque on the bed.
function slotStand(S, { W, H, slotW, bx = 0, bw, bh, sd, clr, extra = 10, apart = 10 }, color) {
  const Lb = W + extra + bx, by = -H / 2 - apart - bw / 2;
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
  // shapes repeated along the outline: s is their half size, step the spacing
  const along = (s, step, fn) => {
    const pts = S.outlinePoints(S.offset(plateF, -inset - s), step);
    return S.draw(g, c => pts.forEach((q, i) => { c.save(); c.translate(q.x, q.y); c.rotate(q.a); fn(c, i); c.restore(); }));
  };
  const s = line * 1.4;
  if (style === 'triangles') return along(s, s * 2.4, c => { c.beginPath(); c.moveTo(-s, -s * 0.8); c.lineTo(s, -s * 0.8); c.lineTo(0, s * 0.9); c.closePath(); c.fill(); });
  if (style === 'sadu') {
    return S.union(ring(inset + s - line / 4), along(s, s * 2.2, c => { c.beginPath(); c.moveTo(-s, 0); c.lineTo(0, s); c.lineTo(s, 0); c.lineTo(0, -s); c.closePath(); c.fill(); }));
  }
  if (style === 'stars') return S.symbol(g, 'star', S.outlinePoints(S.offset(plateF, -inset - s), s * 3).map(q => [q.x, q.y]), s * 2.2);
  if (style === 'zigzag') {
    const pts = S.outlinePoints(S.offset(plateF, -inset - s), s * 1.2);
    return S.draw(g, c => {
      c.strokeStyle = '#fff'; c.lineWidth = line; c.lineJoin = 'round'; c.beginPath();
      pts.forEach((q, i) => {
        const k = (i % 2 ? 1 : -1) * s * 0.8, x = q.x - Math.sin(q.a) * k, y = q.y + Math.cos(q.a) * k;
        const far = i && Math.hypot(q.x - pts[i - 1].x, q.y - pts[i - 1].y) > s * 3;     // a new contour starts here
        if (!i || far) c.moveTo(x, y); else c.lineTo(x, y);
      });
      c.stroke();
    });
  }
  if (style === 'scallops') {
    // half discs bulging out from a line, like lace
    const r = line * 1.6, pts = S.outlinePoints(S.offset(plateF, -inset - r), r * 1.9);
    const discs = S.draw(g, c => pts.forEach(q => { c.beginPath(); c.arc(q.x, q.y, r, 0, Math.PI * 2); c.fill(); }));
    const bumps = S.subtract(S.subtract(discs, S.offset(discs, -line)), S.offset(plateF, -inset - r));
    return S.union(ring(inset + r - line / 2), S.intersect(bumps, S.offset(plateF, -inset + 0.2)));
  }
  if (style === 'corners') {
    // the line only near the four corners of the plate's box
    const pts = S.outlinePoints(plateF, 2), xs = pts.map(q => q.x), ys = pts.map(q => q.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], L = Math.min(x1 - x0, y1 - y0) * 0.28;
    const mask = S.draw(g, c => [[x0, y0], [x1 - L, y0], [x0, y1 - L], [x1 - L, y1 - L]].forEach(([x, y]) => c.fillRect(x, y, L, L)));
    return S.intersect(S.union(ring(inset), ring(inset + line + 1.4)), mask);
  }
  return null;
}

const QR_TYPES = [['url', 'رابط أو نص', 'Link or text'], ['wifi', 'شبكة Wi-Fi', 'Wi-Fi network'], ['whatsapp', 'واتساب', 'WhatsApp'],
  ['phone', 'رقم هاتف', 'Phone number'], ['email', 'بريد إلكتروني', 'Email'], ['map', 'موقع على الخريطة', 'Map location'],
  ['vcard', 'بطاقة تواصل', 'Contact card'], ['social', 'حساب تواصل اجتماعي', 'Social account']];
const SOCIAL_URL = { instagram: 'https://instagram.com/', x: 'https://x.com/', tiktok: 'https://www.tiktok.com/@', snapchat: 'https://www.snapchat.com/add/', youtube: 'https://www.youtube.com/@' };
// Each ready-made set also resets the layout, so picking one after another doesn't mix them.
const QR_LAYOUT = { shape: 'squircle', code: 70, margin: 8, hole: 'none', border: 'line', base: false, logo: 'none', title: '', caption: '', capPre: 'none' };
const QR_PRESETS = Object.fromEntries(Object.entries({
  cafe: { type: 'url', url: 'https://example.com/menu', title: 'المنيو', caption: 'امسح لعرض المنيو', logo: 'symbol', logoSym: 'coffee' },
  restaurant: { type: 'url', url: 'https://example.com/menu', title: 'قائمة الطعام', caption: 'امسح لعرض المنيو', logo: 'symbol', logoSym: 'forkKnife' },
  wifi: { type: 'wifi', title: 'Wi-Fi', caption: 'امسح للاتصال بالشبكة', logo: 'symbol', logoSym: 'wifi' },
  review: { type: 'url', url: 'https://example.com/review', title: 'قيّمنا', caption: 'رأيك يهمنا', logo: 'symbol', logoSym: 'star' },
  whatsapp: { type: 'whatsapp', title: 'واتساب', caption: 'راسلنا على واتساب', logo: 'symbol', logoSym: 'chat' },
  social: { type: 'social', title: 'تابعنا', logo: 'symbol', logoSym: 'heart' },
  table: { type: 'url', url: 'https://example.com/order?table=1', title: 'طاولة 1', caption: 'امسح للطلب', base: true },
  contact: { type: 'vcard', caption: 'احفظ رقمي', logo: 'symbol', logoSym: 'handset' },
  location: { type: 'map', title: 'موقعنا', caption: 'امسح للوصول', logo: 'symbol', logoSym: 'pin' },
  property: { type: 'url', url: 'https://example.com/listing', title: 'للبيع', caption: 'امسح للتفاصيل', shape: 'square', code: 90, hole: 'two', logo: 'symbol', logoSym: 'house' },
  wedding: { type: 'url', url: 'https://example.com/invite', title: 'حياكم الله', caption: 'امسح لموقع الحفل', shape: 'arch', border: 'scallops', logo: 'symbol', logoSym: 'heart' },
  saudi: { type: 'url', caption: 'امسح الرمز', shape: 'square', border: 'sadu', logo: 'symbol', logoSym: 'palm' },
  wall: { type: 'url', caption: 'امسح الرمز', code: 90, hole: 'two', border: 'double' },
  keychain: { type: 'url', code: 30, margin: 4, hole: 'top', border: 'none' },
  magnet: { type: 'url', code: 45, margin: 5, caption: 'امسح الرمز' },
  coaster: { type: 'wifi', shape: 'circle', code: 50, border: 'beads', caption: 'Wi-Fi' },
  pay: { type: 'url', url: 'https://example.com/pay', title: 'ادفع هنا', caption: 'امسح للدفع', base: true },
  stamp: { type: 'url', shape: 'seal', code: 50, caption: 'امسح الرمز', logo: 'symbol', logoSym: 'coffee' },
  bubble: { type: 'whatsapp', shape: 'bubble', caption: 'راسلنا', logo: 'symbol', logoSym: 'chat' },
  capsule: { type: 'vcard', shape: 'pill', code: 40, caption: 'احفظ رقمي', border: 'none' },
}).map(([k, v]) => [k, { ...QR_LAYOUT, ...v }]));
const QR_CAPTIONS = { scan: 'امسح الرمز', scanme: 'SCAN ME', menu: 'المنيو', follow: 'تابعنا', wifi: 'Wi-Fi', pay: 'ادفع هنا', rate: 'قيّمنا' };
// What the code holds, built from the fields of the chosen type ('' when incomplete).
export function qrPayload(p) {
  const esc = s => s.replace(/([\\;,:"])/g, '\\$1');
  const tx = s => (s ?? '').trim();
  switch (p.type) {
    case 'wifi': return tx(p.ssid) ? `WIFI:T:${p.enc};S:${esc(tx(p.ssid))};${p.enc === 'nopass' ? '' : `P:${esc(p.pass)};`};` : '';
    case 'whatsapp': { const n = p.waNum.replace(/\D/g, ''); return n ? `https://wa.me/${n}${tx(p.waMsg) ? `?text=${encodeURIComponent(tx(p.waMsg))}` : ''}` : ''; }
    case 'phone': { const n = p.tel.replace(/[^\d+]/g, ''); return n ? `tel:${n}` : ''; }
    case 'email': { const q = [tx(p.subject) && `subject=${encodeURIComponent(tx(p.subject))}`, tx(p.body) && `body=${encodeURIComponent(tx(p.body))}`].filter(Boolean).join('&');
      return tx(p.email) ? `mailto:${tx(p.email)}${q ? `?${q}` : ''}` : ''; }
    case 'map': { const a = parseFloat(p.lat), b = parseFloat(p.lng); return Number.isFinite(a) && Number.isFinite(b) ? `https://maps.google.com/?q=${a},${b}` : ''; }
    case 'vcard': return tx(p.vName) ? ['BEGIN:VCARD', 'VERSION:3.0', `N:${tx(p.vName)};;;;`, `FN:${tx(p.vName)}`, tx(p.vOrg) && `ORG:${tx(p.vOrg)}`, tx(p.vTel) && `TEL:${tx(p.vTel)}`, tx(p.vEmail) && `EMAIL:${tx(p.vEmail)}`, tx(p.vWeb) && `URL:${tx(p.vWeb)}`, 'END:VCARD'].filter(Boolean).join('\n') : '';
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

const SPECIAL_KITS = {
  // «لوحة QR»: a plate with a scannable QR code, title, caption, logo and optional stand.
  qrPlaque: {
    nameKey: 'title',
    tabs: [
      tab('جاهز للاستخدام', 'Ready to use',
        // one button per ready-made design, as in the reference: it fills several fields, then adjust them
        ...[['cafe', 'منيو الكافيه', 'Café menu'], ['restaurant', 'منيو المطعم', 'Restaurant menu'], ['wifi', 'واي فاي', 'Wi-Fi'], ['review', 'تقييم قوقل', 'Map review'], ['whatsapp', 'واتساب', 'WhatsApp'], ['social', 'حسابات التواصل', 'Social accounts'], ['table', 'أرقام الطاولات', 'Table numbers'], ['contact', 'بطاقة اتصال', 'Contact card'], ['location', 'موقع المحل', 'Shop location'], ['property', 'لوحة عقار', 'Property sign'], ['wedding', 'زواج ومناسبات', 'Weddings and events'], ['saudi', 'طابع سعودي', 'Saudi style'], ['wall', 'لوحة جدار', 'Wall plaque'], ['keychain', 'ميدالية', 'Keychain'], ['magnet', 'مغناطيس ثلاجة', 'Fridge magnet'], ['coaster', 'كوستر واي فاي', 'Wi-Fi coaster'], ['pay', 'ادفع هنا', 'Pay here'], ['stamp', 'ختم المقهى', 'Café stamp'], ['bubble', 'فقاعة رسالة', 'Message bubble'], ['capsule', 'بطاقة كبسولة', 'Capsule card']]
          .map(([k, ar, en]) => btn(`qp-${k}`, ar, en, () => ({ ...QR_PRESETS[k] })))),
      tab('المحتوى', 'Content',
        sel('type', 'نوع المحتوى', 'Content type', 'url', QR_TYPES),
        { ...txt('url', 'الرابط أو النص', 'Link or text', 'https://example.com', 200), when: isType('url') },
        { ...txt('ssid', 'اسم الشبكة (SSID)', 'Network name (SSID)', 'MyNetwork', 32), when: isType('wifi') },
        { ...txt('pass', 'كلمة المرور (تُطبع داخل الكود وتُحفظ في هذا المتصفح فقط)', 'Password (printed in the code; kept in this browser only)', '', 63), when: isType('wifi'), secret: true },
        { ...sel('enc', 'التشفير', 'Encryption', 'WPA', [['WPA', 'WPA / WPA2', 'WPA / WPA2'], ['WEP', 'WEP', 'WEP'], ['nopass', 'بدون كلمة مرور', 'No password']]), when: isType('wifi') },
        { ...txt('waNum', 'رقم واتساب مع رمز الدولة', 'WhatsApp number, international format', '966500000000', 20), when: isType('whatsapp') },
        { ...txt('waMsg', 'رسالة جاهزة (اختياري)', 'Ready message (optional)', '', 80), when: isType('whatsapp') },
        { ...txt('tel', 'رقم الهاتف', 'Phone number', '+966500000000', 20), when: isType('phone') },
        { ...txt('email', 'البريد', 'Email address', 'name@example.com', 80), when: isType('email') },
        { ...txt('subject', 'الموضوع (اختياري)', 'Subject (optional)', '', 60), when: isType('email') },
        { ...txt('body', 'نص الرسالة (اختياري)', 'Message text (optional)', '', 120), when: isType('email') },
        { ...txt('lat', 'خط العرض (مثال 21.5433)', 'Latitude (e.g. 21.5433)', '24.7136', 12), when: isType('map') },
        { ...txt('lng', 'خط الطول (مثال 39.1728)', 'Longitude (e.g. 39.1728)', '46.6753', 12), when: isType('map') },
        { ...txt('vName', 'الاسم', 'Name', 'الاسم', 40), when: isType('vcard') },
        { ...txt('vOrg', 'الجهة / الشركة', 'Organisation / company', '', 60), when: isType('vcard') },
        { ...txt('vTel', 'الجوال', 'Mobile', '', 20), when: isType('vcard') },
        { ...txt('vEmail', 'البريد', 'Email', '', 60), when: isType('vcard') },
        { ...txt('vWeb', 'الموقع', 'Website', '', 80), when: isType('vcard') },
        { ...sel('net', 'المنصة', 'Platform', 'instagram', [['instagram', 'Instagram', 'Instagram'], ['x', 'X', 'X'], ['tiktok', 'TikTok', 'TikTok'], ['snapchat', 'Snapchat', 'Snapchat'], ['youtube', 'YouTube', 'YouTube']]), when: isType('social') },
        { ...txt('handle', 'اسم الحساب', 'Account name', 'username', 40), when: isType('social') },
        sel('ecl', 'تصحيح الأخطاء (مع شعار في الوسط يصبح H)', 'Error correction (always H with a logo)', 'M', [['L', 'منخفض L', 'Low L'], ['M', 'متوسط M', 'Medium M'], ['Q', 'عالٍ Q', 'High Q'], ['H', 'الأعلى H', 'Highest H']]),
        txt('title', 'عنوان فوق الرمز (اختياري)', 'Title above the code (optional)', '', 30),
        txt('caption', 'اسم المتجر أو عبارة (اختياري)', 'Shop name or a phrase (optional)', '', 40),
        { k: 'capPre', type: 'sel', label: ['عبارة جاهزة تحت الرمز (لو تركت الخانة فوق فاضية)', 'Ready phrase under the code (when the box above is empty)'], def: 'none', when: p => !p.caption.trim(),
          opts: [['none', 'بدون', 'None'], ...Object.entries(QR_CAPTIONS).map(([k, v]) => [k, v, v])] },
        font('tfont', 'خط العنوان', 'Title font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']),
        font('cfont', 'خط السطر', 'Line font', 'cairo', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas'])),
      tab('شكل الكود', 'Code style',
        sel('mod', 'شكل المربعات', 'Module shape', 'square', [['square', 'مربعات (الأضمن للقراءة)', 'Squares (most reliable to scan)'], ['rounded', 'مربعات مدوّرة', 'Rounded squares'], ['dots', 'نقاط', 'Dots']]),
        sel('eye', 'شكل العيون (الزوايا الثلاث)', 'Eye shape (the three corners)', 'square', [['square', 'مربع (الأضمن)', 'Square (most reliable)'], ['rounded', 'مدوّر خفيف', 'Slightly rounded'], ['round', 'دائري (تجريبي: بعض القارئات ما تقرأه)', 'Round (experimental: some readers miss it)']]),
        sel('inlay', 'التنفيذ', 'Finish', 'raised', [['raised', 'مرتفع فوق اللوحة', 'Raised on the plate'], ['flush', 'مدفون بمستوى اللوحة (أنيق)', 'Flush with the plate (neat)']]),
        sel('logo', 'شعار في الوسط', 'Logo in the middle', 'none', [['none', 'بدون', 'None'], ['symbol', 'رمز', 'Symbol'], ['letters', 'حروف (حتى 3)', 'Letters (up to 3)']]),
        { ...symSel('logoSym', 'الرمز', 'Symbol', 'crescentStar'), when: p => p.logo === 'symbol' },
        { ...txt('logoText', 'الحروف (حتى 3)', 'Letters (up to 3)', 'QR', 3), when: p => p.logo === 'letters' },
        { ...rng('logoSize', 'حجم الشعار % من الكود', 'Logo size, % of the code', 22, 14, 30), when: p => p.logo !== 'none' },
        { ...chk('logoRing', 'حلقة حول الشعار', 'Ring round the logo', true), when: p => p.logo !== 'none' }),
      tab('الشكل والمقاس', 'Shape & size',
        plateSel('shape', 'شكل اللوحة', 'Plate shape', 'squircle', ['squircle', 'square', 'circle', 'hexagon', 'octagon', 'shield', 'arch', 'seal', 'pill', 'bubble']),
        rng('code', 'مقاس الرمز (مم)', 'Code size (mm)', 70, 30, 100),
        rng('margin', 'هامش اللوحة (مم)', 'Plate margin (mm)', 8, 4, 14),
        rng('T', 'سماكة اللوحة (مم)', 'Plate thickness (mm)', 2.4, 1.6, 5, 0.2),
        rng('h', 'ارتفاع الرمز (مم)', 'Code height (mm)', 1, 0.4, 2, 0.1),
        sel('hole', 'فتحة التعليق', 'Hanging hole', 'none', [['none', 'بدون فتحة', 'No hole'], ['top', 'أعلى الوسط', 'Top middle'], ['corner', 'زاوية', 'Corner'], ['two', 'فتحتان في الأعلى', 'Two at the top']]),
        sel('border', 'الإطار والزخرفة', 'Border and ornament', 'none', [['none', 'بدون', 'None'], ['line', 'خط بسيط', 'Line'], ['double', 'خطّين', 'Double line'], ['dashes', 'خط متقطع', 'Dashes'],
          ['beads', 'نقاط', 'Dots'], ['triangles', 'مثلثات', 'Triangles'], ['zigzag', 'زقزاق', 'Zigzag'], ['sadu', 'سدو (معيّنات)', 'Sadu (diamonds)'],
          ['scallops', 'أقواس (دانتيل)', 'Scallops (lace)'], ['corners', 'زوايا فقط', 'Corners only'], ['stars', 'نجوم', 'Stars']]),
        { ...rng('bs', 'حجم الزخرفة (مم)', 'Ornament size (mm)', 3.6, 2.4, 6, 0.2), when: p => p.border !== 'none' }),
      tab('الستاند', 'Stand',
        chk('base', 'ستاند طاولة (لسان وقاعدة بفتحة)', 'Table stand (a tab and a slotted base)', false),
        { ...rng('bw', 'عمق القاعدة (مم)', 'Stand depth (mm)', 34, 24, 70), when: p => p.base },
        { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Stand height (mm)', 14, 10, 30), when: p => p.base },
        { ...rng('sd', 'عمق الفتحة (مم)', 'Slot depth (mm)', 9, 5, 20), when: p => p.base },
        { ...rng('clr', 'خلوص التركيب (مم)', 'Fit clearance (mm)', 0.1, 0.05, 0.6, 0.05), when: p => p.base }),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#f7f3e8'), col('c2', 'الرمز', 'Code', '#1b2a41'), col('c3', 'الإطار', 'Border', '#1b2a41'),
        col('c4', 'الكتابة', 'Text', '#1b2a41'), col('c5', 'الشعار', 'Logo', '#e0b84c'), col('c6', 'الستاند', 'Stand', '#1b2a41')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const payload = qrPayload(p);
      if (!payload) return [];
      const q = encodeQR(payload, p.logo !== 'none' ? 'H' : p.ecl);   // a logo hides part of the code: only H recovers that reliably
      if (!q) throw Object.assign(new Error('QR content too long'), { kitMsg: 'qr.tooLong' });
      const title = p.title.trim(), caption = p.caption.trim() || (QR_CAPTIONS[p.capPre] ?? '');
      await Promise.all([title ? S.loadFont(p.tfont, title) : null, caption ? S.loadFont(p.cfont, caption) : null]);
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
      const cItem = caption ? fit(S, caption, p.cfont, cH, p.code + quiet) : null;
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
      if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr + h, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr }, p.c6));
      return out.filter(Boolean);
    },
  },

  // «ميدالية لوحة سيارة»: a keychain-size car plate in simplified Gulf or US layouts.
  carPlate: {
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
  },
};

// «لوحة مواليد», big-letter style: a thick letter with a coloured face inside a rim, the name tilted
// across it (sticking out on its own backing), and the birth details, small drawings, stars,
// moon and cloud laid out in the free room of the face.
async function bigLetter(S, p, name, nameFont, details) {
  const ch = p.letter.trim();
  if (!ch) return [];
  const L = S.textItem(ch, p.lFont, { height: p.lh }), st = p.stretch, Lw = L.w * st, Lh = L.h;
  const N = name ? fit(S, name, nameFont, Lh * 0.3, Lw * p.nwPct / 100) : null;
  const ext = Math.max(Lw, N ? N.w : 0) / 2 + 12;
  const g = S.grid({ x0: -ext, y0: -Lh / 2 - 12, x1: ext, y1: Lh / 2 + 12 });
  const letterF = S.round(S.draw(g, c => { c.save(); c.scale(st, 1); L.draw(c, 0, 0); c.restore(); }), p.lRound);
  const ny = Lh / 2 - Lh * p.npos / 100, tilt = p.tilt * Math.PI / 180;
  const nameF = N ? S.draw(g, c => { c.translate(0, ny); c.rotate(tilt); N.draw(c, 0, 0); }) : null;
  const back = nameF ? S.round(S.offset(nameF, 2.5), 1) : null;                 // the name's own backing
  const body = back ? S.union(letterF, back) : letterF;
  const face = S.intersect(back ? S.union(S.offset(body, -p.rim), S.offset(nameF, 1.2)) : S.offset(body, -p.rim), S.offset(body, -0.8));
  // free room on the face for the small things: inside the face, clear of the name
  const room = S.offset(face, -1.5), keep = nameF ? S.offset(nameF, 3) : null, taken = [];
  const fits = (x, y, w, h) => {
    const pts = [];
    for (const fx of [-0.5, 0, 0.5]) for (const fy of [-0.5, 0, 0.5]) pts.push([x + fx * w, y + fy * h]);
    return pts.every(([a, b]) => S.sample(room, a, b) > 0 && (!keep || S.sample(keep, a, b) <= 0)) &&
      taken.every(([x2, y2, w2, h2]) => Math.abs(x - x2) > (w + w2) / 2 + 1 || Math.abs(y - y2) > (h + h2) / 2 + 1);
  };
  // place a w × h box: the highest free spot below `below`, nearest to `nearX`; or the lowest when `low`
  const place = (w, h, { below = Infinity, nearX = null, side = 0, low = false } = {}) => {
    let best = null;
    for (let y = Lh / 2; y > -Lh / 2; y -= 1.5) {
      if (y + h / 2 > below) continue;
      for (let x = -ext; x < ext; x += 1.5) {
        if ((side > 0 && x < 0) || (side < 0 && x > 0) || !fits(x, y, w, h)) continue;
        const score = (low ? y : -y) * 10 + (nearX === null ? 0 : Math.abs(x - nearX));
        if (!best || score < best[2]) best = [x, y, score];
      }
      if (best && !low && best[1] - y > h) break;              // found on a higher row already
    }
    if (best) taken.push([best[0], best[1], w, h]);
    return best;
  };
  const th = Lh * 0.045, ic = th * 2.3, ink = [];
  const icon = (c, kind, x, y, s) => {
    const r = s / 2; c.save(); c.translate(x, y); c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.8, s * 0.09);
    if (kind === 'clock') {
      c.beginPath(); c.arc(0, 0, r * 0.92, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.6); c.moveTo(0, 0); c.lineTo(r * 0.45, -r * 0.2); c.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(r * 0.72 * Math.cos(a), r * 0.72 * Math.sin(a)); c.lineTo(r * 0.85 * Math.cos(a), r * 0.85 * Math.sin(a)); c.stroke(); }
    } else if (kind === 'ruler') {
      c.strokeRect(-r, -r * 0.3, 2 * r, r * 0.6);
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * r * 0.22, r * 0.3); c.lineTo(i * r * 0.22, i % 2 ? r * 0.08 : -r * 0.06); c.stroke(); }
    } else {
      for (const sx of [-1, 1]) {                                 // two small feet
        c.beginPath(); c.ellipse(sx * r * 0.36, -r * 0.15, r * 0.24, r * 0.48, sx * 0.15, 0, Math.PI * 2); c.fill();
        for (let t = 0; t < 4; t++) { c.beginPath(); c.arc(sx * r * (0.2 + t * 0.1), r * 0.45 + (t === 0 ? 0.04 : 0) * r, r * (0.09 - t * 0.012), 0, Math.PI * 2); c.fill(); }
      }
    }
    c.restore();
  };
  // details down the letter in reading order: date, clock, time, length, ruler, feet, weight
  const [date, time, len, wt] = details;
  const items = [[date, 'text'], [p.icons && time && 'clock', 'icon'], [time, 'text'], [len, 'text'], [p.icons && len && 'ruler', 'icon'], [p.icons && wt && 'feet', 'icon'], [wt, 'text']].filter(([v]) => v);
  let below = Infinity, nearX = null;
  for (const [v, kind] of items) {
    let done = false;
    for (let k = 1; k > 0.5 && !done; k *= 0.85) {
      const it = kind === 'text' ? fit(S, v, p.numFont, th * k, Lw * 0.35) : null;
      const [w, h] = it ? [it.w, it.h] : [ic * k, ic * k];
      const at = place(w, h, { below, nearX });
      if (!at) continue;
      ink.push(it ? c => it.draw(c, at[0], at[1]) : c => icon(c, v, at[0], at[1], ic * k));
      below = at[1] - h / 2 - 0.5; nearX = at[0]; done = true;
    }
  }
  let small = ink.length ? S.draw(g, c => ink.forEach(f => f(c))) : null;
  // stars as a small cluster up on the right; the cloud with the moon low on the right
  const add = f => { small = small ? S.union(small, f) : f; };
  if (p.stars) {
    const sz = Lh * 0.13, at = place(sz, sz * 0.8, { side: 1 }) ?? place(sz, sz * 0.8);
    if (at) {
      const R = rand(5 + p.stars);
      for (let i = 0; i < p.stars; i++) add(S.symbol(g, 'star', [[at[0] + (R() - 0.5) * sz * 0.75, at[1] + (R() - 0.5) * sz * 0.55]], sz * (0.16 + R() * 0.14)));
    }
  }
  if (p.cloud || p.moon) {
    const sz = Lh * 0.16, at = place(sz, sz * 0.7, { side: 1, low: true }) ?? place(sz, sz * 0.7, { low: true });
    if (at) {
      const moon = p.moon && S.symbol(g, 'moon', [[at[0] + (p.cloud ? sz * 0.12 : 0), at[1] - (p.cloud ? sz * 0.08 : 0)]], sz * (p.cloud ? 0.45 : 0.8));
      // with the cloud, the moon is cut into it (it shows in the face colour)
      if (p.cloud) add(moon ? S.subtract(S.symbol(g, 'cloud', [[at[0], at[1] - sz * 0.1]], sz), S.offset(moon, 0.4)) : S.symbol(g, 'cloud', [[at[0], at[1] - sz * 0.1]], sz));
      else if (moon) add(moon);
    }
  }
  if (small) small = S.intersect(small, S.offset(face, -0.6));
  const D = p.ld, skin = 0.6;
  return [
    part('جسم الحرف', 'body', p.c1, S.merge([S.extrude(body, 0, D - skin, p.foot), S.extrude(S.subtract(body, face), D - skin - SEAM, D)]), 'Letter'),
    part('وجه الحرف', 'face', p.c2, S.extrude(face, D - skin, D), 'Letter'),
    nameF && part('الاسم', 'name', p.c3, S.extrude(S.intersect(nameF, body), D - SEAM, D + p.relief), 'Letter'),
    small && !S.isEmpty(small) && part('البيانات والرسومات', 'details', p.c3, S.extrude(small, D - SEAM, D + p.tRelief), 'Letter'),
  ].filter(Boolean);
}

// «لوحة مواليد», standing style: a thick name standing on a long base, with the English
// name and the birth details (and small icons) raised on the base's front face.
async function standingName(S, p, ar, en, details) {
  const A = ar ? fit(S, ar, p.arFont, p.nh, p.nw) : null;
  if (!A) return [];
  const nd = p.nd, bh = p.sbh, bd = Math.max(p.sbd, nd + 6), clr = p.clr;
  const bl = Math.max(p.bl, A.w + 20), sd = Math.min(10, bh - 4), rel = 1.2;
  // the name: letters joined by a bar along the bottom, with a tab underneath for the slot
  const tabW = A.w * 0.6, barH = Math.max(4, A.h * 0.07), ny = barH + A.h / 2 - 1;
  const m = p.bgRim + Math.max(Math.abs(p.bgX), Math.abs(p.bgY)) + 4;
  const gn = S.grid({ x0: -A.w / 2 - m, y0: -sd - 2, x1: A.w / 2 + m, y1: ny + A.h / 2 + m });
  const nameAt = (dx, dy) => S.union(S.draw(gn, c => A.draw(c, dx, ny + dy)), sq(S, gn, dx, barH / 2 + dy, A.w * 0.9, barH));
  const faceF = nameAt(0, 0);
  // the body: the name grown by the backing rim and shifted, behind the raised front name
  const top = ny + A.h / 2 + m, above = sq(S, gn, 0, top / 2, A.w + 2 * m, top);   // nothing below the bar's bottom
  let nameF = p.bgRim > 0 || p.bgX || p.bgY ? S.union(faceF, S.intersect(S.offset(nameAt(p.bgX, p.bgY), p.bgRim), above)) : faceF;
  if (!p.onePiece) nameF = S.union(nameF, sq(S, gn, 0, -sd / 2 + 0.2, tabW, sd + 0.4));
  // the base's front face, drawn as x across and y up the face (0 = the bed)
  const gf = S.grid({ x0: -bl / 2 - 2, y0: -2, x1: bl / 2 + 2, y1: bh + 2 });
  const E = en ? fit(S, en, p.enFont, bh * 0.45, bl * 0.34) : null;
  const D = details.map(t => (t ? fit(S, t, p.numFont, p.bts * 0.55, bl * 0.24) : null));
  const col = bl * 0.33, rowY = [bh * 0.66, bh * 0.3], ic = p.bts * 0.55;
  const icon = (c, k, x, y) => {             // calendar, clock, ruler, weight — plain line icons
    const r = ic / 2; c.save(); c.translate(x, y); c.lineWidth = Math.max(0.6, ic * 0.12); c.strokeStyle = '#fff';
    if (k === 0) { c.strokeRect(-r, -r, 2 * r, 1.8 * r); c.fillRect(-r, 0.5 * r, 2 * r, 0.3 * r); }
    else if (k === 1) { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.moveTo(0, 0); c.lineTo(0, r * 0.65); c.moveTo(0, 0); c.lineTo(r * 0.5, 0); c.stroke(); }
    else if (k === 2) { c.strokeRect(-r, -r * 0.4, 2 * r, r * 0.8); for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.4, r * 0.4); c.lineTo(i * r * 0.4, 0); c.stroke(); } }
    else { c.beginPath(); c.moveTo(-r * 0.6, r * 0.5); c.lineTo(r * 0.6, r * 0.5); c.lineTo(r, -r); c.lineTo(-r, -r); c.closePath(); c.stroke(); c.beginPath(); c.arc(0, r * 0.75, r * 0.3, 0, Math.PI * 2); c.stroke(); }
    c.restore();
  };
  const front = S.draw(gf, c => {
    E?.draw(c, 0, bh / 2);
    D.forEach((it, i) => {
      if (!it) return;
      const sx = i % 2 ? 1 : -1, x = sx * col, y = rowY[i < 2 ? 0 : 1];
      it.draw(c, x + (p.icons ? ic * 0.7 : 0), y);
      if (p.icons) icon(c, i, x - it.w / 2 - ic * 0.2, y);
    });
  });
  // the base block, with the slot (two-piece) on top
  const gb = S.grid({ x0: -bl / 2 - 2, y0: -bd / 2 - 2, x1: bl / 2 + 2, y1: bd / 2 + 2 });
  const blk = S.draw(gb, c => { c.beginPath(); c.roundRect(-bl / 2, -bd / 2, bl, bd, 4); c.fill(); });
  const slot = sq(S, gb, 0, 0, tabW + 2 * clr, nd + 2 * clr);
  const baseGeo = p.onePiece ? S.extrude(blk, 0, bh, p.foot)
    : S.merge([S.extrude(blk, 0, bh - sd, p.foot), S.extrude(S.subtract(blk, slot), bh - sd - SEAM, bh)]);
  const frontGeo = alongY(S, front, -bd / 2 - rel, -bd / 2 + SEAM);
  const out = [part('القاعدة', 'base', p.c1, baseGeo, 'Base'), part('البيانات', 'details', p.c3, frontGeo, 'Base')];
  if (p.onePiece) {
    // standing on the base, sunk 0.6 mm into it
    out.push(part('جسم الاسم', 'body', p.c1, alongY(S, nameF, -nd / 2, nd / 2)?.translate(0, 0, bh - 0.6), 'Base'),
      part('الاسم', 'name', p.c2, alongY(S, faceF, -nd / 2 - p.front, -nd / 2 + SEAM)?.translate(0, 0, bh - 0.6), 'Base'));
  } else {
    // printed lying down behind the base; the tab goes into the slot
    const at = bd / 2 + 12 + sd + m;
    out.push(part('جسم الاسم', 'body', p.c1, S.extrude(nameF, 0, nd, p.foot)?.translate(0, at, 0), 'Name'),
      part('الاسم', 'name', p.c2, S.extrude(faceF, nd - SEAM, nd + p.front)?.translate(0, at, 0), 'Name'));
  }
  return out.filter(Boolean);
}

// ===== Group D: models with their own geometry =====
// Pictures picked in an image control, by `${kit}.${key}`. Kept in memory only (script.js fills it).
export const KIT_IMAGES = new Map();
// What the last build of a model found that the panel shows (e.g. the clicker's picture colours), by kit.
export const KIT_FOUND = new Map();
// A button: on click its act(p, found) gives the settings to change.
const img = (k, ar, en) => ({ k, type: 'img', label: [ar, en], def: '' });
const PIC_MODES = [['dark', 'الأجزاء الداكنة', 'The dark parts'], ['light', 'الأجزاء الفاتحة', 'The light parts'], ['alpha', 'كل ما ليس شفافًا', 'Everything not transparent']];
const picField = (S, g, pic, cx, cy, w, mode, level = 50, rot = 0) => S.image(g, pic, cx, cy, w, { mode: mode === 'alpha' ? 'alpha' : 'dark', invert: mode === 'light', level: level / 100, rot });
const rand = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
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

// ---- a picture made printable in several colours: crop, colour adjustments, background removal,
// then the colours reduced to a few (k-means) and each one turned into a mask ----
const PIC_IDS = new WeakMap();
let picCount = 0;
const PIC_CACHE = new Map();
const smooth01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hex2 = v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
export function picLayers(pic, p) {
  if (!PIC_IDS.has(pic)) PIC_IDS.set(pic, ++picCount);
  const key = [PIC_IDS.get(pic), p.crop, p.exp, p.con, p.sat, p.bri, p.wb, p.hi, p.sh, p.bgAuto, p.bgSens, p.keepAll, p.colAuto, p.ncol, p.detail, p.smoothE].join('|');
  if (PIC_CACHE.has(key)) return PIC_CACHE.get(key);
  // crop to the chosen proportions, centred
  const ratio = { '1:1': 1, '4:3': 4 / 3, '3:2': 1.5, '16:9': 16 / 9 }[p.crop];
  let sx = 0, sy = 0, sw = pic.width, sh = pic.height;
  if (ratio) { if (sw / sh > ratio) { sw = sh * ratio; sx = (pic.width - sw) / 2; } else { sh = sw / ratio; sy = (pic.height - sh) / 2; } }
  // working size: more detail keeps more pixels (and so smaller features)
  const res = Math.round(96 + p.detail * 224), sc = res / Math.max(sw, sh);
  const W = Math.max(8, Math.round(sw * sc)), H = Math.max(8, Math.round(sh * sc)), n = W * H;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(pic, sx, sy, sw, sh, 0, 0, W, H);
  const d = cx.getImageData(0, 0, W, H).data, rgb = new Float32Array(n * 3), fg = new Uint8Array(n);
  const warm = 1 - p.wb;                                  // white balance: below 1 is warmer, above 1 cooler
  for (let i = 0; i < n; i++) {
    let r = d[i * 4] / 255 * p.exp, g = d[i * 4 + 1] / 255 * p.exp, b = d[i * 4 + 2] / 255 * p.exp;
    const add = (p.bri - 1) * 0.4;
    r = (r + add - 0.5) * p.con + 0.5; g = (g + add - 0.5) * p.con + 0.5; b = (b + add - 0.5) * p.con + 0.5;
    r *= 1 + warm * 0.5; b *= 1 - warm * 0.5;
    let l = 0.299 * r + 0.587 * g + 0.114 * b;
    const dl = (p.hi - 1) * smooth01(0.5, 1, l) * 0.5 + (p.sh - 1) * (1 - smooth01(0, 0.5, l)) * 0.5;
    r += dl; g += dl; b += dl; l += dl;
    r = l + (r - l) * p.sat; g = l + (g - l) * p.sat; b = l + (b - l) * p.sat;
    rgb[i * 3] = Math.min(1, Math.max(0, r)); rgb[i * 3 + 1] = Math.min(1, Math.max(0, g)); rgb[i * 3 + 2] = Math.min(1, Math.max(0, b));
    fg[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  }
  const dist = (i, c) => Math.hypot(rgb[i * 3] - c[0], rgb[i * 3 + 1] - c[1], rgb[i * 3 + 2] - c[2]);
  let bgCol = null;                                       // the removed background's colour, once known
  // background removal: the colour round the border, removed wherever it appears
  // (so the holes in letters and rings open up too)
  if (p.bgAuto && !p.keepAll) {
    const edge = [];
    for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x);
    for (let y = 1; y < H - 1; y++) edge.push(y * W, y * W + W - 1);
    const on = edge.filter(i => fg[i]);
    if (on.length > edge.length * 0.3) {
      const med = k => { const v = on.map(i => rgb[i * 3 + k]).sort((a, b) => a - b); return v[v.length >> 1]; };
      const bg = [med(0), med(1), med(2)], spread = on.reduce((a, i) => a + dist(i, bg), 0) / on.length;
      const tol = p.bgSens > 0 ? 0.03 + p.bgSens * 0.012 : Math.min(0.3, Math.max(0.08, spread * 2.5 + 0.06));
      for (let i = 0; i < n; i++) if (fg[i] && dist(i, bg) < tol) fg[i] = 0;
      bgCol = bg;
    }
  }
  const idx = []; for (let i = 0; i < n; i++) if (fg[i]) idx.push(i);
  if (idx.length < 20) { PIC_CACHE.set(key, []); return []; }
  // k-means (k-means++ start, fixed seed so the same picture gives the same colours)
  const sample = idx.length > 5000 ? idx.filter((_, j) => j % Math.ceil(idx.length / 5000) === 0) : idx;
  const kmeans1 = (k, seed) => {
    const R = rand(seed), cen = [], col = i => [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]];
    cen.push(col(sample[Math.floor(R() * sample.length)]));
    while (cen.length < k) {
      const w = sample.map(i => Math.min(...cen.map(c => dist(i, c))) ** 2), tot = w.reduce((a, b) => a + b, 0);
      if (!tot) break;
      let r = R() * tot, j = 0;
      while ((r -= w[j]) > 0 && j < w.length - 1) j++;
      cen.push(col(sample[j]));
    }
    // err: the worst colour's average mismatch (colours under 1% of the design don't count),
    // so a small colour hidden inside a big one is not averaged away by a large background
    let err = 0;
    for (let it = 0; it < 12; it++) {
      const acc = cen.map(() => [0, 0, 0, 0, 0]);
      for (const i of sample) {
        let b = 0, bd = Infinity;
        cen.forEach((c, j) => { const dd = dist(i, c); if (dd < bd) { bd = dd; b = j; } });
        acc[b][0] += rgb[i * 3]; acc[b][1] += rgb[i * 3 + 1]; acc[b][2] += rgb[i * 3 + 2]; acc[b][3]++; acc[b][4] += bd;
      }
      acc.forEach((a, j) => { if (a[3]) cen[j] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
      err = Math.max(0, ...acc.filter(a => a[3] >= sample.length * 0.01).map(a => a[4] / a[3]));
    }
    return { cen, err };
  };
  // a few starts, keeping the one whose worst colour fits best (one start can miss a thin line)
  const kmeans = k => [11, 23, 37, 51, 73].map(sd => kmeans1(k, sd)).reduce((a, b) => (b.err < a.err ? b : a));
  let best = null;
  if (p.colAuto) for (let k = 2; k <= 8; k++) { best = kmeans(k); if (best.err < 0.09) break; }
  else best = kmeans(p.ncol);
  let cen = best.cen;
  // drop colours that are only a near-copy of another, or a blend along an edge (between two colours,
  // or between a colour and the removed background): their pixels go to the real colours below
  const onSeg = (q, a, b) => {
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
    const t = L ? ((q[0] - a[0]) * v[0] + (q[1] - a[1]) * v[1] + (q[2] - a[2]) * v[2]) / L : 0;
    return t > 0.08 && t < 0.92 && Math.hypot(q[0] - a[0] - t * v[0], q[1] - a[1] - t * v[1], q[2] - a[2] - t * v[2]) < 0.06;
  };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let j = cen.length - 1; j >= 0 && cen.length > 1; j--) {
    const others = cen.filter((_, k) => k !== j);
    if (others.some(o => near(o, cen[j]) < 0.1) || (bgCol && others.some(o => onSeg(cen[j], bgCol, o))) ||
      others.some((a, x) => others.some((b, y) => y > x && onSeg(cen[j], a, b)))) cen.splice(j, 1);
  }
  const label = new Int16Array(n).fill(-1);
  // Each pixel gets its nearest colour. With a removed background, an edge pixel is read as a mix of the
  // background and one colour: mostly background goes out, otherwise it takes that colour (so the grey rim
  // of a thin black line on white counts as black, not as the nearest grey-ish colour).
  const assign = () => {
    for (const i of idx) {
      let b = 0, bd = Infinity, bt = 1;
      cen.forEach((c, j) => {
        let t = 1, dd;
        if (bgCol) {
          const v = [c[0] - bgCol[0], c[1] - bgCol[1], c[2] - bgCol[2]], L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2;
          t = L ? Math.min(1, Math.max(0, ((rgb[i * 3] - bgCol[0]) * v[0] + (rgb[i * 3 + 1] - bgCol[1]) * v[1] + (rgb[i * 3 + 2] - bgCol[2]) * v[2]) / L)) : 1;
          dd = dist(i, [bgCol[0] + t * v[0], bgCol[1] + t * v[1], bgCol[2] + t * v[2]]);
        } else dd = dist(i, c);
        if (dd < bd) { bd = dd; b = j; bt = t; }
      });
      label[i] = bt < 0.45 ? -1 : b;
    }
  };
  assign();
  // colours covering under 1% of the design (often just blended edge pixels) go to their nearest neighbour
  const count = () => { const k = cen.map(() => 0); for (const i of idx) if (label[i] >= 0) k[label[i]]++; return k; };
  let cnt = count();
  if (cen.length > 1 && cnt.some(v => v < idx.length * 0.01)) { cen = cen.filter((_, j) => cnt[j] >= idx.length * 0.01); assign(); cnt = count(); }
  // edge smoothing: a few passes of a 3×3 majority vote inside the design
  for (let pass = Math.round(p.smoothE * 4); pass > 0; pass--) {
    const next = label.slice();
    for (const i of idx) {
      if (label[i] < 0) continue;
      const x = i % W, y = (i / W) | 0, votes = new Map();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const l = label[yy * W + xx];
        if (l >= 0) votes.set(l, (votes.get(l) || 0) + 1);
      }
      let b = label[i], bv = 0;
      for (const [l, v] of votes) if (v > bv) { bv = v; b = l; }
      next[i] = b;
    }
    label.set(next);
  }
  cnt = count();
  const layers = cen.map((c, j) => {
    const m = document.createElement('canvas'); m.width = W; m.height = H;
    const mc = m.getContext('2d'), im = mc.createImageData(W, H);
    for (let i = 0; i < n; i++) if (label[i] === j) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255; }
    mc.putImageData(im, 0, 0);
    return { mask: m, color: `#${hex2(c[0])}${hex2(c[1])}${hex2(c[2])}`, n: cnt[j] };
  }).filter(l => l.n).sort((a, b) => b.n - a.n);
  if (PIC_CACHE.size > 8) PIC_CACHE.delete(PIC_CACHE.keys().next().value);
  PIC_CACHE.set(key, layers);
  return layers;
}
const ICONS = [['phone', 'هاتف', 'Phone'], ['chat', 'محادثة', 'Chat'], ['globe', 'موقع إلكتروني', 'Website'], ['mail', 'بريد', 'Mail'],
  ['camera', 'كاميرا', 'Camera'], ['pin', 'موقع على الخريطة', 'Map pin'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'],
  ['note', 'نوتة موسيقية', 'Music note'], ['house', 'بيت', 'House'], ['sparkle', 'لمعة', 'Sparkle'], ['gem', 'جوهرة', 'Gem']];
// Characters drawn one by one at one shared size (at most maxW wide each) and on one baseline:
// draw each at (x, line + it.base), where line = centre − base.
function glyphs(S, chars, font, h, maxW = Infinity) {
  const row = S.textItem(chars.join(''), font, { height: h });
  let k = row.k;
  for (const ch of chars) k = Math.min(k, row.k * maxW / S.textItem(ch, font, { k: row.k }).w);
  return { items: chars.map(ch => S.textItem(ch, font, { k })), base: row.base * k / row.k };
}
// A field of the (x, z) plane extruded along y from y0 to y1 (for hinge knuckles and pins).
const alongY = (S, f, y0, y1) => S.extrude(f, -y1, -y0)?.rotateX(Math.PI / 2);
// Pointed (two-centred) arch w × h centred on (0, cy).
function pointedArch(c, w, h, cy = 0) {
  const a = w / 2, rise = a * 1.6, ys = cy + h / 2 - rise, r = (a * a + rise * rise) / (2 * a), th = Math.atan2(rise, r - a);
  c.beginPath(); c.moveTo(-a, cy - h / 2); c.lineTo(a, cy - h / 2); c.lineTo(a, ys);
  c.arc(a - r, ys, r, 0, th, false); c.arc(r - a, ys, r, Math.PI - th, Math.PI, false); c.closePath(); c.fill();
}
const isMode = (...m) => p => m.includes(p.mode);
const VASE_PRESETS = {
  ribbed: { type: 'hollow', profile: 'bottle', surf: 'soft', ribs: 36, depth: 2.2, twist: 0, H: 160, Dm: 100, neck: 'medium' },
  twisted: { type: 'hollow', profile: 'bulb', surf: 'sharp', ribs: 24, depth: 2.5, twist: 180, H: 150, Dm: 100 },
  waves: { type: 'hollow', profile: 'cylinder', surf: 'waves', ribs: 12, depth: 3, twist: 0, H: 160, Dm: 90 },
  gem: { type: 'hollow', profile: 'gem', surf: 'facets', ribs: 10, depth: 0, twist: 60, H: 150, Dm: 110, neck: 'medium' },
  pen: { type: 'hold', profile: 'cylinder', surf: 'sharp', ribs: 30, depth: 1.5, twist: 0, H: 100, Dm: 70 },
  planter: { type: 'hold', profile: 'flare', surf: 'dots', ribs: 24, depth: 2, twist: 0, H: 110, Dm: 120 },
  candle: { type: 'tealight', profile: 'cylinder', surf: 'waves', ribs: 16, depth: 2, twist: 90, H: 60, Dm: 80 },
};
const EID_PALETTES = { sunset: ['#6d2e46', '#f9c74f', '#f8961e'], night: ['#14213d', '#fca311', '#e5e5e5'] };

const GROUP_D_KITS = {
  // «ميدالية بأزرار كيبورد»: one keyboard-style key per letter on a keychain base.
  keyName: {
    nameKey: 'name',
    tabs: [
      tab('الحروف', 'Letters',
        txt('name', 'الحروف: زر لكل حرف (♥ و ★ مسموحة)', 'Letters: one key each (♥ and ★ allowed)', 'M♥A', 10),
        font('font', 'الخط', 'Font', 'fredoka', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'marker', 'blackops', 'changa', 'kufam', 'dancing']),
        rng('size', 'حجم الحرف % من الزر', 'Letter size, % of the key', 70, 40, 90)),
      tab('النوع', 'Type',
        sel('style', 'شكل الزر', 'Key style', 'ribbed', [['ribbed', 'سميك مضلّع', 'Chunky, ribbed'], ['flat', 'ناعم مسطح', 'Smooth and flat']]),
        rng('keyH', 'ارتفاع الزر (مم)', 'Key height (mm)', 7, 5, 10, 0.5),
        rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 1, 0.4, 2, 0.1),
        sel('sep', 'الفواصل بين الأزرار', 'Between the keys', 'none', [['none', 'بدون (مفتوح كامل)', 'Nothing (fully open)'], ['line', 'خط فاصل بين كل زر وزر', 'A dividing line between keys']]),
        sel('deco', 'زخرفة جسم الميدالية', 'Body decoration', 'ribs', [['ribs', 'أضلاع', 'Ribs'], ['plain', 'سادة', 'Plain']]),
        rng('clr', 'توسعة فتحة الساق (مم) — زِدها لو الزر ضيق على السويتش', 'Stem socket clearance (mm) — raise it if a key is tight on its switch', 0.06, 0, 0.2, 0.02),
        chk('ring', 'حلقة تعليق', 'Keyring loop', true),
        { ...sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]), when: p => p.ring }),
      tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#2b2b2b'), col('c2', 'الأزرار', 'Keys', '#f2f2f2'), col('c3', 'الحروف', 'Letters', '#2b2b2b'), col('c4', 'القلب', 'Heart', '#e63946')),
      PRINT_TAB,
    ],
    // A case that holds one MX-style key switch per letter (14 mm plate holes), and a keycap per
    // letter with a cross socket for the switch's stem, printed apart below the case.
    async build(p, S) {
      const chars = [...p.name].filter(ch => ch.trim()).slice(0, 10);
      if (!chars.length) return [];
      const sym = { '♥': 'heart', '★': 'star' }, text = chars.filter(ch => !sym[ch]);
      if (text.length) await S.loadFont(p.font, text.join(''));
      const u = 19.05, cap = 18, n = chars.length, Wb = n * u + 4, Hb = u + 4, floor = 1.6, plate = 10.5, caseTop = 12;
      const rx = (p.side === 'R' ? 1 : -1) * (Wb / 2 + 4);
      const g = S.grid({ x0: -Wb / 2 - 12, y0: -Hb / 2 - 2, x1: Wb / 2 + 12, y1: Hb / 2 + 2 });
      const cx = i => -Wb / 2 + 2 + u * (i + 0.5);
      const rect = S.draw(g, c => { c.beginPath(); c.roundRect(-Wb / 2, -Hb / 2, Wb, Hb, 4); c.fill(); });
      let shell = S.subtract(rect, S.offset(rect, -1.8));
      if (p.deco === 'ribs') {                       // vertical grooves round the outside of the case
        shell = S.subtract(shell, S.draw(g, c => {
          for (let x = -Wb / 2 + 3; x <= Wb / 2 - 3; x += 2.4) for (const y of [Hb / 2, -Hb / 2]) { c.beginPath(); c.arc(x, y, 0.6, 0, Math.PI * 2); c.fill(); }
          for (let y = -Hb / 2 + 3; y <= Hb / 2 - 3; y += 2.4) for (const x of [Wb / 2, -Wb / 2]) { c.beginPath(); c.arc(x, y, 0.6, 0, Math.PI * 2); c.fill(); }
        }));
      }
      let floorF = rect;
      if (p.ring) floorF = S.subtract(S.union(rect, S.draw(g, c => { c.beginPath(); c.roundRect(p.side === 'R' ? rx - 6 : rx - 4.5, -4.5, 10.5, 9, 4.5); c.fill(); })), S.circle(g, rx, 0, 2.3));
      const holes = S.draw(g, c => chars.forEach((_, i) => c.fillRect(cx(i) - 7, -7, 14, 14)));
      const caseGeo = [S.extrude(floorF, 0, floor, p.foot), S.extrude(shell, floor - SEAM, plate + SEAM), S.extrude(S.subtract(rect, holes), plate, caseTop)];
      if (p.sep === 'line' && n > 1) {
        const lines = S.draw(g, c => { for (let i = 1; i < n; i++) c.fillRect(-Wb / 2 + 2 + u * i - 0.4, -Hb / 2 + 1, 0.8, Hb - 2); });
        caseGeo.push(S.extrude(lines, caseTop - SEAM, caseTop + 1));
      }
      // keycaps, in a row below the case: a hollow skirt with the stem socket, closed on top
      const ky = -Hb / 2 - 8 - cap / 2, kx = i => cx(i);
      const gk = S.grid({ x0: -Wb / 2 - 2, y0: ky - cap / 2 - 2, x1: Wb / 2 + 2, y1: ky + cap / 2 + 2 });
      const caps = (w, r) => S.draw(gk, c => chars.forEach((_, i) => { c.beginPath(); c.roundRect(kx(i) - w / 2, ky - w / 2, w, w, r); c.fill(); }));
      let outer = caps(cap, p.style === 'ribbed' ? 2.2 : 3);
      if (p.style === 'ribbed') {
        outer = S.subtract(outer, S.draw(gk, c => chars.forEach((_, i) => {
          for (let t = -6; t <= 6; t += 2.4) for (const [x, y] of [[kx(i) + t, ky + cap / 2], [kx(i) + t, ky - cap / 2], [kx(i) - cap / 2, ky + t], [kx(i) + cap / 2, ky + t]]) { c.beginPath(); c.arc(x, y, 0.55, 0, Math.PI * 2); c.fill(); }
        })));
      }
      const top = p.style === 'ribbed' ? caps(15, 3.2) : caps(16.4, 2.8);
      const cw = 1.25 + 2 * p.clr, cl = 4.1 + 2 * p.clr;
      const stems = S.subtract(S.draw(gk, c => chars.forEach((_, i) => { c.beginPath(); c.arc(kx(i), ky, 2.8, 0, Math.PI * 2); c.fill(); })),
        S.draw(gk, c => chars.forEach((_, i) => { c.fillRect(kx(i) - cl / 2, ky - cw / 2, cl, cw); c.fillRect(kx(i) - cw / 2, ky - cl / 2, cw, cl); })));
      const skirt = Math.max(3.5, p.keyH - 2), kTop = p.keyH;
      const capGeo = S.merge([S.extrude(S.subtract(outer, S.offset(outer, -1.4)), 0, skirt + SEAM, p.foot), S.extrude(stems, 0, skirt + SEAM),
        S.extrude(outer, skirt, skirt + 0.8), S.extrude(top, skirt + 0.8 - SEAM, kTop)]);
      // letters and symbols on the caps' tops; ♥ and ★ have their own colour
      const gl = text.length ? glyphs(S, text, p.font, 13 * p.size / 100, 12) : null;
      let ti = 0;
      const letters = S.intersect(S.draw(gk, c => chars.forEach((ch, i) => {
        if (sym[ch]) return;
        const it = gl.items[ti++];
        it.draw(c, kx(i), ky - gl.base + it.base);
      })), S.offset(top, -0.5));
      const syms = chars.some(ch => sym[ch]) ? S.intersect(chars.reduce((acc, ch, i) => (sym[ch] ? (acc ? S.union(acc, S.symbol(gk, sym[ch], [[kx(i), ky]], 14 * p.size / 100)) : S.symbol(gk, sym[ch], [[kx(i), ky]], 14 * p.size / 100)) : acc), null), S.offset(top, -0.5)) : null;
      return [
        part('القاعدة', 'case', p.c1, S.merge(caseGeo), 'Case'),
        part('الأزرار', 'keys', p.c2, capGeo, 'Keys'),
        text.length && part('الحروف', 'letters', p.c3, S.extrude(letters, kTop - SEAM, kTop + p.relief), 'Keys'),
        syms && part('القلب', 'heart', p.c4, S.extrude(syms, kTop - SEAM, kTop + p.relief), 'Keys'),
      ].filter(Boolean);
    },
  },

  // «منظم مكتب بالاسم»: a tray with compartments and a name front to glue on, letters inlaid.
  deskOrganiser: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name', txt('name', 'الاسم', 'Name', 'Olivia', 14), font('font', 'الخط', 'Font', 'fredoka', ['fredoka', 'chewy', 'luckiest', 'titan', 'baloobh', 'marhey'])),
      tab('المقاسات', 'Sizes',
        rng('W', 'العرض (مم)', 'Width (mm)', 210, 80, 300),
        rng('H', 'ارتفاع الواجهة (مم)', 'Front height (mm)', 85, 40, 140),
        rng('D', 'العمق (مم)', 'Depth (mm)', 70, 30, 140)),
      tab('الحروف والإطار', 'Letters & frame',
        rng('outline', 'عرض الإطار حول الحروف (مم)', 'Outline round the letters (mm)', 3, 1, 8, 0.5),
        rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.15, 0, 2, 0.05),
        rng('sp', 'تباعد الحروف', 'Letter spacing', 0, -3, 8, 0.5)),
      tab('الأقسام', 'Compartments',
        rng('cols', 'عدد الأقسام', 'Compartments', 3, 1, 8),
        rng('wallH', 'ارتفاع الجدران (مم)', 'Wall height (mm)', 40, 15, 100),
        rng('wall', 'سماكة الجدار والأرضية (مم)', 'Wall and floor thickness (mm)', 2, 1.2, 4, 0.2)),
      tab('التشطيب', 'Finish',
        rng('pocket', 'عمق تجويف الحروف في الواجهة (مم)', 'Letter pocket depth in the front (mm)', 1.6, 0.6, 3, 0.1),
        rng('relief', 'بروز الحروف فوق الواجهة (مم)', 'Letters stand above the front (mm)', 1.6, 0.6, 3, 0.1),
        rng('clr', 'خلوص الحروف في التجويف (مم)', 'Letter clearance in the pocket (mm)', 0.2, 0, 0.6, 0.05),
        chk('show', 'إظهار الحروف (أطفئه لتطبع الواجهة بدونها)', 'Show the letters (turn off to print the front without them)', true),
        { ...rng('explode', 'رفع الحروف فوق مكانها في الواجهة (مم) — 0 يضعها بجانب الواجهة للطباعة', 'Raise the letters over their place in the front (mm) — 0 lays them beside it for printing', 0, 0, 40), when: p => p.show },
        col('c1', 'المنظم والواجهة', 'Organiser and front', '#f4f1ea'), col('c2', 'الحروف', 'Letters', '#e07a5f')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const name = p.name.trim();
      if (!name) return [];
      await S.loadFont(p.font, name);
      const { W, D, wall: w } = p, PT = 4;
      // tray, printed upright
      const gt = S.grid({ x0: -W / 2 - 2, y0: -D / 2 - 2, x1: W / 2 + 2, y1: D / 2 + 2 });
      const outer = S.draw(gt, c => { c.beginPath(); c.roundRect(-W / 2, -D / 2, W, D, 6); c.fill(); });
      const cw = (W - (p.cols + 1) * w) / p.cols;
      const cells = S.draw(gt, c => { for (let i = 0; i < p.cols; i++) { c.beginPath(); c.roundRect(-W / 2 + w + i * (cw + w), -D / 2 + w, cw, D - 2 * w, 3); c.fill(); } });
      const tray = S.merge([S.extrude(outer, 0, w, p.foot), S.extrude(S.subtract(outer, cells), w - SEAM, p.wallH)]);
      // front panel, printed flat below the tray; the letters are printed apart and pressed in
      const N = fit(S, name, p.font, p.H * 0.6, W - 2 * p.outline - 6, { spacing: p.sp / 40 });
      const fy = -D / 2 - 14 - p.H / 2, bar = Math.min(p.wallH, p.H * 0.5);
      const ny = fy + p.H / 2 - N.bh / 2 - p.outline - p.bold;
      const gf = S.grid({ x0: -W / 2 - 2, y0: fy - p.H / 2 - 2, x1: W / 2 + 2, y1: fy + p.H / 2 + 2 });
      let L = S.draw(gf, c => N.draw(c, 0, ny));
      if (p.bold) L = S.offset(L, p.bold);
      const front = S.union(S.offset(L, p.outline), S.draw(gf, c => { c.beginPath(); c.roundRect(-W / 2, fy - p.H / 2, W, bar, 4); c.fill(); }));
      const panel = S.merge([S.extrude(front, 0, PT - p.pocket, p.foot), S.extrude(S.subtract(front, S.offset(L, p.clr)), PT - p.pocket - SEAM, PT)]);
      const lg = p.show ? S.extrude(L, 0, p.pocket + p.relief, p.foot) : null;
      // raised over the front to show how they sit; at 0 they lie beside it, ready to print
      const letters = !lg ? null : p.explode > 0 ? lg.translate(0, 0, PT - p.pocket + p.explode) : lg.translate(0, -p.H - 10, 0);
      return [
        part('المنظم', 'tray', p.c1, tray, 'Tray'),
        part('الواجهة', 'front', p.c1, panel, 'Front'),
        part('الحروف', 'letters', p.c2, letters, 'Letters'),
      ].filter(Boolean);
    },
  },

  // «لوحة مواليد»: a baby's names and birth details on a standing plaque.
  newborn: {
    nameKey: 'ar',
    tabs: [
      tab('النوع والاسم', 'Style & name',
        sel('style', 'شكل اللوحة', 'Style', 'stand', [['stand', 'الاسم واقف على قاعدة (المعلومات على القاعدة)', 'Name standing on a base (details on the base)'], ['arch', 'قوس ودائرة (المعلومات داخل الدائرة)', 'Arch and circle (details in the circle)'], ['letter', 'حرف كبير (المعلومات تترتّب داخل الحرف)', 'Big letter (details inside the letter)'], ['moon', 'قمر وغيمة (المعلومات داخل الغيمة)', 'Moon and cloud (details in the cloud)'], ['plate', 'الاسم على لوحة', 'Name on a plate']]),
        txt('ar', 'اسم المولود بالعربي', 'Baby name in Arabic', 'أمل', 20), font('arFont', 'خط الاسم', 'Name font', 'marhey', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
        txt('en', 'اسم المولود بالإنجليزي', 'Baby name in English', 'Ghala', 20), font('enFont', 'خط الإنجليزي', 'English font', 'dancing', ['pacifico', 'lobster', 'dancing', 'kaushan', 'yellowtail', 'greatvibes']),
        { ...letter('letter', 'الحرف الكبير', 'Big letter', 'K'), when: p => p.style === 'letter' },
        { ...font('lFont', 'خط الحرف', 'Letter font', 'fredoka', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar', 'baloo', 'lilita', 'fredoka']), when: p => p.style === 'letter' },
        { ...rng('lh', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 190, 100, 240, 5), when: p => p.style === 'letter' },
        { ...rng('stretch', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.15, 0.8, 1.6, 0.05), when: p => p.style === 'letter' },
        { ...rng('lRound', 'تدوير حواف الحرف (مم)', 'Letter corner rounding (mm)', 4, 0, 8, 0.5), when: p => p.style === 'letter' },
        { ...rng('nwPct', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 120, 50, 140, 5), when: p => p.style === 'letter' },
        { ...rng('npos', 'مكان الاسم (من فوق لتحت %)', 'Name position (top to bottom, %)', 57, 20, 85), when: p => p.style === 'letter' },
        { ...rng('tilt', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', -6, -25, 25), when: p => p.style === 'letter' },
        { ...rng('ld', 'عمق الحرف (مم)', 'Letter depth (mm)', 18, 6, 30), when: p => p.style === 'letter' },
        { ...rng('rim', 'عرض الحافة حول الوجه (مم)', 'Rim round the face (mm)', 2.6, 1.2, 5, 0.1), when: p => p.style === 'letter' },
        { ...chk('moon', 'قمر', 'Moon', true), when: p => p.style === 'letter' },
        { ...chk('cloud', 'غيمة', 'Cloud', true), when: p => p.style === 'letter' },
        { ...rng('stars', 'نجوم صغيرة', 'Small stars', 6, 0, 10), when: p => p.style !== 'stand' && p.style !== 'letter' }),
      tab('معلومات الولادة', 'Birth details',
        txt('date', 'التاريخ', 'Date', '2026-4-8', 16), txt('time', 'الوقت', 'Time', '16:17', 8),
        txt('len', 'الطول', 'Length', '41 cm', 10), txt('wt', 'الوزن', 'Weight', '1700 gr', 10),
        font('numFont', 'خط الأرقام', 'Digits font', 'fredoka', ['fredoka', 'baloobh', 'cairo', 'roboto', 'inter']),
        { ...chk('icons', 'رسومات صغيرة بجانب المعلومات (ساعة، مسطرة، أقدام)', 'Small drawings by the details (clock, ruler, feet)', true), when: p => p.style === 'stand' || p.style === 'letter' }),
      tab('المقاسات', 'Sizes',
        { ...chk('onePiece', 'قطعة واحدة: الاسم ملتصق بالقاعدة ويُطبع واقفاً (إطفاؤه: قطعتين، الاسم بلسان يدخل في فتحة)', 'One piece: the name joined to the base, printed standing (off: two pieces, the name has a tab for a slot)', true), when: p => p.style === 'stand' },
        { ...rng('nw', 'عرض الاسم (مم)', 'Name width (mm)', 150, 80, 260, 5), when: p => p.style === 'stand' },
        { ...rng('nh', 'أقصى ارتفاع للاسم (مم)', 'Name max height (mm)', 130, 40, 200, 5), when: p => p.style === 'stand' },
        { ...rng('nd', 'سماكة جسم الاسم (مم)', 'Name body thickness (mm)', 20, 6, 30, 0.5), when: p => p.style === 'stand' },
        { ...rng('front', 'بروز الاسم الأمامي للأمام (مم)', 'Front name sticks out by (mm)', 2.5, 1, 10, 0.5), when: p => p.style === 'stand' },
        { ...rng('bgRim', 'عرض حافة الخلفية حول الاسم (مم)', 'Backing rim round the name (mm)', 2.5, 0, 6, 0.5), when: p => p.style === 'stand' },
        { ...rng('bgX', 'إزاحة الخلفية يمين (+) يسار (−) (مم)', 'Backing shift right (+) / left (−) (mm)', -2, -6, 6, 0.5), when: p => p.style === 'stand' },
        { ...rng('bgY', 'إزاحة الخلفية فوق (+) تحت (−) (مم)', 'Backing shift up (+) / down (−) (mm)', 0, -6, 6, 0.5), when: p => p.style === 'stand' },
        { ...rng('bl', 'أقل طول للقاعدة (مم)', 'Minimum base length (mm)', 190, 80, 280, 5), when: p => p.style === 'stand' },
        { ...rng('sbh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 34, 14, 45), when: p => p.style === 'stand' },
        { ...rng('sbd', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 12, 40), when: p => p.style === 'stand' },
        { ...rng('bts', 'حجم الكتابة على القاعدة (مم)', 'Base text size (mm)', 11, 4, 16, 0.5), when: p => p.style === 'stand' },
        { ...rng('W', 'عرض اللوحة (مم)', 'Plate width (mm)', 170, 110, 260, 5), when: p => p.style !== 'stand' && p.style !== 'letter' },
        { ...rng('H', 'ارتفاع اللوحة (مم)', 'Plate height (mm)', 165, 100, 260, 5), when: p => p.style !== 'stand' && p.style !== 'letter' },
        { ...rng('T', 'سماكة اللوحة (مم)', 'Plate thickness (mm)', 5, 3, 10, 0.5), when: p => p.style !== 'stand' },
        { ...rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 2.5, 0.8, 4, 0.1), when: p => p.style !== 'stand' },
        rng('tRelief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.2, 0.6, 3, 0.1),
        { ...chk('base', 'قاعدة بشق تقف فيها اللوحة (قطعة منفصلة)', 'Base with a slot to stand in (separate piece)', true), when: p => p.style !== 'stand' && p.style !== 'letter' },
        { ...rng('bw', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 16, 40), when: p => p.style !== 'stand' && p.style !== 'letter' && p.base },
        { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 14, 8, 34), when: p => p.style !== 'stand' && p.style !== 'letter' && p.base },
        { ...rng('clr', 'خلوص الفتحة (مم) — زِده لو دخلت ضيقة', 'Slot clearance (mm) — raise it if the fit is tight', 0.25, 0.1, 0.6, 0.05), when: p => p.style !== 'letter' && !(p.style === 'stand' && p.onePiece) }),
      tab('الألوان', 'Colours', col('c1', 'القاعدة وجسم الاسم / اللوحة / جسم الحرف', 'Base and name body / plate / letter body', '#f2b8c6'), col('c2', 'الاسم الأمامي / وجه الحرف', 'Front name / letter face', '#f2e68a'),
        col('c3', 'الكتابة والنجوم', 'Text and stars', '#f2e68a')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const ar = p.ar.trim(), en = p.en.trim(), details = [p.date, p.time, p.len, p.wt].map(x => x.trim());
      await Promise.all([S.loadFont(p.arFont, ar || 'ا'), S.loadFont(p.enFont, en || 'A'), S.loadFont(p.numFont, details.join('') || '1'),
        p.style === 'letter' ? S.loadFont(p.lFont, p.letter) : null]);
      if (p.style === 'stand') return standingName(S, p, ar, en, details);
      if (p.style === 'letter') return bigLetter(S, p, en || ar, en ? p.enFont : p.arFont, details);
      const W = p.W, H = p.H, Wc = W - 24;
      const g = S.grid({ x0: -W / 2 - 6, y0: -H / 2 - 6, x1: W / 2 + 6, y1: H / 2 + 6 });
      let plateF, ny = H * 0.1, dy = -H * 0.3;
      if (p.style === 'plate') plateF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 12); c.fill(); });
      else if (p.style === 'arch') { plateF = S.plate(g, 'arch', 0, 0, W, H); ny = -H * 0.02; dy = -H * 0.33; }
      else { plateF = S.union(S.symbol(g, 'moon', [[-W * 0.12, H * 0.14]], H * 0.75), S.symbol(g, 'cloud', [[0, -H * 0.2]], W)); ny = -H * 0.14; dy = -H * 0.36; }
      const inside = S.offset(plateF, -2);
      const A = ar ? fit(S, ar, p.arFont, H * 0.22, Wc) : null, E = en ? fit(S, en, p.enFont, H * 0.12, Wc * 0.8) : null;
      const [ay, ey] = stack([A, E], 3, ny);
      const names = A || E ? S.intersect(S.draw(g, c => { A?.draw(c, 0, ay); E?.draw(c, 0, ey); }), inside) : null;
      const D = details.map(t => (t ? fit(S, t, p.numFont, 7, Wc / 2 - 6) : null));
      const rnd = rand(17 + p.stars);
      let small = S.draw(g, c => D.forEach((it, i) => it?.draw(c, (i % 2 ? 1 : -1) * Wc / 4, dy + (i < 2 ? 6 : -6))));
      if (p.stars) small = S.union(small, S.symbol(g, 'star', Array.from({ length: p.stars }, (_, i) => [(i % 2 ? 1 : -1) * W * (0.28 + rnd() * 0.14), H * (0.18 + rnd() * 0.26)]), 8));
      if (p.style === 'arch') small = S.union(small, S.subtract(S.circle(g, 0, H / 2 - W / 2, W * 0.3), S.circle(g, 0, H / 2 - W / 2, W * 0.3 - 2.2)));
      small = S.intersect(names ? S.subtract(small, S.offset(names, 1)) : small, inside);
      const { T } = p, out = [
        part('اللوحة', 'plate', p.c1, S.extrude(plateF, 0, T, p.foot), 'Plaque'),
        names && part('الاسم', 'name', p.c2, S.extrude(names, T - SEAM, T + p.relief), 'Plaque'),
        part('البيانات والنجوم', 'details', p.c3, S.extrude(small, T - SEAM, T + p.tRelief), 'Plaque'),
      ];
      if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr, bw: p.bw, bh: p.bh, sd: Math.min(10, p.bh - 3), clr: p.clr }, p.c1));
      return out.filter(Boolean);
    },
  },

  // «كليكر بزر كيبورد»: a button cap with your design over a mechanical key switch, in a small housing.
  clicker: {
    nameKey: 'word',
    tabs: [
      tab('التصميم', 'Design',
        { ...sel('mode', 'نوع التصميم', 'Design type', 'letter', [['image', 'صورة أو شعار — ارفع أي صورة', 'Picture or logo — upload any picture'], ['letter', 'حرف — حرف كبير مميز', 'Letter — one big letter'], ['word', 'اسم أو كلمة — بأي خط', 'Name or word — in any font'], ['symbol', 'أيقونة — قلب، نجمة…', 'Icon — heart, star…']]),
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
        chk('olOn', 'إطار حول التصميم (Outline) — مثل الستيكر', 'Outline round the design — like a sticker', true),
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
        const gt = S.grid({ x0: -14, y0: -14, x1: 44, y1: 14 }), cS = 0.05 + p.clr / 10, cw = 1.25 + 2 * cS, cl = 4.1 + 2 * cS;
        const plate = S.subtract(S.draw(gt, c => { c.beginPath(); c.roundRect(-12, -12, 24, 24, 3); c.fill(); }), S.draw(gt, c => c.fillRect(-7, -7, 14, 14)));
        const stemT = S.subtract(S.circle(gt, 30, 0, 2.8), S.draw(gt, c => { c.fillRect(30 - cl / 2, -cw / 2, cl, cw); c.fillRect(30 - cw / 2, -cl / 2, cw, cl); }));
        return [part('اختبار — لوحة السويتش', 'test-plate', '#f7f7f5', S.extrude(plate, 0, 1.5, p.foot), 'Plate'),
          part('اختبار — ساق الزر', 'test-stem', '#f7f7f5', S.merge([S.extrude(S.circle(gt, 30, 0, 7), 0, 1.5, p.foot), S.extrude(stemT, 1.5 - SEAM, 6.5)]), 'Stem')].filter(Boolean);
      }
      const s = p.size, rot = p.rot * Math.PI / 180, R = Math.max(10.5, (s + 8) / 2);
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
        const pic = KIT_IMAGES.get('clicker.pic');
        if (!pic || !p.pic) return Object.assign([], { emptyMsg: 'kit.img.need' });   // nothing to show yet, and why
        if (p.picMode === 'colors') {
          // one field per colour; each prints in its own colour
          const L = picLayers(pic, p);
          layers = L.map(l => ({ f: S.image(g, l.mask, 0, 0, s, { mode: 'alpha', rot }), color: l.color, area: l.n })).filter(l => !S.isEmpty(l.f));
          KIT_FOUND.set('clicker', layers.map(l => l.color));
          layers.forEach((l, i) => { if (p[`pc${i + 1}`]) l.color = p[`pc${i + 1}`]; });   // a colour changed by hand
          if (!layers.length) return [];
          design = layers.map(l => l.f).reduce((a, b) => S.union(a, b));
        } else design = picField(S, g, pic, 0, 0, s, p.picMode, p.level, rot);
        if (S.isEmpty(design)) return [];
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
      const ow = p.olOn ? p.outl : 0, outline = ow > 0 ? S.subtract(S.offset(design, ow), design) : null;
      if (outline) design = S.union(design, outline);
      // a word can have its own piece shape: following the letters, or a capsule round them
      const shp = p.mode === 'word' && p.wpiece !== 'auto' ? (p.wpiece === 'pill' ? 'pill' : 'outline') : p.shape;
      const kind = { circle: 'circle', square: 'squircle', hexagon: 'hexagon', heart: 'heart', star: 'star8', oval: 'oval' }[shp];
      const db = fieldBox(design);
      const cap = shp === 'pill' ? S.plate(g, 'pill', (db.x0 + db.x1) / 2, (db.y0 + db.y1) / 2, db.x1 - db.x0 + 10, db.y1 - db.y0 + 10)
        : kind ? S.plate(g, kind, 0, 0, s + 8, (s + 8) * (p.shape === 'oval' ? 1.2 : 1))
          : S.round(S.union(S.offset(design, 2.5), S.circle(g, 0, 0, 9)), 1);
      // switches: one, or several in a row along the button's long side (19.05 mm apart at least)
      const cb = fieldBox(cap), along = cb.x1 - cb.x0 >= cb.y1 - cb.y0, Lc = Math.max(cb.x1 - cb.x0, cb.y1 - cb.y0);
      const nS = Math.max(1, Math.min(p.nsw === 'auto' ? Math.round(Lc / 40) : +p.nsw, 1 + Math.floor(Math.max(0, Lc - 22) / 19.05)));
      const pitch = nS > 1 ? (Lc - 22) / (nS - 1) : 0, ccx = (cb.x0 + cb.x1) / 2, ccy = (cb.y0 + cb.y1) / 2;
      const sw = Array.from({ length: nS }, (_, i) => { const o = (i - (nS - 1) / 2) * pitch; return along ? [ccx + o, ccy] : [ccx, ccy + o]; });
      const atSw = (w, h = w) => S.draw(g, c => sw.forEach(([x, y]) => c.fillRect(x - w / 2, y - h / 2, w, h)));
      // cap: skirt and a cross-socket stem for an MX-style switch, closed on top, design raised on it
      const skirt = 5, capTop = skirt + p.top, cS = 0.05 + p.clr / 10, cw = 1.25 + 2 * cS, cl = 4.1 + 2 * cS;
      const cross = S.union(atSw(cl, cw), atSw(cw, cl));
      const stem = S.subtract(S.union(...sw.map(([x, y]) => S.circle(g, x, y, 2.8))), cross);
      // the top edge of the button rounded or chamfered (never deeper than the face plus 1 mm of skirt)
      const tb = p.bEdge !== 'none' ? { kind: p.bEdge, a: Math.min(p.bEa, p.top + 1) } : null;
      const capGeo = S.merge([
        edgedStack(S, (z, d) => (z < skirt ? S.subtract(S.offset(cap, -d), S.offset(cap, -1.6)) : S.offset(cap, -d)), 0, capTop, null, tb, [skirt], p.foot),
        S.extrude(stem, 0, skirt + SEAM)]);
      // housing outline: round the button (follows it) or one of the wall shapes, at least the switch's 20 mm
      const inner = S.union(S.offset(cap, 0.6 + p.gapB), S.draw(g, c => sw.forEach(([x, y]) => { c.beginPath(); c.roundRect(x - 10, y - 10, 20, 20, 3); c.fill(); })));
      let houseF = inner;
      if (p.wshape !== 'follow') {
        const b = fieldBox(inner), w = b.x1 - b.x0, h = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
        const rr = r => S.draw(g, c => { c.beginPath(); c.roundRect(b.x0, b.y0, w, h, Math.min(r, w / 2, h / 2)); c.fill(); });
        const reach = () => fieldReach(inner, cx, cy) + 0.3;
        houseF = S.union(inner, p.wshape === 'rect' ? rr(p.wr) : p.wshape === 'pill' ? rr(Math.min(w, h) / 2)
          : p.wshape === 'circle' ? S.circle(g, cx, cy, reach()) : S.plate(g, 'hexagon', cx, cy, reach() * 2.32, reach() * 2.32));
      }
      // keyring: a thin loop out from the base's floor, or a solid lobe with a hole, in the chosen direction
      let floor = houseF, outer = houseF, ringHole = null;
      if (p.ring) {
        const a = +p.rang * Math.PI / 180, hb0 = fieldBox(houseF), r = p.rd / 2;
        const ox0 = (hb0.x0 + hb0.x1) / 2 - Math.sin(a) * p.roff, oy0 = (hb0.y0 + hb0.y1) / 2 + Math.cos(a) * p.roff, e = rayEdge(houseF, ox0, oy0, a);
        const arm = (d, hw) => S.draw(g, c => { c.translate(ox0, oy0); c.rotate(a); c.beginPath(); c.roundRect(0, -hw, d + hw, 2 * hw, hw); c.fill(); });
        const d = e + r + (p.rtype === 'loop' ? 1.9 : 1.2), hx = ox0 + d * Math.cos(a), hy = oy0 + d * Math.sin(a);
        ringHole = S.circle(g, hx, hy, r);
        if (p.rtype === 'loop') floor = S.subtract(S.union(houseF, arm(d, r + 2.2)), ringHole);
        else { outer = S.union(houseF, arm(d, r + 2)); floor = S.subtract(outer, ringHole); }
      }
      const hbx = fieldBox(floor), dx = hbx.x1 + 8 - cb.x0;
      const [bx, bz] = p.explode ? [0, 20] : [dx, 0];
      const face = S.offset(cap, -(0.8 + (tb ? tb.a : 0)));
      // the raised design, its top edge chamfered 0.4 mm when asked
      const lift = f => {
        const F = S.intersect(f, face), top = capTop + p.cd;
        const g3 = p.bevel && p.cd > 0.6 ? S.merge([S.extrude(F, capTop - SEAM, top - 0.4), S.extrude(S.offset(F, -0.4), top - 0.4 - SEAM, top)]) : S.extrude(F, capTop - SEAM, top);
        return g3?.translate(bx, 0, bz);
      };
      // the design in one colour, or one part per picture colour; the outline as its own part
      // in colour mode each colour grows into the bolding ring round it, smallest colours first
      // (so thin details keep their own colour and get thicker); colours never overlap
      if (layers && p.bold) {
        let rest = S.subtract(S.offset(inkF, p.bold), inkF);
        for (const l of [...layers].sort((a, b) => a.area - b.area)) {
          const take = S.intersect(S.offset(l.f, p.bold), rest);
          l.f = S.union(l.f, take); rest = S.subtract(rest, take);
        }
      }
      // button and base colours: shades of the design's colour, a dark or light base, the design's colour, or picked
      const dc = layers ? [...layers].sort((a, b) => b.area - a.area)[0]?.color || p.c3 : p.c3;
      const [cH, cB] = { auto: [mixHex(dc, '#ffffff', 0.55), mixHex(dc, '#ffffff', 0.3)], dark: ['#161616', '#f7f7f5'], light: ['#f7f7f5', '#ffffff'],
        design: [dc, '#f7f7f5'], custom: [p.c1, p.c2] }[p.scheme] ?? [p.c1, p.c2];
      const arts = layers ? layers.map((l, i) => part(`لون ${i + 1}`, `color-${i + 1}`, l.color, lift(l.f), 'Button'))
        : [part('التصميم', 'design', p.c3, lift(outline ? S.subtract(design, outline) : design), 'Button')];
      if (outline) arts.push(part('الإطار حول التصميم', 'outline', p.c4, lift(outline), 'Button'));
      // housing: switch plate (14 mm square hole, 1.5 mm thick) over a hollow for the switch body and pins
      // wall: automatic 1.8 mm, or as set; the hollow always keeps room for the switch body
      const wall = p.wt > 0 ? p.wt : 1.8, hole = atSw(14);
      const cavity = S.union(S.offset(houseF, -wall), atSw(15.6));
      // the base's top and bottom edges rounded or chamfered (not deeper than the wall allows)
      const hb = p.hEdge !== 'none' ? { kind: p.hEdge, a: Math.min(p.hEa, Math.max(0.2, wall - 0.4)) } : null;
      // side texture: grooves in the outer wall between the edges, in 0.4 mm layers
      const tex = p.tex !== 'none' ? wallTexture(S, outer, p.tex, Math.min(p.texD, wall - 1), p.texS) : null;
      const tz0 = (hb ? hb.a : 0) + 0.3, tz1 = 12 - (hb ? hb.a : 0) - 0.3, breaks = [1.6, 10.5];
      if (tex) { for (let z = tz0; z < tz1; z += 0.4) breaks.push(z); breaks.push(tz1); }
      const house = edgedStack(S, (z, d) => {
        let f = z < 1.6 ? S.offset(floor, -d) : S.subtract(S.offset(outer, -d), z < 10.5 ? cavity : hole);
        if (ringHole && z >= 1.6) f = S.subtract(f, ringHole);
        return tex && !d && z > tz0 && z < tz1 ? S.subtract(f, tex(z)) : f;
      }, 0, 12, hb, hb, breaks, p.foot);
      // a see-through MX switch in each hole, to check the fit (never exported)
      const mx = p.showMX && [S.extrude(atSw(14), 7, 12), S.extrude(atSw(15.6), 12, 18.6), S.extrude(S.union(atSw(4.1, 1.17), atSw(1.17, 4.1)), 18.6, 22.2)];
      return [
        part('العلبة', 'housing', cH, house, 'Housing'),
        part('الزر', 'button', cB, capGeo?.translate(bx, 0, bz), 'Button'),
        ...arts,
        mx && { ...part('سويتش MX (للعرض فقط)', 'mx', '#9aa0a6', S.merge(mx)), view: true },
      ].filter(Boolean);
    },
  },

  // «اسم على شبكة عنكبوت»: a name with a dark outline on a spider web, standing in a base.
  spiderWeb: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم', 'Name', 'Ali', 16), font('font', 'الخط', 'Font', 'titan', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
        rng('maxW', 'أقصى عرض للاسم (مم)', 'Max name width (mm)', 80, 40, 160, 5),
        rng('maxH', 'أقصى ارتفاع للحروف (مم)', 'Max letter height (mm)', 34, 15, 60),
        rng('sp', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.3, 0.01),
        rng('outline', 'عرض الإطار الداكن (مم)', 'Dark outline width (mm)', 3, 1.5, 6, 0.1)),
      tab('الشبكة', 'Web',
        rng('R', 'نصف قطر الشبكة (مم)', 'Web radius (mm)', 65, 40, 110),
        rng('sides', 'عدد الأضلاع', 'Sides', 6, 5, 12),
        rng('rings', 'عدد الحلقات', 'Rings', 3, 2, 6),
        rng('tilt', 'دوران الشبكة (°)', 'Web turn (°)', 12, -30, 30),
        rng('sag', 'تقوس الخيوط للداخل (1 = مستقيم)', 'Threads sag inward (1 = straight)', 0.72, 0.5, 1, 0.01),
        rng('thread', 'سماكة الخيط (مم)', 'Thread width (mm)', 2.8, 1.4, 4, 0.1),
        rng('webH', 'سماكة الشبكة (مم)', 'Web thickness (mm)', 6, 2, 10, 0.2)),
      tab('الطبقات والقاعدة', 'Layers & base',
        rng('dark', 'بروز الإطار الداكن فوق الشبكة (مم)', 'Dark outline above the web (mm)', 1.6, 0.6, 4, 0.2),
        rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 1, 0.4, 3, 0.2),
        chk('base', 'قاعدة بشق (قطعة منفصلة)', 'Base with a slot (separate piece)', true),
        { ...rng('bl', 'طول القاعدة (مم)', 'Base length (mm)', 110, 40, 200, 5), when: p => p.base },
        { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 12, 5, 25), when: p => p.base },
        { ...rng('bw', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 8, 40), when: p => p.base }),
      tab('الألوان', 'Colours', col('c1', 'الشبكة', 'Web', '#d7262e'), col('c2', 'الإطار', 'Outline', '#161616'), col('c3', 'الحروف', 'Letters', '#ffffff'), col('c4', 'القاعدة', 'Base', '#161616')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const name = p.name.trim();
      if (name) await S.loadFont(p.font, name);
      const R = p.R, n = p.sides, a0 = Math.PI / 2 + p.tilt * Math.PI / 180;
      const V = i => [R * Math.cos(a0 + i * 2 * Math.PI / n), R * Math.sin(a0 + i * 2 * Math.PI / n)];
      const minY = Math.min(...Array.from({ length: n }, (_, i) => V(i)[1])), q = 2 * p.sag - 1;
      const g = S.grid({ x0: -R - 4, y0: minY - 7, x1: R + 4, y1: R + 4 });
      let web = S.draw(g, c => {
        c.strokeStyle = '#fff'; c.lineWidth = p.thread; c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath();
        for (let i = 0; i < n; i++) { const [x, y] = V(i); c.moveTo(0, 0); c.lineTo(x, y); }
        for (let j = 1; j <= p.rings; j++) {
          const f = j / p.rings;
          for (let i = 0; i < n; i++) {
            const [x1, y1] = V(i), [x2, y2] = V(i + 1);
            c.moveTo(x1 * f, y1 * f); c.quadraticCurveTo((x1 + x2) / 2 * f * q, (y1 + y2) / 2 * f * q, x2 * f, y2 * f);
          }
        }
        c.stroke();
        c.fillRect(-R * 0.45, minY - 4, R * 0.9, 4 + p.thread / 2);      // flat foot for the base slot
      });
      let O = null, N = null;
      if (name) {
        const it = fit(S, name, p.font, p.maxH, p.maxW, { spacing: p.sp });
        N = S.draw(g, c => it.draw(c, 0, 0));
        O = S.offset(N, p.outline);
        web = S.subtract(web, O);
      }
      const top = p.webH + p.dark, out = [
        part('الشبكة', 'web', p.c1, S.extrude(web, 0, p.webH, p.foot), 'Web'),
        O && part('الإطار', 'outline', p.c2, S.extrude(O, 0, top, p.foot), 'Web'),
        N && part('الحروف', 'letters', p.c3, S.extrude(N, top - SEAM, top + p.relief), 'Web'),
      ];
      if (p.base) {
        const Wf = R * 0.9;
        out.push(slotStand(S, { W: Wf, H: 2 * (4 - minY) + 4, slotW: p.webH + 0.4, bx: Math.max(0, p.bl - Wf - 10), bw: p.bw, bh: p.bh, sd: Math.min(8, p.bh - 3), clr: 0.2 }, p.c4));
      }
      return out.filter(Boolean);
    },
  },

  // «ستاند NFC»: an arch plate with a pocket for an NFC sticker, a circle, a line of text and three icon buttons.
  nfcStand: {
    nameKey: 'title',
    tabs: [
      tab('الشعار', 'Logo',
        img('plateLogo', 'شعارك على اللوحة (PNG شفاف أو صورة بخلفية فاضية) — اختياري', 'Your logo on the plate (transparent PNG or plain background) — optional'),
        { ...sel('plateMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => !!p.plateLogo },
        rng('plateSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160),
        txt('title', 'نص تحت الدائرة (لو ما فيه شعار)', 'Text under the circle (when there is no logo)', 'قرّب جوالك', 24),
        font('font', 'الخط', 'Font', 'cairo', ALL_FONTS)),
      tab('دائرة القوس', 'Arch circle',
        sel('circle', 'داخل دائرة القوس', 'Inside the arch circle', 'none', [['none', 'فاضية', 'Empty'], ['img', 'شعار (صورة)', 'A logo (picture)']]),
        { ...img('logo', 'ارفع الشعار', 'Upload the logo'), when: p => p.circle === 'img' },
        { ...sel('logoMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => p.circle === 'img' && !!p.logo },
        { ...rng('logoSize', 'حجم الشعار %', 'Logo size %', 100, 30, 160), when: p => p.circle === 'img' }),
      tab('الأزرار', 'Buttons',
        sel('irot', 'اتجاه أيقونات الأزرار', 'Button icon direction', '0', [['0', '1 — الطبيعي', '1 — upright'], ['1', '2', '2'], ['2', '3', '3'], ['3', '4', '4']]),
        sel('b3', 'الزر اليسار', 'Left button', 'phone', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
        { ...img('b3Pic', 'شعار الزر اليسار', 'Left button logo'), when: p => p.b3 === 'img' },
        sel('b2', 'الزر الوسط', 'Middle button', 'chat', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
        { ...img('b2Pic', 'شعار الزر الوسط', 'Middle button logo'), when: p => p.b2 === 'img' },
        sel('b1', 'الزر اليمين', 'Right button', 'globe', [...ICONS, ['img', 'شعار (صورة)', 'A logo (picture)']]),
        { ...img('b1Pic', 'شعار الزر اليمين', 'Right button logo'), when: p => p.b1 === 'img' }),
      tab('الألوان', 'Colours', col('c1', 'اللوحة', 'Plate', '#ffffff'), col('c2', 'الكتابة والرموز', 'Text and icons', '#893044')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const W = 72, H = 112, T = 4, plateLogo = p.plateLogo && KIT_IMAGES.get('nfcStand.plateLogo');
      const title = plateLogo ? '' : p.title.trim();
      if (title) await S.loadFont(p.font, title);
      const g = S.grid({ x0: -W / 2 - 3, y0: -H / 2 - 3, x1: W / 2 + 3, y1: H / 2 + 3 });
      const plateF = S.plate(g, 'arch', 0, 0, W, H), cy = H / 2 - W / 2, cr = W * 0.32;
      let top = S.subtract(S.circle(g, 0, cy, cr), S.circle(g, 0, cy, cr - 2));
      const pic = p.circle === 'img' && p.logo && KIT_IMAGES.get('nfcStand.logo');
      if (pic) top = S.union(top, S.intersect(picField(S, g, pic, 0, cy, 2 * cr * 0.72 * p.logoSize / 100, p.logoMode), S.circle(g, 0, cy, cr - 3.5)));
      const t = title ? fit(S, title, p.font, 8, W - 14) : null;
      if (t) top = S.union(top, S.draw(g, c => t.draw(c, 0, cy - cr - 9)));
      const by = -H / 2 + 17;
      // the plate logo fills the band between the circle and the buttons
      if (plateLogo) {
        const y0 = by + 11, y1 = cy - cr - 2, w = Math.min(W - 12, (y1 - y0) * 1.6) * p.plateSize / 100;
        top = S.union(top, S.intersect(picField(S, g, plateLogo, 0, (y0 + y1) / 2, w, p.plateMode), sq(S, g, 0, (y0 + y1) / 2, W - 8, y1 - y0)));
      }
      const rot = -Number(p.irot) * Math.PI / 2;
      [-1, 0, 1].forEach((k, i) => {
        const x = -k * 22, b = p['b' + (i + 1)];
        top = S.union(top, S.subtract(S.circle(g, x, by, 9.5), S.circle(g, x, by, 8)));
        const bp = b === 'img' && p[`b${i + 1}Pic`] ? KIT_IMAGES.get(`nfcStand.b${i + 1}Pic`) : null;
        if (bp) top = S.union(top, S.intersect(picField(S, g, bp, x, by, 11.5, 'dark', 50, rot), S.circle(g, x, by, 7)));
        else if (b !== 'img') top = S.union(top, S.symbol(g, b, [[x, by]], 10, rot));
      });
      top = S.intersect(top, S.offset(plateF, -1.5));
      // the NFC sticker (up to 30 mm) goes in a 0.8 mm pocket on the back, behind the circle
      const plate = S.merge([S.extrude(S.subtract(plateF, S.circle(g, 0, cy, 15.5)), 0, 0.8, p.foot), S.extrude(plateF, 0.8 - SEAM, T)]);
      return [
        part('اللوحة', 'plate', p.c1, plate, 'Plate'),
        part('الكتابة والرموز', 'details', p.c2, S.extrude(top, T - SEAM, T + 1), 'Plate'),
        slotStand(S, { W, H, slotW: T + 0.4, bw: 30, bh: 14, sd: 9, clr: 0.2 }, p.c1),
      ].filter(Boolean);
    },
  },

  // «حرف برجلين متحركة»: a thick letter with legs (and arms) that swing on printed pegs.
  letterLegs: {
    letterKey: 'letter',
    tabs: [
      tab('الحرف', 'Letter',
        letter('letter', 'الحرف', 'Letter', 'A'), font('font', 'الخط', 'Font', 'poppins', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 100, 50, 180, 5),
        rng('sx', 'عرض الحرف', 'Letter width', 1, 0.8, 1.5, 0.05),
        rng('depth', 'السماكة (مم)', 'Depth (mm)', 20, 8, 40)),
      tab('الأرجل والأيدي', 'Legs & arms',
        rng('ls', 'حجم الأرجل', 'Leg size', 1.3, 0.8, 2.2, 0.05),
        rng('spread', 'تباعد الأرجل (مم)', 'Leg spread (mm)', 0, 0, 60),
        chk('arms', 'أيدٍ', 'Arms', true),
        { ...rng('as', 'حجم الأيدي', 'Arm size', 2.2, 1, 4, 0.1), when: p => p.arms },
        { ...rng('sh', 'ارتفاع الكتفين % من الحرف', 'Shoulder height, % of the letter', 48, 8, 60), when: p => p.arms },
        { ...rng('hd', 'بُعد الكف عن الحرف (مم)', 'Hand distance from the letter (mm)', 14, 0, 40), when: p => p.arms },
        { ...rng('turn', 'لفّة الكف (درجة)', 'Hand turn (degrees)', 0, -60, 60), when: p => p.arms },
        sel('bow', 'زينة', 'Decoration', 'tie', [['none', 'بدون', 'None'], ['tie', 'ربطة عنق في الوسط', 'Bow tie in the middle'], ['hair', 'فيونكة شعر في الأعلى', 'Hair bow on top']])),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#f1e3b5'), col('c2', 'الأرجل والمسامير', 'Legs and pegs', '#f1e3b5'), col('c3', 'الأيدي', 'Arms', '#f1e3b5'), col('c4', 'الفيونكة', 'Bow', '#a0522d')),
      PRINT_TAB,
    ],
    async build(p, S) {
      await S.loadFont(p.font, p.letter);
      const L = S.textItem(p.letter, p.font, { height: p.H, sx: p.sx }), f = p.ls * p.H / 60, a = p.as * p.H / 60;   // limbs grow with the letter
      const g = S.grid({ x0: -L.w / 2 - 30, y0: -L.h / 2 - 5, x1: L.w / 2 + 30, y1: L.h / 2 + 5 });
      const Lf = S.draw(g, c => L.draw(c, 0, 0));
      // the nearest point to (tx, ty) with at least 4.5 mm of letter around it
      const seat = (tx, ty) => {
        for (let r = 0; r < 40; r += 0.5) for (let k = 0; k < 24; k++) {
          const x = tx + r * Math.cos(k * Math.PI / 12), y = ty + r * Math.sin(k * Math.PI / 12);
          if (S.sample(Lf, x, y) >= 4.5) return [x, y];
        }
        return null;
      };
      const legs = [-1, 1].map(s => seat(s * (L.w * 0.27 + p.spread / 2), -L.h / 2 + 7)).filter(Boolean);
      const arms = p.arms ? [-1, 1].map(s => seat(s * (L.w / 2 - 6), -L.h / 2 + L.h * p.sh / 100)).filter(Boolean) : [];
      const pins = [...legs, ...arms], dep = p.depth, holeD = Math.min(8, dep - 3);
      let face = Lf;
      for (const [x, y] of pins) face = S.subtract(face, S.circle(g, x, y, 2.05));
      const out = [part('الحرف', 'letter', p.c1, S.merge([S.extrude(Lf, 0, dep - holeD, p.foot), S.extrude(face, dep - holeD - SEAM, dep)]), 'Letter')];
      if (p.bow !== 'none') {
        const [bx, by] = p.bow === 'hair' ? [0, L.h / 2 - 9] : [0, -L.h * 0.05];
        const bw = p.bow === 'hair' ? 30 : 24;
        const bow = S.draw(g, c => {
          c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - bw / 2, by + bw * 0.3); c.lineTo(bx - bw / 2, by - bw * 0.3); c.closePath(); c.fill();
          c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw / 2, by + bw * 0.3); c.lineTo(bx + bw / 2, by - bw * 0.3); c.closePath(); c.fill();
          c.beginPath(); c.arc(bx, by, bw * 0.12, 0, Math.PI * 2); c.fill();
        });
        out.push(part('الفيونكة', 'bow', p.c4, S.extrude(S.intersect(bow, S.offset(Lf, -1)), dep - SEAM, dep + 1.6), 'Letter'));
      }
      // swinging pieces, laid out below the letter: a ring round the peg, then the limb
      const PT = 4, py = -L.h / 2 - 20, step = Math.max(30, 16 * f, 14 + 4 * a + (6 + p.hd) * p.H / 100);
      const gp = S.grid({ x0: -2.5 * step, y0: py - 24 * f - 40, x1: 2.5 * step, y1: py + 8 + 3 * a });
      const piece = (x, y, limb) => S.subtract(S.union(S.circle(gp, x, y, 5), S.draw(gp, c => limb(c, x, y))), S.circle(gp, x, y, 2.35));
      const legF = legs.map((_, i) => piece((i - 1.5) * step, py, (c, x, y) => {
        c.fillRect(x - 1.6 * f, y - 16 * f, 3.2 * f, 16 * f);
        c.beginPath(); c.ellipse(x + (i ? 1 : -1) * 3 * f, y - 16 * f, 6 * f, 3 * f, 0, 0, Math.PI * 2); c.fill();
      }));
      const ay = py - 24 * f - 12;
      // arm: from the peg (about 6 mm inside the letter's edge) out to a mitten hand hd mm past the edge
      const armLen = (6 + p.hd) * p.H / 100 + 1.5 * a, turn = p.turn * Math.PI / 180;
      const armF = arms.map((_, i) => piece((i + 0.5) * step, py, (c, x, y) => {
        const s = i ? 1 : -1, hx = x + s * armLen;
        c.fillRect(Math.min(x, hx), y - 1.3, armLen, 2.6);
        c.save(); c.translate(hx, y); c.rotate(s * turn); c.scale(s, 1);
        c.beginPath(); c.ellipse(0.4 * a, 0, 1.6 * a, 1.25 * a, 0, 0, Math.PI * 2); c.fill();           // palm
        c.beginPath(); c.ellipse(-0.1 * a, 1.25 * a, 0.45 * a, 0.75 * a, -0.5, 0, Math.PI * 2); c.fill(); // thumb
        c.restore();
      }));
      const un = fs => fs.reduce((A, B) => S.union(A, B));
      if (legF.length) out.push(part('الأرجل', 'legs', p.c2, S.extrude(un(legF), 0, PT, p.foot), 'Pieces'));
      if (armF.length) out.push(part('الأيدي', 'arms', p.c3, S.extrude(un(armF), 0, PT, p.foot), 'Pieces'));
      // pegs, printed standing: head, then a shaft through the piece into the letter's hole
      const pegs = pins.map((_, i) => [(i - (pins.length - 1) / 2) * 10, ay]);
      if (pegs.length) {
        const head = un(pegs.map(([x, y]) => S.circle(gp, x, y, 3.6))), shaft = un(pegs.map(([x, y]) => S.circle(gp, x, y, 1.95)));
        out.push(part('المسامير', 'pegs', p.c2, S.merge([S.extrude(head, 0, 1.4), S.extrude(shaft, 1.4 - SEAM, 1.4 + PT + 0.4 + holeD - 0.5)]), 'Pieces'));
      }
      return out.filter(Boolean);
    },
  },

  // «اسم بحروف مكعّبة»: chunky block letters that stand in a grass-topped base.
  blockName: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم (حروف إنجليزية وأرقام)', 'Name (Latin letters and digits)', 'ALEX', 10),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 24, 15, 60),
        rng('sx', 'عرض الحروف', 'Letter width', 1.25, 1, 1.8, 0.05),
        rng('depth', 'السماكة (مم)', 'Depth (mm)', 16, 5, 30, 0.5),
        rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 1.5, 0, 3, 0.25)),
      tab('الشكل', 'Shape',
        rng('soft', 'نعومة الحواف (مم)', 'Soft edges (mm)', 0.6, 0, 2, 0.1),
        chk('cracks', 'شقوق حجرية', 'Stone cracks', true),
        chk('base', 'قاعدة عشب وتراب (قطعة منفصلة)', 'Grass-and-dirt base (separate piece)', true),
        { ...rng('seed', 'شكل حافة العشب', 'Grass edge pattern', 3, 1, 30), when: p => p.base },
        { ...rng('clr', 'خلوص شقوق القاعدة (مم)', 'Base slot clearance (mm)', 0.3, 0.1, 0.6, 0.05), when: p => p.base }),
      tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#8e8e8e'), col('c2', 'العشب', 'Grass', '#4fa845'), col('c3', 'التراب', 'Dirt', '#8b6a45')),
      PRINT_TAB,
    ],
    build(p, S) {
      const chars = [...p.name.toUpperCase()].filter(ch => PIXEL_FONT[ch]);
      if (!chars.length) return [];
      const n = chars.length, ch = p.H / 7, cw = ch * p.sx, lw = 5 * cw, total = n * lw + (n - 1) * p.gap, dep = p.depth;
      const x0 = i => -total / 2 + i * (lw + p.gap);
      const g = S.grid({ x0: -total / 2 - 2, y0: -p.H / 2 - 2, x1: total / 2 + 2, y1: p.H / 2 + 2 });
      let letters = S.draw(g, c => chars.forEach((chr, i) => PIXEL_FONT[chr].forEach((bits, r) => {
        for (let k = 0; k < 5; k++) if (bits & (16 >> k)) c.fillRect(x0(i) + k * cw - 0.12, p.H / 2 - (r + 1) * ch - 0.12, cw + 0.24, ch + 0.24);
      })));
      if (p.soft) letters = S.round(letters, p.soft);
      const geo = [];
      if (p.cracks) {
        const rnd = rand([...p.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 11));
        const cracks = S.draw(g, c => {
          c.lineWidth = 0.6; c.strokeStyle = '#fff'; c.lineCap = 'round';
          chars.forEach((_, i) => {
            for (let k = 0; k < 2; k++) {
              let x = x0(i) + rnd() * lw, y = (rnd() - 0.5) * p.H;
              c.beginPath(); c.moveTo(x, y);
              for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * cw * 1.6; y += (rnd() - 0.5) * ch * 1.6; c.lineTo(x, y); }
              c.stroke();
            }
          });
        });
        geo.push(S.extrude(letters, 0, dep - 0.7, p.foot), S.extrude(S.subtract(letters, cracks), dep - 0.7 - SEAM, dep));
      } else geo.push(S.extrude(letters, 0, dep, p.foot));
      const out = [part('الحروف', 'letters', p.c1, S.merge(geo), 'Letters')];
      if (p.base) {
        // the letters stand on their bottom edge in slots 3 mm deep
        const bl = total + 4, bw = dep + 12, by = -p.H / 2 - 12 - bw / 2;        // about as long as the name, as in the reference
        const gb = S.grid({ x0: -bl / 2 - 4, y0: by - bw / 2 - 4, x1: bl / 2 + 4, y1: by + bw / 2 + 4 });
        const dirt = S.draw(gb, c => { c.beginPath(); c.roundRect(-bl / 2, by - bw / 2, bl, bw, 5); c.fill(); });
        const rnd = rand(p.seed * 7919);
        // grass: the base outline with a jagged edge, a little proud of the dirt
        const grass = S.union(dirt, S.draw(gb, c => {
          const per = [[-bl / 2, by - bw / 2], [bl / 2, by - bw / 2], [bl / 2, by + bw / 2], [-bl / 2, by + bw / 2]];
          c.beginPath();
          per.forEach(([xa, ya], e) => {
            const [xb, yb] = per[(e + 1) % 4], len = Math.hypot(xb - xa, yb - ya), m = Math.max(2, Math.round(len / 2.5));
            const nx = (yb - ya) / len, ny = -(xb - xa) / len;          // outward normal
            for (let i = 0; i < m; i++) { const t = i / m, w = 0.3 + rnd() * 1.8; c.lineTo(xa + (xb - xa) * t + nx * w, ya + (yb - ya) * t + ny * w); }
          });
          c.closePath(); c.fill();
        }));
        const slots = S.draw(gb, c => chars.forEach((_, i) => c.fillRect(x0(i) - p.clr, by - dep / 2 - p.clr, lw + 2 * p.clr, dep + 2 * p.clr)));
        out.push(part('التراب', 'dirt', p.c3, S.merge([S.extrude(dirt, 0, 3, p.foot), S.extrude(S.subtract(dirt, slots), 3 - SEAM, 4)]), 'Base'));
        out.push(part('العشب', 'grass', p.c2, S.extrude(S.subtract(grass, slots), 4 - SEAM, 6), 'Base'));
      }
      return out.filter(Boolean);
    },
  },

  // «الاسم من جهتين»: each letter pair is the overlap of two letters extruded at right angles,
  // so one name reads from the front-left and the other from the front-right.
  twoWay: {
    nameKey: 'n1',
    tabs: [
      tab('الاسمان', 'Names',
        txt('n1', 'الاسم الأول (يُقرأ من اليسار)', 'First name (read from the left)', 'KHALID', 10),
        txt('n2', 'الاسم الثاني (يُقرأ من اليمين)', 'Second name (read from the right)', 'AIMA', 10),
        font('font', 'الخط (حروف إنجليزية وأرقام)', 'Font (Latin letters and digits)', 'archivo', ['archivo', 'russo', 'bebas', 'roboto', 'anton', 'poppins']),
        rng('H', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 30, 18, 60),
        rng('gap', 'المسافة بين الحروف (مم)', 'Gap between letters (mm)', 2.5, 0, 10, 0.5),
        sel('filler', 'ما يملأ مكان الحروف الناقصة في الاسم الأقصر', 'Fills the missing letters of the shorter name', 'heart', [['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['flower', 'وردة', 'Flower'], ['moon', 'هلال', 'Crescent'], ['dot', 'نقطة', 'Dot']])),
      tab('القاعدة والدقة', 'Base & quality',
        chk('base', 'قاعدة تجمع الحروف', 'Base joining the letters', true),
        { ...rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 2, 6, 0.5), when: p => p.base },
        sel('res', 'الدقة', 'Resolution', 'normal', [['normal', 'عادية (أسرع)', 'Normal (faster)'], ['high', 'عالية', 'High'], ['vhigh', 'عالية جدًا (أبطأ)', 'Very high (slower)']])),
      tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#1d3557'), col('c2', 'القاعدة', 'Base', '#f1faee')),
    ],
    async build(p, S) {
      const clean = s => [...s.toUpperCase()].filter(ch => /[A-Z0-9]/.test(ch)).slice(0, 10);
      const A = clean(p.n1), B = clean(p.n2);
      if (!A.length || !B.length) return [];
      await S.loadFont(p.font, A.join('') + B.join(''));
      const n = Math.max(A.length, B.length), H = p.H, dz = { normal: 0.5, high: 0.3, vhigh: 0.2 }[p.res];
      // each character (or filler) in its own field, baseline at 0, ink centred on x = 0
      const glyphField = (gl, i) => {
        if (!gl || i >= gl.items.length) {
          const s = H * 0.7, g = S.grid({ x0: -s / 2 - 1, y0: -1, x1: s / 2 + 1, y1: H }, 600, 12);
          const f = p.filler === 'dot' ? S.circle(g, 0, H * 0.35, s * 0.25) : S.symbol(g, p.filler, [[0, H * 0.4]], s);
          return { f, w: p.filler === 'dot' ? s * 0.5 : s };
        }
        const it = gl.items[i], g = S.grid({ x0: -it.w / 2 - 1, y0: -H * 0.3, x1: it.w / 2 + 1, y1: H * 1.3 }, 600, 12);
        return { f: S.draw(g, c => it.draw(c, 0, it.base)), w: it.w };
      };
      const ga = glyphs(S, A, p.font, H), gb = glyphs(S, B, p.font, H);
      const pairs = Array.from({ length: n }, (_, i) => [glyphField(ga, i), glyphField(gb, i)]);
      const cs = [0];
      for (let i = 1; i < n; i++) cs.push(cs[i - 1] + (Math.max(pairs[i - 1][0].w, pairs[i - 1][1].w) + Math.max(pairs[i][0].w, pairs[i][1].w)) / 2 + p.gap);
      const mid = cs[n - 1] / 2, z0 = p.base ? p.bt : 0, boxes = [];
      pairs.forEach(([a, b], i) => {
        const c = cs[i] - mid;
        for (let z = 0; z < H * 1.3; z += dz) {
          const ra = S.runs(a.f, z + dz / 2), rb = S.runs(b.f, z + dz / 2);
          for (const [x0, x1] of ra) for (const [y0, y1] of rb) boxes.push(S.boxGeo(c + x0, c + x1, c + y0, c + y1, Math.max(z0 ? z0 - SEAM : 0, z0 + z - SEAM), z0 + z + dz + SEAM));
        }
      });
      if (!boxes.length) return [];
      const out = [part('الحروف', 'letters', p.c1, S.merge(boxes))];
      if (p.base) {
        // a rounded strip along the diagonal, under every pair
        const r = Math.max(...pairs.map(([a, b]) => (a.w + b.w) / (2 * Math.SQRT2))) + 4, s0 = (cs[0] - mid) * Math.SQRT2 - r, s1 = (cs[n - 1] - mid) * Math.SQRT2 + r;
        const e = Math.max(Math.abs(s0), Math.abs(s1)) + r;
        const g = S.grid({ x0: -e, y0: -e, x1: e, y1: e });
        const base = S.draw(g, c => { c.rotate(Math.PI / 4); c.beginPath(); c.roundRect(s0, -r, s1 - s0, 2 * r, Math.min(6, r)); c.fill(); });
        out.push(part('القاعدة', 'base', p.c2, S.extrude(base, 0, p.bt)));
      }
      // the pairs stand along the diagonal; turned 45° the piece lies lengthwise, as in the reference
      for (const o of out) o.geometry.rotateZ(-Math.PI / 4);
      return out;
    },
  },

  // «صمّم مزهريتك»: a turned vase with a pattern on its surface; hollow, or solid for spiral-vase printing.
  vase: {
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
  },

  // «حرفين وقلب»: two or three thick letters with a heart outline pressed into a pocket on their face.
  twoLetters: {
    nameKey: 'letters',
    tabs: [
      tab('الحروف', 'Letters',
        txt('letters', 'الحروف (2 أو 3)', 'Letters (2 or 3)', 'JR', 3),
        font('font', 'الخط', 'Font', 'archivo', ['archivo', 'poppins', 'playfair', 'roboto', 'russo', 'cairo', 'reemkufi', 'lalezar']),
        rng('H', 'الارتفاع (مم)', 'Height (mm)', 100, 50, 180, 5),
        rng('depth', 'السماكة (مم)', 'Depth (mm)', 14, 6, 30),
        rng('gap', 'المسافة بين الحروف (سالب = تداخل) (مم)', 'Gap between letters, negative overlaps (mm)', -4, -20, 15)),
      tab('القلب', 'Heart',
        rng('hw', 'عرض القلب % من الحروف', 'Heart width, % of the letters', 70, 60, 160),
        rng('hh', 'نسبة ارتفاع القلب', 'Heart height factor', 0.95, 0.85, 1.4, 0.05),
        rng('raise', 'رفع القلب (مم)', 'Raise the heart (mm)', 6, -20, 80),
        sel('hs', 'أسلوب الخط', 'Line style', 'brush', [['brush', 'فرشاة: سميك ورفيع', 'Brush: thick and thin'], ['hand', 'مرسوم باليد', 'Hand-drawn'], ['classic', 'كلاسيكي', 'Classic']]),
        rng('line', 'سماكة الخط (مم)', 'Line width (mm)', 6, 3, 14, 0.5),
        rng('tilt', 'ميلان (°)', 'Tilt (°)', 0, -25, 25)),
      tab('التجويف والتركيب', 'Pocket & fit',
        rng('ht', 'سماكة القلب (مم)', 'Heart thickness (mm)', 4, 2, 8, 0.5),
        rng('pocket', 'عمق التجويف (مم)', 'Pocket depth (mm)', 2, 0.5, 5, 0.1),
        rng('fitGap', 'خلوص التركيب (مم)', 'Fit gap (mm)', 0.25, 0, 0.6, 0.05)),
      tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#f4f1ea'), col('c2', 'القلب', 'Heart', '#c8102e')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const chars = [...p.letters].filter(ch => ch.trim()).slice(0, 3);
      if (!chars.length) return [];
      await S.loadFont(p.font, chars.join(''));
      const gl = glyphs(S, chars, p.font, p.H), total = gl.items.reduce((s, it) => s + it.w, 0) + p.gap * (chars.length - 1);
      const Wh = total * p.hw / 100, hx = 16, hy = 15;
      const e = Math.max(total, Wh) / 2 + p.line + 4;
      const g = S.grid({ x0: -e, y0: -p.H * 0.75 - 4, x1: e, y1: p.H * 0.75 + Math.max(0, p.raise) + Wh / 2 });
      let x = -total / 2;
      const Lf = S.draw(g, c => gl.items.forEach(it => { it.draw(c, x + it.w / 2, -gl.base + it.base); x += it.w + p.gap; }));
      const sx = (Wh - p.line) / (2 * hx), sy = sx * p.hh, rnd = rand(5), wob = Array.from({ length: 6 }, () => rnd() * 2 * Math.PI);
      const heart = S.draw(g, c => {
        c.translate(0, p.raise); c.rotate(-p.tilt * Math.PI / 180);
        for (let i = 0; i < 720; i++) {
          const t = i / 720 * 2 * Math.PI, st = Math.sin(t);
          let px = sx * 16 * st ** 3, py = sy * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 * hy;
          let w = p.line / 2;
          if (p.hs === 'brush') w *= 0.45 + 0.8 * Math.abs(Math.sin(t + 0.6));
          if (p.hs === 'hand') { px += Math.sin(5 * t + wob[0]) * 0.8 + Math.sin(11 * t + wob[1]) * 0.4; py += Math.sin(7 * t + wob[2]) * 0.8; }
          c.beginPath(); c.arc(px, py, w, 0, Math.PI * 2); c.fill();
        }
      });
      const dep = p.depth;
      const letters = S.merge([S.extrude(Lf, 0, dep - p.pocket, p.foot), S.extrude(S.subtract(Lf, S.offset(heart, p.fitGap)), dep - p.pocket - SEAM, dep)]);
      return [
        part('الحروف', 'letters', p.c1, letters, 'Letters'),
        part('القلب', 'heart', p.c2, S.extrude(heart, 0, p.ht, p.foot)?.translate(2 * e + 10, 0, 0), 'Heart'),
      ].filter(Boolean);
    },
  },

  // «صينية اسبرسو»: a tray with a rim, a shallow seat for each cup, optional writing and logo.
  espressoTray: {
    nameKey: 'text',
    tabs: [
      tab('المقاس', 'Size',
        sel('shape', 'شكل الصينية', 'Tray shape', 'rect', [['rect', 'مستطيل (زوايا مستديرة حسب الاستدارة)', 'Rectangle (corners rounded by the radius)'], ['pill', 'كبسولة (نصف دائرة في الطرفين)', 'Capsule (half circles at the ends)'], ['oval', 'بيضاوي', 'Oval'], ['cut', 'زوايا مقطوعة', 'Cut corners'], ['scoop', 'زوايا مقعّرة', 'Scooped corners']]),
        chk('auto', 'مقاس تلقائي حسب عدد الفناجين', 'Size from the number of cups', false),
        { ...rng('L', 'الطول (مم)', 'Length (mm)', 230, 100, 350), when: p => !p.auto },
        { ...rng('Wd', 'العرض (مم)', 'Width (mm)', 150, 60, 250), when: p => !p.auto },
        rng('cups', 'عدد الفناجين', 'Cups', 4, 1, 12), rng('perRow', 'عدد الفناجين في الصف', 'Cups per row', 2, 1, 6),
        rng('cupD', 'قطر الفنجان أو صحنه (مم)', 'Cup or saucer diameter (mm)', 62, 40, 120), rng('gap', 'المسافة بين الفناجين (مم)', 'Gap between cups (mm)', 8, 4, 20),
        rng('rad', 'استدارة / قطع الزوايا (مم)', 'Corner rounding / cut (mm)', 8, 0, 30)),
      tab('الحافة والسماكة', 'Rim & thickness',
        rng('rimH', 'ارتفاع الحافة (مم)', 'Rim height (mm)', 10, 4, 25), rng('base', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 2, 6, 0.5), rng('rimW', 'سماكة الحافة (مم)', 'Rim wall (mm)', 2.4, 1.6, 5, 0.2)),
      tab('الكتابة', 'Writing',
        txt('text', 'الاسم أو العبارة (اختياري)', 'Name or phrase (optional)', '', 30),
        font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'baloobh', 'luckiest', 'ruqaa', 'titan', 'fredoka']),
        sel('mode', 'نوع الكتابة', 'Writing type', 'raised', [['raised', 'بارزة', 'Raised'], ['filled', 'محفورة ومعبّأة بلون', 'Engraved and filled with a colour'], ['engraved', 'محفورة (فاضية)', 'Engraved (empty)']]),
        rng('tsize', 'حجم الكتابة (مم)', 'Writing size (mm)', 12, 6, 40), rng('trot', 'دوران الكتابة (درجة)', 'Writing rotation (degrees)', 0, -180, 180, 5),
        rng('tx', 'مكان الكتابة يمين/يسار (مم)', 'Writing position right/left (mm)', 0, -160, 160, 0.5), rng('ty', 'مكان الكتابة فوق/تحت (مم)', 'Writing position up/down (mm)', 0, -120, 120, 0.5),
        { ...rng('relief', 'بروز الكتابة (مم)', 'Writing height (mm)', 1.2, 0.6, 2.5, 0.1), when: p => p.mode === 'raised' },
        { ...rng('edep', 'عمق الحفر (مم)', 'Engrave depth (mm)', 1.4, 0.4, 2.4, 0.2), when: p => p.mode !== 'raised' }),
      tab('شعارك', 'Your logo',
        chk('useLogo', 'حط شعار على الصينية', 'Put a logo on the tray', false),
        { ...img('logo', 'ارفع شعارك (PNG شفاف أو صورة بخلفية سادة)', 'Upload your logo (transparent PNG or a plain background)'), when: p => p.useLogo },
        { ...sel('logoMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => p.useLogo && !!p.logo },
        { ...chk('keepBg', 'لا تشيل الخلفية (خلّها جزء من الشعار)', "Keep the background (it becomes part of the logo)", false), when: p => p.useLogo && !!p.logo },
        { ...rng('lsize', 'حجم الشعار (مم)', 'Logo size (mm)', 40, 14, 120), when: p => p.useLogo && !!p.logo },
        { ...rng('lx', 'مكانه يمين/يسار (مم)', 'Its position right/left (mm)', 0, -160, 160, 0.5), when: p => p.useLogo && !!p.logo },
        { ...rng('ly', 'مكانه فوق/تحت (مم)', 'Its position up/down (mm)', 0, -120, 120, 0.5), when: p => p.useLogo && !!p.logo }),
      tab('الألوان', 'Colours', col('c1', 'الصينية', 'Tray', '#8c8576'), col('c2', 'الكتابة والشعار', 'Writing and logo', '#c9a24a')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const rows = Math.ceil(p.cups / p.perRow), per = Math.min(p.perRow, p.cups), d = p.cupD, gp = p.gap;
      const L = p.auto ? per * d + (per - 1) * gp + 2 * (gp + p.rimW) : p.L, W = p.auto ? rows * d + (rows - 1) * gp + 2 * (gp + p.rimW) : p.Wd;
      const g = S.grid({ x0: -L / 2 - 2, y0: -W / 2 - 2, x1: L / 2 + 2, y1: W / 2 + 2 });
      const r = Math.min(p.rad, W / 2, L / 2), k = Math.max(r, 8);
      const B = S.draw(g, c => {
        c.beginPath();
        if (p.shape === 'pill') c.roundRect(-L / 2, -W / 2, L, W, W / 2);
        else if (p.shape === 'oval') c.ellipse(0, 0, L / 2, W / 2, 0, 0, Math.PI * 2);
        else if (p.shape === 'cut') [[-L / 2 + k, -W / 2], [L / 2 - k, -W / 2], [L / 2, -W / 2 + k], [L / 2, W / 2 - k], [L / 2 - k, W / 2], [-L / 2 + k, W / 2], [-L / 2, W / 2 - k], [-L / 2, -W / 2 + k]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        else c.roundRect(-L / 2, -W / 2, L, W, p.shape === 'scoop' ? 0 : r);
        c.fill();
        if (p.shape === 'scoop') { c.globalCompositeOperation = 'destination-out'; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { c.beginPath(); c.arc(sx * L / 2, sy * W / 2, k, 0, Math.PI * 2); c.fill(); }); }
      });
      const inner = S.offset(B, -p.rimW - 1);
      const seats = S.intersect(S.draw(g, c => {
        for (let i = 0; i < p.cups; i++) {
          const row = Math.floor(i / per), inRow = row === rows - 1 ? p.cups - row * per : per, ci = i - row * per;
          c.beginPath(); c.arc((ci - (inRow - 1) / 2) * (d + gp), ((rows - 1) / 2 - row) * (d + gp), d / 2, 0, Math.PI * 2); c.fill();
        }
      }), inner);
      const text = p.text.trim();
      if (text) await S.loadFont(p.font, text);
      const it = text ? fit(S, text, p.font, p.tsize, L - 2 * p.rimW - 6, { rot: p.trot }) : null;
      const T = it ? S.intersect(S.draw(g, c => it.draw(c, p.tx, p.ty)), inner) : null;
      const pic = p.useLogo && p.logo && KIT_IMAGES.get('espressoTray.logo');
      let logo = pic ? picField(S, g, pic, p.lx, p.ly, p.lsize, p.logoMode) : null;
      // keeping the background: the whole picture is a raised tile, and its traced parts are cut through it
      if (logo && p.keepBg) {
        const lh = p.lsize * pic.height / pic.width;
        logo = S.subtract(S.draw(g, c => { c.beginPath(); c.roundRect(p.lx - p.lsize / 2, p.ly - lh / 2, p.lsize, lh, 2); c.fill(); }), logo);
      }
      if (logo) logo = S.intersect(logo, inner);
      const engr = T && p.mode !== 'raised' ? Math.min(p.edep, p.base - 0.8) : 0;
      // the base in layers: cup seats are 1 mm deep, engraved writing `engr` deep
      const cuts = [[1, seats], [engr, T]].filter(([dd, f]) => dd > 0 && f);
      const levels = [...new Set(cuts.map(([dd]) => p.base - dd))].sort((a, b) => a - b).concat([p.base]);
      let prev = 0;
      const geo = levels.map((zt, i) => {
        const gone = cuts.filter(([dd]) => p.base - dd <= prev + 1e-6).map(([, f]) => f);
        const f = gone.length ? S.subtract(B, gone.reduce((a, b) => S.union(a, b))) : B;
        const e = S.extrude(f, i ? prev - SEAM : 0, zt, i ? 0 : p.foot); prev = zt; return e;
      });
      geo.push(S.extrude(S.subtract(B, S.offset(B, -p.rimW)), p.base - SEAM, p.base + p.rimH));
      const deco = [];
      if (T && p.mode === 'raised') deco.push(S.extrude(T, p.base - SEAM, p.base + p.relief));
      if (T && p.mode === 'filled') deco.push(S.extrude(T, p.base - engr, p.base));
      if (logo) deco.push(S.extrude(logo, p.base - SEAM, p.base + p.relief));
      return [
        part('الصينية', 'tray', p.c1, S.merge(geo)),
        deco.length && part('الكتابة والشعار', 'deco', p.c2, S.merge(deco)),
      ].filter(Boolean);
    },
  },

  // «علبة حلاوة»: a box shaped like a wrapped sweet, a lid that sits in it, and a name tag.
  sweetBox: {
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
        sel('place', 'مكان الاسم', 'Where the name goes', 'side', [['tag', 'ميدالية اسم تنربط بحبل', 'A name tag tied on with a string'], ['side', 'اسم بنفس الأسلوب ينلصق على جنب الحلاوة', 'A name in the same style, stuck on the side of the sweet'], ['none', 'بدون', 'None']]),
        { ...txt('name', 'الاسم', 'Name', 'غيث', 20), when: p => p.place !== 'none' },
        { ...rng('tagW', 'عرض ميدالية الاسم (مم)', 'Name tag width (mm)', 120, 60, 180), when: p => p.place !== 'none' },
        { ...font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'reemkufi', 'kufi9', 'ruqaa', 'cairo', 'changa', 'amiri', 'katibeh', 'rakkas', 'marhey', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'kufam', 'baloobh', 'mada']), when: p => p.place !== 'none' }),
      tab('الألوان', 'Colours', col('c3', 'البطاقة', 'Tag', '#ffffff'), col('c2', 'الاسم والغطاء', 'Name and lid', '#f2c200'), col('c1', 'العلبة', 'Box', '#e0284f')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const { L, Wd, H, wall } = p, ext = L / 2 + p.endR + p.wrinkle + 2, ey = Wd / 2 + p.wrinkle + 2;
      const g = S.grid({ x0: -ext, y0: -ey, x1: ext, y1: ey });
      const rnd = rand(p.seed * 977);
      const shape = S.draw(g, c => {
        c.beginPath(); c.roundRect(-L / 2, -Wd / 2, L, Wd, Math.min(L, Wd) * 0.22); c.fill();
        for (const s of [-1, 1]) {
          const teeth = 7, x0 = s * L * 0.44, x1 = s * (L / 2 + p.endR), h0 = Wd * 0.13, h1 = Wd * 0.42;
          c.beginPath(); c.moveTo(x0, -h0);
          c.quadraticCurveTo(s * (L / 2 + p.endR * 0.2), -h0 * 0.8, x1, -h1);
          for (let i = 1; i <= teeth * 2; i++) { const y = -h1 + 2 * h1 * i / (teeth * 2); c.lineTo(x1 - s * (i % 2 ? p.wrinkle * (0.6 + rnd() * 0.8) : 0), y); }
          c.quadraticCurveTo(s * (L / 2 + p.endR * 0.2), h0 * 0.8, x0, h0); c.closePath(); c.fill();
        }
      });
      const ringF = S.subtract(shape, S.offset(shape, -wall));
      const boxGeo = [S.extrude(shape, 0, wall, p.foot), S.extrude(ringF, wall - SEAM, H - p.wave)];
      // the top edge rises and falls round the box: 12 waves, built in thin steps
      if (p.wave > 0) {
        const steps = Math.max(2, Math.round(p.wave / 0.25)), dz = p.wave / steps, waves = 12;
        for (let i = 0; i < steps; i++) {
          const need = (i + 0.5) / steps;          // where the wave is at least this high
          const mask = S.draw(g, c => {
            for (let j = 0; j < 360; j++) {
              const a0 = j * Math.PI / 180, a1 = (j + 1) * Math.PI / 180;
              if (0.5 + 0.5 * Math.cos(waves * (a0 + a1) / 2) < need) continue;
              c.beginPath(); c.moveTo(0, 0); c.lineTo(3 * ext * Math.cos(a0), 3 * ext * Math.sin(a0)); c.lineTo(3 * ext * Math.cos(a1), 3 * ext * Math.sin(a1)); c.closePath(); c.fill();
            }
          });
          boxGeo.push(S.extrude(S.intersect(ringF, mask), H - p.wave + i * dz - SEAM, H - p.wave + (i + 1) * dz));
        }
      }
      const box = S.merge(boxGeo);
      const lipOut = S.offset(shape, -wall - 0.3);
      const lid = S.merge([S.extrude(shape, 0, 2, p.foot), S.extrude(S.subtract(lipOut, S.offset(lipOut, -1.2)), 2 - SEAM, 6)]);
      const out = [part('العلبة', 'box', p.c1, box, 'Box'), part('الغطاء', 'lid', p.c2, lid?.translate(0, -2 * ey - 6, 0), 'Lid')];
      const name = p.name.trim();
      if (p.place !== 'none' && name) {
        await S.loadFont(p.font, name);
        const hole = p.place === 'tag', it = fit(S, name, p.font, hole ? 30 : 36, p.tagW - (hole ? 22 : 10));
        const tw = it.w + 12 + (hole ? 10 : 0), th = it.h + 10;
        const gt = S.grid({ x0: -tw / 2 - 2, y0: -th / 2 - 2, x1: tw / 2 + 2, y1: th / 2 + 2 });
        // a tag is a rounded card with a string hole; the side piece follows the letters, like a sticker
        let tagF = hole ? S.draw(gt, c => { c.beginPath(); c.roundRect(-tw / 2, -th / 2, tw, th, 5); c.fill(); })
          : S.round(S.offset(S.draw(gt, c => it.draw(c, 0, 0)), 3.5), 1.5);
        if (hole) tagF = S.subtract(tagF, S.circle(gt, -tw / 2 + 6, 0, 2.2));
        const tx = hole ? 5 : 0, dy = -4 * ey - 12 - th / 2;
        out.push(part(hole ? 'البطاقة' : 'خلفية الاسم', 'tag', hole ? p.c3 : p.c2, S.extrude(tagF, 0, 2, p.foot)?.translate(0, dy, 0), 'Tag'));
        out.push(part('الاسم', 'tagname', hole ? p.c2 : p.c3, S.extrude(S.draw(gt, c => it.draw(c, tx, 0)), 2 - SEAM, 3)?.translate(0, dy, 0), 'Tag'));
      }
      return out.filter(Boolean);
    },
  },

  // «تقويم رمضان»: an arched frame with an Eid phrase inside; 30 thin numbered slices stack in it,
  // one taken out each day. The file holds the frame and the slice of the day shown.
  ramadan: {
    tabs: [
      tab('اللوحة', 'Plaque',
        sel('slices', 'الشرائح في الملف', 'Slices in the file', 'all', [['all', 'كل الثلاثين', 'All 30'], ['one', 'شريحة واحدة', 'One slice']]),
        { ...rng('day', 'رقم الشريحة (يوم من رمضان) — أو شوف اللوحة في اليوم', 'Slice number (day of Ramadan)', 30, 1, 30), when: p => p.slices === 'one' },
        sel('phrase', 'عبارة العيد', 'Eid phrase', 'ruqaa', [['ruqaa', 'عيد مبارك — خط رقعة', 'Eid Mubarak — Ruqaa'], ['reemkufi', 'عيد مبارك — خط كوفي', 'Eid Mubarak — Kufi'], ['amiri', 'عيد مبارك — خط نسخ', 'Eid Mubarak — Naskh'], ['english', 'بالإنجليزي', 'In English']]),
        { ...txt('w1', 'الكلمة الأولى', 'First word', 'Eid', 12), when: p => p.phrase === 'english' },
        { ...txt('w2', 'الكلمة الثانية', 'Second word', 'Mubarak', 12), when: p => p.phrase === 'english' },
        { ...font('font', 'الخط', 'Font', 'kaushan', ['kaushan', 'dancing', 'greatvibes', 'yellowtail', 'lobster', 'lalezar', 'reemkufi', 'kufi9', 'ruqaa', 'cairo', 'changa', 'amiri', 'katibeh', 'rakkas', 'marhey']), when: p => p.phrase === 'english' },
        sel('palette', 'الألوان', 'Colours', 'sunset', [['sunset', 'غروب برتقالي وبنفسجي', 'Orange and purple sunset'], ['night', 'ليل أزرق وذهبي', 'Blue and gold night']])),
      tab('المقاس', 'Size',
        rng('W', 'عرض الشريحة (مم)', 'Slice width (mm)', 134, 110, 150),
        rng('t', 'سماكة الشريحة (مم)', 'Slice thickness (mm)', 1, 1, 1.6, 0.1),
        rng('nd', 'عمق الرقم (مم، تبقى تحته 0.4 مم على الأقل)', 'Number depth (mm, at least 0.4 mm stays under it)', 1, 0.3, 1.2, 0.1),
        chk('window', 'نافذة على شكل قوس مدبب محفورة في الشريحة', 'Pointed-arch window engraved on the slice', true),
        chk('twoTone', 'الرقم بلون ثانٍ (الطبقة السفلية بلون الإطار)', 'Number in a second colour (lower layer in the frame colour)', true)),
      tab('الألوان', 'Colours', col('c1', 'الإطار', 'Frame', '#b3122e')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const [, cPhrase, cSlice] = EID_PALETTES[p.palette], cFrame = p.c1, W = p.W, H = W * 1.3, rim = 3.4, back = 2.4;
      const eng = p.phrase === 'english', lines = eng ? [p.w1, p.w2].map(x => x.trim()).filter(Boolean) : ['عيد مبارك'], pf = eng ? p.font : p.phrase;
      await Promise.all([S.loadFont(pf, lines.join('') || 'A'), S.loadFont('cairo', '٠١٢٣٤٥٦٧٨٩')]);
      const g = S.grid({ x0: -W / 2 - rim - 2, y0: -H / 2 - rim - 2, x1: W / 2 + rim + 2, y1: H / 2 + rim + 2 });
      // Gap round each slice: 0.3 mm for 1 mm slices, growing 0.5 mm per extra mm of thickness (0.5 mm at 1.4),
      // because thicker slices of a stack of 30 slide in and out less freely.
      const clr = 0.3 + 0.5 * (p.t - 1);
      const outer = S.draw(g, c => pointedArch(c, W + 2 * rim + 2 * clr, H + 2 * rim + 2 * clr));
      const pocket = S.draw(g, c => pointedArch(c, W + 2 * clr, H + 2 * clr));
      const its = lines.map(l => fit(S, l, pf, H * (eng ? 0.14 : 0.2), W * 0.8));
      const ys = stack(its, 6, -H * 0.05);
      const phrase = S.draw(g, c => its.forEach((it, i) => it?.draw(c, 0, ys[i])));
      const wallTop = back + 30 * (p.t + 0.03) + 0.6;               // room for slices printed a little thick
      const frame = S.merge([S.extrude(outer, 0, back, p.foot), S.extrude(S.subtract(outer, pocket), back - SEAM, wallTop)]);
      // a slice: the day's number engraved half way, and the arch window engraved above it.
      // The lower half and the window are the same on every slice, so they are made once. Slices get
      // their own grid at about 0.3 mm, which keeps 30 of them quick to build.
      const gs = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - 2, x1: W / 2 + 2, y1: H / 2 + 2 }, 600);
      const slice = S.draw(gs, c => pointedArch(c, W, H));
      const zc = Math.max(0.4, p.t - p.nd);                          // where the engraving's floor is
      const lower = S.extrude(slice, 0, zc, p.foot);
      const win = p.window && S.subtract(S.draw(gs, c => pointedArch(c, W * 0.42, H * 0.36, H * 0.2)), S.draw(gs, c => pointedArch(c, W * 0.42 - 3, H * 0.36 - 3, H * 0.2 - 0.3)));
      const days = p.slices === 'one' ? [p.day] : Array.from({ length: 30 }, (_, i) => i + 1);
      const cols = days.length > 1 ? 6 : 1, x0 = W / 2 + rim + 10 + W / 2, rows = Math.ceil(days.length / cols);
      const slices = [];
      for (const [i, d] of days.entries()) {
        if (i) await new Promise(r => setTimeout(r));            // let the page respond between slices
        const num = fit(S, String(d).replace(/\d/g, x => '٠١٢٣٤٥٦٧٨٩'[x]), 'cairo', H * 0.24, W * 0.6);
        const mark = S.draw(gs, c => num.draw(c, 0, -H * 0.18));
        const upper = S.extrude(S.subtract(slice, win ? S.union(mark, win) : mark), zc - SEAM, p.t);
        // laid out in rows of six beside the frame, day 1 at the top left
        const at = g2 => g2?.translate(x0 + (i % cols) * (W + 8), ((rows - 1) / 2 - Math.floor(i / cols)) * (H + 8), 0);
        const name = `الشريحة ${d}`, file = `slice-${String(d).padStart(2, '0')}`;
        if (p.twoTone) {
          // two layers of one object: the lower one, in the frame colour, shows through the engraving
          slices.push(part(`${name} — الرقم`, `${file}-number`, cFrame, at(lower.clone()), `Slice ${d}`),
            part(name, file, cSlice, at(upper), `Slice ${d}`));
        } else slices.push(part(name, file, cSlice, at(S.merge([lower.clone(), upper])), `Slice ${d}`));
      }
      lower.dispose();
      return [
        part('الإطار', 'frame', cFrame, frame, 'Frame'),
        part('عبارة العيد', 'phrase', cPhrase, S.extrude(phrase, back - SEAM, back + 1.2), 'Frame'),
        ...slices,
      ].filter(Boolean);
    },
  },

  // «ميدالية مفصّلية»: letter tiles joined by hinges that print already assembled (print in place).
  hingeName: {
    nameKey: 'name',
    tabs: [
      tab('الاسم', 'Name',
        txt('name', 'الاسم (حروف إنجليزية أو أرقام، حتى 8)', 'Name (Latin letters or digits, up to 8)', 'SANAD', 8),
        font('font', 'الخط', 'Font', 'luckiest', ['luckiest', 'titan', 'chewy', 'lilita', 'bangers', 'fredoka']),
        rng('h', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 14.8, 12, 22, 0.2),
        chk('ring', 'حلقة مفاتيح', 'Keyring loop', true)),
      tab('الألوان', 'Colours', col('c1', 'وجه الحروف', 'Letter faces', '#f4f4f4'), col('c2', 'جسم الحروف', 'Letter bodies', '#d9442b')),
    ],
    // As in the reference: each letter a solid piece 10 mm thick (its body in one colour, its top in the
    // other), the letters a little apart, joined low down by a thin strip that bends between them.
    async build(p, S) {
      const chars = [...p.name.toUpperCase()].filter(ch => /[A-Z0-9]/.test(ch)).slice(0, 8);
      if (!chars.length) return [];
      await S.loadFont(p.font, chars.join(''));
      const T = 10, top = 1, gap = 1.2, strip = { w: 1, h: 3 };
      const gl = glyphs(S, chars, p.font, p.h), xs = [];
      let x = 0;
      for (const it of gl.items) { xs.push(x + it.w / 2); x += it.w + gap; }
      const shift = (x - gap) / 2, cx = xs.map(v => v - shift), x0 = -shift, x1 = x - gap - shift;
      const ys = -gl.base - p.h / 2 + p.h * 0.3, rr = 5, rx = x0 - rr + 1.5;
      const g = S.grid({ x0: (p.ring ? rx - rr : x0) - 3, y0: -p.h, x1: x1 + 3, y1: p.h });
      let faces = S.draw(g, c => gl.items.forEach((it, i) => it.draw(c, cx[i], -gl.base + it.base)));
      if (p.ring) faces = S.subtract(S.union(faces, S.circle(g, rx, ys + 2, rr)), S.circle(g, rx, ys + 2, 2.3));
      const band = S.draw(g, c => c.fillRect(p.ring ? rx : cx[0], ys - strip.w / 2, (p.ring ? cx.at(-1) - rx : cx.at(-1) - cx[0]), strip.w));
      return [
        part('جسم الحروف', 'bodies', p.c2, S.merge([S.extrude(faces, 0, T - top, p.foot ?? 0), S.extrude(S.subtract(band, faces), 0, strip.h)])),
        part('وجه الحروف', 'faces', p.c1, S.extrude(faces, T - top - SEAM, T)),
      ];
    },
  },
};

// ---------- the kits ----------
// «حرف واسم»: pattern kinds (the last two cover the whole letter) and the four templates.
const INLAY_PATTERNS = [['dm', 'معينات', 'Diamonds'], ['zz', 'متعرّج', 'Zigzag'], ['dt', 'نقاط', 'Dots'], ['ln', 'خطوط', 'Lines'],
  ['sadu', 'سدو سعودي (يغطي الحرف كله)', 'Saudi Sadu (covers the whole letter)'], ['najdi', 'مثلثات نجدية (يغطي الحرف كله)', 'Najdi triangles (cover the whole letter)']];
const INLAY_ALL = ['sadu', 'najdi'];
// The reference names these four; what each one sets is this copy's own choice.
const INLAY_TEMPLATES = [
  ['lux', 'عربي فاخر', 'Arabic luxury', { lfont: 'rakkas', nfont: 'ruqaa', pat: true, ptype: 'sadu', psize: 100, frame: true, rim: true, moon: true, palm: false, c1: '#1b2a41', c2: '#e0b84c', c3: '#f7f3e8' }],
  ['baby', 'مولود', 'Newborn', { lfont: 'pacifico', nfont: 'lalezar', pat: true, ptype: 'dt', prows: 2, ppos: 72, frame: true, rim: false, moon: false, palm: false, c1: '#f2b8c6', c2: '#ffffff', c3: '#f7f3e8' }],
  ['gift', 'هدية', 'Gift', { lfont: 'abril', nfont: 'reemkufi', pat: true, ptype: 'dm', prows: 1, ppos: 72, frame: true, rim: true, moon: false, palm: false, c1: '#8a1538', c2: '#e0b84c', c3: '#ffffff' }],
  ['mukhazzam', 'مخزم', 'Mukhazzam', { lfont: 'rakkas', nfont: 'amiri', pat: true, ptype: 'najdi', psize: 90, frame: true, rim: false, moon: true, palm: true, c1: '#3d2b1f', c2: '#c9a24a', c3: '#f7f3e8' }],
];
// Draws a pattern between x0..x1 and y0..y1 (mm, y up), motif size m, line width `line`.
function inlayPattern(c, kind, x0, x1, y0, y1, m, line) {
  c.lineWidth = line; c.strokeStyle = '#fff'; c.lineJoin = 'round';
  // dots: a staggered field of them, 0.75 motif apart
  if (kind === 'dt') {
    const st = m * 0.75; c.beginPath();
    for (let y = y0 + st / 2, j = 0; y < y1; y += st, j++) for (let x = x0 + (j % 2) * st / 2; x <= x1; x += st) { c.moveTo(x + m * 0.22, y); c.arc(x, y, m * 0.22, 0, Math.PI * 2); }
    c.fill(); return;
  }
  const rows = Math.max(1, Math.round((y1 - y0) / m)), rh = (y1 - y0) / rows;
  for (let r = 0; r < rows; r++) {
    const ya = y0 + r * rh, yb = ya + rh, ym = (ya + yb) / 2;
    c.beginPath();
    if (kind === 'ln') { c.moveTo(x0, ym); c.lineTo(x1, ym); }
    if (kind === 'zz') { for (let x = x0, i = 0; x <= x1 + m; x += m / 2, i++) (i ? c.lineTo(x, i % 2 ? yb - line : ya + line) : c.moveTo(x, ya + line)); }
    if (kind === 'dm' || kind === 'sadu') {
      for (let x = x0; x <= x1; x += m) { c.moveTo(x, ym + rh / 2 - line / 2); c.lineTo(x + m / 2, ym); c.lineTo(x, ym - rh / 2 + line / 2); c.lineTo(x - m / 2, ym); c.closePath(); }
      if (kind === 'sadu') { c.stroke(); c.beginPath(); for (let x = x0 + m / 2; x <= x1; x += m) { c.moveTo(x + m * 0.12, ya); c.arc(x, ya, m * 0.12, 0, Math.PI * 2); } c.fill(); continue; }
    }
    if (kind === 'najdi') { for (let x = x0 + (r % 2) * m / 2; x <= x1; x += m) { c.moveTo(x - m * 0.4, ya + line); c.lineTo(x + m * 0.4, ya + line); c.lineTo(x, yb - line); c.closePath(); } c.fill(); continue; }
    c.stroke();
  }
}

export const KITS = {
  // «حرف واسم»: a big letter that stands up, the name set into a pocket across its face (printed beside it,
  // or in place), raised decorations on the face: an inner frame, a band of patterns, a crescent, a palm.
  letterInlay: {
    nameKey: 'name',
    letterKey: 'letter',
    tabs: [
      tab('قوالب جاهزة', 'Templates',
        // a template changes the look and keeps the letter and the name
        ...INLAY_TEMPLATES.map(([k, ar, en, set]) => btn(`tpl-${k}`, ar, en, () => ({ ...set })))),
      tab('النص', 'Text',
        letter('letter', 'الحرف', 'Letter', 'A'),
        font('lfont', 'خط الحرف', 'Letter font', 'rakkas', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico']),
        txt('name', 'الاسم', 'Name', 'عائشة', 30),
        font('nfont', 'خط الاسم', 'Name font', 'ruqaa', ['ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'rakkas']),
        rng('bold', 'سمك خط الاسم (مم)', 'Name stroke (mm)', 0.6, 0, 1.5, 0.1)),
      tab('الشكل والمقاس', 'Shape & size',
        chk('auto', 'ضبط تلقائي لموضع وحجم وميلان الاسم داخل الحرف (الأزرار تحته تعدّل فوقه)', 'Place, size and tilt the name in the letter automatically (the sliders below adjust on top)', true),
        rng('size', 'أقصى حجم للحرف (مم) — الاسم والزخرفة يكبرون معه بنفس النسبة', 'Largest letter size (mm) — the name and decoration grow with it', 90, 40, 200),
        rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 25, 2.4, 30, 0.2),
        rng('ns', 'حجم الاسم % (طول الاسم)', 'Name size % (name length)', 75, 30, 130),
        rng('tilt', 'ميلان الاسم °', 'Name tilt °', -9, -40, 40),
        rng('ny', 'موضع الاسم رأسياً', 'Name height', 2, -40, 40),
        rng('nx', 'إزاحة الاسم أفقياً (مم)', 'Name shift sideways (mm)', 0, -40, 40),
        chk('cut', 'قص قاعدة الحرف ليقف بثبات (أطفئه للتعليق على الجدار)', 'Cut the letter\'s foot flat so it stands (turn off to hang it on a wall)', true),
        { ...rng('minBase', 'أقل عرض ملامسة للقاعدة % من عرض الحرف', 'Least contact width, % of the letter width', 40, 20, 70), when: p => p.cut },
        { ...chk('autoT', 'زيادة السماكة تلقائياً لتحقيق الثبات', 'Thicken automatically to stand steadily', true), when: p => p.cut },
        { ...rng('stAng', 'زاوية الثبات المطلوبة °', 'Steadiness wanted °', 20, 10, 40), when: p => p.cut && p.autoT }),
      tab('الحفر والتركيب', 'Pocket & fit',
        chk('pocket', 'حفر مكان الاسم في الحرف', 'Cut a pocket for the name in the letter', true),
        chk('bridge', 'ربط نقاط الاسم (i و j والنقاط العربية) ليطلع قطعة وحدة', 'Join the name\'s dots (i, j and Arabic dots) so it prints as one piece', true),
        chk('sep', 'الاسم مفصول بجانب الحرف للطباعة', 'Name printed beside the letter', true),
        { ...rng('clr', 'الخلوص حول الاسم (مم)', 'Clearance round the name (mm)', 0.15, 0, 0.4, 0.05), when: p => p.pocket },
        { ...rng('depth', 'عمق الحفر (مم)', 'Pocket depth (mm)', 1.2, 0.6, 2.5, 0.1), when: p => p.pocket },
        rng('decoH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.4, 0, 1.5, 0.1),
        rng('nameH', 'ارتفاع الاسم الكلي (مم)', 'Total name height (mm)', 2.4, 1, 6, 0.2)),
      tab('الزخرفة', 'Decoration',
        chk('rim', 'إطار بارز على حافة الحرف', 'Raised rim on the letter\'s edge', false),
        { ...rng('rimW', 'عرض الإطار البارز (مم)', 'Rim width (mm)', 2.5, 1.5, 5, 0.5), when: p => p.rim },
        { ...rng('rimH', 'ارتفاع الإطار البارز (مم)', 'Rim height (mm)', 1.2, 0.6, 3, 0.2), when: p => p.rim },
        chk('frame', 'إطار داخلي يتبع شكل الحرف', 'Inner frame following the letter', true),
        chk('pat', 'نقوش هندسية', 'Geometric patterns', true),
        { ...sel('ptype', 'نمط النقوش', 'Pattern', 'dt', INLAY_PATTERNS), when: p => p.pat },
        { ...rng('prows', 'عدد الصفوف', 'Rows', 1, 1, 3), when: p => p.pat && !INLAY_ALL.includes(p.ptype) },
        { ...rng('ppos', 'موضع النقوش %', 'Pattern position %', 72, 30, 90), when: p => p.pat && !INLAY_ALL.includes(p.ptype) },
        { ...rng('psize', 'حجم النقوش %', 'Pattern size %', 100, 60, 160), when: p => p.pat },
        { ...rng('pline', 'سمك خط النقوش (مم)', 'Pattern line (mm)', 1, 0.4, 2, 0.1), when: p => p.pat || p.frame },
        chk('moon', 'هلال ونجمة', 'Crescent and star', true),
        { ...rng('moonS', 'حجم الهلال %', 'Crescent size %', 100, 50, 200, 5), when: p => p.moon },
        chk('palm', 'نخلة', 'Palm tree', false),
        { ...rng('palmS', 'حجم النخلة %', 'Palm size %', 100, 50, 200, 5), when: p => p.palm }),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#1b2a41'), col('c2', 'الزخرفة', 'Decoration', '#e0b84c'), col('c3', 'الاسم', 'Name', '#f7f3e8')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const ch = p.letter, arabic = /[\u0600-\u06FF]/.test(ch), lf = arabic ? 'rakkas' : p.lfont;   // only Rakkas of the list draws Arabic
      const name = p.name.trim();
      await Promise.all([S.loadFont(lf, ch), name && S.loadFont(p.nfont, name)]);
      const size = p.size;
      const LI = fit(S, ch, lf, size, size);
      if (!LI) return [];
      const ext = size * 0.75 + 20, g = S.grid({ x0: -ext, y0: -size * 0.6 - 10, x1: ext, y1: size * 0.6 + 10 });
      let L = S.draw(g, c => LI.draw(c, 0, 0));
      if (S.isEmpty(L)) return [];
      let b = fieldBox(L);
      // a flat foot: cut from the bottom until the contact is wide enough
      let yCut = b.y0;
      if (p.cut) {
        const want = (b.x1 - b.x0) * p.minBase / 100;
        for (let y = b.y0 + 0.2; y < b.y0 + (b.y1 - b.y0) * 0.45; y += 0.2) {
          const r = S.runs(L, y);
          if (r.length && r[r.length - 1][1] - r[0][0] >= want) { yCut = y; break; }
        }
        if (yCut > b.y0) { L = S.intersect(L, sq(S, g, 0, (yCut + b.y1 + 20) / 2, 4 * ext, b.y1 + 20 - yCut)); b = fieldBox(L); }
      }
      // thick enough to stand: its centre of mass above the foot within the wanted angle
      let T = p.T;
      if (p.cut && p.autoT) {
        const { W, H, k, oy } = L.g; let n = 0, sy = 0;
        for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (L.f[r * W + i] > 0) { n++; sy += oy + (H - r - 0.5) / k; }
        const hcm = n ? sy / n - b.y0 : 0;
        T = Math.min(60, Math.max(T, 2 * hcm * Math.tan(p.stAng * Math.PI / 180)));
      }
      // the name: across the letter where it is fullest (auto), or in its middle; sliders adjust on top
      let N = null;
      if (name) {
        let cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, span = b.x1 - b.x0;
        if (p.auto) {
          let best = -1;
          for (let t = 0.3; t <= 0.75; t += 0.025) {
            const y = b.y0 + (b.y1 - b.y0) * t, r = S.runs(L, y);
            if (!r.length) continue;
            const w = r[r.length - 1][1] - r[0][0], fill = r.reduce((s, [a, z]) => s + z - a, 0) / w, score = w * fill * fill;
            if (score > best) { best = score; cx = (r[0][0] + r[r.length - 1][1]) / 2; cy = y; span = w; }
          }
        }
        const NI = fit(S, name, p.nfont, size * 0.3, span * p.ns / 100);
        if (NI) {
          N = S.draw(g, c => { c.translate(cx + p.nx, cy + p.ny); c.rotate(p.tilt * Math.PI / 180); NI.draw(c, 0, 0); });
          if (p.bold) N = S.offset(N, p.bold / 2);
          // dots join their letters through a closing just wide enough to reach them
          if (p.bridge) N = S.union(N, S.close(N, Math.min(1.4, NI.bh * 0.07)));
          if (S.isEmpty(N)) N = null;
        }
      }
      const P = N && p.pocket ? S.intersect(S.offset(N, p.clr), L) : null, depth = P ? Math.min(p.depth, T - 1) : 0;
      // decoration, kept clear of the rim, the pocket and each other
      const inset = (p.rim ? p.rimW : 0) + 1.2, keep = S.offset(L, -inset - p.pline - 1.2), clear = N ? S.offset(N, 1.5) : null;
      const deco = [];
      if (p.frame) deco.push(S.subtract(S.offset(L, -inset), S.offset(L, -inset - p.pline)));
      if (p.pat) {
        const m = 6 * p.psize / 100, all = INLAY_ALL.includes(p.ptype), yc = b.y0 + (b.y1 - b.y0) * p.ppos / 100, half = all ? b.y1 - b.y0 : p.prows * m * (p.ptype === 'dt' ? 3 : 1) / 2;
        const lo = all ? b.y0 : yc - half, hi = all ? b.y1 : yc + half;
        const pf = S.draw(g, c => inlayPattern(c, p.ptype, b.x0 - m, b.x1 + m, lo, hi, m, p.pline));
        deco.push(S.intersect(pf, keep));
      }
      // crescent and palm where the letter is widest away from the name
      let free = S.subtract(keep, clear ?? S.offset(L, -1e3));
      const place = (kind, pct, upper) => {
        const { W, H, k, ox, oy } = free.g; let bi = -1, bd = 0;
        for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) {
          const d = free.f[r * W + i], y = oy + (H - r - 0.5) / k;
          if (d > bd && (upper ? y > (b.y0 + b.y1) / 2 : y <= (b.y0 + b.y1) / 2)) { bd = d; bi = r * W + i; }
        }
        if (bi < 0 || bd < 2) return;
        const x = ox + (bi % W + 0.5) / k, y = oy + (H - Math.floor(bi / W) - 0.5) / k, s = Math.min(1.8 * bd, size * 0.2 * pct / 100);
        const f = S.symbol(g, kind, [[x, y]], s);
        deco.push(f); free = S.subtract(free, S.offset(f, 1.5));
      };
      if (p.moon) place('crescentStar', p.moonS, true);
      if (p.palm) place('palm', p.palmS, false);
      let D = deco.length && p.decoH >= 0.1 ? deco.reduce((a, c) => S.union(a, c)) : null;
      if (D && clear) D = S.subtract(D, clear);
      if (D && S.isEmpty(D)) D = null;
      // the body: below the pocket whole, above it with the pocket cut out; the rim on top
      const geo = [];
      if (P) geo.push(S.extrude(L, 0, T - depth, p.foot), S.extrude(S.subtract(L, P), T - depth - SEAM, T));
      else geo.push(S.extrude(L, 0, T, p.foot));
      if (p.rim) geo.push(S.extrude(S.subtract(L, S.offset(L, -p.rimW)), T - SEAM, T + p.rimH));
      const out = [part('جسم الحرف', 'body', p.c1, S.merge(geo), `Letter ${ch}`)];
      if (D) out.push(part('الزخرفة', 'decoration', p.c2, S.extrude(D, T - SEAM, T + p.decoH), `Letter ${ch}`));
      if (N) {
        const z0 = P ? T - depth : T, nm = S.extrude(N, 0, p.nameH, p.sep ? p.foot : 0);
        const nb = fieldBox(N);
        out.push(part('الاسم', 'name', p.c3, p.sep ? nm?.translate(b.x1 + 8 - nb.x0, 0, 0) : nm?.translate(0, 0, z0), p.sep ? 'Name' : `Letter ${ch}`));
      }
      return out.filter(Boolean);
    },
  },
  // «اسم بلغتين»: a thick Arabic name with an English script name riding on its left.
  bilingual: {
    nameKey: 'ar',
    tabs: [
      tab('الأسماء', 'Names',
        txt('ar', 'الاسم بالعربي', 'Arabic name', 'جود'),
        sel('tilt', 'ميلان الاسم', 'Name slant', 'L', [['L', 'مايل لليسار ↙ (طرفه اليسار أوطى)', 'Slanting left ↙ (left end lower)'], ['C', 'مستقيم', 'Straight'],
          ['R', 'مايل لليمين ↘ (طرفه اليمين أوطى)', 'Slanting right ↘ (right end lower)'], ['N', 'كما يكتبه الخط', 'As the font writes it']]),
        sel('ashape', 'شكل الاسم العربي', 'Arabic name shape', 'font', [['font', 'خط جاهز (أي اسم)', 'A ready font (any name)'], ['img', 'أستورد صورة للخط', 'Import a picture of the calligraphy']]),
        { ...img('arPic', 'صورة الخط (كتابة داكنة على خلفية فاتحة)', 'Calligraphy picture (dark writing on a light background)'), when: p => p.ashape === 'img' },
        { ...font('arFont', 'خط العربي', 'Arabic font', 'ruqaa', BILINGUAL_AR), when: p => p.ashape !== 'img' },
        rng('arW', 'عرض الاسم العربي (مم) — 250 = 25 سم', 'Arabic name width (mm) — 250 = 25 cm', 250, 100, 400, 5),
        rng('arH', 'ارتفاع الخط التقريبي (مم)', 'Approximate lettering height (mm)', 58, 30, 120),
        { ...chk('dfix', 'تعديل نزول السطر (يجعل الاسم أعرض وأقل نزولاً)', 'Straighten the falling line (the name gets wider and falls less)', false), when: p => p.ashape !== 'img' },
        { ...rng('ddeg', 'نزول السطر عند التعديل (درجات)', 'Line fall when straightened (degrees)', 6, 0, 25, 0.5), when: p => p.ashape !== 'img' },
        { ...chk('mada', 'مدّة مرسومة: يفصل الاسم بعد أول حرف ويمدّ بينهما خطاً طويلاً (اختياري)', 'Drawn stretch: splits the name after the first letter with a long stroke between (optional)', false), when: p => p.ashape !== 'img' },
        { ...rng('madaL', 'طول المدّ % من عرض الاسم', 'Stretch length, % of the name width', 40, 0, 60), when: p => p.ashape !== 'img' },
        { ...rng('kash', 'مدّ الكشيدة يدوياً', 'Manual kashida stretch', 0, 0, 12), when: p => p.ashape !== 'img' },
        { ...rng('kashAt', 'المدّ بعد الحرف رقم', 'Stretch after letter number', 1, 1, 4), when: p => p.ashape !== 'img' },
        txt('en', 'الاسم بالإنجليزي', 'English name', 'Joud'),
        font('enFont', 'خط الإنجليزي (خط يد)', 'English font (script)', 'pacifico', [...LATIN_SCRIPT, 'yellowtail', 'greatvibes']),
        font('enArFont', 'خط الاسم الثاني لو كتبته بالعربي', 'Second name font, if you type it in Arabic', 'elmessiri', ['elmessiri', 'cairo', 'reemkufi', 'ruqaa', 'amiri', 'lalezar']),
        rng('enH', 'حجم الإنجليزي التقريبي (مم)', 'Approximate English size (mm)', 32, 16, 80)),
      tab('التركيب', 'Assembly',
        sel('mode', 'طبقات الأبيض (يندمج مع الأحمر ويُطبع قطعة واحدة)', 'White layers (joined to the red, printed as one piece)', 'thru', [['thru', 'من أول طبقة: الأبيض يمتد في كامل سماكة الأحمر', 'From the first layer: the white runs through the whole red depth'],
          ['after', 'بعد انتهاء الأحمر: يبدأ الأبيض فوق وجه الأحمر', 'After the red: the white starts on the red face'], ['cap', 'يكمل بالأحمر للأخير، والجزء البارز فقط أبيض', 'Red to the end, only the raised part white']]),
        chk('auto', 'ضبط تلقائي لموضع الإنجليزي (يسار الاسم ومتداخل معه)', 'Place the English automatically (left of the name, overlapping)', true),
        rng('enX', 'تحريك الإنجليزي: يسار (−) ويمين (+) (مم)', 'Move the English: left (−) / right (+) (mm)', 0, -150, 150),
        chk('stand', 'أوقف الاسم الأحمر على أثبت زاوية تلقائياً (يرتكز على نقطتين متباعدتين)', 'Stand the name at its steadiest angle automatically (on two far-apart points)', true),
        rng('enY', 'رفع الإنجليزي إضافياً (مم)', 'Raise the English further (mm)', 0, -20, 40),
        { ...rng('arRot', 'ميلان الاسم العربي يدوياً (درجات، + عكس عقارب الساعة) — عند إطفاء الخيار السابق', 'Turn the Arabic name by hand (degrees, + anticlockwise) — when the option above is off', 0, -20, 20, 0.1) },
        rng('lift', 'بروز الإنجليزي عن العربي للأمام (مم)', 'English stands out in front of the Arabic by (mm)', 2.5, 0.5, 8, 0.5),
        rng('enMax', 'أكبر عرض للإنجليزي % من عرض العربي', 'Widest English, % of the Arabic width', 55, 15, 80)),
      tab('السماكة والثبات', 'Thickness & standing',
        chk('autoT', 'سماكة تلقائية (تتغيّر حسب الاسم) — مطفأة: السماكة ثابتة', 'Automatic thickness (changes with the name) — off: fixed thickness', false),
        rng('stAng', 'زاوية الثبات المطلوبة °', 'Tilt it must survive (°)', 15, 8, 35),
        { ...rng('d1', 'سماكة الاسم العربي (مم) — الشائع 20', 'Arabic name thickness (mm) — 20 is usual', 20, 6, 40) },
        { ...rng('maxT', 'أقصى سماكة تلقائية (مم)', 'Largest automatic thickness (mm)', 40, 20, 70) },
        rng('d2', 'سماكة الإنجليزي (مم)', 'English thickness (mm)', 5, 3, 12, 0.5),
        { ...chk('cutDesc', 'قص الأجزاء النازلة تحت خط الكتابة ليقف الاسم على خطه', 'Cut what hangs below the writing line, so the name stands on it', false), when: p => p.ashape !== 'img' },
        chk('flat', 'قص قاع مسطح صغير ليستقر (بدون أي قاعدة)', 'Cut a small flat bottom so it sits steady (no base)', false),
        { ...rng('flatMax', 'أقصى قص للقاع % من ارتفاع القطعة', 'Deepest bottom cut, % of the piece height', 6, 0, 20) },
        { ...rng('flatW', 'أقل عرض للقاع المسطح % من عرض القطعة', 'Narrowest flat bottom, % of the piece width', 35, 20, 80) },
        { ...btn('standOn', '⚖ اختبار الوقوف', '⚖ Standing test', s => ({ standOn: s.standOn ? 0 : 1 })), def: 0, max: 1 },
        { k: 'standRep', type: 'report', label: ['اختبار الوقوف', 'Standing test'], text: (f, p, en) => f?.stand?.[en ? 1 : 0], when: p => p.standOn === 1 }),
      tab('الألوان', 'Colours', col('c1', 'العربي', 'Arabic', '#c8102e'), col('c2', 'الإنجليزي', 'English', '#ffffff')),
      PRINT_TAB,
    ],
    async build(p, S) {
      const en = p.en.trim(), enAr = /[\u0600-\u06FF]/.test(en), enFont = enAr ? p.enArFont : p.enFont;
      const pic = p.ashape === 'img' && p.arPic ? KIT_IMAGES.get('bilingual.arPic') : null;
      let ar = p.ar.trim();
      if (!pic && ar && p.kash > 0) {          // tatweels after letter n (harakat stay with their letter)
        const L = ar.match(/.[\u064B-\u065F\u0670]*/gu), at = Math.min(p.kashAt, L.length - 1);
        if (at >= 1) ar = L.slice(0, at).join('') + 'ـ'.repeat(p.kash) + L.slice(at).join('');
      }
      await Promise.all([S.loadFont(p.arFont, (ar || 'ا') + 'ـ\u200D'), S.loadFont(enFont, en || 'A')]);
      if (!ar && !pic && !en) return [];
      const D2R = Math.PI / 180, shear = !pic && p.dfix ? Math.tan(p.ddeg * D2R) : 0;
      // ---- the Arabic in its own frame: baseline on y = 0, centred on x = 0 ----
      const items = [];
      let bar = null, picH = 0;
      if (pic) picH = p.arW * pic.height / pic.width;
      else if (ar) {
        const parts = p.mada && [...ar].length > 1 ? (() => { const L = ar.match(/.[\u064B-\u065F\u0670]*/gu); return [L[0] + '\u200D', '\u200D' + L.slice(1).join('')]; })() : [ar];
        const Lm = parts.length > 1 ? p.arW * p.madaL / 100 : 0;
        // sized by the width, in the font's own proportions (all pieces share one scale). As in the reference, a
        // name in one piece starts with the font's advance (the width the font gives it) at the width asked for
        const one = parts.map(t => S.textItem(t, p.arFont, { k: 1 })), k0 = (p.arW - Lm) / one.reduce((a, it) => a + (parts.length > 1 ? it.w : it.adv), 0);
        const its = parts.map(t => S.textItem(t, p.arFont, { k: k0 }));
        // right to left: the first letter at the right end, the stretch, then the rest
        let x = p.arW / 2;
        its.forEach((it, i) => {
          if (i) { bar = [x - Lm - 0.6, 0, Lm + 1.2, Math.max(1.6, p.arH * 0.09)]; x -= Lm; }
          items.push([it, x - it.w / 2]); x -= it.w;
        });
      }
      // as in the reference, the Arabic is drawn with a 0.8 mm pen (0.4 mm all round); sc is undone so the pen stays 0.8 mm
      const drawAr = c => { for (const [it, x] of items) it.draw(c, x, it.base, 0.8 / sc); if (bar) c.fillRect(...bar); };
      // the slant is a vertical shear (the letters stay upright and the line falls), and so is the line-fall
      // fix; v is the shear: y → y + v·x. sc shrinks a tall name so it is at most ¾ as tall as its width.
      const slantOf = { L: 6, R: -6, N: 0, C: 0 };
      // room for the whole name: a name the font stacks upwards (محمد in Ruqaa) reaches far above its line
      const R0 = Math.max(Math.hypot(p.arW, Math.max(picH, p.arH * 3)) / 2, ...items.map(([it]) => Math.abs(it.base) + it.h / 2 + 10)) * 1.1 + 12;
      let sc = 1;
      const arField = (g, v) => (pic ? S.image(g, pic, 0, 0, p.arW * sc, { mode: 'dark', rot: Math.atan(v) })
        : items.length ? S.draw(g, c => { if (v) c.transform(1, v, 0, 1, 0, 0); c.scale(sc, sc); drawAr(c); }) : null);
      // the name's own line, as the font writes it: the weighted fit through every column's ink centre.
      // «مايل لليسار / لليمين / مستقيم» shear it to a slight slope (or level); a name the font writes steeply
      // (such as محمد in Ruqaa) stays as it is written.
      // ---- the Arabic, unturned: one piece, at most ¾ as tall as wide ----
      // As in the reference, the name is drawn level, its loose pieces (dots, letters that don't join) are pulled
      // onto it, and only then is it sheared so its line runs at the slope asked for (measured on the joined name).
      // A name the font writes steeply (محمد in Ruqaa) stays as written. It is joined on a finer grid than the
      // rest (the reference works finer still): on a coarse one the dots land a little off.
      // as in the reference, a loose piece (a dot, a letter that doesn't join the next) is pulled onto the rest
      // until it overlaps it by 0.9–2.6 mm, more for a bigger piece (0.45·√area), in the Arabic as in the English
      const snapOver = a => Math.max(0.9, Math.min(2.6, 0.45 * Math.sqrt(a)));
      let v = -shear;
      const gA = S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, 1500);
      let A0 = pic ? arField(gA, v) : null;
      if (items.length) {
        // as in the reference, the name is sized on a coarse draft (2.2 px/mm), drawn and joined as the finished one,
        // its width read from its first to its last ink pixel; a draft within 1.5% of the width asked for is kept,
        // and only then is the name made at full detail
        // A name in one piece is drawn as the reference draws it: at its real pixel size on a square canvas
        // round it (2.2 px/mm for the draft, 6–8 for the name), centred as canvas text is, so its edges fall
        // on the same pixels and its pieces are pulled together by the same steps
        const one = items.length === 1 && !bar, gD = S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, Math.round(2 * R0 * 2.2));
        const arPx = lo => { const [it, x] = items[0], h = 100 * it.k * sc, Cm = Math.max(Math.max(it.adv * sc, 0.6 * h) + 30, h * 2.2 + 30, 80);
          const kp = lo ? 2.2 : Math.max(6, Math.min(8, 2400 / Cm)), C = Math.round(Cm * kp), ax = (x - it.mid[0]) * sc, ay = (it.base - it.mid[1]) * sc;
          return S.draw({ k: kp, W: C, H: C, ox: ax - C / 2 / kp, oy: ay - C / 2 / kp }, c => it.drawPx(c, C / 2, C / 2, kp, 0.8, sc)); };
        const draft = () => attachPieces(S, one ? arPx(true) : arField(gD, 0), snapOver), whole = () => attachPieces(S, one ? arPx(false) : arField(gA, 0), snapOver);
        const want = Math.tan((slantOf[p.tilt] ?? 0) * D2R) - shear, s0 = lineSlope(draft()), level = p.tilt !== 'N' && Math.abs(s0) < Math.tan(30 * D2R);
        if (level) v = want - s0;
        // as in the reference, the line is set on the finished (joined) shape: measured again and put right
        const slanted = (U, g = gA) => { let F = shearField(S, U, g, v);
          for (let i = 0; level && i < 3; i++) { const e = want - lineSlope(F); if (Math.abs(e) < 0.001) break; v += e; F = shearField(S, U, g, v); }
          return F; };
        for (let pass = 0; pass < 3; pass++) {
          const D = draft(), b = fieldBox(slanted(D, D.g)), f = Math.min(p.arW / (b.x1 - b.x0), 0.75 * p.arW / (b.y1 - b.y0 + 1 / D.g.k));
          if (Math.abs(f - 1) < 0.015) break;
          sc *= f;
        }
        if (p._k) sc *= p._k;
        A0 = slanted(whole());
      }
      const toWorld = (x, y, th) => { const y1 = y + v * x; return [x * Math.cos(th) - y1 * Math.sin(th), x * Math.sin(th) + y1 * Math.cos(th)]; };
      const ab = A0 ? fieldBox(A0) : { x0: -p.arW / 2, x1: p.arW / 2, y0: -p.arH / 2, y1: p.arH / 2 };
      // ---- the English: as wide as «أكبر عرض للإنجليزي» of the Arabic, standing on the ground ----
      // As in the reference, the English is drawn with a 1 mm pen (0.5 mm all round) on a square canvas round
      // it, centred as canvas text is; its letters that don't join (the J of «Joud») are then pulled onto the
      // rest until they overlap it by 0.9–2.6 mm, more for a bigger piece (0.45·√area): one piece.
      // Its size, as in the reference: drawn first at «الحجم التقريبي» (em enH mm) on a coarse 2.2 px/mm canvas,
      // then at em hh so that its width is «أكبر عرض» of the Arabic's: hh = enH · Arabic width · enMax / that
      // first width; never taller than 0.87 of the Arabic (then 0.85). It is finally drawn at 8 px/mm.
      const enAt = (h, k, join) => {
        const it = S.textItem(en, enFont, { k: h / 100 }), Cm = Math.max(Math.max(it.adv, 0.6 * h) + 30, h * 2.2 + 30, 80), C = Math.round(Cm * k);
        const F = S.draw({ k, W: C, H: C, ox: -C / 2 / k, oy: -C / 2 / k }, c => it.drawPx(c, C / 2, C / 2, k, 1));
        return { it, F: join ? attachPieces(S, F, snapOver) : F };
      };
      const inkBox = F => { const { W, H, k, ox, oy } = F.g; let i0 = W, i1 = -1, r0 = H, r1 = -1;
        for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (F.f[r * W + i] > 0) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
        return { w: (i1 - i0) / k, h: (r1 + 1 - r0) / k, cx: ox + (i0 + i1 + 1) / 2 / k, cy: oy + (H - (r0 + r1 + 1) / 2) / k }; };
      let E = null, E1 = null, eb = null;
      if (en) {
        let hh = p.enH;
        if (A0) {
          const aw = ab.x1 - ab.x0, ah = ab.y1 - ab.y0;
          hh = p.enH * aw * p.enMax / 100 / inkBox(enAt(p.enH, 2.2).F).w;
          const q = inkBox(enAt(hh, 2.2).F); if (q.h > 0.87 * ah) hh *= 0.85 * ah / q.h;
        }
        ({ it: E, F: E1 } = enAt(hh, 8, true)); eb = inkBox(E1);
      }
      // as in the reference, only the Arabic is slanted and turned: the English stays upright, standing on the ground
      const ey = (E ? ab.y0 + eb.h / 2 : 0) + p.enY;
      // the steadiest way it rests (on a bottom edge of the outline's convex hull) and how steady: [turn, score]
      const steadiest = (P, maxT = 25 * D2R) => {
        const com = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]), hull = convexHull(P);
        let best = -Infinity, th = 0;
        for (let i = 0; i < hull.length; i++) {
          const [x1, y1] = hull[i], [x2, y2] = hull[(i + 1) % hull.length], t = -Math.atan2(y2 - y1, x2 - x1);
          if (Math.abs(t) > maxT || Math.hypot(x2 - x1, y2 - y1) < 3) continue;
          const ro = ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
          const [a, b] = [ro(hull[i]), ro(hull[(i + 1) % hull.length])], c = ro(com), h = Math.max(1, c[1] - a[1]);
          const s = Math.min(Math.atan2(c[0] - Math.min(a[0], b[0]), h), Math.atan2(Math.max(a[0], b[0]) - c[0], h)) - Math.abs(t) * 0.05;
          if (s > best) { best = s; th = t; }
        }
        return [th, best];
      };
      // automatic, as in the reference, in three steps (the English standing on the ground):
      // 1. along the bottom of the Arabic, near 22% of its width left of its middle and covering about a fifth
      //    to a third of the English with the Arabic's letters (both shrunk to 1.5 px/mm to compare);
      // 2. if they don't overlap enough to join (4% of the English's box, at most 60 mm²), the nearest place
      //    every 3 mm that does;
      // 3. then every 4 mm along the name, the place where the whole piece stands steadiest: the real tipping
      //    angle of the two prisms (the Arabic d1 deep, the English in front) on the floor, counted up to
      //    «زاوية الثبات», less for moving far, and less again for covering much of the Arabic letters.
      let ex = (ab.x0 + ab.x1) / 2;
      if (p.auto && A0 && E1) {
        const acx = ex, ebx = { x0: eb.cx - eb.w / 2, x1: eb.cx + eb.w / 2, y0: eb.cy - eb.h / 2, y1: eb.cy + eb.h / 2 };
        // a field shrunk to R px/mm over its ink's whole box (pixel edges, as the reference crops it), as an image
        // is drawn small: each cell weighs the pixels round it by distance (a triangle as wide as two cells), and
        // is in when more than half of that weight is ink
        const mask = (F, Wm, Hm) => { const { W: FW, H: FH, k, ox, oy } = F.g, fb = fieldBox(F), b = { x0: fb.x0 - 0.5 / k, x1: fb.x1 + 0.5 / k, y0: fb.y0 - 0.5 / k, y1: fb.y1 + 0.5 / k };
          const w = b.x1 - b.x0, h = b.y1 - b.y0, W = Math.max(2, Wm), H = Math.max(2, Hm), m = new Uint8Array(W * H);
          // the cells (and weights) a pixel at u (mm from the box's start) counts towards, cell size cs
          const taps = (u, n, cs) => { const out = [], c0 = Math.floor(u / cs - 0.5); for (let c = c0 - 1; c <= c0 + 2; c++) { if (c < 0 || c >= n) continue; const t = 1 - Math.abs(u - (c + 0.5) * cs) / cs; if (t > 0) out.push(c, t); } return out; };
          const i0 = Math.max(0, Math.floor((b.x0 - ox) * k)), i1 = Math.min(FW - 1, Math.ceil((b.x1 - ox) * k)), r0 = Math.max(0, Math.floor(FH - (b.y1 - oy) * k)), r1 = Math.min(FH - 1, Math.ceil(FH - (b.y0 - oy) * k));
          const tx = []; for (let i = i0; i <= i1; i++) { const x = ox + (i + 0.5) / k; tx.push(x >= b.x0 && x <= b.x1 ? taps(x - b.x0, W, w / W) : []); }
          const ink = new Float32Array(W * H), all = new Float32Array(W * H), rowI = new Float32Array(W), rowA = new Float32Array(W);
          for (let r = r0; r <= r1; r++) { const y = oy + (FH - r - 0.5) / k; if (y < b.y0 || y > b.y1) continue;
            const ty = taps(b.y1 - y, H, h / H); if (!ty.length) continue; rowI.fill(0); rowA.fill(0);
            for (let i = i0; i <= i1; i++) { const t = tx[i - i0], on = F.f[r * FW + i] > 0; for (let q = 0; q < t.length; q += 2) { rowA[t[q]] += t[q + 1]; if (on) rowI[t[q]] += t[q + 1]; } }
            for (let q = 0; q < ty.length; q += 2) { const o = ty[q] * W, wy = ty[q + 1]; for (let c = 0; c < W; c++) { all[o + c] += wy * rowA[c]; ink[o + c] += wy * rowI[c]; } } }
          for (let q = 0; q < W * H; q++) m[q] = all[q] && ink[q] / all[q] > 0.5 ? 1 : 0;
          return { m, W, H }; };
        // the English's letters over the Arabic's, its box's middle x from the Arabic's, both on the ground
        const overlap = (GA, GE, x, R) => { let n = 0; const o = Math.round(GA.W / 2 + x * R - GE.W / 2);
          for (let r = 0; r < GE.H; r++) { const ra = GA.H - GE.H + r; if (ra < 0 || ra >= GA.H) continue;
            for (let c = 0; c < GE.W; c++) { const ca = o + c; if (ca >= 0 && ca < GA.W && GE.m[r * GE.W + c] && GA.m[ra * GA.W + ca]) n++; } }
          return n; };
        // 1.
        // the shapes as the reference has them, at 8 px/mm (read between our pixels: the field is a distance)
        const fine = (F, kf = 8) => { const { W: FW, H: FH, k, ox, oy } = F.g, fb = fieldBox(F), x0 = fb.x0 - 1 / k, y0 = fb.y0 - 1 / k;
          const W = Math.ceil((fb.x1 - fb.x0 + 2 / k) * kf), H = Math.ceil((fb.y1 - fb.y0 + 2 / k) * kf), f = new Float32Array(W * H);
          const at = (i, r) => (i < 0 || r < 0 || i >= FW || r >= FH ? -1 : F.f[r * FW + i]);
          for (let r = 0; r < H; r++) { const y = y0 + (H - r - 0.5) / kf, v = FH - (y - oy) * k - 0.5, r0 = Math.floor(v), ty = v - r0;
            for (let i = 0; i < W; i++) { const u = (x0 + (i + 0.5) / kf - ox) * k - 0.5, i0 = Math.floor(u), tx = u - i0;
              f[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty; } }
          return { g: { W, H, k: kf, ox: x0, oy: y0 }, f }; };
        const A8 = fine(A0), E8 = E1.g.k >= 8 ? E1 : fine(E1);
        // sizes as the reference takes them: the width from the first to the last ink pixel (one pixel short),
        // the height whole
        const dims = F => { const b = fieldBox(F); return { w: b.x1 - b.x0, h: b.y1 - b.y0 + 1 / F.g.k }; }, dA = dims(A8), dE = dims(E8), aw = dA.w, ew = dE.w;
        // in step 1 the English is drawn as wide as «أكبر عرض» of the Arabic (narrower if that would make it too tall)
        const f1 = Math.min(p.enMax / 100, 0.85 * dA.h * dE.w / (dE.h * dA.w) * 0.98), W0 = Math.round(dA.w * 1.5), H0 = Math.round(dA.h * 1.5);
        const ew1 = Math.max(4, Math.round(f1 * dA.w * 1.5)), eh1 = Math.round(dE.h * (f1 * dA.w / dE.w) * 1.5);
        const GA1 = mask(A8, W0, H0), GE1 = mask(E8, ew1, eh1), dx0 = -0.22 * aw, ea = GE1.m.reduce((a, q) => a + q, 0);
        let fx = dx0;
        if (eh1 <= H0 && ew1 < W0) {
          let bc = Infinity;
          for (let o = 0; o <= GA1.W - GE1.W; o += 2) {
            const dx = (o + GE1.W / 2 - GA1.W / 2) / 1.5, fr = ea ? overlap(GA1, GE1, dx, 1.5) / ea : 0;
            const cost = 1.5 * Math.abs(dx - dx0) / aw - 1.2 * Math.min(fr, 0.2) + 2 * Math.max(0, fr - 0.3);
            if (cost < bc) { bc = cost; fx = dx; }
          }
        }
        fx += p.enX;
        // 2.
        const GA = mask(A8, Math.round(dA.w), Math.round(dA.h)), GE = mask(E8, Math.round(dE.w), Math.round(dE.h)), need = Math.min(60, 0.04 * dE.w * dE.h);
        if (overlap(GA, GE, fx, 1) < need) {
          let b = null;
          for (let d = 0; d <= aw && b === null; d += 3) for (const sg of [-1, 1]) { const x = fx + sg * d; if (b === null && Math.abs(x) <= aw / 2 && overlap(GA, GE, x, 1) >= need) b = x; }
          if (b !== null) fx = b;
        }
        // 3.
        if (!p.enX && !p.enY) {
          // area (mm²), the middle of the ink (x from the box's middle, z above its bottom), and the ends of what
          // stands on the floor (its lowest 0.4 mm)
          const stats = (F, b) => { const { W, H, k, ox, oy } = F.g, mx = (b.x0 + b.x1) / 2; let n = 0, sx = 0, sy = 0, cl = Infinity, cr = -Infinity;
            for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (F.f[r * W + i] > 0) {
              const x = ox + (i + 0.5) / k, y = oy + (H - r - 0.5) / k; n++; sx += x; sy += y;
              if (y < b.y0 + 0.4) { cl = Math.min(cl, x - 0.5 / k); cr = Math.max(cr, x + 0.5 / k); }
            }
            return { area: n / k / k, cx: sx / n - mx, cz: sy / n - b.y0, cL: cl - mx, cR: cr - mx }; };
          const sA = stats(A8, ab), sE = stats(E8, ebx), DA = p.d1, gp = p.lift;
          const tipAt = x => {
            const DE = p.mode === 'thru' ? DA + gp : Math.max(1.2, gp), yE = -(DA / 2 + gp) + DE / 2;
            const P = [{ m: sA.area * DA, x: sA.cx, y: 0, z: sA.cz, r: [sA.cL, sA.cR, -DA / 2, DA / 2] },
              { m: sE.area * DE, x: sE.cx + x, y: yE, z: sE.cz, r: [sE.cL + x, sE.cR + x, yE - DE / 2, yE + DE / 2] }];
            if (p.mode === 'cap') P.push({ m: sE.area * DA, x: sE.cx + x, y: 0, z: sE.cz, r: [sE.cL + x, sE.cR + x, -DA / 2, DA / 2] });
            let m = 0, cx = 0, cy = 0, cz = 0;
            for (const q of P) { m += q.m; cx += q.m * q.x; cy += q.m * q.y; cz += q.m * q.z; }
            cx /= m; cy /= m; cz /= m;
            const hull = convexHull(P.flatMap(({ r: [a, b, c, d] }) => [[a, c], [b, c], [b, d], [a, d]]));
            let dmin = Infinity;
            for (let i = 0; i < hull.length; i++) {
              const a = hull[i], b = hull[(i + 1) % hull.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
              dmin = Math.min(dmin, ((b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0])) / L);
            }
            return Math.atan2(dmin, cz) / D2R;
          };
          const nd = Math.max(5, p.stAng), EA = Math.max(1, GE.m.reduce((a, q) => a + q, 0)), f0 = fx;
          const score = q => Math.min(q.tip, nd) + 0.25 * Math.max(0, q.tip - nd) - 0.004 * Math.abs(q.x - f0) - 12 * Math.max(0, q.ov / EA - 0.14);
          let bb = { x: fx, ov: overlap(GA, GE, fx, 1), tip: tipAt(fx) }; bb.s = score(bb);
          for (let x = -aw / 2 + ew * 0.3; x <= aw / 2 - ew * 0.3 + 0.01; x += 4) {
            const ov = overlap(GA, GE, x, 1); if (ov < need) continue;
            const q = { x, ov, tip: tipAt(x) }; q.s = score(q); if (q.s > bb.s + 0.3) bb = q;
          }
          fx = bb.x;
        }
        ex = acx + fx;
      } else ex += p.enX;
      // one square grid round everything, so turning the whole piece never leaves it
      const Rg = Math.max(Math.hypot(Math.max(-ab.x0, ab.x1), Math.max(-ab.y0, ab.y1)), E ? Math.hypot(Math.abs(ex) + E.bw / 2, Math.abs(ey) + E.bh / 2 + Math.abs(v) * E.bw / 2) : 0) + 4;
      const g = S.grid({ x0: -Rg, y0: -Rg, x1: Rg, y1: Rg });
      // th turns the Arabic to stand; phi then turns the whole piece (the English too) as it settles
      // the English (joined above) set with the middle of its ink at (ex, ey)
      const fields = (th, phi = 0) => {
        const a = th + phi, mx = ex * Math.cos(a) - ey * Math.sin(a), my = ex * Math.sin(a) + ey * Math.cos(a);
        return { A: A0 && turnField(S, A0, g, a),
          E: E1 && placeField(S, E1, g, mx - (eb.cx * Math.cos(phi) - eb.cy * Math.sin(phi)), my - (eb.cx * Math.sin(phi) + eb.cy * Math.cos(phi)), phi) };
      };
      // pixel samples of a field: [x, y]
      const pts = (f, step = 1) => { const { W, H, k, ox, oy } = g, out = [];
        for (let r = 0; r < H; r += step) for (let i = 0; i < W; i += step) if (f.f[r * W + i] > 0) out.push([ox + (i + 0.5) / k, oy + (H - r - 0.5) / k]);
        return out; };
      // ---- stand at the steadiest angle ----
      let th = p.stand ? 0 : p.arRot * D2R;
      // as in the reference, a name is not turned to stand: its line stays at the slant asked for (6° for
      // «مايل لليسار»); only a picture is turned to rest on its steadiest edge
      if (p.stand && pic) {
        const f0 = fields(0), U = f0.A && f0.E ? S.union(f0.A, f0.E) : f0.A ?? f0.E;
        th = steadiest(pts(U, 2), 4 * D2R)[0];
      }
      // as in the reference, the width asked for is the width of the name as it stands (turned), and a
      // narrow tall name stays at most ¾ as tall as that width: one more round at the right scale
      if (A0 && !pic && th && !p._k) {
        const tb = fieldBox(turnField(S, A0, g, th)), f = Math.min(p.arW / (tb.x1 - tb.x0), 0.75 * p.arW / (tb.y1 - tb.y0));
        if (Math.abs(f - 1) > 0.015) return KITS.bilingual.build({ ...p, _k: f }, S);
      }
      let { A: Af, E: Ef } = fields(th);
      // ---- cuts at the bottom ----
      const cutBelow = (pa, pb) => S.draw(g, c => { const dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        c.beginPath(); c.moveTo(pa[0] - ux * 4 * Rg, pa[1] - uy * 4 * Rg); c.lineTo(pa[0] + ux * 4 * Rg, pa[1] + uy * 4 * Rg);
        c.lineTo(pa[0] + ux * 4 * Rg + uy * 4 * Rg, pa[1] + uy * 4 * Rg - ux * 4 * Rg); c.lineTo(pa[0] - ux * 4 * Rg + uy * 4 * Rg, pa[1] - uy * 4 * Rg - ux * 4 * Rg); c.fill(); });
      const cut = m => { if (Af) Af = S.subtract(Af, m); if (Ef) Ef = S.subtract(Ef, m); };
      // the writing line: where the letter bodies sit (script fonts such as Ruqaa draw their falling tails
      // above the font's own baseline), i.e. the lowest row at least half as full as the fullest row
      if (p.cutDesc && items.length) {
        const f = arField(S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, 600), 0), { W, H, k, oy } = f.g, rows = [];
        for (let r = 0; r < H; r++) { let n = 0; for (let i = 0; i < W; i++) if (f.f[r * W + i] > 0) n++; rows.push(n); }
        const top = Math.max(...rows); let r = H - 1;
        while (r > 0 && rows[r] < top * 0.5) r--;
        const yl = oy + (H - r - 1) / k;
        cut(cutBelow(toWorld(-p.arW, yl, th), toWorld(p.arW, yl, th)));
      }
      const union = () => (Af && Ef ? S.union(Af, Ef) : Af ?? Ef);
      if (p.flat) {
        const U = union(), b = fieldBox(U), { W, H, k, ox, oy } = g, maxH = (b.y1 - b.y0) * p.flatMax / 100;
        const spanAt = y => { const r = Math.round(H - (y - oy) * k - 0.5); let lo = Infinity, hi = -Infinity;
          if (r >= 0 && r < H) for (let i = 0; i < W; i++) if (U.f[r * W + i] > 0) { const x = ox + (i + 0.5) / k; lo = Math.min(lo, x); hi = Math.max(hi, x); }
          return hi - lo; };
        let h = maxH;
        for (let t = 0.2; t <= maxH; t += 0.2) if (spanAt(b.y0 + t) >= (b.x1 - b.x0) * p.flatW / 100) { h = t; break; }
        if (h > 0) cut(S.draw(g, c => c.fillRect(-Rg, -Rg, 2 * Rg, b.y0 + h + Rg)));
      }
      if (Af && S.isEmpty(Af)) Af = null;
      if (Ef && S.isEmpty(Ef)) Ef = null;
      if (!Af && !Ef) return [];
      // ---- thickness, and how steadily it stands ----
      const over = Af && Ef ? S.intersect(Ef, Af) : null, enOut = Ef ? (Af ? S.subtract(Ef, Af) : Ef) : null;
      const depthOf = d1 => [[Af && over ? S.subtract(Af, over) : Af, d1], [over, d1 + p.lift], [enOut, Af ? p.d2 : d1 + p.lift]];
      const massOf = d1 => {
        let m = 0, mx = 0, my = 0, mz = 0;
        for (const [f, d] of depthOf(d1)) if (f) for (const [x, y] of pts(f)) { m += d; mx += x * d; my += y * d; mz += d * d / 2; }
        return { m: m / g.k / g.k, x: mx / m, y: my / m, z: mz / m };
      };
      const U = union(), ub = fieldBox(U);
      let d1 = p.d1;
      if (p.autoT) d1 = Math.min(p.maxT, Math.max(6, Math.ceil(2 * (massOf(20).y - ub.y0) * Math.tan(p.stAng * D2R))));
      const M = massOf(d1), base = pts(U).filter(([, y]) => y < ub.y0 + 0.6);
      const sx0 = Math.min(...base.map(q => q[0])), sx1 = Math.max(...base.map(q => q[0])), h = Math.max(1, M.y - ub.y0);
      const depthAt = Af && base.some(([x, y]) => { const { W, H, k, ox, oy } = g, i = Math.floor((x - ox) * k), r = Math.floor(H - (y - oy) * k); return Af.f[r * W + i] > 0; }) ? d1 : p.d2;
      const ang = v => Math.atan2(v, h) / D2R;
      const dirs = [['اليمين', 'Right', ang(sx1 - M.x)], ['اليسار', 'Left', ang(M.x - sx0)], ['الأمام', 'Front', ang(depthAt - M.z)], ['الخلف', 'Back', ang(M.z)]];
      const weak = dirs.reduce((a, d) => (d[2] < a[2] ? d : a)), grams = Math.round(M.m / 1000 * 1.24 * 0.45);
      const ok = weak[2] >= p.stAng, H_ = Math.round(ub.y1 - ub.y0), area = Math.round((sx1 - sx0) * depthAt);
      const fix = ['الحل: زد السماكة، أو فعّل قص القاع ليصير الارتكاز أعرض، أو حرّك الإنجليزي بعكس جهة الميل.', 'Fix: make it thicker, cut a flat bottom for a wider footing, or move the English the other way.'];
      KIT_FOUND.set('bilingual', { stand: [0, 1].map(l => [
        (ok ? (l ? '✓ Stands steadily' : '✓ يقف بثبات') : (l ? `⚠ Stands, but a push to the ${weak[1].toLowerCase()} tips it over` : `⚠ يقف لكن أي دفعة نحو ${weak[0]} توقعه`))
          + (l ? ` — ${H_} mm tall, about ${grams} g (PLA, normal infill), footing ${area} mm².` : ` — ارتفاعه ${H_} مم، الوزن التقريبي ${grams} غ (PLA بتعبئة عادية)، مساحة الارتكاز ${area} مم².`),
        l ? `Tilt it takes before it falls (needed ${p.stAng}°):` : `زاوية الميل التي يتحملها قبل أن يسقط (المطلوب ${p.stAng}°):`,
        ...dirs.map(d => `${d[2] >= p.stAng ? '✓' : '✗'} ${d[l]}: ${Math.max(0, d[2]).toFixed(0)}°`),
        ...(ok ? [] : [fix[l]]),
        p.autoT ? (l ? `Automatic thickness: ${d1} mm.` : `السماكة التلقائية: ${d1} مم.`) : '',
      ].filter(Boolean).join('\n')) });
      // ---- parts: the white is joined into the red and printed as one piece ----
      const top = d1 + p.lift, mode = p.mode;
      const red = Af && (over && mode === 'thru' ? S.subtract(Af, over) : Af);
      // «يكمل بالأحمر للأخير»: as in the reference, the whole English gets a red body as deep as the Arabic,
      // and only its raised face (the «بروز» in front) is white
      const cap = mode === 'cap' && Af && Ef;
      const white = cap ? S.extrude(Ef, d1, top, 0) : Ef && S.merge([
        over ? S.extrude(S.offset(over, SEAM), mode === 'thru' ? 0 : d1, top, p.foot) : null,
        enOut ? S.extrude(enOut, 0, Af ? p.d2 : top, p.foot) : null,
      ].filter(Boolean));
      const redGeo = red && S.extrude(cap ? S.union(Af, Ef) : red, 0, d1, p.foot);
      return [
        redGeo && part('الاسم العربي', 'arabic', p.c1, redGeo),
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
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#16161a'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'حد الاسم', 'Name outline', '#16161a')),
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
      // as in the reference, the letter is stretched to 1.2 × its height in width
      const L0 = S.textItem(p.letter, p.lfont, { height: p.H }), L = S.textItem(p.letter, p.lfont, { height: p.H, sx: 1.2 * p.H / L0.w });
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
        font('lfont', 'خط الحرف', 'Letter font', 'graduate', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar']),
        rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 48, 30, 90),
        rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
        rng('lbold', 'سُمك خط الحرف كله (مم) — بالسالب أنحف', 'Whole letter stroke (mm) — negative = thinner', 1, -6, 3, 0.1),
        rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 1, 0, 3, 0.1),
        rng('cs', 'نعومة المنحنيات (مم) — 0 = مثل الخط الأصلي', 'Curve smoothing (mm) — 0 = as the font draws it', 0, 0, 8, 0.5),
        rng('slant', 'سُمك الخطوط المايلة (مم) — + أسمك / − أنحف', 'Slanted strokes (mm) — + thicker / − thinner', 0.75, -2, 2, 0.05),
        rng('up', 'سُمك الخطوط الواقفة (مم) — + أسمك / − أنحف', 'Upright strokes (mm) — + thicker / − thinner', -0.35, -2, 2, 0.05),
        txt('name', 'الاسم', 'Name', 'Name'),
        font('nfont', 'خط الاسم', 'Name font', 'pacifico', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey']),
        rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 90, 60, 140, 5),
        rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 62, 30, 85),
        rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 6, -20, 20),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.3, 0, 1.2, 0.1)),
      tab('الشكل', 'Shape',
        sel('pmode', 'طريقة الطباعة', 'How it prints', 'one', [['one', 'طبعة وحدة بكل الألوان (طابعة متعددة الألوان)', 'One multi-colour print'], ['two', 'طبعتين: الحرف لحاله والاسم لحاله ويتركّب', 'Two prints: the letter, and the name that fits into it']]),
        { ...rng('gap', 'الفراغ حول الاسم عند التركيب (مم)', 'Gap round the name piece (mm)', 0.15, 0.05, 0.4, 0.05), when: p => p.pmode === 'two' },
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
        rng('nw1', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 90, 60, 140, 5),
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
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8fcbe8'), col('c2', 'الاسم', 'Name', '#ffffff'), { ...col('c3', 'كتابة الاسم', 'Name text', '#1b2a41'), when: p => p.style === 'ln' }),
    ],
    async build(p, S) {
      if (p.style === 'ln') {
        return letterTag(S, { letter: p.letter, lfont: p.lf1, H: p.H, sx: p.sx1, lbold: 0, rc: 1, name: p.name, nfont: p.nf1,
          nw: p.nw1, ny: p.ny1, rot: p.rot1, nb: 0.6, T: p.T1, rimH: p.edge1 ? p.rimH1 : 0, rimW: 3, sw: p.sw1, sh: p.nh1, nameH: 1.2,
          pmode: p.pm1, gap: 0.2, apart: 22, ring: false, hr: 2, foot: 0, c1: p.c1, c2: p.c2, c3: p.c3, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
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
  ...GROUP_D_KITS,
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
    else if (c.type === 'img') out[c.k] = '';             // pictures are never saved, so a loaded design has none
    else if (c.type === 'btn' && c.def !== undefined) out[c.k] = Number.isInteger(v) ? Math.min(c.max ?? Infinity, Math.max(0, v)) : c.def;   // a count a button keeps
    if (c.type === 'rng') out[c.k] = Math.round(out[c.k] * 1000) / 1000;
  }
  return out;
}
