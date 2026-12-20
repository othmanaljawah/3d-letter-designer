import { assembled, chk, col, font, part, rng, sel, tab, txt } from './shared.js';


// «تقويم رمضان»: a box with 30 grooves and 30 slides, one taken out each day. Every slide is one colour and carries
// one element of an Eid scene (the sky, the crescent, hills, minarets, the mosque, lanterns, clouds, palms, a curtain,
// and on the last the Eid phrase), so the scene is whole on Eid. Every element touches its slide's frame: it stands on
// the bottom bar, hangs on a thread from the top bar, or is tied to the frame by a thin bridge. The number tabs rise
// toward the back so all 30 stay readable. Sizes follow the reference (a 134 × 98 slide, grooves every t + 1.9 mm);
// the drawings are our own.
const NAMES = [['السماء', 'Sky'], ['سماء الغروب بالنجوم', 'Sunset sky with stars'], ['الهلال الكبير', 'The big crescent'], ['هلال صغير بنجمة', 'Small crescent and star'],
  ['هضاب بعيدة', 'Far mesas'], ['تلال', 'Hills'], ['منارة بعيدة يسار', 'Far minaret, left'], ['منارة بعيدة يمين', 'Far minaret, right'], ['كثبان', 'Dunes'],
  ['منارة عالية يسار', 'Tall minaret, left'], ['منارة عالية يمين', 'Tall minaret, right'], ['المسجد', 'The mosque'], ['كثبان منخفضة', 'Low dunes'],
  ['فانوس معلّق', 'Hanging lantern'], ['هضاب قريبة', 'Near mesas'], ['غيوم خلفية', 'Back clouds'], ['غيوم الوسط', 'Middle clouds'], ['نخلتان يسار', 'Two palms, left'],
  ['نخلة يمين', 'Palm, right'], ['كثبان قريبة', 'Near dunes'], ['فانوس كبير', 'Big lantern'], ['غيوم أمامية', 'Front clouds'], ['نخلة كبيرة يسار', 'Big palm, left'],
  ['نخلتان يمين', 'Two palms, right'], ['حبل الزينة', 'Garland'], ['غيمة صغيرة', 'Small cloud'], ['كثبان أمامية', 'Front dunes'], ['الستارة المقوّسة', 'Arched curtain'],
  ['غيوم قريبة', 'Near clouds'], ['عبارة العيد', 'The Eid phrase']];
const PALETTES = {
  dusk: ['#fff2c8', '#e06a3a', '#fff2c8', '#ffe7a8', '#b0607a', '#8e5578', '#7a4e7e', '#7a4e7e', '#6a4475', '#4a3566', '#4a3566', '#2e2142', '#ffd36e', '#ffd36e', '#ffd36e',
    '#3b2a55', '#33244a', '#24173a', '#24173a', '#2a1a30', '#ffd36e', '#24173a', '#1e1428', '#1e1428', '#ffd36e', '#ffd36e', '#fff2c8', '#2a1a30', '#1e1428', '#ffd36e'],
  night: ['#e9b949', '#1c2e6e', '#f4e3a1', '#e9b949', '#3e5a9c', '#34508e', '#2d457e', '#2d457e', '#283f74', '#22366a', '#22366a', '#1b2c5c', '#e9b949', '#e9b949', '#e9b949',
    '#18264f', '#152246', '#121d3e', '#121d3e', '#101a38', '#e9b949', '#0e1732', '#0c142c', '#0c142c', '#e9b949', '#e9b949', '#f4e3a1', '#0e1732', '#0c142c', '#e9b949'],
};
const N = 30, TOP = 95.4;                            // the top bar's lower edge, in slide units (a slide is 134 × 98)

