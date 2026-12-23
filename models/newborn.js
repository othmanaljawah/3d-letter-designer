import { PRINT_TAB, SEAM, assembled, chk, col, fieldBox, fit, font, letter, part, rand, rng, sel, slotStand, sq, stack, tab, txt } from './shared.js';

// «لوحة ترحيب بالمولود», big-letter style: a thick letter with a coloured face inside a rim, the name tilted
// across it (sticking out on its own backing), and the birth details, small drawings, stars,
// moon and cloud laid out in the free room of the face.
async function bigLetter(S, p, name, nameFont, details) {
  const ch = p.letter.trim();
  if (!ch) return [];
  const L = S.textItem(ch, p.lFont, { height: p.lh }), st = p.stretch, Lw = L.w * st, Lh = L.h;
  const N = name ? fit(S, name, nameFont, Lh * 0.3, Lw * p.nwPct / 100) : null;
  const ext = Math.max(Lw, N ? N.w : 0) / 2 + 12;
  const g = S.grid({ x0: -ext, y0: -Lh / 2 - 12, x1: ext, y1: Lh / 2 + 12 });
  const letterF = S.round(S.draw(g, c => { c.save(); c.scale(st, 1); L.draw(c, 0, 0); c.restore(); }), p.lRound);
  const ny = Lh / 2 - Lh * p.npos / 100, tilt = p.tilt * Math.PI / 180;
  const nameF = N ? S.draw(g, c => { c.translate(0, ny); c.rotate(tilt); N.draw(c, 0, 0); }) : null;
  const back = nameF ? S.round(S.offset(nameF, 2.5), 1) : null;                 // the name's own backing
  const body = back ? S.union(letterF, back) : letterF;
  const face = S.intersect(back ? S.union(S.offset(body, -p.rim), S.offset(nameF, 1.2)) : S.offset(body, -p.rim), S.offset(body, -0.8));
  // free room on the face for the small things: inside the face, clear of the name
  const room = S.offset(face, -1.5), keep = nameF ? S.offset(nameF, 3) : null, taken = [];
  const fits = (x, y, w, h) => {
    const pts = [];
    for (const fx of [-0.5, 0, 0.5]) for (const fy of [-0.5, 0, 0.5]) pts.push([x + fx * w, y + fy * h]);
    return pts.every(([a, b]) => S.sample(room, a, b) > 0 && (!keep || S.sample(keep, a, b) <= 0)) &&
      taken.every(([x2, y2, w2, h2]) => Math.abs(x - x2) > (w + w2) / 2 + 1 || Math.abs(y - y2) > (h + h2) / 2 + 1);
  };
  // place a w × h box: the highest free spot below `below`, nearest to `nearX`; or the lowest when `low`
  const place = (w, h, { below = Infinity, nearX = null, side = 0, low = false } = {}) => {
    let best = null;
    for (let y = Lh / 2; y > -Lh / 2; y -= 1.5) {
      if (y + h / 2 > below) continue;
      for (let x = -ext; x < ext; x += 1.5) {
        if ((side > 0 && x < 0) || (side < 0 && x > 0) || !fits(x, y, w, h)) continue;
        const score = (low ? y : -y) * 10 + (nearX === null ? 0 : Math.abs(x - nearX));
        if (!best || score < best[2]) best = [x, y, score];
      }
      if (best && !low && best[1] - y > h) break;              // found on a higher row already
    }
    if (best) taken.push([best[0], best[1], w, h]);
    return best;
  };
  const th = Lh * 0.045, ic = th * 2.3, ink = [];
  const icon = (c, kind, x, y, s) => {
    const r = s / 2; c.save(); c.translate(x, y); c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.8, s * 0.09);
    if (kind === 'clock') {
      c.beginPath(); c.arc(0, 0, r * 0.92, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, r * 0.6); c.moveTo(0, 0); c.lineTo(r * 0.45, -r * 0.2); c.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(r * 0.72 * Math.cos(a), r * 0.72 * Math.sin(a)); c.lineTo(r * 0.85 * Math.cos(a), r * 0.85 * Math.sin(a)); c.stroke(); }
    } else if (kind === 'ruler') {
      c.strokeRect(-r, -r * 0.3, 2 * r, r * 0.6);
      for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * r * 0.22, r * 0.3); c.lineTo(i * r * 0.22, i % 2 ? r * 0.08 : -r * 0.06); c.stroke(); }
    } else {
      for (const sx of [-1, 1]) {                                 // two small feet
        c.beginPath(); c.ellipse(sx * r * 0.36, -r * 0.15, r * 0.24, r * 0.48, sx * 0.15, 0, Math.PI * 2); c.fill();
        for (let t = 0; t < 4; t++) { c.beginPath(); c.arc(sx * r * (0.2 + t * 0.1), r * 0.45 + (t === 0 ? 0.04 : 0) * r, r * (0.09 - t * 0.012), 0, Math.PI * 2); c.fill(); }
      }
    }
    c.restore();
  };
  // details down the letter in reading order: date, clock, time, length, ruler, feet, weight
  const [date, time, len, wt] = details;
  const items = [[date, 'text'], [p.icons && time && 'clock', 'icon'], [time, 'text'], [len, 'text'], [p.icons && len && 'ruler', 'icon'], [p.icons && wt && 'feet', 'icon'], [wt, 'text']].filter(([v]) => v);
  let below = Infinity, nearX = null;
  for (const [v, kind] of items) {
    let done = false;
    for (let k = 1; k > 0.5 && !done; k *= 0.85) {
      const it = kind === 'text' ? fit(S, v, p.numFont, th * k, Lw * 0.35) : null;
      const [w, h] = it ? [it.w, it.h] : [ic * k, ic * k];
      const at = place(w, h, { below, nearX });
      if (!at) continue;
      ink.push(it ? c => it.draw(c, at[0], at[1]) : c => icon(c, v, at[0], at[1], ic * k));
      below = at[1] - h / 2 - 0.5; nearX = at[0]; done = true;
    }
  }
  let small = ink.length ? S.draw(g, c => ink.forEach(f => f(c))) : null;
  // stars as a small cluster up on the right; the cloud with the moon low on the right
  const add = f => { small = small ? S.union(small, f) : f; };
  if (p.stars) {
    const sz = Lh * 0.13, at = place(sz, sz * 0.8, { side: 1 }) ?? place(sz, sz * 0.8);
    if (at) {
      const R = rand(5 + p.stars);
      for (let i = 0; i < p.stars; i++) add(S.symbol(g, 'star', [[at[0] + (R() - 0.5) * sz * 0.75, at[1] + (R() - 0.5) * sz * 0.55]], sz * (0.16 + R() * 0.14)));
    }
  }
  if (p.cloud || p.moon) {
    const sz = Lh * 0.16, at = place(sz, sz * 0.7, { side: 1, low: true }) ?? place(sz, sz * 0.7, { low: true });
    if (at) {
      const moon = p.moon && S.symbol(g, 'moon', [[at[0] + (p.cloud ? sz * 0.12 : 0), at[1] - (p.cloud ? sz * 0.08 : 0)]], sz * (p.cloud ? 0.45 : 0.8));
      // with the cloud, the moon is cut into it (it shows in the face colour)
      if (p.cloud) add(moon ? S.subtract(S.symbol(g, 'cloud', [[at[0], at[1] - sz * 0.1]], sz), S.offset(moon, 0.4)) : S.symbol(g, 'cloud', [[at[0], at[1] - sz * 0.1]], sz));
      else if (moon) add(moon);
    }
  }
  if (small) small = S.intersect(small, S.offset(face, -0.6));
  const D = p.ld, skin = 0.6;
  return [
    part('جسم الحرف', 'body', p.c1, S.merge([S.extrude(body, 0, D - skin, p.foot), S.extrude(S.subtract(body, face), D - skin - SEAM, D)]), 'Letter'),
    part('وجه الحرف', 'face', p.c2, S.extrude(face, D - skin, D), 'Letter'),
    nameF && part('الاسم', 'name', p.c3, S.extrude(S.intersect(nameF, body), D - SEAM, D + p.relief), 'Letter'),
    small && !S.isEmpty(small) && part('البيانات والرسومات', 'details', p.c3, S.extrude(small, D - SEAM, D + p.tRelief), 'Letter'),
  ].filter(Boolean);
}

