// ===== Builds the models away from the page =====
// script.js sends a model's settings here; the model is built (kits.js, shapes.js) and its parts are
// sent back as plain arrays, so the page keeps answering while a slow model is made. A browser that
// can't draw text in a worker (no OffscreenCanvas or worker fonts) is told so at once, and the page
// builds the models itself, as before.
import { KITS, KIT_FOUND, KIT_IMAGES } from './kits.js';
import * as S from './shapes.js';

postMessage({ ready: typeof OffscreenCanvas === 'function' && typeof FontFace === 'function' && !!self.fonts && typeof Path2D === 'function' });

// A geometry as its arrays; one used twice is sent once (script.js makes it one geometry again).
function packGeometry(g, seen) {
  if (!seen.has(g)) {
    seen.set(g, {
      isPackedGeometry: true,
      attrs: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, { array: a.array, itemSize: a.itemSize, normalized: a.normalized }])),
      index: g.index ? g.index.array : null,
      groups: g.groups,
    });
  }
  return seen.get(g);
}
const packPart = (x, seen) => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v?.isBufferGeometry ? packGeometry(v, seen) : v]));
// the parts, and what the list carries besides them (the parts put together, a message for an empty model)
function packParts(parts) {
  const seen = new Map(), extra = {};
  for (const k of Object.keys(parts)) if (!/^\d+$/.test(k)) extra[k] = Array.isArray(parts[k]) ? parts[k].map(x => packPart(x, seen)) : parts[k];
  return { list: parts.map(x => packPart(x, seen)), extra };
}

onmessage = async ({ data: { id, kit, p, images } }) => {
  // the pictures picked for this model on the page
  for (const k of [...KIT_IMAGES.keys()]) if (k.startsWith(kit + '.')) KIT_IMAGES.delete(k);
  for (const [k, v] of images) KIT_IMAGES.set(k, v);
  try {
    const parts = await KITS[kit].build(p, S);
    // copied, not handed over: a model may keep a geometry for its next build
    postMessage({ id, parts: packParts(parts), found: KIT_FOUND.has(kit), value: KIT_FOUND.get(kit) });
  } catch (err) {
    // a kitMsg is the model's own message for the page to show; anything else, the page builds it itself
    postMessage({ id, error: { kitMsg: err?.kitMsg, message: String(err?.message ?? err) } });
  }
};
