// ===== 2D shape engine for the models in kits.js =====
// Shapes are drawn on a canvas in millimetres (so Arabic text joins correctly and
// any font works), turned into signed distance fields (positive inside, in mm),
// combined (offset, union, subtract, round), then traced back into outlines and
// extruded into watertight solids. Every model part is "this 2D shape from z0 to z1".
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FONTS } from './data.js';

const FONT_DIR = 'vendor/fonts/';
const family = key => `KF-${key}`;
const spec = (key, size) => `${FONTS[key].w} ${size}px "${family(key)}", "KF-tajawal", Tajawal, sans-serif`;

const loads = new Map();
// Resolves once `key` can draw `text`. Tajawal is the fallback for characters a
// font lacks (Arabic in a Latin script font), so it is always loaded too.
export async function loadFont(key, text = 'Aa اب') {
  const one = k => {
    if (!loads.has(k)) {
      const f = FONTS[k];
      const face = new FontFace(family(k), `url(${FONT_DIR}${f.file})`, { weight: f.v ? '100 1000' : String(f.w) });
      loads.set(k, face.load().then(ff => { document.fonts.add(ff); }).catch(err => { loads.delete(k); throw err; }));
    }
    return loads.get(k);
  };
  await Promise.all([one(key), one('tajawal')]);
  await document.fonts.load(spec(key, 40), text);
}

// ---------- text measured in mm ----------
// A text item scaled so its ink is `height` (or `width`) mm, optionally stretched
// sideways by `sx` and turned by `rot` degrees (anticlockwise). Ink centre at (0,0).
const probe = document.createElement('canvas').getContext('2d');
export function textItem(text, fontKey, { height, width, sx = 1, rot = 0 }) {
  const strong = text.match(/[A-Za-z\u0600-\u06FF]/)?.[0] ?? 'A';
  const dir = /[\u0600-\u06FF]/.test(strong) ? 'rtl' : 'ltr';
  probe.font = spec(fontKey, 100);
  probe.direction = dir; probe.textAlign = 'left'; probe.textBaseline = 'alphabetic';
  const m = probe.measureText(text);
  const L = m.actualBoundingBoxLeft, R = m.actualBoundingBoxRight, A = m.actualBoundingBoxAscent, D = m.actualBoundingBoxDescent;
  const inkW = Math.max(1e-3, L + R), inkH = Math.max(1e-3, A + D);
  const k = height ? height / inkH : width / (inkW * sx);
  const w = inkW * k * sx, h = inkH * k, a = rot * Math.PI / 180;
  const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  return {
    w, h, bw, bh,
    draw(c, cx, cy) {
      c.save();
      c.translate(cx, cy); c.rotate(a); c.scale(k * sx, -k);       // the grid is y-up; text is drawn y-down
      c.font = spec(fontKey, 100); c.direction = dir; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText(text, -(R - L) / 2, (A - D) / 2);
      c.restore();
    },
  };
}

