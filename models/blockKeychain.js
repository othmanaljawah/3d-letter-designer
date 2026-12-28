import { SEAM, chk, col, part, pixelText, rng, tab, txt } from './shared.js';


// «ميدالية بحروف مكعّبة»: a name in square block letters on a dark frame.
export const blockKeychain = {
  nameKey: 'name',
  maxLen: 130,  // mm: a keychain longer than this is awkward to carry, so the page warns (it does not shrink the name itself); block letters are ~28 mm each, so 4 letters fit
  tabs: [
    tab('الاسم', 'Name',
      { ...txt('name', 'الاسم (حروف إنجليزية وأرقام)', 'Name (Latin letters and digits)', 'SARA', 12), chars: /[A-Za-z0-9.!?-]/ },
      rng('H', 'ارتفاع الحروف (مم)', 'Letter height (mm)', 26, 16, 50),
      rng('sx', 'عرض الحروف', 'Letter width', 1.2, 1, 1.8, 0.05),
      rng('gap', 'المسافة بين الحروف', 'Gap between letters', 1.5, 0, 3, 0.25),
      chk('cracks', 'شقوق مثل الحجر', 'Stone cracks', true)),
    tab('الميدالية', 'Keychain',
      chk('ring', 'حلقة تعليق', 'Keyring loop', true),
      rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 2.4, 1.4, 5, 0.2),
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 2, 0.8, 3, 0.1)),
    tab('الألوان', 'Colours', col('c1', 'الحروف', 'Letters', '#58c23f'), col('c2', 'الإطار', 'Frame', '#16161a')),
  ],
  // the dark base is the letters grown by the frame width (rounded inside), with a
  // round loop on the left; the letters stand on it and their cracks are half as high
  build(p, S) {
    const { boxes, W } = pixelText(p.name, p.H, p.sx, p.gap);
    if (!boxes.length) return [];
    const H = p.H, od = p.frame, ringX = -W / 2 - od - 4.2, ringY = -H * 0.1;
    const g = S.grid({ x0: ringX - 9, y0: -H / 2 - od - 4, x1: W / 2 + od + 4, y1: H / 2 + od + 4 });
    const M = S.draw(g, c => boxes.forEach(b => b.cells.forEach(([x, y, w, h]) => c.fillRect(x - 0.06, y - 0.06, w + 0.12, h + 0.12))));
    let base = S.offset(S.redist(S.offset(M, od + 1.6)), -1.6);
    if (p.ring) base = S.subtract(S.union(base, S.circle(g, ringX, ringY, 7.2)), S.circle(g, ringX, ringY, 2.8));
    let cracks = null;
    if (p.cracks) {
      let seed = [...p.name].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
      const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
      cracks = S.intersect(M, S.draw(g, c => {
        c.lineWidth = 0.55; c.strokeStyle = '#fff'; c.lineCap = 'round';
        boxes.forEach(b => {
          for (let k = 0; k < 2; k++) {
            let x = b.x0 + rnd() * b.w, y = (rnd() - 0.5) * H;
            c.beginPath(); c.moveTo(x, y);
            for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * b.w * 0.32; y += (rnd() - 0.5) * H * 0.23; c.lineTo(x, y); }
            c.stroke();
          }
        });
      }));
    }
    const bt = p.bt, rl = p.relief, letters = cracks ? S.merge([S.extrude(S.subtract(M, cracks), bt - SEAM, bt + rl), S.extrude(cracks, bt - SEAM, bt + rl / 2)]) : S.extrude(M, bt - SEAM, bt + rl);
    return [
      part('الإطار', 'frame', p.c2, S.extrude(base, 0, bt, p.foot)),
      part('الحروف', 'letters', p.c1, letters),
    ].filter(Boolean);
  },
};
