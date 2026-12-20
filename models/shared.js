// ===== Helpers shared by the models in models/*.js (shapes, controls, fields, outlines) =====
// Each model lives in its own file; what only one model uses lives in that file.
import { FONTS } from '../data.js';


// ---------- control helpers ----------
export const rng = (k, ar, en, def, min, max, step = 1) => ({ k, type: 'rng', label: [ar, en], def, min, max, step });
export const sel = (k, ar, en, def, opts) => ({ k, type: 'sel', label: [ar, en], def, opts });
export const font = (k, ar, en, def, keys) => ({ k, type: 'font', label: [ar, en], def, opts: keys });
export const txt = (k, ar, en, def, max = 30) => ({ k, type: 'text', label: [ar, en], def, max });
export const letter = (k, ar, en, def) => ({ k, type: 'letter', label: [ar, en], def });
export const chk = (k, ar, en, def) => ({ k, type: 'chk', label: [ar, en], def });
export const col = (k, ar, en, def) => ({ k, type: 'color', label: [ar, en], def });
export const tab = (ar, en, ...c) => ({ t: [ar, en], c });
export const tabIf = (when, ar, en, ...c) => ({ ...tab(ar, en, ...c), when });
export const FOOT = rng('foot', 'تصغير الطبقة الأولى (مم) — يمنع انتفاخها على السرير، 0 يلغيه', 'First-layer shrink (mm) — stops it bulging on the bed, 0 = off', 0.3, 0, 0.8, 0.05);
export const PRINT_TAB = tab('تحسينات الطباعة', 'Print fixes', FOOT);

// ---------- shared helpers for builds ----------
// Two solids of one part that only touch would share corners once the export
// welds vertices, leaving edges with 3–4 faces that slicers report as errors.
// So pieces stacked on (or set beside) each other overlap by this much instead.
export const SEAM = 0.02;
export const box = items => {          // items: [{ cx, cy, bw, bh, pad }]
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const it of items) {
    const p = it.pad ?? 0;
    b.x0 = Math.min(b.x0, it.cx - it.bw / 2 - p); b.x1 = Math.max(b.x1, it.cx + it.bw / 2 + p);
    b.y0 = Math.min(b.y0, it.cy - it.bh / 2 - p); b.y1 = Math.max(b.y1, it.cy + it.bh / 2 + p);
  }
  return b;
};
export const part = (label, file, color, geometry, group = 'Model') => (geometry ? { label, file, color, geometry, group } : null);
// The model as it goes together after printing, shown beside the print layout (parts.assembled): a
// copy of each part moved into place by place(file, geometry), which returns it (moved or as it is) or
// null to leave it out. `open`: the model opens showing it, as its photo does.
export function assembled(out, place, open = false) {
  out = out.filter(Boolean);
  out.assembled = out.map(x => { const g = place(x.file, x.geometry.clone()); return g && { ...x, geometry: g }; }).filter(Boolean);
  if (open) out.openAssembled = true;
  return out;
}
// Stands a piece printed face up on its bottom edge (its lowest y), its face to the front.
export const upright = g => g.rotateX(Math.PI / 2);
// Stands a piece printed face up, `T` thick, in a stand's slot (slotStand's .slot), its edge at y = y0.
export const inSlot = (g, slot, y0, T) => upright(g).translate(0, slot.y + T / 2, slot.z - y0);
// A button in a panel: act(state, found) returns the settings it changes.
export const btn = (k, ar, en, act) => ({ k, type: 'btn', label: [ar, en], act });

