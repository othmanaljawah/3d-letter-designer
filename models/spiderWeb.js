import { PRINT_TAB, SEAM, assembled, chk, col, fieldBox, font, part, rng, tab, txt } from './shared.js';


// «اسم على شبكة عنكبوت»: a name with a dark outline on a spider web, standing in a base.
export const spiderWeb = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name',
      txt('name', 'الاسم', 'Name', 'Ali', 16), font('font', 'الخط', 'Font', 'titan', ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada']),
      rng('maxW', 'أقصى عرض للاسم (مم)', 'Max name width (mm)', 80, 40, 160, 5),
      rng('maxH', 'أقصى ارتفاع للحروف (مم)', 'Max letter height (mm)', 34, 15, 60),
      rng('sp', 'المسافة بين الحروف', 'Letter spacing', 0, -0.05, 0.3, 0.01),
      rng('outline', 'عرض الإطار الداكن (مم)', 'Dark outline width (mm)', 3, 1.5, 6, 0.1)),
    tab('الشبكة', 'Web',
      rng('R', 'نصف قطر الشبكة (مم)', 'Web radius (mm)', 65, 40, 110),
      rng('sides', 'عدد الأضلاع', 'Sides', 6, 5, 12),
      rng('rings', 'عدد الحلقات', 'Rings', 3, 2, 6),
      rng('tilt', 'دوران الشبكة (°)', 'Web turn (°)', 12, -30, 30),
      rng('sag', 'تقوس الخيوط للداخل (1 = مستقيم)', 'Threads sag inward (1 = straight)', 0.72, 0.5, 1, 0.01),
      rng('thread', 'سماكة الخيط (مم)', 'Thread width (mm)', 2.8, 1.4, 4, 0.1),
      rng('webH', 'سماكة الشبكة (مم)', 'Web thickness (mm)', 6, 2, 10, 0.2)),
    tab('الطبقات والقاعدة', 'Layers & base',
      rng('dark', 'بروز الإطار الداكن فوق الشبكة (مم)', 'Dark outline above the web (mm)', 1.6, 0.6, 4, 0.2),
      rng('relief', 'بروز الحروف (مم)', 'Letter relief (mm)', 1, 0.4, 3, 0.2),
      chk('base', 'قاعدة توقّفها (قطعة وحدة مع الشبكة)', 'A base to stand it (one piece with the web)', true),
      { ...rng('bl', 'طول القاعدة (مم)', 'Base length (mm)', 110, 40, 200, 5), when: p => p.base },
      { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 12, 5, 25), when: p => p.base },
      { ...rng('bw', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 8, 40), when: p => p.base }),
    tab('الألوان', 'Colours', col('c1', 'الشبكة', 'Web', '#d7262e'), col('c2', 'الإطار', 'Outline', '#161616'), col('c3', 'الحروف', 'Letters', '#ffffff'), col('c4', 'القاعدة', 'Base', '#161616')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const name = p.name.trim();
    if (name) await S.loadFont(p.font, name);
    const R = p.R, n = p.sides, a0 = Math.PI / 2 + p.tilt * Math.PI / 180;
    const V = i => [R * Math.cos(a0 + i * 2 * Math.PI / n), R * Math.sin(a0 + i * 2 * Math.PI / n)];
    const q = 2 * p.sag - 1, yb = -R * 0.96, foot = yb + 1.5 - p.bh, xm = Math.max(R + 4, p.bl / 2 + 2);
    const g = S.grid({ x0: -xm, y0: Math.min(-R, foot) - 3, x1: xm, y1: R + 4 });
    let web = S.draw(g, c => {
      c.strokeStyle = '#fff'; c.lineWidth = p.thread; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < n; i++) { const [x, y] = V(i); c.moveTo(0, 0); c.lineTo(x, y); }
      for (let j = 1; j <= p.rings; j++) {
        const f = j / p.rings;
        for (let i = 0; i < n; i++) {
          const [x1, y1] = V(i), [x2, y2] = V(i + 1);
          c.moveTo(x1 * f, y1 * f); c.quadraticCurveTo((x1 + x2) / 2 * f * q, (y1 + y2) / 2 * f * q, x2 * f, y2 * f);
        }
      }
      c.stroke();
    });
    // as the reference: the base is a bar under the web, the web cut level just above it; the bar is red in the
    // web's layer and the base colour above it, deep enough to stand the piece up
    let bar = null;
    if (p.base) {
      web = S.intersect(web, S.draw(g, c => c.fillRect(-xm, yb, 2 * xm, 2 * R + 10)));
      bar = S.draw(g, c => { c.beginPath(); c.roundRect(-p.bl / 2, foot, p.bl, p.bh, Math.min(4, p.bh / 3)); c.fill(); });
      web = S.union(web, bar);
    }
    let O = null, N = null;
    if (name) {
      // as the reference: the font size is the most height, or less to keep within the most width; a 0.3 mm
      // pen; the dark layer grown round it and its gaps closed
      const one = S.textItem(name, p.font, { k: 1, spacing: p.sp });
      const it = S.textItem(name, p.font, { k: Math.min(p.maxH / 100, p.maxW / Math.max(one.adv, 1e-3)), spacing: p.sp });
      N = S.draw(g, c => it.draw(c, 0, 0, 0.3, true));
      O = S.close(S.offset(N, p.outline), 2.5);
      web = S.union(web, O);                         // the red layer runs under the dark one, as the reference
    }
    // laid out centred on the red piece's height
    const rb = fieldBox(web), ctr = (rb.y0 + rb.y1) / 2, top = p.webH + p.dark, mv = gg => gg.translate(0, -ctr, 0);
    const out = [
      part('الشبكة', 'web', p.c1, mv(S.extrude(web, 0, p.webH, p.foot)), 'Web'),
      bar && part('القاعدة', 'base', p.c4, mv(S.extrude(bar, p.webH - SEAM, p.bw)), 'Web'),
      O && part('الإطار', 'outline', p.c2, mv(S.extrude(O, p.webH - SEAM, top)), 'Web'),
      N && part('الحروف', 'letters', p.c3, mv(S.extrude(N, top - SEAM, top + p.relief)), 'Web'),
    ].filter(Boolean);
    if (!bar) return out;
    // put together: stood on the bar's underside, the base reaching forward
    return assembled(out, (f, g) => g.translate(0, ctr - foot, 0).rotateX(Math.PI / 2).translate(0, p.bw / 2, 0));
  },
};
