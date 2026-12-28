// ===== Dialogs: settings, my designs, sign-in notice, name list, new design =====
// Uses native <dialog>: modal focus trap, Esc to close and focus return are built in.
import { getLang } from './i18n.js';
import { DEFAULT_DESIGN, LIMITS } from './data.js';
import { loadDesigns, saveDesigns, newId, cleanDesign, MAX_DESIGNS, storeProblem, exportDesigns, importDesigns } from './store.js';
import { PRICE_FIELDS, PRICE_FLAGS, loadPricing, savePricing, measureParts, priceOf } from './pricing.js';

const $ = s => document.querySelector(s);

export function initPanels(app) {
  const { t, showToast } = app;
  // Focus the opener first: the browser returns focus to whatever was focused before
  // showModal(), and Safari does not focus a button when it is clicked.
  const open = (dlg, opener) => {
    dlg.returnTo = opener ?? document.activeElement;
    dlg.returnTo?.focus?.({ preventScroll: true });
    dlg.showModal();
  };
  // Backup: return focus to the control that opened the dialog.
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => d.returnTo?.focus?.()));
  // Click on the backdrop closes (the dialog box itself fills the <form>).
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

  // ---------- settings ----------
  const dS = $('#dlgSettings');
  const sLang = $('#setLang'), sFmt = $('#setFormat'), sInset = $('#setInset'), sGrid = $('#setGrid');
  $('#openSettings').addEventListener('click', e => {
    sLang.value = getLang(); sFmt.value = app.settings.format;
    sInset.checked = app.settings.inset; sGrid.checked = app.settings.grid; $('#setPrice').checked = P.s.on;
    open(dS, e.currentTarget);
  });
  sLang.addEventListener('change', () => app.setLang(sLang.value));
  sFmt.addEventListener('change', () => app.updateSettings({ format: sFmt.value }));
  sInset.addEventListener('change', () => app.updateSettings({ inset: sInset.checked }));
  sGrid.addEventListener('change', () => app.updateSettings({ grid: sGrid.checked }));

  // ---------- my designs (this browser only) ----------
  const dA = $('#dlgAccount'), list = $('#designs'), emptyNote = $('#designsEmpty');
  const fmtDate = ms => new Date(ms).toLocaleString(getLang() === 'en' ? 'en-GB' : 'ar', { dateStyle: 'medium', timeStyle: 'short' });
  const titleOf = d => app.designTitle(d);
  function render() {
    const designs = loadDesigns();
    list.replaceChildren(...designs.map(x => {
      const li = document.createElement('li');
      const info = document.createElement('div');
      const b = document.createElement('b'); b.textContent = x.newer ? t('acct.newer') : app.designLabel(x.design);   // user text: textContent only
      const small = document.createElement('small'); small.textContent = fmtDate(x.savedAt);
      info.append(b, small);
      const openB = Object.assign(document.createElement('button'), { type: 'button', className: 'btn-s', textContent: t('acct.open'), disabled: !!x.newer });
      openB.addEventListener('click', async () => {
        await app.setDesign(x.design);
        dA.close();
        showToast(t('acct.opened', { name: titleOf(x.design) }));
      });
      const del = Object.assign(document.createElement('button'), { type: 'button', className: 'btn-d', textContent: t('acct.delete') });
      del.addEventListener('click', () => {
        if (del.dataset.armed !== '1') {          // two-step delete, no browser confirm()
          del.dataset.armed = '1'; del.textContent = t('acct.confirm');
          setTimeout(() => { if (del.isConnected) { del.dataset.armed = ''; del.textContent = t('acct.delete'); } }, 4000);
          return;
        }
        saveDesigns(loadDesigns().filter(y => y.id !== x.id));
        showToast(t('acct.deleted', { name: x.newer ? t('acct.newer') : titleOf(x.design) }));
        render();
        list.querySelector('button')?.focus() ?? $('#saveDesign').focus();
      });
      li.append(info, openB, del);
      return li;
    }));
    emptyNote.hidden = designs.length > 0;
  }
  // Saves the current design. Returns 'saved' | 'full' | 'fail' | 'same'.
  function saveCurrent() {
    const d = cleanDesign(app.getDesign());
    const designs = loadDesigns();
    if (designs[0] && JSON.stringify(designs[0].design) === JSON.stringify(d)) return 'same';
    if (designs.length >= MAX_DESIGNS) return 'full';
    designs.unshift({ id: newId(), savedAt: Date.now(), design: d });
    return saveDesigns(designs) ? 'saved' : storeProblem() === 'quota' ? 'quota' : 'fail';
  }
  const saveMsg = r => ({ full: t('acct.full', { n: MAX_DESIGNS }), quota: t('acct.quota'), fail: t('acct.storeFail') }[r]);
  const notSaved = r => r === 'full' || r === 'quota' || r === 'fail';
  $('#openAccount').addEventListener('click', e => { render(); open(dA, e.currentTarget); });
  $('#saveDesign').addEventListener('click', () => {
    const r = saveCurrent();
    if (notSaved(r)) { showToast(saveMsg(r)); return; }
    showToast(t('acct.saved', { name: titleOf(app.getDesign()) }));
    render();
  });
  // a backup file of the saved designs, and reading one back (on this or another browser)
  $('#expDesigns').addEventListener('click', () => {
    const n = loadDesigns().length;
    if (!n) { showToast(t('acct.empty')); return; }
    app.saveBlob(new Blob([exportDesigns()], { type: 'application/json' }), `my-designs-${new Date().toLocaleDateString('en-CA')}.json`);
    showToast(t('acct.exported', { n }));
  });
  const impFile = $('#impDesigns');
  $('#impDesignsBtn').addEventListener('click', () => impFile.click());
  impFile.addEventListener('change', async () => {
    const f = impFile.files[0]; impFile.value = '';
    if (!f) return;
    const r = f.size > 2e6 ? { error: 'bad' } : importDesigns(await f.text());
    showToast(r.error ? t({ bad: 'acct.impBad', none: 'acct.impNone', quota: 'acct.quota', blocked: 'acct.storeFail' }[r.error])
      : t(r.skipped ? 'acct.impSome' : 'acct.imported', { n: r.added, m: r.skipped }));
    render();
  });

  // ---------- sign-in (no server: explain, never collect a password) ----------
  const dI = $('#dlgSignin');
  $('#openSignin').addEventListener('click', e => open(dI, e.currentTarget));
  $('#signinToAccount').addEventListener('click', () => {
    const opener = dI.returnTo;
    dI.close();
    render(); open(dA, opener);
  });

  // ---------- name list → ZIP of 3MF files ----------
  const MAX_NAMES = 50;
  const dL = $('#dlgList'), area = $('#listNames'), count = $('#listCount'), err = $('#listErr'), prog = $('#listProgress');
  const goBtn = $('#listGo'), cancelBtn = $('#listCancel');
  let running = false, cancelled = false;
  const parse = () => [...new Set(area.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
  const quoteList = ns => ns.slice(0, 3).map(n => (getLang() === 'en' ? `“${n.slice(0, 20)}”` : `«${n.slice(0, 20)}»`)).join(getLang() === 'en' ? ', ' : '، ') + (ns.length > 3 ? '…' : '');
  function validate() {
    const names = parse();
    count.textContent = t('list.count', { n: names.length });
    let msg = '';
    const long = names.filter(n => n.length > LIMITS.name);
    if (!names.length) msg = t('list.none');
    else if (names.length > MAX_NAMES) msg = t('list.tooMany', { max: MAX_NAMES, extra: names.length - MAX_NAMES });
    else if (long.length) msg = t('list.tooLong', { names: long.slice(0, 3).map(n => (getLang() === 'en' ? `“${n.slice(0, 20)}…”` : `«${n.slice(0, 20)}…»`)).join(getLang() === 'en' ? ', ' : '، ') });
    else {
      // each name checked against this model's own name field (its length, and the letters it can print)
      const misfit = names.filter(n => app.nameProblem(n));
      if (misfit.length) msg = t('list.misfit', { names: quoteList(misfit), max: app.nameMax() ?? LIMITS.name });
    }
    return { names, msg };
  }
  const showErr = msg => { err.textContent = msg; err.hidden = !msg; area.setAttribute('aria-invalid', !!msg); };
  area.addEventListener('input', () => { const { msg } = validate(); if (!err.hidden) showErr(msg); });
  $('#openList').addEventListener('click', e => {
    $('#listBody').textContent = t('list.body', { max: MAX_NAMES });
    if (!area.value.trim() && app.currentName()) area.value = app.currentName() + '\n';
    validate(); showErr(''); prog.textContent = '';
    open(dL, e.currentTarget);
    area.focus();
  });
  cancelBtn.addEventListener('click', () => { if (running) cancelled = true; else dL.close(); });
  dL.addEventListener('cancel', e => { if (running) { e.preventDefault(); cancelled = true; } });   // Esc while working = cancel the job
  goBtn.addEventListener('click', async () => {
    const { names, msg } = validate();
    if (msg) { showErr(msg); area.focus(); return; }
    showErr('');
    if (!app.isReady()) { showToast(t('dl.no3d')); return; }
    if (app.busy.on) return;
    const { zipSync } = await import('three/addons/libs/fflate.module.js');
    running = true; cancelled = false; app.busy.on = true;
    goBtn.disabled = true; area.disabled = true;
    const files = {}, pad = String(names.length).length, skipped = [];
    try {
      for (let i = 0; i < names.length; i++) {
        if (cancelled) break;
        prog.textContent = t('list.progress', { i: i + 1, n: names.length, name: names[i] });
        await new Promise(r => setTimeout(r, 0));          // let the progress paint
        let out;
        // a name the model cannot make (it builds nothing, say) is left out and named at the end, not the whole list lost
        try { out = await app.exportDesign('3mf', { name: names[i] }); }
        catch (e) { if (!e.kitMsg) throw e; skipped.push(names[i]); continue; }
        const { blob, filename } = out;
        files[`${String(i + 1).padStart(pad, '0')}-${filename}`] = new Uint8Array(await blob.arrayBuffer());
      }
      if (cancelled) { prog.textContent = ''; showToast(t('list.cancelled')); return; }
      if (!Object.keys(files).length) { prog.textContent = ''; showErr(t('list.noneMade', { names: quoteList(skipped) })); return; }
      const zip = new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' });   // 3MF is already compressed
      const letter = app.currentLetter();
      const fname = `${getLang() === 'en' ? 'name-list' : 'قائمة-أسماء'}-${letter}-${names.length}.zip`;
      app.saveBlob(zip, fname);
      prog.textContent = '';
      showToast(t('list.done', { file: fname, n: names.length - skipped.length, size: app.sizeText(zip.size) }) + (skipped.length ? ' ' + t('list.skipped', { names: quoteList(skipped) }) : ''));
      dL.close();
    } catch (e) {
      console.error(e);
      prog.textContent = '';
      showToast(t('dl.fail'));
    } finally {
      running = false; app.busy.on = false;
      goBtn.disabled = false; area.disabled = false;
    }
  });

  // ---------- new design ----------
  const dN = $('#dlgNew');
  $('#openNew').addEventListener('click', e => open(dN, e.currentTarget));
  $('#newGo').addEventListener('click', async () => {
    const r = saveCurrent();
    // Could not keep a copy: don't reset, so nothing is lost.
    if (notSaved(r)) { dN.close(); showToast(saveMsg(r)); return; }
    await app.setDesign(DEFAULT_DESIGN);
    dN.close();
    showToast(t(r === 'saved' || r === 'same' ? 'new.done' : 'new.doneNoSave'));
  });

  // ---------- price (owner only: turned on in the settings, kept in this browser) ----------
  // The weight and time are measured from the parts as they go to the printer; a number typed in (from the slicer)
  // replaces the estimate for this design only, and the labour minutes are kept per model.
  const P = loadPricing();
  let est = null, measuring = 0, timer = 0, waiting = false;
  const card = $('#priceCard'), pcTotal = $('#pcTotal'), pcMeta = $('#pcMeta'), dP = $('#dlgPrice');
  const pg = $('#prGrams'), pm = $('#prMin'), pl = $('#prLabour'), grid = $('#prSettings');
  const ESTIMATE = new Set(['infill', 'wall', 'density', 'flow', 'warmMin', 'swapMin']);
  const sar = v => t('pr.sar', { v: v.toFixed(2) });
  const gTxt = g => t('pr.g', { g: g < 10 ? g.toFixed(1) : g.toFixed(0) });
  const timeTxt = h => { const m = Math.round(h * 60); return m >= 60 ? t('pr.hm', { h: Math.floor(m / 60), m: m % 60 }) : t('pr.m', { m }); };
  const keyNow = () => JSON.stringify(app.getDesign());
  const kitNow = () => app.getDesign().kit;
  const over = () => (P.over?.key === keyNow() ? P.over : null);
  const savePrice = () => savePricing(P);
  // what the price is worked out from: the slicer's numbers where typed, else the estimate
  function inputs() {
    if (!est) return null;
    const o = over();
    return { grams: o?.grams ?? est.grams, hours: o?.minutes != null ? o.minutes / 60 : est.hours, labourMin: P.perModel[kitNow()] ?? P.s.labourMin, fromSlicer: o?.grams != null || o?.minutes != null };
  }
  async function measure() {
    timer = 0;
    if (!P.s.on) return;
    if (app.busy.on || !app.isReady()) { timer = setTimeout(measure, 800); return; }
    const gen = ++measuring;
    let r;
    try { r = await app.exportDesign('parts'); }
    catch (e) { if (!e.kitMsg) console.error(e); if (gen === measuring) { est = null; waiting = false; showPrice(); } return; }
    const m = measureParts(r.parts, P.s);
    r.parts.forEach(x => x.geometry.dispose());
    if (gen !== measuring) return;
    est = m; waiting = false; showPrice();
  }
  const measureSoon = () => { if (!P.s.on) return; waiting = true; clearTimeout(timer); timer = setTimeout(measure, 450); };
  app.onModel(measureSoon);

  function priceRows(r, withCost) {
    return [
      ...(withCost ? [['pr.row.elec', r.elec], ['pr.row.filament', r.filament], ['pr.row.labour', r.labour], ['pr.row.wear', r.wear], ['pr.row.cost', r.cost, 'sum'], ['pr.row.profit', r.markup],
        ...(r.adjust > 0.005 ? [['pr.row.adjust', r.adjust]] : [])] : []),
      ['pr.row.price', r.price, 'sum'], ...(P.s.vatOn ? [['pr.row.vat', r.vat]] : []), ['pr.row.total', r.total, 'total'],
    ].map(([k, v, cls]) => {
      const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td');
      if (cls) tr.className = cls;
      a.textContent = t(k, { p: k === 'pr.row.vat' ? P.s.vat : P.s.markup }); b.textContent = sar(v); b.className = 'n';
      tr.append(a, b);
      return tr;
    });
  }
  function showPrice() {
    card.hidden = !P.s.on;
    if (!P.s.on) return;
    const m = inputs();
    if (!m) { pcTotal.textContent = '—'; pcMeta.textContent = t(waiting ? 'pr.wait' : 'pr.none'); }
    else {
      const r = priceOf(m, P.s);
      pcTotal.textContent = sar(P.s.vatOn ? r.total : r.price);
      pcMeta.textContent = [t(P.s.vatOn ? 'pr.withVat' : 'pr.noVat'), gTxt(m.grams), timeTxt(m.hours), t(m.fromSlicer ? 'pr.slicer' : 'pr.est')].join(' · ');
    }
    card.setAttribute('aria-label', `${t('pr.title')}: ${pcTotal.textContent} — ${pcMeta.textContent}`);
    if (dP.open) fillPrice();
  }
  function fillPrice() {
    $('#prWhat').textContent = app.designLabel(app.getDesign());     // user text: textContent only
    const o = over();
    // an empty field means «use the estimate», shown as its placeholder; a field being typed in is left alone
    if (document.activeElement !== pg) pg.value = o?.grams ?? '';
    if (document.activeElement !== pm) pm.value = o?.minutes ?? '';
    if (document.activeElement !== pl) pl.value = P.perModel[kitNow()] ?? '';
    pg.placeholder = est ? est.grams.toFixed(1) : '';
    pm.placeholder = est ? String(Math.round(est.hours * 60)) : '';
    pl.placeholder = String(P.s.labourMin);
    $('#prGramsEst').textContent = est ? t('pr.estG', { v: gTxt(est.grams) }) : t('pr.none');
    $('#prMinEst').textContent = est ? t('pr.estT', { v: timeTxt(est.hours), n: est.swaps }) : '';
    const m = inputs();
    $('#prTable').replaceChildren(...(m ? priceRows(priceOf(m, P.s), true) : []));
  }
  function buildPriceSettings() {
    const field = ([k, [, lo, hi]]) => {
      const lab = document.createElement('label'), sp = document.createElement('span');
      const inp = Object.assign(document.createElement('input'), { type: 'number', min: lo, max: hi, step: 'any', value: P.s[k] });
      inp.dataset.pk = k; sp.textContent = t('pr.f.' + k);
      inp.addEventListener('input', () => {
        if (inp.value.trim() === '' || !Number.isFinite(+inp.value)) return;
        P.s[k] = Math.min(hi, Math.max(lo, +inp.value)); savePrice();
        if (ESTIMATE.has(k)) measureSoon();
        showPrice();
      });
      lab.append(sp, inp);
      return lab;
    };
    const flag = k => {
      const lab = document.createElement('label'), sp = document.createElement('span');
      const inp = Object.assign(document.createElement('input'), { type: 'checkbox', checked: P.s[k] });
      lab.className = 'chk'; inp.dataset.pk = k; sp.textContent = t('pr.f.' + k);
      inp.addEventListener('change', () => { P.s[k] = inp.checked; savePrice(); showPrice(); });
      lab.append(inp, ' ', sp);
      return lab;
    };
    grid.replaceChildren(...Object.entries(PRICE_FIELDS).map(field), ...['elecVat', 'vatOn'].map(flag));
  }
  const numOr = el => (el.value.trim() === '' || !Number.isFinite(+el.value) || +el.value < 0 ? null : +el.value);
  const setOver = () => {
    const g = numOr(pg), mi = numOr(pm);
    P.over = g == null && mi == null ? null : { key: keyNow(), ...(g != null && { grams: Math.min(g, 20000) }), ...(mi != null && { minutes: Math.min(mi, 20000) }) };
    savePrice(); showPrice();
  };
  pg.addEventListener('input', setOver);
  pm.addEventListener('input', setOver);
  pl.addEventListener('input', () => {
    const v = numOr(pl);
    if (v == null) delete P.perModel[kitNow()]; else P.perModel[kitNow()] = Math.min(v, 1440);
    savePrice(); showPrice();
  });
  $('#prReset').addEventListener('click', () => {
    for (const [k, [d]] of Object.entries(PRICE_FIELDS)) P.s[k] = d;
    for (const [k, d] of Object.entries(PRICE_FLAGS)) if (k !== 'on') P.s[k] = d;
    savePrice(); buildPriceSettings(); measureSoon(); showPrice();
  });
  card.addEventListener('click', () => { buildPriceSettings(); fillPrice(); open(dP, card); });
  const sPrice = $('#setPrice');
  sPrice.addEventListener('change', () => { P.s.on = sPrice.checked; savePrice(); showPrice(); measureSoon(); });

  // the quote: printed from this page (no server), so it is a quote and not a tax invoice
  $('#prPrint').addEventListener('click', () => {
    const m = inputs();
    if (!m) { showToast(t('pr.none')); return; }
    const r = priceOf(m, P.s), internal = $('#prInternal').checked, now = new Date();
    const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    if (P.seqDay !== day) { P.seqDay = day; P.seq = 0; }
    P.seq++; savePrice();
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const row = (k, v) => { const tr = el('tr'); tr.append(el('th', null, t(k)), el('td', null, v)); return tr; };
    const head = el('div', 'qhead'), who = el('div'), meta = el('div');
    who.append(el('h1', null, t('q.title')), el('div', null, t('brand')));
    meta.append(el('div', null, `${t('q.no')}: Q-${day}-${String(P.seq).padStart(3, '0')}`), el('div', null, `${t('q.date')}: ${now.toLocaleDateString(getLang() === 'en' ? 'en-GB' : 'ar', { dateStyle: 'long' })}`));
    head.append(who, meta);
    const facts = el('table'), money = el('table');
    facts.append(row('q.model', app.designLabel(app.getDesign())), row('q.size', $('#dims').textContent), row('q.weight', gTxt(m.grams)), row('q.time', timeTxt(m.hours)), row('q.colours', String(est.colours)));
    money.append(...priceRows(r, internal));
    $('#quote').replaceChildren(head, ...(internal ? [el('div', 'qint', t('q.internal'))] : []), facts, money, el('p', 'qnote', t('q.note')));
    window.print();
  });
  showPrice(); measureSoon();

  document.addEventListener('langchange', () => {
    showPrice(); if (dP.open) buildPriceSettings();
    if (dA.open) render();
    if (dL.open) { $('#listBody').textContent = t('list.body', { max: MAX_NAMES }); validate(); }
    sLang.value = getLang();
  });
}
