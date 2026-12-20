import { SEAM, col, fieldBox, fit, font, part, rand, rng, sel, tab, txt } from './shared.js';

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


// Small marks of a calligraphy panel (a slanted stroke like a fatha, a diamond, a small ring), set by a seeded
// shuffle into the empty spaces of `ink` (a field) between y0 and y1 and inside [x0, x1], at most n of them,
// each `room` to `room` + 2.5 mm from the letters (in their gaps, not out in the open) and apart. Returns a drawing.
function marks(S, ink, box, n, size, seed) {
  if (!n) return null;
  const rnd = rand(seed), cand = [];
  for (let y = box.y0; y <= box.y1; y += 0.9) for (let x = box.x0; x <= box.x1; x += 0.9) cand.push([x, y, rnd()]);
  cand.sort((a, b) => a[2] - b[2]);
  const put = [], room = 1.5 + size / 2;
  for (const [x, y] of cand) {
    if (put.length >= n) break;
    const v = S.value(ink, x, y, -9);
    if (v > -room || v < -room - 2.5 || put.some(([u, v]) => Math.hypot(u - x, v - y) < size * 2.2)) continue;
    put.push([x, y, put.length % 3]);
  }
  return c => put.forEach(([x, y, kind]) => {
    c.save(); c.translate(x, y); c.beginPath();
    if (kind === 0) { c.rotate(0.45); c.roundRect(-size / 2, -size * 0.14, size, size * 0.28, size * 0.14); c.fill(); }
    else if (kind === 1) { const r = size * 0.32; c.moveTo(0, r); c.lineTo(r * 0.7, 0); c.lineTo(0, -r); c.lineTo(-r * 0.7, 0); c.closePath(); c.fill(); }
    else { c.arc(0, 0, size * 0.3, 0, Math.PI * 2); c.arc(0, 0, size * 0.3 - 0.45, 0, Math.PI * 2, true); c.fill(); }
    c.restore();
  });
}
// Text drawn as a broad pen writes it: the letters swept along a 45° line `L` mm long, so strokes running one way
// come out thick and the other way thin.
const penText = (c, it, x, y, L) => {
  const n = Math.max(1, Math.ceil(L * 12)), cs = Math.SQRT1_2;
  for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * L; it.draw(c, x + u * cs, y + u * cs, 0.2); }
};

