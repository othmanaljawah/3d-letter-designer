// ===== Local storage: settings and saved designs (this browser only) =====
// Everything read back is validated, because localStorage can be edited by
// hand, by an older version of the page, or by an extension.
import { COLORS, LETTER_FONT_KEYS, NAME_FONT_KEYS, LIMITS, DEFAULT_DESIGN, PRINTERS, LETTER_OK } from './data.js';
import { KITS, cleanParams } from './kits.js';
export { LETTER_OK };

const SETTINGS_KEY = 'tk.settings';
const DESIGNS_KEY = 'tk.designs';
const DRAFT_KEY = 'tk.draft';
export const MAX_DESIGNS = 30;
// the shape of a saved design record; a record from a newer page (higher v, or a model this page doesn't have) is kept as it is, never rewritten
export const DESIGN_V = 1;

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
// Returns false if the browser refused; storeProblem() then says why: 'quota' (the storage is full)
// or 'blocked' (storage turned off, as in some private windows).
let problem = '';
export const storeProblem = () => problem;
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); problem = ''; return true; } catch (e) {
    problem = e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e?.code === 22 || e?.code === 1014 ? 'quota' : 'blocked';
    return false;
  }
};
const clamp = (v, [lo, hi], d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);

export function cleanDesign(d) {
  const o = d && typeof d === 'object' ? d : {};
  const D = DEFAULT_DESIGN;
  return {
    letter: typeof o.letter === 'string' && LETTER_OK.test(o.letter) ? o.letter : D.letter,
    letterFont: LETTER_FONT_KEYS.includes(o.letterFont) ? o.letterFont : D.letterFont,
    name: typeof o.name === 'string' ? o.name.slice(0, LIMITS.name) : D.name,
    nameFont: NAME_FONT_KEYS.includes(o.nameFont) ? o.nameFont : D.nameFont,
    thickness: Math.round(clamp(o.thickness, LIMITS.thickness, D.thickness) * 10) / 10,
    size: Math.round(clamp(o.size, LIMITS.size, D.size)),
    depth: Math.round(clamp(o.depth, LIMITS.depth, D.depth)),
    color: COLORS.some(([, hex]) => hex === o.color) ? o.color : D.color,
    // a model with its own panel (kits.js) keeps its settings in `params`
    ...(Object.hasOwn(KITS, o.kit) ? { kit: o.kit, params: cleanParams(o.kit, o.params) } : { kit: 'letterName', params: null }),
  };
}

const DEFAULT_SETTINGS = { format: '3mf', inset: true, grid: true, printer: PRINTERS[0].name };
export function loadSettings() {
  const s = read(SETTINGS_KEY, {});
  return {
    format: ['3mf', 'stl', 'zip'].includes(s.format) ? s.format : DEFAULT_SETTINGS.format,
    inset: typeof s.inset === 'boolean' ? s.inset : DEFAULT_SETTINGS.inset,
    grid: typeof s.grid === 'boolean' ? s.grid : DEFAULT_SETTINGS.grid,
    printer: PRINTERS.some(p => p.name === s.printer) ? s.printer : DEFAULT_SETTINGS.printer,
  };
}
export const saveSettings = s => write(SETTINGS_KEY, s);

// A design this page cannot read in full: saved by a newer version, or for a model it doesn't have.
const fromNewer = x => (Number.isFinite(x.v) && x.v > DESIGN_V) || (typeof x.design?.kit === 'string' && x.design.kit !== 'letterName' && !Object.hasOwn(KITS, x.design.kit));
// Each entry keeps the record exactly as stored (`raw`), so writing the list back changes only what was added or deleted:
// fields this page doesn't know (a price, say) and designs it can't open survive an older page.
export function loadDesigns() {
  const list = read(DESIGNS_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(x => x && typeof x.id === 'string' && Number.isFinite(x.savedAt))
    .map(x => (fromNewer(x) ? { id: x.id, savedAt: x.savedAt, design: null, newer: true, raw: x } : { id: x.id, savedAt: x.savedAt, design: cleanDesign(x.design), raw: x }));
}
export const saveDesigns = list => write(DESIGNS_KEY, list.map(e => e.raw ?? { v: DESIGN_V, id: e.id, savedAt: e.savedAt, design: e.design }));

// ---- a backup of the saved designs as a file, and reading one back ----
const FILE_KIND = 'tk-designs';
export const exportDesigns = () => JSON.stringify({ kind: FILE_KIND, v: 1, exportedAt: new Date().toISOString(), designs: loadDesigns().map(e => e.raw) }, null, 1);
// Adds the designs of such a file that are not here yet (by id), newest first, up to MAX_DESIGNS.
// Records are kept as written, like any saved one, and checked again whenever they are read.
// Returns { added, skipped } or { error: 'bad' | 'none' | 'quota' | 'blocked' }.
export function importDesigns(text) {
  let f; try { f = JSON.parse(text); } catch { return { error: 'bad' }; }
  if (!f || f.kind !== FILE_KIND || !Array.isArray(f.designs)) return { error: 'bad' };
  const have = loadDesigns(), ids = new Set(have.map(e => e.id));
  const fresh = f.designs.filter(x => x && typeof x === 'object' && typeof x.id === 'string' && x.id.length <= 40 && Number.isFinite(x.savedAt)
    && x.design && typeof x.design === 'object' && !ids.has(x.id) && ids.add(x.id));
  if (!fresh.length) return { error: 'none' };
  const room = Math.max(0, MAX_DESIGNS - have.length), take = fresh.sort((a, b) => b.savedAt - a.savedAt).slice(0, room);
  const all = [...have.map(e => e.raw), ...take].sort((a, b) => b.savedAt - a.savedAt);
  if (take.length && !write(DESIGNS_KEY, all)) return { error: problem };
  return { added: take.length, skipped: f.designs.length - take.length };
}

// The design being edited and its recent undo steps, written as it changes, so a reload or a closed tab loses nothing.
const DRAFT_STEPS = 20;
export function loadDraft() {
  const d = read(DRAFT_KEY, null);
  if (!d || typeof d !== 'object' || !d.design || typeof d.design !== 'object' || fromNewer(d)) return null;
  const steps = Array.isArray(d.history) ? d.history.filter(h => h && typeof h === 'object' && h.before && h.after) : [];
  return { design: cleanDesign(d.design), history: steps.slice(-DRAFT_STEPS).map(h => ({ before: cleanDesign(h.before), after: cleanDesign(h.after) })) };
}
export const saveDraft = (design, history) => write(DRAFT_KEY, { v: 1, savedAt: Date.now(), design, history: history.slice(-DRAFT_STEPS) });
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
