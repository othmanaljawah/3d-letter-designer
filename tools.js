// ===== Tools: «تقسيم المجسم» (split a big model to fit the bed) and «تايم لابس الطباعة» (G-code to video) =====
// Both run entirely in the browser: the files picked are read locally and never sent anywhere.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { zipSync, unzipSync } from 'three/addons/libs/fflate.module.js';
import { getLang } from './i18n.js';
import { PRINTERS } from './data.js';

const L = (ar, en) => (getLang() === 'en' ? en : ar);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };

// ---------- small form helpers (label + control); values are read when they are used ----------
const ui = {
  sec: (title, ...rows) => el('section', { className: 'tsec' }, el('h3', { textContent: title }), ...rows),
  sel(id, label, opts, val) {
    const s = el('select', { id });
    s.append(...opts.map(([v, t]) => new Option(t, v)));
    s.value = val ?? opts[0][0];
    return el('label', { className: 'trow' }, el('span', { textContent: label }), s);
  },
  rng(id, label, min, max, val, unit = '', step = 1) {
    const out = el('b', { textContent: val });
    const r = el('input', { id, type: 'range', min, max, step, value: val });
    r.addEventListener('input', () => { out.textContent = r.value; });
    return el('label', { className: 'trow' }, el('span', { className: 'tlab' }, el('span', { textContent: label }), el('em', {}, out, unit)), r);
  },
  num(id, label, val) { return el('label', { className: 'trow tnum' }, el('span', { textContent: label }), el('input', { id, type: 'number', min: 20, max: 2000, value: val })); },
  chk(id, label, on) { return el('label', { className: 'tchk' }, el('input', { id, type: 'checkbox', checked: on }), el('span', { textContent: label })); },
  file(id, label, accept) {
    const name = el('b', { textContent: label });
    const f = el('input', { id, type: 'file', accept });
    f.addEventListener('change', () => { if (f.files[0]) name.textContent = f.files[0].name; });
    return el('label', { className: 'tfile' }, f, name);
  },
  btn(id, text, cls = 'btn-s') { return el('button', { id, type: 'button', className: cls, textContent: text }); },
};

// Sections shown one at a time behind a row of tabs, the same pattern (and keys) as the editor's tabs.
// The sections stay in the page, only hidden, so every control is still found by its id.
function tabbed(prefix, secs) {
  const bar = el('div', { className: 'tabs ttabs', role: 'tablist' });
  const btns = secs.map((s, i) => {
    const b = el('button', { type: 'button', id: `${prefix}Tab${i}`, textContent: s.querySelector('h3').textContent });
    b.setAttribute('role', 'tab'); b.setAttribute('aria-controls', `${prefix}Panel${i}`);
    s.id = `${prefix}Panel${i}`; s.setAttribute('role', 'tabpanel'); s.setAttribute('aria-labelledby', b.id);
    return b;
  });
  const pick = (i, focus) => {
    btns.forEach((b, k) => { const on = k === i; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; secs[k].hidden = !on; });
    if (focus) btns[i].focus();
    if (focus !== undefined) btns[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  btns.forEach((b, i) => b.addEventListener('click', () => pick(i, false)));
  bar.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement); if (i < 0) return;
    const rtl = document.documentElement.dir === 'rtl';
    const to = { ArrowLeft: i + (rtl ? 1 : -1), ArrowRight: i + (rtl ? -1 : 1), Home: 0, End: btns.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); pick((to + btns.length) % btns.length, true); }
  });
  bar.append(...btns); pick(0);
  return [bar, ...secs];
}

// ---------- the full-screen tool window ----------
let dlg = null;
function openWindow(title, sub) {
  dlg?.close(); dlg?.remove();
  const close = ui.btn('toolClose', L('إغلاق', 'Close'));
  const view = el('div', { className: 'tview' });
  const side = el('div', { className: 'tside' });
  dlg = el('dialog', { className: 'tooldlg', ariaLabel: title },
    el('div', { className: 'thead' }, el('b', { textContent: title }), el('span', { textContent: sub }), close),
    el('div', { className: 'tbody' }, view, side));
  document.body.append(dlg);
  close.addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => { dlg.onShut?.(); dlg.remove(); dlg = null; });
  dlg.showModal();
  return { dlg, view, side };
}
const $d = id => dlg.querySelector('#' + id);
const val = id => $d(id).value, on = id => $d(id).checked;

// A three.js view filling `host`, drawn only when something changed.
function makeViewer(host) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  host.append(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1417);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 20000); camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445055, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(300, -400, 600); scene.add(sun);
  const controls = new OrbitControls(camera, renderer.domElement);
  let dirty = true, alive = true;
  controls.addEventListener('change', () => { dirty = true; });
  const size = () => { const w = host.clientWidth || 600, h = host.clientHeight || 400; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; };
  const ro = new ResizeObserver(size); ro.observe(host); size();
  const loop = () => { if (!alive) return; if (dirty) { renderer.render(scene, camera); dirty = false; } requestAnimationFrame(loop); };
  loop();
  return {
    scene, camera, controls, renderer, touch: () => { dirty = true; },
    frame(box) {
      const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2 || 50;
      controls.target.copy(c); camera.position.set(c.x + r * 1.2, c.y - r * 1.9, c.z + r * 1.3); camera.near = r / 100; camera.far = r * 40; camera.updateProjectionMatrix(); controls.update(); dirty = true;
    },
    // forceContextLoss hands the WebGL context back at once: a browser keeps only about 16, and the oldest (the main view) goes first
    dispose() { alive = false; ro.disconnect(); controls.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

// =====================================================================================
//  «تقسيم المجسم»
// =====================================================================================
// A mesh is a plain array of triangles: Float32Array/Array of x,y,z × 3 per triangle, in mm.
function readOBJ(text) {
  const v = [], out = [];
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') v.push([+p[1], +p[2], +p[3]]);
    else if (p[0] === 'f') {
      const ix = p.slice(1).map(s => { const i = parseInt(s, 10); return i < 0 ? v.length + i : i - 1; });
      for (let k = 1; k + 1 < ix.length; k++) for (const i of [ix[0], ix[k], ix[k + 1]]) out.push(...v[i]);
    }
  }
  return new Float32Array(out);
}
async function readModel(file) {
  const buf = await file.arrayBuffer();
  if (/\.obj$/i.test(file.name)) return readOBJ(new TextDecoder().decode(buf));
  const g = new STLLoader().parse(buf);
  return (g.index ? g.toNonIndexed() : g).getAttribute('position').array;
}
function boxOf(t) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < t.length; i += 3) for (let a = 0; a < 3; a++) { const v = t[i + a]; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
  return { lo, hi };
}
// Turn, scale, then sit it on the bed centred on the origin.
function place(src, turn, scale) {
  const t = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) {
    let [x, y, z] = [src[i], src[i + 1], src[i + 2]];
    if (turn === 'x') [y, z] = [-z, y];
    else if (turn === 'y') [x, z] = [z, -x];
    else if (turn === 'f') [y, z] = [-y, -z];
    t[i] = x * scale; t[i + 1] = y * scale; t[i + 2] = z * scale;
  }
  const b = boxOf(t), c = [(b.lo[0] + b.hi[0]) / 2, (b.lo[1] + b.hi[1]) / 2, b.lo[2]];
  for (let i = 0; i < t.length; i += 3) for (let a = 0; a < 3; a++) t[i + a] -= c[a];
  return t;
}

