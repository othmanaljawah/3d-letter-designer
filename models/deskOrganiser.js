import { PRINT_TAB, SEAM, assembled, chk, col, fit, font, part, rng, tab, txt, upright } from './shared.js';

// «منظم مكتب بالاسم»: a desk tray with columns whose front is the name: the front plate follows the
// letters' outline, with a pocket in their shape that the name piece sits in, standing proud of it; the
// back wall is the name's silhouette. Measured on the reference: floor 2.4 mm, front and back 3 mm.
export const deskOrganiser = {
  nameKey: 'name',
  tabs: [
    tab('الاسم', 'Name', txt('name', 'الاسم أو العبارة', 'Name or phrase', 'Olivia', 14),
      font('font', 'الخط', 'Font', 'fredoka', ['fredoka', 'chewy', 'luckiest', 'titan', 'baloobh', 'marhey'])),
    tab('المقاسات (على حسب مكتبك)', 'Sizes (to suit your desk)',
      rng('W', 'العرض (مم)', 'Width (mm)', 210, 80, 300),
      rng('H', 'الارتفاع (مم)', 'Height (mm)', 85, 40, 140),
      rng('D', 'العمق (مم)', 'Depth (mm)', 70, 30, 140)),
    tab('الحروف والإطار', 'Letters & frame',
      rng('outline', 'عرض الإطار حول الحروف (مم)', 'Frame round the letters (mm)', 3, 1, 8, 0.5),
      rng('bold', 'تسميك الحروف (مم)', 'Letters bolder by (mm)', 0.15, 0, 2, 0.05),
      rng('sp', 'تباعد الحروف (مم)', 'Letter spacing (mm)', 0, -3, 8, 0.5)),
    tab('ترتيب الأقسام', 'Compartments',
      rng('cols', 'الأعمدة', 'Columns', 3, 1, 8),
      rng('wallH', 'ارتفاع الجدران (مم)', 'Wall height (mm)', 40, 15, 100),
      rng('wall', 'سماكة الجدار والأرضية (مم)', 'Wall thickness (mm)', 2, 1.2, 4, 0.2)),
    tab('اللمسة النهائية', 'Finish',
      col('c1', 'الغلاف', 'Organiser', '#f4ede3'), col('c2', 'الاسم', 'Name', '#eaa5b3'),
      rng('pocket', 'عمق الجيب (مم)', 'Pocket depth (mm)', 1.6, 0.6, 3, 0.1),
      rng('relief', 'بروز الحروف (مم)', 'Letters stand out by (mm)', 1.6, 0.6, 3, 0.1),
      rng('clr', 'خلوص كل جانب (مم)', 'Clearance each side (mm)', 0.2, 0, 0.6, 0.05),
      rng('explode', 'فكّ الحروف للفحص (مم)', 'Pull the letters out to check (mm)', 0, 0, 40),
      chk('show', 'أظهر الحروف', 'Show the letters', true)),
    PRINT_TAB,
  ],
  async build(p, S) {
    const name = p.name.trim().slice(0, 14);
    if (!name) return [];
    await S.loadFont(p.font, name);
    const { W, H, D, outline: ol, bold: b, wall: t, pocket: rd, relief: rs } = p;
    const Hw = Math.min(p.wallH, H - 2), tp = Math.max(3, rd + 1.4), bp = 3, fl = 2.4;
    // the name as large as the front allows with its frame round it; spacing is in mm, the font's is in ems
    const maxH = H - 2 * ol - 2 * b, maxW = W - 2 * ol - 2 - 2 * b;
    let N = fit(S, name, p.font, maxH, maxW);
    for (let i = 0; i < 3 && p.sp; i++) N = fit(S, name, p.font, maxH, maxW, { spacing: p.sp / (100 * N.k) });
    // drawn upright: x across, y up from the floor; the letters' foot is the frame's width above it
    const g = S.grid({ x0: -W / 2 - 6, y0: -3, x1: W / 2 + 6, y1: H + 4 }, 1700, 8);
    let L = S.draw(g, c => N.draw(c, 0, ol + b + N.bh / 2));
    if (b) L = S.offset(L, b);
    const above = S.draw(g, c => c.fillRect(-W, 0, 2 * W, H + 10));
    const base = S.draw(g, c => c.fillRect(-W / 2, 0, W, Hw));
    const frame = S.round(S.offset(L, ol), 0.5);
    // the back: the frame's silhouette, every column of it filled down to the floor
    const { W: gw, H: gh } = g, cov = new Float32Array(gw * gh), seen = new Uint8Array(gw);
    for (let r = 0; r < gh; r++) for (let i = 0; i < gw; i++) { if (frame.f[r * gw + i] > 0) seen[i] = 1; cov[r * gw + i] = seen[i]; }
    const front = S.intersect(S.round(S.union(base, frame), 0.9), above);
    const back = S.intersect(S.round(S.union(base, S.coverage(g, cov)), 1.2), above);
    const pocket = S.offset(L, p.clr);
    // stood up: a slab drawn in the grid becomes y0..y1 deep (y = 0 the front face, the back at D)
    const slab = (f, y0, y1) => upright(S.extrude(f, -y1, -y0));
    const xs = Array.from({ length: p.cols + 1 }, (_, i) => -W / 2 + t + i * (W - 2 * t) / p.cols);
    // (pieces reach SEAM into each other, so the casing is one closed solid)
    const y0 = tp - SEAM, y1 = D - bp + SEAM;
    const casing = S.merge([
      slab(S.subtract(front, pocket), 0, rd), slab(front, rd - SEAM, tp), slab(back, D - bp, D),
      S.boxGeo(-W / 2 + SEAM, W / 2 - SEAM, SEAM, D - SEAM, 0, fl),
      S.boxGeo(-W / 2, -W / 2 + t, y0, y1, 0, Hw), S.boxGeo(W / 2 - t, W / 2, y0, y1, 0, Hw),
      ...xs.slice(1, -1).map(x => S.boxGeo(x - t / 2, x + t / 2, y0, y1, 0, Hw)),
    ]);
    if (!p.show) return [part('الغلاف', 'casing', p.c1, casing, 'Organiser')];
    // the name piece prints flat in front of the organiser; put together, it sits in its pocket,
    // `relief` proud of the front (or pulled `explode` mm out of it, to check the fit)
    const flat = S.extrude(L, 0, rd + rs, p.foot);
    flat.computeBoundingBox();
    const fy = -flat.boundingBox.max.y - 10;
    return assembled([
      part('الغلاف', 'casing', p.c1, casing, 'Organiser'),
      part('الاسم', 'name', p.c2, flat.translate(0, fy, 0), 'Name'),
    ], (f, geo) => (f === 'name' ? upright(geo.translate(0, -fy, p.explode - rd)) : geo), true);
  },
};
