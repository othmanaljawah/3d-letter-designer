import { PRINT_TAB, SEAM, chk, col, fit, font, part, plateSel, rng, stack, symSel, tab, txt } from './shared.js';


// «أوتاد أسماء للزرع»: up to 12 stakes with a named head, laid out on the bed.
export const markers = {
  tabs: [
    tab('الأسماء', 'Names',
      txt('names', 'أسماء النباتات: افصل بفاصلة (حتى 12)، و«|» لسطر ثانٍ', 'Plant names: comma-separated (up to 12), “|” for a second line', 'نعناع, ريحان, بقدونس, طماطم | كرزية', 200),
      symSel('sym', 'رمز على كل علامة', 'Symbol on each marker', 'seedling'),
      font('font', 'الخط', 'Font', 'ruqaa', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
      rng('size', 'حجم الكتابة (مم)', 'Text size (mm)', 9, 5, 16, 0.5)),
    tab('شكل العلامة', 'Marker shape',
      plateSel('shape', 'شكل الرأس', 'Head shape', 'rect', ['rect', 'oval', 'leaf', 'tag', 'heart', 'cloud', 'seal', 'house', 'bubble']),
      chk('frame', 'إطار بارز حول الرأس', 'Raised frame round the head', true),
      rng('W', 'عرض الرأس (مم)', 'Head width (mm)', 34, 20, 60),
      rng('H', 'ارتفاع الرأس (مم)', 'Head height (mm)', 26, 16, 50),
      rng('L', 'طول الوتد (مم)', 'Stake length (mm)', 90, 40, 160, 5),
      rng('sw', 'عرض الوتد (مم)', 'Stake width (mm)', 7, 4, 12, 0.5),
      rng('T', 'السماكة (مم)', 'Thickness (mm)', 2.4, 1.6, 4, 0.2),
      rng('tH', 'ارتفاع الكتابة (مم)', 'Text height (mm)', 0.8, 0.4, 1.6, 0.1),
      rng('cols', 'عدد الأعمدة على السرير', 'Columns on the bed', 2, 1, 6)),
    tab('الألوان', 'Colours', col('c1', 'العلامة', 'Marker', '#2f7d4f'), col('c2', 'الكتابة والإطار', 'Text and frame', '#ffffff')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const list = p.names.split(/[,،]/).map(x => x.trim()).filter(Boolean).slice(0, 12);
    if (!list.length) return [];
    await S.loadFont(p.font, list.join(' '));
    const { W, H, L, sw, T } = p, cols = Math.min(p.cols, list.length), rows = Math.ceil(list.length / cols);
    const symS = p.sym !== 'none' ? Math.min(H * 0.5, p.size * 1.5) : 0;
    const bodies = [], tops = [];
    list.forEach((nm, i) => {
      const [a, b] = nm.split('|').map(x => x.trim());
      const g = S.grid({ x0: -W / 2 - 2, y0: -H / 2 - L - 2, x1: W / 2 + 2, y1: H / 2 + 2 }, 900);
      const head = S.plate(g, p.shape, 0, 0, W, H);
      const stake = S.draw(g, c => {
        c.beginPath(); c.moveTo(-sw / 2, -H / 2 + 2); c.lineTo(sw / 2, -H / 2 + 2); c.lineTo(sw / 2, -H / 2 - L + 14);
        c.lineTo(0, -H / 2 - L); c.lineTo(-sw / 2, -H / 2 - L + 14); c.closePath(); c.fill();
      });
      const room = W - (p.frame ? 7 : 4) - (symS ? symS + 1.5 : 0);
      const ta = fit(S, a, p.font, p.size, room), tb = fit(S, b, p.font, p.size * 0.7, room);
      const tw = Math.max(ta?.bw ?? 0, tb?.bw ?? 0), gw = tw + (symS ? symS + 1.5 : 0), ys = stack([ta, tb], 1.2);
      // the symbol comes before the words: on the right for Arabic, on the left for Latin
      const rtl = /[\u0600-\u06FF]/.test(a ?? '');
      const tx = rtl ? -gw / 2 + tw / 2 : gw / 2 - tw / 2, sx = rtl ? gw / 2 - symS / 2 : -gw / 2 + symS / 2;
      let top = S.draw(g, c => { ta?.draw(c, tx, ys[0]); tb?.draw(c, tx, ys[1]); });
      if (symS) top = S.union(top, S.symbol(g, p.sym, [[sx, 0]], symS));
      top = S.intersect(top, S.offset(head, -(p.frame ? 2.6 : 1.4)));
      if (p.frame) top = S.union(top, S.subtract(S.offset(head, -0.9), S.offset(head, -1.9)));
      // as the reference: 6 mm apart both ways, the whole bed centred
      const dx = (i % cols - (cols - 1) / 2) * (W + 6), dy = (rows * (H + L + 6) - 6) / 2 - Math.floor(i / cols) * (H + L + 6) - H / 2;
      bodies.push(S.extrude(S.union(head, stake), 0, T, p.foot)?.translate(dx, dy, 0));
      tops.push(S.extrude(top, T - SEAM, T + p.tH)?.translate(dx, dy, 0));
    });
    return [part('العلامات', 'markers', p.c1, S.merge(bodies)), part('الكتابة والإطار', 'text', p.c2, S.merge(tops))].filter(Boolean);
  },
};