// ---- drawing, in slide units: x −67…67, y 0…98, y up ----
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const box = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const cut = (c, f) => { c.save(); c.globalCompositeOperation = 'destination-out'; f(); c.restore(); };
const star = (c, x, y, R, n = 5, ir = 0.42) => { c.beginPath(); for (let i = 0; i < 2 * n; i++) { const g = Math.PI / 2 + i * Math.PI / n, r = i % 2 ? R * ir : R; c.lineTo(x + r * Math.cos(g), y + r * Math.sin(g)); } c.closePath(); c.fill(); };
// a pointed arch w wide, its feet at y and its point at y + h
function arch(c, x, y, w, h) {
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y + h - w * 0.55);
  c.quadraticCurveTo(x - w / 2, y + h - w * 0.1, x, y + h); c.quadraticCurveTo(x + w / 2, y + h - w * 0.1, x + w / 2, y + h - w * 0.55);
  c.lineTo(x + w / 2, y); c.closePath(); c.fill();
}
const crescent = (c, x, y, r) => { c.save(); disc(c, x, y, r); c.globalCompositeOperation = 'destination-out'; disc(c, x + r * 0.4, y + r * 0.2, r * 0.84); c.restore(); };
const onion = (c, x, y, r) => {                      // a dome r wide each side, its foot at y
  c.beginPath(); c.moveTo(x - r, y); c.bezierCurveTo(x - r * 1.2, y + r * 0.8, x - r * 0.3, y + r * 1.25, x, y + r * 1.9);
  c.bezierCurveTo(x + r * 0.3, y + r * 1.25, x + r * 1.2, y + r * 0.8, x + r, y); c.closePath(); c.fill();
};
const finial = (c, x, y, h) => {                     // a pole with two beads and a small crescent on top
  c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.stroke();
  disc(c, x, y + h * 0.35, h * 0.14); disc(c, x, y + h * 0.62, h * 0.1); crescent(c, x, y + h + h * 0.15, h * 0.2);
};
function minaret(c, x, h, w, dome) {
  box(c, x - w * 0.6, 0, w * 1.2, h * 0.08);
  box(c, x - w / 2, 0, w, h * 0.64);
  for (const f of dome ? [0.42, 0.64] : [0.64]) { poly(c, [[x - w / 2, h * f - 1.6], [x + w / 2, h * f - 1.6], [x + w * 0.85, h * f], [x - w * 0.85, h * f]]); box(c, x - w * 0.9, h * f, w * 1.8, 1.2, 0.4); }
  box(c, x - w * 0.38, h * 0.64, w * 0.76, h * 0.17);
  if (dome) { onion(c, x, h * 0.8, w * 0.4); finial(c, x, h * 0.8 + w * 0.74, h * 0.07); } else { poly(c, [[x - w * 0.46, h * 0.81], [x + w * 0.46, h * 0.81], [x, h * 0.96]]); finial(c, x, h * 0.95, h * 0.06); }
  cut(c, () => { for (const f of [0.18, 0.32, 0.5]) box(c, x - w * 0.12, h * f, w * 0.24, h * 0.07, w * 0.12); });
}
function mosque(c, x, w) {
  const hb = w * 0.3, y0 = hb + w * 0.07, r = w * 0.29;
  box(c, x - w / 2, 0, w, hb); box(c, x - w * 0.34, hb, w * 0.68, w * 0.07);
  c.beginPath(); c.moveTo(x - r, y0); c.bezierCurveTo(x - r * 1.08, y0 + r * 1.15, x + r * 1.08, y0 + r * 1.15, x + r, y0); c.closePath(); c.fill();
  finial(c, x, y0 + r * 0.84, w * 0.13);
  for (const d of [-1, 1]) {
    const cx = x + d * w * 0.37, rr = w * 0.1;
    c.beginPath(); c.moveTo(cx - rr, hb); c.bezierCurveTo(cx - rr, hb + rr * 1.35, cx + rr, hb + rr * 1.35, cx + rr, hb); c.closePath(); c.fill();
    finial(c, cx, hb + rr * 0.95, w * 0.07);
  }
  cut(c, () => { arch(c, x, -1, w * 0.15, hb * 0.74); for (const d of [-1, 1]) for (const e of [0.2, 0.33]) arch(c, x + d * w * e, hb * 0.3, w * 0.06, hb * 0.38); });
}
function lantern(c, x, yb, h) {                      // its bottom at yb, hung from a thread to the top bar
  const w = h * 0.5, top = yb + h;
  c.lineWidth = 1.05; c.beginPath(); c.moveTo(x, TOP + 0.6); c.lineTo(x, top - 1); c.stroke();
  c.beginPath(); c.arc(x, top - 1.3, 1.3, 0, Math.PI * 2); c.stroke();
  onion(c, x, top - h * 0.27, w * 0.3);
  box(c, x - w * 0.5, top - h * 0.3, w, 1.4, 0.5);
  poly(c, [[x - w * 0.44, top - h * 0.3], [x + w * 0.44, top - h * 0.3], [x + w * 0.52, top - h * 0.55], [x + w * 0.38, top - h * 0.8], [x - w * 0.38, top - h * 0.8], [x - w * 0.52, top - h * 0.55]]);
  box(c, x - w * 0.42, top - h * 0.84, w * 0.84, 1.4, 0.5);
  poly(c, [[x - w * 0.24, top - h * 0.84], [x + w * 0.24, top - h * 0.84], [x, yb]]);
  cut(c, () => { for (const d of [-1, 0, 1]) { const pw = Math.max(1.4, w * 0.13); box(c, x + d * w * 0.25 - pw / 2, top - h * 0.72, pw, h * 0.34, pw / 2); } });
}
function palm(c, x, h, lean, sc = 1) {
  const tx = x + lean, ty = h;
  c.lineWidth = 2.6 * sc; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + lean * 0.2, h * 0.55, tx, ty); c.stroke();
  c.lineWidth = 1.1 * sc;
  for (let i = 1; i < 8; i++) { const u = i / 8, px = x + lean * (u * u * 0.8 + u * 0.2), py = h * u; c.beginPath(); c.moveTo(px - 1.9 * sc, py - 0.4); c.lineTo(px + 1.9 * sc, py + 0.6); c.stroke(); }
  for (const [deg, l] of [[-168, 1], [-142, 0.95], [-118, 0.8], [-95, 0.58], [-70, 0.7], [-44, 0.95], [-20, 1], [-4, 0.9], [155, 0.78], [118, 0.56], [62, 0.56], [22, 0.78]]) {
    const g = deg * Math.PI / 180, L = h * 0.38 * l * sc, ex = tx + Math.cos(g) * L, ey = ty + Math.sin(g) * L * 0.55 - Math.abs(Math.cos(g)) * L * 0.3;
    const mx = tx + Math.cos(g) * L * 0.5, my = ty + Math.sin(g) * L * 0.3 + L * 0.13;
    c.lineWidth = 1.1 * sc; c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
    for (let j = 1; j <= 9; j++) {                   // leaflets, shorter toward the tip
      const u = j / 10, qx = (1 - u) ** 2 * tx + 2 * (1 - u) * u * mx + u * u * ex, qy = (1 - u) ** 2 * ty + 2 * (1 - u) * u * my + u * u * ey;
      const dx = 2 * (1 - u) * (mx - tx) + 2 * u * (ex - mx), dy = 2 * (1 - u) * (my - ty) + 2 * u * (ey - my), dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl, ll = L * 0.2 * (1 - u * 0.7);
      for (const sd of [-1, 1]) poly(c, [[qx - ux * 0.5, qy - uy * 0.5], [qx + ux * 0.6, qy + uy * 0.6], [qx + ux * ll * 0.5 - uy * sd * ll, qy + uy * ll * 0.5 + ux * sd * ll - ll * 0.28]]);
    }
  }
  for (const d of [-1, 1]) { const cx = tx + d * 1.8 * sc, cy = ty - 2.4 * sc; disc(c, cx, cy, 1.3 * sc); disc(c, cx + d, cy - 1.2 * sc, 1.1 * sc); disc(c, cx - d * 0.6, cy - 1.6 * sc, sc); }
}
const dunes = (c, pts) => {
  c.beginPath(); c.moveTo(-70, -1); c.lineTo(-70, pts[0][1]);
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], m = (x0 + x1) / 2; c.bezierCurveTo(m, y0, m, y1, x1, y1); }
  c.lineTo(70, pts[pts.length - 1][1]); c.lineTo(70, -1); c.closePath(); c.fill();
};
const mesas = (c, base, list) => {                   // flat-topped hills on a ground at `base`
  box(c, -70, -1, 140, base + 1);
  for (const [x, w, h] of list) {
    const d = h * 0.45;
    c.beginPath(); c.moveTo(x - w / 2 - d, base); c.bezierCurveTo(x - w / 2 - d * 0.4, base, x - w / 2 - d * 0.2, h, x - w / 2, h);
    for (let u = 1; u <= 6; u++) c.lineTo(x - w / 2 + w * u / 6, h + (u % 2 ? 0.4 : -0.2));
    c.bezierCurveTo(x + w / 2 + d * 0.2, h, x + w / 2 + d * 0.4, base, x + w / 2 + d, base); c.closePath(); c.fill();
  }
};
const clouds = (c, x, w, h, seed = 0) => {           // a bank of cloud from the bottom up to about h
  box(c, x - w / 2, -1, w, h * 0.45 + 1);
  const n = Math.max(3, Math.round(w / 13));
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; disc(c, x - w / 2 + w * u, h * 0.45, h * (0.38 + 0.17 * (0.5 + 0.5 * Math.sin(i * 2.1 + seed)))); }
};
const hangCrescent = (c, x, y, r) => {
  c.lineWidth = 1.05; c.beginPath(); c.moveTo(x, TOP + 0.6); c.lineTo(x, y + r - 0.6); c.stroke();
  crescent(c, x, y, r); star(c, x + r * 0.55, y - r * 0.05, r * 0.3);
};
const SCENE = [
  c => box(c, -70, -2, 140, 102),
  c => { box(c, -70, -2, 140, 102); cut(c, () => [[-56, 84], [-30, 90], [-8, 82], [14, 90], [36, 84], [58, 88], [-44, 72], [2, 72], [26, 70], [48, 66], [-20, 64], [62, 70], [-62, 62], [40, 94], [-36, 94], [8, 62]].forEach(([x, y], i) => (i % 3 ? disc(c, x, y, 0.8) : star(c, x, y, 1.8, 4, 0.35)))); },
  c => crescent(c, -31, 69, 28.5),
  c => hangCrescent(c, 50, 66, 6.5),
  c => mesas(c, 14, [[-46, 22, 36], [-8, 14, 30], [30, 26, 40], [60, 10, 28]]),
  c => dunes(c, [[-68, 26], [-44, 32], [-14, 22], [16, 30], [44, 23], [68, 30]]),
  c => minaret(c, -60, 48, 6, false),
  c => minaret(c, 60, 44, 6, true),
  c => dunes(c, [[-68, 15], [-36, 20], [-4, 13], [28, 19], [68, 14]]),
  c => minaret(c, -51, 74, 8.5, true),
  c => minaret(c, 51, 70, 8.5, false),
  c => mosque(c, 0, 76),
  c => dunes(c, [[-68, 18], [-30, 22], [10, 16], [44, 21], [68, 17]]),
  c => lantern(c, -50, 46, 30),
  c => mesas(c, 9, [[-58, 16, 20], [22, 22, 15]]),
  c => clouds(c, 0, 138, 26, 1),
  c => clouds(c, -8, 150, 18, 4),
  c => { palm(c, -52, 46, -5, 0.9); palm(c, -38, 38, 4, 0.8); },
  c => palm(c, 48, 58, 6),
  c => dunes(c, [[-68, 10], [-30, 13], [8, 9], [40, 12], [68, 9]]),
  c => lantern(c, 50, 50, 26),
  c => clouds(c, 10, 152, 13, 7),
  c => palm(c, -54, 64, 7, 1.1),
  c => { palm(c, 46, 40, -4, 0.85); palm(c, 60, 34, 3, 0.75); },
  c => {                                            // a rope sagging from the top bar with stars and crescents on it
    const y = a => TOP + 0.2 - 12 * (1 - (a / 66) ** 2);
    c.lineWidth = 1.05; c.beginPath(); for (let a = -67; a <= 67; a++) (a === -67 ? c.moveTo(a, TOP + 0.4) : c.lineTo(a, Math.min(TOP + 0.4, y(a)))); c.stroke();
    for (let a = -60, i = 0; a <= 60; a += 12, i++) {
      const yy = y(a); c.beginPath(); c.moveTo(a, yy); c.lineTo(a, yy - 2.4); c.stroke();
      if (i % 2) crescent(c, a, yy - 5, 2.6); else star(c, a, yy - 4.6, 2.6);
    }
  },
  c => clouds(c, -30, 64, 10, 2),
  c => dunes(c, [[-68, 6], [-30, 9], [0, 5], [34, 8], [68, 5]]),
  c => {                                            // a curtain of pointed arches, a tassel at each joint
    const n = 7, w = 134 / n;
    c.beginPath(); c.moveTo(-68, 99); c.lineTo(-68, 84);
    for (let i = 0; i < n; i++) { const a = -67 + w * i; c.bezierCurveTo(a + w * 0.08, 88, a + w * 0.38, 90.4, a + w / 2, 92.2); c.bezierCurveTo(a + w * 0.62, 90.4, a + w * 0.92, 88, a + w, 84); }
    c.lineTo(68, 99); c.closePath(); c.fill();
    for (let i = 1; i < n; i++) { const a = -67 + w * i; poly(c, [[a - 1.1, 84.6], [a + 1.1, 84.6], [a + 0.5, 80.5], [a - 0.5, 80.5]]); disc(c, a, 79.4, 1.5); }
  },
  c => { clouds(c, -46, 48, 13, 3); clouds(c, 48, 44, 11, 5); },
  null,                                             // the phrase: drawn with its font
];

