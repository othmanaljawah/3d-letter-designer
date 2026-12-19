import { box, col, font, letter, part, rng, tab, txt } from './shared.js';


// «حرف إطار واسم بالوسط»: a hollow letter outline with a name across the middle.
export const frame = {
  letterKey: 'letter', nameKey: 'name',
  tabs: [
    tab('الحرف والاسم', 'Letter & name',
      letter('letter', 'الحرف', 'Letter', 'M'),
      font('lfont', 'خط الحرف', 'Letter font', 'fredoka', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
      txt('name', 'الاسم (بارز فوق الحرف)', 'Name (raised across the letter)', 'ماريا'),
      font('nfont', 'خط الاسم', 'Name font', 'ruqaa', ['pacifico', 'lobster', 'kaushan', 'dancing', 'yellowtail', 'shrikhand', 'ruqaa', 'rakkas', 'lemonada', 'marhey', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'lobster2', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'changa', 'kufam', 'baloobh']),
      rng('H', 'ارتفاع الحرف (مم) — العرض = 1.2 × الارتفاع', 'Letter height (mm) — width = 1.2 × height', 190, 60, 210, 2),
      rng('D', 'سماكة الحرف (مم)', 'Letter depth (mm)', 14, 6, 20),
      rng('rim', 'سمك حافة الحرف (مم)', 'Letter rim width (mm)', 6, 3, 12, 0.5),
      rng('rc', 'نعومة زوايا الحرف (مم)', 'Letter corner rounding (mm)', 5, 1, 9, 0.5),
      rng('ns', 'عرض الاسم نسبة لعرض الحرف', 'Name width as a share of the letter width', 0.8, 0.5, 1.1, 0.05),
      rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 1.2, 0, 3, 0.2),
      rng('ol', 'عرض الحد الداكن حول الاسم (مم)', 'Dark outline round the name (mm)', 2.4, 0.8, 5, 0.2),
      rng('lift', 'بروز الاسم الملوّن (مم)', 'Coloured name stands out by (mm)', 3, 1, 4, 0.2)),
    tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#16161a'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'حد الاسم', 'Name outline', '#16161a')),
  ],
  async build(p, S) {
    await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
    // as in the reference, the letter is stretched to 1.2 × its height in width
    const L0 = S.textItem(p.letter, p.lfont, { height: p.H }), L = S.textItem(p.letter, p.lfont, { height: p.H, sx: 1.2 * p.H / L0.w });
    const name = p.name.trim();
    const N = name ? S.textItem(name, p.nfont, { width: L.w * p.ns }) : null;
    const pad = 3 + p.nb + p.ol;
    const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad }, ...(N ? [{ cx: 0, cy: 0, bw: N.bw, bh: N.bh, pad }] : [])]));
    const Lf = S.round(S.draw(g, c => L.draw(c, 0, 0)), p.rc);
    let frame = S.subtract(Lf, S.offset(Lf, -p.rim));
    const out = [];
    if (N) {
      let Nf = S.draw(g, c => N.draw(c, 0, 0));
      if (p.nb) Nf = S.offset(Nf, p.nb);
      const B = S.offset(Nf, p.ol);
      frame = S.subtract(frame, B);
      out.push(part('حد الاسم', 'outline', p.c3, S.extrude(S.subtract(B, Nf), 0, p.D)));
      out.push(part('الاسم', 'name', p.c2, S.extrude(Nf, 0, p.D + p.lift)));
    }
    out.unshift(part('الحرف', 'letter', p.c1, S.extrude(frame, 0, p.D)));
    return out.filter(Boolean);
  },
};
