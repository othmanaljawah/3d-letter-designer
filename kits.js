// ===== Models with their own settings panel (the "letter and name" group) =====
// Each kit has tabs of controls (rendered by script.js) and an async build(p, S)
// that returns print-ready parts in mm, lying flat (z = 0 is the bed).
// S is shapes.js, passed in so this file loads without three.js (store.js uses
// the schemas to validate saved designs).
// The settings were catalogued from the reference site (docs/MODEL-CATALOGUE.md);
// labels are our own wording.
import { LETTER_OK } from './data.js';

// ---------- control helpers ----------
const rng = (k, ar, en, def, min, max, step = 1) => ({ k, type: 'rng', label: [ar, en], def, min, max, step });
const sel = (k, ar, en, def, opts) => ({ k, type: 'sel', label: [ar, en], def, opts });
const font = (k, ar, en, def, keys) => ({ k, type: 'font', label: [ar, en], def, opts: keys });
const txt = (k, ar, en, def, max = 30) => ({ k, type: 'text', label: [ar, en], def, max });
const letter = (k, ar, en, def) => ({ k, type: 'letter', label: [ar, en], def });
const chk = (k, ar, en, def) => ({ k, type: 'chk', label: [ar, en], def });
const col = (k, ar, en, def) => ({ k, type: 'color', label: [ar, en], def });
const tab = (ar, en, ...c) => ({ t: [ar, en], c });

const SCRIPT = ['pacifico', 'lobster', 'kaushan', 'dancing', 'ruqaa', 'rakkas', 'lemonada', 'marhey'];
const ARABIC = ['ruqaa', 'rakkas', 'lalezar', 'reemkufi', 'amiri', 'cairo', 'elmessiri', 'marhey', 'tajawal'];
const LATIN_SCRIPT = ['pacifico', 'lobster', 'dancing', 'kaushan'];
const COLLEGE = ['graduate', 'alfaslab', 'abril', 'playfair', 'bebas', 'titan', 'rakkas', 'cairo', 'lalezar'];
const FOOT = rng('foot', 'تصغير الطبقة الأولى (مم) — يمنع انتفاخها على السرير، 0 يلغيه', 'First-layer shrink (mm) — stops it bulging on the bed, 0 = off', 0.3, 0, 0.8, 0.05);
const PRINT_TAB = tab('تحسينات الطباعة', 'Print fixes', FOOT);

// ---------- shared helpers for builds ----------
// Two solids of one part that only touch would share corners once the export
// welds vertices, leaving edges with 3–4 faces that slicers report as errors.
// So pieces stacked on (or set beside) each other overlap by this much instead.
const SEAM = 0.02;
const box = items => {          // items: [{ cx, cy, bw, bh, pad }]
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const it of items) {
    const p = it.pad ?? 0;
    b.x0 = Math.min(b.x0, it.cx - it.bw / 2 - p); b.x1 = Math.max(b.x1, it.cx + it.bw / 2 + p);
    b.y0 = Math.min(b.y0, it.cy - it.bh / 2 - p); b.y1 = Math.max(b.y1, it.cy + it.bh / 2 + p);
  }
  return b;
};
const part = (label, file, color, geometry, group = 'Model') => (geometry ? { label, file, color, geometry, group } : null);

// A letter with a name across it, as a flat keychain or tag.
// Shared by «ميدالية حرف واسم» and the first style of «حرف كبير مع اسم».
async function letterTag(S, o) {
  await Promise.all([S.loadFont(o.lfont, o.letter), S.loadFont(o.nfont, o.name || 'A')]);
  const L = S.textItem(o.letter, o.lfont, { height: o.H, sx: o.sx });
  const N = o.name.trim() ? S.textItem(o.name.trim(), o.nfont, { width: L.w * o.nw / 100, rot: o.rot }) : null;
  const top = L.h / 2 + Math.max(0, o.lbold);
  const ringR = o.hr + 2.4, ringY = top + o.hr * 0.7;
  const ny = L.h / 2 - L.h * o.ny / 100;
  const pad = 3 + Math.max(0, o.lbold) + o.sw + o.nb;
  const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad }, ...(N ? [{ cx: 0, cy: ny, bw: N.bw, bh: N.bh, pad }] : []),
    ...(o.ring ? [{ cx: 0, cy: ringY, bw: 2 * ringR, bh: 2 * ringR, pad: 2 }] : [])]));
  let Lf = S.draw(g, c => L.draw(c, 0, 0));
  if (o.lbold) Lf = S.redist(S.offset(Lf, o.lbold));
  Lf = S.round(Lf, o.rc);
  let body = Lf;
  if (o.ring) body = S.subtract(S.union(Lf, S.circle(g, 0, ringY, ringR)), S.circle(g, 0, ringY, o.hr));
  let Nf = null, B = null;
  if (N) {
    Nf = S.draw(g, c => N.draw(c, 0, ny));
    if (o.nb) Nf = S.offset(Nf, o.nb);
    B = S.offset(Nf, o.sw);
  }
  const T = o.T, rimH = o.rimH;
  const letterGeo = [S.extrude(B ? S.subtract(body, B) : body, 0, T, o.foot)];
  if (rimH > 0) {
    let rim = S.subtract(Lf, S.offset(Lf, -o.rimW));
    if (B) rim = S.subtract(rim, B);
    letterGeo.push(S.extrude(rim, T - SEAM, T + rimH));
  }
  return [
    part(o.labels[0], 'letter', o.c1, S.merge(letterGeo)),
    B && part(o.labels[1], 'backing', o.c2, S.extrude(S.subtract(B, Nf), 0, T + o.sh, o.foot)),
    Nf && part(o.labels[2], 'name', o.c3, S.extrude(Nf, 0, T + o.sh + o.nameH, o.foot)),
  ].filter(Boolean);
}

