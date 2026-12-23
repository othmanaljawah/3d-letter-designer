import { Matrix4, Vector3 } from 'three';
import { KIT_FOUND, KIT_IMAGES, PRINT_TAB, SEAM, assembled, btn, chk, col, fieldBox, font, img, part, rng, sel, tab, txt, upright } from './shared.js';

const LATIN_SCRIPT = ['pacifico', 'lobster', 'dancing', 'kaushan'];
// the bilingual name's Arabic list, as in the original (Latin fonts fall back to Tajawal for Arabic letters)
const BILINGUAL_AR = ['rakkas', 'abril', 'playfair', 'cinzel', 'lobster', 'pacifico', 'ruqaa', 'reemkufi', 'lalezar', 'amiri', 'cairo', 'elmessiri', 'mada', 'tinos', 'marhey', 'baloobh', 'lemonada'];
// The box round a field's inside, in mm; and the farthest inside point from (cx, cy).
// How a name's written line runs (dy/dx), as in the reference: a line through the middle of the ink of every
// column, each column weighted by how much ink it has.
function lineSlope(F) {
  const { W, H, k, ox, oy } = F.g; let Wt = 0, sx = 0, sy = 0; const cols = [];
  for (let i = 0; i < W; i++) {
    let n = 0, sm = 0; for (let r = 0; r < H; r++) if (F.f[r * W + i] > 0) { n++; sm += oy + (H - r - 0.5) / k; }
    if (n) { const x = ox + (i + 0.5) / k; cols.push([x, sm / n, n]); Wt += n; sx += n * x; sy += sm; }
  }
  if (!Wt) return 0;
  const X = sx / Wt, Y = sy / Wt; let num = 0, den = 0;
  for (const [x, m, n] of cols) { num += n * (x - X) * (m - Y); den += n * (x - X) * (x - X); }
  return den ? num / den : 0;
}
// As the reference finds the angles a name can rest at: the bottom of every column of ink, the lower convex
// hull of those points, and for each of its edges at least a fifth of the ink's width long the turn (degrees,
// anticlockwise, to 0.1°) that lays it on the floor, if it is within 20°.
function restAngles(F) {
  const { W, H } = F.g, P = []; let x0 = W, x1 = -1;
  for (let i = 0; i < W; i++) for (let r = H - 1; r >= 0; r--) if (F.f[r * W + i] > 0) { P.push([i, -r]); x0 = Math.min(x0, i); x1 = Math.max(x1, i); break; }
  const lo = [], cr = (o, a, c) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
  for (const q of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const out = [];
  for (let i = 0; i + 1 < lo.length; i++) {
    const dx = lo[i + 1][0] - lo[i][0], dz = lo[i + 1][1] - lo[i][1];
    if (dx >= 0.2 * (x1 - x0)) { const r = -Math.atan2(dz, dx) * 180 / Math.PI; if (Math.abs(r) <= 20) out.push(Math.round(r * 10) / 10); }
  }
  return out;
}
// How steadily a name stands as drawn, as the reference scores a resting angle: the shorter way from the middle
// of its ink to an end of what touches the floor (its lowest 0.4 mm, at least one pixel row), over the height
// of that middle.
function restScore(F) {
  const s = inkStats(F);
  return s ? Math.min(s.cx - s.cL, s.cR - s.cx) / Math.max(1, s.cz) : -Infinity;
}
// The box of a field's ink in its pixels (columns i, rows r from the top), as the reference reads its canvas.
function inkPx(F) {
  const { W, H } = F.g; let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (F.f[r * W + i] > 0) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, r); y1 = Math.max(y1, r); }
  return x1 < 0 ? null : { x0, x1, y0, y1 };
}
// How a piece stands, as the reference reads it from its pixels: its area (mm²), the middle of its ink (x from the
// middle of its ink box, as the reference takes it: half a pixel left of the true middle; z above its bottom), and
// the ends of what touches the floor (its lowest 0.4 mm, at least one pixel row), x from that middle too.
function inkStats(F) {
  const b = inkPx(F); if (!b) return null;
  const { W, k } = F.g, band = b.y1 + 1 - Math.max(1, 0.4 * k), xc = (b.x0 + b.x1) / 2; let n = 0, sx = 0, sy = 0, cl = Infinity, cr = -1;
  for (let r = b.y0; r <= b.y1; r++) for (let i = b.x0; i <= b.x1; i++) if (F.f[r * W + i] > 0) { n++; sx += i + 0.5; sy += r + 0.5; if (r >= band) { cl = Math.min(cl, i); cr = Math.max(cr, i); } }
  return { area: n / k / k, cx: (sx / n - xc) / k, cz: (b.y1 + 1 - sy / n) / k, cL: (cl - xc) / k, cR: (cr + 1 - xc) / k };
}
// The piece's outlines are rounded as the reference rounds this model's (4 passes, see soften in shapes.js), so
// its letters have no pixel steps on their walls; a step of 0.3 mm at the bottom tipped how مريم comes to rest.
const SOFT = 4;
// How a part made of prisms ([field, z0, z1], printed face up) weighs, as the reference weighs it: as a solid
// (its volume). Read from the outlines themselves (area and middle of every outline).
// Returns its weight (in mm³) and that times its middle.
function prismWeight(S, list) {
  let V = 0; const m = [0, 0, 0];
  for (const [F, z0, z1] of list) {
    if (!F || z1 - z0 < 1e-6) continue;
    const D = z1 - z0;
    for (const sh of S.shapes(F, SOFT)) for (const [pts, sg] of [[sh.getPoints(), 1], ...sh.holes.map(h => [h.getPoints(), -1])]) {
      let a = 0, mx = 0, my = 0;
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], c = p.x * q.y - q.x * p.y;
        a += c; mx += (p.x + q.x) * c; my += (p.y + q.y) * c; }
      const A = Math.abs(a) / 2, cx = a ? mx / (3 * a) : 0, cy = a ? my / (3 * a) : 0;
      V += sg * A * D;
      m[0] += sg * A * D * cx; m[1] += sg * A * D * cy; m[2] += sg * A * D * (z0 + z1) / 2;
    }
  }
  return V > 0 ? { w: V, m } : { w: 0, m: [0, 0, 0] };
}
// As the reference shows the put-together piece: as it really comes to rest on a table. While its centre of mass
// cm0 (z up) is outside what touches the floor (points within 0.3 mm of the lowest), it rolls over the edge it
// is past until another point touches; at most 0.6 rad in all, or it is left as it stands. geos: z up, on z = 0.
// The floor is read along the outline as well as at its corners (a point every 0.5 mm on the edges round the
// faces), so a rounded letter rests on the whole of its flattest part, as on the reference's finer outline.
function settle(geos, cm0) {
  const S = [];
  for (const g of geos) {
    const P = (g.index ? g.toNonIndexed() : g).attributes.position.array;
    for (let i = 0; i + 2 < P.length; i += 3) S.push(new Vector3(P[i], P[i + 1], P[i + 2]));
    for (let t = 0; t + 8 < P.length; t += 9) {
      const ux = P[t + 3] - P[t], uy = P[t + 4] - P[t + 1], uz = P[t + 5] - P[t + 2], wx = P[t + 6] - P[t], wy = P[t + 7] - P[t + 1], wz = P[t + 8] - P[t + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, L = Math.hypot(nx, ny, nz);
      if (!L || Math.abs(ny) / L > 0.01) continue;   // a wall: its edges along the outline (not through the depth)
      for (let e = 0; e < 3; e++) {
        const a = t + 3 * e, b = t + 3 * ((e + 1) % 3), dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], len = Math.hypot(dx, dy, dz);
        if (len < 0.5 || Math.abs(dy) > 0.01 * len) continue;
        for (let s = 0.5; s < len; s += 0.5) S.push(new Vector3(P[a] + dx * s / len, P[a + 1] + dy * s / len, P[a + 2] + dz * s / len));
      }
    }
  }
  if (S.length < 4) return 0;
  const cm = new Vector3(...cm0), M = new Matrix4();
  const hull = pp => { pp = pp.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of pp) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
    for (let i = pp.length - 1; i >= 0; i--) { const q = pp[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
    lo.pop(); up.pop(); return lo.concat(up); };
  let total = 0;
  for (let it = 0; it < 14; it++) {
    let zm = Infinity; for (const v of S) if (v.z < zm) zm = v.z;
    const Hl = hull(S.filter(v => v.z < zm + 0.3).map(v => [v.x, v.y]));
    let worst = null, wd = 0;
    if (Hl.length >= 3) {
      for (let i = 0; i < Hl.length; i++) { const a = Hl[i], b = Hl[(i + 1) % Hl.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, d = (cm.x - a[0]) * nx + (cm.y - a[1]) * ny;
        if (d > wd + 1e-6) { wd = d; worst = { a, nx, ny }; } }
    } else if (Hl.length === 2) {
      const [a, b] = Hl, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L, d = (cm.x - a[0]) * nx + (cm.y - a[1]) * ny;
      if (d < 0) { nx = -nx; ny = -ny; d = -d; }
      if (d > 1e-6) worst = { a, nx, ny };
    } else if (Hl.length === 1) {
      const a = Hl[0], nx = cm.x - a[0], ny = cm.y - a[1], L = Math.hypot(nx, ny);
      if (L > 1e-6) worst = { a, nx: nx / L, ny: ny / L };
    }
    if (!worst) break;
    // the smallest roll over that edge that brings another point down to the floor
    let th = Infinity;
    for (const v of S) { const s = (v.x - worst.a[0]) * worst.nx + (v.y - worst.a[1]) * worst.ny, h = v.z - zm; if (s > 0.5 && h > 0.3) th = Math.min(th, Math.atan2(h, s)); }
    if (!Number.isFinite(th) || total + th > 0.6) return -1;
    const R = new Matrix4().makeRotationAxis(new Vector3(-worst.ny, worst.nx, 0).normalize(), th);
    const T = new Matrix4().makeTranslation(worst.a[0], worst.a[1], zm).multiply(R).multiply(new Matrix4().makeTranslation(-worst.a[0], -worst.a[1], -zm));
    for (const v of S) v.applyMatrix4(T);
    cm.applyMatrix4(T); M.premultiply(T); total += th;
  }
  if (total > 0) for (const g of geos) g.applyMatrix4(M);
  return total;
}
// The convex hull of points [x, y], anticlockwise (monotone chain).
// Coverage (0…1 per pixel) of a field.
const covOf = F => F.f.map(v => Math.min(1, Math.max(0, 0.5 + v * F.g.k)));
// A field turned by `a` (radians, anticlockwise) about (0, 0) and resampled onto grid g.
function turnField(S, F, g, a) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H), cs = Math.cos(a), sn = Math.sin(a);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k, u = x * cs + y * sn, w = -x * sn + y * cs;
      const fx = (u - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx = fx - i0, ty = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty;
    }
  }
  return S.coverage(g, cov);
}
// A field turned by a about the origin and then moved by (tx, ty), resampled into grid g.
function placeField(S, F, g, tx, ty, a) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H), cs = Math.cos(a), sn = Math.sin(a);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k - ty;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k - tx, u = x * cs + y * sn, w = -x * sn + y * cs;
      const fx = (u - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx2 = fx - i0, ty2 = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx2) + at(i0 + 1, r0) * tx2) * (1 - ty2) + (at(i0, r0 + 1) * (1 - tx2) + at(i0 + 1, r0 + 1) * tx2) * ty2;
    }
  }
  return S.coverage(g, cov);
}
// A draft sheared upright as the reference shears its canvas: the browser draws it again through the transform
// (1, -s, 0, 1, 0, s·X) (pixels, y down: about column X), smoothed at «high», so the pixels are the reference's own.
function shearPx(S, F, s, X) {
  // (from a copy, as there: an ordinary canvas the piece is drawn onto)
  const cv = document.createElement('canvas'); cv.width = F.g.W; cv.height = F.g.H; cv.getContext('2d').drawImage(canvasOf(F), 0, 0);
  return S.draw(F.g, d => { d.setTransform(1, -s, 0, 1, 0, s * X); d.imageSmoothingEnabled = true; d.imageSmoothingQuality = 'high'; d.drawImage(cv, 0, 0); }, true);
}
// A field as the reference's canvas holds it (one it reads back, so kept in memory): its coverage as the alpha of
// its pixels (as the canvas it was drawn on had it, if kept).
function canvasOf(F) {
  const { W, H } = F.g, cov = F.cov || covOf(F), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true }), im = c.createImageData(W, H);
  for (let i = 0; i < W * H; i++) im.data[i * 4 + 3] = Math.round(cov[i] * 255);
  c.putImageData(im, 0, 0);
  return cv;
}
// The reference's small copy of a piece: the box of its ink drawn by the browser into w × h cells (smoothed, as an
// image drawn smaller is), a cell ink where it is more than half covered.
function shrinkPx(F, w, h) {
  const b = inkPx(F), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true }), m = new Uint8Array(w * h);
  if (!b) return { m, W: w, H: h };
  c.drawImage(canvasOf(F), b.x0, b.y0, b.x1 - b.x0 + 1, b.y1 - b.y0 + 1, 0, 0, w, h);
  const d = c.getImageData(0, 0, w, h).data;
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  return { m, W: w, H: h };
}
// A field sheared upright (y → y + v·x + dy), resampled into grid g: the letters stay upright and the line slopes.
function shearField(S, F, g, v, dy = 0) {
  const s = F.g, src = covOf(F), { W, H, k, ox, oy } = g, cov = new Float32Array(W * H);
  const at = (i, r) => (i < 0 || r < 0 || i >= s.W || r >= s.H ? 0 : src[r * s.W + i]);
  for (let r = 0; r < H; r++) {
    const y = oy + (H - r - 0.5) / k;
    for (let i = 0; i < W; i++) {
      const x = ox + (i + 0.5) / k, w = y - v * x - dy;
      const fx = (x - s.ox) * s.k - 0.5, fy = s.H - (w - s.oy) * s.k - 0.5, i0 = Math.floor(fx), r0 = Math.floor(fy), tx = fx - i0, ty = fy - r0;
      cov[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty;
    }
  }
  return S.coverage(g, cov);
}
// The loose pieces of a name (dots, letters that don't join the next one) pulled straight onto the
// rest, nearest first, until each overlaps it by `over` mm (or by over(area in mm²) for each piece): the
// name prints as one piece.
function attachPieces(S, F, over = 1.2) {
  // as the reference does it: the pieces are found (8-connected, more than half covered); the loose piece
  // nearest the biggest one (nearest pair among evenly spaced samples of their outlines, taken in scan order:
  // 2500 on the biggest, 300 on each loose one) is pulled along that line until it overlaps it by `over` mm
  // (a function of the piece's area in mm²), taking its soft edge with it; then all is looked at again,
  // up to 14 times, so a piece joined to the body counts as part of it from then on
  const { W, H, k } = F.g, n = W * H, out = Float32Array.from(covOf(F)), IN = 127.5 / 255;
  const ovOf = typeof over === 'function' ? over : () => over;
  const thin = (a, m) => { if (a.length <= m) return a; const r = [], st = a.length / m; for (let i = 0; i < m; i++) r.push(a[Math.floor(i * st)]); return r; };
  for (let it = 0; it < 14; it++) {
    const lab = new Int32Array(n), sz = [0]; let nl = 0;
    for (let s0 = 0; s0 < n; s0++) {
      if (out[s0] <= IN || lab[s0]) continue;
      nl++; let c = 0; const st = [s0]; lab[s0] = nl;
      while (st.length) {
        const p = st.pop(); c++; const i = p % W, r = (p - i) / W;
        for (let dr = -1; dr <= 1; dr++) for (let di = -1; di <= 1; di++) {
          if (!di && !dr) continue; const ii = i + di, rr = r + dr; if (ii < 0 || rr < 0 || ii >= W || rr >= H) continue;
          const q = rr * W + ii; if (out[q] > IN && !lab[q]) { lab[q] = nl; st.push(q); }
        }
      }
      sz.push(c);
    }
    if (nl < 2) break;
    let big = 1; for (let l = 2; l <= nl; l++) if (sz[l] > sz[big]) big = l;
    const edge = Array.from({ length: nl + 1 }, () => []);
    for (let p = 0; p < n; p++) { const l = lab[p]; if (!l) continue; const i = p % W;
      if (i === 0 || i === W - 1 || p < W || p >= n - W || !lab[p - 1] || !lab[p + 1] || !lab[p - W] || !lab[p + W]) edge[l].push(p); }
    const B = thin(edge[big], 2500);
    let bd = Infinity, bl = 0, bx = 0, by = 0, cx = 0, cy = 0;
    for (let l = 1; l <= nl; l++) {
      if (l === big) continue;
      for (const p of thin(edge[l], 300)) { const px = p % W, py = (p - px) / W;
        for (const q of B) { const qx = q % W, qy = (q - qx) / W, dd = (px - qx) ** 2 + (py - qy) ** 2; if (dd < bd) { bd = dd; bl = l; bx = qx; by = qy; cx = px; cy = py; } } }
    }
    if (!bl) break;
    const dist = Math.sqrt(bd) || 1, mv = dist + ovOf(sz[bl] / k / k) * k, sx = Math.round((bx - cx) / dist * mv), sy = Math.round((by - cy) / dist * mv);
    // the piece with its soft rim (the partly covered pixels round it), each keeping its own cover
    const mark = new Uint8Array(n), keep = [], al = [];
    for (let p = 0; p < n; p++) if (lab[p] === bl) { mark[p] = 1; const i = p % W, r = (p - i) / W;
      for (let dr = -1; dr <= 1; dr++) for (let di = -1; di <= 1; di++) { const ii = i + di, rr = r + dr; if (ii < 0 || rr < 0 || ii >= W || rr >= H) continue;
        const q = rr * W + ii; if (!mark[q] && !lab[q] && out[q] > 0) mark[q] = 2; } }
    for (let p = 0; p < n; p++) if (mark[p]) { keep.push(p); al.push(out[p]); out[p] = 0; }
    keep.forEach((p, m) => { const i = p % W + sx, r = Math.floor(p / W) + sy; if (i >= 0 && r >= 0 && i < W && r < H) out[r * W + i] = Math.max(out[r * W + i], al[m]); });
  }
  return S.coverage(F.g, out);
}
function convexHull(P) {
  const q = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of q) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of q.reverse()) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
