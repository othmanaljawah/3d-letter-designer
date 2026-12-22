// ⚖ Stand test: how a model stands on a table, worked out from its meshes (mm, z up, the table at its lowest point)
// and played as a push and a release under gravity, as the reference's test does.
//  - weight and its centre: the closed meshes as a solid of one material (sums over tetrahedra from the origin)
//  - what it stands on: the points within 0.4 mm of its lowest, and the outline round them (convex hull)
//  - each push: about the edge of that outline it is pushed over; it falls once its centre of mass passes the edge
//    (the tilt it takes is atan(reach / height)), and it lands where another point of it first touches the table
const G = 9810;                 // mm/s²

// Volume, first moments and second moments (∫ x_i x_j dV) of closed meshes. A mesh wound inside out counts as itself.
function massOf(list) {
  let V = 0; const m = [0, 0, 0], S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const P of list) {
    let v = 0; const f = [0, 0, 0], T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t + 8 < P.length; t += 9) {
      const a = [P[t], P[t + 1], P[t + 2]], b = [P[t + 3], P[t + 4], P[t + 5]], c = [P[t + 6], P[t + 7], P[t + 8]];
      const w = (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      if (!Number.isFinite(w)) continue;
      v += w;
      for (let i = 0; i < 3; i++) {
        const si = a[i] + b[i] + c[i]; f[i] += w * si / 4;
        for (let j = 0; j < 3; j++) T[i][j] += w / 20 * (a[i] * a[j] + b[i] * b[j] + c[i] * c[j] + si * (a[j] + b[j] + c[j]));
      }
    }
    const s = v < 0 ? -1 : 1;
    V += s * v;
    for (let i = 0; i < 3; i++) { m[i] += s * f[i]; for (let j = 0; j < 3; j++) S[i][j] += s * T[i][j]; }
  }
  return { V, m, S, cm: V ? m.map(x => x / V) : [0, 0, 0] };
}
// Moment of inertia (per unit density) about the line through P along the unit vector u
function inertia({ V, m, S }, P, u) {
  let tr = 0, uu = 0;
  const Q = (i, j) => S[i][j] - P[i] * m[j] - m[i] * P[j] + V * P[i] * P[j];
  for (let i = 0; i < 3; i++) { tr += Q(i, i); for (let j = 0; j < 3; j++) uu += u[i] * Q(i, j) * u[j]; }
  return tr - uu;
}
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = list => { const h = []; for (const q of list) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); } h.pop(); return h; };
  return p.length < 3 ? p : half(p).concat(half(p.slice().reverse()));
}
// the side a direction (x, y) points to: front is −y (towards the viewer), right is +x
export function side(x, y) {
  const s = [];
  if (Math.abs(y) > 0.38) s.push(y < 0 ? 'front' : 'back');
  if (Math.abs(x) > 0.38) s.push(x > 0 ? 'right' : 'left');
  return s;
}