// ---------- grid and distance fields ----------
// A grid covers the box [x0,x1]×[y0,y1] mm with square pixels; at most ~1100 px a side.
export function grid({ x0, y0, x1, y1 }, maxPx = 1100, maxK = 6) {
  const k = Math.min(maxK, maxPx / Math.max(x1 - x0, y1 - y0, 1));
  const W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
  return { k, W, H, ox: x0 - 1 / k, oy: y0 - 1 / k };
}
const BIG = 1e20;
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -BIG; z[1] = BIG;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = BIG;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
// Squared distance (px²) from every pixel to the nearest pixel where `feat` is true.
function edt(feat, W, H) {
  const n = Math.max(W, H), f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const out = new Float64Array(W * H);
  for (let i = 0; i < W * H; i++) out[i] = feat[i] ? 0 : BIG;
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) f[y] = out[y * W + x];
    edt1d(f, H, d, v, z);
    for (let y = 0; y < H; y++) out[y * W + x] = d[y];
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) f[x] = out[y * W + x];
    edt1d(f, W, d, v, z);
    for (let x = 0; x < W; x++) out[y * W + x] = d[x];
  }
  return out;
}
// Signed distance (mm) from coverage (0..1 per pixel). Edge pixels keep their
// sub-pixel coverage, so outlines stay smooth.
function fromCoverage(g, cov) {
  const { W, H, k } = g, n = W * H, ins = new Uint8Array(n), outs = new Uint8Array(n);
  for (let i = 0; i < n; i++) { ins[i] = cov[i] >= 0.5; outs[i] = !ins[i]; }
  const dOut = edt(ins, W, H), dIn = edt(outs, W, H), f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = cov[i];
    if (c > 0.02 && c < 0.98) f[i] = (c - 0.5) / k;
    else f[i] = ins[i] ? (Math.sqrt(dIn[i]) - 0.5) / k : -(Math.sqrt(dOut[i]) - 0.5) / k;
  }
  return { g, f };
}
// draw(ctx): fill shapes in mm, y up. Returns a field.
export function draw(g, fn) {
  const cv = document.createElement('canvas');
  cv.width = g.W; cv.height = g.H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.setTransform(g.k, 0, 0, -g.k, -g.ox * g.k, g.H + g.oy * g.k);
  c.fillStyle = '#fff';
  fn(c);
  const a = c.getImageData(0, 0, g.W, g.H).data, cov = new Float32Array(g.W * g.H);
  for (let i = 0; i < cov.length; i++) cov[i] = a[i * 4 + 3] / 255;
  return fromCoverage(g, cov);
}
export function circle(g, cx, cy, r) {
  const { W, H, k, ox, oy } = g, f = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = ox + (x + 0.5) / k, Y = oy + (H - y - 0.5) / k;
    f[y * W + x] = r - Math.hypot(X - cx, Y - cy);
  }
  return { g, f };
}
const map = (a, fn) => { const f = new Float32Array(a.f.length); for (let i = 0; i < f.length; i++) f[i] = fn(i); return { g: a.g, f }; };
export const offset = (a, mm) => map(a, i => a.f[i] + mm);
export const union = (...fs) => map(fs[0], i => { let v = -BIG; for (const x of fs) if (x.f[i] > v) v = x.f[i]; return v; });
export const intersect = (a, b) => map(a, i => Math.min(a.f[i], b.f[i]));
export const subtract = (a, b) => map(a, i => Math.min(a.f[i], -b.f[i]));
// Exact distances again after union/subtract, so a later offset or rounding is true.
export const redist = a => fromCoverage(a.g, a.f.map(v => Math.min(1, Math.max(0, 0.5 + v * a.g.k))));
// Rounds outside corners, then inside corners, by radius r mm.
export function round(a, r) {
  if (r <= 0) return a;
  let b = redist(offset(a, -r)); b = redist(offset(b, 2 * r)); return offset(b, -r);
}
export const isEmpty = a => !a.f.some(v => v > 0);

