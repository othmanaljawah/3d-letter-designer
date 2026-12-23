import { PRINT_TAB, SEAM, assembled, chk, col, fieldBox, font, part, plateSel, rng, sel, inSlot, slotStand, symSel, tab, txt } from './shared.js';

const PHRASES = [['basmala', 'بسم الله الرحمن الرحيم'], ['mashallah', 'ما شاء الله تبارك الله'], ['hamd', 'الحمد لله'],
  ['akbar', 'الله أكبر'], ['tahlil', 'لا إله إلا الله'], ['rabbi', 'رب اشرح لي صدري'], ['ilm', 'وقل رب زدني علماً'],
  ['hasbi', 'حسبي الله ونعم الوكيل'], ['fadl', 'هذا من فضل ربي'], ['sabr', 'إن الله مع الصابرين'], ['bayt', 'اللهم بارك لنا في بيتنا']];

// «جدارية بالخط العربي»: a calligraphy plaque with a frame, ornaments and an optional slot-in stand.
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
      rng('clr', 'خلوص الشق (مم) — زِده لو دخلت ضيقة', 'Slot clearance (mm) — raise it if the fit is tight', 0.3, 0.1, 0.8, 0.05),
      col('c4', 'القاعدة', 'Stand', '#1b2a41')),
    tab('جودة الطباعة', 'Print quality',
      rng('bold', 'تسميك الكتابة (مم)', 'Text bolder by (mm)', 0.4, 0, 1.2, 0.1),
      rng('comp', 'تعويض تمدد الطباعة (مم) — يصغّر الخطوط والزخارف وحجم القطع قليلاً', 'Print expansion compensation (mm) — shrinks lines, ornaments and pieces slightly', 0, 0, 0.3, 0.05)),
    tab('الارتفاعات والألوان', 'Heights & colours',
      rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 1.6, 0.8, 3, 0.1),
      rng('dH', 'ارتفاع الزخرفة (مم)', 'Decoration height (mm)', 0.8, 0.4, 2, 0.1),
      col('c2', 'الكتابة', 'Text', '#f7f3e8'), col('c3', 'الزخرفة', 'Decoration', '#e0b84c'), col('c1', 'اللوحة', 'Plate', '#1b2a41')),
    PRINT_TAB,
  ],
  // As the reference draws it: the frame lines are the plate's outline drawn smaller (centred on it, `fl`
  // wide), the corner ornaments sit 2 mm inside them, the lines of text are each at most their size (as the
  // font size) and as wide as the frame allows, stacked from the middle of the space under the symbol, and
  // the ornaments cut through the text where they meet. With the stand, a tongue under the plate slides into
  // the stand's slot, so the whole plate stands above it.
  async build(p, S) {
    const texts = [p.phrase === 'custom' ? p.l1 : PHRASES.find(x => x[0] === p.phrase)[1], p.l2, p.l3];
    await S.loadFont(p.font, texts.join(' ').trim() || 'ا');
    const { W, H, T, fi, fl } = p, bs = !!p.base;
    const sd = Math.max(4, Math.min(p.sd, p.bh - 3)), tabH = bs ? sd - 0.3 : 0, tw = bs ? Math.max(40, Math.min(W * 0.4, W - 30)) : 0;
    const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - tabH - 2, x1: W / 2 + 2, y1: H / 2 + 2 });
    const shape = (w, h) => S.plate(g, p.shape, 0, 0, w, h);
    let pl = shape(W, H), yb = -H / 2;
    if (bs) {
      // round shapes are cut flat where they are wide enough for the tongue
      for (let y = -H / 2; y < 0; y += 0.25) if (Math.max(0, ...S.runs(pl, y).map(([a, b]) => b - a)) >= tw + 8) { yb = y; break; }
      pl = S.union(S.intersect(pl, S.draw(g, c => c.fillRect(-W, yb, 2 * W, H))), S.draw(g, c => c.fillRect(-tw / 2, yb - tabH, tw, tabH + 2)));
    }
    const line = (P, w) => S.subtract(S.offset(P, w / 2), S.offset(P, -w / 2));
    const deco = [], ring = i => shape(W - 2 * i, H - 2 * i);
    if (p.frame === 'single') deco.push(line(ring(fi), fl));
    if (p.frame === 'double') deco.push(line(ring(fi), fl), line(ring(fi + 3 * fl), fl));
    if (p.frame === 'beads' || p.frame === 'dashes') {
      const beads = p.frame === 'beads', pts = S.outlinePoints(ring(fi), beads ? 2.4 * fl : 5.7 * fl);
      deco.push(S.draw(g, c => pts.forEach(q => {
        if (beads) { c.beginPath(); c.arc(q.x, q.y, 0.85 * fl, 0, Math.PI * 2); c.fill(); return; }
        c.save(); c.translate(q.x, q.y); c.rotate(q.a); c.fillRect(-1.75 * fl, -fl / 2, 3.5 * fl, fl); c.restore();
      })));
    }
    const ci = fi + fl * (p.frame === 'double' ? 5 : 2.5) + 2, corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
    if (p.corners === 'arcs') {
      // three quarter circles round each corner point, turned to the middle
      deco.push(S.draw(g, c => {
        c.lineWidth = fl; c.strokeStyle = '#000'; c.lineCap = 'butt';
        for (const [sx, sy] of corners) {
          const a0 = Math.atan2(-sy, 0) + (sx * sy > 0 ? -Math.PI / 2 : 0);
          for (const r of [6, 10, 14]) { c.beginPath(); c.arc(sx * (W / 2 - ci), sy * (H / 2 - ci), r, a0, a0 + Math.PI / 2); c.stroke(); }
        }
      }));
    }
    if (p.corners === 'stars') {
      // our eight-pointed star (points 7 mm, between them 3.2 mm), 9 mm further in
      deco.push(S.draw(g, c => {
        for (const [sx, sy] of corners) {
          const x = sx * (W / 2 - ci - 9), y = sy * (H / 2 - ci - 9);
          c.beginPath();
          for (let a = 0; a < 16; a++) { const r = a % 2 ? 3.2 : 7, t = a * Math.PI / 8; c[a ? 'lineTo' : 'moveTo'](x + r * Math.cos(t), y + r * Math.sin(t)); }
          c.closePath(); c.fill();
        }
      }));
    }
    // the lines of text, centred in the space between the symbol and the frame's foot
    const sizes = [p.s1, p.s2, p.s3], lines = texts.map((t, i) => [t.trim(), sizes[i]]).filter(([t]) => t);
    const sym = p.topSym !== 'none', reg0 = H / 2 - fi - (sym ? 24 : 12), reg1 = -(H / 2 - fi - 12);
    let cur = (reg0 + reg1) / 2 + lines.reduce((a, [, s]) => a + s * 1.3, 0) / 2 + p.vy, divY = null;
    const items = lines.map(([t, sz], i) => {
      const one = S.textItem(t, p.font, { k: 1, precise: true }), it = S.textItem(t, p.font, { k: Math.min(sz / 100, (W - 2 * fi - 16) / Math.max(one.adv, 1e-3)), precise: true });
      const y = cur - sz * 0.65; cur -= sz * 1.3;
      if (i === 0) divY = cur + sz * 0.1;
      return [it, y];
    });
    let text = S.draw(g, c => items.forEach(([it, y]) => it.draw(c, 0, y, p.bold, true)));
    if (p.divider && lines.length > 1) {
      const dl = W * 0.22;
      deco.push(S.draw(g, c => {
        c.fillRect(-dl, divY - fl / 2, dl - 3, fl); c.fillRect(3, divY - fl / 2, dl - 3, fl);
        c.beginPath(); c.moveTo(0, divY + 2.6); c.lineTo(2.6, divY); c.lineTo(0, divY - 2.6); c.lineTo(-2.6, divY); c.closePath(); c.fill();
      }));
    }
    if (sym) deco.push(S.symbol(g, p.topSym, [[0, H / 2 - fi - 12]], 14));
    let decoF = deco.length ? S.intersect(S.union(...deco), pl) : null;
    text = S.intersect(text, pl);
    if (decoF) text = S.subtract(text, decoF);
    // plastic spreads a little as it prints: lines, ornaments and the plate are drawn that much smaller
    if (p.comp) { text = S.offset(text, -p.comp); decoF = decoF && S.offset(decoF, -p.comp); }
    const plate = p.comp ? S.offset(pl, -p.comp) : pl;
    const out = [
      part('اللوحة', 'plate', p.c1, S.extrude(plate, 0, T, p.foot), 'Plaque'),
      fieldBox(text).x1 > -Infinity && part('الكتابة', 'text', p.c2, S.extrude(text, T - SEAM, T + p.tH), 'Plaque'),
      decoF && part('الزخرفة', 'decoration', p.c3, S.extrude(decoF, T - SEAM, T + p.dH), 'Plaque'),
    ].filter(Boolean);
    if (!bs) return out;
    // the stand: a block as wide as the plate with a slot for the tongue (`clr` wider and longer); put
    // together, the plate's flat foot rests on the stand's top
    const st = slotStand(S, { W, H, slotW: T + p.clr, slotL: tw + p.clr, bx: p.bx, bw: Math.max(p.bw, T + p.clr + 12), bh: Math.max(p.bh, sd + 3), sd, clr: p.clr, extra: 0, apart: 17 + tabH }, p.c4);
    return assembled([...out, st], (f, gm) => (f === 'stand' ? gm : inSlot(gm, st.slot, yb - sd, T)));
  },
};
