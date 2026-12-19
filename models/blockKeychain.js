import { PIXEL_FONT, SEAM, chk, col, part, rng, sq, tab, txt } from './shared.js';


// «ميدالية بحروف مكعّبة»: a name in square block letters on a dark frame.
export const blockKeychain = {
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
};