// Ties every loose piece of a slide to its largest piece (the frame) by a bridge 1.1 mm wide; crumbs under 0.9 mm go.
function tie(S, a) {
  const { W, H, k, ox, oy } = a.g, n = W * H, lab = new Int32Array(n).fill(-1), comps = [];
  for (let p0 = 0; p0 < n; p0++) {
    if (lab[p0] >= 0 || a.f[p0] <= 0) continue;
    const list = [p0]; lab[p0] = comps.length;
    for (let q = 0; q < list.length; q++) {
      const v = list[q], x = v % W;
      for (const w of [x > 0 ? v - 1 : -1, x < W - 1 ? v + 1 : -1, v - W, v + W]) if (w >= 0 && w < n && lab[w] < 0 && a.f[w] > 0) { lab[w] = comps.length; list.push(w); }
    }
    comps.push(list);
  }
  if (comps.length < 2) return a;
  const main = comps.reduce((m, l) => (l.length > m.length ? l : m)), step = Math.max(1, Math.floor(main.length / 4000)), ms = [];
  for (let j = 0; j < main.length; j += step) ms.push(main[j]);
  const mm = v => [ox + (v % W + 0.5) / k, oy + (H - Math.floor(v / W) - 0.5) / k], drop = new Set(), lines = [];
  for (const l of comps) {
    if (l === main) continue;
    if (l.length < (0.9 * k) ** 2) { drop.add(lab[l[0]]); continue; }
    let best = Infinity, pa = 0, pb = 0;
    const cs = Math.max(1, Math.floor(l.length / 200));
    for (let u = 0; u < l.length; u += cs) for (const m of ms) { const d = (l[u] % W - m % W) ** 2 + (Math.floor(l[u] / W) - Math.floor(m / W)) ** 2; if (d < best) { best = d; pa = l[u]; pb = m; } }
    lines.push([mm(pa), mm(pb)]);
  }
  let f = drop.size ? S.redist({ g: a.g, f: a.f.map((v, i) => (drop.has(lab[i]) ? -1 / k : v)) }) : a;
  if (lines.length) f = S.union(f, S.draw(a.g, c => { c.strokeStyle = '#fff'; c.lineWidth = 1.1; c.lineCap = 'round'; for (const [[x0, y0], [x1, y1]] of lines) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } }));
  return f;
}

