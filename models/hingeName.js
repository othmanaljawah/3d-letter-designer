import { SEAM, chk, col, font, glyphs, part, rng, tab, txt } from './shared.js';


// «ميدالية مفصّلية»: letter tiles joined by hinges that print already assembled (print in place).
export const hingeName = {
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
};