// A letter with a name across it, as a flat keychain or tag.
// Shared by «ميدالية حرف واسم» and the first style of «حرف كبير مع اسم».
// Smooths a shape's curves by blurring its distance field over about `mm` (straight edges stay put).
export function smoothField(S, a, mm) {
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
// `slant` mm on each side (horizontal strokes keep their width). The weights change smoothly with the
// edge's direction as the reference's do: upright fully below 8°, none past 20°; slanted fully from 28°
// to 62°, none below 12° or past 78°.
export function strokeBold(S, a, up, slant) {
  if (!up && !slant) return a;
  const { W, H } = a.g, f = new Float32Array(a.f.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const gx = a.f[x < W - 1 ? i + 1 : i] - a.f[x > 0 ? i - 1 : i], gy = a.f[y < H - 1 ? i + W : i] - a.f[y > 0 ? i - W : i];
    const deg = Math.atan2(Math.abs(gy), Math.abs(gx)) * 180 / Math.PI;   // 0 = an upright stroke's side, 90 = a flat one's
    const ss = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    f[i] = a.f[i] + up * (1 - ss(8, 20, deg)) + slant * ss(12, 28, deg) * (1 - ss(62, 78, deg));
  }
  return S.redist({ g: a.g, f });
}

export async function letterTag(S, o) {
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
  const out = [
    part(o.labels[0], 'letter', o.c1, S.merge(letterGeo), two ? 'Letter' : undefined),
    B && part(o.labels[1], 'backing', o.c2, S.extrude(S.subtract(B, Nf), 0, T + o.sh - floor, o.foot)?.translate(0, dy, 0), grp),
    Nf && part(o.labels[2], 'name', o.c3, S.extrude(Nf, 0, T + o.sh + o.nameH - floor, o.foot)?.translate(0, dy, 0), grp),
  ].filter(Boolean);
  // o.asm, put together: the name piece printed apart dropped into its pocket, on the floor there
  return o.asm && two ? assembled(out, (f, g) => (f === 'letter' ? g : g.translate(0, -dy, floor))) : out;
}

// ===== Group B: flat plates with text and symbols =====
export const ALL_FONTS = Object.keys(FONTS).filter(k => !FONTS[k].extra);
export const SYMBOLS = [['none', 'بدون', 'None'], ['heart', 'قلب', 'Heart'], ['star', 'نجمة', 'Star'], ['moon', 'هلال', 'Crescent'],
  ['crescentStar', 'هلال ونجمة', 'Crescent and star'], ['sun', 'شمس', 'Sun'], ['crown', 'تاج', 'Crown'], ['gem', 'جوهرة', 'Gem'],
  ['flower', 'وردة', 'Flower'], ['leaf', 'ورقة شجر', 'Leaf'], ['seedling', 'نبتة', 'Seedling'], ['cloud', 'غيمة', 'Cloud'],
  ['drop', 'قطرة', 'Drop'], ['note', 'نوتة موسيقية', 'Music note'], ['paw', 'أثر قطة', 'Paw print'], ['sparkle', 'لمعة', 'Sparkle'],
  ['house', 'بيت', 'House'], ['lantern', 'فانوس', 'Lantern'], ['forkKnife', 'شوكة وسكين', 'Fork and knife'], ['wifi', 'واي فاي', 'Wi-Fi'],
  ['handset', 'سماعة هاتف', 'Phone handset'], ['pin', 'دبوس موقع', 'Map pin'], ['palm', 'نخلة', 'Palm tree'], ['star8', 'نجمة ثمانية', 'Eight-point star'],
  ['butterfly', 'فراشة', 'Butterfly'], ['bow', 'فيونكة', 'Bow'], ['tulip', 'توليب', 'Tulip'], ['plane', 'طائرة', 'Plane'], ['book', 'كتاب', 'Book'],
  ['coffee', 'فنجان قهوة', 'Coffee cup'], ['gamepad', 'يد تحكم', 'Game controller'], ['ball', 'كرة', 'Ball'], ['chat', 'فقاعة رسالة', 'Chat bubble']];
export const symSel = (k, ar, en, def) => sel(k, ar, en, def, SYMBOLS);
// The reference's 127 icons for the sign and the clicker (Tabler, filled): [key, Arabic, English]
export const TABLER_ICONS = [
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
export const PLATES = {
  rect: ['مستطيل بزوايا ناعمة', 'Rounded rectangle'], square: ['مربع حاد', 'Square'], squircle: ['مربع ناعم', 'Soft square'], pill: ['كبسولة', 'Pill'],
  circle: ['دائرة', 'Circle'], oval: ['بيضاوي', 'Oval'], hexagon: ['سداسي', 'Hexagon'], octagon: ['ثماني', 'Octagon'],
  diamond: ['معيّن', 'Diamond'], heart: ['قلب', 'Heart'], star: ['نجمة', 'Star'], star8: ['نجمة ثمانية', 'Eight-point star'],
  shield: ['درع', 'Shield'], arch: ['قوس', 'Arch'], cloud: ['غيمة', 'Cloud'], seal: ['ختم مسنّن', 'Scalloped seal'],
  scallop8: ['وردة', 'Flower'], flower12: ['زهرة ١٢ بتلة', '12-petal flower'], house: ['بيت', 'House'],
  bubble: ['فقاعة كلام', 'Speech bubble'], leaf: ['ورقة شجر', 'Leaf'], tag: ['بطاقة تعليق', 'Tag'],
};
export const plateSel = (k, ar, en, def, keys) => sel(k, ar, en, def, keys.map(x => [x, ...PLATES[x]]));
export const STYLES = [['classic', 'كلاسيكي: اسم بارز على قاعدة', 'Classic: raised name on a base'],
  ['puffy', 'فقاعي منفوخ (حروف مدوّرة كاملة)', 'Puffy bubble (fully rounded letters)'],
  ['sticker', 'ستيكر مسطّح (قاعدة بيضاء وحروف ملونة)', 'Flat sticker (white base, coloured letters)']];
// Text h mm high, narrowed to maxW if it is wider; null when empty.
export function fit(S, text, font, h, maxW, o = {}) {
  const t = (text ?? '').trim();
  if (!t) return null;
  const it = S.textItem(t, font, { height: h, ...o });
  return maxW && it.w > maxW ? S.textItem(t, font, { width: maxW, ...o }) : it;
}
// Centres of lines stacked top to bottom with `gap` mm between them, the block centred on y0.
export function stack(items, gap, y0 = 0) {
  const live = items.filter(Boolean);
  let y = y0 + (live.reduce((s, it) => s + it.bh, 0) + gap * Math.max(0, live.length - 1)) / 2;
  return items.map(it => { if (!it) return 0; const c = y - it.bh / 2; y -= it.bh + gap; return c; });
}
export const sq = (S, g, x, y, w, h) => S.draw(g, c => c.fillRect(x - w / 2, y - h / 2, w, h));   // rectangle centred on (x, y)
export function fieldBox(a) {
  const { W, H, k, ox, oy } = a.g, b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
  for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) {
    if (a.f[r * W + i] <= 0) continue;
    const x = ox + (i + 0.5) / k, y = oy + (H - r - 0.5) / k;
    if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
  }
  return b;
}
// A name on a base that follows the letters, with a keyring loop or a cable clip.
// Shared by «ميدالية الاسم» and «وسم اسم للشاحن».
export async function nameTag(S, o) {
  const name = (o.caps ? o.name.toUpperCase() : o.name).trim();
  if (!name) return [];
  await S.loadFont(o.font, name);
  // o.ref (the classic medallion): the name drawn with a pen at least 0.7 mm wide, half of it outside, as the reference
  const puff = o.style === 'puffy' ? o.puff : 0, grow = o.ref ? Math.max(o.bold, 0.7) / 2 : o.bold + puff;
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
  let base = o.ref ? S.offset(Tf, margin) : S.close(S.offset(Tf, margin), 1.5);
  // a bar along the middle of the name keeps separate letters and dots joined
  if (lettersOnly && o.bar) base = S.union(base, sq(S, g, 0, 0, N.w, Math.max(1.4, o.size * 0.12)));
  if (clip) return cablePieces(S, o, g, Tf, base);
  if (rc && o.ref && where !== 'top') {
    // as the reference: the ring's hole 1.5 mm past the ink's end (its wall 1 mm into the name without a
    // base), level with the ink's middle, and a line from its centre to the nearest ink holds it on
    const ib = fieldBox(Tf), sd = where === 'right' ? 1 : -1, off = lettersOnly ? R - 1 : hole + 1.5;
    const rx = sd > 0 ? ib.x1 + off : ib.x0 - off, ry = (ib.y0 + ib.y1) / 2;
    let nx = rx, ny = ry, bd = Infinity;
    const { W, H, k, ox, oy } = Tf.g;
    for (let r = 0; r < H; r += 2) for (let i = 0; i < W; i += 2) {
      if (Tf.f[r * W + i] <= 0) continue;
      const x = ox + (i + 0.5) / k, y = oy + (H - r - 0.5) / k, e = (x - rx) ** 2 + (y - ry) ** 2;
      if (e < bd) { bd = e; nx = x; ny = y; }
    }
    const link = S.draw(g, c => { c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineWidth = Math.max(1.6, o.wall + 0.5); c.beginPath(); c.moveTo(rx, ry); c.lineTo(nx, ny); c.stroke(); });
    base = S.subtract(S.union(base, link, S.circle(g, rx, ry, R)), S.circle(g, rx, ry, hole));
  } else if (rc) {
    base = S.subtract(S.union(base, S.circle(g, rc[0], rc[1], R)), S.circle(g, rc[0], rc[1], hole));
  }
  const T = o.T, top = T + o.relief;
  return [part(o.labels[0], 'base', o.c1, S.extrude(base, 0, T, o.foot)),
    part(o.labels[1], 'name', o.c2, S.extrude(Tf, T - SEAM, top))].filter(Boolean);
}

// «نيم تاج للشاحن»: two pieces that slide together round the cable, printed without supports.
// Across the tag (y, z) both pieces have one section all along their length: the base is a plate with a
// rail whose sides lean out (a dovetail, 1 in 3) and whose top holds the lower part of a round channel;
// the cap is a slab with the matching slot, `fit` wider, and the rest of the channel, so a cable d mm thick
// lies in a full circle. Each piece is that section cut to the tag's outline, made as one smooth surface,
// its outer edge rounded 0.4 mm (the base's bottom edge, the cap's top edge).
export function cablePieces(S, o, g, Tf, outline) {
  const { d, fit, cap } = o.clip, R0 = d / 2 + 0.1, hr = 1.8, ht = R0 + 1.35, hb = ht - 0.6, sl = (ht - hb) / hr, q = Math.hypot(1, sl);
  const tb = Math.max(o.T, R0 - hr - fit + 1.3), zc = tb + hr, zcc = zc + fit, zt = zcc + R0 + 1.5 + cap, FR = 0.4;
  // the outline gets a bar along the name as wide as the rail and its walls, so the channel always has room
  const bar = 2 * (ht + fit * q + 1.4), nb = fieldBox(Tf), x0 = nb.x0 - o.margin, x1 = nb.x1 + o.margin;
  outline = S.close(S.union(outline, S.draw(g, c => { c.beginPath(); c.roundRect(x0, -bar / 2, x1 - x0, bar, bar / 2); c.fill(); })), 1.2);
  const tube = (y, z) => Math.hypot(y, z - zcc) - R0;                       // > 0 outside the cable
  const baseSec = (y, z) => {
    const a = Math.abs(y), slab = Math.min(z, tb - z), rail = Math.min(z - (tb - 0.5), zc - z, (hb + sl * (z - tb) - a) / q);
    return Math.min(Math.max(slab, rail), tube(y, z));
  };
  const capSec = (y, z) => {
    const a = Math.abs(y), slab = Math.min(z - (tb + fit), zt - z), slot = Math.min(z - (tb + fit - 0.5), zcc - z, (hb + sl * (z - tb) + fit * q - a) / q);
    return Math.min(slab, -slot, tube(y, z));
  };
  const xs = [], ys = [], v = 0.2, vz = 0.1;
  const ob = fieldBox(outline);
  for (let x = ob.x0 - 3 * v; x <= ob.x1 + 3 * v; x += v) xs.push(x);
  for (let y = ob.y0 - 3 * v; y <= ob.y1 + 3 * v; y += v) ys.push(y);
  const nx = xs.length, ny = ys.length, D = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[i + nx * j] = S.value(outline, xs[i], ys[j]);
  const piece = (sec, z0, z1, edge) => {
    const zs = []; for (let z = z0 - 2 * vz; z <= z1 + 2 * vz; z += vz) zs.push(z);
    const nz = zs.length;
    const f = (e, dd, z) => {
      const ez = edge(z);
      let r = Math.min(dd, e);
      if (dd < FR && ez < FR) r = Math.min(r, FR - Math.hypot(FR - dd, FR - ez));
      return r;
    };
    const layer = (k, F) => {
      for (let j = 0; j < ny; j++) {
        const e = sec(ys[j], zs[k]);
        for (let i = 0; i < nx; i++) F[i + nx * j] = k === 0 || k === nz - 1 || j === 0 || j === ny - 1 || i === 0 || i === nx - 1 ? -1 : f(e, D[i + nx * j], zs[k]);
      }
    };
    const geo = S.iso(layer, nx, ny, nz, (i, j, k) => [xs[i], ys[j], zs[k]], (x, y, z) => f(sec(y, z), S.value(outline, x, y), z));
    if (!geo) return null;
    geo.userData.smooth = true;
    return S.merge([geo]);
  };
  const baseG = piece(baseSec, 0, zc, z => z), capG0 = piece(capSec, tb + fit, zt, z => zt - z);
  // the name stands on the cap's top: 0.6 mm in the flat sticker style, puffed up in the puffy one
  const nameF = S.intersect(Tf, S.offset(outline, -0.5)), up = o.style === 'sticker' ? 0.6 : o.relief * (o.style === 'puffy' ? 1.6 : 1);
  const nameG0 = S.extrude(nameF, zt - SEAM, zt + up);
  // laid out for printing: the cap beside the base, slot down on the bed; or lifted over the base to show the fit
  const [dy, dz] = o.explode ? [0, 12] : [-(ob.y1 - ob.y0 + 8), -(tb + fit)];
  return assembled([
    part(o.labels[0], 'base', o.c1, baseG, 'Base'),
    part(o.labels[1], 'cap', o.c1, capG0?.translate(0, dy, dz), 'Cap'),
    part(o.labels[2], 'name', o.c2, nameG0?.translate(0, dy, dz), 'Cap'),
  ], (f, g2) => (f === 'base' ? g2 : g2.translate(0, -dy, -dz)));
}

// 5×7 block letters: per character, seven rows of five bits (base 32).
export const PIXEL_FONT = Object.fromEntries(('Aehhvhhh Buhhuhhu Cehggghe Duhhhhhu Evgguggv Fvgguggg Gehgnhhf Hhhhvhhh Ie44444e J72222ic '
  + 'Khikokih Lggggggv Mhrllhhh Nhhpljhh Oehhhhhe Puhhuggg Qehhhlid Ruhhukih Sfgge11u Tv444444 Uhhhhhhe Vhhhhha4 Whhhllla '
  + 'Xhha4ahh Yhhha444 Zv1248gv 0ehjlphe 14c4444e 2eh1248v 3v2421he 426aiv22 5vgu11he 668guhhe 7v124888 8ehhehhe 9ehhf12c '
  + '-000v000 .0000004 !4444404 ?eh12404')
  .split(' ').map(s => [s[0], [...s.slice(1)].map(ch => parseInt(ch, 32))]));
// Block letters laid out on the reference's measures: a letter is 32 units tall (digits and ! ? 25, standing
// on the same line), each character as many units wide as there (M and W wide, I narrow), a unit H/32 mm
// tall and `wx` times that wide, and `gap` × 4 units between characters. Our own 5 × 7 designs fill each
// box, each square grown by `bold` of itself on every side (kept inside the box), so the strokes are
// as heavy as the reference's stone letters and diagonals join. Returns the cells (x, y, w, h: mm,
// y up, the name centred) per character, the runs of its bottom row, and the total width.
const PIX_W = { A: 20, B: 20, C: 19, D: 20, E: 20, F: 20, G: 20, H: 20, I: 8, J: 20, K: 20, L: 17, M: 28, N: 23, O: 19, P: 19,
  Q: 23, R: 20, S: 20, T: 19, U: 19, V: 19, W: 29, X: 19, Y: 20, Z: 20, 1: 11, 4: 20, '!': 6, '?': 15, ' ': 10, '-': 12, '.': 7 };
export function pixelText(text, H, wx, gap, bold = 0.35) {
  const chars = [...text.toUpperCase()].filter(ch => PIXEL_FONT[ch] || ch === ' '), u = H / 32, gu = Math.round(gap * 4);
  const boxes = chars.map(ch => ({ ch, w: (PIX_W[ch] ?? 16) * u * wx, h: (/[0-9!?]/.test(ch) ? 25 : 32) * u }));
  const W = boxes.reduce((a, b) => a + b.w, 0) + Math.max(0, boxes.length - 1) * gu * u * wx;
  let x = -W / 2;
  for (const b of boxes) {
    const cw = b.w / 5, ch = b.h / 7, rows = PIXEL_FONT[b.ch] ?? [];
    b.x0 = x; b.cells = [];
    const ex = cw * bold, ey = ch * bold, y0 = -H / 2, x1 = x + b.w, y1 = y0 + b.h;
    rows.forEach((bits, r) => {
      for (let i = 0; i < 5; i++) {
        if (!(bits & (16 >> i))) continue;
        const a = Math.max(x, x + i * cw - ex), c = Math.max(y0, y0 + (6 - r) * ch - ey);
        b.cells.push([a, c, Math.min(x1, x + (i + 1) * cw + ex) - a, Math.min(y1, y0 + (7 - r) * ch + ey) - c]);
      }
    });
    // the runs of its bottom row (where a tab can go under it)
    b.feet = [];
    for (let i = 0, last = rows[6] ?? 0; i < 5;) {
      if (!(last & (16 >> i))) { i++; continue; }
      let e = i; while (e < 5 && last & (16 >> e)) e++;
      b.feet.push([Math.max(x, x + i * cw - ex), Math.min(x1, x + e * cw + ex)]); i = e;
    }
    x += b.w + gu * u * wx;
  }
  return { boxes: boxes.filter(b => b.cells.length), W };
}

// ===== Group C: plates with special content (QR code, car plate) =====
// A block with a slot for a plaque to stand in, printed below the plaque on the bed.
export function slotStand(S, { W, H, slotW, bx = 0, bw, bh, sd, clr, extra = 10, apart = 10 }, color) {
  const Lb = W + extra + bx, by = -H / 2 - apart - bw / 2;
  const g = S.grid({ x0: -Lb / 2 - 2, y0: by - bw / 2 - 2, x1: Lb / 2 + 2, y1: by + bw / 2 + 2 });
  const blk = S.draw(g, c => { c.beginPath(); c.roundRect(-Lb / 2, by - bw / 2, Lb, bw, 4); c.fill(); });
  const p = part('القاعدة', 'stand', color, S.merge([S.extrude(blk, 0, bh - sd),
    S.extrude(S.subtract(blk, sq(S, g, 0, by, W + 2 * clr, slotW)), bh - sd - SEAM, bh)]), 'Stand');
  return Object.assign(p, { slot: { y: by, z: bh - sd } });          // where a piece stands in it
}
export const SOCIAL_URL = { instagram: 'https://instagram.com/', x: 'https://x.com/', tiktok: 'https://www.tiktok.com/@', snapchat: 'https://www.snapchat.com/add/', youtube: 'https://www.youtube.com/@' };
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
// ===== Group D: models with their own geometry =====
// Pictures picked in an image control, by `${kit}.${key}`. Kept in memory only (script.js fills it).
export const KIT_IMAGES = new Map();
// What the last build of a model found that the panel shows (e.g. the clicker's picture colours), by kit.
export const KIT_FOUND = new Map();
// A button: on click its act(p, found) gives the settings to change.
export const img = (k, ar, en) => ({ k, type: 'img', label: [ar, en], def: '' });
export const PIC_MODES = [['dark', 'الأجزاء الداكنة', 'The dark parts'], ['light', 'الأجزاء الفاتحة', 'The light parts'], ['alpha', 'كل ما ليس شفافًا', 'Everything not transparent']];
export const picField = (S, g, pic, cx, cy, w, mode, level = 50, rot = 0) => S.image(g, pic, cx, cy, w, { mode: mode === 'alpha' ? 'alpha' : 'dark', invert: mode === 'light', level: level / 100, rot });
export const rand = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
// ---- a picture made printable in several colours: crop, colour adjustments, background removal,
// then the colours reduced to a few (k-means) and each one turned into a mask ----
export const PIC_IDS = new WeakMap();
export let picCount = 0;
export const PIC_CACHE = new Map();
export const smooth01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const hex2 = v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0');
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
// Characters drawn one by one at one shared size (at most maxW wide each) and on one baseline:
// draw each at (x, line + it.base), where line = centre − base.
export function glyphs(S, chars, font, h, maxW = Infinity) {
  const row = S.textItem(chars.join(''), font, { height: h });
  let k = row.k;
  for (const ch of chars) k = Math.min(k, row.k * maxW / S.textItem(ch, font, { k: row.k }).w);
  return { items: chars.map(ch => S.textItem(ch, font, { k })), base: row.base * k / row.k };
}
