// ===== Models with their own settings panel (the "letter and name" group) =====
// Each kit has tabs of controls (rendered by script.js) and an async build(p, S)
// that returns print-ready parts in mm, lying flat (z = 0 is the bed).
// S is shapes.js, passed in so this file loads without three.js (store.js uses
// the schemas to validate saved designs).
// Labels are our own wording.
import { LETTER_OK } from './data.js';
import { letterInlay } from './models/letterInlay.js';
import { bilingual } from './models/bilingual.js';
import { frame } from './models/frame.js';
import { keychain } from './models/keychain.js';
import { bigLetter } from './models/bigLetter.js';
import { grip } from './models/grip.js';
import { medallion } from './models/medallion.js';
import { plaque } from './models/plaque.js';
import { markers } from './models/markers.js';
import { calligraphy } from './models/calligraphy.js';
import { standSign } from './models/standSign.js';
import { ornament } from './models/ornament.js';
import { gameBadge } from './models/gameBadge.js';
import { blockKeychain } from './models/blockKeychain.js';
import { cableTag } from './models/cableTag.js';
import { eidCard } from './models/eidCard.js';
import { qrPlaque } from './models/qrPlaque.js';
import { carPlate } from './models/carPlate.js';
import { keyName } from './models/keyName.js';
import { deskOrganiser } from './models/deskOrganiser.js';
import { newborn } from './models/newborn.js';
import { clicker } from './models/clicker.js';
import { spiderWeb } from './models/spiderWeb.js';
import { nfcStand } from './models/nfcStand.js';
import { letterLegs } from './models/letterLegs.js';
import { blockName } from './models/blockName.js';
import { twoWay } from './models/twoWay.js';
import { vase } from './models/vase.js';
import { twoLetters } from './models/twoLetters.js';
import { espressoTray } from './models/espressoTray.js';
import { sweetBox } from './models/sweetBox.js';
import { ramadan } from './models/ramadan.js';
import { hingeName } from './models/hingeName.js';
export { qrPayload, KIT_IMAGES, KIT_FOUND, picLayers } from './models/shared.js';

// Every model, in the order the list shows them. To add one: see docs/ADDING-A-MODEL.md.
export const KITS = {
  letterInlay,
  bilingual,
  frame,
  keychain,
  bigLetter,
  grip,
  medallion,
  plaque,
  markers,
  calligraphy,
  standSign,
  ornament,
  gameBadge,
  blockKeychain,
  cableTag,
  eidCard,
  qrPlaque,
  carPlate,
  keyName,
  deskOrganiser,
  newborn,
  clicker,
  spiderWeb,
  nfcStand,
  letterLegs,
  blockName,
  twoWay,
  vase,
  twoLetters,
  espressoTray,
  sweetBox,
  ramadan,
  hingeName,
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
    else if (c.type === 'img') out[c.k] = '';             // pictures are never saved, so a loaded design has none
    else if (c.type === 'btn' && c.def !== undefined) out[c.k] = Number.isInteger(v) ? Math.min(c.max ?? Infinity, Math.max(0, v)) : c.def;   // a count a button keeps
    if (c.type === 'rng') out[c.k] = Math.round(out[c.k] * 1000) / 1000;
  }
  return out;
}

// ---------- text a model can print ----------
// Arabic, Latin, digits and punctuation: an emoji or another script would come out as a solid blob, or as nothing.
// A control can narrow this (`chars`: the one character allowed), add symbols (`allow`), or be `raw`: text a QR code carries, never drawn.
const DRAWN = /^[\p{Script=Arabic}\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]$/u;
const NOT_DRAWN = /^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]$/u;
// the first character of v that the control cannot print, or ''
export function textBad(c, v) {
  if (c.type !== 'text' || c.raw) return '';
  for (const ch of v) {
    if (/\s/.test(ch) || c.allow?.includes(ch)) continue;
    if (c.chars ? !c.chars.test(ch) : !DRAWN.test(ch) || NOT_DRAWN.test(ch)) return ch;
  }
  return '';
}
// why a name from the name list does not suit this model's name field: 'long', 'chars', or '' when it does
export function nameProblem(key, name) {
  const c = KITS[key].nameKey && KITS[key].tabs.flatMap(tb => tb.c).find(x => x.k === KITS[key].nameKey);
  if (!c || c.type !== 'text') return '';
  return [...name].length > c.max ? 'long' : textBad(c, name) ? 'chars' : '';
}
