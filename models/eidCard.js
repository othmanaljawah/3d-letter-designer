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
        ['ruqaa', 'سطر بخط الرقعة', 'One line in Ruqaa'], ['reemkufi', 'سطر بالكوفي', 'One line in Kufi']]),
      rng('el', 'طول «عيد مبارك» % (أقل = أقل مطّ)', '“Eid Mubarak” length % (less = less stretch)', 86, 70, 100)),
    tab('المقاس', 'Size',
      rng('W', 'العرض (مم)', 'Width (mm)', 60.5, 55, 75, 0.5),
      rng('L', 'الطول (مم)', 'Length (mm)', 100, 90, 120)),
    tab('الألوان', 'Colours', col('c1', 'البطاقة', 'Card', '#f4f1ea'), col('c2', 'الكتابة', 'Writing', '#b8962e')),
  ],
  async build(p, S) {
    const { W, L } = p, T = 2, TZ = 1, round = p.eid === 'round' || p.eid === 'marks';
    const eidFont = p.eid === 'ruqaa' || p.eid === 'reemkufi' ? p.eid : 'amiri';
    const nm = p.harakat === 'auto' ? withHarakat(p.name) : p.name.replace(/[\u064B-\u0652]/g, '');
    const nameFont = p.nmode === 'font' ? p.font : 'amiriquran';
    await Promise.all([S.loadFont(nameFont, nm || 'ا'), S.loadFont(eidFont, 'عيد مبارك')]);
    const g = S.grid({ x0: -W / 2 - 2, y0: -L / 2 - 2, x1: W / 2 + 2, y1: L / 2 + 2 });
    // the card, with the slot 9.1 mm wide and 0.788 of the length, 3.3 mm from the left edge, and a tongue 2.3 mm wide
    // standing in it from its bottom end
    const sx0 = -W / 2 + 3.3, sw = 9.1, sh = L * 0.788, sy0 = -sh / 2;
    const cardF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -L / 2, W, L, 5); c.fill(); });
    const card = S.union(S.subtract(cardF, S.draw(g, c => { c.beginPath(); c.roundRect(sx0, sy0, sw, sh, sw / 2); c.fill(); })),
      S.draw(g, c => { c.beginPath(); c.roundRect(sx0 + sw / 2 - 1.15, sy0 - 1, 2.3, sh * 0.89 + 1, 1.15); c.fill(); }));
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