// The whole reading: list = position arrays (non-indexed triangles, mm, z up); need = the tilt it should take (°)
export function analyse(list, need) {
  const M = massOf(list), cm = M.cm;
  let z0 = Infinity;
  for (const P of list) for (let i = 2; i < P.length; i += 3) if (P[i] < z0) z0 = P[i];
  const low = [];
  for (const P of list) for (let i = 0; i + 2 < P.length; i += 3) if (P[i + 2] < z0 + 0.4) low.push([P[i], P[i + 1]]);
  const H = low.length >= 3 ? hull(low) : [];
  let area = 0;
  for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; area += a[0] * b[1] - b[0] * a[1]; }
  area = Math.abs(area) / 2;
  const R = { cm, z0, zc: cm[2] - z0, hull: H, area, V: M.V };
  if (H.length < 3 || area < 4) { R.point = true; return R; }
  // where it lands rolling over the line through F with outward normal n, past the tilt it falls at
  const landAt = (F, n, tip) => {
    let best = Math.PI / 2;
    for (const P of list) for (let i = 0; i + 2 < P.length; i += 3) {
      const s = (P[i] - F[0]) * n[0] + (P[i + 1] - F[1]) * n[1], h = P[i + 2] - z0;
      if (s > 1 && h > 1) { const a = Math.atan2(h, s); if (a < best && a > tip + 0.03) best = a; }
    }
    return best;
  };
  const test = (F, n, reach) => {
    const tip = Math.atan2(reach, R.zc);
    return { F, n, reach, tip, deg: tip * 180 / Math.PI, side: side(n[0], n[1]), I: inertia(M, [F[0], F[1], z0], [-n[1], n[0], 0]), land: landAt(F, n, tip) };
  };
  // the outline's edges: outward normal, and how far inside the centre of mass is (its foot on the edge's line)
  const edges = H.map((a, i) => {
    const b = H[(i + 1) % H.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    const d = (a[0] - cm[0]) * n[0] + (a[1] - cm[1]) * n[1];
    return { a, b, n, d, F: [cm[0] + d * n[0], cm[1] + d * n[1]] };
  });
  R.inside = edges.every(e => e.d >= 0);
  // the middle of the footing: its centroid (the reference averages the outline's corner points, which hangs on
  // how finely its mesh is made there; the tilts above do not depend on it)
  let hx = 0, hy = 0, h2 = 0;
  for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length], c = a[0] * b[1] - b[0] * a[1]; hx += (a[0] + b[0]) * c; hy += (a[1] + b[1]) * c; h2 += c; }
  R.off = [cm[0] - hx / (3 * h2), cm[1] - hy / (3 * h2)]; R.offL = Math.hypot(...R.off);
  if (!R.inside) {
    // it falls on its own, over the nearest point of the outline
    let best = null, bd = Infinity;
    for (const e of edges) {
      const ex = e.b[0] - e.a[0], ey = e.b[1] - e.a[1], t = Math.max(0, Math.min(1, ((cm[0] - e.a[0]) * ex + (cm[1] - e.a[1]) * ey) / (ex * ex + ey * ey || 1)));
      const p = [e.a[0] + t * ex, e.a[1] + t * ey], d = Math.hypot(cm[0] - p[0], cm[1] - p[1]);
      if (d < bd) { bd = d; best = p; }
    }
    const L = bd || 1e-6;
    R.tests = [test(best, [(cm[0] - best[0]) / L, (cm[1] - best[1]) / L], -L)];
    R.weak = R.tests[0];
    return R;
  }
  // the pushes: first the way the centre of mass leans, then right, left, front and back, and the weakest edge
  // if it is none of those (each edge once)
  const hit = (dx, dy) => {
    let best = null, bt = Infinity;
    for (const e of edges) {
      const ex = e.b[0] - e.a[0], ey = e.b[1] - e.a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue;
      const t = ((e.a[0] - cm[0]) * ey - (e.a[1] - cm[1]) * ex) / den, u = ((e.a[0] - cm[0]) * dy - (e.a[1] - cm[1]) * dx) / den;
      if (t >= 0 && u >= -1e-6 && u <= 1 + 1e-6 && t < bt) { bt = t; best = e; }
    }
    return best;
  };
  const dirs = [[1, 0], [-1, 0], [0, -1], [0, 1]];
  if (R.offL >= 1) dirs.unshift([R.off[0] / R.offL, R.off[1] / R.offL]);
  const picked = [];
  for (const [dx, dy] of dirs) { const e = hit(dx, dy); if (e && !picked.includes(e)) picked.push(e); }
  const weakest = edges.reduce((a, e) => (e.d < a.d ? e : a));
  if (!picked.includes(weakest)) picked.push(weakest);
  R.tests = picked.map(e => test(e.F, e.n, e.d));
  R.weak = R.tests.reduce((a, q) => (q.tip < a.tip ? q : a));
  R.ok = R.weak.deg >= need;
  return R;
}

// One step of the release (s = { th, w }): turning about the edge under its own weight, a little damped. It falls
// when it reaches where it lands, and stands when it comes back upright slowly enough (bouncing back a quarter).
export function step(t, R, s, dt) {
  const n = 8, h = dt / n;
  for (let i = 0; i < n; i++) {
    const arm = R.zc * Math.sin(s.th) - t.reach * Math.cos(s.th);
    s.w = (s.w + R.V * G * arm / t.I * h) * 0.999;
    s.th += s.w * h;
    if (s.th >= t.land) { s.th = t.land; s.w = 0; s.done = 'fell'; return s; }
    if (s.th <= 0) {
      s.th = 0;
      if (Math.abs(s.w) < 1.5 || (arm < 0 && Math.abs(s.w) < 3)) { s.w = 0; s.done = 'stood'; return s; }
      s.w = -s.w * 0.25;
    }
  }
  return s;
}