const LAND = { crescent: true, corners: true };
// An eight-pointed star of lines (the star polygon {8/3}) round (x, y), `r` to its points, and a ring inside it
function rose(c, x, y, r, lw) {
  c.lineWidth = lw; c.lineJoin = 'round'; c.beginPath();
  for (let i = 0; i <= 8; i++) { const a = (i * 3 * Math.PI) / 4 + Math.PI / 8; (i ? c.lineTo : c.moveTo).call(c, x + r * Math.cos(a), y + r * Math.sin(a)); }
  c.stroke(); c.beginPath(); c.arc(x, y, r * 0.4, 0, Math.PI * 2); c.stroke();
}
// a small solid eight-pointed star: two squares, one turned 45°
function star8(c, x, y, r) {
  for (const t of [0, Math.PI / 4]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = t + (i * Math.PI) / 2; (i ? c.lineTo : c.moveTo).call(c, x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); c.fill(); }
}
// The two "across" styles (our own drawings): the card read turned on its side, the slot at the bottom of the
// writing. «عيدكم مبارك» and the name sit right of the slot, clear of it; a crescent and a band of star lattice at
// one end, or star roses in the four corners. Parts: the card, the pattern (0.6 mm), the crescent (0.4 mm) and
// the writing (1 mm), each a colour of its own.
function landscape(S, p, g, card, nm, nameFont, [sx0, sy0, sw, sh]) {
  const { W, L } = p, T = 2, TZ = 1, sc = p.ns / 100;
  // reading frame: u along the card (its top on the left), v across it (the slot below)
  const v0 = sx0 + sw + 2, v1 = W / 2 - 3, vc = (v0 + v1) / 2, vh = v1 - v0;
  const turned = fn => S.draw(g, c => { c.save(); c.rotate(-Math.PI / 2); fn(c); c.restore(); });
  const cres = p.eid === 'crescent', uc = cres ? 10 : 0;
  const E = fit(S, 'عيدكم مبارك', 'amiri', vh * 0.62, L * (cres ? 0.55 : 0.6));
  let writing = turned(c => penText(c, E, uc, vc + 5, 0.06 * E.bh));
  if (nm.trim()) {
    const N = fit(S, nm, nameFont, Math.min(9, vh * 0.22) * sc, L * 0.45 * sc);
    writing = S.union(writing, turned(c => (p.nmode === 'font' ? N.draw(c, uc, v0 + 5.5, 0.25) : penText(c, N, uc, v0 + 5.5, N.bh * 0.09))));
  }
  // nothing on the slot's tongue: the room is the card less the slot and a rim round it
  const room = S.subtract(S.offset(card, -0.6), S.draw(g, c => { c.beginPath(); c.roundRect(sx0 - 0.8, sy0 - 0.8, sw + 1.6, sh + 1.6, sw / 2 + 0.8); c.fill(); }));
  const clear = S.offset(writing, 0.5);
  writing = S.intersect(writing, room);
  let pat, moon = null;
  if (cres) {
    // the band: a lattice of line stars over the first 0.3 of the card, closed by a line
    const ub = -L / 2 + L * 0.3, st = 9;
    pat = turned(c => {
      c.save(); c.beginPath(); c.rect(-L / 2 - 1, -W / 2 - 1, ub + L / 2 + 1, W + 2); c.clip();
      // eight-pointed stars whose points touch, leaving crosses between them
      c.lineWidth = 0.9; c.lineJoin = 'round';
      for (let u = ub - st / 2; u > -L / 2 - st; u -= st) for (let v = -Math.ceil(W / 2 / st) * st; v <= W / 2 + st; v += st) {
        for (const t of [0, Math.PI / 4]) { c.beginPath(); for (let i = 0; i < 4; i++) { const a = t + (i * Math.PI) / 2, r = st / 2; (i ? c.lineTo : c.moveTo).call(c, u + r * Math.cos(a), v + r * Math.sin(a)); } c.closePath(); c.stroke(); }
        star8(c, u, v, 1.1);
      }
      c.restore(); c.lineWidth = 1.2; c.beginPath(); c.moveTo(ub, -W / 2 - 1); c.lineTo(ub, W / 2 + 1); c.stroke();
    });
    // the crescent behind the words, opening up and to the right
    const R = vh * 0.44, mu = uc + 2, mv = vc + 1;
    moon = S.subtract(turned(c => { c.beginPath(); c.arc(mu, mv, R, 0, Math.PI * 2); c.fill(); }),
      turned(c => { c.beginPath(); c.arc(mu + R * 0.34, mv + R * 0.22, R * 0.86, 0, Math.PI * 2); c.fill(); }));
    moon = S.subtract(S.intersect(moon, room), clear);
  } else {
    // a rose in each corner, with two small stars beside it along the edges
    const du = L / 2 - 9, dv = W / 2 - 8;
    pat = turned(c => {
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        const u = su * du, v = sv * dv;
        rose(c, u, v, 10, 1.1); star8(c, u, v, 2);
        star8(c, u - su * 14.5, v, 2.6); star8(c, u, v - sv * 13.5, 2.6);
      }
    });
  }
  pat = S.subtract(S.intersect(pat, room), moon ? S.union(clear, S.offset(moon, 0.3)) : clear);
  return [
    part('البطاقة', 'card', p.c1, S.extrude(card, 0, T)),
    part('الزخرفة', 'pat', p.c3, S.extrude(pat, T - SEAM, T + 0.6)),
    moon && part('الهلال', 'moon', p.c4, S.extrude(moon, T - SEAM, T + 0.4)),
    part('عيدكم مبارك والاسم', 'top', p.c2, S.extrude(writing, T - SEAM, T + TZ)),
  ].filter(Boolean);
}