// Text sized as the reference sizes it: by its font size, the largest that keeps its advance within
// `w` and its em within `h`; drawn centred as canvas text is.
const boxFit = (S, t, f, w, h) => {
  if (!t) return null;
  const one = S.textItem(t, f, { k: 1 });
  return S.textItem(t, f, { k: Math.min(h / 100, w / Math.max(one.adv, 1e-3)) });
};

// Pieces of a name that do not touch are moved straight down until each big piece's bottom is on the
// lowest one's (so every piece stands on the base); a dot or hamza follows the big piece above or under
// it and closes the gap to it. `back` decides the pieces; `face` moves with them. Returns [back, face].
function dropPieces(S, back, face) {
  const { W, H, k } = back.g, N = W * H, lab = new Int32Array(N), size = [0], low = [0];
  let n = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (back.f[p0] <= 0 || lab[p0]) continue;
    n++; lab[p0] = n; let c = 0, m = 0;
    for (const st = [p0]; st.length;) {
      const q = st.pop(), x = q % W, y = (q - x) / W; c++; if (y > m) m = y;
      for (const r of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (r >= 0 && r < N && back.f[r] > 0 && !lab[r]) { lab[r] = n; st.push(r); }
    }
    size.push(c); low.push(m);
  }
  if (n < 2) return [back, face];
  const mx = Math.max(...size), big = i => size[i] > 0.15 * mx;
  let Y = 0;
  for (let i = 1; i <= n; i++) if (big(i) && low[i] > Y) Y = low[i];
  const dy = low.map((m, i) => (i && big(i) ? Y - m : 0)), ov = Math.round(0.5 * k);
  for (let l = 1; l <= n; l++) {
    if (big(l)) continue;
    let best = null;
    for (let p0 = 0; p0 < N; p0++) {
      if (lab[p0] !== l) continue;
      const x = p0 % W, y0 = (p0 - x) / W;
      for (const s of [1, -1]) for (let y = y0 + s, d = 1; y >= 0 && y < H && d < 80 * k; y += s, d++) {
        const q = lab[y * W + x];
        if (q === l) break;
        if (q && big(q)) { if (!best || d < best.d) best = { d, s, to: q }; break; }
      }
    }
    dy[l] = best ? dy[best.to] + best.s * Math.max(0, best.d - 1 - ov) : 0;
  }
  if (!dy.some(Boolean)) return [back, face];
  // every pixel belongs to the piece nearest to it, and moves down with it
  const own = Int32Array.from(lab), q = [];
  for (let p0 = 0; p0 < N; p0++) if (own[p0]) q.push(p0);
  for (let h = 0; h < q.length; h++) {
    const p0 = q[h], x = p0 % W;
    for (const r of [x ? p0 - 1 : -1, x < W - 1 ? p0 + 1 : -1, p0 - W, p0 + W]) if (r >= 0 && r < N && !own[r]) { own[r] = own[p0]; q.push(r); }
  }
  const move = a => {
    const b = S.offset(a, 0); b.f.fill(-1e3);
    for (let p0 = 0; p0 < N; p0++) {
      const d = dy[own[p0]] || 0, x = p0 % W, y = (p0 - x) / W + d;
      if (y >= 0 && y < H) b.f[y * W + x] = Math.max(b.f[y * W + x], a.f[p0]);
    }
    return b;
  };
  return [move(back), move(face)];
}

