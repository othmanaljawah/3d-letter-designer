// ===== 2D shape engine for the models in kits.js =====
// Shapes are drawn on a canvas in millimetres (so Arabic text joins correctly and
// any font works), turned into signed distance fields (positive inside, in mm),
// combined (offset, union, subtract, round), then traced back into outlines and
// extruded into watertight solids. Every model part is "this 2D shape from z0 to z1".
// (three.js by its path, not 'three': a worker has no import map; the page's map points to the same file)
import * as THREE from './vendor/three/build/three.module.js';
import { mergeGeometries } from './vendor/three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONTS } from './data.js';
import { EARLY, insideOf, newCanvas } from './models/shared.js';
import { TABLER } from './vendor/icons/tabler-filled.js';
import { BRANDS } from './vendor/icons/simple-icons.js';

const FONT_DIR = 'vendor/fonts/';
const FONTSET = globalThis.document?.fonts ?? globalThis.fonts;     // the page's fonts, or the worker's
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
      loads.set(k, face.load().then(ff => { FONTSET.add(ff); }).catch(err => { loads.delete(k); throw err; }));
    }
    return loads.get(k);
  };
  await Promise.all([one(key), one('tajawal')]);
  await FONTSET.load(spec(key, 40), text);
}

// ---------- text measured in mm ----------
// One letter fitted to H mm tall (as in «حرفان يتوسطهما قلب»): drawn 500 px tall, its ink
// found by looking at every second pixel, and that box, 2 px longer to the right and below, made H tall. So the
// ink sits in the box's top-left corner, a few tenths of a mm clear of its bottom (which decides what the piece
// stands on). draw(c, left, top) puts the box there on a grid's canvas (mm, y up).
export function letterBox(ch, fontKey, H) {
  const S = 500, cv = newCanvas(); cv.width = 2 * S; cv.height = 1.7 * S;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.font = spec(fontKey, S); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, S, 0.85 * S);
  const a = c.getImageData(0, 0, cv.width, cv.height).data;
  let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
  for (let j = 0; j < cv.height; j += 2) for (let i = 0; i < cv.width; i += 2) {
    if (a[(j * cv.width + i) * 4 + 3] > 110) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
  }
  if (x1 < 0) return null;
  const sw = x1 - x0 + 2, sh = y1 - y0 + 2, w = sw * H / sh;
  return { w, draw(g, left, top) { g.save(); g.translate(left, top); g.scale(1, -1); g.drawImage(cv, x0, y0, sw, sh, 0, 0, w, H); g.restore(); } };
}

// A text item scaled so its ink is `height` (or `width`) mm, optionally stretched
// sideways by `sx` and turned by `rot` degrees (anticlockwise). Ink centre at (0,0).
const probe = newCanvas().getContext('2d');
// spacing: extra space between letters, as a fraction of the font size.
// `k` (mm per 100 px of font) fixes the scale instead, so separate items can share one size.
// precise: measured and drawn as canvas text with geometric precision
// (Chrome shapes some fonts narrower that way: Aref Ruqaa's advance is 8% shorter)
export function textItem(text, fontKey, { height, width, k: fixedK, sx = 1, rot = 0, spacing = 0, precise = false }) {
  const strong = text.match(/[A-Za-z\u0600-\u06FF]/)?.[0] ?? 'A';
  const dir = /[\u0600-\u06FF]/.test(strong) ? 'rtl' : 'ltr';
  probe.font = spec(fontKey, 100);
  probe.direction = dir; probe.textAlign = 'left'; probe.textBaseline = 'alphabetic'; probe.textRendering = precise ? 'geometricPrecision' : 'auto';
  const ls = `${spacing * 100}px`;
  probe.letterSpacing = ls;
  const m = probe.measureText(text);
  probe.letterSpacing = '0px';
  const L = m.actualBoundingBoxLeft, R = m.actualBoundingBoxRight, A = m.actualBoundingBoxAscent, D = m.actualBoundingBoxDescent;
  const inkW = Math.max(1e-3, L + R), inkH = Math.max(1e-3, A + D);
  // where canvas text centres it (the middle of its advance and of its em box), from its ink centre
  probe.textAlign = 'center'; probe.textBaseline = 'middle'; probe.letterSpacing = ls;
  const mc = probe.measureText(text);
  probe.letterSpacing = '0px'; probe.textAlign = 'left'; probe.textBaseline = 'alphabetic'; probe.textRendering = 'auto';
  const k = fixedK ?? (height ? height / inkH : width / (inkW * sx));
  const w = inkW * k * sx, h = inkH * k, a = rot * Math.PI / 180;
  const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
  return {
    w, h, bw, bh, k, base: (A - D) / 2 * k,          // base: how far the ink centre sits above the baseline
    mid: [(mc.actualBoundingBoxRight - mc.actualBoundingBoxLeft) / 2 * k * sx, (mc.actualBoundingBoxAscent - mc.actualBoundingBoxDescent) / 2 * k],
    adv: m.width * k * sx,                          // the advance (the width the font gives the text)
    // pen: an outline drawn round the letters, in mm wide (half of it outside them); boxed: centred as canvas
    // text centres it (its advance and its em box), not on its ink
    draw(c, cx, cy, pen = 0, boxed = false) {
      c.save();
      c.translate(cx, cy); c.rotate(a); c.scale(k * sx, -k);       // the grid is y-up; text is drawn y-down
      // with a pen, drawn at the exact size (no rounding of small text to whole pixels),
      // and in black (the browser smooths light text's edges differently, a pixel wider)
      if (pen || precise) c.textRendering = 'geometricPrecision';
      if (pen) c.fillStyle = '#000';
      c.font = spec(fontKey, 100); c.direction = dir; c.textAlign = boxed ? 'center' : 'left'; c.textBaseline = boxed ? 'middle' : 'alphabetic';
      c.letterSpacing = ls;
      const tx = boxed ? 0 : -(R - L) / 2, ty = boxed ? 0 : (A - D) / 2;
      if (pen) { c.lineJoin = 'round'; c.lineWidth = pen / k; c.strokeStyle = c.fillStyle; c.strokeText(text, tx, ty); }
      c.fillText(text, tx, ty);
      c.restore();
    },
    // drawn as text on a canvas: at its real pixel size (px per mm: kpx), centred as canvas
    // text centres it at canvas pixel (px, py), with a pen `pen` mm wide; no scaling, so its edges fall as on the canvas.
    // rot turns it about (px, py), anticlockwise as seen. Moved there and turned step by step,
    // then drawn at (0, 0): a big font is drawn a few pixels differently when placed by its coordinates
    drawPx(c, px, py, kpx, pen = 0, s = 1, rot = 0) {
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0); c.textRendering = 'geometricPrecision'; c.fillStyle = '#000';
      if (rot) { c.translate(px, py); c.rotate(-rot); c.translate(-px, -py); }
      c.translate(px, py); c.rotate(0);
      c.font = spec(fontKey, 100 * k * s * kpx); c.direction = dir; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.letterSpacing = `${spacing * 100 * k * s * kpx}px`;
      if (pen) { c.lineJoin = 'round'; c.lineWidth = pen * kpx; c.strokeStyle = c.fillStyle; c.strokeText(text, 0, 0); }
      c.fillText(text, 0, 0);
      c.restore();
    },
  };
}

