import { PRINT_TAB, SEAM, chk, col, fit, font, part, rng, sel, stack, tab, txt } from './shared.js';

// Pointed (two-centred) arch w × h centred on (0, cy).
function pointedArch(c, w, h, cy = 0) {
  const a = w / 2, rise = a * 1.6, ys = cy + h / 2 - rise, r = (a * a + rise * rise) / (2 * a), th = Math.atan2(rise, r - a);
  c.beginPath(); c.moveTo(-a, cy - h / 2); c.lineTo(a, cy - h / 2); c.lineTo(a, ys);
  c.arc(a - r, ys, r, 0, th, false); c.arc(r - a, ys, r, Math.PI - th, Math.PI, false); c.closePath(); c.fill();
}
const EID_PALETTES = { sunset: ['#6d2e46', '#f9c74f', '#f8961e'], night: ['#14213d', '#fca311', '#e5e5e5'] };


// «تقويم رمضان»: an arched frame with an Eid phrase inside; 30 thin numbered slices stack in it,
// one taken out each day. The file holds the frame and the slice of the day shown.
export const ramadan = {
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
};
