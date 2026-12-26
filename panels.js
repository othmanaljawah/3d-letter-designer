// ===== Dialogs: settings, my designs, sign-in notice, name list, new design =====
// Uses native <dialog>: modal focus trap, Esc to close and focus return are built in.
import { getLang } from './i18n.js';
import { DEFAULT_DESIGN, LIMITS } from './data.js';
import { loadDesigns, saveDesigns, newId, cleanDesign, MAX_DESIGNS } from './store.js';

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
    sInset.checked = app.settings.inset; sGrid.checked = app.settings.grid;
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
    return saveDesigns(designs) ? 'saved' : 'fail';
  }
  const saveMsg = r => ({ full: t('acct.full', { n: MAX_DESIGNS }), fail: t('acct.storeFail') }[r]);
  $('#openAccount').addEventListener('click', e => { render(); open(dA, e.currentTarget); });
  $('#saveDesign').addEventListener('click', () => {
    const r = saveCurrent();
    if (r === 'full' || r === 'fail') { showToast(saveMsg(r)); return; }
    showToast(t('acct.saved', { name: titleOf(app.getDesign()) }));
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
    if (r === 'full' || r === 'fail') { dN.close(); showToast(saveMsg(r)); return; }
    await app.setDesign(DEFAULT_DESIGN);
    dN.close();
    showToast(t(r === 'saved' || r === 'same' ? 'new.done' : 'new.doneNoSave'));
  });

  document.addEventListener('langchange', () => {
    if (dA.open) render();
    if (dL.open) { $('#listBody').textContent = t('list.body', { max: MAX_NAMES }); validate(); }
    sLang.value = getLang();
  });
}
