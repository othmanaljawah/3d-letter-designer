import { PRINT_TAB, SEAM, col, fit, font, part, rand, rng, sel, tab, txt } from './shared.js';


// «علبة حلاوة»: a box shaped like a wrapped sweet, a lid that sits in it, and a name tag.
export const sweetBox = {
  nameKey: 'name',
  tabs: [
    tab('المقاس', 'Size',
      rng('L', 'طول الجسم (مم)', 'Body length (mm)', 90, 50, 150),
      rng('Wd', 'عرض الجسم (مم)', 'Body width (mm)', 86, 40, 110),
      rng('H', 'ارتفاع الجسم (مم)', 'Body height (mm)', 78, 35, 100),
      rng('endR', 'نصف قطر أطراف التغليف (مم)', 'Wrapper end radius (mm)', 42, 22, 55),
      rng('wall', 'سماكة الجدار (مم)', 'Wall (mm)', 1.6, 1.6, 4, 0.1)),
    tab('الشكل', 'Shape',
      rng('wrinkle', 'عمق التجاعيد (مم)', 'Wrinkle depth (mm)', 2.6, 0, 3, 0.1),
      rng('wave', 'تموّج الحافة (مم)', 'Rim wave (mm)', 0, 0, 4, 0.1),
      rng('seed', 'شكل التجاعيد (رقم)', 'Wrinkle pattern (number)', 3, 1, 30)),
    tab('الاسم', 'Name',
      sel('place', 'مكان الاسم', 'Where the name goes', 'side', [['tag', 'ميدالية اسم تنربط بحبل', 'A name tag tied on with a string'], ['side', 'اسم بنفس الأسلوب ينلصق على جنب الحلاوة', 'A name in the same style, stuck on the side of the sweet'], ['none', 'بدون', 'None']]),
      { ...txt('name', 'الاسم', 'Name', 'غيث', 20), when: p => p.place !== 'none' },
      { ...rng('tagW', 'عرض ميدالية الاسم (مم)', 'Name tag width (mm)', 120, 60, 180), when: p => p.place !== 'none' },
      { ...font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'reemkufi', 'kufi9', 'ruqaa', 'cairo', 'changa', 'amiri', 'katibeh', 'rakkas', 'marhey', 'lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'kufam', 'baloobh', 'mada']), when: p => p.place !== 'none' }),
    tab('الألوان', 'Colours', col('c3', 'البطاقة', 'Tag', '#ffffff'), col('c2', 'الاسم والغطاء', 'Name and lid', '#f2c200'), col('c1', 'العلبة', 'Box', '#e0284f')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const { L, Wd, H, wall } = p, ext = L / 2 + p.endR + p.wrinkle + 2, ey = Wd / 2 + p.wrinkle + 2;
    const g = S.grid({ x0: -ext, y0: -ey, x1: ext, y1: ey });
    const rnd = rand(p.seed * 977);
    const shape = S.draw(g, c => {
      c.beginPath(); c.roundRect(-L / 2, -Wd / 2, L, Wd, Math.min(L, Wd) * 0.22); c.fill();
      for (const s of [-1, 1]) {
        const teeth = 7, x0 = s * L * 0.44, x1 = s * (L / 2 + p.endR), h0 = Wd * 0.13, h1 = Wd * 0.42;
        c.beginPath(); c.moveTo(x0, -h0);
        c.quadraticCurveTo(s * (L / 2 + p.endR * 0.2), -h0 * 0.8, x1, -h1);
        for (let i = 1; i <= teeth * 2; i++) { const y = -h1 + 2 * h1 * i / (teeth * 2); c.lineTo(x1 - s * (i % 2 ? p.wrinkle * (0.6 + rnd() * 0.8) : 0), y); }
        c.quadraticCurveTo(s * (L / 2 + p.endR * 0.2), h0 * 0.8, x0, h0); c.closePath(); c.fill();
      }
    });
    const ringF = S.subtract(shape, S.offset(shape, -wall));
    const boxGeo = [S.extrude(shape, 0, wall, p.foot), S.extrude(ringF, wall - SEAM, H - p.wave)];
    // the top edge rises and falls round the box: 12 waves, built in thin steps
    if (p.wave > 0) {
      const steps = Math.max(2, Math.round(p.wave / 0.25)), dz = p.wave / steps, waves = 12;
      for (let i = 0; i < steps; i++) {
        const need = (i + 0.5) / steps;          // where the wave is at least this high
        const mask = S.draw(g, c => {
          for (let j = 0; j < 360; j++) {
            const a0 = j * Math.PI / 180, a1 = (j + 1) * Math.PI / 180;
            if (0.5 + 0.5 * Math.cos(waves * (a0 + a1) / 2) < need) continue;
            c.beginPath(); c.moveTo(0, 0); c.lineTo(3 * ext * Math.cos(a0), 3 * ext * Math.sin(a0)); c.lineTo(3 * ext * Math.cos(a1), 3 * ext * Math.sin(a1)); c.closePath(); c.fill();
          }
        });
        boxGeo.push(S.extrude(S.intersect(ringF, mask), H - p.wave + i * dz - SEAM, H - p.wave + (i + 1) * dz));
      }
    }
    const box = S.merge(boxGeo);
    const lipOut = S.offset(shape, -wall - 0.3);
    const lid = S.merge([S.extrude(shape, 0, 2, p.foot), S.extrude(S.subtract(lipOut, S.offset(lipOut, -1.2)), 2 - SEAM, 6)]);
    const out = [part('العلبة', 'box', p.c1, box, 'Box'), part('الغطاء', 'lid', p.c2, lid?.translate(0, -2 * ey - 6, 0), 'Lid')];
    const name = p.name.trim();
    if (p.place !== 'none' && name) {
      await S.loadFont(p.font, name);
      const hole = p.place === 'tag', it = fit(S, name, p.font, hole ? 30 : 36, p.tagW - (hole ? 22 : 10));
      const tw = it.w + 12 + (hole ? 10 : 0), th = it.h + 10;
      const gt = S.grid({ x0: -tw / 2 - 2, y0: -th / 2 - 2, x1: tw / 2 + 2, y1: th / 2 + 2 });
      // a tag is a rounded card with a string hole; the side piece follows the letters, like a sticker
      let tagF = hole ? S.draw(gt, c => { c.beginPath(); c.roundRect(-tw / 2, -th / 2, tw, th, 5); c.fill(); })
        : S.round(S.offset(S.draw(gt, c => it.draw(c, 0, 0)), 3.5), 1.5);
      if (hole) tagF = S.subtract(tagF, S.circle(gt, -tw / 2 + 6, 0, 2.2));
      const tx = hole ? 5 : 0, dy = -4 * ey - 12 - th / 2;
      out.push(part(hole ? 'البطاقة' : 'خلفية الاسم', 'tag', hole ? p.c3 : p.c2, S.extrude(tagF, 0, 2, p.foot)?.translate(0, dy, 0), 'Tag'));
      out.push(part('الاسم', 'tagname', hole ? p.c2 : p.c3, S.extrude(S.draw(gt, c => it.draw(c, tx, 0)), 2 - SEAM, 3)?.translate(0, dy, 0), 'Tag'));
    }
    return out.filter(Boolean);
  },
};