// ---------- plate outlines and symbols ----------
// Each draws a filled shape centred on (cx, cy), in mm, y up. Shapes made of
// several pieces fill each piece on its own, so overlaps simply join.
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const ell = (c, x, y, rx, ry, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); };
const starPts = (n, outer, inner, start = Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => {
  const r = i % 2 ? inner : outer, a = start + i * Math.PI / n;
  return [r * Math.cos(a), r * Math.sin(a)];
});
const ngon = (n, r, start) => Array.from({ length: n }, (_, i) => [r * Math.cos(start + i * 2 * Math.PI / n), r * Math.sin(start + i * 2 * Math.PI / n)]);
const ring = (n, at, r) => Array.from({ length: n }, (_, i) => [at * Math.cos(i * 2 * Math.PI / n + Math.PI / 2), at * Math.sin(i * 2 * Math.PI / n + Math.PI / 2), r]);
const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2)); c.fill(); };
// shapes drawn in a unit box (−0.5…0.5), stretched to w × h
const UNIT_PLATES = {
  oval: c => ell(c, 0, 0, 0.5, 0.5),
  hexagon: c => poly(c, ngon(6, 0.5, 0)),
  octagon: c => poly(c, ngon(8, 0.5, Math.PI / 8)),
  diamond: c => poly(c, [[0, 0.5], [0.5, 0], [0, -0.5], [-0.5, 0]]),
  heart: c => { disc(c, -0.245, 0.22, 0.255); disc(c, 0.245, 0.22, 0.255); poly(c, [[-0.49, 0.14], [0, -0.5], [0.49, 0.14], [0, 0.3]]); },
  star: c => poly(c, starPts(5, 0.5, 0.24)),
  star8: c => poly(c, starPts(8, 0.5, 0.36)),
  shield: c => { c.beginPath(); c.moveTo(-0.5, 0.5); c.lineTo(0.5, 0.5); c.lineTo(0.5, 0.08); c.quadraticCurveTo(0.45, -0.3, 0, -0.5); c.quadraticCurveTo(-0.45, -0.3, -0.5, 0.08); c.closePath(); c.fill(); },
  seal: c => { disc(c, 0, 0, 0.42); ring(16, 0.41, 0.09).forEach(([x, y, r]) => disc(c, x, y, r)); },
  scallop8: c => { disc(c, 0, 0, 0.36); ring(8, 0.32, 0.18).forEach(([x, y, r]) => disc(c, x, y, r)); },
  flower12: c => { disc(c, 0, 0, 0.34); ring(12, 0.36, 0.14).forEach(([x, y, r]) => disc(c, x, y, r)); },
  house: c => poly(c, [[-0.42, -0.5], [0.42, -0.5], [0.42, 0.05], [0.5, 0.05], [0, 0.5], [-0.5, 0.05], [-0.42, 0.05]]),
  leaf: c => { c.beginPath(); c.arc(0.3, 0, 0.583, 2.111, 4.172); c.arc(-0.3, 0, 0.583, -1.03, 1.03); c.closePath(); c.fill(); },
  tag: c => poly(c, [[-0.5, 0], [-0.3, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.3, -0.5]]),
};
export function platePath(c, kind, cx, cy, w, h) {
  c.save(); c.translate(cx, cy);
  const m = Math.min(w, h);
  if (kind === 'rect') rrect(c, 0, 0, w, h, m * 0.16);
  else if (kind === 'square') rrect(c, 0, 0, w, h, m * 0.03);
  else if (kind === 'squircle') rrect(c, 0, 0, w, h, m * 0.3);
  else if (kind === 'pill') rrect(c, 0, 0, w, h, m / 2);
  else if (kind === 'circle') disc(c, 0, 0, m / 2);
  else if (kind === 'arch') { const r = w / 2; rrect(c, 0, -r / 2, w, Math.max(0.1, h - r), 0); c.beginPath(); c.arc(0, h / 2 - r, r, 0, Math.PI); c.fill(); }
  else if (kind === 'cloud') { rrect(c, 0, -h * 0.18, w, h * 0.64, h * 0.32); disc(c, -w * 0.2, h * 0.06, Math.min(w * 0.22, h * 0.38)); disc(c, w * 0.12, h * 0.14, Math.min(w * 0.26, h * 0.36)); }
  else if (kind === 'bubble') { rrect(c, 0, h * 0.09, w, h * 0.82, m * 0.18); poly(c, [[-w * 0.3, -h * 0.25], [-w * 0.34, -h * 0.5], [-w * 0.1, -h * 0.25]]); }
  else { c.scale(w, h); (UNIT_PLATES[kind] ?? UNIT_PLATES.oval)(c); }
  c.restore();
}
const cut = (c, fn) => { c.save(); c.globalCompositeOperation = 'destination-out'; c.strokeStyle = '#fff'; fn(); c.restore(); };
const SYMBOL_PATHS = {
  heart: c => UNIT_PLATES.heart(c),
  star: c => poly(c, starPts(5, 0.5, 0.21)),
  moon: c => { disc(c, 0, 0, 0.46); c.globalCompositeOperation = 'destination-out'; disc(c, 0.2, 0.14, 0.38); c.globalCompositeOperation = 'source-over'; },
  crescentStar: c => { disc(c, -0.08, 0, 0.44); c.globalCompositeOperation = 'destination-out'; disc(c, 0.12, 0.12, 0.37); c.globalCompositeOperation = 'source-over'; c.save(); c.translate(0.24, 0.02); poly(c, starPts(5, 0.17, 0.07)); c.restore(); },
  sun: c => { disc(c, 0, 0, 0.26); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = 0.09; poly(c, [[0.32 * Math.cos(a - b), 0.32 * Math.sin(a - b)], [0.5 * Math.cos(a), 0.5 * Math.sin(a)], [0.32 * Math.cos(a + b), 0.32 * Math.sin(a + b)]]); } },
  crown: c => { poly(c, [[-0.45, -0.35], [0.45, -0.35], [0.45, 0.2], [0.22, 0.0], [0, 0.3], [-0.22, 0.0], [-0.45, 0.2]]); [[-0.45, 0.25], [0, 0.36], [0.45, 0.25]].forEach(([x, y]) => disc(c, x, y, 0.07)); },
  gem: c => poly(c, [[-0.3, 0.32], [0.3, 0.32], [0.5, 0.1], [0, -0.45], [-0.5, 0.1]]),
  flower: c => { ring(5, 0.25, 0.2).forEach(([x, y, r]) => disc(c, x, y, r)); disc(c, 0, 0, 0.2); },
  leaf: c => { c.save(); c.rotate(-Math.PI / 4); c.scale(0.62, 0.9); UNIT_PLATES.leaf(c); c.restore(); poly(c, [[-0.36, -0.42], [-0.3, -0.48], [-0.12, -0.26], [-0.18, -0.2]]); },
  seedling: c => { rrect(c, 0, -0.2, 0.09, 0.6, 0.04); ell(c, -0.2, 0.12, 0.22, 0.11, 0.45); ell(c, 0.2, 0.26, 0.22, 0.11, -0.45); },
  cloud: c => { disc(c, -0.22, -0.02, 0.2); disc(c, 0.05, 0.12, 0.26); disc(c, 0.28, -0.03, 0.18); rrect(c, 0, -0.12, 0.84, 0.22, 0.11); },
  drop: c => { disc(c, 0, -0.16, 0.3); poly(c, [[-0.27, -0.06], [0.27, -0.06], [0, 0.5]]); },
  note: c => { ell(c, -0.14, -0.32, 0.18, 0.13, 0.35); rrect(c, 0.03, 0.04, 0.08, 0.76, 0); poly(c, [[-0.01, 0.42], [0.3, 0.24], [0.3, 0.1], [-0.01, 0.26]]); },
  paw: c => { ell(c, 0, -0.17, 0.26, 0.21); [[-0.32, 0.1], [-0.12, 0.3], [0.12, 0.3], [0.32, 0.1]].forEach(([x, y]) => ell(c, x, y, 0.1, 0.12)); },
  sparkle: c => { c.beginPath(); c.moveTo(0, 0.5); c.quadraticCurveTo(0.08, 0.08, 0.5, 0); c.quadraticCurveTo(0.08, -0.08, 0, -0.5); c.quadraticCurveTo(-0.08, -0.08, -0.5, 0); c.quadraticCurveTo(-0.08, 0.08, 0, 0.5); c.fill(); },
  house: c => UNIT_PLATES.house(c),
  lantern: c => { poly(c, [[-0.17, 0.28], [0.17, 0.28], [0.3, 0.04], [0.2, -0.34], [-0.2, -0.34], [-0.3, 0.04]]); poly(c, [[-0.11, 0.27], [0.11, 0.27], [0, 0.42]]); disc(c, 0, 0.45, 0.05); rrect(c, 0, -0.4, 0.28, 0.1, 0.03); },
  // plain icons for buttons (no brand logos)
  phone: c => { rrect(c, 0, 0, 0.5, 0.92, 0.09); cut(c, () => rrect(c, 0, 0.05, 0.38, 0.62, 0.03)); },
  mail: c => { rrect(c, 0, 0, 0.92, 0.62, 0.06); cut(c, () => { c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.42, 0.26); c.lineTo(0, -0.04); c.lineTo(0.42, 0.26); c.stroke(); }); },
  globe: c => { disc(c, 0, 0, 0.47); cut(c, () => { c.lineWidth = 0.06; c.beginPath(); c.ellipse(0, 0, 0.18, 0.4, 0, 0, Math.PI * 2); c.moveTo(-0.4, 0); c.lineTo(0.4, 0); c.moveTo(-0.33, 0.2); c.lineTo(0.33, 0.2); c.moveTo(-0.33, -0.2); c.lineTo(0.33, -0.2); c.stroke(); }); },
  chat: c => { ell(c, 0, 0.07, 0.47, 0.36); poly(c, [[-0.3, -0.12], [-0.38, -0.46], [-0.05, -0.24]]); cut(c, () => [-0.2, 0, 0.2].forEach(x => disc(c, x, 0.07, 0.065))); },
  camera: c => { rrect(c, 0, -0.06, 0.94, 0.62, 0.1); rrect(c, -0.1, 0.28, 0.32, 0.14, 0.04); cut(c, () => disc(c, 0, -0.06, 0.21)); disc(c, 0, -0.06, 0.12); },
  pin: c => { disc(c, 0, 0.14, 0.32); poly(c, [[-0.28, 0.02], [0.28, 0.02], [0, -0.5]]); cut(c, () => disc(c, 0, 0.14, 0.13)); },
  // more symbols, drawn plainly
  forkKnife: c => {
    rrect(c, -0.2, -0.16, 0.09, 0.66, 0.04); rrect(c, -0.2, 0.17, 0.3, 0.1, 0.04);
    [-0.32, -0.2, -0.08].forEach(x => rrect(c, x, 0.34, 0.06, 0.3, 0.03));
    rrect(c, 0.2, -0.2, 0.1, 0.6, 0.05); poly(c, [[0.14, 0.06], [0.14, 0.5], [0.3, 0.3], [0.3, 0.06]]);
  },
  wifi: c => {
    disc(c, 0, -0.36, 0.08); c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.1; c.lineCap = 'round';
    for (const r of [0.24, 0.46, 0.68]) { c.beginPath(); c.arc(0, -0.36, r, Math.PI * 0.27, Math.PI * 0.73); c.stroke(); }
    c.restore();
  },
  handset: c => {
    c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.17; c.beginPath(); c.arc(0.16, 0, 0.38, Math.PI * 0.62, Math.PI * 1.38); c.stroke(); c.restore();
    ell(c, -0.02, 0.33, 0.17, 0.1, -0.5); ell(c, -0.02, -0.33, 0.17, 0.1, 0.5);
  },
  star8: c => poly(c, starPts(8, 0.5, 0.36)),
  bow: c => { poly(c, [[0, 0], [-0.5, 0.28], [-0.5, -0.28]]); poly(c, [[0, 0], [0.5, 0.28], [0.5, -0.28]]); disc(c, 0, 0, 0.11); poly(c, [[-0.05, 0], [-0.24, -0.48], [-0.1, -0.48], [0.02, -0.1]]); poly(c, [[0.05, 0], [0.24, -0.48], [0.1, -0.48], [-0.02, -0.1]]); },
  plane: c => {
    rrect(c, 0, 0, 0.12, 0.96, 0.06);
    poly(c, [[0, 0.2], [0.5, -0.04], [0.5, -0.13], [0, 0.0], [-0.5, -0.13], [-0.5, -0.04]]);
    poly(c, [[0, -0.3], [0.2, -0.44], [0.2, -0.5], [0, -0.42], [-0.2, -0.5], [-0.2, -0.44]]);
  },
  book: c => { poly(c, [[-0.5, 0.34], [-0.04, 0.28], [-0.04, -0.36], [-0.5, -0.3]]); poly(c, [[0.5, 0.34], [0.04, 0.28], [0.04, -0.36], [0.5, -0.3]]); },
  coffee: c => {
    rrect(c, -0.08, -0.04, 0.6, 0.52, 0.12); rrect(c, 0, -0.42, 0.92, 0.08, 0.04);
    c.save(); c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.beginPath(); c.arc(0.26, -0.02, 0.14, -Math.PI / 2, Math.PI / 2); c.stroke(); c.restore();
    [-0.2, 0.04].forEach(x => rrect(c, x, 0.38, 0.06, 0.18, 0.03));
  },
  ball: c => { disc(c, 0, 0, 0.48); cut(c, () => { c.lineWidth = 0.05; c.beginPath(); ngon(5, 0.16, Math.PI / 2).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); ngon(5, 0.16, Math.PI / 2).forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y); c.lineTo(x * 3, y * 3); c.stroke(); }); }); },
  tulip: c => {
    ell(c, 0, 0.1, 0.25, 0.17); poly(c, [[-0.25, 0.08], [-0.3, 0.44], [-0.1, 0.27], [0, 0.46], [0.1, 0.27], [0.3, 0.44], [0.25, 0.08]]);
    rrect(c, 0, -0.24, 0.06, 0.52, 0.03); ell(c, 0.15, -0.26, 0.16, 0.06, 0.6);
  },
  palm: c => {
    poly(c, [[-0.06, -0.5], [0.07, -0.5], [0.06, 0.12], [-0.01, 0.12]]);
    for (const a of [0.25, 0.85, 1.6, 2.3, 2.9]) ell(c, 0.03 + 0.24 * Math.cos(a), 0.16 + 0.17 * Math.sin(a), 0.26, 0.07, a);
  },
  butterfly: c => { ell(c, -0.24, 0.14, 0.24, 0.18, -0.5); ell(c, 0.24, 0.14, 0.24, 0.18, 0.5); ell(c, -0.18, -0.2, 0.17, 0.13, 0.5); ell(c, 0.18, -0.2, 0.17, 0.13, -0.5); rrect(c, 0, 0, 0.07, 0.6, 0.035); },
  gamepad: c => { rrect(c, 0, 0, 0.96, 0.5, 0.25); cut(c, () => { rrect(c, -0.24, 0, 0.22, 0.07, 0.01); rrect(c, -0.24, 0, 0.07, 0.22, 0.01); disc(c, 0.2, 0.06, 0.055); disc(c, 0.31, -0.05, 0.055); }); },
};
export const SYMBOL_KEYS = Object.keys(SYMBOL_PATHS);
// Symbol of size s mm at each [cx, cy] (several at once, all in one field).
export function symbol(g, kind, places, s, rot = 0, sx = 1) {
  return draw(g, c => { for (const [cx, cy] of places) { c.save(); c.translate(cx, cy); c.rotate(rot); c.scale(s * sx, s); (SYMBOL_PATHS[kind] ?? SYMBOL_PATHS.star)(c); c.restore(); } });
}

