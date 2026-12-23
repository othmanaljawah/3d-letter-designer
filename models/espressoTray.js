import { KIT_IMAGES, PIC_MODES, PRINT_TAB, SEAM, chk, col, fit, font, img, part, picField, rng, sel, tab, txt } from './shared.js';


// «صحن قهوة بالاسم»: a tray with a rim, a shallow seat for each cup, optional writing and logo.
export const espressoTray = {
  nameKey: 'text',
  tabs: [
    tab('المقاس', 'Size',
      sel('shape', 'شكل الصينية', 'Tray shape', 'rect', [['rect', 'مستطيل (زوايا مستديرة حسب الاستدارة)', 'Rectangle (corners rounded by the radius)'], ['pill', 'كبسولة (نصف دائرة في الطرفين)', 'Capsule (half circles at the ends)'], ['oval', 'بيضاوي', 'Oval'], ['cut', 'زوايا مقطوعة', 'Cut corners'], ['scoop', 'زوايا مقعّرة', 'Scooped corners']]),
      chk('auto', 'مقاس تلقائي حسب عدد الفناجين', 'Size from the number of cups', false),
      { ...rng('L', 'الطول (مم)', 'Length (mm)', 230, 100, 350), when: p => !p.auto },
      { ...rng('Wd', 'العرض (مم)', 'Width (mm)', 150, 60, 250), when: p => !p.auto },
      rng('cups', 'عدد الفناجين', 'Cups', 4, 1, 12), rng('perRow', 'عدد الفناجين في الصف', 'Cups per row', 2, 1, 6),
      rng('cupD', 'قطر الفنجان أو صحنه (مم)', 'Cup or saucer diameter (mm)', 62, 40, 120), rng('gap', 'المسافة بين الفناجين (مم)', 'Gap between cups (mm)', 8, 4, 20),
      rng('rad', 'استدارة / قطع الزوايا (مم)', 'Corner rounding / cut (mm)', 8, 0, 30),
      chk('seats', 'أماكن الفناجين (حفر 1 مم في القاعدة)', 'Cup seats (1 mm hollows in the floor)', false)),
    tab('الحافة والسماكة', 'Rim & thickness',
      rng('rimH', 'ارتفاع الحافة (مم)', 'Rim height (mm)', 10, 4, 25), rng('base', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 3, 2, 6, 0.5), rng('rimW', 'سماكة الحافة (مم)', 'Rim wall (mm)', 2.4, 1.6, 5, 0.2)),
    tab('الكتابة', 'Writing',
      txt('text', 'الاسم أو العبارة (اختياري)', 'Name or phrase (optional)', '', 30),
      font('font', 'الخط', 'Font', 'lalezar', ['lalezar', 'baloobh', 'luckiest', 'ruqaa', 'titan', 'fredoka']),
      sel('mode', 'نوع الكتابة', 'Writing type', 'raised', [['raised', 'بارزة', 'Raised'], ['filled', 'محفورة ومعبّأة بلون', 'Engraved and filled with a colour'], ['engraved', 'محفورة (فاضية)', 'Engraved (empty)']]),
      rng('tsize', 'حجم الكتابة (مم)', 'Writing size (mm)', 12, 6, 40), rng('trot', 'دوران الكتابة (درجة)', 'Writing rotation (degrees)', 0, -180, 180, 5),
      rng('tx', 'مكان الكتابة يمين/يسار (مم)', 'Writing position right/left (mm)', 0, -160, 160, 0.5), rng('ty', 'مكان الكتابة فوق/تحت (مم)', 'Writing position up/down (mm)', 0, -120, 120, 0.5),
      { ...rng('relief', 'بروز الكتابة (مم)', 'Writing height (mm)', 1.2, 0.6, 2.5, 0.1), when: p => p.mode === 'raised' },
      { ...rng('edep', 'عمق الحفر (مم)', 'Engrave depth (mm)', 1.4, 0.4, 2.4, 0.2), when: p => p.mode !== 'raised' }),
    tab('شعارك', 'Your logo',
      chk('useLogo', 'حط شعار على الصينية', 'Put a logo on the tray', false),
      { ...img('logo', 'ارفع شعارك (PNG شفاف أو صورة بخلفية سادة)', 'Upload your logo (transparent PNG or a plain background)'), when: p => p.useLogo },
      { ...sel('logoMode', 'ما يُطبع من الشعار', 'Which parts of the logo', 'dark', PIC_MODES), when: p => p.useLogo && !!p.logo },
      { ...chk('keepBg', 'لا تشيل الخلفية (خلّها جزء من الشعار)', "Keep the background (it becomes part of the logo)", false), when: p => p.useLogo && !!p.logo },
      { ...rng('lsize', 'حجم الشعار (مم)', 'Logo size (mm)', 40, 14, 120), when: p => p.useLogo && !!p.logo },
      { ...rng('lx', 'مكانه يمين/يسار (مم)', 'Its position right/left (mm)', 0, -160, 160, 0.5), when: p => p.useLogo && !!p.logo },
      { ...rng('ly', 'مكانه فوق/تحت (مم)', 'Its position up/down (mm)', 0, -120, 120, 0.5), when: p => p.useLogo && !!p.logo }),
    tab('الألوان', 'Colours', col('c1', 'الصينية', 'Tray', '#8c8576'), col('c2', 'حافة الصينية', 'Tray rim', '#c9a24a'), col('c3', 'الكتابة والشعار', 'Writing and logo', '#2b2118')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const rows = Math.ceil(p.cups / p.perRow), per = Math.min(p.perRow, p.cups), d = p.cupD, gp = p.gap;
    // the size from the cups, as the reference works it out: a cup and a gap each, 28 mm more, and a band for the writing
    const band = p.text.trim() ? p.tsize + 8 : 0;
    const L = p.auto ? per * (d + gp) + 28 : p.L, W = p.auto ? rows * (d + gp) + 28 + band : p.Wd;
    const g = S.grid({ x0: -L / 2 - 2, y0: -W / 2 - 2, x1: L / 2 + 2, y1: W / 2 + 2 });
    const r = Math.min(p.rad, W / 2, L / 2), k = p.shape === 'scoop' ? Math.max(r, 3) : r;
    const B = S.draw(g, c => {
      c.beginPath();
      if (p.shape === 'pill') c.roundRect(-L / 2, -W / 2, L, W, W / 2);
      else if (p.shape === 'oval') c.ellipse(0, 0, L / 2, W / 2, 0, 0, Math.PI * 2);
      else if (p.shape === 'cut') [[-L / 2 + k, -W / 2], [L / 2 - k, -W / 2], [L / 2, -W / 2 + k], [L / 2, W / 2 - k], [L / 2 - k, W / 2], [-L / 2 + k, W / 2], [-L / 2, W / 2 - k], [-L / 2, -W / 2 + k]].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      else c.roundRect(-L / 2, -W / 2, L, W, p.shape === 'scoop' ? 0 : r);
      c.fill();
      if (p.shape === 'scoop') { c.globalCompositeOperation = 'destination-out'; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => { c.beginPath(); c.arc(sx * L / 2, sy * W / 2, k, 0, Math.PI * 2); c.fill(); }); }
    });
    const inner = S.offset(B, -p.rimW - 1);
    const seats = p.seats && S.intersect(S.draw(g, c => {
      for (let i = 0; i < p.cups; i++) {
        const row = Math.floor(i / per), inRow = row === rows - 1 ? p.cups - row * per : per, ci = i - row * per;
        c.beginPath(); c.arc((ci - (inRow - 1) / 2) * (d + gp), ((rows - 1) / 2 - row) * (d + gp), d / 2, 0, Math.PI * 2); c.fill();
      }
    }), inner);
    const text = p.text.trim();
    if (text) await S.loadFont(p.font, text);
    const it = text ? fit(S, text, p.font, p.tsize, L - 2 * p.rimW - 6, { rot: p.trot }) : null;
    // the writing near the front edge (ty moves it up), drawn with a 0.4 mm pen as there
    const T = it ? S.intersect(S.draw(g, c => it.draw(c, p.tx, -W / 2 + 13 + band / 2 + p.ty, 0.4)), inner) : null;
    const pic = p.useLogo && p.logo && KIT_IMAGES.get('espressoTray.logo');
    let logo = pic ? picField(S, g, pic, p.lx, p.ly, p.lsize, p.logoMode) : null;
    // keeping the background: the whole picture is a raised tile, and its traced parts are cut through it
    if (logo && p.keepBg) {
      const lh = p.lsize * pic.height / pic.width;
      logo = S.subtract(S.draw(g, c => { c.beginPath(); c.roundRect(p.lx - p.lsize / 2, p.ly - lh / 2, p.lsize, lh, 2); c.fill(); }), logo);
    }
    if (logo) logo = S.intersect(logo, inner);
    const engr = T && p.mode !== 'raised' ? Math.min(p.edep, p.base - 0.8) : 0;
    // the base in layers: cup seats are 1 mm deep, engraved writing `engr` deep
    const cuts = [[1, seats], [engr, T]].filter(([dd, f]) => dd > 0 && f);
    const levels = [...new Set(cuts.map(([dd]) => p.base - dd))].sort((a, b) => a - b).concat([p.base]);
    let prev = 0;
    const geo = levels.map((zt, i) => {
      const gone = cuts.filter(([dd]) => p.base - dd <= prev + 1e-6).map(([, f]) => f);
      const f = gone.length ? S.subtract(B, gone.reduce((a, b) => S.union(a, b))) : B;
      const e = S.extrude(f, i ? prev - SEAM : 0, zt, i ? 0 : p.foot); prev = zt; return e;
    });
    // the rim's top 1.4 mm (half the rim if it is lower than 2.8) is a piece of its own colour
    const rimF = S.subtract(B, S.offset(B, -p.rimW)), dt = Math.min(1.4, p.rimH / 2);
    geo.push(S.extrude(rimF, p.base - SEAM, p.base + p.rimH - dt));
    const textG = T && (p.mode === 'raised' ? S.extrude(T, p.base - SEAM, p.base + p.relief) : p.mode === 'filled' ? S.extrude(T, p.base - engr, p.base) : null);
    return [
      part('الصينية', 'tray', p.c1, S.merge(geo)),
      part('حافة الصينية', 'rim', p.c2, S.extrude(rimF, p.base + p.rimH - dt - SEAM, p.base + p.rimH)),
      textG && part('الكتابة', 'text', p.c3, textG),
      logo && part('الشعار', 'logo', p.c3, S.extrude(logo, p.base - SEAM, p.base + p.relief)),
    ].filter(Boolean);
  },
};