// The section of a mesh by the plane «axis = pos»: closed loops in the plane's (u, v) coordinates,
// u = axis + 1, v = axis + 2 (so the plane's normal +axis is counter-clockwise in (u, v)).
// A plane through mesh vertices gives zero-length pieces: move it a hair off every vertex.
function offVerts(t, ax, pos) {
  for (let guard = 0; guard < 20; guard++) {
    let hit = false;
    for (let i = ax; i < t.length; i += 3) if (Math.abs(t[i] - pos) < 1e-4) { hit = true; break; }
    if (!hit) break;
    pos += 3.7e-4;
  }
  return pos;
}
function sectionSegments(t, ax, pos, lo, hi) {
  pos = offVerts(t, ax, pos);
  const u = (ax + 1) % 3, v = (ax + 2) % 3, seg = [];
  const P = (i, j, di, dj) => { const k = di / (di - dj); return [t[i] + (t[j] - t[i]) * k, t[i + 1] + (t[j + 1] - t[i + 1]) * k, t[i + 2] + (t[j + 2] - t[i + 2]) * k]; };
  for (let i = 0; i < t.length; i += 9) {
    const ids = [i, i + 3, i + 6], d = ids.map(j => t[j + ax] - pos), s = d.map(x => x >= 0);
    const nHi = s.filter(Boolean).length;
    if (nHi === 0) { lo?.push(t.subarray(i, i + 9)); continue; }
    if (nHi === 3) { hi?.push(t.subarray(i, i + 9)); continue; }
    // the lone vertex (on its own side), then the other two in winding order
    const k = s.findIndex(x => (nHi === 1 ? x : !x)), a = ids[k], b = ids[(k + 1) % 3], c = ids[(k + 2) % 3];
    const da = d[k], db = d[(k + 1) % 3], dc = d[(k + 2) % 3];
    const p = P(a, b, da, db), q = P(a, c, da, dc), A = [t[a], t[a + 1], t[a + 2]], B = [t[b], t[b + 1], t[b + 2]], C = [t[c], t[c + 1], t[c + 2]];
    const lone = [...A, ...p, ...q], rest = [...p, ...B, ...C, ...p, ...C, ...q];
    if (nHi === 1) { hi?.push(lone); lo?.push(rest); } else { lo?.push(lone); hi?.push(rest); }
    seg.push([p[u], p[v], q[u], q[v]]);
  }
  return seg;
}
function chain(seg) {
  const key = (x, y) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)}`, ends = new Map(), used = new Uint8Array(seg.length);
  seg.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e * 2], s[e * 2 + 1]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
  const loops = [];
  for (let i0 = 0; i0 < seg.length; i0++) {
    if (used[i0]) continue;
    used[i0] = 1;
    const loop = [[seg[i0][0], seg[i0][1]]], start = key(seg[i0][0], seg[i0][1]);
    let cur = [seg[i0][2], seg[i0][3]];
    for (let guard = 0; guard < seg.length; guard++) {
      const k = key(cur[0], cur[1]);
      if (k === start) break;
      loop.push(cur);
      const nx = ends.get(k)?.find(j => !used[j]);
      if (nx === undefined) { loop.length = 0; break; }
      used[nx] = 1;
      const s = seg[nx], sameStart = key(s[0], s[1]) === k;
      cur = sameStart ? [s[2], s[3]] : [s[0], s[1]];
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}
const areaOf = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return a / 2; };
const inPoly = (p, [x, y]) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
// Group loops into regions: an outline with the holes directly inside it.
function regions(loops) {
  const depth = loops.map((l, i) => loops.reduce((n, m, j) => n + (j !== i && inPoly(m, l[0]) ? 1 : 0), 0));
  const out = loops.map((l, i) => (depth[i] % 2 ? null : { outer: l, holes: [] }));
  loops.forEach((l, i) => {
    if (depth[i] % 2 === 0) return;
    let best = -1, ba = Infinity;
    loops.forEach((m, j) => { if (depth[j] === depth[i] - 1 && inPoly(m, l[0])) { const a = Math.abs(areaOf(m)); if (a < ba) { ba = a; best = j; } } });
    if (best >= 0) out[best].holes.push(l);
  });
  return out.filter(Boolean);
}
const sectionArea = rs => rs.reduce((s, r) => s + Math.abs(areaOf(r.outer)) - r.holes.reduce((h, x) => h + Math.abs(areaOf(x)), 0), 0);
// Triangles filling a region at «axis = pos», facing +axis (up = true) or −axis.
function capTris(r, ax, pos, up) {
  const u = (ax + 1) % 3, v = (ax + 2) % 3, V = p => new THREE.Vector2(p[0], p[1]);
  const contour = r.outer.map(V), holes = r.holes.map(h => h.map(V)), all = [contour, ...holes].flat();
  const out = [];
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, holes)) {
    let [A, B, C] = [all[a], all[b], all[c]];
    const cr = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
    if ((cr > 0) !== up) [B, C] = [C, B];
    for (const P of [A, B, C]) { const w = [0, 0, 0]; w[u] = P.x; w[v] = P.y; w[ax] = pos; out.push(...w); }
  }
  return out;
}
// A prism along the axis from w0 to w1 over a counter-clockwise polygon. solid: outward faces with both
// ends (open: without the w0 end, which a cap's opening meets); hole: inward faces, closed only at the far
// end w1 (the void lies between w0 and w1).
function prism(poly, ax, w0, w1, { hole = false, tip = 1, open = false } = {}) {
  const u = (ax + 1) % 3, v = (ax + 2) % 3, out = [];
  const P = ([x, y], w, s = 1) => { const p = [0, 0, 0]; p[u] = x * s; p[v] = y * s; p[ax] = w; return p; };
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const top = poly.map(([x, y]) => [cx + (x - cx) * tip, cy + (y - cy) * tip]);
  const sgn = w1 > w0 ? 1 : -1;
  const tri = (a, b, c, flip) => out.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c]));
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length, A = P(poly[i], w0), B = P(poly[j], w0), C = P(top[j], w1), D = P(top[i], w1);
    const flip = (sgn < 0) !== hole;
    tri(A, B, C, flip); tri(A, C, D, flip);
  }
  const fan = (pts, w, facesPlus) => { const c = P([cx, cy], w); for (let i = 0; i < pts.length; i++) tri(c, P(pts[i], w), P(pts[(i + 1) % pts.length], w), !facesPlus); };
  if (hole) fan(top, w1, sgn < 0);
  else { if (!open) fan(poly, w0, sgn < 0); fan(top, w1, sgn > 0); }
  return out;
}
const circle = (cx, cy, r, n = 24) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]);
const square = (cx, cy, r) => [[cx - r, cy - r], [cx + r, cy - r], [cx + r, cy + r], [cx - r, cy + r]];
// Is a point inside the closed mesh (a ray along +axis crosses it an odd number of times)?
function inside(t, ax, p) {
  const u = (ax + 1) % 3, v = (ax + 2) % 3;
  let n = 0;
  for (let i = 0; i < t.length; i += 9) {
    const x0 = t[i + u], y0 = t[i + v], x1 = t[i + 3 + u], y1 = t[i + 3 + v], x2 = t[i + 6 + u], y2 = t[i + 6 + v];
    const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (!d) continue;
    const a = ((y1 - y2) * (p[u] - x2) + (x2 - x1) * (p[v] - y2)) / d, b = ((y2 - y0) * (p[u] - x2) + (x0 - x2) * (p[v] - y2)) / d, c = 1 - a - b;
    if (a < 0 || b < 0 || c < 0) continue;
    if (a * t[i + ax] + b * t[i + 3 + ax] + c * t[i + 6 + ax] > p[ax]) n++;
  }
  return n % 2 === 1;
}
// Where the pins go on one section: far from every edge, spread apart.
function pinSpots(rs, R, want) {
  const loops = rs.flatMap(r => [r.outer, ...r.holes]), xs = loops.flat();
  if (!xs.length) return [];
  const x0 = Math.min(...xs.map(p => p[0])), x1 = Math.max(...xs.map(p => p[0])), y0 = Math.min(...xs.map(p => p[1])), y1 = Math.max(...xs.map(p => p[1]));
  const area = sectionArea(rs), n = want === 'a' ? (area < 300 ? 1 : area < 1500 ? 2 : area < 4000 ? 3 : 4) : +want;
  const step = Math.max(1, Math.sqrt((x1 - x0) * (y1 - y0)) / 30), segDist = ([px, py]) => {
    let m = Infinity;
    for (const l of loops) for (let i = 0; i < l.length; i++) {
      const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
      const k = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0;
      m = Math.min(m, Math.hypot(px - ax - k * dx, py - ay - k * dy));
    }
    return m;
  };
  const cand = [];
  for (let x = x0 + step / 2; x < x1; x += step) for (let y = y0 + step / 2; y < y1; y += step) {
    const p = [x, y];
    if (loops.reduce((c, l) => c + (inPoly(l, p) ? 1 : 0), 0) % 2 === 0) continue;
    const d = segDist(p);
    if (d >= R + 1.5) cand.push({ p, d });
  }
  if (!cand.length) return [];
  cand.sort((a, b) => b.d - a.d);
  const pick = [cand[0].p];
  while (pick.length < n) {
    let best = null, bd = 0;
    for (const c of cand) { const m = Math.min(...pick.map(q => Math.hypot(q[0] - c.p[0], q[1] - c.p[1]))); if (m > bd) { bd = m; best = c.p; } }
    if (!best || bd < 2 * R + 3) break;
    pick.push(best);
  }
  return pick;
}

// Cuts one piece in two; caps the cut faces and adds the pins and their holes.
function cutPiece(piece, ax, pos, pin) {
  pos = offVerts(piece.t, ax, pos);
  const lo = [], hi = [];
  const loops = chain(sectionSegments(piece.t, ax, pos, lo, hi));
  if (!loops.length) return null;
  const rs = regions(loops), loCap = [], hiCap = [], extra = { lo: [], hi: [] }, dowels = [];
  const u = (ax + 1) % 3, v = (ax + 2) % 3;
  for (const r of rs) { r.hLo = []; r.hHi = []; }
  if (pin.kind !== 'none') {
    const R = { s: 1.75, m: 2.5, l: 3.5 }[pin.size], Ld = { s: 4, m: 6, l: 8 }[pin.size], clr = { p: 0.1, s: 0.2, l: 0.3 }[pin.fit];
    for (const r of rs) {
      for (const [x, y] of pinSpots([r], R + clr, pin.count)) {
        const shape = pin.kind === 'square' ? square : circle, poly = shape(x, y, R), holePoly = shape(x, y, R + clr);
        const at = (w, dx = 0, dy = 0) => { const p = [0, 0, 0]; p[u] = x + dx; p[v] = y + dy; p[ax] = w; return p; };
        const e = R + clr + 0.8, deepOK = dir => [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]].every(([dx, dy]) => inside(piece.t, ax, at(pos + dir * (Ld + 1), dx, dy)));
        if (pin.kind === 'dowel') {
          const half = Ld / 2 + 0.4;
          if (!deepOK(1) || !deepOK(-1)) continue;
          r.hHi.push(holePoly); extra.hi.push(...prism(holePoly, ax, pos, pos + half, { hole: true }));
          r.hLo.push(holePoly); extra.lo.push(...prism(holePoly, ax, pos, pos - half, { hole: true }));
          dowels.push(prism(circle(0, 0, R), 2, 0, Ld));
          continue;
        }
        // the pin stands on the lower piece and enters the upper one (or the reverse); the cap opens under
        // the pin so the pin and its piece make one closed surface
        const into = pin.flip ? -1 : 1;
        if (!deepOK(into)) continue;
        const male = prism(poly, ax, pos, pos + into * Ld, { tip: pin.kind === 'tapered' ? 0.7 : 1, open: true });
        const hole = prism(holePoly, ax, pos, pos + into * (Ld + 0.4), { hole: true });
        if (into > 0) { extra.lo.push(...male); r.hLo.push(poly); extra.hi.push(...hole); r.hHi.push(holePoly); }
        else { extra.hi.push(...male); r.hHi.push(poly); extra.lo.push(...hole); r.hLo.push(holePoly); }
      }
    }
  }
  for (const r of rs) {
    loCap.push(...capTris({ outer: r.outer, holes: [...r.holes, ...r.hLo] }, ax, pos, true));
    hiCap.push(...capTris({ outer: r.outer, holes: [...r.holes, ...r.hHi] }, ax, pos, false));
  }
  const join = (parts, cap, ex) => { const n = parts.reduce((s, p) => s + p.length, 0) + cap.length + ex.length, out = new Float32Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } out.set(cap, o); out.set(ex, o + cap.length); return out; };
  return { lo: { t: join(lo, loCap, extra.lo) }, hi: { t: join(hi, hiCap, extra.hi) }, dowels, area: sectionArea(rs) };
}
// A piece that came apart (two arcs of a ring, say) becomes one part per connected body.
function bodies(t) {
  const n = t.length / 9, parent = Int32Array.from({ length: n }, (_, i) => i), seen = new Map();
  const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const o = i * 9 + k * 3, key = `${Math.round(t[o] * 1e3)},${Math.round(t[o + 1] * 1e3)},${Math.round(t[o + 2] * 1e3)}`, j = seen.get(key);
    if (j === undefined) seen.set(key, i); else parent[find(i)] = find(j);
  }
  const groups = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
  if (groups.size === 1) return [{ t }];
  const parts = [...groups.values()].map(ids => { const out = new Float32Array(ids.length * 9); ids.forEach((i, k) => out.set(t.subarray(i * 9, i * 9 + 9), k * 9)); return { t: out }; });
  if (parts.length > 60) return parts;
  // a surface inside another body (the inner wall of a hollow model) stays with that body
  const host = parts.map((p, i) => parts.findIndex((q, j) => j !== i && q.t.length > p.t.length && inside(q.t, 2, [p.t[0], p.t[1], p.t[2]])));
  const merged = parts.map((p, i) => (host[i] >= 0 ? null : [p.t]));
  parts.forEach((p, i) => { let h = host[i]; for (let g = 0; g < 60 && h >= 0 && host[h] >= 0; g++) h = host[h]; if (h >= 0 && merged[h]) merged[h].push(p.t); });
  return merged.filter(Boolean).map(list => { const out = new Float32Array(list.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of list) { out.set(x, o); o += x.length; } return { t: out }; });
}
// Where to cut along one axis so every piece fits `room`; «best» moves each cut to the smallest section nearby.
function cutPlan(t, ax, room, mode, best) {
  const b = boxOf(t), lo = b.lo[ax], hi = b.hi[ax], size = hi - lo;
  if (size <= room) return [];
  const n = Math.ceil(size / room), at = mode === 'fill' ? Array.from({ length: n - 1 }, (_, i) => lo + room * (i + 1)) : Array.from({ length: n - 1 }, (_, i) => lo + size * (i + 1) / n);
  if (!best) return at;
  const out = [];
  let prev = lo;
  at.forEach((p, i) => {
    const next = at[i + 1] ?? hi, span = (size / n) * 0.15;
    let bp = p, ba = Infinity;
    for (const k of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5]) {            // nearest the even place first
      const q = p + span * k / 5;
      if (q - prev > room || q - prev < 5 || (i === at.length - 1 && hi - q > room) || next - q < 5) continue;
      const a = sectionArea(regions(chain(sectionSegments(t, ax, q))));
      if (a > 0 && a < ba * 0.97) { ba = a; bp = q; }                  // only for a clearly smaller section
    }
    out.push(bp); prev = bp;
  });
  return out;
}

// a hand cut: the plane n·p = d (n a unit vector, in the model's own millimetres)
function turnTris(t, q) {
  const v = new THREE.Vector3(), out = new Float32Array(t.length);
  for (let i = 0; i < t.length; i += 3) { v.set(t[i], t[i + 1], t[i + 2]).applyQuaternion(q); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; }
  return out;
}
function cutPlane(piece, n, d, pin) {
  const N = new THREE.Vector3(...n).normalize(), q = new THREE.Quaternion().setFromUnitVectors(N, new THREE.Vector3(0, 0, 1)), back = q.clone().invert();
  const t = turnTris(piece.t, q), b = boxOf(t);
  if (!(b.lo[2] < d - 0.01 && b.hi[2] > d + 0.01)) return null;
  const r = cutPiece({ t }, 2, d, pin);
  return r && { lo: { t: turnTris(r.lo.t, back) }, hi: { t: turnTris(r.hi.t, back) }, dowels: r.dowels, area: r.area };
}

const PALETTE = [0xffe066, 0x4dabf7, 0x63e6be, 0xff8787, 0xda77f2, 0x69db7c, 0xffa94d, 0x74c0fc, 0xf783ac, 0xa9e34b];
const numberSprite = n => {
  const c = el('canvas', { width: 64, height: 64 }), g = c.getContext('2d');
  g.fillStyle = '#e03131'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
  g.fillStyle = '#fff'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.renderOrder = 9; return s;
};

function openSplitter(app) {
  const bed = app.currentBed();
  // the printer: the one chosen at the top, listed by maker; picking another here changes the one at the top too
  const prSel = el('select', { id: 'spPrinter' });
  for (const m of new Set(PRINTERS.map(p => p.maker))) {
    const g = el('optgroup'); g.label = m === 'Other' ? L('أخرى (مقاس السرير)', 'Other (bed size)') : m;
    g.append(...PRINTERS.filter(p => p.maker === m).map(p => new Option(p.name, p.name)));
    prSel.append(g);
  }
  prSel.append(new Option(L('مقاس مخصص (اكتبه تحت)', 'Custom size (type it below)'), 'custom'));
  prSel.value = app.printerName();
  const { view, side } = openWindow(L('تقسيم المجسم', 'Split a model'),
    L('قسّم المجسم الكبير على مقاس سرير طابعتك، مع دبابيس تثبيت، وحمّل القطع جاهزة', 'Split a big model to fit your printer bed, with locating pins, and download the parts ready to print'));
  const status = el('p', { className: 'tmsg', role: 'status' });
  side.append(...tabbed('sp', [
    ui.sec(L('المجسم الكبير', 'The big model'),
      ui.file('spFile', L('ارفع تصميمك (STL أو OBJ)', 'Upload your design (STL or OBJ)'), '.stl,.obj'),
      ui.sel('spTurn', L('اتجاه المجسم', 'Orientation'), [['z', L('كما هو', 'As it is')], ['x', L('لفّه للأمام 90°', 'Turn forward 90°')], ['y', L('لفّه للجنب 90°', 'Turn sideways 90°')], ['f', L('اقلبه رأساً على عقب', 'Upside down')]]),
      ui.rng('spScale', L('تكبير / تصغير المجسم (٪)', 'Scale (%)'), 5, 1000, 100, '', 5)),
    ui.sec(L('طابعتك', 'Your printer'),
      el('label', { className: 'trow' }, el('span', { textContent: L('الطابعة', 'Printer') }), prSel),
      el('p', { className: 'tnote', id: 'spBedNote' }),
      el('div', { className: 'tnums' }, ui.num('spBx', L('العرض X', 'Width X'), bed[0]), ui.num('spBy', L('العمق Y', 'Depth Y'), bed[1]), ui.num('spBz', L('الارتفاع Z', 'Height Z'), bed[2]))),
    ui.sec(L('القطع', 'Cuts'),
      ui.chk('spAuto', L('قسّم تلقائياً على حسب سرير الطابعة', 'Split automatically to the printer bed'), true),
      ui.chk('spBest', L('أفضل مكان للقطع (يزحزح القطع لأقل مقطع)', 'Best place to cut (moves each cut to the smallest section)'), true),
      ui.chk('spNums', L('أرقام على القطع', 'Numbers on the parts'), true),
      ui.chk('spGuide', L('أظهر مستوى القطع اليدوي (اسحب الكرة البرتقالية)', 'Show the hand cut planes (drag the orange ball)'), true),
      ui.sel('spMode', L('طريقة التقسيم التلقائي', 'Automatic split'), [['even', L('متساوي (قطع متقاربة الحجم)', 'Even (pieces of similar size)')], ['fill', L('تعبئة السرير (قطع كبيرة + باقي صغير)', 'Fill the bed (big pieces + a small rest)')]]),
      ui.chk('spX', L('قسّم على المحور X', 'Split along X'), true), ui.chk('spY', L('قسّم على المحور Y', 'Split along Y'), true), ui.chk('spZ', L('قسّم على المحور Z (الارتفاع)', 'Split along Z (height)'), true),
      el('div', { className: 'tcutbar' }, ui.btn('spDraw', L('✏ ارسم خط قطع على المجسم', '✏ Draw a cut line on the model')), ui.btn('spClr', L('مسح القطع اليدوية', 'Clear the hand cuts'))),
      el('div', { id: 'spCuts', className: 'tcuts' })),
    ui.sec(L('وصلات التثبيت (دبابيس)', 'Locating pins'),
      ui.sel('spPin', L('شكل الدبوس', 'Pin shape'), [['round', L('دبوس دائري', 'Round pin')], ['square', L('دبوس مربع', 'Square pin')], ['tapered', L('دبوس مدبّب (مخروطي)', 'Tapered pin')], ['dowel', L('حفرتين + وصلة منفصلة (Dowel)', 'Two holes + a separate dowel')], ['none', L('بدون وصلات', 'No pins')]]),
      ui.sel('spCount', L('عدد الوصلات لكل سطح قطع', 'Pins per cut face'), [['a', L('تلقائي حسب المساحة', 'Automatic, by area')], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']]),
      ui.chk('spFlip', L('اعكس جهة الدبوس (الدبوس في الجزء الثاني)', 'Pins on the other part'), false),
      ui.sel('spSize', L('حجم الدبوس', 'Pin size'), [['s', L('صغير', 'Small')], ['m', L('وسط', 'Medium')], ['l', L('كبير', 'Large')]], 'm'),
      ui.sel('spFit', L('الضبط (الخلوص)', 'Fit (clearance)'), [['p', L('دقيق 0.1 مم', 'Tight 0.1 mm')], ['s', L('عادي 0.2 مم', 'Normal 0.2 mm')], ['l', L('مريح 0.3 مم', 'Loose 0.3 mm')]], 's')),
    ui.sec(L('العرض والتصدير', 'View and export'),
      ui.btn('spBoom', L('💥 فرّق / جمّع القطع (حركة)', '💥 Spread / gather the parts')),
      ui.sel('spShow', L('عرض القطع', 'Show the parts'), [['asis', L('مجمّعة (مع تفكيك)', 'Assembled (spread out)')], ['print', L('جاهزة للطباعة على لوحات', 'Laid out for printing')]]),
      ui.rng('spGap', L('التفكيك (٪)', 'Spread (%)'), 0, 100, 25),
      ui.btn('spZip', L('⬇ حمّل كل القطع (ZIP)', '⬇ Download all parts (ZIP)'), 'btn-p'))]),
    status);
  const V = makeViewer(view);
  dlg.onShut = () => V.dispose();
  const empty = el('p', { className: 'tempty', textContent: L('ارفع ملف STL أو OBJ، وتطلع القطع هنا مرقّمة', 'Upload an STL or OBJ file; the numbered parts show here') });
  view.append(empty);
  let src = null, parts = [], dowels = [], group = null, spread = 0, anim = 0, cuts = [];
  const PINS = [['', L('وصلة كالعامة', 'As the general pins')], ['round', L('دائري', 'Round')], ['square', L('مربع', 'Square')], ['tapered', L('مدبّب', 'Tapered')], ['dowel', 'Dowel'], ['none', L('بدون', 'None')]];
  function listCuts() {
    const box = $d('spCuts');
    if (!cuts.length) { box.replaceChildren(el('p', { className: 'tnote', textContent: L('ما فيه قطع يدوية.', 'No hand cuts.') })); return; }
    box.replaceChildren(...cuts.map((c, i) => {
      const num = el('input', { type: 'number', step: 1, value: c.d.toFixed(1), title: L('موضع القطع (مم)', 'Cut position (mm)') });
      num.setAttribute('aria-label', L(`موضع القطع اليدوي ${i + 1} (مم)`, `Hand cut ${i + 1} position (mm)`));
      num.addEventListener('change', () => { if (Number.isFinite(+num.value)) { c.d = +num.value; later(); } });
      const ps = el('select', {}); ps.append(...PINS.map(([v, t]) => new Option(t, v))); ps.value = c.pin || '';
      ps.setAttribute('aria-label', L(`وصلات القطع اليدوي ${i + 1}`, `Hand cut ${i + 1} pins`));
      ps.addEventListener('change', () => { c.pin = ps.value; later(); });
      const del = el('button', { type: 'button', className: 'btn-s', textContent: L('× احذف', '× Delete') });
      del.addEventListener('click', () => { cuts.splice(i, 1); listCuts(); later(); });
      return el('div', { className: 'tcut' }, el('span', { textContent: L(`قطع يدوي ${i + 1}`, `Hand cut ${i + 1}`) }), num, ps, del);
    }));
  }
  listCuts();

  const say = s => { status.textContent = s; };
  function compute(reframe) {
    if (!src) return;
    say(L('جاري التقسيم…', 'Splitting…'));
    const t0 = place(src, val('spTurn'), +val('spScale') / 100);
    const bedV = [+val('spBx'), +val('spBy'), +val('spBz')].map(x => Math.max(20, x) - 4);   // 2 mm clear each side
    const pin = { kind: val('spPin'), count: val('spCount'), flip: on('spFlip'), size: val('spSize'), fit: val('spFit') };
    let pieces = [{ t: t0 }];
    dowels = [];
    const cutAll = (ax, ps) => {
      for (const pos of ps) {
        const next = [];
        for (const p of pieces) {
          const b = boxOf(p.t);
          const r = b.lo[ax] < pos - 0.01 && b.hi[ax] > pos + 0.01 ? cutPiece(p, ax, pos, pin) : null;
          if (r) { next.push(r.lo, r.hi); dowels.push(...r.dowels); } else next.push(p);
        }
        pieces = next;
      }
    };
    for (const c of cuts) {                         // the hand cuts first, each with its own pins if it has them
      const pc = c.pin ? { ...pin, kind: c.pin } : pin, next = [];
      for (const p of pieces) { const r = cutPlane(p, c.n, c.d, pc); if (r) { next.push(r.lo, r.hi); dowels.push(...r.dowels); } else next.push(p); }
      pieces = next;
    }
    if (on('spAuto')) for (const ax of [2, 0, 1]) if (on(['spX', 'spY', 'spZ'][ax])) cutAll(ax, cutPlan(t0, ax, bedV[ax], val('spMode'), on('spBest')));
    parts = pieces.filter(p => p.t.length).flatMap(p => bodies(p.t));
    const b = boxOf(t0), sz = b.hi.map((h, i) => h - b.lo[i]);
    const tooBig = parts.filter(p => { const q = boxOf(p.t); return q.hi.some((h, i) => h - q.lo[i] > bedV[i] + 4.01); }).length;
    say(L(`المجسم ${sz.map(x => x.toFixed(0)).join(' × ')} مم · عدد القطع: ${parts.length}${dowels.length ? ` · الوصلات المنفصلة: ${dowels.length}` : ''}${tooBig ? ` · قطع أكبر من السرير: ${tooBig}` : ''}`,
      `Model ${sz.map(x => x.toFixed(0)).join(' × ')} mm · ${parts.length} parts${dowels.length ? ` + ${dowels.length} dowels` : ''}${tooBig ? ` · ${tooBig} still bigger than the bed` : ''}`));
    show(reframe === true);
  }
  function show(reframe) {
    if (group) { V.scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
    group = new THREE.Group(); V.scene.add(group);
    if (!parts.length) { V.touch(); return; }
    const all = boxOf(place(src, val('spTurn'), +val('spScale') / 100)), mid = all.lo.map((l, i) => (l + all.hi[i]) / 2);
    const printView = val('spShow') === 'print', g = spread * +val('spGap') / 100;
    let px = 0, py = 0, rowH = 0;
    const rowW = Math.max(+val('spBx'), 150) * 2.5;
    parts.forEach((p, i) => {
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.t, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: PALETTE[i % PALETTE.length], roughness: 0.6, side: THREE.DoubleSide, flatShading: true }));
      const b = boxOf(p.t), c = b.lo.map((l, k) => (l + b.hi[k]) / 2), w = b.hi[0] - b.lo[0], d = b.hi[1] - b.lo[1];
      if (printView) {
        if (px + w > rowW && px > 0) { px = 0; py += rowH + 10; rowH = 0; }
        m.position.set(px - b.lo[0], py - b.lo[1], -b.lo[2]); px += w + 10; rowH = Math.max(rowH, d);
      } else m.position.set((c[0] - mid[0]) * g, (c[1] - mid[1]) * g, (c[2] - all.lo[2]) * g);
      group.add(m);
      if (on('spNums')) { const s = numberSprite(i + 1), r = Math.max(6, Math.hypot(w, d) * 0.08); s.scale.set(r, r, 1); s.position.set(c[0] + m.position.x, c[1] + m.position.y, b.hi[2] + m.position.z + r * 0.6); group.add(s); }
    });
    if (on('spGuide') && !printView) {
      const S = Math.max(...all.hi.map((h, i) => h - all.lo[i])) * 1.3, ctr = new THREE.Vector3(...mid);
      cuts.forEach((c, i) => {
        const n = new THREE.Vector3(...c.n).normalize(), at = ctr.clone().addScaledVector(n, c.d - n.dot(ctr));
        const pl = new THREE.Group(); pl.position.copy(at); pl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        pl.add(new THREE.Mesh(new THREE.PlaneGeometry(S, S), new THREE.MeshBasicMaterial({ color: 0xe0482b, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })));
        const ball = new THREE.Mesh(new THREE.SphereGeometry(Math.max(3, S * 0.025), 20, 14), new THREE.MeshBasicMaterial({ color: 0xff8a1f, depthTest: false }));
        ball.renderOrder = 30;                            // seen and grabbed even inside the model
        ball.userData.cut = i; pl.add(ball); group.add(pl);
      });
    }
    const bx = +val('spBx'), by = +val('spBy'), grid = new THREE.GridHelper(Math.max(bx, by), 16, 0x2f6f63, 0x1d3a36);
    const gc = new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3());
    grid.rotation.x = Math.PI / 2; grid.position.set(printView ? gc.x : 0, printView ? gc.y : 0, -0.2); group.add(grid);
    if (reframe) V.frame(new THREE.Box3().setFromObject(group));
    V.touch();
  }
  $d('spFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    say(L('جاري قراءة الملف…', 'Reading the file…'));
    try { src = await readModel(f); empty.remove(); spread = 1; compute(true); }
    catch (err) { say(L('ما قدرنا نقرأ الملف: ', 'Could not read the file: ') + err.message); }
  });
  let tm = 0;
  const later = e => { clearTimeout(tm); const re = ['spTurn', 'spScale'].includes(e?.target?.id); tm = setTimeout(() => compute(re), 250); };
  ['spTurn', 'spScale', 'spBx', 'spBy', 'spBz', 'spAuto', 'spBest', 'spMode', 'spX', 'spY', 'spZ', 'spPin', 'spCount', 'spFlip', 'spSize', 'spFit'].forEach(id => $d(id).addEventListener('change', later));
  ['spShow', 'spNums', 'spGap', 'spGuide'].forEach(id => $d(id).addEventListener('input', () => show(id === 'spShow')));
  // ---- the printer: a listed one fills the bed size; typing another size makes it a custom size for this tool only ----
  const bedIds = ['spBx', 'spBy', 'spBz'];
  const bedNote = () => { $d('spBedNote').textContent = val('spPrinter') === 'custom'
    ? L('مقاس مخصص لهذه الأداة فقط، وطابعة الموقع ما تتغير.', 'A custom size for this tool only; the site\'s printer stays as it is.')
    : L('اختيارك هنا يغيّر الطابعة في أعلى الموقع أيضاً.', 'Picking here changes the printer at the top of the site too.'); };
  bedNote();
  $d('spPrinter').addEventListener('change', () => {
    const p = PRINTERS.find(x => x.name === val('spPrinter'));
    if (p) { bedIds.forEach((id, i) => { $d(id).value = p.bed[i]; }); app.setPrinter(p.name); later(); }
    bedNote();
  });
  bedIds.forEach(id => $d(id).addEventListener('input', () => {
    const p = PRINTERS.find(x => x.name === val('spPrinter'));
    if (p && p.bed.some((v, i) => +val(bedIds[i]) !== v)) { $d('spPrinter').value = 'custom'; bedNote(); }
  }));
  // ---- drag a line across the model; the cut is the plane through that line, facing you ----
  const cv = V.renderer.domElement, ray = new THREE.Raycaster();
  const rayAt = e => { const r = cv.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), V.camera); return ray.ray.clone(); };
  let drawing = false, a = null, line = null, drag = null;
  const stopDraw = () => { drawing = false; a = null; cv.classList.remove('tdraw'); line?.remove(); line = null; V.controls.enabled = true; };
  $d('spDraw').addEventListener('click', () => {
    if (!src) { say(L('ارفع مجسم أول', 'Upload a model first')); return; }
    // the cut is drawn on the model as it is: gathered, not laid out for printing
    $d('spShow').value = 'asis'; spread = 0; show(false);
    drawing = true; cv.classList.add('tdraw'); V.controls.enabled = false;
    say(L('اسحب خطاً عبر المجسم (Esc للإلغاء)', 'Drag a line across the model (Esc to cancel)'));
  });
  $d('spClr').addEventListener('click', () => { cuts = []; listCuts(); later(); });
  cv.addEventListener('pointerdown', e => {
    if (e.button) return;
    if (drawing) {
      a = e; cv.setPointerCapture(e.pointerId);
      line = el('div', { className: 'tcutline' }); view.append(line);
      return;
    }
    if (!group || !on('spGuide')) return;
    const balls = []; group.traverse(o => { if (o.userData.cut !== undefined) balls.push(o); });
    if (!balls.length) return;
    ray.ray.copy(rayAt(e)); const hit = ray.intersectObjects(balls, false)[0];
    if (!hit) return;
    const c = cuts[hit.object.userData.cut];
    drag = { c, n: new THREE.Vector3(...c.n).normalize(), p0: hit.object.getWorldPosition(new THREE.Vector3()), d0: c.d };
    V.controls.enabled = false; cv.setPointerCapture(e.pointerId); e.stopPropagation();
  }, true);
  // where along the ball's line (through p0 along n) the pointer's ray passes closest
  const alongN = (r, p0, n) => { const w = p0.clone().sub(r.origin), b = n.dot(r.direction), dd = 1 - b * b; if (dd < 1e-6) return null; return (b * w.dot(r.direction) - w.dot(n)) / dd; };
  cv.addEventListener('pointermove', e => {
    if (drawing && a && line) {
      const r = view.getBoundingClientRect(), x1 = a.clientX - r.left, y1 = a.clientY - r.top, x2 = e.clientX - r.left, y2 = e.clientY - r.top;
      Object.assign(line.style, { left: `${x1}px`, top: `${y1}px`, width: `${Math.hypot(x2 - x1, y2 - y1)}px`, transform: `rotate(${Math.atan2(y2 - y1, x2 - x1)}rad)` });
    } else if (drag) {
      const t = alongN(rayAt(e), drag.p0, drag.n);
      if (t !== null) { drag.c.d = drag.d0 + t; show(false); listCuts(); }
    }
  });
  cv.addEventListener('pointerup', e => {
    if (drag) { drag = null; V.controls.enabled = true; later(); return; }
    if (!drawing || !a) return;
    const r1 = rayAt(a), r2 = rayAt(e), len = Math.hypot(e.clientX - a.clientX, e.clientY - a.clientY); stopDraw();
    if (len < 8) { say(L('الخط قصير — اسحب خطاً أطول عبر المجسم', 'Too short — drag a longer line across the model')); return; }
    const n = r1.direction.clone().cross(r2.direction).normalize();
    if (!(n.lengthSq() > 0.5)) return;
    cuts.push({ n: n.toArray(), d: n.dot(r1.origin), pin: '' }); listCuts(); compute();
  });
  dlg.addEventListener('keydown', e => { if (e.key === 'Escape' && drawing) { e.preventDefault(); stopDraw(); say(''); } });
  $d('spBoom').addEventListener('click', () => {
    const from = spread, to = spread > 0.5 ? 0 : 1, t0 = performance.now();
    cancelAnimationFrame(anim);
    const step = now => { const k = Math.min(1, (now - t0) / 600); spread = from + (to - from) * (1 - (1 - k) ** 3); show(false); if (k < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  });
  $d('spZip').addEventListener('click', () => {
    if (!parts.length) { say(L('ارفع مجسم أول', 'Upload a model first')); return; }
    const ex = new STLExporter(), files = {}, pad = n => String(n).padStart(2, '0');
    // each part is a copy (arr.slice()): centring it for the file must not move the part on screen
    const stl = arr => { const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(arr.slice(), 3))); const b = boxOf(arr); m.geometry.translate(-(b.lo[0] + b.hi[0]) / 2, -(b.lo[1] + b.hi[1]) / 2, -b.lo[2]); return new Uint8Array(ex.parse(m, { binary: true }).buffer); };
    parts.forEach((p, i) => { files[`part_${pad(i + 1)}.stl`] = stl(p.t); });
    dowels.forEach((d, i) => { files[`dowel_${pad(i + 1)}.stl`] = stl(new Float32Array(d)); });
    app.saveBlob(new Blob([zipSync(files)], { type: 'application/zip' }), 'split-parts.zip');
  });
}

// =====================================================================================
//  «تايم لابس الطباعة»
// =====================================================================================
function parseGcode(text) {
  const segs = [], colors = [];
  let x = 0, y = 0, z = 0, e = 0, absXYZ = true, absE = true, tool = 0, outer = false, layer = -1, lastZ = -Infinity, width = 0.45, lh = 0.2;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line[0] === ';') {
      const m = line.match(/^;\s*TYPE\s*:\s*(.+)/i) || line.match(/^;\s*FEATURE\s*:\s*(.+)/i);
      if (m) outer = /outer|external|wall-outer/i.test(m[1]) && !/inner/i.test(m[1]);
      const w = line.match(/^;\s*WIDTH\s*:\s*([\d.]+)/i); if (w) width = +w[1] || width;
      const c = line.match(/^;\s*(filament_colou?r|extruder_colou?r)\s*=\s*(.+)/i);
      if (c && !colors.length) colors.push(...c[2].split(/[;,]/).map(s => s.trim()).filter(s => /^#?[0-9a-f]{6}$/i.test(s)).map(s => (s[0] === '#' ? s : '#' + s)));
      continue;
    }
    const code = line.split(';')[0].trim(), cmd = code.split(/\s+/)[0].toUpperCase();
    if (/^T\d+$/.test(cmd)) { tool = +cmd.slice(1); continue; }
    if (cmd === 'G90') { absXYZ = true; continue; } if (cmd === 'G91') { absXYZ = false; continue; }
    if (cmd === 'M82') { absE = true; continue; } if (cmd === 'M83') { absE = false; continue; }
    const arg = k => { const m = code.match(new RegExp('\\b' + k + '(-?[\\d.]+)', 'i')); return m ? +m[1] : null; };
    if (cmd === 'G92') { const ne = arg('E'); if (ne !== null) e = ne; continue; }
    if (cmd !== 'G0' && cmd !== 'G1' && cmd !== 'G2' && cmd !== 'G3') continue;
    const nx = arg('X'), ny = arg('Y'), nz = arg('Z'), ne = arg('E');
    const X = nx === null ? x : absXYZ ? nx : x + nx, Y = ny === null ? y : absXYZ ? ny : y + ny, Z = nz === null ? z : absXYZ ? nz : z + nz;
    const de = ne === null ? 0 : absE ? ne - e : ne;
    if (ne !== null) e = absE ? ne : e + ne;
    if (de > 1e-5 && (X !== x || Y !== y)) {
      if (Z > lastZ + 1e-4) { if (lastZ > -Infinity) lh = Math.min(1, Math.max(0.05, Z - lastZ)); layer++; lastZ = Z; }
      segs.push({ x0: x, y0: y, x1: X, y1: Y, z: Z, layer, tool, outer, w: width, h: lh });
    }
    x = X; y = Y; z = Z;
  }
  return { segs, colors, layers: layer + 1 };
}
// Joins runs of very short moves so big files stay light (keeps the corners that matter).
function thin(segs, maxN) {
  let tol = 0.2, out = segs;
  while (out.length > maxN && tol < 5) {
    out = [];
    let cur = null;
    for (const s of segs) {
      if (cur && cur.layer === s.layer && cur.tool === s.tool && cur.outer === s.outer && cur.x1 === s.x0 && cur.y1 === s.y0 && Math.hypot(cur.x1 - cur.x0, cur.y1 - cur.y0) < tol) { cur.x1 = s.x1; cur.y1 = s.y1; continue; }
      cur = { ...s }; out.push(cur);
    }
    tol *= 2;
  }
  return out;
}
// One ribbon per move: top and two sides, the bead as wide and tall as the line.
function ribbons(segs, colorOf) {
  const n = segs.length, pos = new Float32Array(n * 8 * 3), col = new Uint8Array(n * 8 * 3), idx = new Uint32Array(n * 18);
  const F = [0, 1, 2, 0, 2, 3, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2];
  segs.forEach((s, i) => {
    const dx = s.x1 - s.x0, dy = s.y1 - s.y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * s.w / 2, ny = dx / l * s.w / 2, zt = s.z, zb = s.z - s.h;
    const V = [[s.x0 - nx, s.y0 - ny, zt], [s.x0 + nx, s.y0 + ny, zt], [s.x1 + nx, s.y1 + ny, zt], [s.x1 - nx, s.y1 - ny, zt], [s.x0 - nx, s.y0 - ny, zb], [s.x0 + nx, s.y0 + ny, zb], [s.x1 + nx, s.y1 + ny, zb], [s.x1 - nx, s.y1 - ny, zb]];
    const c = colorOf(s);
    V.forEach((p, k) => { pos.set(p, (i * 8 + k) * 3); col.set(c, (i * 8 + k) * 3); });
    F.forEach((f, k) => { idx[i * 18 + k] = i * 8 + f; });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
function bedTexture(kind) {
  const c = el('canvas', { width: 512, height: 512 }), g = c.getContext('2d');
  g.fillStyle = kind === 'smooth' ? '#2a2f33' : '#2d2a26'; g.fillRect(0, 0, 512, 512);
  if (kind === 'grain') for (let i = 0; i < 26000; i++) { const v = 30 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v + 12},${v + 8},${v})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1.4, 1.4); }
  if (kind === 'diamond') { g.strokeStyle = '#3d3a35'; g.lineWidth = 2; for (let k = -512; k < 1024; k += 24) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 512, 512); g.moveTo(k + 512, 0); g.lineTo(k, 512); g.stroke(); } }
  if (kind === 'smooth') { const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.1)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// «التصميم الحالي»: the design is sliced here, like a slicer would: per layer and part, the outline as the
// outer wall, then the fill (solid for the first and last layers of each part, sparse in between, ±45°)
function sliceDesign(parts, opt = {}) {
  const nd = opt.width ?? 0.45, tris = parts.map(p => { const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry; return g.getAttribute('position').array; });
  let z0 = Infinity, z1 = -Infinity;
  for (const t of tris) for (let i = 2; i < t.length; i += 3) { if (t[i] < z0) z0 = t[i]; if (t[i] > z1) z1 = t[i]; }
  if (!(z1 > z0)) return { segs: [], colors: [], layers: 0 };
  const h = Math.max(opt.layer ?? 0.2, (z1 - z0) / 400), NL = Math.max(1, Math.round((z1 - z0) / h)), segs = [];
  const colors = parts.map(p => p.color || '#22c37a');
  const per = tris.map(t => {
    const buckets = Array.from({ length: NL }, () => []);
    let lo = NL, hi = -1;
    for (let i = 0; i < t.length; i += 9) {
      const a = Math.min(t[i + 2], t[i + 5], t[i + 8]) - z0, b = Math.max(t[i + 2], t[i + 5], t[i + 8]) - z0;
      const L0 = Math.max(0, Math.ceil(a / h - 0.5)), L1 = Math.min(NL - 1, Math.floor(b / h - 0.5));
      for (let L = L0; L <= L1; L++) buckets[L].push(i);
      if (L0 <= L1) { lo = Math.min(lo, L0); hi = Math.max(hi, L1); }
    }
    return { t, buckets, lo, hi };
  });
  const fill = (sg, sp, ang, L, tool, z) => {
    const c = Math.cos(ang), s = Math.sin(ang), rot = (x, y) => [x * c + y * s, -x * s + y * c], un = (u, v) => [u * c - v * s, u * s + v * c];
    const R = sg.map(q => [...rot(q[0], q[1]), ...rot(q[2], q[3])]);
    let v0 = Infinity, v1 = -Infinity; for (const q of R) { v0 = Math.min(v0, q[1], q[3]); v1 = Math.max(v1, q[1], q[3]); }
    let k = 0;
    for (let v = Math.ceil(v0 / sp) * sp + sp / 2; v < v1; v += sp, k++) {
      const xs = [];
      for (const q of R) if ((q[1] > v) !== (q[3] > v)) xs.push(q[0] + (q[2] - q[0]) * (v - q[1]) / (q[3] - q[1]));
      xs.sort((a, b) => a - b);
      if (k % 2) xs.reverse();                            // back and forth, as the nozzle goes
      for (let j = 0; j + 1 < xs.length; j += 2) {
        if (Math.abs(xs[j + 1] - xs[j]) < nd) continue;
        const [x0, y0] = un(xs[j], v), [x1, y1] = un(xs[j + 1], v);
        segs.push({ x0, y0, x1, y1, z, layer: L, tool, outer: false, w: nd, h });
      }
    }
  };
  for (let L = 0; L < NL; L++) {
    const zc = z0 + (L + 0.5) * h + 1.37e-5, z = (L + 1) * h;          // off any vertex height
    per.forEach((pp, tool) => {
      if (!pp.buckets[L].length) return;
      const t = pp.t, sg = [];
      for (const i of pp.buckets[L]) {
        const d = [t[i + 2] - zc, t[i + 5] - zc, t[i + 8] - zc], q = [];
        for (let e = 0; e < 3; e++) {
          const a = e, b = (e + 1) % 3;
          if ((d[a] >= 0) !== (d[b] >= 0)) { const f = d[a] / (d[a] - d[b]); q.push(t[i + a * 3] + (t[i + b * 3] - t[i + a * 3]) * f, t[i + a * 3 + 1] + (t[i + b * 3 + 1] - t[i + a * 3 + 1]) * f); }
        }
        if (q.length === 4) sg.push(q);
      }
      if (!sg.length) return;
      for (const lp of chain(sg)) for (let j = 0; j < lp.length; j++) {
        const a = lp[j], b = lp[(j + 1) % lp.length];
        segs.push({ x0: a[0], y0: a[1], x1: b[0], y1: b[1], z, layer: L, tool, outer: true, w: nd, h });
      }
      const solid = L - pp.lo < 3 || pp.hi - L < 3;
      fill(sg, solid ? nd : 5, (L % 2 ? -1 : 1) * Math.PI / 4, L, tool, z);
    });
  }
  return { segs, colors, layers: NL };
}

// The frames come from the browser's own encoder (WebCodecs); this only packs them into an .mp4 file.
function mp4File(samples, avcC, W, H, fps) {
  const be32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], be16 = v => [(v >> 8) & 255, v & 255];
  const tag = t => [...t].map(c => c.charCodeAt(0));
  const box = (type, ...body) => {
    const parts = body.map(b => (b instanceof Uint8Array ? b : Uint8Array.from(b))), n = 8 + parts.reduce((a, b) => a + b.length, 0), o = new Uint8Array(n);
    o.set(be32(n), 0); o.set(tag(type), 4); let at = 8; for (const b of parts) { o.set(b, at); at += b.length; } return o;
  };
  const fbox = (type, ver, flags, ...body) => box(type, [ver, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...body);
  const unity = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(be32);
  const scale = fps * 1000, step = 1000, n = samples.length, dur = n * step, zeros = k => new Array(k).fill(0);
  const head = [
    box('ftyp', [...tag('isom'), ...be32(512), ...tag('isom'), ...tag('iso2'), ...tag('avc1'), ...tag('mp41')]),
  ];
  const moov = chunkAt => {
    const entry = [...zeros(6), ...be16(1), ...zeros(16), ...be16(W), ...be16(H), ...be32(0x480000), ...be32(0x480000), ...be32(0), ...be16(1), ...zeros(32), ...be16(0x18), ...be16(0xffff)];
    const keys = samples.flatMap((x, i) => (x.key ? [i + 1] : []));
    const sizes = new Uint8Array(12 + 4 * n); sizes.set(be32(0), 4); sizes.set(be32(n), 8); samples.forEach((x, i) => sizes.set(be32(x.data.length), 12 + 4 * i));
    const stbl = box('stbl',
      fbox('stsd', 0, 0, be32(1), box('avc1', entry, box('avcC', avcC))),
      fbox('stts', 0, 0, [...be32(1), ...be32(n), ...be32(step)]),
      fbox('stss', 0, 0, [...be32(keys.length), ...keys.flatMap(be32)]),
      fbox('stsc', 0, 0, [...be32(1), ...be32(1), ...be32(n), ...be32(1)]),
      box('stsz', sizes),
      fbox('stco', 0, 0, [...be32(1), ...be32(chunkAt)]));
    return box('moov',
      fbox('mvhd', 0, 0, [...be32(0), ...be32(0), ...be32(scale), ...be32(dur), ...be32(0x10000), ...be16(0x100), ...zeros(10), ...unity, ...zeros(24), ...be32(2)]),
      box('trak',
        fbox('tkhd', 0, 3, [...be32(0), ...be32(0), ...be32(1), ...be32(0), ...be32(dur), ...zeros(8), ...zeros(8), ...unity, ...be32(W << 16), ...be32(H << 16)]),
        box('mdia',
          fbox('mdhd', 0, 0, [...be32(0), ...be32(0), ...be32(scale), ...be32(dur), ...be16(0x55c4), ...be16(0)]),
          fbox('hdlr', 0, 0, [...be32(0), ...tag('vide'), ...zeros(12), ...tag('Video'), 0]),
          box('minf', fbox('vmhd', 0, 1, zeros(8)), box('dinf', fbox('dref', 0, 0, be32(1), fbox('url ', 0, 1))), stbl))));
  };
  const bytes = samples.reduce((a, x) => a + x.data.length, 0), size0 = head[0].length + moov(0).length;
  return new Blob([head[0], moov(size0 + 8), Uint8Array.from([...be32(8 + bytes), ...tag('mdat')]), ...samples.map(x => x.data)], { type: 'video/mp4' });
}

function openTimelapse(app, mode) {
  const { view, side } = openWindow(L('تايم لابس الطباعة', 'Print timelapse'),
    L('ارفع ملف الجي كود من السلايسر، وشوف المعاينة، وحمّل الفيديو جاهز للتيك توك والريلز', 'Upload the G-code from your slicer, watch the preview, and download a video ready for TikTok and Reels'));
  const status = el('p', { className: 'tmsg', role: 'status' });
  side.append(
    ui.sec(L('الملف', 'File'), ui.file('tlFile', L('اختر ملف الجي كود (.gcode أو .gcode.3mf)', 'Choose the G-code file (.gcode or .gcode.3mf)'), '.gcode,.gco,.g,.3mf'),
      ui.btn('tlCur', L('أو استخدم التصميم الحالي', 'Or use the current design'))),
    ui.sec(L('الطباعة', 'Printing'),
      ui.rng('tlSpw', L('سرعة الجدار الخارجي', 'Outer wall speed'), 10, 600, 50, L(' مم/ث', ' mm/s'), 10),
      ui.rng('tlSpd', L('سرعة التعبئة من الداخل', 'Infill speed'), 20, 600, 200, L(' مم/ث', ' mm/s'), 10),
      ui.rng('tlRest', L('مدة طباعة باقي الطبقات (مسرّعة)', 'Time for the remaining layers (sped up)'), 2, 90, 20, L(' ث', ' s')),
      ui.sel('tlCm', L('ألوان الخيط', 'Filament colours'), [['model', L('ألوان الملف الأصلية', 'The colours in the file')], ['one', L('لون واحد أختاره', 'One colour I pick')]]),
      el('label', { className: 'trow' }, el('span', { textContent: L('اللون', 'Colour') }), el('input', { id: 'tlCol', type: 'color', value: '#0f9a48' }))),
    ui.sec(L('الكاميرا', 'Camera'),
      ui.sel('tlCam', L('الحركة', 'Movement'), [['follow', L('تقريب على النوزل ثم تبعد', 'Close on the nozzle, then pull back')], ['still', L('على المجسم كامل مع تتبع خفيف', 'The whole model, following lightly')], ['fixed', L('ثابتة', 'Fixed')], ['l2r', L('من اليسار لليمين', 'Left to right')], ['r2l', L('من اليمين لليسار', 'Right to left')]]),
      ui.rng('tlAz', L('زاوية الكاميرا حول المجسم', 'Camera angle round the model'), -180, 180, 30, '°'),
      ui.rng('tlMz', L('قرب الكاميرا من النوزل في البداية', 'Camera distance from the nozzle at the start'), 25, 250, 75, L(' مم', ' mm')),
      ui.rng('tlElm', L('ارتفاع الكاميرا في البداية', 'Camera height at the start'), 3, 80, 12, '°'),
      ui.rng('tlPb', L('تبدأ تبعد بعد', 'Starts pulling back after'), 0, 6, 1.5, L(' طبقة', ' layers'), 0.1),
      ui.rng('tlPd', L('مدة الابتعاد (0 = تلقائي)', 'Pull-back time (0 = automatic)'), 0, 60, 0, L(' ث', ' s')),
      ui.rng('tlZm', L('تقريب اللقطة البعيدة', 'Wide shot zoom'), 50, 200, 125, '%'),
      ui.rng('tlEl', L('ارتفاع اللقطة البعيدة', 'Wide shot height'), 5, 85, 30, '°'),
      ui.rng('tlRo', L('الدوران خلال الفيديو', 'Turn during the video'), 0, 360, 10, '°'),
      ui.sel('tlRd', L('اتجاه الدوران', 'Turn direction'), [['1', L('مع عقارب الساعة', 'Clockwise')], ['-1', L('عكس عقارب الساعة', 'Anticlockwise')]]),
      ui.rng('tlFo', L('تتبع النوزل (للحركة الثابتة)', 'Follow the nozzle (still camera)'), 0, 100, 15, '%')),
    ui.sec(L('التغبيش (عمق الصورة)', 'Blur (depth of field)'),
      ui.rng('tlBs', L('قوة التغبيش', 'Blur strength'), 0, 100, 60, '%'),
      ui.rng('tlBz', L('حجم المنطقة الواضحة', 'Sharp area'), 5, 80, 35, '%')),
    ui.sec(L('المشهد', 'Scene'),
      ui.sel('tlBed', L('سطح السرير', 'Bed surface'), [['grain', L('حبيبات (PEI خشن)', 'Textured PEI')], ['smooth', L('ناعم', 'Smooth')], ['diamond', L('نمط ألماس', 'Diamond pattern')]]),
      ui.sel('tlAsp', L('مقاس الفيديو', 'Video shape'), [['9:16', L('طولي 9:16 (تيك توك / ريلز)', 'Tall 9:16 (TikTok / Reels)')], ['1:1', L('مربع 1:1', 'Square 1:1')], ['16:9', L('عرضي 16:9', 'Wide 16:9')]]),
      ui.sel('tlQ', L('جودة الفيديو', 'Video quality'), [['2160', L('4K (أعلى جودة)', '4K (best)')], ['1440', '2K'], ['1080', L('1080p (أسرع)', '1080p (faster)')], ['720', L('720p (الأسرع)', '720p (fastest)')]], '2160'),
      ui.chk('tlNoz', L('إظهار رأس الطباعة', 'Show the print head'), true),
      ui.chk('tlTx', L('نص على الفيديو', 'Text on the video'), false),
      el('input', { id: 'tlTs', type: 'text', placeholder: L('سطر صغير (اختياري)', 'Small line (optional)'), maxLength: 40 }),
      el('input', { id: 'tlTt', type: 'text', placeholder: L('العنوان', 'Title'), maxLength: 30 })),
    el('div', { className: 'tfoot' }, ui.btn('tlPlay', L('تشغيل المعاينة', 'Play the preview')), ui.btn('tlRst', L('من البداية', 'From the start')), ui.btn('tlRec', L('تحميل الفيديو', 'Download the video'), 'btn-p')),
    status);
  const say = s => { status.textContent = s; };
  const out = el('canvas', { className: 'tlout' }), bar = el('i');
  const empty = el('p', { className: 'tempty', textContent: L('ارفع ملف الجي كود: الفيديو يطلع من مسارات الطباعة الحقيقية في الملف — الجدار الخارجي أول ثم التعبئة، أول طبقتين بسرعة الطباعة، وبعدها تنبني الطبقات طبقة طبقة.', 'Upload a G-code file: the video follows the real toolpaths in it — the outer wall first, then the infill; the first two layers at print speed, then the rest layer by layer.') });
  view.append(out, el('div', { className: 'tlbar' }, bar), empty);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), frame = renderer.domElement;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 9 / 16, 0.5, 5000); cam.up.set(0, 0, 1);
  scene.background = new THREE.Color(0x101416);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x303438, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); scene.add(key);
  let data = null, mesh = null, bedM = null, noz = null, T = null, playing = false, t0 = 0, tNow = 0, raf = 0, rec = null, exporting = false;
  dlg.onShut = () => { playing = false; exporting = false; cancelAnimationFrame(raf); rec?.stop(); renderer.dispose(); renderer.forceContextLoss(); };

  function size() {
    // the preview is at most 1080p; the video itself is made at the quality chosen
    const q = Math.min(1080, +val('tlQ')), [a, b] = val('tlAsp').split(':').map(Number), W = a < b ? q : Math.round(q * a / b), H = a < b ? Math.round(q * b / a) : q;
    out.width = W; out.height = H; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    out.classList.toggle('tall', a < b); out.classList.toggle('wide', a > b);
  }
  function prepare() {
    if (!data) return;
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    const segs = thin(data.segs, 300000), one = new THREE.Color(val('tlCol'));
    const pal = data.colors.map(c => new THREE.Color(c)), shade = s => {
      const c = val('tlCm') === 'one' || !pal.length ? one : pal[s.tool % pal.length], k = s.outer ? 1 : 0.82;
      return [c.r * 255 * k, c.g * 255 * k, c.b * 255 * k].map(v => Math.min(255, v | 0));
    };
    mesh = new THREE.Mesh(ribbons(segs, shade), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, flatShading: true }));
    scene.add(mesh);
    // the time each move ends: the first two layers at print speed, the rest squeezed into «rest» seconds
    const real = segs.map(s => Math.hypot(s.x1 - s.x0, s.y1 - s.y0) / (s.outer ? +val('tlSpw') : +val('tlSpd')));
    const k0 = segs.findIndex(s => s.layer >= 2), lateReal = k0 < 0 ? 0 : real.slice(k0).reduce((a, b) => a + b, 0), f = lateReal ? +val('tlRest') / lateReal : 1;
    const ends = new Float64Array(segs.length); let acc = 0;
    segs.forEach((s, i) => { acc += s.layer >= 2 ? real[i] * f : real[i]; ends[i] = acc; });
    // the camera frames the part itself: the first layer often holds a priming line at the edge of the bed
    const box = new THREE.Box3(), body = segs.some(q => q.layer >= 1) ? segs.filter(q => q.layer >= 1) : segs;
    for (const q of body) { box.expandByPoint(new THREE.Vector3(q.x0, q.y0, q.z)); box.expandByPoint(new THREE.Vector3(q.x1, q.y1, q.z)); }
    box.min.z = 0;
    const c = box.getCenter(new THREE.Vector3()), R = Math.max(20, box.getSize(new THREE.Vector3()).length() / 2);
    const twoLayers = k0 < 0 ? acc : ends[Math.max(0, k0 - 1)];
    T = { segs, ends, total: acc + 1.5, c, R, box, twoLayers, layerAt: i => segs[i]?.layer ?? 0 };
    if (bedM) scene.remove(bedM);
    const span = Math.max(box.max.x - box.min.x, box.max.y - box.min.y, 60) * 3, tex = bedTexture(val('tlBed')); tex.repeat.set(span / 120, span / 120);
    bedM = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); bedM.position.set(c.x, c.y, -0.01); scene.add(bedM);
    if (!noz) {
      noz = new THREE.Group();
      const metal = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.8, roughness: 0.3 }), body = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.6 });
      const tip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4, 20), metal); tip.rotation.x = -Math.PI / 2; tip.position.z = 2; noz.add(tip);
      const block = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 6), metal); block.position.set(2, 0, 7); noz.add(block);
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 14, 16), body); sock.rotation.x = Math.PI / 2; sock.position.z = 17; noz.add(sock);
      scene.add(noz);
    }
    say(L(`عدد الطبقات: ${data.layers} · الحركات: ${segs.length.toLocaleString('ar')} · مدة الفيديو ${T.total.toFixed(1)} ث`, `${data.layers} layers · ${segs.length.toLocaleString('en')} moves · video ${T.total.toFixed(1)} s`));
    size(); draw(0);
  }
  // the camera at time t
  function shot(t, nozzle) {
    const { c, R } = T, mode = val('tlCam'), dir = +val('tlRd'), turn = (+val('tlRo') * dir * t / T.total) * Math.PI / 180;
    // far enough that the whole part fits the narrower side of the picture
    const half = Math.min(Math.tan(cam.fov * Math.PI / 360), Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    let az = +val('tlAz') * Math.PI / 180 + turn, el = +val('tlEl') * Math.PI / 180, dist = R * 1.15 / half * 100 / +val('tlZm'), tgt = c.clone();
    if (mode === 'l2r' || mode === 'r2l') az = (mode === 'l2r' ? -1 : 1) * (60 - 120 * t / T.total) * Math.PI / 180;
    if (mode === 'still') tgt.lerp(nozzle, +val('tlFo') / 100);
    if (mode === 'follow') {
      const lay = T.layerAt(T.k ?? 0), startAt = +val('tlPb'), dur = +val('tlPd') || Math.max(2, T.total * 0.15);
      const tStart = lay < startAt ? Infinity : (T.pullAt ??= t), k = Math.max(0, Math.min(1, (t - tStart) / dur)), e = k * k * (3 - 2 * k);
      const near = nozzle.clone(), nEl = +val('tlElm') * Math.PI / 180, nD = +val('tlMz');
      tgt = near.lerp(c, e); el = nEl + (el - nEl) * e; dist = nD + (dist - nD) * e;
    }
    cam.position.set(tgt.x + dist * Math.cos(el) * Math.sin(az), tgt.y - dist * Math.cos(el) * Math.cos(az), tgt.z + dist * Math.sin(el));
    cam.lookAt(tgt); key.position.copy(cam.position).add(new THREE.Vector3(80, -40, 200));
  }
  function draw(t) {
    if (!T) return;
    let lo = 0, hi = T.ends.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (T.ends[m] < t) lo = m + 1; else hi = m; }
    T.k = Math.min(lo, T.segs.length - 1);
    mesh.geometry.setDrawRange(0, lo * 18);
    const s = T.segs[T.k], k = s ? Math.max(0, Math.min(1, 1 - (T.ends[T.k] - t) / Math.max(1e-6, T.ends[T.k] - (T.ends[T.k - 1] ?? 0)))) : 1;
    const nozzle = s ? new THREE.Vector3(s.x0 + (s.x1 - s.x0) * k, s.y0 + (s.y1 - s.y0) * k, s.z) : T.c;
    if (lo >= T.segs.length) nozzle.set(T.c.x, T.c.y, T.box.max.z + 25);
    noz.visible = on('tlNoz'); noz.position.copy(nozzle);
    shot(t, nozzle);
    renderer.render(scene, cam);
    // the picture: sharp band in the middle, blurred above and below (depth of field)
    const g = out.getContext('2d'), W = out.width, H = out.height, bs = +val('tlBs') / 100;
    g.filter = 'none'; g.drawImage(frame, 0, 0);
    if (bs > 0) {
      const band = +val('tlBz') / 100;
      g.save(); g.filter = `blur(${(bs * H / 90).toFixed(1)}px)`;
      for (const [y0, y1] of [[0, H * (0.5 - band / 2)], [H * (0.5 + band / 2), H]]) { g.save(); g.beginPath(); g.rect(0, y0, W, y1 - y0); g.clip(); g.drawImage(frame, 0, 0); g.restore(); }
      g.restore();
    }
    if (on('tlTx')) {
      g.filter = 'none'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = H / 80;
      g.font = `700 ${Math.round(H / 34)}px Tajawal, sans-serif`; g.fillText($d('tlTs').value, W / 2, H * 0.09);
      g.font = `800 ${Math.round(H / 16)}px Tajawal, sans-serif`; g.fillText($d('tlTt').value, W / 2, H * 0.09 + H / 13);
      g.shadowBlur = 0;
    }
    bar.style.width = `${Math.min(100, t / T.total * 100)}%`;
  }
  const tick = now => {
    if (!playing) return;
    tNow = (now - t0) / 1000;
    draw(tNow);
    if (tNow >= T.total) { playing = false; rec?.stop(); $d('tlPlay').textContent = L('تشغيل المعاينة', 'Play the preview'); return; }
    raf = requestAnimationFrame(tick);
  };
  const play = (from = tNow) => { if (!T) return; if (from >= T.total) from = 0; T.pullAt = from > 0 ? T.pullAt : undefined; playing = true; t0 = performance.now() - from * 1000; $d('tlPlay').textContent = L('إيقاف', 'Pause'); raf = requestAnimationFrame(tick); };
  $d('tlPlay').addEventListener('click', () => { if (playing) { playing = false; $d('tlPlay').textContent = L('تشغيل المعاينة', 'Play the preview'); } else play(); });
  $d('tlRst').addEventListener('click', () => { tNow = 0; if (T) T.pullAt = undefined; if (playing) play(0); else draw(0); });
  const encodeVideo = async () => {
    const fps = 30, want = +val('tlQ'), [a, b] = val('tlAsp').split(':').map(Number);
    const dims = q => (a < b ? [q, Math.round(q * b / a / 2) * 2] : a > b ? [Math.round(q * a / b / 2) * 2, q] : [q, q]);
    let cfg = null, W = 0, H = 0;
    // the quality asked for first (4K by default), then a step down if this browser cannot encode it
    for (const q of [2160, 1440, 1080, 720].filter(x => x <= want)) {
      [W, H] = dims(q);
      for (const codec of ['avc1.640033', 'avc1.4d0033', 'avc1.640032', 'avc1.640028', 'avc1.4d0028', 'avc1.42002a', 'avc1.42001f']) {
        const c = { codec, width: W, height: H, bitrate: Math.round(W * H * fps * 0.16), framerate: fps, avc: { format: 'avc' } };
        try { if ((await VideoEncoder.isConfigSupported(c)).supported) { cfg = c; break; } } catch { /* next codec */ }
      }
      if (cfg) break;
    }
    if (!cfg) return false;
    exporting = true; playing = false; $d('tlRec').disabled = true;
    const keep = [out.width, out.height];
    out.width = W; out.height = H; renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const samples = []; let avcC = null, fail = null;
    const enc = new VideoEncoder({
      output: (chunk, meta) => { const d = new Uint8Array(chunk.byteLength); chunk.copyTo(d); samples.push({ data: d, key: chunk.type === 'key' }); if (!avcC && meta?.decoderConfig?.description) avcC = new Uint8Array(meta.decoderConfig.description.buffer ?? meta.decoderConfig.description); },
      error: e => { fail = e; },
    });
    enc.configure(cfg);
    try {
      const N = Math.ceil(T.total * fps) + 1;
      T.pullAt = undefined;
      for (let i = 0; i < N; i++) {
        if (fail) throw fail;
        if (!exporting) throw new Error(L('توقّف التسجيل', 'recording stopped'));
        draw(Math.min(i / fps, T.total));
        const fr = new VideoFrame(out, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
        enc.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close();
        if (i % 10 === 0) {
          bar.style.width = `${(100 * i / N).toFixed(1)}%`;
          say(L(`جاري تجهيز الفيديو ${W}×${H}… ${Math.round(100 * i / N)}٪`, `Making the ${W}×${H} video… ${Math.round(100 * i / N)}%`));
          while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 5));
          await new Promise(r => setTimeout(r, 0));
        }
      }
      await enc.flush();
      if (!avcC) throw new Error('no codec description');
      const name = ($d('tlTt').value.trim() || 'timelapse').replace(/[\\/:*?"<>|]/g, '_');
      app.saveBlob(mp4File(samples, avcC, W, H, fps), `${name}.mp4`);
      say(L(`تم تجهيز الفيديو (${W}×${H})`, `The video is ready (${W}×${H})`));
    } catch (err) { say(L('ما قدرنا نجهّز الفيديو: ', 'Could not make the video: ') + err.message); }
    finally {
      try { enc.close(); } catch { /* already closed */ }
      exporting = false; $d('tlRec').disabled = false;
      [out.width, out.height] = keep; size(); draw(tNow);
    }
    return true;
  };
  $d('tlRec').addEventListener('click', async () => {
    if (!T || rec || exporting) return;
    if (window.VideoEncoder && window.VideoFrame && await encodeVideo()) return;
    const type = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find(m => window.MediaRecorder?.isTypeSupported(m));
    if (!type) { say(L('متصفحك ما يدعم تسجيل الفيديو', 'Your browser cannot record video')); return; }
    const chunks = [];
    rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: out.height * out.width * 6 });
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      rec = null; $d('tlRec').disabled = false;
      const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm', name = ($d('tlTt').value.trim() || 'timelapse').replace(/[\\/:*?"<>|]/g, '_');
      app.saveBlob(new Blob(chunks, { type: type.split(';')[0] }), `${name}.${ext}`);
      say(L('تم تجهيز الفيديو', 'The video is ready'));
    };
    $d('tlRec').disabled = true;
    say(L(`جاري تسجيل الفيديو (${T.total.toFixed(0)} ث)… خل النافذة مفتوحة`, `Recording the video (${T.total.toFixed(0)} s)… keep this window open`));
    rec.start(); tNow = 0; T.pullAt = undefined; play(0);
  });
  $d('tlFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    say(L('جاري قراءة الجي كود…', 'Reading the G-code…'));
    try {
      let text;
      if (/\.3mf$/i.test(f.name)) {
        const files = unzipSync(new Uint8Array(await f.arrayBuffer())), name = Object.keys(files).find(n => /\.gcode$/i.test(n));
        if (!name) throw new Error(L('ما فيه جي كود داخل الملف', 'no G-code inside the file'));
        text = new TextDecoder().decode(files[name]);
      } else text = await f.text();
      data = parseGcode(text);
      if (!data.segs.length) throw new Error(L('ما لقينا حركات طباعة في الملف', 'no print moves in the file'));
      if (!$d('tlTt').value) $d('tlTt').value = f.name.replace(/(\.gcode)?(\.3mf)?$/i, '').replace(/\.(gco|g)$/i, '');
      empty.remove(); tNow = 0; prepare();
    } catch (err) { say(L('ما قدرنا نقرأ الملف: ', 'Could not read the file: ') + err.message); }
  });
  const loadCurrent = async () => {
    say(L('جاري تقطيع المجسم طبقات…', 'Slicing the model into layers…'));
    try {
      const r = await app.exportDesign('parts');
      await new Promise(res => setTimeout(res, 0));
      data = sliceDesign(r.parts);
      if (!data.segs.length) throw new Error(L('التصميم فاضي', 'the design is empty'));
      $d('tlTt').value = app.designTitle(app.getDesign()) || r.filename;
      empty.remove(); tNow = 0; prepare();
    } catch (err) { say(L('ما قدرنا نجهّز التصميم: ', 'Could not prepare the design: ') + err.message); }
  };
  $d('tlCur').addEventListener('click', loadCurrent);
  if (mode === 'cur') loadCurrent();
  let tm = 0;
  ['tlSpw', 'tlSpd', 'tlRest', 'tlCm', 'tlCol', 'tlBed'].forEach(id => $d(id).addEventListener('change', () => { clearTimeout(tm); tm = setTimeout(prepare, 200); }));
  ['tlAsp', 'tlQ'].forEach(id => $d(id).addEventListener('change', () => { size(); draw(tNow); }));
  dlg.querySelectorAll('.tside input, .tside select').forEach(x => x.addEventListener('input', () => { if (!playing && T) draw(tNow); }));
  size();
}

// ---------- the «الأدوات» list beside «النماذج» ----------
export function initTools(app) {
  document.getElementById('tlbtn')?.addEventListener('click', () => openTimelapse(app, 'cur'));
  const mods = document.getElementById('mods');
  const tabM = el('button', { type: 'button', className: 'mtab on' });
  const tabT = el('button', { type: 'button', className: 'mtab' });
  const card = (id, open) => {
    const b = el('button', { type: 'button', className: 'tcard', id }, el('b'), el('small'));
    b.addEventListener('click', () => open(app));
    return b;
  };
  const list = el('div', { className: 'tlist', hidden: true }, card('toolSplit', openSplitter), card('toolTimelapse', openTimelapse));
  // the words follow the language, now and whenever it changes
  const words = () => {
    tabM.textContent = L('النماذج', 'Models'); tabT.textContent = L('الأدوات', 'Tools');
    for (const [id, title, sub] of [
      ['toolSplit', L('تقسيم المجسم', 'Split a model'), L('ارفع مجسم كبير وقسّمه على مقاس سرير طابعتك مع دبابيس تثبيت', 'Upload a big model and split it to your printer bed, with locating pins')],
      ['toolTimelapse', L('تايم لابس الطباعة', 'Print timelapse'), L('ارفع ملف الجي كود فيطلع فيديو جاهز', 'Upload a G-code file and get a video')]]) {
      const b = list.querySelector('#' + id); b.querySelector('b').textContent = title; b.querySelector('small').textContent = sub;
    }
  };
  words();
  document.addEventListener('langchange', words);
  const tabs = el('div', { className: 'mtabs', role: 'group' }, tabM, tabT);
  mods.before(tabs); mods.after(list);
  const pick = tools => {
    tabM.classList.toggle('on', !tools); tabT.classList.toggle('on', tools);
    tabM.setAttribute('aria-pressed', !tools); tabT.setAttribute('aria-pressed', tools);
    mods.hidden = tools; list.hidden = !tools;
    document.getElementById('mempty').hidden ||= tools;
  };
  // the list's own tabs also light the matching button in the top bar (script.js listens)
  const say = tools => document.dispatchEvent(new CustomEvent('railtab', { detail: tools ? 'tools' : 'models' }));
  tabM.addEventListener('click', () => { pick(false); say(false); });
  tabT.addEventListener('click', () => { pick(true); say(true); });
  pick(false);
  return pick;
}

// for the regression tests
export const toolParts = { mp4File, cutPlane, sliceDesign, parseGcode, cutPiece, cutPlan, boxOf, place, readOBJ, bodies };