// Tabler icons as symbols «t-name»: drawn on their 24-unit grid, scaled to one unit and turned y-up
for (const [k, ds] of Object.entries(TABLER)) {
  SYMBOL_PATHS[`t-${k}`] = c => { c.save(); c.scale(1 / 24, -1 / 24); c.translate(-12, -12); for (const d of ds) c.fill(new Path2D(d)); c.restore(); };
}
// brand marks (Simple Icons) as symbols «b-name»: they fill their whole 24-unit grid, so they are drawn 20 units
// wide, the size of a Tabler icon's drawing inside its margin
for (const [k, d] of Object.entries(BRANDS)) {
  SYMBOL_PATHS[`b-${k}`] = c => { c.save(); c.scale(1 / 28.8, -1 / 28.8); c.translate(-12, -12); c.fill(new Path2D(d)); c.restore(); };
}

// ---------- grid and distance fields ----------
// A grid covers the box [x0,x1]×[y0,y1] mm with square pixels; at most ~1100 px a side.
export function grid({ x0, y0, x1, y1 }, maxPx = 1100, maxK = 6) {
  const k = Math.min(maxK, maxPx / Math.max(x1 - x0, y1 - y0, 1));
  const W = Math.ceil((x1 - x0) * k) + 2, H = Math.ceil((y1 - y0) * k) + 2;
  return { k, W, H, ox: x0 - 1 / k, oy: y0 - 1 / k };
}
const BIG = 1e20;
// (h: room for f[q] + q², worked out once per q)
function edt1d(f, n, d, v, z, h) {
  for (let q = 0; q < n; q++) h[q] = f[q] + q * q;
  let k = 0, vk = 0; v[0] = 0; z[0] = -BIG; z[1] = BIG;
  for (let q = 1; q < n; q++) {
    const hq = h[q];
    let s = (hq - h[vk]) / (2 * q - 2 * vk);
    while (s <= z[k]) { k--; vk = v[k]; s = (hq - h[vk]) / (2 * q - 2 * vk); }
    k++; v[k] = vk = q; z[k] = s; z[k + 1] = BIG;
  }
  k = 0; vk = v[0];
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) vk = v[++k]; d[q] = (q - vk) * (q - vk) + f[vk]; }
}
// edt1d for a row with 0s in it (feature pixels: 0 there). Nothing beyond a 0 can be nearer than it, so
// each stretch between 0s is worked out alone, with the 0s that bound it (or the row's end): the lower
// envelope of those parabolas, the same steps in the same order as over the whole row, so the same numbers.
function edtRow(f, n, d, v, z, h) {
  for (let q = 0; q < n;) {
    if (f[q] === 0) { d[q] = 0; q++; continue; }
    const a = q; while (q < n && f[q] !== 0) q++;
    const L = a > 0 ? a - 1 : a, R = q < n ? q : n - 1;
    for (let p = L; p <= R; p++) h[p] = f[p] + p * p;
    let k = 0, vk = L; v[0] = L; z[0] = -BIG; z[1] = BIG;
    for (let p = L + 1; p <= R; p++) {
      const hp = h[p];
      let s = (hp - h[vk]) / (2 * p - 2 * vk);
      while (s <= z[k]) { k--; vk = v[k]; s = (hp - h[vk]) / (2 * p - 2 * vk); }
      k++; v[k] = vk = p; z[k] = s; z[k + 1] = BIG;
    }
    k = 0; vk = v[0];
    for (let p = a; p < q; p++) { while (z[k + 1] < p) vk = v[++k]; d[p] = (p - vk) * (p - vk) + f[vk]; }
  }
}
// Squared distances (px²) from every pixel to the nearest pixel inside (`ins` true) and to the nearest
// pixel outside: [to inside, to outside].
// Down the columns first: with only 0 or nothing to start from, that is the distance to the nearest
// feature above or below, found in two sweeps over whole rows (in memory order) instead of a
// parabola envelope per column, for the same whole numbers; both maps in the same two sweeps. A column
// with no feature keeps the envelope.
function edtPair(ins, W, H) {
  const n = Math.max(W, H), sc = { f: new Float64Array(n), d: new Float64Array(n), v: new Int32Array(n), z: new Float64Array(n + 1), h: new Float64Array(n) };
  const dI = new Float64Array(W * H), dO = new Float64Array(W * H), nI = new Int32Array(W).fill(-1), nO = new Int32Array(W).fill(-1);
  for (let y = 0; y < H; y++) for (let x = 0, r = y * W; x < W; x++) { if (ins[r + x]) nI[x] = y; else nO[x] = y; dI[r + x] = nI[x]; dO[r + x] = nO[x]; }
  const hasI = nI.map(y => y >= 0), hasO = nO.map(y => y >= 0); nI.fill(-1); nO.fill(-1);
  for (let y = H - 1; y >= 0; y--) for (let x = 0, r = y * W; x < W; x++) {
    if (ins[r + x]) nI[x] = y; else nO[x] = y;
    if (hasI[x]) { const up = dI[r + x], a = up >= 0 ? y - up : Infinity, b = nI[x] >= 0 ? nI[x] - y : Infinity, m = a < b ? a : b; dI[r + x] = m * m; }
    if (hasO[x]) { const up = dO[r + x], a = up >= 0 ? y - up : Infinity, b = nO[x] >= 0 ? nO[x] - y : Infinity, m = a < b ? a : b; dO[r + x] = m * m; }
  }
  rows(dI, hasI, W, H, sc); rows(dO, hasO, W, H, sc);
  return [dI, dO];
}
// the rest of edt for one map: the columns with no feature (all come out the same: worked out once), then the rows
function rows(out, has, W, H, { f, d, v, z, h }) {
  let empty = null;
  for (let x = 0; x < W; x++) {
    if (has[x]) continue;
    if (!empty) { for (let y = 0; y < H; y++) f[y] = BIG; edt1d(f, H, d, v, z, h); empty = d.slice(0, H); }
    for (let y = 0; y < H; y++) out[y * W + x] = empty[y];
  }
  for (let y = 0; y < H; y++) {
    f.set(out.subarray(y * W, y * W + W));
    edtRow(f, W, d, v, z, h);
    out.set(d.subarray(0, W), y * W);
  }
}
// Signed distance (mm) from coverage (0..1 per pixel). Edge pixels keep their
// sub-pixel coverage, so outlines stay smooth.
// A field from a coverage per grid pixel (0 outside … 1 inside).
export const coverage = (g, cov, early = false) => fromCoverage(g, cov, early);
// With `early`, the distances are worked out only when F.f is first read: a field that is only measured
// may never need them. Until then two things come from the coverage alone, the same as the distances give
// them: where the field is above 0 (more than half covered) and the coverage F.f gives back (0.5 + f·k,
// held to 0…1): insideOf() and levelOf() in models/shared.js; afterwards they read F.f, as for any other
// field. (A copy of the field reads f, so it is worked out. F.f is read through a getter, a little slower
// than a plain field in a loop that reads it at every pixel: so not the default.)
function fromCoverage(g, cov, early = false) {
  if (!early) return { g, f: distances(g, cov) };
  let f = null;
  const e = { g, cov, ins: null, done: false };
  return { g, get f() { if (!f) { f = distances(g, cov); e.done = true; e.cov = e.ins = null; } return f; }, set f(v) { f = v; e.done = true; e.cov = e.ins = null; }, [EARLY]: e };
}
function distances(g, cov) {
  const { W, H, k } = g, n = W * H, ins = new Uint8Array(n);
  for (let i = 0; i < n; i++) ins[i] = cov[i] >= 0.5;
  const [dOut, dIn] = edtPair(ins, W, H), f = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = cov[i];
    if (c > 0.02 && c < 0.98) f[i] = (c - 0.5) / k;
    else f[i] = ins[i] ? (Math.sqrt(dIn[i]) - 0.5) / k : -(Math.sqrt(dOut[i]) - 0.5) / k;
  }
  return f;
}
// draw(ctx): fill shapes in mm, y up. Returns a field (with keep, also the coverage the canvas had, exactly).
export function draw(g, fn, keep = false, early = false) {
  const cv = newCanvas();
  cv.width = g.W; cv.height = g.H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.setTransform(g.k, 0, 0, -g.k, -g.ox * g.k, g.H + g.oy * g.k);
  c.fillStyle = '#fff';
  fn(c);
  const a = c.getImageData(0, 0, g.W, g.H).data, cov = new Float32Array(g.W * g.H);
  for (let i = 0; i < cov.length; i++) cov[i] = a[i * 4 + 3] / 255;
  const F = fromCoverage(g, cov, early);
  if (keep) F.cov = cov;
  return F;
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
// (each field's values read once, not at every pixel)
export const offset = (a, mm) => { const f = a.f; return map(a, i => f[i] + mm); };
export const union = (...fs) => { const vs = fs.map(x => x.f); return map(fs[0], i => { let v = -BIG; for (const f of vs) if (f[i] > v) v = f[i]; return v; }); };
export const intersect = (a, b) => { const fa = a.f, fb = b.f; return map(a, i => Math.min(fa[i], fb[i])); };
export const subtract = (a, b) => { const fa = a.f, fb = b.f; return map(a, i => Math.min(fa[i], -fb[i])); };
// Exact distances again after union/subtract, so a later offset or rounding is true.
export const redist = a => fromCoverage(a.g, a.f.map(v => Math.min(1, Math.max(0, 0.5 + v * a.g.k))));
// Rounds outside corners, then inside corners, by radius r mm.
export function round(a, r) {
  if (r <= 0) return a;
  let b = redist(offset(a, -r)); b = redist(offset(b, 2 * r)); return offset(b, -r);
}
export const isEmpty = a => !(a[EARLY]?.done === false ? insideOf(a) : a.f).some(v => v > 0);
// Fills gaps and notches narrower than 2r (letters merge into one backing).
export const close = (a, r) => (r > 0 ? offset(redist(offset(a, r)), -r) : a);
export const plate = (g, kind, cx, cy, w, h) => draw(g, c => platePath(c, kind, cx, cy, w, h));
// Points every `step` mm along the field's largest outline, with the direction there.
export function outlinePoints(a, step) {
  const sh = shapes(a);
  if (!sh.length) return [];
  const big = sh.reduce((x, y) => (Math.abs(THREE.ShapeUtils.area(y.getPoints())) > Math.abs(THREE.ShapeUtils.area(x.getPoints())) ? y : x));
  const n = Math.max(8, Math.round(big.getLength() / step));
  const pts = big.getSpacedPoints(n).slice(0, n);
  return pts.map((p, i) => { const q = pts[(i + 1) % n]; return { x: p.x, y: p.y, a: Math.atan2(q.y - p.y, q.x - p.x) }; });
}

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
  // which pixels are inside (val > 0), with a ring of outside round the grid: a cell whose four corners
  // agree is passed over at once
  const W2 = W + 2, pos = new Uint8Array(W2 * (H + 2));
  for (let y = 0; y < H; y++) for (let x = 0, r = (y + 1) * W2 + 1, q = y * W; x < W; x++) pos[r + x] = f[q + x] > 0 ? 1 : 0;
  for (let y = -1; y < H; y++) for (let x = -1, r0 = (y + 1) * W2, r1 = r0 + W2; x < W; x++) {
    const idx = (pos[r0 + x + 1] << 3) | (pos[r0 + x + 2] << 2) | (pos[r1 + x + 2] << 1) | pos[r1 + x + 1];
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
// Rounds an outline's pixel steps: each pass puts every point at half itself and a quarter of each neighbour
// (outlines of more than 12 points; a smaller one is left as it is).
function soften(l, passes) {
  if (l.length <= 12) return l;
  for (let p = 0; p < passes; p++) { const s = l, n = s.length;
    l = s.map((c, i) => { const a = s[(i + n - 1) % n], b = s[(i + 1) % n]; return [0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1]]; }); }
  return l;
}
// Field → THREE.Shape[] (outer outlines with their holes), in mm; `passes`: see soften.
export function shapes(a, passes = 0) {
  const k = a.g.k, minA = (1.5 / k) ** 2;
  const loops = contours(a).map(l => simplify(soften(l, passes), 0.12 / k)).filter(l => l.length >= 3 && Math.abs(area(l)) > minA);
  const info = loops.map(l => ({ l, A: Math.abs(area(l)), depth: 0, parent: null }));
  for (const p of info) for (const q of info) if (p !== q && q.A > p.A && inside(p.l[0], q.l)) {
    p.depth++;
    if (!p.parent || q.A < p.parent.A) p.parent = q;
  }
  // Contour points sit on grid rows and columns, so a hole's edge can line up exactly with a point
  // of the outline. The triangulator then joins them and drops the hole point on that line, which
  // leaves open edges. A tiny fixed nudge (under 0.0005 mm) makes such exact lines impossible.
  let n = 0;
  const v = ([x, y]) => { n++; return new THREE.Vector2(x + ((n * 7919) % 101 - 50) * 1e-5, y + ((n * 104729) % 103 - 51) * 1e-5); };
  const out = new Map();
  for (const p of info) if (p.depth % 2 === 0) out.set(p, new THREE.Shape(p.l.map(v)));
  // a hole must run the other way round from its outline: three.js turns a hole round only when it turns the
  // outline round, so a hole running the same way as an outline that is already the right way round got walls
  // facing into the solid (the mesh's volume came out too big, and a slicer can misread the hole)
  for (const p of info) if (p.depth % 2 === 1 && out.has(p.parent)) {
    const pts = p.l.map(v); if (Math.sign(area(p.l)) === Math.sign(area(p.parent.l))) pts.reverse();
    out.get(p.parent).holes.push(new THREE.Path(pts));
  }
  return [...out.values()];
}
// Field from z0 to z1 (mm) → geometry, or null if empty. `foot` > 0 shrinks the
// first 0.2 mm by that much (elephant-foot compensation) when z0 is 0. `passes`: see soften.
export function extrude(a, z0, z1, foot = 0, passes = 0) {
  if (z1 - z0 < 1e-3 || isEmpty(a)) return null;
  const one = (fld, lo, hi) => {
    const sh = shapes(fld, passes); if (!sh.length) return null;
    return new THREE.ExtrudeGeometry(sh, { depth: hi - lo, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, lo);
  };
  if (foot > 0 && z0 === 0 && z1 > 0.4) {
    const parts = [one(offset(a, -foot), 0, 0.2), one(a, 0.18, z1)].filter(Boolean);   // overlap: see SEAM in kits.js
    return parts.length ? merge(parts) : null;
  }
  return one(a, z0, z1);
}
// The field bent round the line y = yAxis: a point at height y goes round that line at radius
// y − yAxis, from angle t0 (front) to t1 (back), angles in radians from upright, leaning back (+y).
// The result has the line along x at y = 0, z = 0; a closed solid, thickest at the top.
export function sweep(a, yAxis, t0, t1, steps = 24) {
  if (t1 - t0 < 1e-3 || isEmpty(a)) return null;
  const sh = shapes(a); if (!sh.length) return null;
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 1, steps, bevelEnabled: false, curveSegments: 1 });
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    // depth 0 → back (t1), depth 1 → front (t0): this keeps the faces turned outward
    const r = P.getY(i) - yAxis, t = t1 - (t1 - t0) * P.getZ(i);
    P.setXYZ(i, P.getX(i), r * Math.sin(t), r * Math.cos(t));
  }
  for (const k of Object.keys(geo.attributes)) if (k !== 'position') geo.deleteAttribute(k);
  geo.computeVertexNormals(); geo.computeBoundingBox();
  return geo;
}
// A smooth surface (userData.smooth, as mesh(..., true) makes) keeps its shading; everything else is flat.
export function merge(geos) {
  const all = geos.filter(Boolean), smooth = all.some(g => g.userData.smooth);
  const list = all.map(g => { if (smooth && !g.userData.smooth) g = (g.index ? g.toNonIndexed() : g.clone()), g.computeVertexNormals(); return g.index ? g.toNonIndexed() : g; });
  if (!list.length) return null;
  list.forEach(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && !(smooth && k === 'normal')) g.deleteAttribute(k); });
  const m = mergeGeometries(list, false);
  if (smooth) m.userData.smooth = true; else m.computeVertexNormals();
  m.computeBoundingBox();
  return m;
}