// «اسم عربي وإنجليزي»: a thick Arabic name with an English script name riding on its left.
export const bilingual = {
  nameKey: 'ar',
  tabs: [
    tab('الأسماء', 'Names',
      txt('ar', 'الاسم بالعربي', 'Arabic name', 'جود'),
      sel('tilt', 'ميلان الاسم', 'Name slant', 'L', [['L', 'مايل لليسار ↙ (طرفه اليسار أوطى)', 'Slanting left ↙ (left end lower)'], ['C', 'مستقيم', 'Straight'],
        ['R', 'مايل لليمين ↘ (طرفه اليمين أوطى)', 'Slanting right ↘ (right end lower)'], ['N', 'كما يكتبه الخط', 'As the font writes it']]),
      sel('ashape', 'شكل الاسم العربي', 'Arabic name shape', 'font', [['font', 'خط جاهز (أي اسم)', 'A ready font (any name)'], ['img', 'أستورد صورة للخط', 'Import a picture of the calligraphy']]),
      { ...img('arPic', 'صورة الخط (كتابة داكنة على خلفية فاتحة)', 'Calligraphy picture (dark writing on a light background)'), when: p => p.ashape === 'img' },
      { ...font('arFont', 'خط العربي', 'Arabic font', 'ruqaa', BILINGUAL_AR), when: p => p.ashape !== 'img' },
      rng('arW', 'عرض الاسم العربي (مم) — 250 = 25 سم', 'Arabic name width (mm) — 250 = 25 cm', 250, 100, 400, 5),
      rng('arH', 'ارتفاع الخط التقريبي (مم)', 'Approximate lettering height (mm)', 58, 30, 120),
      { ...chk('dfix', 'تعديل نزول السطر (يجعل الاسم أعرض وأقل نزولاً)', 'Straighten the falling line (the name gets wider and falls less)', false), when: p => p.ashape !== 'img' },
      { ...rng('ddeg', 'نزول السطر عند التعديل (درجات)', 'Line fall when straightened (degrees)', 6, 0, 25, 0.5), when: p => p.ashape !== 'img' },
      { ...chk('mada', 'مدّة مرسومة: يفصل الاسم بعد أول حرف ويمدّ بينهما خطاً طويلاً (اختياري)', 'Drawn stretch: splits the name after the first letter with a long stroke between (optional)', false), when: p => p.ashape !== 'img' },
      { ...rng('madaL', 'طول المدّ % من عرض الاسم', 'Stretch length, % of the name width', 40, 0, 60), when: p => p.ashape !== 'img' },
      { ...rng('kash', 'مدّ الكشيدة يدوياً', 'Manual kashida stretch', 0, 0, 12), when: p => p.ashape !== 'img' },
      { ...rng('kashAt', 'المدّ بعد الحرف رقم', 'Stretch after letter number', 1, 1, 4), when: p => p.ashape !== 'img' },
      txt('en', 'الاسم بالإنجليزي', 'English name', 'Joud'),
      font('enFont', 'خط الإنجليزي (خط يد)', 'English font (script)', 'pacifico', [...LATIN_SCRIPT, 'yellowtail', 'greatvibes']),
      font('enArFont', 'خط الاسم الثاني لو كتبته بالعربي', 'Second name font, if you type it in Arabic', 'elmessiri', ['elmessiri', 'cairo', 'reemkufi', 'ruqaa', 'amiri', 'lalezar']),
      rng('enH', 'حجم الإنجليزي التقريبي (مم)', 'Approximate English size (mm)', 32, 16, 80)),
    tab('التركيب', 'Assembly',
      sel('mode', 'طبقات الأبيض (يندمج مع الأحمر ويُطبع قطعة واحدة)', 'White layers (joined to the red, printed as one piece)', 'thru', [['thru', 'من أول طبقة: الأبيض يمتد في كامل سماكة الأحمر', 'From the first layer: the white runs through the whole red depth'],
        ['after', 'بعد انتهاء الأحمر: يبدأ الأبيض فوق وجه الأحمر', 'After the red: the white starts on the red face'], ['cap', 'يكمل بالأحمر للأخير، والجزء البارز فقط أبيض', 'Red to the end, only the raised part white']]),
      chk('auto', 'ضبط تلقائي لموضع الإنجليزي (يسار الاسم ومتداخل معه)', 'Place the English automatically (left of the name, overlapping)', true),
      rng('enX', 'تحريك الإنجليزي: يسار (−) ويمين (+) (مم)', 'Move the English: left (−) / right (+) (mm)', 0, -150, 150),
      chk('stand', 'أوقف الاسم الأحمر على أثبت زاوية تلقائياً (يرتكز على نقطتين متباعدتين)', 'Stand the name at its steadiest angle automatically (on two far-apart points)', true),
      rng('enY', 'رفع الإنجليزي إضافياً (مم)', 'Raise the English further (mm)', 0, -20, 40),
      { ...rng('arRot', 'ميلان الاسم العربي يدوياً (درجات، + عكس عقارب الساعة) — عند إطفاء الخيار السابق', 'Turn the Arabic name by hand (degrees, + anticlockwise) — when the option above is off', 0, -20, 20, 0.1) },
      rng('lift', 'بروز الإنجليزي عن العربي للأمام (مم)', 'English stands out in front of the Arabic by (mm)', 2.5, 0.5, 8, 0.5),
      rng('enMax', 'أكبر عرض للإنجليزي % من عرض العربي', 'Widest English, % of the Arabic width', 55, 15, 80)),
    tab('السماكة والثبات', 'Thickness & standing',
      chk('autoT', 'سماكة تلقائية (تتغيّر حسب الاسم) — مطفأة: السماكة ثابتة', 'Automatic thickness (changes with the name) — off: fixed thickness', false),
      rng('stAng', 'زاوية الثبات المطلوبة °', 'Tilt it must survive (°)', 15, 8, 35),
      { ...rng('d1', 'سماكة الاسم العربي (مم) — الشائع 20', 'Arabic name thickness (mm) — 20 is usual', 20, 6, 40) },
      { ...rng('maxT', 'أقصى سماكة تلقائية (مم)', 'Largest automatic thickness (mm)', 40, 20, 70) },
      { ...rng('d2', 'سماكة الإنجليزي خارج العربي (مم)', 'English thickness outside the Arabic (mm)', 5, 3, 12, 0.5), when: p => p.mode === 'after' },
      { ...chk('cutDesc', 'قص الأجزاء النازلة تحت خط الكتابة ليقف الاسم على خطه', 'Cut what hangs below the writing line, so the name stands on it', false), when: p => p.ashape !== 'img' },
      chk('flat', 'قص قاع مسطح صغير ليستقر (بدون أي قاعدة)', 'Cut a small flat bottom so it sits steady (no base)', false),
      { ...rng('flatMax', 'أقصى قص للقاع % من ارتفاع القطعة', 'Deepest bottom cut, % of the piece height', 6, 0, 20) },
      { ...rng('flatW', 'أقل عرض للقاع المسطح % من عرض القطعة', 'Narrowest flat bottom, % of the piece width', 35, 20, 80) },
      { ...btn('standOn', '⚖ اختبار الوقوف', '⚖ Standing test', s => ({ standOn: s.standOn ? 0 : 1 })), def: 0, max: 1 },
      { k: 'standRep', type: 'report', label: ['اختبار الوقوف', 'Standing test'], text: (f, p, en) => f?.stand?.[en ? 1 : 0], when: p => p.standOn === 1 }),
    tab('الألوان', 'Colours', col('c1', 'العربي', 'Arabic', '#c8102e'), col('c2', 'الإنجليزي', 'English', '#ffffff')),
    PRINT_TAB,
  ],
  async build(p, S) {
    const en = p.en.trim(), enAr = /[\u0600-\u06FF]/.test(en), enFont = enAr ? p.enArFont : p.enFont;
    const pic = p.ashape === 'img' && p.arPic ? KIT_IMAGES.get('bilingual.arPic') : null;
    let ar = p.ar.trim();
    if (!pic && ar && p.kash > 0) {          // tatweels after letter n (harakat stay with their letter)
      const L = ar.match(/.[\u064B-\u065F\u0670]*/gu), at = Math.min(p.kashAt, L.length - 1);
      if (at >= 1) ar = L.slice(0, at).join('') + 'ـ'.repeat(p.kash) + L.slice(at).join('');
    }
    await Promise.all([S.loadFont(p.arFont, (ar || 'ا') + 'ـ\u200D'), S.loadFont(enFont, en || 'A')]);
    if (!ar && !pic && !en) return [];
    const D2R = Math.PI / 180, shear = !pic && p.dfix ? Math.tan(p.ddeg * D2R) : 0;
    // ---- the Arabic in its own frame: baseline on y = 0, centred on x = 0 ----
    const items = [];
    let bar = null, picH = 0;
    if (pic) picH = p.arW * pic.height / pic.width;
    else if (ar) {
      const parts = p.mada && [...ar].length > 1 ? (() => { const L = ar.match(/.[\u064B-\u065F\u0670]*/gu); return [L[0] + '\u200D', '\u200D' + L.slice(1).join('')]; })() : [ar];
      const Lm = parts.length > 1 ? p.arW * p.madaL / 100 : 0;
      // sized by the width, in the font's own proportions (all pieces share one scale). As in the reference, a
      // name in one piece starts with the font's advance (the width the font gives it) at the width asked for
      const one = parts.map(t => S.textItem(t, p.arFont, { k: 1 })), k0 = (p.arW - Lm) / one.reduce((a, it) => a + (parts.length > 1 ? it.w : it.adv), 0);
      const its = parts.map(t => S.textItem(t, p.arFont, { k: k0 }));
      // right to left: the first letter at the right end, the stretch, then the rest
      let x = p.arW / 2;
      its.forEach((it, i) => {
        if (i) { bar = [x - Lm - 0.6, 0, Lm + 1.2, Math.max(1.6, p.arH * 0.09)]; x -= Lm; }
        items.push([it, x - it.w / 2]); x -= it.w;
      });
    }
    // as in the reference, the Arabic is drawn with a 0.8 mm pen (0.4 mm all round); sc is undone so the pen stays 0.8 mm
    const drawAr = c => { for (const [it, x] of items) it.draw(c, x, it.base, 0.8 / sc); if (bar) c.fillRect(...bar); };
    // the slant is a vertical shear (the letters stay upright and the line falls), and so is the line-fall
    // fix; v is the shear: y → y + v·x. sc shrinks a tall name so it is at most ¾ as tall as its width.
    const slantOf = { L: 6, R: -6, N: 0, C: 0 };
    // room for the whole name: a name the font stacks upwards (محمد in Ruqaa) reaches far above its line
    const R0 = Math.max(Math.hypot(p.arW, Math.max(picH, p.arH * 3)) / 2, ...items.map(([it]) => Math.abs(it.base) + it.h / 2 + 10)) * 1.1 + 12;
    let sc = 1;
    const arField = (g, v, rot = 0) => (pic ? S.image(g, pic, 0, 0, p.arW * sc, { mode: 'dark', rot: Math.atan(v) })
      : items.length ? S.draw(g, c => { if (v) c.transform(1, v, 0, 1, 0, 0); if (rot) c.rotate(rot); c.scale(sc, sc); drawAr(c); }) : null);
    // the name's own line, as the font writes it: the weighted fit through every column's ink centre.
    // «مايل لليسار / لليمين / مستقيم» shear it to a slight slope (or level); a name the font writes steeply
    // (such as محمد in Ruqaa) stays as it is written.
    // ---- the Arabic, unturned: one piece, at most ¾ as tall as wide ----
    // As in the reference, the name is drawn level, its loose pieces (dots, letters that don't join) are pulled
    // onto it, and only then is it sheared so its line runs at the slope asked for (measured on the joined name).
    // A name the font writes steeply (محمد in Ruqaa) stays as written. It is joined on a finer grid than the
    // rest (the reference works finer still): on a coarse one the dots land a little off.
    // as in the reference, a loose piece (a dot, a letter that doesn't join the next) is pulled onto the rest
    // until it overlaps it by 0.9–2.6 mm, more for a bigger piece (0.45·√area), in the Arabic as in the English
    const snapOver = a => Math.max(0.9, Math.min(2.6, 0.45 * Math.sqrt(a)));
    let v = -shear, rot = 0, aSize = null, aFloor = null, aPx = null;
    const gA = S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, 1500);
    let A0 = pic ? arField(gA, v) : null;
    if (items.length) {
      // as in the reference, the name is sized on a coarse draft (2.2 px/mm), drawn and joined as the finished one,
      // its width read from its first to its last ink pixel; a draft within 1.5% of the width asked for is kept,
      // and only then is the name made at full detail
      // A name in one piece is drawn as the reference draws it: at its real pixel size on a square canvas
      // round it (2.2 px/mm for the draft, 6–8 for the name), centred as canvas text is, so its edges fall
      // on the same pixels and its pieces are pulled together by the same steps
      const one = items.length === 1 && !bar, gD = S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, Math.round(2 * R0 * 2.2));
      // (turned by rot, as the reference turns its canvas before it draws: on a canvas big enough for the turned name)
      const arPx = (lo, rot = 0) => { const [it, x] = items[0], h = 100 * it.k * sc, wm = Math.max(it.adv * sc, 0.6 * h), Cm = Math.max(wm + 30, h * 2.2 + 30, 80, rot ? Math.hypot(wm, h) + 30 : 0);
        const kp = lo ? 2.2 : Math.max(6, Math.min(8, 2400 / Cm)), C = Math.round(Cm * kp), ax = (x - it.mid[0]) * sc, ay = (it.base - it.mid[1]) * sc;
        return S.draw({ k: kp, W: C, H: C, ox: ax - C / 2 / kp, oy: ay - C / 2 / kp }, c => it.drawPx(c, C / 2, C / 2, kp, 0.8, sc, rot)); };
      const draft = (rot = 0) => attachPieces(S, one ? arPx(true, rot) : arField(gD, 0, rot), snapOver), whole = (rot = 0) => attachPieces(S, one ? arPx(false, rot) : arField(gA, 0, rot), snapOver);
      const want = Math.tan((slantOf[p.tilt] ?? 0) * D2R) - shear, s0 = lineSlope(draft()), level = p.tilt !== 'N' && Math.abs(s0) < Math.tan(30 * D2R);
      if (level) v = want - s0;
      // as in the reference, the line is set on the finished (joined) shape: measured again and put right
      const slanted = (U, g = gA, dy = () => 0) => { let F = shearField(S, U, g, v, dy());
        for (let i = 0; level && i < 3; i++) { const e = want - lineSlope(F); if (Math.abs(e) < 0.001) break; v += e; F = shearField(S, U, g, v, dy()); }
        return F; };
      // as the reference sets the line of a name drawn on its own canvas (a draft, turned or not, or the finished
      // name): in one step, measured on it, and not at all if it is off by less than 0.005; sheared by the browser as
      // there, so it is the very pixels the reference reads, on any computer (fonts are drawn a little differently
      // on each, and a step more or a smoothing of our own would tip near choices: how نورة rests, where the J of
      // «Joud» joins)
      const meanCol = F => { const { W, H } = F.g; let n = 0, sx = 0;
        for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (F.f[r * W + i] > 0) { n++; sx += i; }
        return n ? sx / n : 0; };
      const deslope = F => { const e = want - lineSlope(F); v = Math.abs(e) < 0.005 ? 0 : e; return v ? shearPx(S, F, v, meanCol(F)) : F; };
      // (a draft whose line is kept, sheared by the slant asked for, is sheared about the middle of its ink too: only the
      // part of a pixel this moves it by is kept, for its height is read in whole pixels of 0.45 mm and one more or less
      // makes the whole name smaller or bigger, ريم)
      const slantedDraft = D => { if (level) return deslope(D);
        const X = D.g.ox + meanCol(D) / D.g.k;
        return slanted(D, D.g, () => { const t = -v * X * D.g.k; return (t - Math.round(t)) / D.g.k; }); };
      for (let pass = 0; pass < 3; pass++) {
        const D = draft(), b = fieldBox(slantedDraft(D)), f = Math.min(p.arW / (b.x1 - b.x0), 0.75 * p.arW / (b.y1 - b.y0 + 1 / D.g.k));
        if (Math.abs(f - 1) < 0.015) break;
        sc *= f;
      }
      if (p._k) sc *= p._k;
      // «أوقف الاسم على أثبت زاوية»: as in the reference, the name may be turned a little (at most 4°) so it rests on
      // two of its own low points: of the angles that lay an edge of its lower hull on the floor, the one where it
      // stands steadiest (less 0.01 a degree), its line set again to the slope asked for afterwards. A name the
      // font writes climbing steeply (محمد) stays as written. Turned, it is sized again (if 2% off), and the English
      // is then sized on the name as it was before the turn, drawn coarse with its pieces still loose.
      if (p.stand && !p._k) {
        const v0 = v, D0 = draft(), A1 = slantedDraft(D0), range = { L: [-0.5, 15.5], R: [-15.5, 0.5], C: [-3, 3] }[p.tilt] ?? [-90, 90];
        let best = { r: 0, m: restScore(A1), v };
        if (Math.atan(lineSlope(A1)) / D2R < 30) {
          for (const r of [...new Set(restAngles(A1))].filter(r => r && Math.abs(r) <= 4)) {
            v = v0; const D = draft(r * D2R), A = slantedDraft(D), sl = Math.atan(lineSlope(A)) / D2R;
            if (sl < range[0] || sl > range[1]) continue;
            const m = restScore(A) - 0.01 * Math.abs(r);
            if (m > best.m) best = { r, m, v };
          }
        }
        v = best.v; rot = best.r * D2R;
        if (rot) {
          const D = draft(rot), b = fieldBox(slantedDraft(D)), f = Math.min(p.arW / (b.x1 - b.x0), 0.75 * p.arW / (b.y1 - b.y0 + 1 / D.g.k));
          if (Math.abs(f - 1) > 0.02) sc *= f;
          const vr = v; v = v0;
          const L = one ? arPx(true) : arField(gD, 0), Ls = slantedDraft(L), lb = fieldBox(Ls);
          aSize = { w: lb.x1 - lb.x0, h: lb.y1 - lb.y0 + 1 / L.g.k };
          v = vr;
        }
      }
      // unturned, the English is sized on the name as made, read on its own fine grid as the reference reads it
      // (not on the coarser grid of the whole piece): the English's size moves with it, and its loose letters
      // land where the reference's do only at the very size the reference gives it
      // and its floor (where the English stands) is the bottom edge of its lowest ink there, as the reference
      // stands both on the floor
      // (sheared there about the middle of its ink, here about x = 0: `lift` is how much higher that sets it)
      const Wh = whole(rot);
      let Wf, lift = 0;
      if (one && level) { Wf = deslope(Wh); lift = v * (Wh.g.ox + meanCol(Wh) / Wh.g.k); A0 = { ...Wf, g: { ...Wf.g, oy: Wf.g.oy + lift } }; }
      // (a name in one piece keeps its own pixels: لمى, written steeply, was copied onto a grid of 1.6 px/mm)
      else { Wf = shearField(S, Wh, Wh.g, v); A0 = one ? Wf : slanted(Wh); }
      const lb = fieldBox(Wf);
      aFloor = lb.y0 - 0.5 / Wf.g.k + lift;
      if (one) aPx = Wf;
      if (!aSize) aSize = { w: lb.x1 - lb.x0, h: lb.y1 - lb.y0 + 1 / Wf.g.k };
    }
    const toWorld = (x, y, th) => { const y1 = y + v * x; return [x * Math.cos(th) - y1 * Math.sin(th), x * Math.sin(th) + y1 * Math.cos(th)]; };
    const ab = A0 ? fieldBox(A0) : { x0: -p.arW / 2, x1: p.arW / 2, y0: -p.arH / 2, y1: p.arH / 2 };
    // ---- the English: as wide as «أكبر عرض للإنجليزي» of the Arabic, standing on the ground ----
    // As in the reference, the English is drawn with a 1 mm pen (0.5 mm all round) on a square canvas round
    // it, centred as canvas text is; its letters that don't join (the J of «Joud») are then pulled onto the
    // rest until they overlap it by 0.9–2.6 mm, more for a bigger piece (0.45·√area): one piece.
    // Its size, as in the reference: drawn first at «الحجم التقريبي» (em enH mm) on a coarse 2.2 px/mm canvas,
    // then at em hh so that its width is «أكبر عرض» of the Arabic's: hh = enH · Arabic width · enMax / that
    // first width; never taller than 0.87 of the Arabic (then 0.85). It is finally drawn at 8 px/mm.
    const enAt = (h, k, join) => {
      const it = S.textItem(en, enFont, { k: h / 100 }), Cm = Math.max(Math.max(it.adv, 0.6 * h) + 30, h * 2.2 + 30, 80), C = Math.round(Cm * k);
      const F = S.draw({ k, W: C, H: C, ox: -C / 2 / k, oy: -C / 2 / k }, c => it.drawPx(c, C / 2, C / 2, k, 1), !join);
      return { it, F: join ? attachPieces(S, F, snapOver) : F };
    };
    const inkBox = F => { const { W, H, k, ox, oy } = F.g; let i0 = W, i1 = -1, r0 = H, r1 = -1;
      for (let r = 0; r < H; r++) for (let i = 0; i < W; i++) if (F.f[r * W + i] > 0) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }
      return { w: (i1 - i0) / k, h: (r1 + 1 - r0) / k, cx: ox + (i0 + i1 + 1) / 2 / k, cy: oy + (H - (r0 + r1 + 1) / 2) / k }; };
    let E = null, E1 = null, eb = null;
    if (en) {
      let hh = p.enH;
      if (A0) {
        const aw = aSize ? aSize.w : ab.x1 - ab.x0, ah = aSize ? aSize.h : ab.y1 - ab.y0, e0 = inkBox(enAt(p.enH, 2.2).F);
        hh = Math.min(p.enH * aw * p.enMax / 100 / e0.w, p.enH * 0.85 * ah / e0.h);
        const q = inkBox(enAt(hh, 2.2).F); if (q.h > 0.87 * ah) hh *= 0.85 * ah / q.h;
      }
      ({ it: E, F: E1 } = enAt(hh, 8, true)); eb = inkBox(E1);
    }
    // as in the reference, only the Arabic is slanted and turned: the English stays upright, standing on the ground
    const ey = (E ? (aFloor ?? ab.y0) + eb.h / 2 : 0) + p.enY;
    // the steadiest way it rests (on a bottom edge of the outline's convex hull) and how steady: [turn, score]
    const steadiest = (P, maxT = 25 * D2R) => {
      const com = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]), hull = convexHull(P);
      let best = -Infinity, th = 0;
      for (let i = 0; i < hull.length; i++) {
        const [x1, y1] = hull[i], [x2, y2] = hull[(i + 1) % hull.length], t = -Math.atan2(y2 - y1, x2 - x1);
        if (Math.abs(t) > maxT || Math.hypot(x2 - x1, y2 - y1) < 3) continue;
        const ro = ([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
        const [a, b] = [ro(hull[i]), ro(hull[(i + 1) % hull.length])], c = ro(com), h = Math.max(1, c[1] - a[1]);
        const s = Math.min(Math.atan2(c[0] - Math.min(a[0], b[0]), h), Math.atan2(Math.max(a[0], b[0]) - c[0], h)) - Math.abs(t) * 0.05;
        if (s > best) { best = s; th = t; }
      }
      return [th, best];
    };
    // automatic, as in the reference, in three steps (the English standing on the ground):
    // 1. along the bottom of the Arabic, near 22% of its width left of its middle and covering about a fifth
    //    to a third of the English with the Arabic's letters (both shrunk to 1.5 px/mm to compare);
    // 2. if they don't overlap enough to join (4% of the English's box, at most 60 mm²), the nearest place
    //    every 3 mm that does;
    // 3. then every 4 mm along the name, the place where the whole piece stands steadiest: the real tipping
    //    angle of the two prisms (the Arabic d1 deep, the English in front) on the floor, counted up to
    //    «زاوية الثبات», less for moving far, and less again for covering much of the Arabic letters.
    let ex = (ab.x0 + ab.x1) / 2;
    if (p.auto && A0 && E1) {
      const acx = ex;
      // the English's letters over the Arabic's, its box's middle x from the Arabic's, both on the ground
      const overlap = (GA, GE, x, R) => { let n = 0; const o = Math.round(GA.W / 2 + x * R - GE.W / 2);
        for (let r = 0; r < GE.H; r++) { const ra = GA.H - GE.H + r; if (ra < 0 || ra >= GA.H) continue;
          for (let c = 0; c < GE.W; c++) { const ca = o + c; if (ca >= 0 && ca < GA.W && GE.m[r * GE.W + c] && GA.m[ra * GA.W + ca]) n++; } }
        return n; };
      // the pieces as the reference reads them: the Arabic and the English as made, each on its own canvas, and
      // made small by the browser (a name drawn in parts, or a picture, is read at 8 px/mm, between our pixels)
      const fine = (F, kf = 8) => { const { W: FW, H: FH, k, ox, oy } = F.g, fb = fieldBox(F), x0 = fb.x0 - 1 / k, y0 = fb.y0 - 1 / k;
        const W = Math.ceil((fb.x1 - fb.x0 + 2 / k) * kf), H = Math.ceil((fb.y1 - fb.y0 + 2 / k) * kf), f = new Float32Array(W * H);
        const at = (i, r) => (i < 0 || r < 0 || i >= FW || r >= FH ? -1 : F.f[r * FW + i]);
        for (let r = 0; r < H; r++) { const y = y0 + (H - r - 0.5) / kf, v = FH - (y - oy) * k - 0.5, r0 = Math.floor(v), ty = v - r0;
          for (let i = 0; i < W; i++) { const u = (x0 + (i + 0.5) / kf - ox) * k - 0.5, i0 = Math.floor(u), tx = u - i0;
            f[r * W + i] = (at(i0, r0) * (1 - tx) + at(i0 + 1, r0) * tx) * (1 - ty) + (at(i0, r0 + 1) * (1 - tx) + at(i0 + 1, r0 + 1) * tx) * ty; } }
        return { g: { W, H, k: kf, ox: x0, oy: y0 }, f }; };
      const PA = aPx || fine(A0), PE = E1.g.k >= 8 ? E1 : fine(E1), P0 = enAt(p.enH, 2.2).F;
      // sizes as the reference takes them: the width from the first to the last ink pixel (one pixel short),
      // the height whole
      const dims = F => { const b = inkPx(F); return { w: (b.x1 - b.x0) / F.g.k, h: (b.y1 + 1 - b.y0) / F.g.k }; }, dA = dims(PA), dE = dims(PE), d0 = dims(P0), aw = dA.w, ew = dE.w;
      // 1. the English drafted at «الحجم التقريبي» (as the reference does) and drawn as wide as «أكبر عرض» of the
      // Arabic (narrower if that would make it too tall)
      const f1 = Math.min(p.enMax / 100, 0.85 * dA.h * d0.w / (d0.h * dA.w) * 0.98), W0 = Math.round(dA.w * 1.5), H0 = Math.round(dA.h * 1.5);
      const ew1 = Math.max(4, Math.round(f1 * dA.w * 1.5)), eh1 = Math.round(d0.h * (f1 * dA.w / d0.w) * 1.5), dx0 = -0.22 * aw;
      let fx = dx0;
      if (eh1 <= H0 && ew1 < W0) {
        const GA1 = shrinkPx(PA, W0, H0), GE1 = shrinkPx(P0, ew1, eh1), ea = GE1.m.reduce((a, q) => a + q, 0);
        let bc = Infinity;
        for (let o = 0; o <= GA1.W - GE1.W; o += 2) {
          const dx = (o + GE1.W / 2 - GA1.W / 2) / 1.5, fr = ea ? overlap(GA1, GE1, dx, 1.5) / ea : 0;
          const cost = 1.5 * Math.abs(dx - dx0) / aw - 1.2 * Math.min(fr, 0.2) + 2 * Math.max(0, fr - 0.3);
          if (cost < bc) { bc = cost; fx = dx; }
        }
      }
      fx += p.enX;
      // 2.
      const GA = shrinkPx(PA, Math.max(2, Math.round(dA.w)), Math.max(2, Math.round(dA.h))), GE = shrinkPx(PE, Math.max(2, Math.round(dE.w)), Math.max(2, Math.round(dE.h))), need = Math.min(60, 0.04 * dE.w * dE.h);
      if (overlap(GA, GE, fx, 1) < need) {
        let b = null;
        for (let d = 0; d <= aw && b === null; d += 3) for (const sg of [-1, 1]) { const x = fx + sg * d; if (b === null && Math.abs(x) <= aw / 2 && overlap(GA, GE, x, 1) >= need) b = x; }
        if (b !== null) fx = b;
      }
      // 3.
      if (!p.enX && !p.enY) {
        const sA = inkStats(PA), sE = inkStats(PE), DA = p.d1, gp = p.lift;
        const tipAt = x => {
          const DE = p.mode === 'thru' ? DA + gp : Math.max(1.2, gp), yE = -(DA / 2 + gp) + DE / 2;
          const P = [{ m: sA.area * DA, x: sA.cx, y: 0, z: sA.cz, r: [sA.cL, sA.cR, -DA / 2, DA / 2] },
            { m: sE.area * DE, x: sE.cx + x, y: yE, z: sE.cz, r: [sE.cL + x, sE.cR + x, yE - DE / 2, yE + DE / 2] }];
          if (p.mode === 'cap') P.push({ m: sE.area * DA, x: sE.cx + x, y: 0, z: sE.cz, r: [sE.cL + x, sE.cR + x, -DA / 2, DA / 2] });
          let m = 0, cx = 0, cy = 0, cz = 0;
          for (const q of P) { m += q.m; cx += q.m * q.x; cy += q.m * q.y; cz += q.m * q.z; }
          cx /= m; cy /= m; cz /= m;
          const hull = convexHull(P.flatMap(({ r: [a, b, c, d] }) => [[a, c], [b, c], [b, d], [a, d]]));
          let dmin = Infinity;
          for (let i = 0; i < hull.length; i++) {
            const a = hull[i], b = hull[(i + 1) % hull.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
            dmin = Math.min(dmin, ((b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0])) / L);
          }
          return Math.atan2(dmin, cz) / D2R;
        };
        const nd = Math.max(5, p.stAng), EA = Math.max(1, GE.m.reduce((a, q) => a + q, 0)), f0 = fx;
        const score = q => Math.min(q.tip, nd) + 0.25 * Math.max(0, q.tip - nd) - 0.004 * Math.abs(q.x - f0) - 12 * Math.max(0, q.ov / EA - 0.14);
        let bb = { x: fx, ov: overlap(GA, GE, fx, 1), tip: tipAt(fx) }; bb.s = score(bb);
        for (let x = -aw / 2 + ew * 0.3; x <= aw / 2 - ew * 0.3 + 0.01; x += 4) {
          const ov = overlap(GA, GE, x, 1); if (ov < need) continue;
          const q = { x, ov, tip: tipAt(x) }; q.s = score(q); if (q.s > bb.s + 0.3) bb = q;
        }
        fx = bb.x;
      }
      ex = acx + fx;
    } else ex += p.enX;
    // a picture: one square grid round everything, so turning it to stand never leaves it
    const Rg = Math.max(Math.hypot(Math.max(-ab.x0, ab.x1), Math.max(-ab.y0, ab.y1)), E ? Math.hypot(Math.abs(ex) + E.bw / 2, Math.abs(ey) + E.bh / 2 + Math.abs(v) * E.bw / 2) : 0) + 4;
    // A name (not turned to stand) is made on its own pixels, as fine and lined up with them, so the piece is the name
    // as drawn and not a coarser copy of it, as the reference makes the piece from the name's canvas: a copy rounds
    // the bottom of the letters by a few tenths of a mm, and that tips how the piece comes to rest
    const onPx = A0 && !pic, g = !onPx ? S.grid({ x0: -Rg, y0: -Rg, x1: Rg, y1: Rg }) : (() => {
      const t = p.stand ? 0 : p.arRot * D2R, cs = Math.cos(t), sn = Math.sin(t), X = [], Y = [], k = A0.g.k;
      for (const x of [ab.x0, ab.x1]) for (const y of [ab.y0, ab.y1]) { X.push(x * cs - y * sn); Y.push(x * sn + y * cs); }
      if (E1) { const b = fieldBox(E1), mx = ex * cs - ey * sn - eb.cx, my = ex * sn + ey * cs - eb.cy; X.push(b.x0 + mx, b.x1 + mx); Y.push(b.y0 + my, b.y1 + my); }
      const i0 = Math.floor((Math.min(...X) - 4 - A0.g.ox) * k), i1 = Math.ceil((Math.max(...X) + 4 - A0.g.ox) * k);
      const j0 = Math.floor((Math.min(...Y) - 4 - A0.g.oy) * k), j1 = Math.ceil((Math.max(...Y) + 4 - A0.g.oy) * k);
      return { k, W: i1 - i0, H: j1 - j0, ox: A0.g.ox + i0 / k, oy: A0.g.oy + j0 / k }; })();
    // th turns the Arabic to stand; phi then turns the whole piece (the English too) as it settles
    // the English (joined above) set with the middle of its ink at (ex, ey)
    const fields = (th, phi = 0) => {
      const a = th + phi, mx = ex * Math.cos(a) - ey * Math.sin(a), my = ex * Math.sin(a) + ey * Math.cos(a);
      return { A: A0 && turnField(S, A0, g, a),
        E: E1 && placeField(S, E1, g, mx - (eb.cx * Math.cos(phi) - eb.cy * Math.sin(phi)), my - (eb.cx * Math.sin(phi) + eb.cy * Math.cos(phi)), phi) };
    };
    // pixel samples of a field: [x, y]
    const pts = (f, step = 1) => { const { W, H, k, ox, oy } = g, out = [];
      for (let r = 0; r < H; r += step) for (let i = 0; i < W; i += step) if (f.f[r * W + i] > 0) out.push([ox + (i + 0.5) / k, oy + (H - r - 0.5) / k]);
      return out; };
    // ---- stand at the steadiest angle ----
    let th = p.stand ? 0 : p.arRot * D2R;
    // as in the reference, a name is not turned to stand: its line stays at the slant asked for (6° for
    // «مايل لليسار»); only a picture is turned to rest on its steadiest edge
    if (p.stand && pic) {
      const f0 = fields(0), U = f0.A && f0.E ? S.union(f0.A, f0.E) : f0.A ?? f0.E;
      th = steadiest(pts(U, 2), 4 * D2R)[0];
    }
    // as in the reference, the width asked for is the width of the name as it stands (turned), and a
    // narrow tall name stays at most ¾ as tall as that width: one more round at the right scale
    if (A0 && !pic && th && !p._k) {
      const tb = fieldBox(turnField(S, A0, g, th)), f = Math.min(p.arW / (tb.x1 - tb.x0), 0.75 * p.arW / (tb.y1 - tb.y0));
      if (Math.abs(f - 1) > 0.015) return bilingual.build({ ...p, _k: f }, S);
    }
    let { A: Af, E: Ef } = fields(th);
    // ---- cuts at the bottom ----
    const cutBelow = (pa, pb) => S.draw(g, c => { const dx = pb[0] - pa[0], dy = pb[1] - pa[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      c.beginPath(); c.moveTo(pa[0] - ux * 4 * Rg, pa[1] - uy * 4 * Rg); c.lineTo(pa[0] + ux * 4 * Rg, pa[1] + uy * 4 * Rg);
      c.lineTo(pa[0] + ux * 4 * Rg + uy * 4 * Rg, pa[1] + uy * 4 * Rg - ux * 4 * Rg); c.lineTo(pa[0] - ux * 4 * Rg + uy * 4 * Rg, pa[1] - uy * 4 * Rg - ux * 4 * Rg); c.fill(); });
    const cut = m => { if (Af) Af = S.subtract(Af, m); if (Ef) Ef = S.subtract(Ef, m); };
    // the writing line: where the letter bodies sit (script fonts such as Ruqaa draw their falling tails
    // above the font's own baseline), i.e. the lowest row at least half as full as the fullest row
    if (p.cutDesc && items.length) {
      const f = arField(S.grid({ x0: -R0, y0: -R0, x1: R0, y1: R0 }, 600), 0), { W, H, k, oy } = f.g, rows = [];
      for (let r = 0; r < H; r++) { let n = 0; for (let i = 0; i < W; i++) if (f.f[r * W + i] > 0) n++; rows.push(n); }
      const top = Math.max(...rows); let r = H - 1;
      while (r > 0 && rows[r] < top * 0.5) r--;
      const yl = oy + (H - r - 1) / k;
      cut(cutBelow(toWorld(-p.arW, yl, th), toWorld(p.arW, yl, th)));
    }
    const union = () => (Af && Ef ? S.union(Af, Ef) : Af ?? Ef);
    if (p.flat) {
      const U = union(), b = fieldBox(U), { W, H, k, ox, oy } = g, maxH = (b.y1 - b.y0) * p.flatMax / 100;
      const spanAt = y => { const r = Math.round(H - (y - oy) * k - 0.5); let lo = Infinity, hi = -Infinity;
        if (r >= 0 && r < H) for (let i = 0; i < W; i++) if (U.f[r * W + i] > 0) { const x = ox + (i + 0.5) / k; lo = Math.min(lo, x); hi = Math.max(hi, x); }
        return hi - lo; };
      let h = maxH;
      for (let t = 0.2; t <= maxH; t += 0.2) if (spanAt(b.y0 + t) >= (b.x1 - b.x0) * p.flatW / 100) { h = t; break; }
      if (h > 0) cut(S.draw(g, c => c.fillRect(-Rg, -Rg, 2 * Rg, b.y0 + h + Rg)));
    }
    if (Af && S.isEmpty(Af)) Af = null;
    if (Ef && S.isEmpty(Ef)) Ef = null;
    if (!Af && !Ef) return [];
    // ---- thickness, and how steadily it stands ----
    const over = Af && Ef ? S.intersect(Ef, Af) : null, enOut = Ef ? (Af ? S.subtract(Ef, Af) : Ef) : null;
    // as in the reference, the whole English is as deep as the Arabic and stands out «بروز» in front of it; only
    // «بعد انتهاء الأحمر» keeps the letters outside the Arabic at «سماكة الإنجليزي» (they print on the bed)
    const enD = d1 => (Af && p.mode === 'after' ? p.d2 : d1 + p.lift);
    const depthOf = d1 => [[Af && over ? S.subtract(Af, over) : Af, d1], [over, d1 + p.lift], [enOut, enD(d1)]];
    const massOf = d1 => {
      let m = 0, mx = 0, my = 0, mz = 0;
      for (const [f, d] of depthOf(d1)) if (f) for (const [x, y] of pts(f)) { m += d; mx += x * d; my += y * d; mz += d * d / 2; }
      return { m: m / g.k / g.k, x: mx / m, y: my / m, z: mz / m };
    };
    const U = union(), ub = fieldBox(U);
    let d1 = p.d1;
    if (p.autoT) d1 = Math.min(p.maxT, Math.max(6, Math.ceil(2 * (massOf(20).y - ub.y0) * Math.tan(p.stAng * D2R))));
    const M = massOf(d1), base = pts(U).filter(([, y]) => y < ub.y0 + 0.6);
    const sx0 = Math.min(...base.map(q => q[0])), sx1 = Math.max(...base.map(q => q[0])), h = Math.max(1, M.y - ub.y0);
    const depthAt = Af && base.some(([x, y]) => { const { W, H, k, ox, oy } = g, i = Math.floor((x - ox) * k), r = Math.floor(H - (y - oy) * k); return Af.f[r * W + i] > 0; }) ? d1 : enD(d1);
    const ang = v => Math.atan2(v, h) / D2R;
    const dirs = [['اليمين', 'Right', ang(sx1 - M.x)], ['اليسار', 'Left', ang(M.x - sx0)], ['الأمام', 'Front', ang(depthAt - M.z)], ['الخلف', 'Back', ang(M.z)]];
    const weak = dirs.reduce((a, d) => (d[2] < a[2] ? d : a)), grams = Math.round(M.m / 1000 * 1.24 * 0.45);
    const ok = weak[2] >= p.stAng, H_ = Math.round(ub.y1 - ub.y0), area = Math.round((sx1 - sx0) * depthAt);
    const fix = ['الحل: زد السماكة، أو فعّل قص القاع ليصير الارتكاز أعرض، أو حرّك الإنجليزي بعكس جهة الميل.', 'Fix: make it thicker, cut a flat bottom for a wider footing, or move the English the other way.'];
    KIT_FOUND.set('bilingual', { stand: [0, 1].map(l => [
      (ok ? (l ? '✓ Stands steadily' : '✓ يقف بثبات') : (l ? `⚠ Stands, but a push to the ${weak[1].toLowerCase()} tips it over` : `⚠ يقف لكن أي دفعة نحو ${weak[0]} توقعه`))
        + (l ? ` — ${H_} mm tall, about ${grams} g (PLA, normal infill), footing ${area} mm².` : ` — ارتفاعه ${H_} مم، الوزن التقريبي ${grams} غ (PLA بتعبئة عادية)، مساحة الارتكاز ${area} مم².`),
      l ? `Tilt it takes before it falls (needed ${p.stAng}°):` : `زاوية الميل التي يتحملها قبل أن يسقط (المطلوب ${p.stAng}°):`,
      ...dirs.map(d => `${d[2] >= p.stAng ? '✓' : '✗'} ${d[l]}: ${Math.max(0, d[2]).toFixed(0)}°`),
      ...(ok ? [] : [fix[l]]),
      p.autoT ? (l ? `Automatic thickness: ${d1} mm.` : `السماكة التلقائية: ${d1} مم.`) : '',
    ].filter(Boolean).join('\n')) });
    // ---- parts: the white is joined into the red and printed as one piece ----
    const top = d1 + p.lift, mode = p.mode;
    const red = Af && (over && mode === 'thru' ? S.subtract(Af, over) : Af);
    // «يكمل بالأحمر للأخير»: as in the reference, the whole English gets a red body as deep as the Arabic,
    // and only its raised face (the «بروز» in front) is white
    const cap = mode === 'cap' && Af && Ef;
    const white = cap ? S.extrude(Ef, d1, top, 0, SOFT) : Ef && S.merge([
      over ? S.extrude(S.offset(over, SEAM), mode === 'thru' ? 0 : d1, top, p.foot, SOFT) : null,
      enOut ? S.extrude(enOut, 0, mode === 'after' && Af ? p.d2 : top, p.foot, SOFT) : null,
    ].filter(Boolean));
    const redGeo = red && S.extrude(cap ? S.union(Af, Ef) : red, 0, d1, p.foot, SOFT);
    const out = [
      redGeo && part('الاسم العربي', 'arabic', p.c1, redGeo),
      white && part('الاسم الإنجليزي', 'english', p.c2, white),
    ].filter(Boolean);
    // put together (with both names, as the reference): standing on its bottom edge, as it is displayed
    if (!(redGeo && white)) return out;
    const y0 = Math.min(...out.map(x => { x.geometry.computeBoundingBox(); return x.geometry.boundingBox.min.y; }));
    const res = assembled(out, (f, g) => upright(g).translate(0, 0, -y0)), geos = res.assembled.map(x => x.geometry);
    // as the reference shows it: as it comes to rest on the table, standing exactly on the floor. Its centre of mass
    // from the parts as the reference makes them: the red d1 deep; the white through the whole depth (thru), or
    // the raised face only (cap: the red there is the Arabic's body), or on the red's face and down to the bed
    const parts = [prismWeight(S, [[cap ? S.union(Af, Ef) : red, 0, d1]]),
      prismWeight(S, mode === 'thru' ? [[Ef, 0, top]] : cap ? [[Ef, d1, top]] : [[over, d1, top], [enOut, 0, Af ? p.d2 : top]])];
    const W = parts.reduce((a, q) => a + q.w, 0), cp = [0, 1, 2].map(i => parts.reduce((a, q) => a + q.m[i], 0) / W);
    if (W > 0 && settle(geos, [cp[0], -cp[2], cp[1] - y0]) > 0) {
      const zm = Math.min(...geos.map(g => { g.computeBoundingBox(); return g.boundingBox.min.z; }));
      if (Math.abs(zm) > 1e-4) for (const g of geos) g.translate(0, 0, -zm);
    }
    return res;
  },
};