// «بطاقة العيدية بالاسم»: a card with a slot for the folded money (a tongue at its bottom holds the note), and,
// raised 1 mm in one colour, a calligraphy panel of «عيد مبارك» and the name under it. Sizes as in the reference;
// the panel is our own: the words set by a broad pen, with small marks in its empty spaces.
export const eidCard = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name',
      txt('name', 'الاسم (يطلع تحت عيد مبارك)', 'Name (under Eid Mubarak)', 'دلال', 16),
      sel('nmode', 'نوع خط الاسم', 'Name lettering', 'pen', [['pen', 'بقلم الخطاط (عريض ورفيع)', 'Calligraphy pen (thick and thin)'], ['font', 'خط من القائمة', 'A font from the list']]),
      { ...font('font', 'خط الاسم', 'Name font', 'ruqaa', ['amiriquran', 'katibeh', 'ruqaa', 'gulzar', 'nastaliq', 'amiri', 'scheherazade', 'lateef', 'mirza', 'qahiri', 'ruwudu', 'harmattan', 'reemkufi', 'kufam', 'rakkas', 'marhey', 'lalezar']), when: p => p.nmode === 'font' },
      sel('harakat', 'تشكيل الاسم (الحركات)', 'Name diacritics', 'auto', [['auto', 'تلقائي للأسماء الشائعة — وأي اسم اكتب حركاته بنفسك', 'Automatic for common names — type them yourself for any other'], ['none', 'بدون تشكيل', 'None']]),
      sel('deco', 'زخرفة حول الاسم', 'Marks round the name', 'none', [['full', 'كاملة', 'Full'], ['light', 'خفيفة', 'Light'], ['none', 'بدون', 'None']]),
      rng('ns', 'حجم الاسم %', 'Name size %', 100, 60, 130)),
    tab('عيد مبارك', 'Eid Mubarak',
      sel('eid', 'شكل «عيد مبارك»', '“Eid Mubarak” style', 'round', [['round', 'مدوّر: كلمتين فوق بعض (الأساسي)', 'Round: the two words stacked (default)'],
        ['marks', 'مدوّر مزخرف بالحركات', 'Round, with marks'], ['line', 'سطر أفقي بنقاط', 'One line with dots'],
        ['ruqaa', 'سطر بخط الرقعة', 'One line in Ruqaa'], ['reemkufi', 'سطر بالكوفي', 'One line in Kufi'],
        ['crescent', 'عيدكم مبارك بالعرض مع هلال وزخرفة إسلامية على الطرف', 'Across: Eid Mubarak with a crescent and a star band at one end'],
        ['corners', 'عيدكم مبارك بالعرض مع زخارف الأركان', 'Across: Eid Mubarak with star roses in the corners']]),
      { ...rng('el', 'طول «عيد مبارك» % (أقل = أقل مطّ)', '“Eid Mubarak” length % (less = less stretch)', 86, 70, 100), when: p => !LAND[p.eid] }),
    tab('المقاس', 'Size',
      rng('W', 'العرض (مم)', 'Width (mm)', 60.5, 55, 75, 0.5),
      rng('L', 'الطول (مم)', 'Length (mm)', 100, 90, 120)),
    tab('الألوان', 'Colours', col('c1', 'البطاقة', 'Card', '#f4f1ea'), col('c2', 'الكتابة', 'Writing', '#b8962e'),
      { ...col('c3', 'الزخرفة', 'Pattern', '#1b2a5c'), when: p => LAND[p.eid] }, { ...col('c4', 'الهلال', 'Crescent', '#17191c'), when: p => p.eid === 'crescent' }),
  ],
  async build(p, S) {
    const { W, L } = p, T = 2, TZ = 1, round = p.eid === 'round' || p.eid === 'marks';
    const eidFont = p.eid === 'ruqaa' || p.eid === 'reemkufi' ? p.eid : 'amiri', land = LAND[p.eid];
    const nm = p.harakat === 'auto' ? withHarakat(p.name) : p.name.replace(/[\u064B-\u0652]/g, '');
    const nameFont = p.nmode === 'font' ? p.font : 'amiriquran';
    await Promise.all([S.loadFont(nameFont, nm || 'ا'), S.loadFont(eidFont, 'عيدكم مبارك')]);
    const g = S.grid({ x0: -W / 2 - 2, y0: -L / 2 - 2, x1: W / 2 + 2, y1: L / 2 + 2 });
    // the card, with the slot 9.1 mm wide and 0.788 of the length, 3.3 mm from the left edge, and a tongue 2.3 mm wide
    // standing in it from its bottom end
    const sx0 = -W / 2 + 3.3, sw = 9.1, sh = L * 0.788, sy0 = -sh / 2;
    const cardF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -L / 2, W, L, 5); c.fill(); });
    const card = S.union(S.subtract(cardF, S.draw(g, c => { c.beginPath(); c.roundRect(sx0, sy0, sw, sh, sw / 2); c.fill(); })),
      S.draw(g, c => { c.beginPath(); c.roundRect(sx0 + sw / 2 - 1.15, sy0 - 1, 2.3, sh * 0.89 + 1, 1.15); c.fill(); }));
    if (land) return landscape(S, p, g, card, nm, nameFont, [sx0, sy0, sw, sh]);
    // the writing's room: from 3 mm right of the slot to 3 mm from the right edge
    const ax0 = sx0 + sw + 3, ax1 = W / 2 - 3, aw = ax1 - ax0, cx = (ax0 + ax1) / 2, sq = p.el / 100;
    // «عيد مبارك»: stacked (عيد over مبارك, the lines overlapping) in a box 0.47 of the card long, or one line
    let panel, bot;
    if (round) {
      // each word as wide as the room allows (عيد 0.72 of it), squeezed to `el`, مبارك overlapping عيد by 0.3
      // of its height; the block shrunk if it is taller than 0.47 of the card
      const A0 = S.textItem('عيد', eidFont, { width: aw * 0.72, sx: sq }), B0 = S.textItem('مبارك', eidFont, { width: aw, sx: sq });
      const lap = 0.3, hh = A0.h + B0.h * (1 - lap), s = Math.min(1, L * 0.47 / hh), top = L / 2 - 5;
      const A = S.textItem('عيد', eidFont, { k: A0.k * s, sx: sq }), B = S.textItem('مبارك', eidFont, { k: B0.k * s, sx: sq });
      const yA = top - A.h / 2, yB = top - hh * s + B.h / 2, pen = 0.05 * B.h;
      panel = c => { penText(c, A, cx + (aw - A.w) / 2, yA, pen); penText(c, B, cx - (aw - B.w) / 2, yB, pen); };
      bot = top - hh * s;
    } else {
      const E = fit(S, 'عيد مبارك', eidFont, L * 0.16, aw * sq), top = L / 2 - 17;
      panel = c => (p.eid === 'line' ? penText(c, E, cx, top - E.bh / 2, 0.09 * E.bh) : E.draw(c, cx, top - E.bh / 2, 0.2));
      bot = top - E.bh;
    }
    let eidF = S.draw(g, panel);
    const eb = fieldBox(eidF);
    if (p.eid !== 'ruqaa' && p.eid !== 'reemkufi') {
      const m = marks(S, eidF, { x0: eb.x0 + 1, x1: eb.x1 - 1, y0: eb.y0 + 1, y1: eb.y1 - 1 }, p.eid === 'line' ? 6 : p.eid === 'marks' ? 22 : 12, p.eid === 'line' ? 1.6 : 2.2, 7);
      if (m) eidF = S.union(eidF, S.draw(g, m));
    }
    // the name, centred in the room under the panel
    const zLo = -L / 2 + 6, zHi = bot - 2, ny = (zLo + zHi) / 2, nh = Math.min(L * (bot > 0 ? 0.3 : 0.24), (zHi - zLo) * 0.42), sc = p.ns / 100;
    let nameF = null;
    if (nm.trim()) {
      const N = fit(S, nm, nameFont, nh * sc, aw * 0.86 * sc);
      nameF = S.draw(g, c => (p.nmode === 'font' ? N.draw(c, cx, ny, 0.25) : penText(c, N, cx, ny, nh * sc * 0.09)));
      const nb = fieldBox(nameF), nst = p.deco === 'none' ? 0 : p.deco === 'light' ? 4 : Math.max(6, Math.min(14, Math.round([...p.name.trim()].length * 2.6)));
      let seed = 0; for (const ch of p.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
      const m = marks(S, nameF, { x0: Math.max(ax0 + 0.5, nb.x0), x1: Math.min(ax1 - 0.5, nb.x1), y0: nb.y0 - 1.2, y1: nb.y1 + 1.6 }, nst, 1.8, seed);
      if (m) nameF = S.union(nameF, S.draw(g, m));
    }
    const top = S.intersect(nameF ? S.union(eidF, nameF) : eidF, S.offset(card, -1.4));
    return [
      part('البطاقة', 'card', p.c1, S.extrude(card, 0, T)),
      part('عيد مبارك والاسم', 'top', p.c2, S.extrude(top, T - SEAM, T + TZ)),
    ];
  },
};