// ---------- outlines: marching squares on the field's zero line ----------
function contours(a) {
  const { g, f } = a, { W, H, k, ox, oy } = g;
  const val = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : f[y * W + x]);
  const pts = new Map(), adj = new Map();
  const pid = (x, y, vert) => (((y + 1) * (W + 2) + (x + 1)) * 2) + (vert ? 1 : 0);
  const point = (x, y, vert) => {
    const id = pid(x, y, vert);
    if (!pts.has(id)) {
      const v1 = val(x, y), v2 = vert ? val(x, y + 1) : val(x + 1, y), tt = v1 / (v1 - v2);
      const px = x + (vert ? 0 : tt), py = y + (vert ? tt : 0);
      pts.set(id, [ox + (px + 0.5) / k, oy + (H - py - 0.5) / k]);
    }
    return id;
  };
  const link = (p, q) => { (adj.get(p) ?? adj.set(p, []).get(p)).push(q); (adj.get(q) ?? adj.set(q, []).get(q)).push(p); };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const a8 = val(x, y) > 0, b4 = val(x + 1, y) > 0, c2 = val(x + 1, y + 1) > 0, d1 = val(x, y + 1) > 0;
    const idx = (a8 ? 8 : 0) | (b4 ? 4 : 0) | (c2 ? 2 : 0) | (d1 ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const T = () => point(x, y, false), R = () => point(x + 1, y, true), B = () => point(x, y + 1, false), L = () => point(x, y, true);
    const centre = (val(x, y) + val(x + 1, y) + val(x + 1, y + 1) + val(x, y + 1)) / 4 > 0;
    switch (idx) {
      case 1: case 14: link(L(), B()); break;
      case 2: case 13: link(B(), R()); break;
      case 3: case 12: link(L(), R()); break;
      case 4: case 11: link(T(), R()); break;
      case 6: case 9: link(T(), B()); break;
      case 7: case 8: link(L(), T()); break;
      case 5: if (centre) { link(L(), T()); link(B(), R()); } else { link(T(), R()); link(L(), B()); } break;
      case 10: if (centre) { link(T(), R()); link(L(), B()); } else { link(L(), T()); link(B(), R()); } break;
    }
  }
  const loops = [], seen = new Set();
  for (const start of adj.keys()) {
    if (seen.has(start)) continue;
    const loop = []; let prev = -1, cur = start;
    while (!seen.has(cur)) {
      seen.add(cur); loop.push(pts.get(cur));
      const nb = adj.get(cur), next = nb[0] === prev ? nb[1] : nb[0];
      prev = cur; cur = next;
      if (cur === undefined) break;
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}
function simplify(loop, tol) {             // Ramer–Douglas–Peucker on a closed loop
  if (loop.length < 8) return loop;
  let far = 0, fd = -1;
  for (let i = 1; i < loop.length; i++) { const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const rdp = pts => {
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [i, j] = stack.pop(); const [ax, ay] = pts[i], [bx, by] = pts[j];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
      let md = -1, mi = -1;
      for (let q = i + 1; q < j; q++) { const d = Math.abs((pts[q][0] - ax) * dy - (pts[q][1] - ay) * dx) / len; if (d > md) { md = d; mi = q; } }
      if (md > tol) { keep[mi] = 1; stack.push([i, mi], [mi, j]); }
    }
    return pts.filter((_, i) => keep[i]);
  };
  const a = rdp(loop.slice(0, far + 1)), b = rdp(loop.slice(far).concat([loop[0]]));
  return a.concat(b.slice(1, -1));
}
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const inside = ([x, y], poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// Field → THREE.Shape[] (outer outlines with their holes), in mm.
export function shapes(a) {
  const k = a.g.k, minA = (1.5 / k) ** 2;
  const loops = contours(a).map(l => simplify(l, 0.12 / k)).filter(l => l.length >= 3 && Math.abs(area(l)) > minA);
  const info = loops.map(l => ({ l, A: Math.abs(area(l)), depth: 0, parent: null }));
  for (const p of info) for (const q of info) if (p !== q && q.A > p.A && inside(p.l[0], q.l)) {
    p.depth++;
    if (!p.parent || q.A < p.parent.A) p.parent = q;
  }
  const out = new Map();
  for (const p of info) if (p.depth % 2 === 0) out.set(p, new THREE.Shape(p.l.map(([x, y]) => new THREE.Vector2(x, y))));
  for (const p of info) if (p.depth % 2 === 1 && out.has(p.parent)) out.get(p.parent).holes.push(new THREE.Path(p.l.map(([x, y]) => new THREE.Vector2(x, y))));
  return [...out.values()];
}
// Field from z0 to z1 (mm) → geometry, or null if empty. `foot` > 0 shrinks the
// first 0.2 mm by that much (elephant-foot compensation) when z0 is 0.
export function extrude(a, z0, z1, foot = 0) {
  if (z1 - z0 < 1e-3 || isEmpty(a)) return null;
  const one = (fld, lo, hi) => {
    const sh = shapes(fld); if (!sh.length) return null;
    return new THREE.ExtrudeGeometry(sh, { depth: hi - lo, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, lo);
  };
  if (foot > 0 && z0 === 0 && z1 > 0.4) {
    const parts = [one(offset(a, -foot), 0, 0.2), one(a, 0.18, z1)].filter(Boolean);   // overlap: see SEAM in kits.js
    return parts.length ? merge(parts) : null;
  }
  return one(a, z0, z1);
}
export function merge(geos) {
  const list = geos.filter(Boolean).map(g => (g.index ? g.toNonIndexed() : g));
  if (!list.length) return null;
  list.forEach(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); });
  const m = mergeGeometries(list, false);
  m.computeVertexNormals(); m.computeBoundingBox();
  return m;
}