let CACHE = { key: '', geos: [] };                   // the slides of the last build: moving the day slider only moves them

export const ramadan = {
  tabs: [
    tab('اللوحة', 'Plaque',
      rng('day', 'شوف اللوحة في اليوم', 'See the scene on day', 30, 1, 30),
      sel('phrase', 'عبارة العيد في آخر لوحة', 'The Eid phrase on the last slide', 'ruqaa', [['ruqaa', 'عيد مبارك — خط رقعة', 'Eid Mubarak — Ruqaa'],
        ['reemkufi', 'عيد مبارك — خط كوفي', 'Eid Mubarak — Kufi'], ['amiri', 'عيد مبارك — خط نسخ', 'Eid Mubarak — Naskh'], ['english', 'نص إنجليزي Eid / Mubarak', 'English Eid / Mubarak']]),
      sel('palette', 'الألوان', 'Colours', 'dusk', [['dusk', 'غروب برتقالي وبنفسجي', 'Orange and purple dusk'], ['night', 'ليل أزرق وذهبي', 'Blue and gold night']]),
      { ...txt('w1', 'الكلمة الأولى (يسار)', 'First word (left)', 'Eid', 12), when: p => p.phrase === 'english' },
      { ...txt('w2', 'الكلمة الثانية (يمين)', 'Second word (right)', 'Mubarak', 14), when: p => p.phrase === 'english' },
      { ...font('font', 'خط العبارة', 'Phrase font', 'kaushan', ['kaushan', 'dancing', 'greatvibes', 'yellowtail', 'lobster']), when: p => p.phrase === 'english' }),
    tab('المقاس', 'Size',
      rng('W', 'عرض الشريحة (مم)', 'Slide width (mm)', 134, 110, 150),
      rng('t', 'سماكة الشريحة (مم)', 'Slide thickness (mm)', 1, 1, 1.6, 0.1),
      chk('arch', 'نافذة قوس مدبّب في الواجهة', 'Pointed-arch window in the front', true)),
    tab('الألوان', 'Colours', col('c1', 'الصندوق', 'Box', '#b3122e')),
  ],
  async build(p, S) {
    const W = p.W, s = W / 134, PH = 98 * s, t = p.t, fb = 2.6 * s, pitch = t + 1.9, gw = t + 0.45, ft = 3, wt = 5;
    const tabH = i => 12 + (N - 1 - i) * 1.3, tabMax = tabH(0), pal = PALETTES[p.palette] ?? PALETTES.dusk;
    const eng = p.phrase === 'english', pf = eng ? p.font : p.phrase;
    const key = JSON.stringify([W, t, p.phrase, eng && [p.w1, p.w2, p.font]]);
    if (CACHE.key !== key) {
      await Promise.all([S.loadFont('roboto', '0123456789'), S.loadFont(pf, eng ? `${p.w1}${p.w2}` : 'عيد مبارك')]);
      const g = S.grid({ x0: -70 * s, y0: -2, x1: 70 * s, y1: PH + tabMax + 2 }, 700, 5), geos = [];
      for (let i = 0; i < N; i++) {
        if (i) await new Promise(r => setTimeout(r));  // let the page answer between slides
        const th = tabH(i), tx = s * (-67 + 134 * (i % 6 + 0.5) / 6);
        const num = S.textItem(String(i + 1), 'roboto', { height: 5.3 });
        let f = S.draw(g, c => {
          c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round';
          c.save(); c.scale(s, s); c.beginPath(); c.rect(-67, 0, 134, 98); c.clip();
          if (SCENE[i]) SCENE[i](c);
          else if (eng) {                            // the two words, each tied to a side by a swash
            for (const [w, x, y, bw, bh] of [[p.w1, -36, 46, 38, 22], [p.w2, 24, 17, 66, 19]]) {
              if (!w.trim()) continue;
              const t1 = S.textItem(w, pf, { height: 10 }), it = S.textItem(w, pf, { height: Math.min(bh, bw * t1.h / t1.w) });
              it.draw(c, x, y, 1.6);
            }
            c.lineWidth = 1.5; c.beginPath(); c.moveTo(-66, 36); c.bezierCurveTo(-58, 36, -52, 37.5, -42, 37.2); c.stroke();
            c.beginPath(); c.moveTo(66, 8.4); c.bezierCurveTo(60, 8.4, 54, 9.2, 44, 9); c.stroke();
          } else {                                   // a plaque hung on two threads, the phrase cut out of it; lanterns and crescents beside
            const t1 = S.textItem('عيد مبارك', pf, { height: 10 }), w = 62, h = Math.min(30, w * t1.h / t1.w), it = S.textItem('عيد مبارك', pf, { height: h });
            const pw = it.w + 12, ph = h + 9, cy = 66;
            box(c, -pw / 2, cy - ph / 2, pw, ph, Math.min(9, ph * 0.3));
            c.lineWidth = 1.05; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * pw * 0.3, TOP + 0.6); c.lineTo(d * pw * 0.3, cy + ph / 2 - 0.5); c.stroke(); }
            cut(c, () => it.draw(c, 0, cy));
            for (const d of [-1, 1]) { lantern(c, d * (pw / 2 + 11), cy - 12, 24); hangCrescent(c, d * (pw / 2 + 27), cy + ph / 2 - 8, 5.5); }
          }
          c.restore();
          // the frame, the tab with its number cut through
          c.lineWidth = fb; c.strokeRect(-67 * s + fb / 2, fb / 2, 134 * s - fb, PH - fb);
          arch(c, tx, PH - 1, 15, th + 1);
          c.globalCompositeOperation = 'destination-out'; num.draw(c, tx, PH + th - 6.2);
        });
        f = tie(S, f);
        geos.push(S.extrude(f, 0, t));
      }
      CACHE = { key, geos };
    }
    // ---- the box: a floor with ridges between the grooves, two walls with ribs, a front with an arch window
    const Wb = W + 2 * wt, Hb = ft + PH - 1.2, yOf = i => wt + 2 + (N - 1 - i) * pitch + pitch / 2, yBack = wt + N * pitch + 3, gd = 1.5;
    const G = [S.boxGeo(-Wb / 2 + 0.01, Wb / 2 - 0.01, -2.99, yBack - 0.01, 0, ft - 1.2)];   // (a hair inside the walls: no two pieces share an edge)
    const ridges = fn => { let y0 = 0; for (let i = N - 1; i >= 0; i--) { const a = yOf(i) - gw / 2, b = yOf(i) + gw / 2; if (a > y0 + 0.05) fn(y0, a); y0 = b; } if (yBack > y0) fn(y0, yBack); };
    ridges((a, b) => G.push(S.boxGeo(-W / 2 + 1, W / 2 - 1, a, b, ft - 1.2 - 0.02, ft)));
    for (const sx of [-1, 1]) {
      G.push(S.boxGeo(sx > 0 ? W / 2 + 0.3 : -W / 2 - wt, sx > 0 ? W / 2 + wt : -W / 2 - 0.3, -3, yBack, 0, Hb));
      ridges((a, b) => G.push(S.boxGeo(sx > 0 ? W / 2 - gd + 0.3 : -W / 2 - 0.31, sx > 0 ? W / 2 + 0.31 : -W / 2 + gd - 0.3, a, b - 0.01, 0, Hb - 0.01)));
    }
    const gf = S.grid({ x0: -Wb / 2 - 2, y0: -2, x1: Wb / 2 + 2, y1: Hb + 2 });
    const front = S.draw(gf, c => {
      c.fillRect(-Wb / 2, 0, Wb, Hb);
      c.globalCompositeOperation = 'destination-out';
      const ow = W - 6.4, sill = ft + 3, ap = Hb - 3.6, sp = ap - ow * 0.17;
      c.beginPath();
      if (p.arch) { c.moveTo(-ow / 2, sill); c.lineTo(-ow / 2, sp); c.bezierCurveTo(-ow / 2, sp + ow * 0.09, -ow * 0.12, ap - ow * 0.06, 0, ap); c.bezierCurveTo(ow * 0.12, ap - ow * 0.06, ow / 2, sp + ow * 0.09, ow / 2, sp); c.lineTo(ow / 2, sill); c.closePath(); } else c.roundRect(-ow / 2, sill, ow, ap - sill, 4);
      c.fill();
    });
    G.push(S.extrude(front, 0, 3).rotateX(Math.PI / 2));
    const boxGeo = S.merge(G);
    // ---- print layout, as the reference: two slides to a bed, the second turned half round above the first
    // so their number tabs sit side by side (the middle pair's moved 22 mm clear), four beds to a row, the box
    // at the left; each slide stays its own object
    const step = W + 60, out = [part('الصندوق (يُطبع واقفاً)', 'box', p.c1, boxGeo.clone().translate(-1.5 * step - Wb - 60, -yBack / 2, 0))];
    const slide = (i, g) => part(`اليوم ${i + 1} · ${NAMES[i][0]}`, `day-${String(i + 1).padStart(2, '0')}`, pal[i], g, `Day ${i + 1} · ${NAMES[i][1]}`);
    for (let i = 0; i < N; i += 2) {
      const bed = i / 2, gx = (bed % 4) * step - 1.5 * step, gy = -Math.floor(bed / 4) * 300;
      const A = CACHE.geos[i].clone(), B = CACHE.geos[i + 1].clone().rotateZ(Math.PI);
      A.computeBoundingBox(); B.computeBoundingBox();
      const tA = tabH(i), tB = tabH(i + 1), aTop = A.boundingBox.max.y - tA;
      B.translate(i % 6 === 2 ? 22 : 0, aTop + Math.max(tA, tB) + 2 - tB - B.boundingBox.min.y, 0);
      out.push(slide(i, A.translate(gx, gy - aTop, 0)), slide(i + 1, B.translate(gx, gy - aTop, 0)));
    }
    // after assembly: each slide stands in its groove, the days left on the shelf shown; opens on this view, as the reference
    return assembled(out, file => {
      if (file === 'box') return boxGeo.clone();
      const i = +file.slice(4) - 1;
      if (i >= p.day) return null;
      return CACHE.geos[i].clone().rotateX(Math.PI / 2).translate(0, yOf(i) + t / 2, ft - 1.2);
    }, true);
  },
};
