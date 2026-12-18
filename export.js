// ===== Print-file export: 3MF (multi-colour), STL, ZIP of STLs per colour =====
// All geometry passed in here is already in millimetres, lying flat on the
// build plate (z = 0 is the bottom), which is what slicers expect.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { zipSync, strToU8 } from 'three/addons/libs/fflate.module.js';

// ---------- name text -> printable solid ----------
// The name is drawn on a canvas (so Arabic letters join correctly), then every
// filled pixel becomes a small column. Only faces between filled and empty
// pixels are emitted, so the result is a closed, watertight surface.
export function nameGeometryMM(draw, widthMM, depthMM, W = 448, H = 112) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  draw(ctx, W, H);
  const a = ctx.getImageData(0, 0, W, H).data;
  const mask = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = a[i * 4 + 3] >= 128;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  // Two pixels touching only at a corner would make four walls share one edge
  // (not a valid solid). Fill one of the two empty pixels to join them; one pixel
  // is ~0.3 mm, far below what shows in the print. Repeat until none are left.
  for (let changed = true, pass = 0; changed && pass < 20; pass++) {
    changed = false;
    for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
      const p00 = on(x, y), p10 = on(x + 1, y), p01 = on(x, y + 1), p11 = on(x + 1, y + 1);
      if (p00 && p11 && !p10 && !p01) { mask[y * W + x + 1] = 1; changed = true; }
      else if (p10 && p01 && !p00 && !p11) { mask[y * W + x] = 1; changed = true; }
    }
  }

  let minX = W, maxX = -1, minY = H, maxY = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  if (maxX < 0) return null;                       // nothing drawn

  const px = widthMM / W, D = depthMM, p = [];
  const quad = (a0, a1, a2, a3) => p.push(...a0, ...a1, ...a2, ...a0, ...a2, ...a3);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    if (!on(x, y)) continue;
    const X0 = x * px, X1 = X0 + px, Y0 = (H - 1 - y) * px, Y1 = Y0 + px;
    quad([X0, Y0, D], [X1, Y0, D], [X1, Y1, D], [X0, Y1, D]);              // top
    quad([X0, Y0, 0], [X0, Y1, 0], [X1, Y1, 0], [X1, Y0, 0]);              // bottom
    if (!on(x - 1, y)) quad([X0, Y0, 0], [X0, Y0, D], [X0, Y1, D], [X0, Y1, 0]);
    if (!on(x + 1, y)) quad([X1, Y0, 0], [X1, Y1, 0], [X1, Y1, D], [X1, Y0, D]);
    if (!on(x, y - 1)) quad([X0, Y1, 0], [X0, Y1, D], [X1, Y1, D], [X1, Y1, 0]);
    if (!on(x, y + 1)) quad([X0, Y0, 0], [X1, Y0, 0], [X1, Y0, D], [X0, Y0, D]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeBoundingBox();
  return g;
}

// ---------- helpers ----------
function positionsOnly(geo) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.getAttribute('position').clone());
  if (geo.index) g.setIndex(geo.index.clone());
  return mergeVertices(g, 1e-4);
}
const xmlEsc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const num = v => (Math.round(v * 1e4) / 1e4).toString();

function meshXML(geo) {
  const g = positionsOnly(geo);
  const pos = g.getAttribute('position'), idx = g.index.array;
  const v = new Array(pos.count), t = [];
  for (let i = 0; i < pos.count; i++) v[i] = `<vertex x="${num(pos.getX(i))}" y="${num(pos.getY(i))}" z="${num(pos.getZ(i))}"/>`;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i], b = idx[i + 1], c = idx[i + 2];
    if (a !== b && b !== c && a !== c) t.push(`<triangle v1="${a}" v2="${b}" v3="${c}"/>`);
  }
  return `<mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh>`;
}

// ---------- 3MF ----------
// parts: [{ label, color: '#rrggbb', geometry, group }]
// Parts sharing a `group` become one object with several coloured parts
// (e.g. letter body + dots), so they stay aligned in the slicer.
export function build3MF(parts, title) {
  const mats = parts.map(p => `<base name="${xmlEsc(p.label)}" displaycolor="${p.color.toUpperCase()}FF"/>`).join('');
  let id = 2;
  const objects = [], groups = new Map();
  parts.forEach((p, i) => {
    const oid = id++;
    objects.push(`<object id="${oid}" type="model" name="${xmlEsc(p.label)}" pid="1" pindex="${i}">${meshXML(p.geometry)}</object>`);
    if (!groups.has(p.group)) groups.set(p.group, []);
    groups.get(p.group).push(oid);
  });
  const items = [];
  for (const [name, ids] of groups) {
    if (ids.length === 1) { items.push(`<item objectid="${ids[0]}"/>`); continue; }
    const oid = id++;
    objects.push(`<object id="${oid}" type="model" name="${xmlEsc(name)}"><components>${ids.map(i => `<component objectid="${i}"/>`).join('')}</components></object>`);
    items.push(`<item objectid="${oid}"/>`);
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="ar" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
<metadata name="Title">${xmlEsc(title)}</metadata>
<metadata name="Application">3D Designer prototype</metadata>
<resources><basematerials id="1">${mats}</basematerials>${objects.join('')}</resources>
<build>${items.join('')}</build>
</model>`;
  const files = {
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  };
  return new Blob([zipSync(files, { level: 6 })], { type: 'model/3mf' });
}

// ---------- STL ----------
function stlBytes(geos) {
  const scene = new THREE.Scene();
  geos.forEach(g => scene.add(new THREE.Mesh(g)));
  const dv = new STLExporter().parse(scene, { binary: true });
  return new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength);
}
export function buildSTL(parts) {
  return new Blob([stlBytes(parts.map(p => p.geometry))], { type: 'model/stl' });
}
// Inner file names stay ASCII so every unzip tool shows them correctly.
export function buildSTLZip(parts) {
  const files = {};
  parts.forEach((p, i) => { files[`${i + 1}-${p.file}.stl`] = stlBytes([p.geometry]); });
  return new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' });
}
