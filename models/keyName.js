import { PRINT_TAB, SEAM, assembled, chk, col, font, glyphs, part, rng, sel, tab, txt } from './shared.js';

// «ميدالية بأزرار كيبورد»: one keyboard-style key per letter on a keychain base.
export const keyName = {
  nameKey: 'name',
  tabs: [
    tab('الحروف', 'Letters',
      txt('name', 'الحروف: زر لكل حرف (♥ و ★ مسموحة)', 'Letters: one key each (♥ and ★ allowed)', 'M♥A', 10),
      font('font', 'الخط', 'Font', 'fredoka', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'marker', 'blackops', 'changa', 'kufam', 'dancing']),
      rng('size', 'حجم الحرف % من الزر', 'Letter size, % of the key', 70, 40, 90)),
    tab('النوع', 'Type',
      sel('style', 'شكل الزر', 'Key style', 'ribbed', [['ribbed', 'سميك مضلّع', 'Chunky, ribbed'], ['flat', 'ناعم مسطح', 'Smooth and flat']]),
      rng('keyH', 'ارتفاع الزر (مم)', 'Key height (mm)', 7, 5, 10, 0.5),
      rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 1, 0.4, 2, 0.1),
      sel('sep', 'الفواصل بين الأزرار', 'Between the keys', 'none', [['none', 'بدون (مفتوح كامل)', 'Nothing (fully open)'], ['line', 'خط فاصل بين كل زر وزر', 'A dividing line between keys']]),
      sel('deco', 'زخرفة جسم الميدالية', 'Body decoration', 'ribs', [['ribs', 'أضلاع', 'Ribs'], ['plain', 'سادة', 'Plain']]),
      rng('clr', 'توسعة فتحة الساق (مم) — زِدها لو الزر ضيق على السويتش', 'Stem socket clearance (mm) — raise it if a key is tight on its switch', 0.06, 0, 0.2, 0.02),
      chk('ring', 'حلقة تعليق', 'Keyring loop', true),
      { ...sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]), when: p => p.ring }),
    tab('الألوان', 'Colours', col('c1', 'القاعدة', 'Base', '#1c1c20'), col('c2', 'الأزرار', 'Keys', '#ffffff'), col('c3', 'الحروف', 'Letters', '#1c1c20'), col('c4', 'القلب', 'Heart', '#d32f2f')),
    PRINT_TAB,
  ],
  // A case that holds one MX-style key switch per letter (14 mm plate holes), and a keycap per
  // letter with a cross socket for the switch's stem, printed apart below the case.
  async build(p, S) {
    const chars = [...p.name].filter(ch => ch.trim()).slice(0, 10);
    if (!chars.length) return [];
    const sym = { '♥': 'heart', '★': 'star' }, text = chars.filter(ch => !sym[ch]);
    if (text.length) await S.loadFont(p.font, text.join(''));
    const u = 19.05, cap = 18, n = chars.length, Wb = n * u + 4, Hb = u + 4, floor = 1.6, plate = 10.5, caseTop = 12;
    const rx = (p.side === 'R' ? 1 : -1) * (Wb / 2 + 4);
    const g = S.grid({ x0: -Wb / 2 - 12, y0: -Hb / 2 - 2, x1: Wb / 2 + 12, y1: Hb / 2 + 2 });
    const cx = i => -Wb / 2 + 2 + u * (i + 0.5);
    const rect = S.draw(g, c => { c.beginPath(); c.roundRect(-Wb / 2, -Hb / 2, Wb, Hb, 4); c.fill(); });
    let shell = S.subtract(rect, S.offset(rect, -1.8));
    if (p.deco === 'ribs') {                       // vertical grooves round the outside of the case
      shell = S.subtract(shell, S.draw(g, c => {
        for (let x = -Wb / 2 + 3; x <= Wb / 2 - 3; x += 2.4) for (const y of [Hb / 2, -Hb / 2]) { c.beginPath(); c.arc(x, y, 0.6, 0, Math.PI * 2); c.fill(); }
        for (let y = -Hb / 2 + 3; y <= Hb / 2 - 3; y += 2.4) for (const x of [Wb / 2, -Wb / 2]) { c.beginPath(); c.arc(x, y, 0.6, 0, Math.PI * 2); c.fill(); }
      }));
    }
    let floorF = rect;
    if (p.ring) floorF = S.subtract(S.union(rect, S.draw(g, c => { c.beginPath(); c.roundRect(p.side === 'R' ? rx - 6 : rx - 4.5, -4.5, 10.5, 9, 4.5); c.fill(); })), S.circle(g, rx, 0, 2.3));
    const holes = S.draw(g, c => chars.forEach((_, i) => c.fillRect(cx(i) - 7, -7, 14, 14)));
    const caseGeo = [S.extrude(floorF, 0, floor, p.foot), S.extrude(shell, floor - SEAM, plate + SEAM), S.extrude(S.subtract(rect, holes), plate, caseTop)];
    if (p.sep === 'line' && n > 1) {
      const lines = S.draw(g, c => { for (let i = 1; i < n; i++) c.fillRect(-Wb / 2 + 2 + u * i - 0.4, -Hb / 2 + 1, 0.8, Hb - 2); });
      caseGeo.push(S.extrude(lines, caseTop - SEAM, caseTop + 1));
    }
    // keycaps, in a row below the case: a hollow skirt with the stem socket, closed on top
    const ky = -Hb / 2 - 8 - cap / 2, kx = i => cx(i);
    const gk = S.grid({ x0: -Wb / 2 - 2, y0: ky - cap / 2 - 2, x1: Wb / 2 + 2, y1: ky + cap / 2 + 2 });
    const caps = (w, r) => S.draw(gk, c => chars.forEach((_, i) => { c.beginPath(); c.roundRect(kx(i) - w / 2, ky - w / 2, w, w, r); c.fill(); }));
    let outer = caps(cap, p.style === 'ribbed' ? 2.2 : 3);
    if (p.style === 'ribbed') {
      outer = S.subtract(outer, S.draw(gk, c => chars.forEach((_, i) => {
        for (let t = -6; t <= 6; t += 2.4) for (const [x, y] of [[kx(i) + t, ky + cap / 2], [kx(i) + t, ky - cap / 2], [kx(i) - cap / 2, ky + t], [kx(i) + cap / 2, ky + t]]) { c.beginPath(); c.arc(x, y, 0.55, 0, Math.PI * 2); c.fill(); }
      })));
    }
    const top = p.style === 'ribbed' ? caps(15, 3.2) : caps(16.4, 2.8);
    const cw = 1.25 + 2 * p.clr, cl = 4.1 + 2 * p.clr;
    const stems = S.subtract(S.draw(gk, c => chars.forEach((_, i) => { c.beginPath(); c.arc(kx(i), ky, 2.8, 0, Math.PI * 2); c.fill(); })),
      S.draw(gk, c => chars.forEach((_, i) => { c.fillRect(kx(i) - cl / 2, ky - cw / 2, cl, cw); c.fillRect(kx(i) - cw / 2, ky - cl / 2, cw, cl); })));
    const skirt = Math.max(3.5, p.keyH - 2), kTop = p.keyH;
    const capGeo = S.merge([S.extrude(S.subtract(outer, S.offset(outer, -1.4)), 0, skirt + SEAM, p.foot), S.extrude(stems, 0, skirt + SEAM),
      S.extrude(outer, skirt, skirt + 0.8), S.extrude(top, skirt + 0.8 - SEAM, kTop)]);
    // letters and symbols on the caps' tops; ♥ and ★ have their own colour
    const gl = text.length ? glyphs(S, text, p.font, 13 * p.size / 100, 12) : null;
    let ti = 0;
    const letters = S.intersect(S.draw(gk, c => chars.forEach((ch, i) => {
      if (sym[ch]) return;
      const it = gl.items[ti++];
      it.draw(c, kx(i), ky - gl.base + it.base);
    })), S.offset(top, -0.5));
    const syms = chars.some(ch => sym[ch]) ? S.intersect(chars.reduce((acc, ch, i) => (sym[ch] ? (acc ? S.union(acc, S.symbol(gk, sym[ch], [[kx(i), ky]], 14 * p.size / 100)) : S.symbol(gk, sym[ch], [[kx(i), ky]], 14 * p.size / 100)) : acc), null), S.offset(top, -0.5)) : null;
    // put together: the keys on their switches, over the case (as the reference shows it)
    return assembled([
      part('القاعدة', 'case', p.c1, S.merge(caseGeo), 'Case'),
      part('الأزرار', 'keys', p.c2, capGeo, 'Keys'),
      text.length && part('الحروف', 'letters', p.c3, S.extrude(letters, kTop - SEAM, kTop + p.relief), 'Keys'),
      syms && part('القلب', 'heart', p.c4, S.extrude(syms, kTop - SEAM, kTop + p.relief), 'Keys'),
    ], (f, g) => (f === 'case' ? g : g.translate(0, -ky, caseTop - 2.7)));
  },
};