// A clock and two small feet, our own simple line and dot drawings, `s` mm across, centred on (x, y).
function infoIcon(c, kind, x, y, s) {
  c.save(); c.translate(x, y); c.fillStyle = c.strokeStyle = '#000'; c.lineCap = c.lineJoin = 'round';
  c.lineWidth = Math.max(1.1, s * 0.12);
  if (kind === 'clock') {
    c.beginPath(); c.arc(0, 0, s * 0.42, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(0, s * 0.26); c.lineTo(0, 0); c.lineTo(s * 0.2, -s * 0.07); c.stroke();
  } else {
    for (const side of [-1, 1]) {
      c.save(); c.translate(side * s * 0.2, side * s * 0.08); c.rotate(-side * 0.18);
      c.beginPath(); c.ellipse(0, -s * 0.12, s * 0.12, s * 0.25, 0, 0, Math.PI * 2); c.fill();
      [[-0.09, 0.2, 0.06], [-0.02, 0.25, 0.05], [0.05, 0.24, 0.045], [0.1, 0.2, 0.04], [0.13, 0.14, 0.035]]
        .forEach(([tx, ty, r]) => { c.beginPath(); c.arc(side * tx * s, ty * s, r * s, 0, Math.PI * 2); c.fill(); });
      c.restore();
    }
  }
  c.restore();
}

// «لوحة ترحيب بالمولود», standing style, as the reference builds it: the name (its backing closed round it and
// shifted, the front name raised on it) standing on a long base whose front carries the birth details:
// the time under a clock, the date over the length, the weight under two feet. One piece: the base is
// exactly as deep as the name and the name sinks 0.6 mm into it; two pieces: a tab under the name goes
// into a slot in a deeper base.
async function standingName(S, p, ar, en, details) {
  const A = boxFit(S, ar, p.arFont, p.nw, p.nh);
  if (!A) return [];
  const D1 = p.nd, D2 = p.front, T = D1 + D2, bh = p.sbh, one = p.onePiece, cl = p.clr, ol = p.bgRim;
  const Wd = one ? D1 : Math.max(p.sbd, T + cl + 8), sd = Math.max(5, Math.min(12, bh - 5)), gp = 3.5;
  const m = ol + gp + Math.max(Math.abs(p.bgX), Math.abs(p.bgY)) + 4, hw = A.adv / 2 + m, hh = 50 + A.h / 2 + m;
  const gn = S.grid({ x0: -hw, y0: -hh - sd - 2, x1: hw, y1: hh });
  const at = (dx, dy) => S.draw(gn, c => A.draw(c, dx, dy, 0.6, true));
  let face = at(0, 0);
  let back = S.union(face, S.offset(S.redist(S.offset(at(p.bgX, p.bgY), ol + gp)), -gp));
  [back, face] = dropPieces(S, back, face);
  const bb = fieldBox(back), yb = bb.y0, bcx = (bb.x0 + bb.x1) / 2;
  // the tab: under the part of the shape that touches its lowest line (30 mm at least, or 60% of the width)
  let tx0 = Infinity, tx1 = -Infinity;
  for (let y = yb; y <= yb + 1.5; y += 0.2) for (const [a, b] of S.runs(back, y)) { tx0 = Math.min(tx0, a); tx1 = Math.max(tx1, b); }
  const minW = Math.min(30, (bb.x1 - bb.x0) * 0.6);
  if (tx1 - tx0 < minW) { const mid = (tx0 + tx1) / 2; tx0 = mid - minW / 2; tx1 = mid + minW / 2; }
  if (!one) back = S.union(back, sq(S, gn, (tx0 + tx1) / 2, yb - (sd - 0.6) / 2 + 0.2, tx1 - tx0, sd - 0.6 + 0.4));
  const tabL = tx1 - tx0, tcx = (tx0 + tx1) / 2;
  const L = Math.max(p.bl, tabL + 20, p.nw * 0.75, bb.x1 - bb.x0 + 10);
  // the base's front face, x across and y up it (0 = the bed), and the details raised on it
  const gf = S.grid({ x0: -L / 2 - 2, y0: -2, x1: L / 2 + 2, y1: bh + 2 });
  const ts = Math.min(p.bts, bh * 0.34), r1 = bh * 0.21, r2 = -bh * 0.2, cw = L * 0.29, ic = p.icons, cy = bh / 2;
  const [date, time, len, wt] = details;
  const info = (t, x, y, w) => { const it = boxFit(S, t, p.numFont, w, ts); return it && (c => it.draw(c, x, cy + y, 0.35, true)); };
  const draws = [
    info(time, -L * 0.34, ic ? r2 : 0, cw), info(date, 0, len ? r1 : 0, cw * 1.1), info(len, 0, r2, cw), info(wt, L * 0.34, ic ? r2 : 0, cw),
    ic && (c => infoIcon(c, 'clock', -L * 0.34, cy + r1, ts * 1.25)), ic && (c => infoIcon(c, 'feet', L * 0.34, cy + r1, ts * 1.9)),
  ].filter(Boolean);
  const panel = S.draw(gf, c => { c.beginPath(); c.roundRect(-L / 2 + 2, 2, L - 4, bh - 4, 4); c.fill(); });
  const front = S.intersect(S.draw(gf, c => draws.forEach(f => f(c))), panel);
  // the base: its front outline (rounded corners) through its depth, with the slot (two pieces) in its top
  const outline = S.draw(gf, c => { c.beginPath(); c.roundRect(-L / 2, 0, L, bh, Math.min(6, bh * 0.25)); c.fill(); });
  const slotW = T + cl, slot = sq(S, gf, tcx - bcx, bh - sd / 2 + 1, tabL + cl, sd + 2);
  const baseGeo = one ? alongY(S, outline, -Wd / 2, Wd / 2)
    : S.merge([alongY(S, outline, -Wd / 2, -slotW / 2), alongY(S, S.subtract(outline, slot), -slotW / 2 - SEAM, slotW / 2 + SEAM), alongY(S, outline, slotW / 2, Wd / 2)]);
  const out = [part('القاعدة', 'base', p.c1, baseGeo, 'Base'), part('البيانات', 'details', p.c3, alongY(S, front, -Wd / 2 - p.tRelief, -Wd / 2 + SEAM), 'Base')];
  // standing: the backing from the back face, the name in front of it; one piece sinks 0.6 mm into the base
  const yc = one ? 0 : D2 / 2, z = bh - yb - (one ? 0.6 : 0);
  const standing = grp => [part('جسم الاسم', 'body', p.c1, alongY(S, back, yc - D1 / 2, yc + D1 / 2)?.translate(-bcx, 0, z), grp),
    part('الاسم', 'name', p.c2, alongY(S, face, yc - D1 / 2 - D2, yc - D1 / 2 + SEAM)?.translate(-bcx, 0, z), grp)];
  if (one) return assembled([...out, ...standing('Base')], (f, g) => g);
  // two pieces: the name prints lying down behind the base, the backing first, then the name on it
  const y0 = Wd / 2 + 12 - yb + sd, up = standing('Name');
  out.push(part('جسم الاسم', 'body', p.c1, S.extrude(back, 0, D1, p.foot)?.translate(-bcx, y0, 0), 'Name'),
    part('الاسم', 'name', p.c2, S.extrude(face, D1 - SEAM, T)?.translate(-bcx, y0, 0), 'Name'));
  return assembled(out, (f, g) => (f === 'body' || f === 'name' ? up.find(x => x?.file === f)?.geometry ?? null : g));
}

// A field of the (x, z) plane extruded along y from y0 to y1 (for hinge knuckles and pins).
const alongY = (S, f, y0, y1) => S.extrude(f, -y1, -y0)?.rotateX(Math.PI / 2);

// «لوحة ترحيب بالمولود»: a baby's names and birth details on a standing plaque.
export const newborn = {
  nameKey: 'ar',
  tabs: [
    tab('النوع والاسم', 'Style & name',
      sel('style', 'شكل اللوحة', 'Style', 'stand', [['stand', 'الاسم واقف على قاعدة (المعلومات على القاعدة)', 'Name standing on a base (details on the base)'], ['arch', 'قوس ودائرة (المعلومات داخل الدائرة)', 'Arch and circle (details in the circle)'], ['letter', 'حرف كبير (المعلومات تترتّب داخل الحرف)', 'Big letter (details inside the letter)'], ['moon', 'قمر وغيمة (المعلومات داخل الغيمة)', 'Moon and cloud (details in the cloud)'], ['plate', 'الاسم على لوحة', 'Name on a plate']]),
      txt('ar', 'اسم المولود بالعربي', 'Baby name in Arabic', 'أمل', 20), font('arFont', 'خط الاسم', 'Name font', 'marhey', ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada']),
      { ...txt('en', 'اسم المولود بالإنجليزي', 'Baby name in English', 'Ghala', 20), when: p => p.style !== 'stand' },
      { ...font('enFont', 'خط الإنجليزي', 'English font', 'dancing', ['pacifico', 'lobster', 'dancing', 'kaushan', 'yellowtail', 'greatvibes']), when: p => p.style !== 'stand' },
      { ...letter('letter', 'الحرف الكبير', 'Big letter', 'K'), when: p => p.style === 'letter' },
      { ...font('lFont', 'خط الحرف', 'Letter font', 'fredoka', ['alfaslab', 'ultra', 'graduate', 'playfair', 'bebas', 'titan', 'rubik', 'rakkas', 'cairo', 'lalezar', 'baloo', 'lilita', 'fredoka']), when: p => p.style === 'letter' },
      { ...rng('lh', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 190, 100, 240, 5), when: p => p.style === 'letter' },
      { ...rng('stretch', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.15, 0.8, 1.6, 0.05), when: p => p.style === 'letter' },
      { ...rng('lRound', 'تدوير حواف الحرف (مم)', 'Letter corner rounding (mm)', 4, 0, 8, 0.5), when: p => p.style === 'letter' },
      { ...rng('nwPct', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 120, 50, 140, 5), when: p => p.style === 'letter' },
      { ...rng('npos', 'مكان الاسم (من فوق لتحت %)', 'Name position (top to bottom, %)', 57, 20, 85), when: p => p.style === 'letter' },
      { ...rng('tilt', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', -6, -25, 25), when: p => p.style === 'letter' },
      { ...rng('ld', 'عمق الحرف (مم)', 'Letter depth (mm)', 18, 6, 30), when: p => p.style === 'letter' },
      { ...rng('rim', 'عرض الحافة حول الوجه (مم)', 'Rim round the face (mm)', 2.6, 1.2, 5, 0.1), when: p => p.style === 'letter' },
      { ...chk('moon', 'قمر', 'Moon', true), when: p => p.style === 'letter' },
      { ...chk('cloud', 'غيمة', 'Cloud', true), when: p => p.style === 'letter' },
      { ...rng('stars', 'نجوم صغيرة', 'Small stars', 6, 0, 10), when: p => p.style !== 'stand' && p.style !== 'letter' }),
    tab('معلومات الولادة', 'Birth details',
      txt('date', 'التاريخ', 'Date', '2026-4-8', 16), txt('time', 'الوقت', 'Time', '16:17', 8),
      txt('len', 'الطول', 'Length', '41 cm', 10), txt('wt', 'الوزن', 'Weight', '1700 gr', 10),
      font('numFont', 'خط الأرقام', 'Digits font', 'fredoka', ['fredoka', 'baloobh', 'cairo', 'roboto', 'inter']),
      { ...chk('icons', 'رسومات صغيرة بجانب المعلومات (ساعة، مسطرة، أقدام)', 'Small drawings by the details (clock, ruler, feet)', true), when: p => p.style === 'stand' || p.style === 'letter' }),
    tab('المقاسات', 'Sizes',
      { ...chk('onePiece', 'قطعة واحدة: الاسم ملتصق بالقاعدة ويُطبع واقفاً (إطفاؤه: قطعتين، الاسم بلسان يدخل في فتحة)', 'One piece: the name joined to the base, printed standing (off: two pieces, the name has a tab for a slot)', true), when: p => p.style === 'stand' },
      { ...rng('nw', 'عرض الاسم (مم)', 'Name width (mm)', 150, 80, 260, 5), when: p => p.style === 'stand' },
      { ...rng('nh', 'أقصى ارتفاع للاسم (مم)', 'Name max height (mm)', 130, 40, 200, 5), when: p => p.style === 'stand' },
      { ...rng('nd', 'سماكة جسم الاسم (مم)', 'Name body thickness (mm)', 20, 6, 30, 0.5), when: p => p.style === 'stand' },
      { ...rng('front', 'بروز الاسم الأمامي للأمام (مم)', 'Front name sticks out by (mm)', 2.5, 1, 10, 0.5), when: p => p.style === 'stand' },
      { ...rng('bgRim', 'عرض حافة الخلفية حول الاسم (مم)', 'Backing rim round the name (mm)', 2.5, 0, 6, 0.5), when: p => p.style === 'stand' },
      { ...rng('bgX', 'إزاحة الخلفية يمين (+) يسار (−) (مم)', 'Backing shift right (+) / left (−) (mm)', -2, -6, 6, 0.5), when: p => p.style === 'stand' },
      { ...rng('bgY', 'إزاحة الخلفية فوق (+) تحت (−) (مم)', 'Backing shift up (+) / down (−) (mm)', 0, -6, 6, 0.5), when: p => p.style === 'stand' },
      { ...rng('bl', 'أقل طول للقاعدة (مم)', 'Minimum base length (mm)', 190, 80, 280, 5), when: p => p.style === 'stand' },
      { ...rng('sbh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 34, 14, 45), when: p => p.style === 'stand' },
      { ...rng('sbd', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 12, 40), when: p => p.style === 'stand' },
      { ...rng('bts', 'حجم الكتابة على القاعدة (مم)', 'Base text size (mm)', 11, 4, 16, 0.5), when: p => p.style === 'stand' },
      { ...rng('W', 'عرض اللوحة (مم)', 'Plate width (mm)', 170, 110, 260, 5), when: p => p.style !== 'stand' && p.style !== 'letter' },
      { ...rng('H', 'ارتفاع اللوحة (مم)', 'Plate height (mm)', 165, 100, 260, 5), when: p => p.style !== 'stand' && p.style !== 'letter' },
      { ...rng('T', 'سماكة اللوحة (مم)', 'Plate thickness (mm)', 5, 3, 10, 0.5), when: p => p.style !== 'stand' },
      { ...rng('relief', 'بروز الاسم (مم)', 'Name relief (mm)', 2.5, 0.8, 4, 0.1), when: p => p.style !== 'stand' },
      rng('tRelief', 'بروز الكتابة (مم)', 'Text relief (mm)', 1.2, 0.6, 3, 0.1),
      { ...chk('base', 'قاعدة بشق تقف فيها اللوحة (قطعة منفصلة)', 'Base with a slot to stand in (separate piece)', true), when: p => p.style !== 'stand' && p.style !== 'letter' },
      { ...rng('bw', 'عمق القاعدة (مم)', 'Base depth (mm)', 24, 16, 40), when: p => p.style !== 'stand' && p.style !== 'letter' && p.base },
      { ...rng('bh', 'ارتفاع القاعدة (مم)', 'Base height (mm)', 14, 8, 34), when: p => p.style !== 'stand' && p.style !== 'letter' && p.base },
      { ...rng('clr', 'خلوص الفتحة (مم) — زِده لو دخلت ضيقة', 'Slot clearance (mm) — raise it if the fit is tight', 0.25, 0.1, 0.6, 0.05), when: p => p.style !== 'letter' && !(p.style === 'stand' && p.onePiece) }),
    tab('الألوان', 'Colours', col('c1', 'القاعدة وجسم الاسم / اللوحة / جسم الحرف', 'Base and name body / plate / letter body', '#f2b8c6'), col('c2', 'الاسم الأمامي / وجه الحرف', 'Front name / letter face', '#f2e68a'),
      col('c3', 'الكتابة والنجوم', 'Text and stars', '#f2e68a')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const ar = p.ar.trim(), en = p.en.trim(), details = [p.date, p.time, p.len, p.wt].map(x => x.trim());
    await Promise.all([S.loadFont(p.arFont, ar || 'ا'), S.loadFont(p.enFont, en || 'A'), S.loadFont(p.numFont, details.join('') || '1'),
      p.style === 'letter' ? S.loadFont(p.lFont, p.letter) : null]);
    if (p.style === 'stand') return standingName(S, p, ar, en, details);
    if (p.style === 'letter') return bigLetter(S, p, en || ar, en ? p.enFont : p.arFont, details);
    const W = p.W, H = p.H, Wc = W - 24;
    const g = S.grid({ x0: -W / 2 - 6, y0: -H / 2 - 6, x1: W / 2 + 6, y1: H / 2 + 6 });
    let plateF, ny = H * 0.1, dy = -H * 0.3;
    if (p.style === 'plate') plateF = S.draw(g, c => { c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 12); c.fill(); });
    else if (p.style === 'arch') { plateF = S.plate(g, 'arch', 0, 0, W, H); ny = -H * 0.02; dy = -H * 0.33; }
    else { plateF = S.union(S.symbol(g, 'moon', [[-W * 0.12, H * 0.14]], H * 0.75), S.symbol(g, 'cloud', [[0, -H * 0.2]], W)); ny = -H * 0.14; dy = -H * 0.36; }
    const inside = S.offset(plateF, -2);
    const A = ar ? fit(S, ar, p.arFont, H * 0.22, Wc) : null, E = en ? fit(S, en, p.enFont, H * 0.12, Wc * 0.8) : null;
    const [ay, ey] = stack([A, E], 3, ny);
    const names = A || E ? S.intersect(S.draw(g, c => { A?.draw(c, 0, ay); E?.draw(c, 0, ey); }), inside) : null;
    const D = details.map(t => (t ? fit(S, t, p.numFont, 7, Wc / 2 - 6) : null));
    const rnd = rand(17 + p.stars);
    let small = S.draw(g, c => D.forEach((it, i) => it?.draw(c, (i % 2 ? 1 : -1) * Wc / 4, dy + (i < 2 ? 6 : -6))));
    if (p.stars) small = S.union(small, S.symbol(g, 'star', Array.from({ length: p.stars }, (_, i) => [(i % 2 ? 1 : -1) * W * (0.28 + rnd() * 0.14), H * (0.18 + rnd() * 0.26)]), 8));
    if (p.style === 'arch') small = S.union(small, S.subtract(S.circle(g, 0, H / 2 - W / 2, W * 0.3), S.circle(g, 0, H / 2 - W / 2, W * 0.3 - 2.2)));
    small = S.intersect(names ? S.subtract(small, S.offset(names, 1)) : small, inside);
    const { T } = p, out = [
      part('اللوحة', 'plate', p.c1, S.extrude(plateF, 0, T, p.foot), 'Plaque'),
      names && part('الاسم', 'name', p.c2, S.extrude(names, T - SEAM, T + p.relief), 'Plaque'),
      part('البيانات والنجوم', 'details', p.c3, S.extrude(small, T - SEAM, T + p.tRelief), 'Plaque'),
    ];
    if (p.base) out.push(slotStand(S, { W, H, slotW: T + 2 * p.clr, bw: p.bw, bh: p.bh, sd: Math.min(10, p.bh - 3), clr: p.clr }, p.c1));
    return out.filter(Boolean);
  },
};
