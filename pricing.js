// ===== Price: what a design costs to print, and what to charge for it =====
// The formula is the owner's cost calculator (Bambu Lab P2S, Saudi Arabia):
//   electricity + filament (with waste) + labour + printer wear = cost; cost × markup = profit; cost + profit = price; + VAT.
// The weight and print time are estimated here from the printed geometry; the owner can type in the slicer's numbers instead.
// Everything is kept in this browser only (tk.price), so the cost and profit are seen only on the owner's device.

const KEY = 'tk.price';

// [default, min, max]: the defaults are the owner's spreadsheet; the estimate settings are a plain PLA profile
export const PRICE_FIELDS = {
  watts:      [200, 0, 3000],   // printer's average draw (W)
  kwh:        [0.21, 0, 10],    // electricity tariff (SAR per kWh)
  kg:         [85, 0, 2000],    // filament spool price (SAR per 1000 g)
  waste:      [10, 0, 300],     // supports, purge and colour changes (% of the weight)
  labourRate: [30, 0, 2000],    // your time (SAR per hour)
  labourMin:  [20, 0, 1440],    // your minutes per design, unless set for the model
  wear:       [2, 0, 200],      // printer wear and upkeep (SAR per print hour)
  markup:     [100, 0, 1000],   // profit as a % of the cost
  minPrice:   [0, 0, 100000],   // lowest price the customer pays (SAR, with VAT when VAT is added); 0 = none
  roundTo:    [0, 0, 1000],     // the customer's price is rounded up to a multiple of this (SAR); 0 = not rounded
  vat:        [15, 0, 50],      // VAT (%), also on the electricity bill
  infill:     [15, 0, 100],     // estimate: sparse infill (%)
  wall:       [0.85, 0.2, 5],   // estimate: solid skin all round (mm)
  density:    [1.24, 0.5, 3],   // estimate: filament density (g/cm³), PLA 1.24
  flow:       [5, 0.5, 50],     // estimate: average plastic laid down (mm³/s)
  warmMin:    [5, 0, 60],       // estimate: heating and levelling before the print (min)
  swapMin:    [1, 0, 10],       // estimate: one filament change (min)
};
export const PRICE_FLAGS = { on: false, elecVat: true, vatOn: true };
const LAYER = 0.2;              // mm: layers are counted at this height to find the colour changes

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
const num = (v, [d, lo, hi]) => (v !== '' && v !== null && Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);

export function loadPricing() {
  const o = read(), s = o.s && typeof o.s === 'object' ? o.s : {};
  const out = {};
  for (const [k, f] of Object.entries(PRICE_FIELDS)) out[k] = num(s[k], f);
  for (const [k, d] of Object.entries(PRICE_FLAGS)) out[k] = typeof s[k] === 'boolean' ? s[k] : d;
  const perModel = {};
  if (o.perModel && typeof o.perModel === 'object') for (const [k, v] of Object.entries(o.perModel)) if (Number.isFinite(+v)) perModel[k] = num(v, PRICE_FIELDS.labourMin);
  const over = o.over && typeof o.over === 'object' && typeof o.over.key === 'string' ? o.over : null;
  return { s: out, perModel, over, seq: Number.isInteger(o.seq) && o.seq > 0 ? o.seq : 0, seqDay: typeof o.seqDay === 'string' ? o.seqDay : '' };
}
export function savePricing(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch { return false; }
}

// Volume (mm³), surface (mm²) and height range of one part, from its triangles (mm, z up, closed mesh).
function partSize(geo) {
  const P = geo.attributes.position.array, I = geo.index?.array;
  const n = I ? I.length : P.length / 3;
  let V = 0, A = 0, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < n; i += 3) {
    const a = 3 * (I ? I[i] : i), b = 3 * (I ? I[i + 1] : i + 1), c = 3 * (I ? I[i + 2] : i + 2);
    const ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b] - ax, by = P[b + 1] - ay, bz = P[b + 2] - az, cx = P[c] - ax, cy = P[c + 1] - ay, cz = P[c + 2] - az;
    const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, nz = bx * cy - by * cx;
    V += (ax * nx + ay * ny + az * nz) / 6;
    A += Math.hypot(nx, ny, nz) / 2;
  }
  for (let i = 2; i < P.length; i += 3) { if (P[i] < z0) z0 = P[i]; if (P[i] > z1) z1 = P[i]; }
  return { V: Math.abs(V), A, z0, z1 };
}

// What the slicer would report, roughly: grams, hours and filament changes for the parts as they go to the printer.
export function measureParts(parts, s) {
  let solid = 0, laid = 0;
  const spans = [];
  for (const p of parts) {
    const { V, A, z0, z1 } = partSize(p.geometry);
    const skin = Math.min(V, A * s.wall);                       // walls, top and bottom are printed solid
    solid += V; laid += skin + (V - skin) * s.infill / 100;
    if (V > 0 && z1 > z0) spans.push({ color: String(p.color).toLowerCase(), z0, z1 });
  }
  // a layer with k colours needs k − 1 changes, plus one to start it when none of its colours is still loaded
  // from the layer below (the printer ends a layer on a colour the next one uses, where it can)
  let swaps = 0, below = new Set();
  const top = Math.max(0, ...spans.map(x => x.z1));
  for (let z = LAYER / 2; z < top; z += LAYER) {
    const here = new Set(spans.filter(x => x.z0 <= z && z < x.z1).map(x => x.color));
    if (!here.size) continue;
    swaps += here.size - 1 + (below.size && ![...here].some(c => below.has(c)) ? 1 : 0);
    below = here;
  }
  const colours = new Set(spans.map(x => x.color)).size;
  const grams = laid / 1000 * s.density;
  const hours = (laid / s.flow / 60 + s.warmMin + swaps * s.swapMin) / 60;
  return { grams, hours, swaps, colours, solidGrams: solid / 1000 * s.density };
}

// The owner's formula. `m` gives grams, hours and labour minutes.
// The minimum and the rounding apply to what the customer pays (with VAT when it is added), never lowering it;
// what they add goes to the profit.
export function priceOf(m, s) {
  const elec = m.hours * s.watts / 1000 * s.kwh * (s.elecVat ? 1 + s.vat / 100 : 1);
  const filament = m.grams * (1 + s.waste / 100) / 1000 * s.kg;
  const labour = m.labourMin / 60 * s.labourRate;
  const wear = m.hours * s.wear;
  const cost = elec + filament + labour + wear;
  const markup = cost * s.markup / 100, raw = cost + markup, k = s.vatOn ? 1 + s.vat / 100 : 1;
  let total = Math.max(raw * k, s.minPrice);
  if (s.roundTo > 0) total = Math.ceil(total / s.roundTo - 1e-6) * s.roundTo;   // 30.000000001 stays 30
  total = Math.max(total, raw * k);
  const price = total / k;
  return { elec, filament, labour, wear, cost, markup, adjust: price - raw, profit: price - cost, price, vat: total - price, total };
}