// ---------- the kits ----------
export const KITS = {
  // «اسم بلغتين»: a thick Arabic name with an English script name riding on its left.
  bilingual: {
    nameKey: 'ar',
    tabs: [
      tab('الأسماء', 'Names',
        txt('ar', 'الاسم بالعربي', 'Arabic name', 'جود'),
        font('arFont', 'خط العربي', 'Arabic font', 'ruqaa', ARABIC),
        sel('tilt', 'ميلان الاسم', 'Name slant', 'L', [['L', 'مائل: طرفه الأيسر أوطى', 'Tilted: left end lower'], ['C', 'مستقيم', 'Straight'], ['R', 'مائل: طرفه الأيمن أوطى', 'Tilted: right end lower']]),
        rng('arW', 'عرض الاسم العربي (مم)', 'Arabic name width (mm)', 250, 100, 400, 5),
        txt('en', 'الاسم بالإنجليزي', 'English name', 'Joud'),
        font('enFont', 'خط الإنجليزي (خط يد)', 'English font (script)', 'pacifico', LATIN_SCRIPT),
        rng('enH', 'ارتفاع الإنجليزي (مم)', 'English height (mm)', 32, 16, 80)),
      tab('التركيب', 'Assembly',
        sel('mode', 'طبقات اللون الثاني', 'Second-colour layers', 'thru', [['thru', 'من أول طبقة: يمتد في كل السماكة', 'From the first layer: through the whole depth'], ['after', 'فوق الوجه فقط: يبدأ بعد انتهاء العربي', 'On top only: starts where the Arabic ends']]),
        chk('auto', 'مكان الإنجليزي تلقائي (يسار الاسم ومتداخل معه)', 'Place the English automatically (left of the name, overlapping)', true),
        rng('enX', 'تحريك الإنجليزي يسار (−) ويمين (+) (مم)', 'Move the English left (−) / right (+) (mm)', 0, -150, 150),
        rng('enY', 'تحريك الإنجليزي تحت (−) وفوق (+) (مم)', 'Move the English down (−) / up (+) (mm)', 0, -60, 60),
        rng('lift', 'بروز الإنجليزي فوق العربي (مم)', 'English stands above the Arabic (mm)', 2.5, 0.5, 8, 0.5),
        rng('enMax', 'أقصى عرض للإنجليزي % من العربي', 'Max English width, % of the Arabic', 55, 15, 80)),
      tab('السماكة', 'Thickness',
        rng('d1', 'سماكة الاسم العربي (مم)', 'Arabic name depth (mm)', 20, 6, 40),
        rng('d2', 'سماكة الإنجليزي خارج العربي (مم)', 'English depth outside the Arabic (mm)', 5, 3, 12, 0.5)),
      tab('الألوان', 'Colours', col('c1', 'العربي', 'Arabic', '#c8102e'), col('c2', 'الإنجليزي', 'English', '#ffffff')),
      PRINT_TAB,
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.arFont, p.ar || 'ا'), S.loadFont(p.enFont, p.en || 'A')]);
      const ar = p.ar.trim(), en = p.en.trim();
      if (!ar && !en) return [];
      const tilt = { L: 7, C: 0, R: -7 }[p.tilt];
      const A = ar ? S.textItem(ar, p.arFont, { width: p.arW, rot: tilt }) : null;
      let E = en ? S.textItem(en, p.enFont, { height: p.enH }) : null;
      const maxW = (A ? A.w : p.arW) * p.enMax / 100;
      if (E && E.w > maxW) E = S.textItem(en, p.enFont, { width: maxW });
      const ex = (p.auto && A && E ? -A.bw / 2 + E.w * 0.42 : 0) + p.enX;   // over the Arabic's left end
      const ey = (p.auto && A && E ? -A.bh * 0.18 : 0) + p.enY;
      const g = S.grid(box([...(A ? [{ cx: 0, cy: 0, bw: A.bw, bh: A.bh, pad: 3 }] : []), ...(E ? [{ cx: ex, cy: ey, bw: E.bw, bh: E.bh, pad: 3 }] : [])]));
      const Af = A && S.draw(g, c => A.draw(c, 0, 0));
      const Ef = E && S.draw(g, c => E.draw(c, ex, ey));
      const top = p.d1 + p.lift;
      const red = Af && (Ef && p.mode === 'thru' ? S.subtract(Af, Ef) : Af);
      const white = Ef && S.merge([
        Af ? S.extrude(S.offset(S.intersect(Ef, Af), SEAM), p.mode === 'thru' ? 0 : p.d1, top, p.foot) : null,
        S.extrude(Af ? S.subtract(Ef, Af) : Ef, 0, Af ? p.d2 : top, p.foot),
      ]);
      return [
        red && part('الاسم العربي', 'arabic', p.c1, S.extrude(red, 0, p.d1, p.foot)),
        white && part('الاسم الإنجليزي', 'english', p.c2, white),
      ].filter(Boolean);
    },
  },

  // «حرف إطار واسم بالوسط»: a hollow letter outline with a name across the middle.
  frame: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        letter('letter', 'الحرف', 'Letter', 'M'),
        font('lfont', 'خط الحرف', 'Letter font', 'fredoka', ['fredoka', 'titan', 'lemonada', 'bebas', 'abril', 'alfaslab', 'graduate', 'cairo', 'lalezar']),
        txt('name', 'الاسم (بارز فوق الحرف)', 'Name (raised across the letter)', 'ماريا'),
        font('nfont', 'خط الاسم', 'Name font', 'ruqaa', SCRIPT),
        rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 190, 60, 210, 2),
        rng('D', 'سماكة الحرف (مم)', 'Letter depth (mm)', 14, 6, 20),
        rng('rim', 'سمك حافة الحرف (مم)', 'Letter rim width (mm)', 6, 3, 12, 0.5),
        rng('rc', 'نعومة زوايا الحرف (مم)', 'Letter corner rounding (mm)', 5, 1, 9, 0.5),
        rng('ns', 'عرض الاسم نسبة لعرض الحرف', 'Name width as a share of the letter width', 0.8, 0.5, 1.1, 0.05),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 1.2, 0, 3, 0.2),
        rng('ol', 'عرض الحد الداكن حول الاسم (مم)', 'Dark outline round the name (mm)', 2.4, 0.8, 5, 0.2),
        rng('lift', 'بروز الاسم الملوّن (مم)', 'Coloured name stands out by (mm)', 3, 1, 4, 0.2)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#16161a'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'حد الاسم', 'Name outline', '#16161a')),
    ],
    async build(p, S) {
      await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
      const L = S.textItem(p.letter, p.lfont, { height: p.H });
      const name = p.name.trim();
      const N = name ? S.textItem(name, p.nfont, { width: L.w * p.ns }) : null;
      const pad = 3 + p.nb + p.ol;
      const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad }, ...(N ? [{ cx: 0, cy: 0, bw: N.bw, bh: N.bh, pad }] : [])]));
      const Lf = S.round(S.draw(g, c => L.draw(c, 0, 0)), p.rc);
      let frame = S.subtract(Lf, S.offset(Lf, -p.rim));
      const out = [];
      if (N) {
        let Nf = S.draw(g, c => N.draw(c, 0, 0));
        if (p.nb) Nf = S.offset(Nf, p.nb);
        const B = S.offset(Nf, p.ol);
        frame = S.subtract(frame, B);
        out.push(part('حد الاسم', 'outline', p.c3, S.extrude(S.subtract(B, Nf), 0, p.D)));
        out.push(part('الاسم', 'name', p.c2, S.extrude(Nf, 0, p.D + p.lift)));
      }
      out.unshift(part('الحرف', 'letter', p.c1, S.extrude(frame, 0, p.D)));
      return out.filter(Boolean);
    },
  },

  // «ميدالية حرف واسم»: a flat letter keychain with a script name on a light backing.
  keychain: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        letter('letter', 'الحرف', 'Letter', 'N'),
        font('lfont', 'خط الحرف', 'Letter font', 'graduate', COLLEGE),
        rng('H', 'ارتفاع الحرف (مم)', 'Letter height (mm)', 48, 30, 90),
        rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1.25, 1, 1.6, 0.05),
        rng('lbold', 'سُمك خط الحرف (مم) — بالسالب أنحف', 'Letter stroke (mm) — negative = thinner', 1, -3, 3, 0.1),
        rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 1, 0, 3, 0.1),
        txt('name', 'الاسم', 'Name', 'Name'),
        font('nfont', 'خط الاسم', 'Name font', 'pacifico', SCRIPT),
        rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 88, 60, 140, 2),
        rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 62, 30, 85),
        rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 6, -20, 20),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.3, 0, 1.2, 0.1)),
      tab('الشكل', 'Shape',
        rng('T', 'سماكة الحرف (مم)', 'Letter thickness (mm)', 2, 0.8, 5, 0.1),
        rng('rimH', 'ارتفاع الحافة البارزة (مم)', 'Raised rim height (mm)', 0.5, 0, 1.6, 0.1),
        rng('rimW', 'عرض الحافة (مم)', 'Rim width (mm)', 1.1, 0.8, 3, 0.1),
        rng('sw', 'عرض الخلفية الفاتحة حول الاسم (مم)', 'Light backing round the name (mm)', 1.8, 1, 4, 0.1),
        rng('sh', 'ارتفاع الخلفية فوق الحرف (مم)', 'Backing above the letter (mm)', 0.6, 0.4, 2.5, 0.1),
        chk('ring', 'حلقة تعليق فوق', 'Keyring loop on top', true),
        rng('hr', 'نصف قطر الثقب (مم)', 'Hole radius (mm)', 2.2, 1.5, 3.5, 0.1)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8e5bd8'), col('c2', 'خلفية الاسم', 'Name backing', '#f4f1ea'), col('c3', 'الاسم', 'Name', '#1b2a41')),
    ],
    build(p, S) {
      return letterTag(S, { ...p, nameH: 0.6, foot: 0, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
    },
  },

  // «حرف كبير مع اسم (22 سم)»: a large standing letter with a thick name.
  bigLetter: {
    letterKey: 'letter', nameKey: 'name',
    tabs: [
      tab('الحرف والاسم', 'Letter & name',
        sel('style', 'شكل الحرف', 'Style', 'tr', [['tr', 'حرف كلاسيكي واسم سميك ملصوق', 'Classic letter with a thick name on it'], ['ln', 'مثل ميدالية حرف واسم (اسم بخلفية فاتحة)', 'Like the letter keychain (name on a light backing)']]),
        letter('letter', 'الحرف', 'Letter', 'N'),
        font('lfont', 'خط الحرف', 'Letter font', 'abril', ['abril', 'playfair', 'alfaslab', 'graduate', 'titan', 'bebas', 'cairo', 'lalezar']),
        rng('H', 'ارتفاع الحرف (مم) — 220 أو أكثر', 'Letter height (mm) — 220 or more', 220, 220, 250),
        rng('sx', 'عرض الحرف (تمطيط)', 'Letter width (stretch)', 1, 0.8, 1.4, 0.05),
        rng('rc', 'نعومة الزوايا (مم)', 'Corner rounding (mm)', 0.5, 0, 4, 0.5),
        txt('name', 'الاسم', 'Name', 'Nicolas'),
        font('nfont', 'خط الاسم', 'Name font', 'pacifico', SCRIPT),
        rng('nw', 'عرض الاسم % من عرض الحرف', 'Name width, % of the letter width', 105, 60, 150, 5),
        rng('ny', 'مكان الاسم من فوق لتحت %', 'Name position, top to bottom %', 64, 30, 85),
        rng('rot', 'ميلان الاسم (درجة)', 'Name tilt (degrees)', 12, -20, 25),
        rng('nb', 'تسميك خط الاسم (مم)', 'Name stroke bolder by (mm)', 0.8, 0, 3, 0.1)),
      tab('الشكل', 'Shape',
        sel('mode', 'طريقة الطباعة', 'How to print', 'two', [['two', 'جزئين: الحرف لحاله والاسم لحاله ويُلصق', 'Two parts: letter and name printed apart, then glued'], ['one', 'طبعة واحدة بكل الألوان', 'One print with all colours']]),
        rng('D', 'عمق الحرف (مم)', 'Letter depth (mm)', 20, 8, 30),
        rng('nt', 'سماكة الاسم (مم)', 'Name thickness (mm)', 6, 2, 10, 0.5),
        chk('edge', 'حافة بارزة حول الحرف', 'Raised edge round the letter', false),
        rng('rimH', 'ارتفاع الحافة (مم)', 'Edge height (mm)', 1.6, 0.6, 4, 0.1),
        rng('rimW', 'عرض الحافة (مم)', 'Edge width (mm)', 3, 1.5, 8, 0.5),
        rng('sw', 'عرض الخلفية الفاتحة حول الاسم (للشكل الثاني) (مم)', 'Light backing round the name (second style) (mm)', 8, 3, 14, 0.5)),
      tab('الألوان', 'Colours', col('c1', 'الحرف', 'Letter', '#8fcbe8'), col('c2', 'الاسم', 'Name', '#ffffff'), col('c3', 'كتابة الاسم (للشكل الثاني)', 'Name text (second style)', '#1b2a41')),
    ],
    async build(p, S) {
      if (p.style === 'ln') {
        return letterTag(S, { letter: p.letter, lfont: p.lfont, H: p.H, sx: p.sx, lbold: 0, rc: p.rc, name: p.name, nfont: p.nfont,
          nw: p.nw, ny: p.ny, rot: p.rot, nb: p.nb, T: p.D, rimH: p.edge ? p.rimH : 0, rimW: p.rimW, sw: p.sw, sh: 2.5, nameH: 1.2,
          ring: false, hr: 2, foot: 0, c1: p.c1, c2: p.c2, c3: p.c3, labels: ['الحرف', 'خلفية الاسم', 'الاسم'] });
      }
      await Promise.all([S.loadFont(p.lfont, p.letter), S.loadFont(p.nfont, p.name || 'A')]);
      const L = S.textItem(p.letter, p.lfont, { height: p.H, sx: p.sx });
      const name = p.name.trim();
      const N = name ? S.textItem(name, p.nfont, { width: L.w * p.nw / 100, rot: p.rot }) : null;
      const two = p.mode === 'two';
      const ny = two ? -L.h / 2 - 10 - (N?.bh ?? 0) / 2 : L.h / 2 - L.h * p.ny / 100;
      const g = S.grid(box([{ cx: 0, cy: 0, bw: L.w, bh: L.h, pad: 4 }, ...(N ? [{ cx: 0, cy: ny, bw: N.bw, bh: N.bh, pad: 4 + p.nb }] : [])]));
      const Lf = S.round(S.draw(g, c => L.draw(c, 0, 0)), p.rc);
      let Nf = N && S.draw(g, c => N.draw(c, 0, ny));
      if (Nf && p.nb) Nf = S.offset(Nf, p.nb);
      const letterGeo = [S.extrude(Nf && !two ? S.subtract(Lf, Nf) : Lf, 0, p.D)];
      if (p.edge) {
        let rim = S.subtract(Lf, S.offset(Lf, -p.rimW));
        if (Nf && !two) rim = S.subtract(rim, Nf);
        letterGeo.push(S.extrude(rim, p.D - SEAM, p.D + p.rimH));
      }
      return [
        part('الحرف', 'letter', p.c1, S.merge(letterGeo), 'Letter'),
        Nf && part('الاسم', 'name', p.c2, S.extrude(Nf, 0, two ? p.nt : p.D + p.nt), two ? 'Name' : 'Letter'),
      ].filter(Boolean);
    },
  },
};

