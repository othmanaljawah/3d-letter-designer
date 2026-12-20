import { PRINT_TAB, SEAM, assembled, chk, col, fit, font, letter, part, rand, rng, sel, slotStand, sq, stack, tab, txt } from './shared.js';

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
  // the name standing on the base, its bar's bottom at height z
  const standing = (z, grp) => [part('جسم الاسم', 'body', p.c1, alongY(S, nameF, -nd / 2, nd / 2)?.translate(0, 0, z), grp),
    part('الاسم', 'name', p.c2, alongY(S, faceF, -nd / 2 - p.front, -nd / 2 + SEAM)?.translate(0, 0, z), grp)];
  // one piece: it prints standing, sunk 0.6 mm into the base, so it looks the same put together
  if (p.onePiece) return assembled([...out, ...standing(bh - 0.6, 'Base')], (f, g) => g);
  // printed lying down behind the base; put together, the tab goes into the slot
  const at = bd / 2 + 12 + sd + m, up = standing(bh, 'Name');
  out.push(part('جسم الاسم', 'body', p.c1, S.extrude(nameF, 0, nd, p.foot)?.translate(0, at, 0), 'Name'),
    part('الاسم', 'name', p.c2, S.extrude(faceF, nd - SEAM, nd + p.front)?.translate(0, at, 0), 'Name'));
  return assembled(out, (f, g) => (f === 'body' || f === 'name' ? up.find(x => x?.file === f)?.geometry ?? null : g));
}

// A field of the (x, z) plane extruded along y from y0 to y1 (for hinge knuckles and pins).
const alongY = (S, f, y0, y1) => S.extrude(f, -y1, -y0)?.rotateX(Math.PI / 2);

// «لوحة مواليد»: a baby's names and birth details on a standing plaque.
export const newborn = {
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
};
