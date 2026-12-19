import { SEAM, chk, col, fit, font, part, rng, sel, tab, txt } from './shared.js';


// «ميدالية بستايل الألعاب»: bold words in a dark frame with a drop shadow, like a game badge.
export const gameBadge = {
  nameKey: 'l1',
  tabs: [
    tab('الكتابة', 'Writing',
      txt('l1', 'السطر الأول', 'Line 1', 'WANTED', 20), txt('l2', 'السطر الثاني', 'Line 2', '', 24),
      font('font', 'الخط', 'Font', 'titan', ['titan', 'alfaslab', 'bebas', 'graduate', 'abril', 'lalezar']),
      rng('size', 'حجم الاسم (مم) — ارتفاع الميدالية مع إطارها', 'Name size (mm) — the badge height with its frame', 24, 14, 48),
      rng('tilt', 'الميلان (درجة)', 'Tilt (degrees)', 0, -15, 15),
      sel('align', 'محاذاة السطر الثاني والنجوم', 'Align line 2 and the stars', 'c', [['c', 'وسط', 'Centre'], ['l', 'يسار', 'Left'], ['r', 'يمين', 'Right']])),
    tab('النجوم', 'Stars',
      rng('stars', 'عدد النجوم', 'Number of stars', 0, 0, 6),
      sel('spos', 'مكانها', 'Position', 'above', [['above', 'فوق', 'Above'], ['below', 'تحت', 'Below']])),
    tab('الميدالية', 'Keychain',
      chk('ring', 'حلقة تعليق', 'Keyring loop', true),
      sel('side', 'جهة الحلقة', 'Loop side', 'L', [['L', 'يسار', 'Left'], ['R', 'يمين', 'Right']]),
      rng('frame', 'عرض الإطار الداكن (مم)', 'Dark frame width (mm)', 1.5, 0.8, 5, 0.1),
      rng('shadow', 'ظل الإطار (مم)', 'Frame shadow (mm)', 1.3, 0, 4, 0.1),
      rng('bt', 'سماكة القاعدة (مم)', 'Base thickness (mm)', 2.4, 1.6, 5, 0.2),
      rng('relief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.6, 0.8, 3, 0.2)),
    tab('الألوان', 'Colours', col('c1', 'الإطار', 'Frame', '#16161a'), col('c2', 'الظل', 'Shadow', '#16161a'), col('c3', 'الكتابة', 'Text', '#f4f4f4'), col('c4', 'النجوم', 'Stars', '#ffc21a')),
  ],
  async build(p, S) {
    await S.loadFont(p.font, (p.l1 + p.l2).trim() || 'A');
    // as in the reference: the size is the badge's height with its frame and shadow, and the lettering is narrow
    const th = Math.max(6, p.size - 2 * p.frame - p.shadow), o = { rot: p.tilt, sx: 0.8 };
    const t1 = fit(S, p.l1, p.font, th, 0, o), t2 = fit(S, p.l2, p.font, th * 0.55, 0, o);
    if (!t1 && !t2) return [];
    const a = p.tilt * Math.PI / 180, rot = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const w1 = t1?.w ?? 0, h1 = t1?.h ?? 0, n = p.stars, ss = p.size * 0.5, rowW = n ? n * ss * 1.25 - ss * 0.25 : 0;
    const ax = w => (p.align === 'l' ? -w1 / 2 + w / 2 : p.align === 'r' ? w1 / 2 - w / 2 : 0);
    const y2 = -h1 / 2 - 2 - (t2?.h ?? 0) / 2, low = t2 ? y2 - t2.h / 2 : -h1 / 2;
    const p2 = t2 ? rot([ax(t2.w), y2]) : null;
    const sy = p.spos === 'above' ? h1 / 2 + 2 + ss / 2 : low - 2 - ss / 2;
    const stars = Array.from({ length: n }, (_, i) => rot([ax(rowW) - rowW / 2 + ss / 2 + i * ss * 1.25, sy]));
    const hw = Math.max(w1, t2?.w ?? 0, rowW) / 2;
    const r = Math.hypot(hw, Math.max(Math.abs(sy) + ss / 2, Math.abs(low), h1 / 2)) + p.frame + p.shadow + 14;
    const g = S.grid({ x0: -r, y0: -r, x1: r, y1: r });
    const texts = (dx, dy) => S.draw(g, c => { t1?.draw(c, dx, dy); t2?.draw(c, p2[0] + dx, p2[1] + dy); });
    const starsAt = (dx, dy) => (n ? S.symbol(g, 'star', stars.map(([x, y]) => [x + dx, y + dy]), ss) : null);
    const outline = (dx, dy) => { const t = texts(dx, dy), s = starsAt(dx, dy); return S.close(S.offset(s ? S.union(t, s) : t, p.frame), p.frame + 1); };
    const text = texts(0, 0), st = starsAt(0, 0);
    let frame = outline(0, 0), shadow = p.shadow > 0 ? outline(p.shadow, -p.shadow) : null;
    if (p.ring) {
      const sgn = p.side === 'R' ? 1 : -1, hw1 = Math.max(w1, t2?.w ?? 0) / 2, [rx, ry] = rot([sgn * (hw1 + p.frame + 3.8), 0]);
      const bar = S.draw(g, c => { c.save(); c.rotate(a); c.fillRect(sgn > 0 ? hw1 - 6 : -hw1 - p.frame - 3.8, -2.4, p.frame + 9.8, 4.8); c.restore(); });
      const hole = S.circle(g, rx, ry, 2.3);
      frame = S.subtract(S.union(frame, bar, S.circle(g, rx, ry, 4.6)), hole);
      if (shadow) shadow = S.subtract(shadow, hole);
    }
    const bt = p.bt, top = bt + p.relief;
    return [
      part('الإطار', 'frame', p.c1, S.extrude(frame, 0, bt)),
      shadow && part('الظل', 'shadow', p.c2, S.extrude(S.subtract(shadow, frame), 0, bt)),
      part('الكتابة', 'text', p.c3, S.extrude(text, bt - SEAM, top)),
      st && part('النجوم', 'stars', p.c4, S.extrude(S.subtract(st, S.offset(text, 0.4)), bt - SEAM, top)),
    ].filter(Boolean);
  },
};