// ---------- extra helpers for the models of group D ----------
// A picture as a field: its dark parts (or, with mode 'alpha', every opaque part), w mm wide,
// centred on (cx, cy). `level` is the lightness (0–1) below which a pixel counts as dark.
export function image(g, img, cx, cy, w, { mode = 'dark', level = 0.5, invert = false, rot = 0 } = {}) {
  const h = w * img.height / img.width;
  const cv = newCanvas();
  cv.width = g.W; cv.height = g.H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.setTransform(g.k, 0, 0, -g.k, -g.ox * g.k, g.H + g.oy * g.k);
  c.translate(cx, cy); c.rotate(rot); c.scale(1, -1);
  c.drawImage(img, -w / 2, -h / 2, w, h);
  const a = c.getImageData(0, 0, g.W, g.H).data, cov = new Float32Array(g.W * g.H);
  for (let i = 0; i < cov.length; i++) {
    const al = a[i * 4 + 3] / 255;
    if (mode === 'alpha') { cov[i] = al; continue; }
    const lum = (0.299 * a[i * 4] + 0.587 * a[i * 4 + 1] + 0.114 * a[i * 4 + 2]) / 255;
    const dark = Math.min(1, Math.max(0, (level - lum) / 0.08 + 0.5));
    cov[i] = al * (invert ? 1 - dark : dark);
  }
  return fromCoverage(g, cov);
}
// Value of a field (mm, positive inside) at a point; −1 outside the grid.
export function sample(a, x, y) {
  const { W, H, k, ox, oy } = a.g, px = Math.round((x - ox) * k - 0.5), py = Math.round(H - (y - oy) * k - 0.5);
  return px < 0 || py < 0 || px >= W || py >= H ? -1 : a.f[py * W + px];
}
// The field's value at (x, y) mm, read between its pixels (smooth); `out` where the grid ends.
export function value(a, x, y, out = -5) {
  const { W, H, k, ox, oy } = a.g, fx = (x - ox) * k - 0.5, fy = H - (y - oy) * k - 0.5, i = Math.floor(fx), j = Math.floor(fy);
  if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return out;
  const tx = fx - i, ty = fy - j, f = a.f, r = j * W + i;
  return (f[r] * (1 - tx) + f[r + 1] * tx) * (1 - ty) + (f[r + W] * (1 - tx) + f[r + W + 1] * tx) * ty;
}
// The stretches of the row at height y that lie inside the field: [[x0, x1], ...] in mm.
export function runs(a, y) {
  const { W, H, k, ox, oy } = a.g, row = Math.round(H - (y - oy) * k - 0.5), out = [];
  if (row < 0 || row >= H) return out;
  const fa = a.f, f = i => fa[row * W + i], X = i => ox + (i + 0.5) / k;
  let start = null;
  for (let i = 0; i <= W; i++) {
    const inside = i < W && f(i) > 0;
    if (inside && start === null) start = i === 0 ? X(0) : X(i - 1) + f(i - 1) / (f(i - 1) - f(i)) / k;
    if (!inside && start !== null) { out.push([start, i === W ? X(W - 1) : X(i - 1) + f(i - 1) / (f(i - 1) - f(i)) / k]); start = null; }
  }
  return out;
}
// A box from (x0, y0, z0) to (x1, y1, z1), in mm.
export function boxGeo(x0, x1, y0, y1, z0, z1) {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  b.computeBoundingBox();
  return b;
}
// A closed mesh from flat lists of positions (x, y, z, ...) and triangle indices. `smooth`: shaded as a
// smooth surface (its shared corners keep one normal) wherever it is merged.
export function mesh(pos, idx, smooth = false) {
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.setIndex(idx);
  m.computeVertexNormals(); m.computeBoundingBox();
  if (smooth) m.userData.smooth = true;
  return m;
}
// A closed surface where a field crosses zero (positive inside), by marching tetrahedra: each cube of
// the grid is cut into six tetrahedra round its main diagonal, which meet their neighbours face to
// face, so the surface has no holes and no ambiguous cells. F: the field at the nx × ny × nz nodes
// (index i + nx·(j + ny·k)), or layer(k, out) filling the nx × ny values of layer k (then only two
// layers are kept at a time, for big pieces). at(i, j, k) → [x, y, z] of a node in mm. The grid's
// outer nodes must be outside. No point sits nearer a node than 1 % of the step: no triangle collapses.
// exact(x, y, z), when given, is the field anywhere: each point is then found on the true surface by
// bisection, not by a straight line between two nodes (needed where a thin wall peaks between nodes).
export function iso(F, nx, ny, nz, at, exact = null) {
  const NL = nx * ny, layer = typeof F === 'function' ? F : (k, out) => out.set(F.subarray(k * NL, (k + 1) * NL));
  const TETS = [[0, 1, 3, 7], [0, 3, 2, 7], [0, 2, 6, 7], [0, 6, 4, 7], [0, 4, 5, 7], [0, 5, 1, 7]];
  const pos = [], idx = [];
  // the point on each edge, kept by the edge's lower corner and its direction (bits x 1, y 2, z 4):
  // slot 0 for edges from layer k, slot 1 for edges in layer k + 1
  const cache = new Int32Array(2 * NL * 8).fill(-1);
  let lo = new Float32Array(NL), hi = new Float32Array(NL);
  layer(0, lo);
  const val = new Float64Array(8), cp = new Array(8);
  for (let k = 0; k < nz - 1; k++) {
    layer(k + 1, hi);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const b = i + nx * j;
      let m = 0;
      for (let c = 0; c < 8; c++) {
        val[c] = (c & 4 ? hi : lo)[b + (c & 1) + (c & 2 ? nx : 0)];
        if (val[c] > 0) m |= 1 << c;
      }
      if (m === 0 || m === 255) continue;
      for (let c = 0; c < 8; c++) cp[c] = at(i + (c & 1), j + (c & 2 ? 1 : 0), k + (c & 4 ? 1 : 0));
      const vert = (ca, cb) => {
        const l = (ca & cb) === ca ? ca : cb, u = l === ca ? cb : ca;          // lower corner, upper corner
        const slot = ((l & 4 ? NL : 0) + b + (l & 1) + (l & 2 ? nx : 0)) * 8 + (u - l);
        let v = cache[slot];
        if (v < 0) {
          const pa = cp[l], pb = cp[u];
          let t = val[l] / (val[l] - val[u]);
          if (exact) {
            let t0 = 0, t1 = 1;
            for (let n = 0; n < 8; n++) {
              const m = (t0 + t1) / 2;
              if ((exact(pa[0] + (pb[0] - pa[0]) * m, pa[1] + (pb[1] - pa[1]) * m, pa[2] + (pb[2] - pa[2]) * m) > 0) === (val[l] > 0)) t0 = m; else t1 = m;
            }
            t = (t0 + t1) / 2;
          }
          t = Math.min(0.99, Math.max(0.01, t));
          v = pos.length / 3; cache[slot] = v;
          pos.push(pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t);
        }
        return v;
      };
      // a triangle facing from the inside corners towards the outside ones
      const tri = (p, q, r, ins, outs) => {
        const d = (s, a) => pos[s * 3 + a] - pos[p * 3 + a];
        const n0 = d(q, 1) * d(r, 2) - d(q, 2) * d(r, 1), n1 = d(q, 2) * d(r, 0) - d(q, 0) * d(r, 2), n2 = d(q, 0) * d(r, 1) - d(q, 1) * d(r, 0);
        let s = 0;
        for (let a = 0; a < 3; a++) {
          let o = 0, n = 0;
          for (const c of outs) o += cp[c][a];
          for (const c of ins) n += cp[c][a];
          s += [n0, n1, n2][a] * (o / outs.length - n / ins.length);
        }
        if (s < 0) idx.push(p, r, q); else idx.push(p, q, r);
      };
      for (const T of TETS) {
        const ins = [], outs = [];
        for (const c of T) (val[c] > 0 ? ins : outs).push(c);
        if (ins.length === 1) tri(vert(ins[0], outs[0]), vert(ins[0], outs[1]), vert(ins[0], outs[2]), ins, outs);
        else if (ins.length === 3) tri(vert(ins[0], outs[0]), vert(ins[1], outs[0]), vert(ins[2], outs[0]), ins, outs);
        else if (ins.length === 2) {
          const ac = vert(ins[0], outs[0]), ad = vert(ins[0], outs[1]), bd = vert(ins[1], outs[1]), bc = vert(ins[1], outs[0]);
          tri(ac, ad, bd, ins, outs); tri(ac, bd, bc, ins, outs);
        }
      }
    }
    // move up a layer: the top layer's edges become the bottom's
    cache.copyWithin(0, NL * 8); cache.fill(-1, NL * 8);
    [lo, hi] = [hi, lo];
  }
  return idx.length ? mesh(pos, idx) : null;
}
