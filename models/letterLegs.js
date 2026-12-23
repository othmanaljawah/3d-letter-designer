import { SEAM, assembled, chk, col, font, letter, part, rng, sel, tab, upright } from './shared.js';


// «حرف يمشي على قدمين»: a thick letter printed standing, one print: two legs that swing from the first
// print (hip, knee and ankle hinges printed in place), shoes, arms with hands that rest on the shelf, and
// a bow. Set on the edge of a shelf, the legs hang down. Sizes follow the reference; the hinges, shoes,
// hands and bows are our own design.
const FONTS = ['lemonada', 'fredoka', 'lilita', 'titan', 'luckiest', 'bungee', 'bebas', 'anton', 'righteous', 'russo', 'chewy', 'bangers', 'poppins', 'rubik', 'baloo', 'shrikhand', 'lobster2', 'lobster', 'pacifico', 'marker', 'blackops', 'abril', 'playfair', 'cinzel', 'rakkas', 'lalezar', 'cairo', 'changa', 'kufam', 'baloobh', 'marhey', 'ruqaa', 'reemkufi', 'mada'];
const CLR = 0.4;   // gap round every moving part of a hinge, mm

// A field drawn in the (u, v) plane, made `x0..x1` thick, turned so u runs along y, v up, and the thickness along x.
const alongX = g => g && g.rotateX(Math.PI / 2).rotateZ(Math.PI / 2);
// A closed mesh whose faces may be wound either way: turned outward by its signed volume.
function closed(S, pos, idx, smooth) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]].map(j => [pos[3 * j], pos[3 * j + 1], pos[3 * j + 2]]);
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  if (v < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  return S.mesh(pos, idx, smooth);
}
// Rings of points round an axis, from a pole to a pole: prof is [[t, r], ...] along the axis.
function lathe(S, P0, dir, e1, e2, prof, n = 28, smooth = true, clampZ = -Infinity) {
  const pos = [], idx = [], at = (t, r, a) => [0, 1, 2].map(k => P0[k] + dir[k] * t + r * (Math.cos(a) * e1[k] + Math.sin(a) * e2[k]));
  const push = p => { pos.push(p[0], p[1], Math.max(clampZ, p[2])); return pos.length / 3 - 1; };
  const first = push(at(prof[0][0], 0, 0)), rings = [];
  for (let j = 1; j < prof.length - 1; j++) { const ring = []; for (let i = 0; i < n; i++) ring.push(push(at(prof[j][0], prof[j][1], 2 * Math.PI * i / n))); rings.push(ring); }
  const last = push(at(prof[prof.length - 1][0], 0, 0));
  for (let i = 0; i < n; i++) {
    const i1 = (i + 1) % n;
    idx.push(first, rings[0][i1], rings[0][i]);
    for (let j = 0; j < rings.length - 1; j++) idx.push(rings[j][i], rings[j][i1], rings[j + 1][i1], rings[j][i], rings[j + 1][i1], rings[j + 1][i]);
    idx.push(last, rings[rings.length - 1][i], rings[rings.length - 1][i1]);
  }
  return closed(S, pos, idx, smooth);
}
// A round bar with ball ends from P0 to P1, radius R.
function capsule(S, P0, P1, R) {
  const d = [0, 1, 2].map(k => P1[k] - P0[k]), L = Math.hypot(...d), t = d.map(v => v / L);
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let e1 = cr(t, [0, 1, 0]); if (Math.hypot(...e1) < 1e-6) e1 = cr(t, [1, 0, 0]);
  const n1 = Math.hypot(...e1); e1 = e1.map(v => v / n1); const e2 = cr(t, e1), prof = [], m = 7;
  for (let i = 0; i <= m; i++) { const a = Math.PI / 2 * i / m; prof.push([-R * Math.cos(a), R * Math.sin(a)]); }
  for (let i = 0; i <= m; i++) { const a = Math.PI / 2 * (1 - i / m); prof.push([L + R * Math.cos(a), R * Math.sin(a)]); }
  return lathe(S, P0, t, e1, e2, prof);
}
// A shoe: half an egg standing on the bed, its flat sole at y = y0 and its round top towards +y.
function shoe(S, xc, y0, ax, ay, az, zc) {
  const prof = [[0, 0]];
  for (let i = 1; i < 12; i++) { const a = Math.PI / 2 * i / 12; prof.push([ay * (1 - Math.cos(a)), Math.sin(a)]); }
  prof.push([ay, 1], [ay, 0]);
  // a lathe of unit radius along −y from the top, stretched to ax × az; the last ring closes the sole
  const g = lathe(S, [0, 0, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1], prof, 36, true);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setXYZ(i, xc + P.getX(i) * ax, y0 + ay + P.getY(i), Math.max(0, zc + P.getZ(i) * az));
  g.computeVertexNormals(); g.computeBoundingBox();
  return g;
}
// The bow tie and the hair bow, about s mm across, drawn on a canvas in mm (y up). cut: the fold lines.
function drawBow(c, kind, cx, cy, s, cut) {
  c.save();
  if (kind === 'tie') {
    for (const g of [-1, 1]) {
      c.beginPath(); c.moveTo(cx + g * 0.08 * s, cy + 0.1 * s);
      c.quadraticCurveTo(cx + g * 0.3 * s, cy + 0.38 * s, cx + g * 0.55 * s, cy + 0.31 * s);
      c.quadraticCurveTo(cx + g * 0.63 * s, cy, cx + g * 0.55 * s, cy - 0.31 * s);
      c.quadraticCurveTo(cx + g * 0.3 * s, cy - 0.38 * s, cx + g * 0.08 * s, cy - 0.1 * s);
      c.closePath(); c.fill();
    }
    c.beginPath(); c.roundRect(cx - 0.11 * s, cy - 0.14 * s, 0.22 * s, 0.28 * s, 0.06 * s); c.fill();
    if (cut) {
      c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, 0.035 * s);
      for (const g of [-1, 1]) for (const h of [-1, 1]) {
        c.beginPath(); c.moveTo(cx + g * 0.16 * s, cy + h * 0.05 * s); c.quadraticCurveTo(cx + g * 0.32 * s, cy + h * 0.2 * s, cx + g * 0.47 * s, cy + h * 0.13 * s); c.stroke();
      }
    }
  } else {
    for (const g of [-1, 1]) {
      c.beginPath(); c.ellipse(cx + g * 0.26 * s, cy + 0.1 * s, 0.27 * s, 0.17 * s, g * 0.35, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(cx + g * 0.04 * s, cy - 0.02 * s); c.lineTo(cx + g * 0.3 * s, cy - 0.42 * s);
      c.lineTo(cx + g * 0.21 * s, cy - 0.37 * s); c.lineTo(cx + g * 0.13 * s, cy - 0.47 * s); c.lineTo(cx - g * 0.02 * s, cy - 0.07 * s); c.closePath(); c.fill();
    }
    if (cut) {
      c.globalCompositeOperation = 'destination-out'; c.lineCap = 'round'; c.lineWidth = Math.max(1.1, 0.035 * s);
      for (const g of [-1, 1]) { c.beginPath(); c.moveTo(cx + g * 0.12 * s, cy + 0.06 * s); c.quadraticCurveTo(cx + g * 0.27 * s, cy + 0.2 * s, cx + g * 0.43 * s, cy + 0.15 * s); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
    }
    c.beginPath(); c.ellipse(cx, cy, 0.09 * s, 0.11 * s, 0, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

export const letterLegs = {
  letterKey: 'letter',
  tabs: [
    tab('الحرف', 'Letter',
      letter('letter', 'الحرف', 'Letter', 'A'), font('font', 'الخط', 'Font', 'poppins', FONTS),
      rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 100, 50, 180, 5),
      rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1, 0.8, 1.5, 0.05),
      rng('depth', 'عمق الحرف (مم)', 'Letter depth (mm)', 20, 8, 40)),
    tab('الرجلين واليدين', 'Legs & arms',
      rng('ls', 'حجم الرجلين', 'Leg size', 1.3, 0.8, 2.2, 0.05),
      rng('spread', 'توسيع المسافة بين الرجلين (مم)', 'Space between the legs, extra (mm)', 0, 0, 60),
      chk('arms', 'يدين', 'Arms', true),
      { ...rng('as', 'حجم اليدين', 'Arm size', 2.2, 1, 4, 0.1), when: p => p.arms },
      { ...rng('sh', 'مكان الكتف على جنب الحرف (% من الارتفاع)', 'Shoulder on the letter\'s side (% of its height)', 48, 8, 60), when: p => p.arms },
      { ...rng('hd', 'بُعد الكف عن الحرف (مم)', 'Hand distance from the letter (mm)', 14, 0, 40), when: p => p.arms },
      { ...rng('turn', 'لفّة الكف (درجة)', 'Hand turn (degrees)', 0, -60, 60), when: p => p.arms },
      sel('bow', 'زينة', 'Decoration', 'tie', [['none', 'بدون', 'None'], ['tie', 'فيونكة رجالية (ببيون) في الوسط', 'Bow tie in the middle'], ['hair', 'فيونكة بناتية فوق', 'Hair bow on top']])),
    tab('الألوان', 'Colours',
      col('c1', 'الحرف', 'Letter', '#f1e3b5'), col('c2', 'الرجلين', 'Legs', '#f1e3b5'),
      col('c3', 'الأحذية', 'Shoes', '#f1e3b5'), col('c4', 'الفيونكة', 'Bow', '#a0522d')),
  ],
  async build(p, S) {
    await S.loadFont(p.font, p.letter);
    const s = p.ls, D = p.depth, H = p.H;
    // ----- the letter, drawn upright in (x, height) and stood up D deep; its front face at y = fy
    const L = S.textItem(p.letter, p.font, { height: H, sx: p.sx });
    const g = S.grid({ x0: -L.w / 2 - 2, y0: -2, x1: L.w / 2 + 2, y1: H + 2 });
    const LM = S.draw(g, c => L.draw(c, 0, H / 2));
    let bot = -2, top = H + 2;
    while (bot < H && !S.runs(LM, bot).length) bot += 0.1;
    while (top > bot && !S.runs(LM, top).length) top -= 0.1;
    const HM = top - bot, fy = 3.5 * s;
    const edges = v => { const r = S.runs(LM, bot + v); return r.length ? [r[0][0], r[r.length - 1][1]] : null; };
    const stand = geo => geo && upright(geo).translate(0, fy + D, -bot);

    // ----- where the legs hang: under the letter's feet (its lowest 2 mm)
    let seg = [];
    for (let v = 0.2; v <= 2; v += 0.3) for (const r of S.runs(LM, bot + v)) seg.push(r.slice());
    seg.sort((a, b) => a[0] - b[0]);
    seg = seg.reduce((m, r) => { const q = m[m.length - 1]; if (q && r[0] <= q[1] + 0.3) q[1] = Math.max(q[1], r[1]); else m.push(r); return m; }, []);
    const hw = 8.6 * s;
    let hx = seg.length >= 2 ? [(seg[0][0] + seg[0][1]) / 2, (seg.at(-1)[0] + seg.at(-1)[1]) / 2]
      : [(seg[0] ?? [-hw, hw])[0], (seg[0] ?? [-hw, hw])[1]].map((x, i, a) => x + (i ? -1 : 1) * (a[1] - a[0]) * 0.27);
    const mid = (hx[0] + hx[1]) / 2, half = Math.max(hw * 1.15, (hx[1] - hx[0]) / 2 + p.spread / 2);
    hx = [mid - half, mid + half];

    // ----- hinge sizes (s = leg size)
    const zc = 3.4 * s, rp = 0.95 * s, Rk = 2.3 * s, Rc = zc, Wb = 8.6 * s, Hb = 6.1 * s, rr = 1.1 * s;
    const wt = 3.8 * s - 2 * CLR, hipReach = Math.hypot(0.9 * s, zc);
    const knee = -11.3 * s, ankle = -22.4 * s, shoeTop = ankle - Rc - CLR, shoeLen = 6.4 * s;
    const GS = S.grid({ x0: shoeTop - 6, y0: -1, x1: Rk + 1.5, y1: Hb + 1 }, 900);
    const rect = (u0, u1, v0, v1) => S.draw(GS, c => c.fillRect(Math.min(u0, u1), Math.min(v0, v1), Math.abs(u1 - u0), Math.abs(v1 - v0)));
    const disc = (u, r) => S.circle(GS, u, zc, r);
    // one link of a leg: a tongue round the pin at a, and from `start` down a body that ends at b in a fork
    // with its own pin; the next link's tongue turns in the fork's slot
    const link = (a, b, reach) => {
      // the slot is long enough for the tongue's foot (down to the bed, zc from the pin) to turn in
      const start = a - reach - CLR, slot = b + Math.max(Rk, zc) + CLR;
      const full = S.union(rect(b, start, 0, Hb), S.intersect(disc(b, Rc), rect(b - Rc - 1, b + 1, 0, Hb)));
      const body = S.intersect(full, rect(slot, start + 1, -1, Hb + 1)), pin = disc(b, rp);
      const tongue = S.subtract(S.union(disc(a, Rk), rect(start - 1, a, 0, zc + Rk)), disc(a, rp + CLR));
      return { mid: S.union(tongue, body, pin), gap: S.union(body, pin), side: full };
    };
    const thigh = link(0, knee, hipReach), shin = link(knee, ankle, Rc);
    const footTongue = S.subtract(S.union(disc(ankle, Rk), rect(shoeTop - 3.5, ankle, 0, zc + Rk)), disc(ankle, rp + CLR));
    const band = (f, x0, x1) => alongX(S.extrude(f, x0, x1));
    const chamfered = (f, x0, x1, outer) => {          // the outer strip of a side, its top edge bevelled
      const geo = S.extrude(f, x0, x1); if (!geo) return null;
      const P = geo.attributes.position;
      for (let i = 0; i < P.count; i++) if (Math.abs(P.getZ(i) - outer) < 1e-6) P.setY(i, Math.min(P.getY(i), Hb - rr));
      return alongX(geo);
    };
    const legGeo = [], shoeGeo = [], letterGeo = [];
    for (const x of hx) {
      for (const k of [thigh, shin]) {
        legGeo.push(band(k.mid, x - wt / 2, x + wt / 2));
        for (const o of [-1, 1]) {
          // strips across the link at distances d0..d1 from its middle: the gap beside the tongue, the side, its bevelled edge
          const at = (d0, d1) => (o > 0 ? [x + d0, x + d1] : [x - d1, x - d0]);
          legGeo.push(band(k.gap, ...at(wt / 2 - SEAM, wt / 2 + CLR + SEAM)));
          legGeo.push(band(k.side, ...at(wt / 2 + CLR, Wb / 2 - rr + SEAM)));
          legGeo.push(chamfered(k.side, ...at(Wb / 2 - rr, Wb / 2), x + o * Wb / 2));
        }
      }
      shoeGeo.push(band(footTongue, x - wt / 2, x + wt / 2));
      shoeGeo.push(shoe(S, x, shoeTop - shoeLen, 5.6 * s, shoeLen, 7.55 * s, 7.05 * s));
      // the hip on the letter: a block under it, two cheeks and the pin the thigh turns on
      letterGeo.push(S.boxGeo(x - 4.3 * s, x + 4.3 * s, fy - SEAM, fy + D * 0.6, 0, 5.5 * s));
      for (const o of [-1, 1]) letterGeo.push(S.boxGeo(Math.min(x + o * 1.9 * s, x + o * 4.3 * s), Math.max(x + o * 1.9 * s, x + o * 4.3 * s), -0.9 * s, fy + 0.3, 0, 5.5 * s));
      letterGeo.push(band(disc(0, rp), x - 1.9 * s - SEAM * 4, x + 1.9 * s + SEAM * 4));
    }

    // ----- arms: a hand flat on the shelf hd mm out from the letter, and a round arm up to its side
    if (p.arms) {
      const sa = p.as, R = 1.75 * sa, hh = Math.max(4, H * p.sh / 100), ys = fy + D / 2, dy = 0.5;
      const EG = []; for (let v = 0; v <= HM + 1e-6; v += dy) EG.push(edges(v));
      const eAt = (v, i) => { const e = EG[Math.max(0, Math.min(EG.length - 1, Math.round(v / dy)))]; return e ? e[i] : null; };
      // the shoulder: the height nearest the asked one where a straight arm from the hand reaches the side
      // without passing through the letter (sides with dips, as in B, E, K, R, S, need a higher or lower one)
      const plan = (i, o) => {
        const tryAt = y => {
          let xb = null; for (let v = dy; v <= y; v += dy) { const e = eAt(v, i); if (e != null) xb = xb == null ? e : o > 0 ? Math.max(xb, e) : Math.min(xb, e); }
          const ex = eAt(y, i); if (ex == null || xb == null) return null;
          const xw = xb + o * p.hd, xe = ex - o * R * 0.6;
          for (let v = R * 2.5; v < y - R * 0.5; v += dy) {
            const e = eAt(v, i); if (e == null) continue;
            const xl = xw + (xe - xw) * (v - R) / (y - R);
            if (o * (xl - e) < Math.min(2 * R, (y - v) * 0.6 - R * 0.6)) return null;
          }
          return { xw, xe, y };
        };
        const lo = Math.max(4, Math.min(hh, HM * 0.25)), hi = HM * 0.92, cand = [];
        for (let y = lo; y <= hi; y += dy) cand.push([y < hh ? (hh - y) * 2.5 : y - hh, y]);
        cand.sort((a, b) => a[0] - b[0]);
        for (const [, y] of cand) { const r = tryAt(y); if (r) return r; }
        const y = Math.min(hi, Math.max(lo, hh));
        return { xw: (eAt(1, i) ?? 0) + o * p.hd, xe: (eAt(y, i) ?? 0) - o * R * 0.6, y };
      };
      const hands = [];
      for (const [i, o] of [[0, -1], [1, 1]]) {
        const { xw, xe, y } = plan(i, o);
        letterGeo.push(capsule(S, [xw, ys, R], [xe, ys, y], R));
        letterGeo.push(S.boxGeo(Math.min(xw, xw - o * 2 * sa), Math.max(xw, xw - o * 2 * sa), ys - R * 0.8, ys + R * 0.8, 0, R));
        hands.push([xw, o]);
      }
      // a mitten: palm, three fingers out from the letter and a thumb to the front
      const ext = Math.max(...hands.map(([x]) => Math.abs(x))) + 8 * sa;
      const GH = S.grid({ x0: -ext, y0: ys - 8 * sa, x1: ext, y1: ys + 8 * sa });
      const mit = S.draw(GH, c => {
        for (const [x, o] of hands) {
          c.save(); c.translate(x, ys); c.rotate(o * p.turn * Math.PI / 180); c.scale(o * sa, sa);
          c.beginPath(); c.roundRect(-1.8, -1.1, 3, 2.2, 0.5); c.fill();                       // wrist
          c.beginPath(); c.ellipse(2.4, 0, 2.2, 2.3, 0, 0, Math.PI * 2); c.fill();               // palm
          for (const [fy0, len] of [[-1.45, 5.2], [0, 5.7], [1.45, 5.3]]) { c.beginPath(); c.roundRect(2.4, fy0 - 0.68, len - 2.4, 1.36, 0.68); c.fill(); }
          c.save(); c.translate(1.9, -1.6); c.rotate(-0.9); c.beginPath(); c.roundRect(-0.7, -0.7, 2.6, 1.4, 0.7); c.fill(); c.restore();   // thumb
          c.restore();
        }
      });
      letterGeo.push(S.extrude(mit, 0, 1.3 * sa), S.extrude(S.offset(mit, -0.45 * sa), 1.3 * sa - SEAM, 2 * sa));
    }

    // ----- the bow: set 5 mm into the letter's front, its folds 2 mm proud of it
    let bowGeo = null, face = null;
    const bd = Math.min(D - 1, 5);
    if (p.bow !== 'none') {
      let lx = Infinity, rx = -Infinity; for (let v = 0; v <= HM; v += 0.5) { const e = edges(v); if (e) { lx = Math.min(lx, e[0]); rx = Math.max(rx, e[1]); } }
      const bs = HM * (p.bow === 'tie' ? 0.34 : 0.26);
      let bx = (lx + rx) / 2, by;
      const near = (tx, ty, inset) => {     // the point of the letter, at least `inset` inside it, nearest (tx, ty)
        let best = null, bd = Infinity;
        for (let v = bot; v <= top; v += 0.5) for (let x = lx; x <= rx; x += 0.5) {
          if (S.sample(LM, x, v) < inset) continue;
          const d = (x - tx) ** 2 + (v - ty) ** 2; if (d < bd) { bd = d; best = [x, v]; }
        }
        return best;
      };
      if (p.bow === 'tie') {
        // on the stroke crossing the middle nearest 44 % up; a long stroke takes it a little higher
        const tgt = bot + HM * 0.44, bhh = bs * 0.3, runsV = [];
        let r0 = null;
        for (let v = bot; v <= bot + HM * 0.8 + 0.25; v += 0.25) {
          const on = v <= bot + HM * 0.8 && S.sample(LM, bx, v) > 0;
          if (on && r0 == null) r0 = v;
          if (!on && r0 != null) { if (v - r0 > HM * 0.05) runsV.push([r0, v]); r0 = null; }
        }
        const best = runsV.sort((a, b) => Math.abs((a[0] + a[1]) / 2 - tgt) - Math.abs((b[0] + b[1]) / 2 - tgt))[0];
        if (best) by = best[1] - best[0] > 2 * bhh ? Math.max(best[0] + bhh, Math.min(best[1] - bhh, tgt + HM * 0.06)) : (best[0] + best[1]) / 2;
        else { const q = near(bx, tgt, HM * 0.08); if (q) [bx, by] = q; else by = tgt; }
      } else {
        const q = near(lx + (rx - lx) * 0.92, top - HM * 0.04, bs * 0.12) ?? [rx - bs / 2, top - bs / 2];
        [bx, by] = q;
      }
      const sil = S.draw(g, c => drawBow(c, p.bow, bx, by, bs, false)), folds = S.draw(g, c => drawBow(c, p.bow, bx, by, bs, true));
      // in the letter where it lies on it; where it reaches past the letter, a 1.2 mm backing only
      face = S.subtract(LM, sil);
      bowGeo = S.merge([stand(S.extrude(S.intersect(sil, LM), D - bd, D)), stand(S.extrude(S.subtract(sil, LM), D - 1.2, D + SEAM)), stand(S.extrude(folds, D - SEAM, D + 2))]);
    }
    if (face) letterGeo.unshift(stand(S.extrude(LM, 0, D - bd + SEAM)), stand(S.extrude(face, D - bd, D)));
    else letterGeo.unshift(stand(S.extrude(LM, 0, D)));

    const out = [
      part('الحرف', 'letter', p.c1, S.merge(letterGeo)),
      part('الرجلين', 'legs', p.c2, S.merge(legGeo)),
      part('الأحذية', 'shoes', p.c3, S.merge(shoeGeo)),
      part('الفيونكة', 'bow', p.c4, bowGeo),
    ].filter(Boolean);
    // centred front to back, as the reference lays it on the bed
    let y0 = Infinity, y1 = -Infinity;
    for (const o of out) { o.geometry.computeBoundingBox(); y0 = Math.min(y0, o.geometry.boundingBox.min.y); y1 = Math.max(y1, o.geometry.boundingBox.max.y); }
    const dyc = -(y0 + y1) / 2;
    for (const o of out) o.geometry.translate(0, dyc, 0);
    // after printing: on the edge of a shelf, the legs hanging straight down from the hip pins
    const hang = -(shoeTop - shoeLen) - zc;
    return assembled(out, (file, geo) => {
      if (file === 'legs' || file === 'shoes') geo.translate(0, -dyc, -zc).rotateX(Math.PI / 2).translate(0, dyc, zc);
      return geo.translate(0, 0, hang);
    });
  },
};