// ---------- defaults and validation (also used for saved designs) ----------
export const kitDefaults = key => Object.fromEntries(KITS[key].tabs.flatMap(tb => tb.c).map(c => [c.k, c.def]));
export function cleanParams(key, raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const c of KITS[key].tabs.flatMap(tb => tb.c)) {
    const v = o[c.k];
    if (c.type === 'rng') out[c.k] = Number.isFinite(+v) && v !== '' && v !== null ? Math.min(c.max, Math.max(c.min, Math.round(+v / c.step) * c.step)) : c.def;
    else if (c.type === 'sel') out[c.k] = c.opts.some(([x]) => x === v) ? v : c.def;
    else if (c.type === 'font') out[c.k] = c.opts.includes(v) ? v : c.def;
    else if (c.type === 'text') out[c.k] = typeof v === 'string' ? v.slice(0, c.max) : c.def;
    else if (c.type === 'letter') out[c.k] = typeof v === 'string' && LETTER_OK.test(v) ? v : c.def;
    else if (c.type === 'chk') out[c.k] = typeof v === 'boolean' ? v : c.def;
    else if (c.type === 'color') out[c.k] = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : c.def;
    if (c.type === 'rng') out[c.k] = Math.round(out[c.k] * 1000) / 1000;
  }
  return out;
}
