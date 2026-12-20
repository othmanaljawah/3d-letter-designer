import { PRINT_TAB, SEAM, assembled, chk, col, fit, font, part, plateSel, rng, sel, inSlot, slotStand, stack, symSel, tab, txt } from './shared.js';

const PHRASES = [['basmala', 'بسم الله الرحمن الرحيم'], ['mashallah', 'ما شاء الله تبارك الله'], ['hamd', 'الحمد لله'],
  ['akbar', 'الله أكبر'], ['tahlil', 'لا إله إلا الله'], ['rabbi', 'رب اشرح لي صدري'], ['ilm', 'وقل رب زدني علماً'],
  ['hasbi', 'حسبي الله ونعم الوكيل'], ['fadl', 'هذا من فضل ربي'], ['sabr', 'إن الله مع الصابرين'], ['bayt', 'اللهم بارك لنا في بيتنا']];

// «لوحة خط عربي»: a calligraphy plaque with a frame, ornaments and an optional slot-in stand.
export const calligraphy = {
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
      col('c2', 'الكتابة', 'Text', '#f7f3e8'), col('c3', 'الزخرفة', 'Decoration', '#e0b84c'), col('c1', 'اللوحة', 'Plate', '#1b2a41')),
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
    if (!p.base) return out.filter(Boolean);
    const st = slotStand(S, { W, H, slotW: T + 2 * p.clr + (fi < p.sd + 1 ? Math.max(p.tH, p.dH) : 0), bx: p.bx, bw: p.bw, bh: p.bh, sd: p.sd, clr: p.clr, extra: 0, apart: 17 }, p.c4);   // as wide as the board, as in the reference
    // put together: the plaque standing in the stand's slot
    return assembled([...out, st], (f, g) => (f === 'stand' ? g : inSlot(g, st.slot, -H / 2, T)));
  },
};
