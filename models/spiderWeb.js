import { PRINT_TAB, SEAM, assembled, chk, col, fit, font, inSlot, part, rng, slotStand, tab, txt } from './shared.js';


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
      chk('base', 'قاعدة بشق (قطعة منفصلة)', 'Base with a slot (separate piece)', true),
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
    const minY = Math.min(...Array.from({ length: n }, (_, i) => V(i)[1])), q = 2 * p.sag - 1;
    const g = S.grid({ x0: -R - 4, y0: minY - 7, x1: R + 4, y1: R + 4 });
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
      c.fillRect(-R * 0.45, minY - 4, R * 0.9, 4 + p.thread / 2);      // flat foot for the base slot
    });
    let O = null, N = null;
    if (name) {
      const it = fit(S, name, p.font, p.maxH, p.maxW, { spacing: p.sp });
      N = S.draw(g, c => it.draw(c, 0, 0));
      O = S.offset(N, p.outline);
      web = S.subtract(web, O);
    }
    const top = p.webH + p.dark, out = [
      part('الشبكة', 'web', p.c1, S.extrude(web, 0, p.webH, p.foot), 'Web'),
      O && part('الإطار', 'outline', p.c2, S.extrude(O, 0, top, p.foot), 'Web'),
      N && part('الحروف', 'letters', p.c3, S.extrude(N, top - SEAM, top + p.relief), 'Web'),
    ];
    if (!p.base) return out.filter(Boolean);
    const Wf = R * 0.9, st = slotStand(S, { W: Wf, H: 2 * (4 - minY) + 4, slotW: p.webH + 0.4, bx: Math.max(0, p.bl - Wf - 10), bw: p.bw, bh: p.bh, sd: Math.min(8, p.bh - 3), clr: 0.2 }, p.c4);
    // put together: the web standing on its foot in the base's slot
    return assembled([...out, st], (f, g) => (f === 'stand' ? g : inSlot(g, st.slot, minY - 4, p.webH)));
  },
};
