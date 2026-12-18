// ===== Local storage: settings and saved designs (this browser only) =====
// Everything read back is validated, because localStorage can be edited by
// hand, by an older version of the page, or by an extension.
import { COLORS, LETTER_FONT_KEYS, NAME_FONT_KEYS, LIMITS, DEFAULT_DESIGN, PRINTERS, LETTER_OK } from './data.js';
import { KITS, cleanParams } from './kits.js';
export { LETTER_OK };

const SETTINGS_KEY = 'tk.settings';
const DESIGNS_KEY = 'tk.designs';
export const MAX_DESIGNS = 30;

const read = (key, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
};
// Returns false if the browser refused (private mode, quota, disabled storage).
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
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

export function loadDesigns() {
  const list = read(DESIGNS_KEY, []);
  if (!Array.isArray(list)) return [];
  return list.filter(x => x && typeof x.id === 'string' && Number.isFinite(x.savedAt))
    .slice(0, MAX_DESIGNS)
    .map(x => ({ id: x.id, savedAt: x.savedAt, design: cleanDesign(x.design) }));
}
export const saveDesigns = list => write(DESIGNS_KEY, list);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
