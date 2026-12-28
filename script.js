// ===== App shell: UI wiring, design state, 3D preview and export =====
import { t, getLang, setLang } from './i18n.js';
import { MODELS, DEFAULT_MODEL, COLORS, PRINTERS, DEFAULT_DESIGN, TEMPLATES, FONTS as KIT_FONTS } from './data.js';
import { KITS, kitDefaults, KIT_IMAGES, KIT_FOUND, textBad, nameProblem } from './kits.js';
import { LETTER_OK, cleanDesign, loadSettings, saveSettings, loadDraft, saveDraft } from './store.js';
import { analyse as standAnalyse, step as standStep, side as standSide } from './stand.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
// Same condition as the mobile block in styles.css.
const MOBILE = matchMedia('(max-width: 800px), (max-height: 520px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

setLang(getLang());   // applies the saved language (and fills every data-i18n text)

// ===== Toast =====
const toast = $('#toast');
let toastTimer;
export function showToast(msg, ms = Math.max(2600, msg.length * 55)) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), ms);
}

// ===== Settings (stored in this browser) =====
const settings = loadSettings();
const settingsListeners = [];
function updateSettings(patch) {
  Object.assign(settings, patch);
  saveSettings(settings);
  settingsListeners.forEach(fn => fn(settings));
}
const onSettings = fn => { settingsListeners.push(fn); fn(settings); };

// ===== Model library =====
const mods = $('#mods');
const favs = new Set();
let activeModel = DEFAULT_MODEL;
const search = $('#msearch');
const favOnly = $('#favonly');
const empty = $('#mempty');
const modelName = i => MODELS[i][getLang() === 'en' ? 1 : 0];

function renderModels() {
  mods.replaceChildren(...MODELS.map((m, i) => {
    const row = document.createElement('div');
    row.className = 'mrow';
    row.dataset.i = i;
    const mb = Object.assign(document.createElement('button'), { type: 'button', className: 'mb' + (i === activeModel ? ' on' : ''), textContent: modelName(i) });
    mb.setAttribute('aria-pressed', i === activeModel);
    // models not built yet say so instead of showing a version
    const ver = Object.assign(document.createElement('span'), { className: 'ver' + (m[3] ? '' : ' soon'), textContent: m[3] ? 'v' + m[2] : t('model.soon') });
    const on = favs.has(i);
    const fav = Object.assign(document.createElement('button'), { type: 'button', className: 'fav' + (on ? ' on' : ''), textContent: on ? '★' : '☆' });
    fav.setAttribute('aria-pressed', on);
    fav.setAttribute('aria-label', t(on ? 'model.remove' : 'model.add', { name: modelName(i) }));
    row.append(mb, ver, fav);
    return row;
  }));
  sortFavs();
  filterModels();
}
// The favourites come first (each group in its usual order).
function sortFavs() {
  const rows = [...mods.children].sort((a, b) => a.dataset.i - b.dataset.i);
  mods.append(...rows.filter(r => favs.has(+r.dataset.i)), ...rows.filter(r => !favs.has(+r.dataset.i)));
}

// A model the pointer rests on (a finger: touches; or the keyboard reaches) starts building meanwhile,
// where nothing else is building, so a click on it finds it done or under way. Not a finger that scrolls.
let warmTimer = 0;
const warmRow = (e, wait) => {
  const row = e.target.closest?.('.mb') && e.target.closest('.mrow');
  clearTimeout(warmTimer);
  if (!row) return;
  const i = +row.dataset.i;
  warmTimer = setTimeout(() => { if (i !== activeModel && MODELS[i][3]) app.warmKit?.(MODELS[i][3]); }, wait);
};
mods.addEventListener('pointerover', e => warmRow(e, e.pointerType === 'mouse' ? 150 : 80));
mods.addEventListener('focusin', e => warmRow(e, 150));
for (const ev of ['pointerleave', 'pointercancel']) mods.addEventListener(ev, () => clearTimeout(warmTimer));

mods.addEventListener('click', e => {
  clearTimeout(warmTimer);
  const row = e.target.closest('.mrow'); if (!row) return;
  const i = +row.dataset.i;
  if (e.target.closest('.mb')) {
    if (!MODELS[i][3]) { showToast(t('model.soon.toast', { name: modelName(i) })); return; }
    if (MOBILE.matches) setSheet(false);
    if (i !== activeModel) selectModel(i);
  }
  const fav = e.target.closest('.fav');
  if (fav) {
    const on = !favs.has(i);
    on ? favs.add(i) : favs.delete(i);
    fav.setAttribute('aria-pressed', on);
    fav.classList.toggle('on', on);
    fav.textContent = on ? '★' : '☆';
    fav.setAttribute('aria-label', t(on ? 'model.remove' : 'model.add', { name: modelName(i) }));
    sortFavs();
    fav.focus();                                 // the row moved; keep the focus on its star
    row.scrollIntoView({ block: 'nearest' });
    filterModels();
  }
});

// Arabic-aware matching: ignore diacritics and common spelling variants.
const norm = s => s.normalize('NFKC').toLowerCase()
  .replace(/[ً-ٰٟـ]/g, '')   // tashkeel + tatweel
  .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
  .replace(/\s+/g, ' ').trim();

function markModel(i) {
  activeModel = i;
  $$('.mrow').forEach(r => { const b = r.querySelector('.mb'), on = +r.dataset.i === i; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}
// Switching model is a design change like any other, so «تراجع» can undo it.
function selectModel(i) {
  const kit = MODELS[i][3], k = KITS[kit];
  let params = kit === 'letterName' ? null : (kitState[kit] ?? kitDefaults(kit));
  // the name the customer typed follows them to the next model, where that model can print it
  if (params && sharedName && k.nameKey && k.carryName !== false && !nameProblem(kit, sharedName)) params = { ...params, [k.nameKey]: sharedName };
  return app.setDesign({ ...getDesign(), kit, params });
}

function filterModels() {
  const q = norm(search.value);
  const onlyFav = favOnly.getAttribute('aria-pressed') === 'true';
  let shown = 0;
  $$('.mrow').forEach(r => {
    const i = +r.dataset.i;
    // search matches either language, so a name typed in Arabic still works in the English UI
    const ok = (!q || norm(MODELS[i][0]).includes(q) || norm(MODELS[i][1]).includes(q)) && (!onlyFav || favs.has(i));
    r.hidden = !ok;
    if (ok) shown++;
  });
  empty.hidden = shown > 0;
  mods.hidden = shown === 0;
  if (!shown) empty.textContent = onlyFav && !q ? t('model.empty.fav') : t('model.empty.q', { q: search.value.trim() });
}
search.addEventListener('input', filterModels);
favOnly.addEventListener('click', () => {
  favOnly.setAttribute('aria-pressed', favOnly.getAttribute('aria-pressed') !== 'true');
  filterModels();
});

// ⤢ widen the model list (desktop; the mobile sheet is already full width)
const appEl = $('#app'), wideBtn = $('#widelist');
function setWide(on) {
  appEl.classList.toggle('wide-rail', on);
  wideBtn.setAttribute('aria-pressed', on);
  const label = t(on ? 'list.collapse' : 'list.expand');
  wideBtn.setAttribute('aria-label', label); wideBtn.title = label;
  wideBtn.textContent = on ? '⤡' : '⤢';
}
wideBtn.addEventListener('click', () => setWide(!appEl.classList.contains('wide-rail')));

// ===== Top nav + mobile models sheet =====
const rail = $('#rail');
const navModels = $('#topnav [data-tn=models]');
const navTools = $('#topnav [data-tn=tools]');
function setNav(active) {
  [navModels, navTools].forEach(b => {
    const on = b.dataset.tn === active;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
  });
}
// The side list shows either the models or the tools (its own tabs, made in tools.js); both top-bar
// buttons switch it. railPick is tools.js's switch, set once that file has loaded.
let railTab = 'models', railPick = () => {};
const showRail = which => { railTab = which; railPick(which === 'tools'); };
document.addEventListener('railtab', e => { railTab = e.detail; if (!MOBILE.matches || rail.classList.contains('sheet')) setNav(railTab); });
// phones: the list is a sheet over the settings, opened on the models or the tools
function setSheet(open) {
  rail.classList.toggle('sheet', open);
  navModels.setAttribute('aria-expanded', open && railTab === 'models');
  navTools.setAttribute('aria-expanded', open && railTab === 'tools');
  setNav(open ? railTab : null);
  if (open && railTab === 'models') search.focus({ preventScroll: true });
}
function syncLayout() {
  if (MOBILE.matches) { setSheet(rail.classList.contains('sheet')); }
  else { rail.classList.remove('sheet'); navModels.removeAttribute('aria-expanded'); navTools.removeAttribute('aria-expanded'); setNav(railTab); }
}
MOBILE.addEventListener('change', syncLayout);
syncLayout();

// Briefly highlight a panel, so a click on its nav button visibly does something.
const flash = el => { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
// a top-bar button shows its list; on phones a second tap on the same one closes the sheet
const navTo = which => {
  const again = rail.classList.contains('sheet') && railTab === which;
  showRail(which);
  if (MOBILE.matches) { setSheet(!again); return false; }
  setNav(which); flash(rail); return true;
};
navModels.addEventListener('click', () => {
  if (!navTo('models')) return;
  // desktop: show the chosen model and focus search
  mods.querySelector('.mb.on')?.scrollIntoView({ block: 'nearest' });
  search.focus({ preventScroll: true });
});
navTools.addEventListener('click', () => {
  if (!navTo('tools')) return;
  $('#rail .tcard')?.focus();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && rail.classList.contains('sheet') && !document.querySelector('dialog[open]')) { setSheet(false); (railTab === 'tools' ? navTools : navModels).focus(); }
});

// ===== Flyout tabs (WAI-ARIA tabs pattern) =====
// The tabs change with the model (see renderKitPanel), so they are looked up live.
const tabsNow = () => $$('#tabs [data-sec]').filter(x => !x.hidden);
function initTab(tb) {
  tb.setAttribute('role', 'tab');
  tb.id = `tab-${tb.dataset.sec}`;
  tb.setAttribute('aria-controls', `panel-${tb.dataset.sec}`);
}
function initPanel(p) {
  p.setAttribute('role', 'tabpanel');
  p.id = `panel-${p.dataset.sec}`;
  p.setAttribute('aria-labelledby', `tab-${p.dataset.sec}`);
}
$$('#tabs [data-sec]').forEach(initTab);
$$('.sec').forEach(initPanel);
function selectTab(tb, focus) {
  tabsNow().forEach(x => {
    const on = x === tb;
    x.classList.toggle('on', on);
    x.setAttribute('aria-selected', on);
    x.tabIndex = on ? 0 : -1;
  });
  $$('.sec').forEach(p => p.classList.toggle('on', p.dataset.sec === tb.dataset.sec));
  if (focus) tb.focus();
  tb.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('#tabs').addEventListener('click', e => { const tb = e.target.closest('[data-sec]'); if (tb) selectTab(tb); });
$('#tabs').addEventListener('keydown', e => {
  const tabs = tabsNow(), i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  // ArrowLeft moves to the next tab in RTL and the previous one in LTR.
  const rtl = document.documentElement.dir === 'rtl';
  const step = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
  if (step) { e.preventDefault(); selectTab(tabs[(i + step + tabs.length) % tabs.length], true); }
  if (e.key === 'Home') { e.preventDefault(); selectTab(tabs[0], true); }
  if (e.key === 'End') { e.preventDefault(); selectTab(tabs.at(-1), true); }
});
selectTab(tabsNow().find(x => x.classList.contains('on')) || tabsNow()[0]);

// A row that scrolls sideways (the viewer's buttons on a phone) fades at each edge that hides more.
function edgeFade(el) {
  const upd = () => {
    const max = el.scrollWidth - el.clientWidth, x = Math.abs(el.scrollLeft);
    el.classList.toggle('more-s', max > 1 && x > 1);
    el.classList.toggle('more-e', max > 1 && x < max - 1);
  };
  el.addEventListener('scroll', upd, { passive: true });
  const ro = new ResizeObserver(upd); ro.observe(el); [...el.children].forEach(c => ro.observe(c));
  upd();
}
edgeFade($('.vtools'));

// ===== Form controls =====
const letterIn = $('#letter');
const letterErr = $('#letter-err');
const letterHint = $('#letter-hint');
const nameIn = $('#nameIn');
const fontSel = $('#letterFont');
const nameSel = $('#nameFont');
const thkIn = $('#thk'), widthIn = $('#w'), depthIn = $('#d');
const dimsOut = $('#dims'), fitOut = $('#fitnote'), sumOut = $('#sumLine');
const isArabic = ch => /[\u0600-\u06FF]/.test(ch);
function readLetter() {
  const v = letterIn.value.replace(/[\u064B-\u065F\u0670]/g, '').trim();   // ignore tashkeel
  let msg = '';
  if (!v) msg = t('f.letter.empty');
  else if (!LETTER_OK.test(v)) msg = t('f.letter.bad', { v });
  letterErr.textContent = msg;
  letterErr.hidden = !msg;
  letterIn.setAttribute('aria-invalid', !!msg);
  return msg ? null : v;
}
const setRange = (el, v) => { el.value = v; document.getElementById({ thk: 'thkv', w: 'wv', d: 'dv' }[el.id]).textContent = el.value; };

// ===== Models with their own settings panel (kits.js) =====
// 'letterName' is the original panel in index.html; any other kit replaces the
// tabs with its own, built from its control list.
const kitState = {};                // kit → its settings, kept while switching models
let sharedName = '';                // the name last typed in a model's name field, carried to the next model picked
let activeKit = 'letterName';
let kitRebuild = () => {};          // the 3D branch replaces it
const fbody = $('.fbody');
const langIdx = () => (getLang() === 'en' ? 1 : 0);
const kitControls = kit => KITS[kit].tabs.flatMap(tb => tb.c);
// the first «اسم فوق حرف» panel has no row in the list any more: it opens only for designs saved with it
const kitName = kit => (kit === 'letterName' ? ['حرف واسم (النسخة الأولى)', 'Letter & name (first version)'][langIdx()] : modelName(MODELS.findIndex(m => m[3] === kit)));
function kitValueText(c, v) {
  if (c.secret) return v ? '••••' : t('chg.empty');            // e.g. a Wi-Fi password is never shown in the history
  if (c.type === 'chk') return t(v ? 'chg.on' : 'chg.off');
  if (c.type === 'sel') return c.opts.find(o => o[0] === v)?.[1 + langIdx()] ?? v;
  if (c.type === 'font') return KIT_FONTS[v]?.[langIdx() ? 'en' : 'ar'] ?? v;
  return v === '' ? t('chg.empty') : String(v);
}
function controlEl(kit, c, v) {
  const lab = document.createElement('label');
  const name = Object.assign(document.createElement('span'), { textContent: c.label[langIdx()] });
  let input;
  if (c.type === 'rng') {
    lab.className = 'rng';
    const head = document.createElement('span');
    head.append(name, ' ', Object.assign(document.createElement('b'), { textContent: v }));
    input = Object.assign(document.createElement('input'), { type: 'range', min: c.min, max: c.max, step: c.step, value: v });
    lab.append(head, input);
  } else if (c.type === 'sel' || c.type === 'font') {
    input = document.createElement('select');
    for (const o of c.opts) input.append(c.type === 'font' ? new Option(KIT_FONTS[o][langIdx() ? 'en' : 'ar'], o) : new Option(o[1 + langIdx()], o[0]));
    input.value = v;
    lab.append(name, input);
  } else if (c.type === 'chk') {
    lab.className = 'chk';
    input = Object.assign(document.createElement('input'), { type: 'checkbox', checked: v });
    lab.append(input, name);
  } else if (c.type === 'img') {
    // the picture stays in this page only: it is not saved with the design
    input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
    const note = Object.assign(document.createElement('small'), { textContent: v || t('kit.img.none') });
    lab.append(name, input, note);
  } else if (c.type === 'btn') {
    lab.className = 'btn';
    input = Object.assign(document.createElement('button'), { type: 'button', textContent: c.label[langIdx()] });
    lab.append(input);
  } else if (c.type === 'report') {
    // text the model works out on each build (e.g. how steadily it stands); filled by showWhen()
    lab.className = 'report';
    input = document.createElement('output');
    lab.append(input);
  } else if (c.type === 'color') {
    lab.className = 'clr';
    input = Object.assign(document.createElement('input'), { type: 'color', value: v || c.auto?.() || '#000000' });
    lab.append(name, input);
  } else {
    input = Object.assign(document.createElement('input'), { type: 'text', value: v, maxLength: c.type === 'letter' ? 1 : c.max, autocomplete: 'off', spellcheck: false });
    lab.append(name, input);
    if (c.type === 'letter' || (c.type === 'text' && !c.raw)) {
      const err = Object.assign(document.createElement('small'), { className: 'err', hidden: true });
      err.setAttribute('role', 'alert');
      lab.append(err);
    }
  }
  input.id = `k-${kit}-${c.k}`;
  input.dataset.k = c.k;
  return lab;
}
function renderKitPanel(tabIndex = 0) {
  $$('[data-kit]').forEach(e => e.remove());
  const legacy = activeKit === 'letterName';
  $$('#tabs [data-sec]').forEach(b => { b.hidden = !legacy; });
  if (legacy) { selectTab($$('#tabs [data-sec]').find(x => x.classList.contains('on')) || $('#tabs [data-sec=text]')); return; }
  KITS[activeKit].tabs.forEach((tb, n) => {
    const sec = `${activeKit}-${n}`;
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: tb.t[langIdx()] });
    const p = Object.assign(document.createElement('section'), { className: 'sec' });
    b.dataset.sec = p.dataset.sec = sec;
    b.dataset.kit = p.dataset.kit = activeKit;
    p.append(Object.assign(document.createElement('h2'), { textContent: tb.t[langIdx()] }), ...tb.c.map(c => controlEl(activeKit, c, kitState[activeKit][c.k])));
    $('#tabs').append(b); fbody.append(p);
    initTab(b); initPanel(p);
  });
  const tabs = tabsNow();
  selectTab(tabs[Math.min(Math.max(0, tabIndex), tabs.length - 1)]);
  showWhen();
}
// A picture picked in an image control: decoded in the page (no upload anywhere), kept in memory.
async function loadKitImage(kit, c, el) {
  const file = el.files[0], note = el.parentElement.querySelector('small');
  if (!file) return;
  try {
    if (file.size > 8e6) throw new Error('too big');
    KIT_IMAGES.set(`${kit}.${c.k}`, await createImageBitmap(file));
  } catch { showToast(t('kit.img.bad')); el.value = ''; return; }
  const v = file.name.slice(0, 60);
  note.textContent = v;
  kitState[kit][c.k] = v;
  // colours picked by hand for the last picture do not carry over to a new one
  for (const x of kitControls(kit)) if (x.auto) kitState[kit][x.k] = '';
  kitRebuild();
}
// Controls with `when` show only while it holds (e.g. the Wi-Fi fields for a Wi-Fi code).
function showWhen() {
  const p = kitState[activeKit];
  for (const c of kitControls(activeKit)) {
    if (c.when) $(`#k-${activeKit}-${c.k}`).closest('label').hidden = !c.when(p);
    // a colour left to the model shows what the model found (e.g. a colour from the picture)
    if (c.auto && !p[c.k]) { const v = c.auto(); if (v) $(`#k-${activeKit}-${c.k}`).value = v; }
    if (c.type === 'report') $(`#k-${activeKit}-${c.k}`).textContent = c.text(KIT_FOUND.get(activeKit), p, langIdx()) ?? '';
  }
  // a whole tab can depend on the settings too (e.g. picture editing only for a picture)
  KITS[activeKit].tabs.forEach((tb, n) => {
    if (!tb.when) return;
    const b = $(`#tabs [data-sec="${activeKit}-${n}"]`), off = !tb.when(p);
    b.hidden = off;
    if (off && b.classList.contains('on')) selectTab(tabsNow()[0]);
  });
}
// a button control changes several settings at once
fbody.addEventListener('click', e => {
  const el = e.target.closest('button[data-k]');
  if (!el || !el.closest('[data-kit]')) return;
  const c = kitControls(activeKit).find(x => x.k === el.dataset.k);
  Object.assign(kitState[activeKit], c.act(kitState[activeKit], KIT_FOUND.get(activeKit)));
  renderKitPanel(tabsNow().findIndex(x => x.classList.contains('on')));
  $(`#k-${activeKit}-${c.k}`).focus();
  kitRebuild();
});
fbody.addEventListener('input', e => {
  const el = e.target;
  if (!el.dataset.k || !el.closest('[data-kit]')) return;
  const c = kitControls(activeKit).find(x => x.k === el.dataset.k);
  if (c.type === 'img') { loadKitImage(activeKit, c, el); return; }
  let v = c.type === 'chk' ? el.checked : el.value;
  if (c.type === 'rng') { v = +v; el.previousElementSibling.querySelector('b').textContent = v; }
  if (c.type === 'letter') {
    v = v.replace(/[\u064B-\u065F\u0670]/g, '').trim();
    const err = el.parentElement.querySelector('.err');
    const msg = !v ? t('f.letter.empty') : LETTER_OK.test(v) ? '' : t('f.letter.bad', { v });
    err.textContent = msg; err.hidden = !msg; el.setAttribute('aria-invalid', !!msg);
    if (msg) return;
  }
  if (c.type === 'text' && !c.raw) {
    // a character the model cannot print is caught here, before it becomes a blob in the file
    const bad = textBad(c, v), err = el.parentElement.querySelector('.err');
    const msg = bad ? t(c.chars ? 'f.text.only' : 'f.text.bad', { v: bad }) : '';
    err.textContent = msg; err.hidden = !msg; el.setAttribute('aria-invalid', !!msg);
    if (msg) return;
  }
  kitState[activeKit][c.k] = v;
  if (c.k === KITS[activeKit].nameKey && KITS[activeKit].carryName !== false) sharedName = v === c.def ? '' : v.trim();   // a model's own default is nobody's name
  // a preset sets several controls at once, so the panel is drawn again
  if (c.presets?.[v]) { Object.assign(kitState[activeKit], c.presets[v]); renderKitPanel(tabsNow().findIndex(x => x.classList.contains('on'))); $(`#k-${activeKit}-${c.k}`).focus(); }
  else showWhen();
  // a text field is rebuilt once typing pauses, so a slow model doesn't hold up every letter
  const typed = (el.tagName === 'TEXTAREA' || el.type === 'text') && c.type !== 'letter';
  kitRebuild(typed ? 500 : 160);
});

// colour swatches
const swatches = $('#swatches');
function renderSwatches() {
  const cur = swatches.querySelector('.on')?.dataset.color ?? DEFAULT_DESIGN.color;
  swatches.replaceChildren(...COLORS.map(([key, hex]) => {
    const b = Object.assign(document.createElement('button'), { type: 'button' });
    b.style.setProperty('--c', hex);
    b.dataset.color = hex;
    b.setAttribute('aria-label', t('c.' + key));
    b.classList.toggle('on', hex === cur);
    b.setAttribute('aria-pressed', hex === cur);
    return b;
  }));
}
renderSwatches();
const currentColor = () => swatches.querySelector('.on')?.dataset.color ?? DEFAULT_DESIGN.color;
function selectSwatch(hex) {
  $$('#swatches button').forEach(x => { const on = x.dataset.color === hex; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
}

// ===== Design state =====
export function getDesign() {
  return {
    letter: letterIn.value.replace(/[\u064B-\u065F\u0670]/g, '').trim(),
    letterFont: fontSel.value, name: nameIn.value, nameFont: nameSel.value,
    thickness: +thkIn.value, size: +widthIn.value, depth: +depthIn.value, color: currentColor(),
    kit: activeKit, params: activeKit === 'letterName' ? null : { ...kitState[activeKit] },
  };
}
const LEGACY_KEYS = Object.keys(DEFAULT_DESIGN).filter(k => k !== 'kit' && k !== 'params');
const sameDesign = (a, b) => LEGACY_KEYS.every(k => a[k] === b[k]) && a.kit === b.kit && JSON.stringify(a.params) === JSON.stringify(b.params);

// ===== Change history (undo) =====
const HIST_MAX = 50;
const history = [];               // [{ before, after }]
let lastSnap = getDesign();
let histTimer = 0, histPaused = false;
const histList = $('#hist'), histEmpty = $('#histEmpty'), undoBtn = $('#undo');

function valueText(k, v) {
  if (k === 'letterFont') return t('font.' + v);
  if (k === 'nameFont') return t('nfont.' + v);
  if (k === 'color') return t('c.' + (COLORS.find(([, hex]) => hex === v)?.[0] ?? 'navy'));
  if (k === 'size' || k === 'depth' || k === 'thickness') return `${v} ${getLang() === 'en' ? 'mm' : 'مم'}`;
  return v === '' ? t('chg.empty') : v;
}
function changeText({ before, after }) {
  const arrow = getLang() === 'en' ? '→' : '←';
  if (before.kit !== after.kit) return `${t('chg.model')}: ${kitName(before.kit)} ${arrow} ${kitName(after.kit)}`;
  const keys = LEGACY_KEYS.filter(k => before[k] !== after[k]);
  const pk = after.params ? kitControls(after.kit).filter(c => before.params?.[c.k] !== after.params[c.k]) : [];
  if (keys.length + pk.length !== 1) return t('chg.many', { n: keys.length + pk.length });
  if (pk.length) { const c = pk[0]; return `${c.label[langIdx()]}: ${kitValueText(c, before.params[c.k])} ${arrow} ${kitValueText(c, after.params[c.k])}`; }
  const k = keys[0];
  return `${t('chg.' + k)}: ${valueText(k, before[k])} ${arrow} ${valueText(k, after[k])}`;
}
function renderHistory() {
  histList.replaceChildren(...history.slice(-6).reverse().map(h => {
    const li = document.createElement('li');
    li.textContent = changeText(h);           // user text, so textContent only
    return li;
  }));
  histEmpty.hidden = history.length > 0;
  undoBtn.disabled = history.length === 0;
}
function pushHistory(before, after) {
  history.push({ before, after });
  if (history.length > HIST_MAX) history.shift();
  renderHistory();
}
function commitHistory() {
  clearTimeout(histTimer); histTimer = 0;
  if (histPaused) return;
  const cur = getDesign();
  if (!LETTER_OK.test(cur.letter)) return;      // wait until the letter is valid again
  if (!sameDesign(cur, lastSnap)) { pushHistory(lastSnap, cur); lastSnap = cur; keepDraft(); }
}
// the design and its undo steps are kept in this browser as they change (once the page has opened what was kept before)
let draftOn = false;
const keepDraft = () => { if (draftOn) saveDraft(lastSnap, history); };
addEventListener('pagehide', () => { commitHistory(); keepDraft(); });
const scheduleHistory = () => { if (histPaused) return; clearTimeout(histTimer); histTimer = setTimeout(commitHistory, 700); };
$('#fly').addEventListener('input', scheduleHistory);
$('#fly').addEventListener('change', scheduleHistory);
swatches.addEventListener('click', scheduleHistory);
renderHistory();

// ===== Default download format (from settings) =====
const expBtn = $('#exp'), expBadge = $('#expBadge');
onSettings(s => {
  expBtn.dataset.format = s.format;
  expBadge.textContent = t('dl.badge.' + s.format);
  $$('.morel [data-format]').forEach(b => { b.hidden = b.dataset.format === s.format; });
});

// ===== Printer menus =====
const printerSel = $('#printer'), makerSel = $('#maker');
const MAKERS = [...new Set(PRINTERS.map(p => p.maker))];
function renderPrinters() {
  const maker = makerSel.value || 'all';
  makerSel.replaceChildren(new Option(t('tb.maker.all'), 'all'), ...MAKERS.map(m => new Option(m === 'Other' ? ['أخرى (مقاس السرير)', 'Other (bed size)'][langIdx()] : m, m)));
  makerSel.value = MAKERS.includes(maker) ? maker : 'all';
  const list = PRINTERS.filter(p => makerSel.value === 'all' || p.maker === makerSel.value);
  printerSel.replaceChildren(...list.map(p => new Option(p.name, p.name)));
  printerSel.value = list.some(p => p.name === settings.printer) ? settings.printer : list[0].name;
}
renderPrinters();
const currentPrinter = () => PRINTERS.find(p => p.name === printerSel.value) ?? PRINTERS[0];

// ===== Shared download helper =====
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export const sizeText = bytes => {
  const mb = bytes / 1048576;
  return mb < 0.1 ? t('size.kb', { n: Math.ceil(bytes / 1024) }) : t('size.mb', { n: mb.toFixed(1) });
};

// ===== 3D viewport =====
const stage = $('#stage');
const canvas = $('#view');
const UNIT_MM = 40;            // 1 scene unit = 40 mm
const NAME_DEPTH_MM = 3;       // printed name thickness
const NAME_GAP_MM = 8;         // gap between letter and name on the build plate
let THREE, OrbitControls, FontLoader, Font, EXP, SH;
try {
  // (all asked for at once: one after another, each waited a round trip for the one before)
  let OC, FL;
  [THREE, OC, FL, EXP, SH] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js'),
    import('three/addons/loaders/FontLoader.js'), import('./export.js'), import('./shapes.js')]);
  ({ OrbitControls } = OC); ({ FontLoader, Font } = FL);
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL unavailable');
} catch (err) {
  console.warn('3D preview unavailable:', err);
  THREE = null;
}
$('#retry3d').addEventListener('click', () => location.reload());

// ---- download buttons ----
const expBtns = $$('[data-format]');
const expLbl = $('#exp .lbl');
let exportFn = null;
const busy = { on: false };       // shared with the name-list export
expBtns.forEach(b => b.addEventListener('click', async () => {
  if (busy.on) return;                        // ignore double clicks
  if (!exportFn) { showToast(t('dl.no3d')); return; }
  if (activeKit === 'letterName' && !readLetter()) {
    selectTab($('#tabs [data-sec=text]'));
    letterIn.focus();
    showToast(t('dl.fixLetter'));
    return;
  }
  // a text field still showing an error is not in the model yet: the file would not match what is typed
  const badText = activeKit !== 'letterName' && $$('[data-kit] [aria-invalid="true"]').find(x => !x.closest('label').hidden);
  if (badText) {
    selectTab($(`#tabs [data-sec="${badText.closest('section').dataset.sec}"]`));
    badText.focus();
    showToast(t('f.text.fix'));
    return;
  }
  busy.on = true;
  expBtns.forEach(x => { x.disabled = true; x.setAttribute('aria-busy', 'true'); });
  expLbl.textContent = t('dl.busy');
  await new Promise(r => setTimeout(r, 30));  // let the busy state paint
  try {
    const { blob, filename, note } = await exportFn(b.dataset.format);
    saveBlob(blob, filename);
    showToast(t('dl.done', { file: filename, size: sizeText(blob.size) }) + (note ? ' ' + note : ''));
  } catch (err) {
    if (!err.kitMsg) console.error(err);
    showToast(t(err.kitMsg ?? 'dl.fail'));   // a model's own reason (content too long, nothing to print) says what to change
  } finally {
    busy.on = false;
    expBtns.forEach(x => { x.disabled = false; x.removeAttribute('aria-busy'); });
    expLbl.textContent = t('dl.main');
  }
}));

// Fonts for the «خط الاسم» menu (all SIL Open Font License, copies in vendor/fonts,
// see SOURCE-COMMIT.txt). Tajawal is the page font from styles.css; the others load
// when first chosen.
const FONTS = 'vendor/fonts/';
const NAME_FONTS = {
  tajawal: { family: 'Tajawal', weight: 800 },
  lalezar: { family: 'NF Lalezar', weight: 400, url: FONTS + 'Lalezar-Regular.ttf' },
  rakkas:  { family: 'NF Rakkas', weight: 400, url: FONTS + 'Rakkas-Regular.ttf' },
  ruqaa:   { family: 'NF Aref Ruqaa', weight: 700, url: FONTS + 'ArefRuqaa-Bold.ttf' },
};
const nameFontSpec = (f, size) => `${f.weight} ${size}px "${f.family}", Tajawal, sans-serif`;
// Resolves once the font can draw `text`; rejects (and allows a retry) if it can't be fetched.
function loadNameFont(f, text = 'اسم Name') {
  if (f.url && !f.face) {
    f.loading ??= (async () => {
      const face = new FontFace(f.family, `url(${f.url})`, { weight: String(f.weight) });
      await face.load();
      document.fonts.add(face);
      f.face = face;
    })().finally(() => { f.loading = null; });
    return f.loading.then(() => document.fonts.load(nameFontSpec(f, 40), text));
  }
  return document.fonts.load(nameFontSpec(f, 40), text);
}

// Name drawing shared by the preview label, the printable name and the fit check.
let thickness = +thkIn.value, nameFontKey = 'tajawal';
function drawName(c, W, H, shadow, text = nameIn.value.trim()) {
  c.clearRect(0, 0, W, H);
  if (!text) return;
  const nf = NAME_FONTS[nameFontKey];
  let size = Math.round(H * 0.6);
  c.font = nameFontSpec(nf, size);
  // stroke adds `thickness` mm on each side of the letters, at the printed name width
  const pad = 2 * thickness * W / (+widthIn.value * 1.2);
  const w = c.measureText(text).width + pad * 2;
  if (w > W * 0.94) { size = Math.floor(size * W * 0.94 / w); c.font = nameFontSpec(nf, size); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // base direction from the first strong character, so "Sara عائشة" keeps its order
  const strong = text.match(/[A-Za-z\u0600-\u06FF]/)?.[0] ?? 'ا';
  c.direction = isArabic(strong) ? 'rtl' : 'ltr';
  c.lineJoin = 'round';
  if (shadow) { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowOffsetY = H / 32; }
  c.strokeStyle = c.fillStyle = '#ffffff';
  c.lineWidth = pad;
  c.strokeText(text, W / 2, H / 2 + H / 32);
  c.fillText(text, W / 2, H / 2 + H / 32);
}
// Printed name size in mm, measured from the same drawing the export uses.
const nameProbe = document.createElement('canvas');
nameProbe.width = 448; nameProbe.height = 112;
function nameBoxMM(text = nameIn.value.trim()) {
  if (!text) return null;
  const c = nameProbe.getContext('2d', { willReadFrequently: true });
  drawName(c, 448, 112, false, text);
  const a = c.getImageData(0, 0, 448, 112).data;
  let x0 = 448, x1 = -1, y0 = 112, y1 = -1;
  for (let y = 0; y < 112; y++) for (let x = 0; x < 448; x++) if (a[(y * 448 + x) * 4 + 3] >= 128) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  const px = +widthIn.value * 1.2 / 448;
  return { w: (x1 - x0 + 1) * px, h: (y1 - y0 + 1) * px };
}

// ----- the app interface used by panels.js (dialogs) -----
// called after the model or its size changes (the price follows it)
const modelHooks = [];
export const app = {
  onModel: fn => modelHooks.push(fn),
  t, showToast, saveBlob, sizeText, settings, updateSettings, getDesign,
  busy, isReady: () => !!exportFn,
  setDesign: async d => applyDesignToControls(cleanDesign(d)),
  exportDesign: (format, opts) => exportFn(format, opts),
  nameProblem: name => (activeKit === 'letterName' ? '' : nameProblem(activeKit, name)),
  nameMax: () => KITS[activeKit]?.tabs.flatMap(tb => tb.c).find(x => x.k === KITS[activeKit].nameKey)?.max,
  setLang,
  currentBed: () => currentPrinter().bed,
  printerName: () => currentPrinter().name,
  // pick a printer from elsewhere (the split tool): the same as choosing it in the menu at the top
  setPrinter: name => {
    const p = PRINTERS.find(x => x.name === name);
    if (!p || p.name === printerSel.value) return;
    if (makerSel.value !== 'all' && makerSel.value !== p.maker) makerSel.value = p.maker;
    settings.printer = p.name; renderPrinters();
    printerSel.dispatchEvent(new Event('change'));
  },
  // dialogs: what to call a design, and the current name / letter
  designLabel: d => {
    if (d.kit && d.kit !== 'letterName' && d.params) {
      const k = KITS[d.kit];
      return [kitName(d.kit), k.letterKey && d.params[k.letterKey], k.nameKey && d.params[k.nameKey]?.trim()].filter(Boolean).join(' · ');
    }
    return `${d.letter} · ${d.name.trim() || t('acct.untitled')}`;
  },
  designTitle: d => (d.kit && d.kit !== 'letterName' && d.params ? (KITS[d.kit].nameKey && d.params[KITS[d.kit].nameKey].trim()) || kitName(d.kit) : d.name.trim() || t('acct.untitled')),
  currentName: () => (activeKit === 'letterName' ? nameIn.value : (KITS[activeKit].nameKey ? kitState[activeKit][KITS[activeKit].nameKey] : '')).trim(),
  currentLetter: () => (activeKit === 'letterName' ? readLetter() : (KITS[activeKit].letterKey ? kitState[activeKit][KITS[activeKit].letterKey] : '')) || '',
};

// Writes a (clean) design into the form. The 3D branch replaces `rebuild`.
let rebuild = async () => {};
// Design changes (templates, undo, saved designs, new design) run one at a time,
// so an undo pressed while a font is still loading can't undo the wrong step.
let applying = Promise.resolve();
function applyDesignToControls(d, opts) {
  const run = applying.then(() => applyDesignNow(d, opts));
  applying = run.catch(() => {});
  return run;
}
// A model opens on the tab with its name (what nearly everyone changes first); one without a name on its first tab.
const nameTabOf = kit => Math.max(0, KITS[kit]?.tabs.findIndex(tb => tb.c.some(c => c.k === KITS[kit].nameKey)) ?? 0);
async function applyDesignNow(d, { record = true } = {}) {
  commitHistory();
  const before = getDesign();
  histPaused = true;
  try {
    letterIn.value = d.letter; fontSel.value = d.letterFont;
    nameIn.value = d.name; nameSel.value = d.nameFont;
    setRange(thkIn, d.thickness); thickness = +thkIn.value;
    setRange(widthIn, d.size); setRange(depthIn, d.depth);
    selectSwatch(d.color);
    if (d.kit !== 'letterName') kitState[d.kit] = { ...d.params };
    const tabIdx = d.kit === activeKit ? tabsNow().findIndex(x => x.classList.contains('on')) : nameTabOf(d.kit);
    activeKit = d.kit;
    markModel(MODELS.findIndex(m => m[3] === d.kit));
    renderKitPanel(tabIdx);
    readLetter();
    await rebuild(d);
  } finally {
    histPaused = false;
  }
  const after = getDesign();
  if (record && !sameDesign(before, after)) pushHistory(before, after);
  lastSnap = after;
  keepDraft();
}
undoBtn.addEventListener('click', async () => {
  await applying;
  commitHistory();
  const h = history.pop();
  if (!h) { showToast(t('hist.nothing')); return; }
  const what = changeText(h);
  await applyDesignToControls(h.before, { record: false });
  renderHistory();
  showToast(t('hist.undone', { what }));
});

// templates
$('#tpls').addEventListener('click', async e => {
  const b = e.target.closest('[data-tpl]'); if (!b) return;
  const tpl = TEMPLATES.find(x => x.key === b.dataset.tpl);
  const { key, ...rest } = tpl;
  await app.setDesign({ ...getDesign(), ...rest });
  $$('#tpls [data-tpl]').forEach(x => x.setAttribute('aria-pressed', x === b));
  showToast(t('tpl.applied', { name: t('tpl.' + key) }));
});
$$('#tpls [data-tpl]').forEach(x => x.setAttribute('aria-pressed', 'false'));

if (!THREE) {
  $('#vfallback').hidden = false;
  canvas.setAttribute('aria-label', t('view.none'));
  const bind = (el, fn) => el.addEventListener('input', () => { setRange(el, el.value); fn?.(); });
  bind(thkIn); bind(widthIn); bind(depthIn);
  letterIn.addEventListener('input', readLetter);
  swatches.addEventListener('click', e => { const b = e.target.closest('button'); if (b) selectSwatch(b.dataset.color); });
  for (const id of ['#spin', '#stand']) $(id).addEventListener('click', () => showToast(t('view.none')));
} else {
  const inset = $('#inset');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });   // the stage's gradient shows behind
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  // the browser can take the view's GPU context away (too many views, a GPU reset): three.js gets it back when it can, and the user is told meanwhile
  canvas.addEventListener('webglcontextlost', () => showToast(t('view.lost')));
  canvas.addEventListener('webglcontextrestored', () => showToast(t('view.back')));
  // Drawn as three.js r128 draws: every colour used exactly as given, with no
  // colour conversion on the way in or out, and its lights at r128's strengths (×π: r128's units)
  const LIN = THREE.LinearSRGBColorSpace, asGiven = c => (typeof c === 'number' ? new THREE.Color().setHex(c, LIN) : new THREE.Color().setStyle(c, LIN));
  renderer.outputColorSpace = LIN;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  // the lights: sky and ground, a key light from the front right, a cool fill from the left,
  // a soft one from behind, and one from below (for when the camera goes under the bed)
  scene.add(new THREE.HemisphereLight(asGiven(0xffffff), asGiven(0x445566), 0.55 * Math.PI));
  for (const [c, i, x, y, z] of [[0xffffff, 0.78, 80, 200, 160], [0x9fc8d6, 0.35, -120, 80, 60], [0xffffff, 0.25, 0, 60, -160], [0xffffff, 0.8, 40, -200, 60]]) {
    const l = new THREE.DirectionalLight(asGiven(c), i * Math.PI); l.position.set(x, y, z); scene.add(l);
  }
  // the chosen printer's bed: a line every 10 mm, its edge, a faint plate
  const bed = new THREE.Group(), grid = new THREE.Group();
  bed.add(grid); scene.add(bed);
  const lines = (v, c) => new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v.map(q => q / UNIT_MM), 3)), new THREE.LineBasicMaterial({ color: asGiven(c) }));
  function drawBed() {
    for (const G of [bed, grid]) G.children.slice().forEach(o => { if (o === grid) return; G.remove(o); o.geometry.dispose(); o.material.dispose(); });
    const [X, Y] = currentPrinter().bed, v = [];
    for (let x = -X / 2; x <= X / 2 + 0.01; x += 10) v.push(x, 0, -Y / 2, x, 0, Y / 2);
    for (let y = -Y / 2; y <= Y / 2 + 0.01; y += 10) v.push(-X / 2, 0, y, X / 2, 0, y);
    grid.add(lines(v, 0x1d3a3c));
    bed.add(lines([-X / 2, 0, -Y / 2, X / 2, 0, -Y / 2, X / 2, 0, -Y / 2, X / 2, 0, Y / 2, X / 2, 0, Y / 2, -X / 2, 0, Y / 2, -X / 2, 0, Y / 2, -X / 2, 0, -Y / 2], 0x3fae9a));
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(X / UNIT_MM, Y / UNIT_MM), new THREE.MeshBasicMaterial({ color: asGiven(0x2e8c7a), transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false }));
    pl.rotation.x = -Math.PI / 2; pl.position.y = -0.05 / UNIT_MM; bed.add(pl);
  }
  drawBed();
  // a soft shadow under the model
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })() }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.05 / UNIT_MM; shadow.visible = false;
  scene.add(shadow);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);      // the lens
  const insetCam = camera.clone();
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 0.5;
  controls.maxDistance = 60;      // room for the Ramadan frame with its 30 slices laid out

  // Frame the model; pull back further when the viewport is narrow.
  const VIEW_DIR = new THREE.Vector3(-6.5, 4.2, 8.5).normalize();
  const TARGET = new THREE.Vector3(0.6, 1.1, 0);
  function fit() {
    const dist = 11.5 * Math.min(1.7, Math.max(1, 1.25 / camera.aspect));
    camera.position.copy(TARGET).addScaledVector(VIEW_DIR, dist);
    controls.target.copy(TARGET);
    controls.update();
  }
  $('#fit').addEventListener('click', () => (activeKit === 'letterName' ? fit() : fitKit()));

  // ▶ assembled view: a model whose parts go together after printing also gives them as they are put
  // together (parts.assembled). The inset shows that beside the print layout, and this button swaps
  // the two in the main view. A model without it shows neither the button nor the inset.
  const spinBtn = $('#spin');
  let asmView = false;
  spinBtn.addEventListener('click', () => { physClose(); asmView = !asmView; applyAsm(); fitKit(); });

  // ---- letter model (built in scene units; UNIT_MM converts to millimetres) ----
  const SIZE = 3;
  const DOT_STEP = 0.13, DOT_R = 0.03, DOT_H = 0.04;
  const group = new THREE.Group();
  group.rotation.y = -0.35;
  scene.add(group);
  // ---- models from kits.js: built from 2D shapes in mm, shown lying on the bed as printed ----
  const kitGroup = new THREE.Group();
  kitGroup.rotation.x = -Math.PI / 2;           // print coordinates (z up) → scene (y up)
  kitGroup.scale.setScalar(1 / UNIT_MM);
  kitGroup.visible = false;
  scene.add(kitGroup);
  const asmGroup = kitGroup.clone();            // the same model put together
  scene.add(asmGroup);
  // kitFail: why the last build failed; the parts on screen are then an older design and are never downloaded
  let kitParts = [], kitEmptyMsg, kitFail = '', kitBox = new THREE.Box3(), kitGen = 0, kitBuilding = Promise.resolve(), kitTimer = 0, kitFitted = '';
  let kitOn = false, kitAsm = null, asmBox = new THREE.Box3(), asmKit = '';
  // the stand test's moving model and what it draws on it (the footing and the centre of mass), in mm, z up
  let physRun = 0, physObj = null, physBase = null;
  const physLayer = new THREE.Group(), physMm = new THREE.Group();
  physMm.matrixAutoUpdate = false;
  physLayer.add(physMm); scene.add(physLayer);
  function physStop() {
    cancelAnimationFrame(physRun); physRun = 0;
    if (physObj) { physObj.position.copy(physBase.p); physObj.quaternion.copy(physBase.q); physObj = null; }
    physLayer.position.set(0, 0, 0); physLayer.quaternion.identity();
    physMm.children.slice().forEach(o => { physMm.remove(o); o.geometry.dispose(); o.material.dispose(); });
  }
  function physClose() { physStop(); physFull(false); $('#physpanel').hidden = true; $('#physout').replaceChildren(); }
  // on a phone the panel shows only the verdict, the live line and the pushes; «Details» opens the rest
  function physFull(on) { $('#physpanel').classList.toggle('full', on); $('#physmore').setAttribute('aria-expanded', String(on)); }
  const insetTarget = new THREE.Vector3(0.6, 1.2, 0);
  let insetR = 8;
  function showKit(on) { physClose(); group.visible = !on; label.visible = !on; kitOn = on; shadow.visible = on; applyAsm(); }
  // which of the print layout and the assembled model the main view and the inset show
  function applyAsm() {
    const has = kitOn && !!kitAsm, main = has && asmView;
    kitGroup.visible = kitOn && !main; asmGroup.visible = main;
    spinBtn.hidden = !has;
    spinBtn.setAttribute('aria-pressed', main);
    spinBtn.dataset.i18n = main ? 'tb.asm.print' : 'tb.asm';
    spinBtn.textContent = t(spinBtn.dataset.i18n);
    inset.hidden = !insetSetting || (kitOn && !(has && !main));
  }
  let insetSetting = true;
  onSettings(s => { grid.visible = s.grid; insetSetting = s.inset; applyAsm(); });
  // ---- a model is built in build-worker.js where the browser can, so the page keeps answering while it
  // is made; here otherwise, and whenever the worker can't. While one is building, only the latest
  // settings wait their turn: a newer change skips the one waiting (it resolves to SKIPPED).
  const SKIPPED = Symbol('skipped');
  const unpackParts = ({ list, extra }) => {
    const made = new Map();
    const geometry = g => {
      if (!made.has(g)) {
        const b = new THREE.BufferGeometry();
        for (const [k, a] of Object.entries(g.attrs)) b.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized));
        if (g.index) b.setIndex(new THREE.BufferAttribute(g.index, 1));
        for (const x of g.groups) b.addGroup(x.start, x.count, x.materialIndex);
        made.set(g, b);
      }
      return made.get(g);
    };
    const part = x => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v?.isPackedGeometry ? geometry(v) : v]));
    const parts = list.map(part);
    for (const [k, v] of Object.entries(extra)) parts[k] = Array.isArray(v) ? v.map(part) : v;
    return parts;
  };
  // Models are built in a worker. A newer request while one is being built drops it (it gets SKIPPED, like a
  // request that waited): its worker is stopped and a second one, already loaded, takes over, so a change of
  // mind doesn't wait for a model nobody wants any more. Any failure builds on the page, as before.
  // The last models built are kept (as the worker sent them, within a memory budget), so going back to one
  // with the same settings and pictures (another model and back, an undo, a letter typed and deleted) is at once.
  // warm(kit, p) builds one nobody has asked for yet, only while nothing asked for is building, into what is
  // kept: if it is then asked for, it is the same job going on; anything else asked for, or warmed, drops it.
  const buildParts = (() => {
    let cur = null, spare = null, busy = null, off = false, seq = 0, keptBytes = 0, picSeq = 0;
    const kept = new Map(), picId = new WeakMap(), BUDGET = ((navigator.deviceMemory ?? 4) >= 8 ? 256 : 64) * 2 ** 20;
    const keyOf = (kit, p) => JSON.stringify([kit, p, [...KIT_IMAGES].filter(([k]) => k.startsWith(kit + '.'))
      .map(([k, v]) => [k, picId.get(v) ?? (picId.set(v, ++picSeq), picSeq)])]);
    // a fresh copy of a kept model's arrays each time (the page moves a model's points to centre it)
    const copyOf = ({ list, extra }) => {
      const made = new Map(), arr = a => a.slice();
      const geo = g => { if (!made.has(g)) made.set(g, { ...g, attrs: Object.fromEntries(Object.entries(g.attrs).map(([k, a]) => [k, { ...a, array: arr(a.array) }])), index: g.index && arr(g.index) }); return made.get(g); };
      const part = x => x && Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v?.isPackedGeometry ? geo(v) : v]));
      return { list: list.map(part), extra: Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, Array.isArray(v) ? v.map(part) : v])) };
    };
    const found = (kit, r) => { if (r.found) KIT_FOUND.set(kit, r.value); else KIT_FOUND.delete(kit); };
    const keep = (key, r) => {
      const arrays = new Set();
      for (const x of [...r.parts.list, ...Object.values(r.parts.extra).flat()]) for (const v of Object.values(x ?? {})) if (v?.isPackedGeometry) { for (const a of Object.values(v.attrs)) arrays.add(a.array); if (v.index) arrays.add(v.index); }
      const bytes = [...arrays].reduce((n, a) => n + a.byteLength, 0);
      if (bytes > BUDGET) return;
      if (kept.has(key)) { keptBytes -= kept.get(key).bytes; kept.delete(key); }
      kept.set(key, { ...r, bytes }); keptBytes += bytes;
      for (const [k, v] of kept) { if (keptBytes <= BUDGET) break; kept.delete(k); keptBytes -= v.bytes; }
    };
    const here = job => KITS[job.kit].build(job.p, SH).then(job.resolve, job.reject);
    const stop = () => {                        // no workers from now on: what one had is built here
      for (const s of [cur, spare]) s?.w.terminate();
      cur = spare = null; off = true;
      if (busy) { const job = busy; busy = null; if (job.warm) job.resolve(null); else here(job); }
    };
    const spawn = () => {
      let w;
      try { w = new Worker(new URL('./build-worker.js', import.meta.url), { type: 'module' }); }
      catch (err) { console.warn('no build worker:', err.message); return null; }
      const s = { w };
      // a spare that fails is just let go; the one building fails over to the page
      const fail = () => { w.terminate(); if (s === spare) spare = null; else if (s === cur && !off) stop(); };
      // On a slow connection the worker can take long to load its code. After 8 s the job waiting for it is built
      // here, and so is each one after it, but the worker keeps loading: once it is ready it takes over again.
      const late = setTimeout(() => { s.slow = true; if (s === cur && busy && !busy.sent) hand(busy); }, 8000);
      s.ready = new Promise(res => {
        w.addEventListener('message', ({ data }) => {
          if ('ready' in data) { clearTimeout(late); s.isReady = !!data.ready; res(data.ready); if (!data.ready) fail(); return; }
          const job = busy;
          if (s !== cur || !job || data.id !== job.id) return;
          busy = null;
          if (job.warm) { if (!data.error) keep(job.key, data); job.resolve(null); }
          else if (data.error && !data.error.kitMsg) { console.warn('build worker:', data.error.message, '(built on the page)'); here(job); }
          else if (data.error) job.reject(Object.assign(new Error(data.error.message), { kitMsg: data.error.kitMsg }));
          else {
            found(job.kit, data); keep(job.key, data);
            job.resolve(unpackParts(copyOf(data.parts)));
          }
        });
        w.addEventListener('error', e => { e.preventDefault(); console.warn('build worker stopped:', e.message); clearTimeout(late); res(false); fail(); });
      });
      return s;
    };
    // a job the worker can't take yet: built on the page instead (a warm-up is just let go)
    const hand = job => { busy = null; if (job.warm) job.resolve(null); else here(job); };
    cur = spawn(); if (!cur) off = true;
    const send = job => {
      const s = cur;
      if (s.slow && !s.isReady) { hand(job); return; }
      s.ready.then(ok => {
        if (busy !== job || !ok || s !== cur) return;  // dropped meanwhile, or the failure already built it here
        job.sent = true;
        s.w.postMessage({ id: job.id, kit: job.kit, p: job.p, images: [...KIT_IMAGES].filter(([k]) => k.startsWith(job.kit + '.')) });
        spare ??= spawn();                      // the next one loads meanwhile, ready to take over
      });
    };
    const drop = () => {                        // the job going on is not wanted any more
      busy.resolve(busy.warm ? null : SKIPPED);
      if (busy.sent) { cur.w.terminate(); cur = spare ?? spawn(); spare = null; if (!cur) off = true; }
      busy = null;
    };
    const build = (kit, p) => {
      const key = keyOf(kit, p);
      if (busy?.warm && busy.key === key) { busy.warm = false; return busy.done; }   // already under way
      const job = { id: ++seq, kit, p }, done = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
      if (busy) drop();
      const hit = kept.get(key);
      if (hit) { kept.delete(key); kept.set(key, hit); found(kit, hit); job.resolve(unpackParts(copyOf(hit.parts))); return done; }
      if (off) { here(job); return done; }
      job.key = key; job.done = done; busy = job;
      send(job);
      return done;
    };
    build.warm = (kit, p) => {
      const key = keyOf(kit, p);
      if (off || (busy && (!busy.warm || busy.key === key)) || kept.has(key)) return;
      if (busy) drop();
      const job = { id: ++seq, kit, p, key, warm: true };
      job.done = new Promise((resolve, reject) => Object.assign(job, { resolve, reject }));
      busy = job;
      send(job);
    };
    return build;
  })();
  // computeBoundingBox() and translate(dx, dy, 0) as three.js works them out, to the same numbers (each point
  // through the translation matrix, each normal through its normal matrix and made unit length again, the
  // box again after; Math.min / max as Box3 takes them), but in loops over the arrays, not calls per point;
  // and the bounding sphere the first frame would work out (box centre, farthest point). A model of
  // millions of points held the page up for a third of a second here. Anything else goes to three.js.
  const plain3 = a => a && !a.isInterleavedBufferAttribute && !a.isGLBufferAttribute && !a.normalized && a.itemSize === 3 && a.array instanceof Float32Array;
  const fastGeo = g => plain3(g.attributes.position) && (!g.attributes.normal || plain3(g.attributes.normal)) && !g.attributes.tangent && !g.morphAttributes.position;
  function boxGeometry(geo) {
    if (!fastGeo(geo)) { geo.computeBoundingBox(); return; }
    const p = geo.attributes.position.array;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2];
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
    }
    (geo.boundingBox ??= new THREE.Box3()).min.set(x0, y0, z0);
    geo.boundingBox.max.set(x1, y1, z1);
  }
  const moveM = new THREE.Matrix4(), moveN = new THREE.Matrix3();
  function moveGeometry(geo, dx, dy) {
    if (!fastGeo(geo)) { geo.translate(dx, dy, 0); return; }
    const P = geo.attributes.position, N = geo.attributes.normal, p = P.array, e = moveM.makeTranslation(dx, dy, 0).elements;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
      p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
      p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
      p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    }
    P.needsUpdate = true;
    if (N) {
      const m = moveN.getNormalMatrix(moveM).elements, a = N.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i], y = a[i + 1], z = a[i + 2];
        const u = m[0] * x + m[3] * y + m[6] * z, v = m[1] * x + m[4] * y + m[7] * z, t = m[2] * x + m[5] * y + m[8] * z, s = 1 / (Math.sqrt(u * u + v * v + t * t) || 1);
        a[i] = u * s; a[i + 1] = v * s; a[i + 2] = t * s;
      }
      N.needsUpdate = true;
    }
    if (geo.boundingBox !== null) boxGeometry(geo);
    // the sphere, as computeBoundingSphere() finds it
    const b = geo.boundingBox ?? (boxGeometry(geo), geo.boundingBox), c = b.isEmpty() ? new THREE.Vector3() : new THREE.Vector3().addVectors(b.min, b.max).multiplyScalar(0.5);
    let r2 = 0;
    for (let i = 0; i < p.length; i += 3) { const ex = c.x - p[i], ey = c.y - p[i + 1], ez = c.z - p[i + 2]; r2 = Math.max(r2, ex * ex + ey * ey + ez * ez); }
    geo.boundingSphere = new THREE.Sphere(c, Math.sqrt(r2));
  }
  async function buildKit() {
    const gen = ++kitGen, kit = activeKit;
    dimsOut.textContent = t('model.building');
    let parts;
    try { parts = await buildParts(kit, { ...kitState[kit], _bed: currentPrinter().bed }); }
    catch (err) { if (!err.kitMsg) console.error(err); if (gen === kitGen) { kitFail = err.kitMsg ?? 'model.buildFail'; showToast(t(kitFail)); describe(); } return; }
    if (parts === SKIPPED) return;
    if (gen !== kitGen || kit !== activeKit) { parts.forEach(x => x.geometry.dispose()); return; }
    const b = new THREE.Box3();
    parts.forEach(x => { boxGeometry(x.geometry); b.union(x.geometry.boundingBox); });
    if (parts.length) {                         // centre on the bed
      const c = new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, 0);
      parts.forEach(x => moveGeometry(x.geometry, -c.x, -c.y));
      b.translate(c.negate());
    }
    // the assembled model, centred on the bed the same way
    const asm = parts.assembled?.filter(Boolean).length ? parts.assembled.filter(Boolean) : null, a = new THREE.Box3();
    if (asm) {
      asm.forEach(x => { boxGeometry(x.geometry); a.union(x.geometry.boundingBox); });
      const c = new THREE.Vector3((a.min.x + a.max.x) / 2, (a.min.y + a.max.y) / 2, 0);
      asm.forEach(x => moveGeometry(x.geometry, -c.x, -c.y));
      a.translate(c.negate());
    }
    physClose();                                // a new build ends the stand test
    kitParts.forEach(x => x.geometry.dispose()); kitAsm?.forEach(x => x.geometry.dispose());
    for (const G of [kitGroup, asmGroup]) G.children.slice().forEach(o => { G.remove(o); o.material.dispose(); });
    kitParts = parts; kitBox = b; kitEmptyMsg = parts.emptyMsg; kitFail = ''; kitAsm = asm; asmBox = a;
    showWhen();                                 // what the build found can show or fill controls
    // a view-only part (a switch shown for the fit, say) is see-through and never printed
    const mesh = x => new THREE.Mesh(x.geometry, new THREE.MeshStandardMaterial({ color: asGiven(x.color), roughness: .5, metalness: 0, ...(x.view && { transparent: true, opacity: 0.45 }) }));
    for (const x of parts) kitGroup.add(mesh(x));
    for (const x of asm ?? []) asmGroup.add(mesh(x));
    // a model shown put together in its photo opens that way (each time it is picked)
    if (asm && parts.openAssembled && asmKit !== kit) asmView = true;
    asmKit = kit;
    applyAsm();
    // framed again for a new model, or when it grew or shrank past 1.8 times
    const r = parts.length ? Math.max(...sizeOf(asmGroup.visible ? asmBox : kitBox).toArray()) : 0;
    if (parts.length && (kitFitted !== kit || r > fitR * 1.8 || r < fitR / 1.8)) { kitFitted = kit; fitKit(); }
    else if (asm) aimInset();
    describe();
  }
  const kitNow = () => { clearTimeout(kitTimer); kitTimer = 0; kitBuilding = buildKit(); return kitBuilding; };
  // `ms` after the last change; a longer wait (typing) says at once that the model is coming
  kitRebuild = (ms = 160) => {
    clearTimeout(kitTimer); kitTimer = setTimeout(kitNow, ms);
    if (ms > 160 && dimsOut.textContent !== t('model.building')) dimsOut.textContent = t('model.building');
  };
  const sizeOf = box => box.getSize(new THREE.Vector3()).multiplyScalar(1 / UNIT_MM);
  // Framed so: its middle seen from the front right, 2.3 times its largest
  // side away (40 mm at least); further on a narrow (phone) screen so it fits across
  const KIT_VIEW = new THREE.Vector3(Math.sin(0.35) * Math.cos(0.85), Math.sin(0.85), Math.cos(0.35) * Math.cos(0.85));
  let fitR = 0;
  function fitKit() {
    const s = sizeOf(asmGroup.visible ? asmBox : kitBox), r = Math.max(s.x, s.y, s.z);
    fitR = r;
    const target = new THREE.Vector3(0, s.z / 2, 0);
    // on a phone the short stage is half covered by the toolbar: further back, so the model shows whole
    const narrow = stage.getBoundingClientRect().width < 600 ? 1.45 : 1;
    const dist = Math.min(controls.maxDistance, Math.max(40 / UNIT_MM, r * 2.3) * Math.min(1.7, Math.max(narrow, 0.9 / camera.aspect)));
    camera.position.copy(target).addScaledVector(KIT_VIEW, dist);
    controls.target.copy(target); controls.update();
    shadow.scale.setScalar(Math.max(s.x, s.y, 20 / UNIT_MM) * 1.6);
    aimInset();
  }
  // the inset looks at the assembled model from the front left, 2.4 times its largest side away
  function aimInset() {
    if (!kitAsm) return;
    const s = sizeOf(asmBox);
    insetTarget.set(0, s.z / 2, 0); insetR = Math.max(s.x, s.y, s.z) * 2.4;
  }
  const INSET_VIEW = new THREE.Vector3(Math.sin(-0.55) * Math.cos(0.4), Math.sin(0.4), Math.cos(-0.55) * Math.cos(0.4));
  // Parts in different groups are separate objects (printed apart), so the
  // printer has to fit the largest group, not everything at once.
  const kitPlate = () => {
    const boxes = new Map();
    for (const x of kitParts.filter(q => !q.view)) (boxes.get(x.group) ?? boxes.set(x.group, new THREE.Box3()).get(x.group)).union(x.geometry.boundingBox);
    let best = new THREE.Vector3();
    for (const bx of boxes.values()) { const s = bx.getSize(new THREE.Vector3()); if (s.x * s.y > best.x * best.y) best = s; }
    return { x: best.x, y: best.y, z: best.z, kit: true, n: boxes.size };
  };

  const bodyMat = new THREE.MeshStandardMaterial({ color: asGiven(currentColor()), roughness: .5, metalness: 0 });
  const topMat = new THREE.MeshStandardMaterial({ color: asGiven(0xe0d25a), roughness: .5, emissive: asGiven(0x3a3400) });
  const lineMat = new THREE.LineBasicMaterial({ color: asGiven(0xf3e86a) });
  const dotGeo = new THREE.CylinderGeometry(DOT_R, DOT_R, DOT_H, 12).rotateX(Math.PI / 2);
  // Letter fonts for the «خط الحرف» menu. All are SIL Open Font License fonts,
  // fetched only when a letter first needs them, then cached.
  const LETTER_FONTS = {
    bold: { latin: FONTS + 'helvetiker_bold.typeface.json', arabic: FONTS + 'Tajawal-ExtraBold.ttf' },
    deco: { latin: FONTS + 'Rakkas-Regular.ttf', arabic: FONTS + 'Rakkas-Regular.ttf' },
    thin: { latin: FONTS + 'Tajawal-Light.ttf', arabic: FONTS + 'Tajawal-Light.ttf' },
  };
  const fontCache = new Map(), fontLoads = new Map();      // url → Font / pending load
  function loadFont(url) {
    if (!fontLoads.has(url)) fontLoads.set(url, (async () => {
      let font;
      if (url.endsWith('.json')) font = await new FontLoader().loadAsync(url);
      else {
        const { TTFLoader } = await import('three/addons/loaders/TTFLoader.js');
        font = new Font(await new TTFLoader().loadAsync(url));
      }
      fontCache.set(url, font);
      return font;
    })().catch(err => { fontLoads.delete(url); throw err; }));
    return fontLoads.get(url);
  }
  const fontUrl = (style, ch) => LETTER_FONTS[style][isArabic(ch) ? 'arabic' : 'latin'];
  let letter = 'A', fontStyle = 'bold';
  const currentFont = () => fontCache.get(fontUrl(fontStyle, letter)) ?? null;

  const restoreHint = () => { letterHint.innerHTML = t('f.letter.hint'); };
  // Switch the model to letter `v` in font `style`, fetching the font first if needed.
  // Returns false (and keeps the current model) if the font can't be loaded, lacks
  // the glyph, or the user changed the letter or font while it was loading.
  async function applyLetter(v, style = fontSel.value) {
    const url = fontUrl(style, v);
    if (!fontCache.has(url)) {
      letterHint.textContent = t('f.font.loading');
      try { await loadFont(url); }
      catch {
        restoreHint();
        showToast(t('f.font.fail'));
        return false;
      }
      restoreHint();
      if (readLetter() !== v || fontSel.value !== style) return false;   // changed meanwhile
    }
    // three.js draws "?" for a missing glyph, so check the font's own glyph table
    const g = fontCache.get(url).data.glyphs[v];
    if (!g || !g.o) {
      letterErr.textContent = t('f.letter.noGlyph', { v });
      letterErr.hidden = false; letterIn.setAttribute('aria-invalid', true);
      return false;
    }
    letter = v; fontStyle = style; buildLetter();
    return true;
  }
  const letterBox = new THREE.Box3();
  let bodyGeo = null, dotMatrices = [];

  function fallbackShapes() {
    const S = 0.03, P = (x, y) => new THREE.Vector2(x * S, y * S);
    const sh = new THREE.Shape([P(-50,0),P(-30,0),P(-22,22),P(22,22),P(30,0),P(50,0),P(12,100),P(-12,100)]);
    sh.holes.push(new THREE.Path([P(-15,38),P(0,78),P(15,38)]));
    return [sh];
  }
  // Drop duplicate and in-line points from glyph outlines. The triangulator skips
  // them on the top/bottom faces but the side walls keep them, which leaves
  // T-junctions (seen in Tajawal's ص ض ط ظ) and a mesh that is not watertight.
  function cleanShapes(shapes) {
    const clean = pts => {
      const p = pts.slice();
      if (p.length > 1 && p[0].distanceTo(p.at(-1)) < 1e-9) p.pop();
      for (let changed = true; changed && p.length > 3;) {
        changed = false;
        for (let i = 0; i < p.length && p.length > 3; i++) {
          const a = p[(i - 1 + p.length) % p.length], b = p[i], c = p[(i + 1) % p.length];
          const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
          if (Math.abs(cross) < 1e-10 || a.distanceTo(b) < 1e-9) { p.splice(i, 1); i--; changed = true; }
        }
      }
      return p;
    };
    // Some glyphs (Tajawal ص ض ط ظ) have a counter whose edge lies exactly on the
    // outline: a zero-thickness wall that cannot form a closed solid. Pull such a
    // hole inward by `d` units (~0.1 mm) so a real wall exists.
    const V2 = THREE.Vector2;
    const segDist = (p, a, b) => {
      const ab = new V2().subVectors(b, a), tt = THREE.MathUtils.clamp(new V2().subVectors(p, a).dot(ab) / (ab.lengthSq() || 1), 0, 1);
      return p.distanceTo(new V2().copy(a).addScaledVector(ab, tt));
    };
    const touches = (outer, hole) => {
      const near = (pts, poly) => pts.some(p => poly.some((a, i) => segDist(p, a, poly[(i + 1) % poly.length]) < 1e-6));
      return near(hole, outer) || near(outer, hole);
    };
    const shrink = (pts, d) => {
      const sign = THREE.ShapeUtils.isClockWise(pts) ? -1 : 1, n = pts.length;
      return pts.map((b, i) => {
        const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
        const e1 = new V2().subVectors(b, a).normalize(), e2 = new V2().subVectors(c, b).normalize();
        const n1 = new V2(-e1.y, e1.x), m = n1.clone().add(new V2(-e2.y, e2.x));
        if (m.lengthSq() < 1e-12) m.copy(n1);
        m.normalize();
        const k = Math.min(3, 1 / Math.max(0.33, m.dot(n1)));   // keep edges parallel at corners
        return new V2(b.x + m.x * d * k * sign, b.y + m.y * d * k * sign);
      });
    };
    return shapes.map(s => {
      const outerPts = clean(s.getPoints(8));
      const out = new THREE.Shape(outerPts);
      out.holes = s.holes.map(h => {
        // Every hole is pulled in a hair (1e-4 units ≈ 0.004 mm): if a hole edge is
        // exactly in line with an outline point (Tajawal ص ض ط ظ), the triangulator
        // bridges the hole along that line and drops the in-line point from the caps
        // only, leaving T-junctions. A touching hole gets a real ~0.1 mm wall.
        const hp = clean(h.getPoints(8));
        return new THREE.Path(shrink(hp, touches(outerPts, hp) ? 0.003 : 1e-4));
      });
      return out;
    });
  }
  const inPoly = (pt, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };

  function buildLetter() {
    physClose();
    group.children.slice().forEach(o => { group.remove(o); if (o.geometry !== dotGeo) o.geometry?.dispose?.(); });
    const f = currentFont();
    const shapes = cleanShapes(f ? f.generateShapes(letter, SIZE) : fallbackShapes());
    const z = +depthIn.value / UNIT_MM;

    const geo = new THREE.ExtrudeGeometry(shapes, { depth: z, bevelEnabled: false, curveSegments: 8 });
    geo.computeBoundingBox();
    const raw = geo.boundingBox.clone();
    // size slider = longest side in mm (Arabic letters range from very tall ا to wide ـب shapes)
    const s = (+widthIn.value / UNIT_MM) / Math.max(raw.max.x - raw.min.x, raw.max.y - raw.min.y);
    const dx = -(raw.min.x + raw.max.x) / 2 * s, dy = -raw.min.y * s;
    geo.scale(s, s, 1).translate(dx, dy, -z / 2);
    geo.computeBoundingBox();
    letterBox.copy(geo.boundingBox);
    bodyGeo = geo;
    group.add(new THREE.Mesh(geo, bodyMat));

    const face = new THREE.ShapeGeometry(shapes, 8).scale(s, s, 1).translate(dx, dy, z / 2 + 0.002);
    group.add(new THREE.LineSegments(new THREE.EdgesGeometry(face), lineMat));
    face.dispose();

    // dots on the front face, evenly spaced in real size
    const polys = shapes.map(sh => sh.extractPoints(8));
    dotMatrices = [];
    const step = DOT_STEP / s;
    for (let x = raw.min.x + step / 2; x <= raw.max.x; x += step) for (let y = raw.min.y + step / 2; y <= raw.max.y; y += step) {
      const v = new THREE.Vector2(x, y);
      // the whole dot (not just its centre) must sit on the letter, so thin strokes get no overhanging dots
      const r = DOT_R / s, pts = [v, new THREE.Vector2(x + r, y), new THREE.Vector2(x - r, y), new THREE.Vector2(x, y + r), new THREE.Vector2(x, y - r)];
      if (pts.every(q => polys.some(p => inPoly(q, p.shape) && !p.holes.some(h => inPoly(q, h)))))
        dotMatrices.push(new THREE.Matrix4().makeTranslation(x * s + dx, y * s + dy, z / 2 + DOT_H / 2));
    }
    const inst = new THREE.InstancedMesh(dotGeo, topMat, dotMatrices.length);
    dotMatrices.forEach((m, i) => inst.setMatrixAt(i, m));
    group.add(inst);
    label.scale.setScalar(+widthIn.value / 120);
    describe();
  }

  // ---- name label in the preview (canvas texture, so Arabic shaping works) ----
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 1024; labelCanvas.height = 256;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.NoColorSpace;          // used as drawn, like every colour here
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.9),
    new THREE.MeshBasicMaterial({ map: labelTex, transparent: true })
  );
  label.position.set(3.2, 0.9, 0.9);
  label.rotation.y = -0.35;
  scene.add(label);
  function drawLabel() {
    drawName(labelCanvas.getContext('2d'), labelCanvas.width, labelCanvas.height, true);
    labelTex.needsUpdate = true;
    describe();
  }

  // Print layout (as exported): letter lying flat, the name below it with a gap.
  function plateMM() {
    const lw = (letterBox.max.x - letterBox.min.x) * UNIT_MM, lh = (letterBox.max.y - letterBox.min.y) * UNIT_MM;
    const nb = nameBoxMM();
    return { lw, lh, nb, x: Math.max(lw, nb?.w ?? 0), y: lh + (nb ? NAME_GAP_MM + nb.h : 0), z: Math.max(+depthIn.value, nb ? NAME_DEPTH_MM : 0) };
  }
  function fitCheck(pl = plateMM()) {
    const p = currentPrinter(), [bx, by, bz] = p.bed;
    const fits = pl.z <= bz && ((pl.x <= bx && pl.y <= by) || (pl.x <= by && pl.y <= bx));
    if (pl.kit) return { p, fits };
    // largest size slider value that fits: x scales with size, y = scaled part + fixed gap
    const size = +widthIn.value, gap = pl.nb ? NAME_GAP_MM : 0;
    const k = Math.max(
      Math.min(bx / pl.x, (by - gap) / (pl.y - gap)),
      Math.min(by / pl.x, (bx - gap) / (pl.y - gap)));
    return { p, fits, max: Math.min(220, Math.floor(size * k)) };
  }
  const r0 = v => Math.round(v);
  function describe() { describeNow(); modelHooks.forEach(f => f()); }
  function describeNow() {
    if (activeKit !== 'letterName') {
      canvas.setAttribute('aria-label', modelName(activeModel));
      const pl = kitPlate();
      dimsOut.textContent = kitFail || !kitParts.length ? t(kitFail || (kitEmptyMsg ?? 'model.empty')) : pl.n > 1 ? t('dims.kitApart', { x: r0(pl.x), y: r0(pl.y), z: r0(pl.z), n: kitParts.filter(q => !q.view).length, g: pl.n }) : t('dims.kit', { x: r0(pl.x), y: r0(pl.y), z: r0(pl.z), n: kitParts.filter(q => !q.view).length });
      const f = fitCheck(pl), [bx, by, bz] = f.p.bed;
      // a keychain-sized model that grew with a long name is still printable, but too long to carry: said, never changed
      const maxLen = KITS[activeKit].maxLen, len = Math.max(pl.x, pl.y), long = !kitFail && kitParts.length && maxLen && len > maxLen;
      fitOut.textContent = t(f.fits ? 'dims.fits' : 'dims.noFitKit', { p: f.p.name, bx, by, bz }) + (long ? ' ' + t('dims.long', { n: r0(len), max: maxLen }) : '');
      fitOut.classList.toggle('bad', !f.fits || !!long);
      sumLine(kitFail || !kitParts.length ? '' : !f.fits ? 'noFit' : long ? 'long' : 'fits');
      return;
    }
    const n = nameIn.value.trim();
    canvas.setAttribute('aria-label', t('view.desc', { letter, name: n ? t('view.desc.name', { name: n }) : t('view.desc.noName') }));
    const pl = plateMM();
    dimsOut.textContent = t('dims.letter', { w: r0(pl.lw), h: r0(pl.lh), d: +depthIn.value }) +
      (pl.nb ? t('dims.name', { w: r0(pl.nb.w), h: r0(pl.nb.h), d: NAME_DEPTH_MM }) : '') + ' · ' +
      t('dims.plate', { x: r0(pl.x), y: r0(pl.y), z: r0(pl.z) });
    const f = fitCheck(pl), [bx, by, bz] = f.p.bed;
    fitOut.textContent = t(f.fits ? 'dims.fits' : 'dims.noFit', { p: f.p.name, bx, by, bz, max: f.max });
    fitOut.classList.toggle('bad', !f.fits);
    sumLine(f.fits ? 'fits' : 'noFit');
  }
  // the size and whether it fits, in sight above the download (the full text stays in «الإحصائيات والأبعاد»)
  function sumLine(state) {
    sumOut.hidden = !state;
    if (!state) return;
    sumOut.textContent = `${dimsOut.textContent} · ${t('sum.' + state)}`;
    sumOut.classList.toggle('bad', state !== 'fits');
  }
  const onPrinter = () => {
    updateSettings({ printer: printerSel.value });
    drawBed();
    if (activeKit === 'carPlate') kitNow();        // a big plate is split to fit the chosen bed
    describe();
    if (activeKit !== 'letterName') { showToast(fitOut.textContent); return; }
    const f = fitCheck();
    showToast(t(f.fits ? 'printer.toast.fit' : 'printer.toast.noFit', { p: f.p.name, max: f.max }));
  };
  printerSel.addEventListener('change', onPrinter);
  makerSel.addEventListener('change', () => { renderPrinters(); onPrinter(); });

  // ⚖ stand test: the model as it stands (put together, when it has that view; else as it is
  // shown), its centre of mass against what it stands on, and how far it tilts each way before it falls. Then it is
  // pushed that far towards each side in turn and let go under gravity (slowed down), and comes back or falls over.
  function standTest() {
    physClose();
    if (kitOn && kitAsm && !asmView) { asmView = true; applyAsm(); fitKit(); }
    const obj = !kitOn ? group : asmGroup.visible ? asmGroup : kitGroup, list = !kitOn ? null : obj === asmGroup ? kitAsm : kitParts;
    // the solid parts (not a see-through part shown only for the fit), in mm with z up, as the view shows them
    const meshes = !kitOn ? obj.children.filter(m => m.geometry === bodyGeo) : obj.children.filter((m, i) => !list[i]?.view);
    // read in the model's own frame (mm, z up, its front towards −y), not as the view happens to turn it (the
    // first-version letter is shown turned a little): W takes that frame to the scene
    obj.updateMatrixWorld(true);
    const U = 1 / UNIT_MM, W = kitOn ? obj.matrixWorld.clone() : obj.matrixWorld.clone().multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2).scale(new THREE.Vector3(U, U, U)));
    const Wi = W.clone().invert(), v = new THREE.Vector3(), arrays = meshes.map(m => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position.array, out = new Float64Array(P.length);
      for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m.matrixWorld).applyMatrix4(Wi); out[i] = v.x; out[i + 1] = v.y; out[i + 2] = v.z; }
      if (g !== m.geometry) g.dispose();
      return out;
    });
    const need = activeKit === 'bilingual' ? +kitState.bilingual.stAng || 15 : 15, R = standAnalyse(arrays, need);
    const panel = $('#physpanel'), out = $('#physout');
    const sideTxt = s => s.map(k => t('stand.side.' + k)).join(t('stand.side.and')) || '—';
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    panel.hidden = false;
    const fix = el('p', 'note pextra', t(activeKit === 'bilingual' ? 'stand.fixBi' : 'stand.fix'));
    if (R.point) {
      out.append(el('p', 'note bad', t('stand.point')), fix);
      return { status: 'fall', text: out.textContent };
    }
    const ok = R.inside && R.ok, status = !R.inside ? 'fall' : ok ? 'ok' : 'edge';
    const head = el('p', 'note ' + (ok ? 'good' : 'bad')), b = el('b', null, !R.inside ? t('stand.falls', { s: sideTxt(R.weak.side) }) : ok ? t('stand.stands') : t('stand.push', { s: sideTxt(R.weak.side) }));
    head.append(b, el('span', 'pextra', ' — ' + (R.offL < 1 ? t('stand.mid') : t('stand.off', { s: sideTxt(standSide(R.off[0] / R.offL, R.off[1] / R.offL)), m: R.offL.toFixed(1) }))
      + t('stand.facts', { h: R.zc.toFixed(0), g: (R.V / 1000 * 1.24).toFixed(0), a: R.area.toFixed(0) })));
    out.append(head);
    if (R.inside) {
      out.append(el('p', 'note pextra', t('stand.tilts', { n: need.toFixed(0) })));
      for (const q of R.tests) {
        const row = el('div', 'physbar'), bar = el('span', 'track'), fill = el('i');
        fill.style.width = Math.min(100, q.deg / 45 * 100) + '%'; fill.className = q.deg >= need ? 'good' : 'bad'; bar.append(fill);
        row.append(el('span', 'nm', sideTxt(q.side) + (q === R.weak ? t('stand.weakest') : '')), bar, el('span', 'deg', q.deg.toFixed(0) + '°'));
        out.append(row);
      }
    }
    const say = el('p', 'note'); out.append(say);
    if (!ok) out.append(fix);
    // the footing (green) and the centre of mass (a yellow ball, with a line down to the table), moving with the model
    const foot = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(R.hull.map(([x, y]) => new THREE.Vector2(x, y)))),
      new THREE.MeshBasicMaterial({ color: asGiven(0x2ecc71), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthTest: false }));
    foot.position.z = R.z0 + 0.1; foot.renderOrder = 5;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: asGiven(0xffd23f), depthTest: false }));
    ball.position.set(...R.cm); ball.renderOrder = 6;
    const drop = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...R.cm), new THREE.Vector3(R.cm[0], R.cm[1], R.z0)]), new THREE.LineBasicMaterial({ color: asGiven(0xffd23f), depthTest: false }));
    drop.renderOrder = 6;
    physMm.matrix.copy(W); physMm.add(foot, ball, drop);
    physObj = obj; physBase = { p: obj.position.clone(), q: obj.quaternion.clone() };
    const tilt = (q, th) => {
      // turned about the edge it is pushed over, its top towards the outside of the footing
      const P = new THREE.Vector3(q.F[0], q.F[1], R.z0).applyMatrix4(W), r = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-q.n[1], q.n[0], 0).transformDirection(W), th);
      obj.quaternion.copy(r).multiply(physBase.q); obj.position.copy(physBase.p).sub(P).applyQuaternion(r).add(P);
      physLayer.quaternion.copy(r); physLayer.position.copy(P).sub(P.clone().applyQuaternion(r));
    };
    const SLOW = 0.35, push = need * Math.PI / 180;
    let k = 0, phase = R.inside ? 'push' : 'let', s = { th: 0, w: 0 }, t0 = performance.now(), last = t0;
    const frame = now => {
      const q = R.tests[k], dt = Math.min(0.05, (now - last) / 1000) * SLOW; last = now;
      if (phase === 'push') {
        const u = Math.min(1, (now - t0) / 700); s.th = push * u * u;
        say.textContent = t('stand.pushing', { s: sideTxt(q.side), n: need.toFixed(0) });
        if (u >= 1) { phase = 'let'; s.w = 0; }
      } else if (phase === 'let') {
        if (!R.inside) say.textContent = t('stand.released');
        standStep(q, R, s, dt);
        if (s.done) {
          say.textContent = s.done === 'fell' ? t(R.inside ? 'stand.fell' : 'stand.fellAlone', { s: sideTxt(q.side), d: q.deg.toFixed(0) }) : t('stand.stood', { s: sideTxt(q.side) });
          phase = 'rest'; t0 = now;
        }
      } else if (now - t0 > 1100) {
        if (!R.inside || ++k >= R.tests.length) { tilt(q, 0); physRun = 0; say.textContent += t('stand.done'); return; }   // upright again, the footing still shown
        phase = 'push'; s = { th: 0, w: 0 }; t0 = now;
      }
      tilt(R.tests[k], s.th);
      physRun = requestAnimationFrame(frame);
    };
    physRun = requestAnimationFrame(frame);
    return { status, text: out.textContent, R };
  }
  $('#physclose').addEventListener('click', physClose);
  document.addEventListener('langchange', () => { if (!$('#physpanel').hidden) standTest(); });   // its words follow the language
  $('#physmore').addEventListener('click', () => physFull(!$('#physpanel').classList.contains('full')));
  $('#stand').addEventListener('click', standTest);
  app.standTest = standTest;
  app.warmKit = kit => { if (kit !== 'letterName') buildParts.warm(kit, { ...(kitState[kit] ?? kitDefaults(kit)), _bed: currentPrinter().bed }); };
  app.fitCheck = () => fitCheck(activeKit === 'letterName' ? undefined : kitPlate());

  fontSel.value = 'bold';
  const fontReady = loadFont(LETTER_FONTS.bold.latin).then(
    () => buildLetter(),
    () => showToast(t('f.font.failAll')));
  buildLetter();
  document.fonts.ready.then(drawLabel);
  drawLabel();

  letterIn.addEventListener('input', () => {
    const v = readLetter();
    if (v && v !== letter) applyLetter(v);
  });
  fontSel.addEventListener('change', async () => {
    const v = readLetter(), requested = fontSel.value;
    if (!v) return;                                          // applied once a valid letter is typed
    if (await applyLetter(v)) return;
    // Font failed to load or lacks the glyph: put the menu back on the font in use,
    // unless the user has already changed the letter or font again.
    if (readLetter() === v && fontSel.value === requested && requested !== fontStyle) {
      const msg = letterErr.hidden ? '' : letterErr.textContent;
      fontSel.value = fontStyle; readLetter();
      if (msg) showToast(msg);
    }
  });
  nameIn.addEventListener('input', drawLabel);

  // «خط الاسم»: load the chosen font, then redraw. On failure keep the font in use.
  const nameHint = $('#name-hint');
  nameSel.value = nameFontKey;
  async function applyNameFont(key) {
    const f = NAME_FONTS[key];
    if (f.url && !f.face) nameHint.textContent = t('f.font.loading');
    try { await loadNameFont(f, nameIn.value.trim() || undefined); }
    catch {
      nameHint.textContent = t('f.name.hint');
      showToast(t('f.nameFont.fail'));
      if (nameSel.value === key) nameSel.value = nameFontKey;
      return false;
    }
    nameHint.textContent = t('f.name.hint');
    if (nameSel.value !== key) return false;                // user picked another meanwhile
    nameFontKey = key; drawLabel();
    return true;
  }
  nameSel.addEventListener('change', () => applyNameFont(nameSel.value));

  // ---- controls wiring ----
  // Slider drags rebuild once per frame; `pending` lets the export flush a rebuild
  // that hasn't run yet (frames don't run in background tabs).
  let pending = 0;
  // A timer backs up the frame, so the size readout still updates in a background tab.
  let pendingTimer = 0;
  const rebuildNow = () => { cancelAnimationFrame(pending); clearTimeout(pendingTimer); pending = 0; buildLetter(); };
  const rebuildSoon = () => {
    if (pending) return;
    pending = requestAnimationFrame(rebuildNow);
    pendingTimer = setTimeout(rebuildNow, 120);
  };
  thkIn.addEventListener('input', () => { setRange(thkIn, thkIn.value); thickness = +thkIn.value; drawLabel(); });
  widthIn.addEventListener('input', () => { setRange(widthIn, widthIn.value); rebuildSoon(); });
  depthIn.addEventListener('input', () => { setRange(depthIn, depthIn.value); rebuildSoon(); });
  swatches.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    selectSwatch(b.dataset.color);
    bodyMat.color.copy(asGiven(b.dataset.color));
  });

  // Called by applyDesignToControls (templates, undo, saved designs, new design).
  rebuild = async d => {
    showKit(d.kit !== 'letterName');
    // a model's build is started, not waited for: the design is already in the form, so the next change
    // (another model, an undo) goes ahead and drops it; an export still waits for it (kitBuilding)
    if (d.kit !== 'letterName') { kitNow().catch(err => console.error(err)); return; }
    if (kitFitted) { kitFitted = ''; fit(); insetTarget.set(0.6, 1.2, 0); insetR = 8; }
    bodyMat.color.copy(asGiven(d.color));
    if (d.nameFont !== nameFontKey) await applyNameFont(d.nameFont);
    const v = readLetter();
    if (v && (v !== letter || d.letterFont !== fontStyle)) {
      if (!(await applyLetter(v, d.letterFont))) fontSel.value = fontStyle;
    }
    rebuildNow(); drawLabel();
  };

  // ---- export: same geometry as the preview, converted to mm, lying flat ----
  // opts.name overrides the name (used by «قائمة أسماء»).
  // control characters are not allowed in file names, so stripping them is intended
  // eslint-disable-next-line no-control-regex
  const safe = s => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/\s+/g, '-').slice(0, 40);
  function pack(format, parts, base, note) {
    if (format === 'parts') return { parts, filename: base, note };          // the geometry itself (the print timelapse)
    if (format === '3mf') return { blob: EXP.build3MF(parts, base), filename: `${base}.3mf`, note };
    if (format === 'stl') return { blob: EXP.buildSTL(parts), filename: `${base}.stl`, note };
    if (format === 'zip') return { blob: EXP.buildSTLZip(parts), filename: `${base}-${getLang() === 'en' ? 'colours' : 'ألوان'}.zip`, note };
    throw new Error('unknown format ' + format);
  }
  async function exportKit(format, opts) {
    if (kitTimer) await kitNow(); else await kitBuilding;
    const kit = KITS[activeKit], p = kitState[activeKit];
    let parts = kitParts, emptyMsg = kitEmptyMsg;
    // view-only settings (an exploded view, a switch shown for the fit) never reach the file
    const viewOff = Object.fromEntries((kit.viewOnly ?? []).filter(k => p[k]).map(k => [k, false]));
    if ((opts.name !== undefined && kit.nameKey) || Object.keys(viewOff).length) {
      parts = await kit.build({ ...p, ...viewOff, ...(opts.name !== undefined && kit.nameKey && { [kit.nameKey]: opts.name }), _bed: currentPrinter().bed }, SH);
      emptyMsg = parts.emptyMsg;
    } else if (kitFail) throw Object.assign(new Error('build failed'), { kitMsg: kitFail });   // never the older design still on screen
    parts = parts.filter(x => !x.view);
    if (!parts.length) throw Object.assign(new Error('empty model'), { kitMsg: emptyMsg ?? 'model.empty' });
    const notes = [];
    if (opts.name === undefined && !fitCheck(kitPlate()).fits) notes.push(t('dl.tooBig'));
    const name = (opts.name ?? (kit.nameKey ? p[kit.nameKey] : '')).trim();
    const base = [safe(modelName(activeModel)), kit.letterKey ? p[kit.letterKey] : '', safe(name)].filter(Boolean).join('-');
    // a part may lie on the bed otherwise than the screen shows it (a button printed face down)
    return pack(format, parts.map(x => ({ ...x, geometry: (x.printGeometry ?? x.geometry).clone() })), base, notes.join(' '));
  }
  exportFn = async (format, opts = {}) => {
    if (activeKit !== 'letterName') return exportKit(format, opts);
    await fontReady;
    await document.fonts.ready;
    const want = readLetter();
    if ((want !== letter || fontSel.value !== fontStyle) && !(await applyLetter(want))) throw new Error('letter not ready');
    if (pending) rebuildNow();
    if (nameSel.value !== nameFontKey && !(await applyNameFont(nameSel.value))) throw new Error('name font not ready');
    const name = (opts.name ?? nameIn.value).trim();
    // the canvas silently falls back to another font if this one isn't ready for these characters
    if (name) await loadNameFont(NAME_FONTS[nameFontKey], name);
    const toPrint = g => g.clone().translate(0, 0, -letterBox.min.z).scale(UNIT_MM, UNIT_MM, UNIT_MM);
    const dots = new THREE.BufferGeometry();
    {
      const src = dotGeo.getAttribute('position'), idx = dotGeo.index.array, out = [];
      const v = new THREE.Vector3();
      for (const m of dotMatrices) for (const i of idx) { v.fromBufferAttribute(src, i).applyMatrix4(m); out.push(v.x, v.y, v.z); }
      dots.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    }
    const parts = [
      { label: 'جسم الحرف', file: 'body', color: '#' + bodyMat.color.getHexString(LIN), geometry: toPrint(bodyGeo), group: `Letter ${letter}` },
    ];
    // a thin font at a small size can leave no room for dots; an empty object would make an invalid 3MF
    if (dotMatrices.length) parts.push({ label: 'النقاط', file: 'dots', color: '#e0d25a', geometry: toPrint(dots), group: `Letter ${letter}` });
    const notes = [];
    if (name) {
      const nameW = +widthIn.value * 1.2;
      const g = EXP.nameGeometryMM((c, W, H) => drawName(c, W, H, false, name), nameW, NAME_DEPTH_MM);
      if (g) {
        // centre under the letter, with a gap
        const b = g.boundingBox;
        g.translate(-(b.min.x + b.max.x) / 2, -b.max.y - NAME_GAP_MM, 0);
        parts.push({ label: 'الاسم', file: 'name', color: '#ffffff', geometry: g, group: 'Name' });
      }
    } else notes.push(t('dl.noName'));
    if (opts.name === undefined && !fitCheck().fits) notes.push(t('dl.tooBig'));

    const base = [getLang() === 'en' ? 'design' : 'تصميم', letter, safe(name)].filter(Boolean).join('-');
    return pack(format, parts, base, notes.join(' '));
  };

  // keyboard orbit for users without a mouse
  canvas.addEventListener('keydown', e => {
    const off = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    const k = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (k) { sph.theta += k[0]; sph.phi = THREE.MathUtils.clamp(sph.phi + k[1], 0.1, controls.maxPolarAngle); }
    else if (e.key === '+' || e.key === '=') sph.radius = Math.max(controls.minDistance, sph.radius * 0.9);
    else if (e.key === '-') sph.radius = Math.min(controls.maxDistance, sph.radius * 1.1);
    else return;
    e.preventDefault();
    camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
  });

  // ---- render loop with inset viewport ----
  let firstFit = true;
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (firstFit) { fit(); firstFit = false; }
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // The view is drawn again only when something in it changed (the camera, a model, a colour, a part shown,
  // hidden or moved, the inset, the size), while the first-version letter's inset turns, and at least once a
  // second. Drawing an unchanged view 60 times a second took the computer from the model being built.
  let drawnSig = 0, drawnAt = -1e9;
  const mix = (h, v) => Math.imul(h ^ (Math.round(v * 4096) | 0), 16777619);
  const viewSig = (w, h, r) => {
    scene.updateMatrixWorld(); camera.updateMatrixWorld();
    let s = mix(mix(mix(mix(mix(2166136261, w), h), r.left), r.top), r.width);
    for (const e of camera.matrixWorld.elements) s = mix(s, e);
    for (const e of camera.projectionMatrix.elements) s = mix(s, e);
    scene.traverse(o => {
      s = mix(mix(s, o.id), o.visible ? 1 : 2);
      for (const e of o.matrixWorld.elements) s = mix(s, e);
      if (o.intensity !== undefined) s = mix(s, o.intensity);
      for (const m of [o.material].flat()) {
        if (!m) continue;
        s = mix(mix(mix(mix(s, m.id), m.version), m.opacity), m.visible ? 1 : 2);
        if (m.color) s = mix(mix(mix(s, m.color.r), m.color.g), m.color.b);
        if (m.map) s = mix(mix(s, m.map.id), m.map.version);
      }
      const g = o.geometry;
      if (g) {
        s = mix(mix(mix(s, g.id), g.drawRange.start), g.drawRange.count === Infinity ? -1 : g.drawRange.count);
        s = mix(mix(s, g.attributes.position?.version ?? 0), g.index?.version ?? 0);
      }
    });
    return s;
  };
  renderer.setAnimationLoop(time => {
    const moved = controls.update();
    shadow.visible = kitOn && camera.position.y > 0;          // not seen from under the bed
    const { width, height } = stage.getBoundingClientRect();
    const insetOn = getComputedStyle(inset).display !== 'none', ir = insetOn ? inset.getBoundingClientRect() : { left: 0, top: 0, width: 0 };
    const sig = viewSig(width, height, ir), turning = insetOn && !kitOn && !reducedMotion.matches;
    if (!moved && !turning && sig === drawnSig && time - drawnAt < 1000) return;
    drawnAt = time;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.render(scene, camera);

    if (insetOn) {
      const r = ir, s = stage.getBoundingClientRect();
      const x = r.left - s.left, y = s.bottom - r.bottom;
      insetCam.aspect = r.width / r.height;
      // a model's inset stands still; the first-version letter's turns slowly
      if (kitOn) insetCam.position.copy(insetTarget).addScaledVector(INSET_VIEW, insetR);
      else { const a = reducedMotion.matches ? 0.6 : time / 3000; insetCam.position.set(Math.sin(a) * insetR + insetTarget.x, insetTarget.y + insetR / 2, Math.cos(a) * insetR + insetTarget.z); }
      insetCam.lookAt(insetTarget);
      insetCam.updateProjectionMatrix();
      renderer.setScissorTest(true);
      renderer.setScissor(x, y, r.width, r.height);
      renderer.setViewport(x, y, r.width, r.height);
      renderer.setClearColor(asGiven(0x101a1d), 1);
      renderer.clear();
      const kv = kitGroup.visible, av = asmGroup.visible, bv = bed.visible, sv = shadow.visible;
      if (kitOn) { kitGroup.visible = false; asmGroup.visible = true; bed.visible = false; shadow.visible = false; }     // a model's inset: just the model, put together
      renderer.render(scene, insetCam);
      kitGroup.visible = kv; asmGroup.visible = av; bed.visible = bv; shadow.visible = sv;
      renderer.setClearColor(0x000000, 0);
    }
    // taken after drawing: three.js marks a two-sided see-through material changed as it draws it
    drawnSig = viewSig(width, height, ir);
  });

  // the page opens on the design left here last time, with its undo steps; else on the default model (not a change to undo)
  const draft = loadDraft();
  if (draft) {
    history.push(...draft.history); renderHistory();
    const k = KITS[draft.design.kit], n = k?.nameKey && draft.design.params?.[k.nameKey];
    if (typeof n === 'string' && k.carryName !== false && n.trim() && n !== kitDefaults(draft.design.kit)[k.nameKey]) sharedName = n.trim();
    applyDesignToControls(draft.design, { record: false }).finally(() => { draftOn = true; });
  } else if (MODELS[DEFAULT_MODEL][3] !== 'letterName') applyDesignToControls(cleanDesign({ ...getDesign(), kit: MODELS[DEFAULT_MODEL][3], params: null }), { record: false }).finally(() => { draftOn = true; });
  else draftOn = true;

  document.addEventListener('langchange', () => {
    describe();
    applyAsm();
    if (!busy.on) expLbl.textContent = t('dl.main');
  });
}

// ===== Language: toolbar button and everything rendered from script =====
$('#langbtn').addEventListener('click', () => setLang(getLang() === 'ar' ? 'en' : 'ar'));
function onLang() {
  const lb = $('#langbtn');
  lb.setAttribute('aria-label', t('tb.lang.label'));
  lb.setAttribute('lang', getLang() === 'ar' ? 'en' : 'ar');
  renderModels(); renderSwatches(); renderHistory(); renderPrinters();
  if (activeKit !== 'letterName') renderKitPanel(tabsNow().findIndex(x => x.classList.contains('on')));
  setWide(appEl.classList.contains('wide-rail'));
  expBadge.textContent = t('dl.badge.' + settings.format);
  if (!letterErr.hidden) readLetter();          // re-word a visible error
  if (!THREE) canvas.setAttribute('aria-label', t('view.none'));
}
document.addEventListener('langchange', onLang);
onLang();

// ===== Dialogs (settings, my designs, sign-in, name list, new design) =====
import('./panels.js').then(m => m.initPanels(app)).catch(err => console.error('panels failed', err));
import('./tools.js').then(m => { railPick = m.initTools(app); railPick(railTab === 'tools'); }).catch(err => console.error('tools failed', err));
