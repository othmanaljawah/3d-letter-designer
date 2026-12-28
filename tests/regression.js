// Regression suite for the designer page.
// Run in the browser console on the page (or inject it): `await runSuite()`.
// Every test resets the state it touches. Returns [{id, name, status, detail}].
window.runSuite = async function runSuite() {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  // waits until f() is true (checked every 50 ms, at most `ms`), and returns its last answer
  const until = async (f, ms = 10000) => { for (const t0 = Date.now(); !f() && Date.now() - t0 < ms;) await wait(50); return f(); };
  const visible = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const mobile = matchMedia('(max-width: 800px), (max-height: 520px)').matches;
  const type = async (el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); await wait(60); };
  const out = [];
  // the suite changes settings and saved designs: keep the user's and put them back at the end
  const keep = { s: localStorage.getItem('tk.settings'), d: localStorage.getItem('tk.designs'), l: localStorage.getItem('tk.lang'), p: localStorage.getItem('tk.price') };
  localStorage.removeItem('tk.settings');
  if (document.documentElement.lang !== 'ar') { $('#langbtn').click(); await wait(200); }
  const T = async (id, name, fn, onlyIf = true) => {
    if (!onlyIf) { out.push({ id, name, status: 'N/A', detail: 'not applicable at this viewport' }); return; }
    try { const d = await fn(); out.push({ id, name, status: d === true || d === undefined ? 'PASS' : 'FAIL', detail: d === true || d === undefined ? '' : String(d) }); }
    catch (e) { out.push({ id, name, status: 'FAIL', detail: e.message }); }
  };

  // contrast helpers
  const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const bgOf = e => { while (e) { const c = getComputedStyle(e).backgroundColor; if (!c.includes('rgba(0, 0, 0, 0)') && c !== 'transparent') return c; e = e.parentElement; } return 'rgb(13,20,23)'; };

  // «اسم فوق حرف» is now a model with its own panel; the first, simpler panel opens only for a design
  // saved with it. The tests of that panel open such a design from «تصاميمي» first.
  const openLegacy = async () => {
    localStorage.setItem('tk.designs', JSON.stringify([{ id: 'legacy', savedAt: Date.now(), design: { letter: 'A', letterFont: 'bold', name: 'اسم تجريبي', nameFont: 'tajawal', thickness: 0.6, size: 120, depth: 20, color: '#1b2a41', kit: 'letterName', params: null } }]));
    $('#openAccount').click(); await wait(50);
    $('#designs .btn-s').click();
    for (let i = 0; i < 100 && !$('#tabs [data-sec=text]').checkVisibility(); i++) await wait(50);
    await wait(400); localStorage.removeItem('tk.designs');
  };
  await openLegacy();

  await T('F01', 'Tabs: one tab selected, matching section shown', async () => {
    const tabs = $$('#tabs [data-sec]');
    for (const t of tabs) {
      t.click(); await wait(30);
      const shown = $$('.sec').filter(visible);
      if (shown.length !== 1 || shown[0].dataset.sec !== t.dataset.sec) return `tab ${t.dataset.sec} shows ${shown.map(s => s.dataset.sec)}`;
      if (t.getAttribute('aria-selected') !== 'true') return `tab ${t.dataset.sec} missing aria-selected=true`;
    }
    $('#tabs [data-sec=text]').click();
  });

  if (mobile) { $('#topnav [data-tn=models]').click(); await wait(50); if (!$('#rail').classList.contains('sheet')) { $('#topnav [data-tn=models]').click(); await wait(50); } }

  // DEF: the row of the model the page opens on («اسم فوق حرف»). Every model is built, so none says «قريبًا» (soon).
  const DEF = (await import('../data.js')).DEFAULT_MODEL;
  await T('F02', 'Model list: every model is built (none says soon); picking one selects only that one', async () => {
    const def = $$('.mb')[DEF];
    const noneSoon = !$('.ver.soon') && $$('.mrow .ver').every(v => /^v\d/.test(v.textContent));
    $$('.mb')[1].click(); await until(() => $$('.mb')[1].classList.contains('on') && !/جارٍ|Preparing/.test($('#dims').textContent));
    const picked = $$('.mb.on').length === 1 && $$('.mb')[1].classList.contains('on');
    def.click(); await until(() => def.classList.contains('on') && $$('.mb.on').length === 1 && !/جارٍ|Preparing/.test($('#dims').textContent));
    const on = $$('.mb.on'); const r = on.length === 1 && on[0] === def && noneSoon && picked ? true : `${on.length} selected, none soon ${noneSoon}, picked ${picked}`;
    if (mobile) { $('#topnav [data-tn=models]').click(); await wait(50); if (!$('#rail').classList.contains('sheet')) { $('#topnav [data-tn=models]').click(); await wait(50); } }
    return r;
  });

  await T('F03', 'Favourite toggles and reports state (aria-pressed)', async () => {
    const f = $('.fav'); f.click(); await wait(20);
    const a = f.getAttribute('aria-pressed'), t = f.textContent; f.click(); await wait(20);
    if (a !== 'true') return `aria-pressed after toggle = ${a}`;
    if (t !== '★') return 'star not filled';
  });
  await T('F03b', 'A favourite moves to the top of the list, and back when taken off', async () => {
    const last = $$('.mrow').at(-1), i = last.dataset.i;
    last.querySelector('.fav').click(); await wait(20);
    const top = $('.mrow').dataset.i === i;
    $(`.mrow[data-i="${i}"] .fav`).click(); await wait(20);
    const back = $$('.mrow').at(-1).dataset.i === i;
    return (top && back) || `top ${top}, back ${back}`;
  });

  await T('F04', 'Favourite buttons name their model', () => {
    const names = $$('.fav').map(f => f.getAttribute('aria-label'));
    return new Set(names).size === names.length || `duplicate labels e.g. "${names[0]}"`;
  });

  const s = $('#msearch');
  await T('F05', 'Search: existing term filters list', async () => {
    await type(s, 'لوحة');
    const vis = $$('.mrow').filter(visible);
    return vis.length > 0 && vis.every(r => r.textContent.includes('لوحة')) || `visible=${vis.length}`;
  });
  await T('F06', 'Search: no match shows an empty-state message', async () => {
    await type(s, 'zzzz');
    const e = $('#mempty'); return visible(e) || 'no empty-state message';
  });
  await T('F07', 'Search: surrounding spaces ignored', async () => {
    await type(s, '  لوحة  '); return $$('.mrow').filter(visible).length > 0 || 'no results';
  });
  await T('F08', 'Search: Arabic spelling variants (ه/ة, أ/ا) match', async () => {
    await type(s, 'لوحه'); const a = $$('.mrow').filter(visible).length;
    await type(s, 'اسم عربي وانجليزي'); const b = $$('.mrow').filter(visible).length;   // إ typed as ا
    await type(s, 'ميداليه'); const c = $$('.mrow').filter(visible).length;
    return a > 0 && b > 0 && c > 0 || `لوحه=${a} ميداليه=${c}`;
  });
  await T('F09', 'Search: clearing restores the full list', async () => {
    await type(s, ''); return $$('.mrow').filter(visible).length === $$('.mrow').length || 'list not restored';
  });

  if (mobile) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(50); }   // close the sheet
  await openLegacy();

  await T('F10', 'Sliders: value readout follows the slider', async () => {
    $('#tabs [data-sec=shape]').click(); const w = $('#w'); await type(w, '200');
    const ok = $('#wv').textContent === '200'; await type(w, '120'); $('#tabs [data-sec=text]').click(); return ok || 'readout stale';
  });

  const view = $('#view'), letter = $('#letter'), err = () => $('#letter-err');
  await T('F11', 'Letter: typing B updates the 3D model', async () => {
    await type(letter, 'B'); await wait(400);
    const ok = (view.getAttribute('aria-label') || '').includes('B'); await type(letter, 'A'); await wait(300);
    return ok || `canvas label: ${view.getAttribute('aria-label')}`;
  });
  await T('F12', 'Letter: unsupported character shows a clear message', async () => {
    await type(letter, '@'); await wait(100);
    const ok = visible(err()) && err().textContent.trim().length > 5; await type(letter, 'A'); await wait(200);
    return ok || 'no validation message';
  });
  await T('F16', 'Letter: Arabic letter (ع) loads its font and updates the model', async () => {
    await type(letter, 'ع');
    for (let i = 0; i < 100 && !(view.getAttribute('aria-label') || '').includes('ع'); i++) await wait(100);
    const ok = (view.getAttribute('aria-label') || '').includes('ع') && !visible(err());
    await type(letter, 'A'); await wait(300);
    return ok || `canvas label: ${view.getAttribute('aria-label')}, error shown: ${visible(err())}`;
  });
  await T('F17', 'Letter: tashkeel is ignored (بَ → ب)', async () => {
    letter.maxLength = 2; await type(letter, 'بَ'); letter.maxLength = 1;
    for (let i = 0; i < 100 && !(view.getAttribute('aria-label') || '').includes('الحرف ب'); i++) await wait(100);   // (the name «اسم تجريبي» has a ب of its own)
    const ok = !visible(err()) && (view.getAttribute('aria-label') || '').includes('الحرف ب');
    await type(letter, 'A'); await wait(300); return ok || `label: ${view.getAttribute('aria-label')}`;
  });
  await T('F18', 'Letter font menu changes the letter shape and keeps the choice', async () => {
    const sel = $('#letterFont'), dimsEl = $('#dims'), before = dimsEl.textContent;
    sel.value = 'thin'; sel.dispatchEvent(new Event('change'));
    for (let i = 0; i < 100 && dimsEl.textContent === before; i++) await wait(100);
    const after = dimsEl.textContent, kept = sel.value === 'thin';
    sel.value = 'bold'; sel.dispatchEvent(new Event('change'));
    for (let i = 0; i < 50 && dimsEl.textContent !== before; i++) await wait(100);
    return after !== before && kept && dimsEl.textContent === before || `before "${before}", thin "${after}", back "${dimsEl.textContent}", kept=${kept}`;
  });
  await T('F13', 'Letter: empty field explains what is needed', async () => {
    await type(letter, ''); await wait(100);
    const ok = visible(err()); await type(letter, 'A'); await wait(200); return ok || 'no message for empty letter';
  });
  await T('F14', 'Name: has a length limit', () => {
    const n = $('#nameIn'); return (n && n.maxLength > 0 && n.maxLength <= 40) || 'no maxlength';
  });

  await T('F15', 'No control is left as a placeholder', async () => {
    if ($('[data-todo]')) return 'a control is still marked data-todo';
    const opens = [['#openSettings', '#dlgSettings'], ['#openAccount', '#dlgAccount'], ['#openList', '#dlgList'], ['#openNew', '#dlgNew']];
    if (!mobile) opens.push(['#openSignin', '#dlgSignin']);
    for (const [btn, dlg] of opens) {
      $(btn).click(); await wait(60);
      const ok = $(dlg).open; $(dlg).close(); await wait(30);
      if (!ok) return `${btn} did not open its dialog`;
    }
  });

  await T('A01', 'Every visible button has an accessible name', () => {
    const bad = $$('button').filter(visible).filter(b => !(b.getAttribute('aria-label') || b.textContent).trim());
    return bad.length === 0 || `${bad.length} unnamed`;
  });
  await T('A02', 'Tabs expose tab roles', () => $('#tabs').getAttribute('role') === 'tablist' && $$('#tabs [data-sec]').every(t => t.getAttribute('role') === 'tab') || 'missing role=tab');
  await T('A03', 'Every form control has a label', () => {
    const bad = $$('input,select').filter(visible).filter(i => !(i.closest('label') || i.getAttribute('aria-label') || (i.id && $(`label[for="${i.id}"]`))));
    return bad.length === 0 || `${bad.length} unlabeled: ${bad.map(b => b.id || b.className).join(',')}`;
  });
  await T('A04', 'Keyboard focus is visible (focus-visible rule)', () => {
    const rules = [...document.styleSheets].flatMap(sh => { try { return [...sh.cssRules]; } catch { return []; } });
    return rules.some(r => r.selectorText && r.selectorText.includes(':focus-visible')) || 'no :focus-visible style';
  });
  await T('A05', 'Text contrast ≥ 4.5:1 (WCAG 1.4.3)', () => {
    const els = $$('.note, .ver, .cnt, .hint, .lock-badge, .sec label, .brand small, .more summary, .btsec, .vbtn').filter(visible);
    const bad = els.map(e => [e, ratio(getComputedStyle(e).color, bgOf(e))]).filter(([, r]) => r < 4.5);
    return bad.length === 0 || bad.slice(0, 4).map(([e, r]) => `${e.className}:${r.toFixed(2)}`).join(' ');
  });
  await T('A06', 'Touch targets ≥ 24×24 px (WCAG 2.5.8)', () => {
    const bad = $$('button, select, input').filter(visible).filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && (r.width < 24 || r.height < 24) && b.type !== 'range'; });
    return bad.length === 0 || `${bad.length} small: ${bad.slice(0, 3).map(b => b.className || b.id)}`;
  });
  await T('A07', '3D view is focusable and described', () => view.tabIndex === 0 && !!view.getAttribute('aria-label') || 'canvas not focusable / unlabeled');
  await T('A08', 'Colour swatches report selection', () => $$('#swatches button').every(b => b.hasAttribute('aria-pressed')) || 'no aria-pressed');

  await T('R01', 'No horizontal page scroll', () => document.documentElement.scrollWidth <= innerWidth + 1 || `scrollWidth ${document.documentElement.scrollWidth} > ${innerWidth}`);
  await T('R02', 'Viewer toolbar does not overlap the inset preview', () => {
    const a = $('.vtools').getBoundingClientRect(), i = $('.inset');
    if (!visible(i)) return true; const b = i.getBoundingClientRect();
    const hit = !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    if (!hit) return true;
    const kids = $$('.vtools > *').map(k => k.getBoundingClientRect());
    return !kids.some(k => !(k.right <= b.left || b.right <= k.left || k.bottom <= b.top || b.bottom <= k.top)) || 'toolbar buttons overlap inset';
  }, !mobile);
  await T('M01', 'Mobile: النماذج opens and closes the models sheet', async () => {
    const btn = $('#topnav [data-tn=models]'), rail = $('#rail');
    rail.classList.remove('sheet'); btn.click(); await wait(50); const opened = rail.classList.contains('sheet');
    const exp = btn.getAttribute('aria-expanded');
    btn.click(); await wait(50); const closed = !rail.classList.contains('sheet');
    if (!opened) return 'did not open'; if (!closed) return 'second tap did not close'; if (exp !== 'true') return 'aria-expanded not set';
  }, mobile);
  await T('M02', 'Mobile: Escape closes the sheet', async () => {
    const btn = $('#topnav [data-tn=models]'), rail = $('#rail');
    if (!rail.classList.contains('sheet')) btn.click(); await wait(50);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(50);
    const ok = !rail.classList.contains('sheet'); rail.classList.remove('sheet'); return ok || 'still open';
  }, mobile);
  await T('M03', 'Mobile: picking a model closes the sheet', async () => {
    const btn = $('#topnav [data-tn=models]'), rail = $('#rail');
    if (!rail.classList.contains('sheet')) btn.click(); await wait(50);
    $$('.mb')[DEF].click(); await wait(50); return !rail.classList.contains('sheet') || 'still open';
  }, mobile);
  await T('M04', 'Mobile: nav state matches the sheet', async () => {
    const m = $('#topnav [data-tn=models]'); return m.classList.contains('on') === $('#rail').classList.contains('sheet') || 'النماذج highlighted while sheet is closed';
  }, mobile);
  await T('M06', 'Mobile: الأدوات opens the sheet on the tools list; a second tap closes it; النماذج opens it on the models', async () => {
    const tn = $('#topnav [data-tn=tools]'), mn = $('#topnav [data-tn=models]'), rail = $('#rail');
    rail.classList.remove('sheet');
    tn.click(); await wait(50);
    const tools = rail.classList.contains('sheet') && visible($('.tlist')) && $$('.tcard').length === 2 && tn.classList.contains('on') && !mn.classList.contains('on');
    tn.click(); await wait(50); const closed = !rail.classList.contains('sheet') && !tn.classList.contains('on');
    mn.click(); await wait(50); const models = rail.classList.contains('sheet') && visible($('#mods')) && !visible($('.tlist')) && mn.classList.contains('on');
    mn.click(); await wait(50);
    return (tools && closed && models && !rail.classList.contains('sheet')) || `tools ${tools}, closed ${closed}, models ${models}`;
  }, mobile);
  await T('M05', 'Mobile: bottom bar does not hide the last settings field', () => {
    const last = $$('.sec.on label, .sec.on .tpl, .sec.on .swatches').pop();
    document.scrollingElement.scrollTop = 1e6;
    const r = last.getBoundingClientRect(), bar = $('#rail').getBoundingClientRect();
    const ok = r.bottom <= bar.top + 1; document.scrollingElement.scrollTop = 0; return ok || `field bottom ${Math.round(r.bottom)} > bar top ${Math.round(bar.top)}`;
  }, mobile);

  // ---------- Export (downloads are intercepted; nothing is saved to disk) ----------
  const { ThreeMFLoader } = await import('three/addons/loaders/3MFLoader.js');
  const { STLLoader } = await import('three/addons/loaders/STLLoader.js');
  const { unzipSync, strFromU8 } = await import('three/addons/libs/fflate.module.js');
  const caps = [], names = [];
  const origURL = URL.createObjectURL, origClick = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = b => { caps.push(b); return origURL.call(URL, b); };
  HTMLAnchorElement.prototype.click = function () { if (this.download) names.push(this.download); else origClick.call(this); };
  const exp = $('#exp');
  let sawBusy = false;
  const mo = new MutationObserver(() => { if (exp.getAttribute('aria-busy') === 'true' && exp.disabled) sawBusy = true; });
  mo.observe(exp, { attributes: true });
  const press = async sel => {
    const n = caps.length; $(sel).click(); await wait(20);
    for (let i = 0; i < 1200 && (exp.disabled || caps.length === n); i++) { await wait(50); if (!exp.disabled && caps.length === n && i > 10) break; }
    return caps.length > n ? caps.at(-1) : null;
  };
  const setVal = async (el, v) => { await type(el, v); await wait(80); };
  const parse3MF = async blob => {
    const buf = await blob.arrayBuffer();
    const xml = strFromU8(unzipSync(new Uint8Array(buf))['3D/3dmodel.model']);
    const meshes = []; new ThreeMFLoader().parse(buf).traverse(o => o.isMesh && meshes.push(o));
    const size = g => { g.computeBoundingBox(); const b = g.boundingBox; return { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z, z0: b.min.z }; };
    return { xml, meshes: meshes.map(m => ({ name: m.name, ...size(m.geometry) })) };
  };
  await openLegacy();          // (on phones M03 picked «اسم فوق حرف» again)
  const W = $('#w'), D = $('#d'), nm = $('#nameIn');
  const saved = { w: W.value, d: D.value, n: nm.value, l: letter.value };
  if (mobile) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(50); }   // close the sheet

  await T('X01', 'Download (3MF): 3 coloured parts, sizes match the sliders', async () => {
    const blob = await press('#exp'); if (!blob) return 'no file produced';
    const { xml, meshes } = await parse3MF(blob);
    const body = meshes.find(m => m.name === 'جسم الحرف'), dots = meshes.find(m => m.name === 'النقاط'), name = meshes.find(m => m.name === 'الاسم');
    if (meshes.length !== 3 || !body || !dots || !name) return `parts: ${meshes.map(m => m.name)}`;
    if (Math.abs(Math.max(body.x, body.y) - +W.value) > 0.5 || Math.abs(body.z - +D.value) > 0.01) return `body ${body.x.toFixed(1)}×${body.y.toFixed(1)}×${body.z} vs longest side ${W.value}, depth ${D.value}`;
    if (Math.abs(dots.z0 - +D.value) > 0.01) return `dots start at z=${dots.z0}, expected ${D.value}`;
    if (Math.abs(name.z - 3) > 0.01 || name.z0 !== 0) return `name thickness ${name.z}`;
    if ((xml.match(/displaycolor=/g) || []).length !== 3) return 'colour count';
    if (!/\.3mf$/.test(names.at(-1))) return `filename ${names.at(-1)}`;
  });
  await T('X02', 'Download shows busy state, then confirms with file name', async () => {
    const t = $('#toast').textContent;
    return sawBusy && t.includes('تم تنزيل') && t.includes('.3mf') || `busy=${sawBusy} toast="${t}"`;
  });
  await T('X03', 'Other settings flow into the file (letter B, 60 mm, 8 mm, red)', async () => {
    await setVal(letter, 'B'); await setVal(W, '60'); await setVal(D, '8');
    $$('#swatches button')[1].click(); await wait(50);
    const blob = await press('#exp'); const { xml, meshes } = await parse3MF(blob);
    const body = meshes.find(m => m.name === 'جسم الحرف');
    $$('#swatches button')[0].click();
    const ok = Math.abs(Math.max(body.x, body.y) - 60) < 0.5 && Math.abs(body.z - 8) < 0.01 && xml.includes('#C8102EFF') && names.at(-1).includes('-B-');
    return ok || `body ${body.x.toFixed(1)}×${body.y.toFixed(1)}×${body.z}, file ${names.at(-1)}`;
  });
  await T('X04', 'Empty name: file has the letter only, and the user is told', async () => {
    await setVal(nm, '');
    const blob = await press('#exp'); const { meshes } = await parse3MF(blob);
    const t = $('#toast').textContent;
    return meshes.length === 2 && t.includes('فارغة') || `${meshes.length} parts, toast "${t}"`;
  });
  await T('X05', 'Invalid letter blocks the download with guidance', async () => {
    await setVal(letter, '@'); const n = caps.length;
    exp.click(); await wait(300);
    const ok = caps.length === n && $('#toast').textContent.includes('الحرف') && document.activeElement === letter;
    return ok || `files=${caps.length - n}, focus=${document.activeElement.id}`;
  });
  await T('X08', 'Arabic letter (ص) exports a watertight body at the chosen size', async () => {
    const { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const THREE = await import('three');
    await setVal(letter, 'ص');
    for (let i = 0; i < 100 && !(view.getAttribute('aria-label') || '').includes('ص'); i++) await wait(100);
    const blob = await press('#exp'); const buf = await blob.arrayBuffer();
    const meshes = []; new ThreeMFLoader().parse(buf).traverse(o => o.isMesh && meshes.push(o));
    const body = meshes.find(m => m.name === 'جسم الحرف');
    let g = new THREE.BufferGeometry(); g.setAttribute('position', body.geometry.getAttribute('position'));
    if (body.geometry.index) g.setIndex(body.geometry.index);
    g = mergeVertices(g, 1e-9); const idx = g.index.array, m = new Map();
    for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { const k = a < b ? a + '_' + b : b + '_' + a; m.set(k, (m.get(k) || 0) + 1); }
    const bad = [...m.values()].filter(c => c !== 2).length;
    g.computeBoundingBox(); const b = g.boundingBox, side = Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
    return bad === 0 && Math.abs(side - +W.value) < 0.5 && names.at(-1).includes('-ص') || `edges not shared by exactly 2 faces: ${bad}, longest side ${side.toFixed(1)}, file ${names.at(-1)}`;
  });
  await T('X09', 'Font menu: each letter font exports a different, watertight letter', async () => {
    const { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const THREE = await import('three');
    const sel = $('#letterFont'), out = [];
    for (const font of ['bold', 'deco', 'thin']) {
      sel.value = font; sel.dispatchEvent(new Event('change'));
      const blob = await press('#exp'); if (!blob) return `no file for ${font}`;
      const meshes = []; new ThreeMFLoader().parse(await blob.arrayBuffer()).traverse(o => o.isMesh && meshes.push(o));
      const body = meshes.find(m => m.name === 'جسم الحرف').geometry;
      let g = new THREE.BufferGeometry(); g.setAttribute('position', body.getAttribute('position')); if (body.index) g.setIndex(body.index);
      g = mergeVertices(g, 1e-9); const idx = g.index.array, m = new Map();
      for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { const k = a < b ? a + '_' + b : b + '_' + a; m.set(k, (m.get(k) || 0) + 1); }
      g.computeBoundingBox(); const bb = g.boundingBox;
      out.push({ font, bad: [...m.values()].filter(c => c !== 2).length, w: bb.max.x - bb.min.x, h: bb.max.y - bb.min.y, tris: idx.length / 3 });
    }
    sel.value = 'bold'; sel.dispatchEvent(new Event('change')); await wait(300);
    const distinct = new Set(out.map(o => `${o.w.toFixed(1)}x${o.h.toFixed(1)}x${o.tris}`)).size === 3;
    const ok = distinct && out.every(o => o.bad === 0 && Math.abs(Math.max(o.w, o.h) - +W.value) < 0.5);
    return ok || out.map(o => `${o.font}: ${o.w.toFixed(1)}×${o.h.toFixed(1)}, ${o.tris} tris, bad edges ${o.bad}`).join('; ');
  });
  await T('X10', 'Name font menu: each name font exports a different, watertight name', async () => {
    const { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const THREE = await import('three');
    const sel = $('#nameFont'), out = [];
    await setVal(nm, 'عائشة Sara');
    for (const font of ['tajawal', 'lalezar', 'rakkas', 'ruqaa']) {
      sel.value = font; sel.dispatchEvent(new Event('change'));
      const blob = await press('#exp'); if (!blob) return `no file for ${font}`;
      const meshes = []; new ThreeMFLoader().parse(await blob.arrayBuffer()).traverse(o => o.isMesh && meshes.push(o));
      const geo = meshes.find(m => m.name === 'الاسم')?.geometry; if (!geo) return `no name part for ${font}`;
      let g = new THREE.BufferGeometry(); g.setAttribute('position', geo.getAttribute('position')); if (geo.index) g.setIndex(geo.index);
      g = mergeVertices(g, 1e-6); const idx = g.index.array, m = new Map();
      for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[idx[i], idx[i + 1]], [idx[i + 1], idx[i + 2]], [idx[i + 2], idx[i]]]) { const k = a < b ? a + '_' + b : b + '_' + a; m.set(k, (m.get(k) || 0) + 1); }
      out.push({ font, kept: sel.value === font, bad: [...m.values()].filter(c => c !== 2).length, tris: idx.length / 3 });
    }
    sel.value = 'tajawal'; sel.dispatchEvent(new Event('change')); await wait(300);
    const ok = new Set(out.map(o => o.tris)).size === 4 && out.every(o => o.bad === 0 && o.kept);
    return ok || out.map(o => `${o.font}: ${o.tris} tris, bad edges ${o.bad}, kept ${o.kept}`).join('; ');
  });
  await setVal(letter, 'A'); await setVal(nm, saved.n);
  await T('X06', 'Double click produces one file', async () => {
    const n = caps.length; exp.click(); exp.click(); await wait(20);
    for (let i = 0; i < 1200 && exp.disabled; i++) await wait(50);
    await wait(100); return caps.length - n === 1 || `${caps.length - n} files`;
  });
  await T('X07', 'STL and per-colour ZIP are valid', async () => {
    if (mobile) { $('details.more').open = true; }
    const s = await press('[data-format=stl]'); const g = new STLLoader().parse(await s.arrayBuffer());
    const z = await press('[data-format=zip]'); const entries = Object.keys(unzipSync(new Uint8Array(await z.arrayBuffer())));
    const tris = g.getAttribute('position').count / 3;
    return tris > 100 && entries.length === 3 && entries.every(e => e.endsWith('.stl')) || `tris=${tris}, zip=${entries}`;
  });


  // ---------- C: the controls that used to be placeholders ----------
  const toastText = () => $('#toast').textContent;
  await T('D01', 'Desktop: النماذج and الأدوات each give visible feedback', async () => {
    // الأدوات shows the tools list in the side list (and lights its tab); النماذج brings the models back
    $('#topnav [data-tn=tools]').click(); await wait(30);
    const toolsOk = $('#rail').classList.contains('flash') && visible($('.tlist')) && !visible($('#mods')) && $$('.mtab')[1].classList.contains('on')
      && document.activeElement.classList.contains('tcard') && $('#topnav [data-tn=tools]').classList.contains('on');
    $('#topnav [data-tn=models]').click(); await wait(30);
    const modelsOk = $('#rail').classList.contains('flash') && document.activeElement === $('#msearch') && visible($('#mods')) && !visible($('.tlist'))
      && $('#topnav [data-tn=models]').classList.contains('on') && getComputedStyle($('#rail')).animationName === 'navflash';
    return (toolsOk && modelsOk) || `tools ${toolsOk}, models ${modelsOk}`;
  }, !mobile);
  // ---------- Models with their own panel (kits.js) ----------
  // up to a minute: a model is built off the page, so the page (and these waits) keep running while it is made,
  // and on a busy computer a big one takes longer than 10 s; each wait ends as soon as the model is there
  const kitReady = async () => { await wait(250); for (let i = 0; i < 1200 && /جارٍ|Preparing/.test($('#dims').textContent); i++) await wait(50); };
  // a model is picked by its key (as in data.js), so the order of the list doesn't matter here
  const pickModel = async k => {
    const i = typeof k === 'string' ? (await import('../data.js')).MODELS.findIndex(m => m[3] === k) : k;
    if (mobile) { $('#topnav [data-tn=models]').click(); await wait(50); if (!$('#rail').classList.contains('sheet')) { $('#topnav [data-tn=models]').click(); await wait(50); } }
    $(`.mrow[data-i="${i}"]`).querySelector('.mb').click(); await kitReady();
  };
  const kitSet = async (k, v) => { const el = $(`[data-kit] [data-k="${k}"]`); if (el.type === 'checkbox') el.checked = v; else el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); await kitReady(); };
  const shownTabs = () => $$('#tabs [data-sec]').filter(x => !x.hidden).map(x => x.textContent);
  await T('C16', 'Picking «ميدالية بحرفك واسمك» shows its own tabs; a slider changes the model; undo works', async () => {
    await pickModel('keychain');
    const tabsOk = shownTabs().join('|') === 'الحرف والاسم|الشكل|الألوان' && !$('#tabs [data-sec=text]').checkVisibility();
    const h0 = $('#dims').textContent;
    await kitSet('H', 70); await wait(900);                     // let the change reach the history
    const blob = await press('#exp'); if (!blob) return 'no file produced';
    const { meshes } = await parse3MF(blob);
    const L = meshes.find(m => m.name === 'الحرف');
    const partsOk = meshes.map(m => m.name).join('|') === 'الحرف|خلفية الاسم|الاسم' && L && L.y > 70 && L.y < 85 && Math.abs(L.z - 2.5) < 0.05;
    $('#undo').click(); await kitReady(); await wait(200);
    const undoH = $('[data-kit] [data-k="H"]').value === '48' && $('#dims').textContent === h0;
    $('#undo').click(); await kitReady(); await wait(200);
    const back = $('#tabs [data-sec=text]').checkVisibility() && !$('[data-kit]');   // back on the design saved with the first panel
    return (tabsOk && partsOk && undoH && back) || `tabs ${tabsOk} (${shownTabs()}), parts ${meshes.map(m => `${m.name} ${m.y.toFixed(1)}×${m.z.toFixed(2)}`)}, undo ${undoH}, back ${back}`;
  });
  await T('C17', 'Every model with its own panel exports the expected parts, all closed (watertight), every face turned outwards', async () => {
    const { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const THREE = await import('three');
    const openEdges = g => {
      const m = mergeVertices(new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')), 1e-4), ix = m.index.array, c = new Map();
      // an edge's two faces must cross it in opposite directions: two the same way means one face is turned
      // inwards (as the walls of a hole were, when it ran the same way round as its outline)
      const d = new Map(); let same = 0;
      for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = ix[i + k], b = ix[i + (k + 1) % 3], key = a < b ? `${a}_${b}` : `${b}_${a}`; c.set(key, (c.get(key) || 0) + 1);
        const dk = a + '>' + b; if (d.has(dk)) same++; else d.set(dk, 1); }
      let n = 0; for (const v of c.values()) if (v !== 2) n++; return [n, same];
    };
    const bad = [];
    // [row, parts]: letter-and-name group, flat plates, QR plaque and car plate, then group D
    for (const [i, n] of [['bilingual', 2], ['frame', 2], ['keychain', 3], ['bigLetter', 3], ['grip', 4], ['medallion', 2], ['plaque', 3], ['markers', 2],
      ['calligraphy', 4], ['standSign', 3], ['ornament', 4], ['gameBadge', 2], ['blockKeychain', 2], ['cableTag', 3], ['eidCard', 2], ['qrPlaque', 3],
      ['carPlate', 3], ['keyName', 4], ['deskOrganiser', 2], ['newborn', 4], ['clicker', 4], ['spiderWeb', 4], ['nfcStand', 12], ['letterLegs', 4],
      ['blockName', 3], ['twoWay', 2], ['vase', 1], ['twoLetters', 2], ['espressoTray', 2], ['sweetBox', 3], ['ramadan', 31], ['hingeName', 2]]) {
      await pickModel(i);
      const blob = await press('#exp'); if (!blob) { bad.push(`${i}: no file`); continue; }
      const ms = []; new ThreeMFLoader().parse(await blob.arrayBuffer()).traverse(o => o.isMesh && ms.push(o));
      if (ms.length !== n) bad.push(`${i}: ${ms.length} parts`);
      for (const m of ms) { const [e, w] = openEdges(m.geometry); if (e) bad.push(`${i} ${m.name}: ${e} open edges`); if (w) bad.push(`${i} ${m.name}: ${w} faces turned inwards`); }
    }
    await pickModel(DEF);
    return !bad.length || bad.join(', ');
  });
  await T('C05', '▶ assembled view: only for a model that goes together; it swaps the main view and hides the inset', async () => {
    const b = $('#spin'), ins = $('#inset'), out = [];
    await pickModel('keyName');
    for (let i = 0; i < 1200 && b.hidden; i++) await wait(50);   // its build shows the button
    if (b.hidden) out.push('keyName: no button');
    if (b.getAttribute('aria-pressed') === 'true') { b.click(); await wait(50); }   // a model that opens assembled (the organiser) may have left it on
    b.click(); await wait(50);
    if (b.getAttribute('aria-pressed') !== 'true' || !/الطباعة/.test(b.textContent) || !ins.hidden) out.push(`on: ${b.textContent}, inset hidden ${ins.hidden}`);
    await pickModel('frame');
    if (!b.hidden || !ins.hidden) out.push('frame: button or inset shown');
    await pickModel('keyName');
    if (b.getAttribute('aria-pressed') !== 'true') out.push('the choice was not kept');
    b.click(); await wait(50);
    if (b.getAttribute('aria-pressed') !== 'false' || !/التركيب/.test(b.textContent) || ins.hidden) out.push(`off: ${b.textContent}, inset hidden ${ins.hidden}`);
    await pickModel(DEF);
    return !out.length || out.join(', ');
  });
  await T('C18', 'QR plaque: fields follow the content type, a ready-made fills them, too long content warns; the code is unchanged', async () => {
    // fingerprint of the code for https://example.com, which an independent reader (jsQR) decoded
    const { encodeQR } = await import('/qr.js');
    const q = encodeQR('https://example.com', 'M');
    let h = 0; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) h = (h * 31 + (q.dark(x, y) ? 1 : 0)) >>> 0;
    const codeOk = q.size === 25 && h === 2664212668;
    await pickModel('qrPlaque');
    const shown = k => { const e = $(`[data-kit] [data-k="${k}"]`); return !!e && !e.closest('label').hidden; };   // its tab need not be open
    const urlFirst = shown('url') && !shown('ssid');
    await kitSet('type', 'wifi');
    const wifi = shown('ssid') && shown('pass') && !shown('url');
    $('[data-kit] [data-k="qp-review"]').click(); await wait(300); await kitReady();
    const preset = $('[data-kit] [data-k="type"]').value === 'url' && $('[data-kit] [data-k="title"]').value === 'قيّمنا' && $('[data-kit] [data-k="logo"]').value === 'symbol';
    await kitSet('url', 'https://example.com/' + 'x'.repeat(300)); await wait(300);
    const long = /أطول|too long/.test(toastText());
    await pickModel(DEF);
    return (codeOk && urlFirst && wifi && preset && long) || `code ${codeOk} (${h}), url ${urlFirst}, wifi ${wifi}, preset ${preset}, long ${long}`;
  });
  await T('C19', 'Picture controls: until a picture is picked the clicker shows our example badge; a picture picked in the page shapes the button; a ready-made vase fills its fields', async () => {
    await pickModel('clicker');
    await kitSet('mode', 'image'); await kitReady();
    const asks = /\d+ (?:أجزاء|parts)/.test($('#dims').textContent);     // the example builds: a size line with its parts
    // a 64 px picture made here: a black ring on white
    const cv = new OffscreenCanvas(64, 64), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#000'; c.lineWidth = 8; c.beginPath(); c.arc(32, 32, 20, 0, Math.PI * 2); c.stroke();
    const file = new File([await cv.convertToBlob({ type: 'image/png' })], 'ring.png', { type: 'image/png' });
    const input = $('[data-kit] [data-k="pic"]'), dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const built = await until(() => /3 أجزاء|3 parts/.test($('#dims').textContent) && !/جارٍ|Preparing/.test($('#dims').textContent)
      && input.parentElement.querySelector('small').textContent === 'ring.png');
    const kept = !JSON.stringify(localStorage).includes('data:image');
    await pickModel('vase');
    await kitSet('preset', 'twisted');
    const preset = $('[data-kit] [data-k="twist"]').value === '120' && $('[data-kit] [data-k="profile"]').value === 'bulb';
    await pickModel(DEF);
    return (asks && built && kept && preset) || `example ${asks}, built ${built} (${$('#dims').textContent}), not stored ${kept}, preset ${preset}`;
  });
  await T('C20', 'Clicker picture tools: the picture tab shows only for a picture; a picture prints in its own colours with the background removed, or whole', async () => {
    await pickModel('clicker');
    await kitSet('mode', 'letter');
    const hiddenForLetter = !shownTabs().includes('تعديل الصورة');
    await kitSet('mode', 'image'); await wait(300);
    const shownForPicture = shownTabs().includes('تعديل الصورة');
    // a red disc and a blue square on white
    const cv = new OffscreenCanvas(200, 120), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 200, 120); c.fillStyle = '#d62828'; c.beginPath(); c.arc(55, 60, 40, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d4ed8'; c.fillRect(110, 20, 80, 80);
    const file = new File([await cv.convertToBlob({ type: 'image/png' })], 'two.png', { type: 'image/png' });
    const input = $('[data-kit] [data-k="pic"]'), dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); await kitReady();
    const blob = await press('#exp'); if (!blob) return 'no file produced';
    const { meshes } = await parse3MF(blob);
    const colours = meshes.filter(m => /^لون/.test(m.name)).length;
    // one picker per colour, showing the picture's colour; changing it recolours that part
    const pk = () => $$('[data-kit] input[type=color][data-k^="pc"]').filter(e => !e.closest('label').hidden);
    const pickersOk = pk().length === 2 && pk().every(e => e.value !== '#000000');
    await kitSet('pc1', '#00ff00');
    const green = async () => /#00FF00/i.test((await parse3MF(await press('#exp'))).xml);
    const recol = await green();
    $('[data-kit] [data-k="picCols"]').click(); await kitReady();
    const back = !(await green());
    await kitSet('keepAll', true);
    const whole = /5 أجزاء|5 parts/.test($('#dims').textContent);           // the white background is a colour too
    await kitSet('keepAll', false); await kitSet('picMode', 'dark');
    const oneColour = /3 أجزاء|3 parts/.test($('#dims').textContent);
    await kitSet('picMode', 'colors'); await kitSet('mode', 'image');
    await pickModel(DEF);
    return (hiddenForLetter && shownForPicture && colours === 2 && pickersOk && recol && back && whole && oneColour) ||
      `tab hidden ${hiddenForLetter}, shown ${shownForPicture}, colours ${colours} (${meshes.map(m => m.name)}), pickers ${pickersOk} recolour ${recol} back ${back}, whole ${whole}, one colour ${oneColour}`;
  });
  await T('C21', 'Newborn big letter: its own controls show, the plate controls hide, and it exports body, face, name and details', async () => {
    await pickModel('newborn');
    await kitSet('style', 'letter');
    const vis = k => $(`[data-kit] [data-k="${k}"]`)?.closest('label')?.checkVisibility();
    const shown = ['lh', 'stretch', 'lRound', 'nwPct', 'npos', 'tilt', 'ld', 'rim', 'moon', 'cloud'].every(vis);
    const hidden = ['W', 'base'].every(k => !vis(k));
    const blob = await press('#exp'); if (!blob) return 'no file produced';
    const { meshes } = await parse3MF(blob);
    const names = meshes.map(m => m.name).join('|');
    await kitSet('style', 'stand'); await pickModel(DEF);
    return (shown && hidden && names === 'جسم الحرف|وجه الحرف|الاسم|البيانات والرسومات') || `shown ${shown}, hidden ${hidden}, parts ${names}`;
  });
  await T('C22', 'Standing sign: a lower bend angle makes the writing thinner from front to back; the automatic backing comes only for two lines set apart or letters with dots', async () => {
    await pickModel('standSign');
    const depth = async () => (await parse3MF(await press('#exp'))).meshes.find(m => m.name === 'الحروف').y;
    const d88 = await depth();
    await kitSet('bend', 30);
    const d30 = await depth();
    const names = async () => (await parse3MF(await press('#exp'))).meshes.map(m => m.name);
    const plain = (await names()).join('|');
    await kitSet('lg', 2);
    const apart = (await names()).includes('اللوحة');
    await kitSet('lg', -0.5); await kitSet('l2', 'joy');
    const dots = (await names()).includes('اللوحة');
    await kitSet('bend', 88); await kitSet('l2', 'CARRY ON');
    await pickModel(DEF);
    return (d30 < d88 - 8 && plain === 'القاعدة|الحروف|الأيقونة' && apart && dots) || `depth 88° ${d88.toFixed(1)}, 30° ${d30.toFixed(1)}, default parts ${plain}, backing for lines apart ${apart}, for dots ${dots}`;
  });
  await T('C23', 'Clicker text over the picture: a line is added, prints as its own part in its own colour, and removing line 1 moves line 2 up', async () => {
    await pickModel('clicker');
    await kitSet('mode', 'image'); await wait(300);
    const cv = new OffscreenCanvas(200, 120), c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 200, 120); c.fillStyle = '#d62828'; c.fillRect(30, 20, 80, 60);
    const file = new File([await cv.convertToBlob({ type: 'image/png' })], 'red.png', { type: 'image/png' });
    const input = $('[data-kit] [data-k="pic"]'), dt = new DataTransfer(); dt.items.add(file); input.files = dt.files;
    input.dispatchEvent(new Event('input', { bubbles: true })); await wait(300); await kitReady();
    const count = () => +($('#dims').textContent.match(/(\d+) (?:أجزاء|parts)/)?.[1] ?? 0);
    const n0 = count();
    const add = async () => { $('[data-kit] [data-k="ntext"]').click(); await kitReady(); };
    await add(); await kitSet('t1', 'HI'); await kitSet('tc1', '#00ff00');
    await add(); await kitSet('t2', 'مرحبا'); await kitSet('tc2', '#ff00ff');
    const n2 = count();
    const xml = (await parse3MF(await press('#exp'))).xml;
    const coloured = /#00FF00/i.test(xml) && /#FF00FF/i.test(xml);
    $('[data-kit] [data-k="tdel1"]').click(); await kitReady();
    const moved = $('[data-kit] [data-k="t1"]').value === 'مرحبا' && $('[data-kit] [data-k="tc1"]').value === '#ff00ff' && $('[data-kit] [data-k="t2"]').closest('label').hidden;
    const n1 = count();
    $('[data-kit] [data-k="tdel1"]').click(); await kitReady();
    await kitSet('mode', 'image'); await pickModel(DEF);
    return (n2 === n0 + 2 && coloured && moved && n1 === n0 + 1) || `parts ${n0} → ${n2} → ${n1}, colours in file ${coloured}, moved up ${moved}`;
  });
  await T('C24', 'Name keychain: each style shows its own controls and starts from its own values; sticker letters stand above the base; a one-side symbol goes opposite the loop', async () => {
    await pickModel('medallion');
    const vis = k => $(`[data-kit] [data-k="${k}"]`)?.closest('label')?.checkVisibility();
    const classic = vis('font') && !vis('bfont') && vis('sym') && !vis('caps') && !vis('puff');
    await kitSet('style', 'puffy');
    const puffy = vis('bfont') && !vis('font') && !vis('sym') && vis('puff') && !vis('bold') && $('[data-kit] [data-k="relief"]').value === '2';
    await kitSet('style', 'sticker');
    const sticker = $('[data-kit] [data-k="caps"]').checked && vis('bold') && !vis('puff');
    const ms = (await parse3MF(await press('#exp'))).meshes, nm = ms.find(m => m.name === 'الاسم');
    const raised = nm && Math.abs(nm.z - 1.2) < 0.05 && nm.z0 > 2;
    await kitSet('style', 'classic'); await kitSet('sym', 'heart'); await kitSet('ring', 'right');
    const w1 = (await parse3MF(await press('#exp'))).meshes.find(m => m.name === 'القاعدة').x;
    await kitSet('where', 'both');
    const w2 = (await parse3MF(await press('#exp'))).meshes.find(m => m.name === 'القاعدة').x;
    await kitSet('where', 'one'); await kitSet('sym', 'none'); await kitSet('ring', 'right');
    await pickModel(DEF);
    // with one symbol the base is narrower than with two: the loop sits against the name, not a missing symbol
    return (classic && puffy && sticker && raised && w1 < w2 - 10) || `classic ${classic}, puffy ${puffy}, sticker ${sticker}, raised ${raised} (${nm && nm.z.toFixed(2)}), widths ${w1?.toFixed(1)} / ${w2?.toFixed(1)}`;
  });
  await T('C25', 'Clicker edges and walls: a circular wall round a square button makes the base wider; corner rounding shows only for the rectangle; edge styles keep three parts', async () => {
    await pickModel('clicker');
    const base = async () => (await parse3MF(await press('#exp'))).meshes.find(m => m.name === 'العلبة');
    await kitSet('mode', 'letter'); await kitSet('olOn', false); await kitSet('shape', 'square');
    const b0 = await base();
    await kitSet('wshape', 'circle');
    const b1 = await base();
    const vis = k => !$(`[data-kit] [data-k="${k}"]`).closest('label').hidden;   // its tab need not be open
    const wrHidden = !vis('wr');
    await kitSet('wshape', 'rect');
    const wrShown = vis('wr');
    await kitSet('bEdge', 'chamfer'); await kitSet('hEdge', 'chamfer');
    const ms = (await parse3MF(await press('#exp'))).meshes;
    const three = ms.length === 3 && ms.every(m => m.z > 0.5);
    for (const [k, v] of [['bEdge', 'none'], ['hEdge', 'round'], ['wshape', 'follow'], ['shape', 'outline'], ['mode', 'image'], ['olOn', false]]) await kitSet(k, v);
    await pickModel(DEF);
    return (b1.y > b0.y + 4 && wrHidden && wrShown && three) || `base ${b0.y.toFixed(1)} → ${b1.y.toFixed(1)}, corner control hidden ${wrHidden} shown ${wrShown}, parts ${ms.map(m => m.name)}`;
  });
  await T('C26', 'Clicker wall texture: nine choices; a texture cuts grooves into the base without changing its size or the parts', async () => {
    await pickModel('clicker');
    const opts = $('[data-kit] [data-k="tex"]').options.length;
    const get = async () => { const r = await parse3MF(await press('#exp')); return { xml: r.xml.length, ms: r.meshes, b: r.meshes.find(m => m.name === 'العلبة') }; };
    const a = await get();
    await kitSet('tex', 'honeycomb');
    const t = await get();
    await kitSet('tex', 'none');
    await pickModel(DEF);
    const same = Math.abs(a.b.x - t.b.x) < 0.2 && Math.abs(a.b.y - t.b.y) < 0.2 && Math.abs(a.b.z - t.b.z) < 0.01;
    return (opts === 9 && t.xml > a.xml * 2 && same && t.ms.length === a.ms.length) || `options ${opts}, file ${a.xml} → ${t.xml}, base ${a.b.x.toFixed(1)}×${a.b.y.toFixed(1)} → ${t.b.x.toFixed(1)}×${t.b.y.toFixed(1)}, parts ${a.ms.length} → ${t.ms.length}`;
  });
  await T('C27', 'Car plate fonts: the Latin and Arabic font lists, every new font builds; Arabic digits drawn or from the font', async () => {
    await pickModel('carPlate');
    const opts = k => [...$(`[data-kit] [data-k="${k}"]`).options].map(o => o.value);
    const lat = opts('latin'), ara = opts('arabic'), want = ['barlowc', 'archivo', 'roboto', 'inter', 'cairo', 'kufi', 'kufi4', 'kufi9', 'kufi8', 'plexar', 'almarai', 'reemkufi'];
    const listed = want.every(f => lat.includes(f) || ara.includes(f));
    // the defaults: condensed Latin, Noto Kufi, Arabic digits from the font
    const defs = $('[data-kit] [data-k="latin"]').value === 'barlowc' && $('[data-kit] [data-k="arabic"]').value === 'kufi' && $('[data-kit] [data-k="adig"]').value === 'font';
    const bad = [];
    for (const [k, list] of [['latin', ['archivo', 'roboto', 'inter']], ['arabic', ['kufi4', 'kufi9', 'kufi8', 'plexar', 'almarai']]]) {
      for (const f of list) { await kitSet(k, f); const ms = (await parse3MF(await press('#exp'))).meshes; if (ms.length < 2) bad.push(f); }
    }
    await kitSet('latin', 'barlowc'); await kitSet('arabic', 'kufi');
    const fromFont = (await parse3MF(await press('#exp'))).xml.length;
    await kitSet('adig', 'drawn');
    const drawn = (await parse3MF(await press('#exp'))).xml.length;
    await kitSet('adig', 'font');
    await pickModel(DEF);
    // the weight-only Noto Kufi entries stay out of other models' font lists
    const otherOk = !$$('[data-kit] [data-k] option').some(o => o.value === 'kufi4');
    return (listed && defs && !bad.length && drawn !== fromFont && otherOk) || `listed ${listed}, defaults ${defs}, failed ${bad}, drawn ${drawn} vs font ${fromFont}, other list clean ${otherOk}`;
  });
  await T('C28', 'Bilingual name: its tabs; the standing test reports four tilt angles; automatic thickness, the bottom cuts and the third white-layer mode work', async () => {
    await pickModel('bilingual');
    const tabs = shownTabs().join('|');
    const vis = k => !$(`[data-kit] [data-k="${k}"]`).closest('label').hidden;
    const rotHidden = vis('arRot');          // always shown
    await kitSet('stand', false); const rotShown = vis('arRot'); await kitSet('stand', true);
    const get = async () => (await parse3MF(await press('#exp'))).meshes;
    const m0 = await get(), red0 = m0.find(m => m.name === 'الاسم العربي');
    // the standing test: a button shows the report, a second press hides it
    const repHidden = !vis('standRep');
    $('[data-kit] button[data-k="standOn"]').click(); await kitReady();
    const rep = $('[data-kit] output[data-k="standRep"]').textContent, repShown = vis('standRep');
    const fourDirs = ['اليمين', 'اليسار', 'الأمام', 'الخلف'].every(d => rep.includes(d)) && /زاوية الميل/.test(rep);
    $('[data-kit] button[data-k="standOn"]').click(); await kitReady();
    await kitSet('autoT', true); await kitSet('stAng', 30);
    const deep = (await get()).find(m => m.name === 'الاسم العربي');
    await kitSet('autoT', false); await kitSet('stAng', 15);
    await kitSet('stand', false); await kitSet('tilt', 'N');
    const flat0 = (await get()).find(m => m.name === 'الاسم العربي');
    await kitSet('cutDesc', true);
    const cutM = (await get()).find(m => m.name === 'الاسم العربي');
    await kitSet('cutDesc', false); await kitSet('stand', true); await kitSet('tilt', 'L');
    await kitSet('mode', 'cap');
    const capOk = (await get()).length === 2;
    await kitSet('mode', 'thru');
    await pickModel(DEF);
    const ok = tabs.startsWith('الأسماء|التركيب|السماكة والثبات|الألوان') && rotHidden && rotShown && m0.length === 2 && repHidden && repShown && fourDirs
      && deep.z > red0.z + 2 && cutM.y < flat0.y - 1 && capOk;
    return ok || `tabs ${tabs}; manual turn hidden ${rotHidden} shown ${rotShown}; parts ${m0.length}; report hidden ${repHidden} shown ${repShown} four ${fourDirs}; depth ${red0.z.toFixed(1)} → ${deep.z.toFixed(1)}; height ${flat0.y.toFixed(1)} → cut ${cutM.y.toFixed(1)}; cap ${capOk}`;
  });
  await T('C29', 'Font lists, newborn backing body, letter keychain stroke controls and two-piece mode, big letter style tabs', async () => {
    const K = await import('../kits.js'), D = await import('../data.js');
    const badFonts = Object.entries(K.KITS).flatMap(([kit, def]) => def.tabs.flatMap(tb => tb.c)
      .filter(c => c.type === 'font' && (!c.opts.every(f => D.FONTS[f]) || !c.opts.includes(c.def))).map(c => `${kit}.${c.k}`));
    const get = async () => (await parse3MF(await press('#exp'))).meshes;
    const vis = k => !$(`[data-kit] [data-k="${k}"]`).closest('label').hidden;
    await pickModel('newborn');
    const nb = await get(), body = nb.find(m => m.name === 'جسم الاسم'), face = nb.find(m => m.name === 'الاسم');
    const nbOk = nb.length === 4 && body && face && Math.abs(body.y - 20) < 0.3 && Math.abs(face.y - 2.5) < 0.3 && body.x > face.x + 3;
    await pickModel('keychain');
    await kitSet('up', 2); const thick = (await get()).find(m => m.name === 'الحرف');
    await kitSet('up', -2); const thin = (await get()).find(m => m.name === 'الحرف');
    await kitSet('up', -0.35);
    const gapHidden = !vis('gap'); await kitSet('pmode', 'two'); const gapShown = vis('gap');
    const two = await get(), letter2 = two.find(m => m.name === 'الحرف'), back2 = two.find(m => m.name === 'خلفية الاسم');
    await kitSet('pmode', 'one');
    const kcOk = thick.x > thin.x + 2 && gapHidden && gapShown && two.length === 3 && back2.z0 < 0.01 && letter2.z0 < 0.01;
    await pickModel('bigLetter');
    const t1 = shownTabs().join('|'); await kitSet('style', 'tr'); const t2 = shownTabs().join('|'); await kitSet('style', 'ln');
    const blOk = t1.includes('الشكل الأول') && !t1.includes('|الشكل|') && t2.includes('|الشكل|') && !t2.includes('الشكل الأول');
    await pickModel(DEF);
    return (!badFonts.length && nbOk && kcOk && blOk) || `fonts ${badFonts.join(',')}; newborn ${nb.length} ${body?.y} ${face?.y} ${body?.x} ${face?.x}; keychain ${thick?.x} vs ${thin?.x} gap ${gapHidden}/${gapShown} two ${two.length}; big letter [${t1}] [${t2}]`;
  });
  await T('C30', 'Clicker: an MX switch shown for the fit and the exploded view never reach the file; the fit test prints two small pieces; two switches add a second stem and hole', async () => {
    await pickModel('clicker');
    const get = async () => (await parse3MF(await press('#exp'))).meshes;
    const a = await get();
    await kitSet('showMX', true); await kitSet('explode', true);
    const shownParts = $('#dims').textContent, b = await get(), btn = b.find(m => m.name === 'الزر');
    await kitSet('showMX', false); await kitSet('explode', false);
    // the switch shown is not counted as a part, and the button still lies on the bed in the file
    const viewOk = b.length === a.length && !b.some(m => /MX/.test(m.name)) && btn.z0 < 0.01 && new RegExp(`${a.length} (?:أجزاء|parts)`).test(shownParts);
    await kitSet('test', true);
    const t = await get(); await kitSet('test', false);
    const testOk = t.length === 2 && t.every(m => /اختبار/.test(m.name) && m.x < 40);
    await kitSet('mode', 'word'); await kitSet('word', 'تصاميمي'); await kitSet('size', 90);   // a word long enough for two switches
    await kitSet('nsw', '1'); const one = (await parse3MF(await press('#exp'))).xml.length;
    await kitSet('nsw', '2'); const two = (await parse3MF(await press('#exp'))).xml.length;
    for (const [k, v] of [['nsw', 'auto'], ['word', 'لين'], ['size', 35], ['mode', 'word'], ['olOn', true]]) await kitSet(k, v);
    await pickModel(DEF);
    return (viewOk && testOk && two > one) || `view ${viewOk} (${a.length} → ${b.length}, button z0 ${btn?.z0}), test ${testOk} (${t.map(m => m.name)}), file ${one} → ${two}`;
  });
  await T('C31', '«اسم فوق حرف»: its seven tabs; a template changes the look and keeps letter and name; bad letters are refused; the name prints beside the letter or seated in its pocket; an empty name leaves the letter; a name list gives one file per name', async () => {
    await pickModel(DEF);
    const tabsOk = shownTabs().join('|') === 'قوالب جاهزة|النص|الشكل والمقاس|الحفر والتركيب|الزخرفة|الألوان|تحسينات الطباعة';
    const get = async () => (await parse3MF(await press('#exp'))).meshes;
    const a = await get();
    const body = a.find(m => m.name === 'جسم الحرف'), nameP = a.find(m => m.name === 'الاسم');
    const partsOk = a.map(m => m.name).join('|') === 'جسم الحرف|الزخرفة|الاسم' && Math.max(body.x, body.y) > 80 && Math.max(body.x, body.y) < 90.5 && body.z >= 25 && nameP.z0 < 0.01 && Math.abs(nameP.z - 2.4) < 0.05;
    await kitSet('sep', false); const seated = (await get()).find(m => m.name === 'الاسم'); await kitSet('sep', true);
    const seatOk = seated.z0 > 20 && seated.z0 < body.z;
    // a template: the look changes, the letter and the name stay
    await kitSet('letter', 'م'); await kitSet('name', 'Sara');
    $('[data-kit] [data-k="tpl-gift"]').click(); await kitReady(); await wait(300);
    const tplOk = $('[data-kit] [data-k="lfont"]').value === 'playfair' && $('[data-kit] [data-k="letter"]').value === 'م' && $('[data-kit] [data-k="name"]').value === 'Sara';
    $('#undo').click(); await kitReady(); await wait(300);
    const undoOk = $('[data-kit] [data-k="lfont"]').value === 'rakkas';
    // a bad letter is refused and says why
    const L = $('[data-kit] [data-k="letter"]'); L.value = '@'; L.dispatchEvent(new Event('input', { bubbles: true })); await wait(100);
    const badOk = L.getAttribute('aria-invalid') === 'true' && L.parentElement.querySelector('.err').textContent.length > 5;
    await kitSet('letter', 'A'); await kitSet('name', '');
    const alone = await get(); await kitSet('name', 'عائشة');
    const aloneOk = alone.length === 2 && !alone.some(m => m.name === 'الاسم');
    // the name list: one file per name
    $('#openList').click(); await wait(50);
    const ta = $('#listNames'); ta.value = 'Sara\nعائشة'; ta.dispatchEvent(new Event('input'));
    const n = caps.length; $('#listGo').click();
    for (let i = 0; i < 300 && $('#dlgList').open; i++) await wait(50);
    const zip = caps.slice(n).at(-1), files = zip ? Object.keys(unzipSync(new Uint8Array(await zip.arrayBuffer()))) : [];
    const listOk = files.length === 2;
    return (tabsOk && partsOk && seatOk && tplOk && undoOk && badOk && aloneOk && listOk)
      || `tabs ${tabsOk} (${shownTabs()}), parts ${partsOk} (${a.map(m => `${m.name} ${m.x.toFixed(1)}×${m.y.toFixed(1)}×${m.z.toFixed(1)}@${m.z0.toFixed(1)}`)}), seated ${seatOk} (${seated?.z0}), template ${tplOk}, undo ${undoOk}, bad letter ${badOk}, alone ${aloneOk}, list ${listOk} (${files})`;
  });
  await T('C32', 'Bilingual name sizes: the English is about half as wide as the Arabic whatever its height setting, it joins the Arabic (stands through its thickness), and a tall name is kept to ¾ of its width', async () => {
    await pickModel('bilingual');
    await kitSet('arW', 250);              // the sizes below were measured at 250 mm (the default is now 220, to fit a 256 mm bed)
    const get = async () => { const m = (await parse3MF(await press('#exp'))).meshes; return [m.find(x => x.name === 'الاسم العربي'), m.find(x => x.name === 'الاسم الإنجليزي')]; };
    // measured with the white on top («after»): in «thru» the red loses the white's volume, so its width
    // depends on where the English stands
    const out = []; await kitSet('mode', 'after');
    for (const [ar, en, enH] of [['جود', 'Joud', 32], ['جود', 'Joud', 70], ['محمد', 'Mohammed', 32], ['سارة', 'Sara', 32]]) {
      await kitSet('ar', ar); await kitSet('en', en); await kitSet('enH', enH);
      const [A, E] = await get();
      out.push({ ar, enH, ratio: E.x / A.x, joined: E.z > 10, tall: A.y / A.x });
    }
    await kitSet('ar', 'جود'); await kitSet('en', 'Joud'); await kitSet('enH', 32); await kitSet('mode', 'thru');
    await pickModel(DEF);
    // (محمد: 234.7 × 187.8, h/w 0.80)
    const ok = out.every(o => o.ratio > 0.45 && o.ratio < 0.62 && o.joined && o.tall < 0.81) && Math.abs(out[0].ratio - out[1].ratio) < 0.02;
    return ok || out.map(o => `${o.ar}/${o.enH}: en/ar ${o.ratio.toFixed(2)}, joined ${o.joined}, h/w ${o.tall.toFixed(2)}`).join('; ');
  });
  await T('C33', 'Bilingual name: the red and white parts\' depth (Z) in every design mode, and the sizes of جود/Joud, سارة/Sara and عبدالله/Abdullah and where their English stands', async () => {
    await pickModel('bilingual');
    await kitSet('arW', 250);              // measured at 250 mm
    const get = async () => { const m = (await parse3MF(await press('#exp'))).meshes; return [m.find(x => x.name === 'الاسم العربي'), m.find(x => x.name === 'الاسم الإنجليزي')]; };
    const near = (a, b, t) => Math.abs(a - b) <= t, z1 = m => m.z0 + m.z, bad = [], show = m => `${m.x.toFixed(1)}×${m.y.toFixed(1)}×${m.z.toFixed(1)}@${m.z0.toFixed(1)}`;
    // the red is 0–20 mm deep; the white goes 0–22.5 (through), or ends 22.5 (after: its
    // part beyond the Arabic stands on the bed so it prints), or is only the 2.5 mm face on top (cap)
    for (const [mode, w0, w1] of [['thru', 0, 22.5], ['after', 0, 22.5], ['cap', 20, 22.5]]) {
      await kitSet('mode', mode);
      const [A, E] = await get();
      if (!A || !E || !near(A.z0, 0, 0.05) || !near(z1(A), 20, 0.05) || !near(E.z0, w0, 0.05) || !near(z1(E), w1, 0.05)) bad.push(`${mode}: red ${A && show(A)}, white ${E && show(E)}`);
    }
    // sizes measured with the white on top («after»), so the red is whole (in «thru» it loses the white's volume)
    await kitSet('mode', 'after');
    // sizes (mm): Arabic 248.6 × 99.3 / Joud 129.2 × 69.6; سارة 249.8 × 151.3 / Sara 130.6 × 58.9;
    // عبدالله 249.8 × 99.8 / Abdullah 138.2 × 35.5; نورة 248.7 × 149.7 / Noura 145.4 × 46.9, a name that turns
    // a little to rest on two low points, sizing the English on the name before the turn (the Arabic within 4 mm,
    // the English within 3 mm). For نورة that turn (0.7°) wins by 0.006 in its steadiness score: on Linux the
    // fonts render a little differently and it can stay unturned, so there its English is checked within 10 mm
    const onLinux = /Linux/.test(navigator.platform);
    for (const [ar, en, a, e, close] of [['جود', 'Joud', [248.6, 99.3], [129.2, 69.6]], ['سارة', 'Sara', [249.8, 151.3], [130.6, 58.9]], ['عبدالله', 'Abdullah', [249.8, 99.8], [138.2, 35.5]],
      ['نورة', 'Noura', [248.7, 149.7], [145.4, 46.9], true]]) {
      await kitSet('ar', ar); await kitSet('en', en);
      const [A, E] = await get();
      const te = close && onLinux ? 10 : 3;
      if (!near(A.x, a[0], 4) || !near(A.y, a[1], 4) || !near(E.x, e[0], te) || !near(E.y, e[1], te)) bad.push(`${ar}: ${show(A)} (ref ${a.join('×')}), ${en}: ${show(E)} (ref ${e.join('×')})`);
    }
    await kitSet('mode', 'thru');
    // where the English stands (its middle from the Arabic's, mm), by default:
    // Joud −86.4, Sara +46.3, Mohammed +21.7, Abdullah +76.5. The choice is made every 4 mm and tips on
    // fractions of a millimetre in the letters, so it can land a step or two away. On Linux the fonts render
    // a little differently and for Sara every place from +46 to +82 scores within 0.1 of the others: there
    // only the side (and that it stays on the Arabic) is checked
    const linux = /Linux/.test(navigator.platform);
    const K = await import('../kits.js'), S = await import('../shapes.js');
    for (const [ar, en, want, tol] of [['جود', 'Joud', -86.4, 8], ['سارة', 'Sara', 46.3, 8], ['محمد', 'Mohammed', 21.7, 8], ['عبدالله', 'Abdullah', 76.5, 8]]) {
      const parts = await K.KITS.bilingual.build({ ...K.kitDefaults('bilingual'), arW: 250, ar, en }, S);
      const mid = f => { const g = parts.find(q => q.file === f).geometry; g.computeBoundingBox(); return (g.boundingBox.min.x + g.boundingBox.max.x) / 2; };
      const at = mid('english') - mid('arabic');
      if (linux ? Math.sign(at) !== Math.sign(want) || Math.abs(at) > 125 : !near(at, want, tol)) bad.push(`${en} stands at ${at.toFixed(1)} (ref ${want})`);
    }
    await kitSet('ar', 'جود'); await kitSet('en', 'Joud');
    // in «thru» the whole English is as deep as the Arabic and stands out in front of it:
    // every upward face of the white above the first layers is its front at 22.5 mm, also where it runs past
    // the Arabic (مريم/Maryam)
    for (const [ar, en] of [['جود', 'Joud'], ['مريم', 'Maryam']]) {
      const parts = await K.KITS.bilingual.build({ ...K.kitDefaults('bilingual'), arW: 250, ar, en }, S), p = parts.find(q => q.file === 'english').geometry.toNonIndexed().attributes.position.array, zs = new Set();
      for (let i = 0; i < p.length; i += 9) {
        const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz);
        if (L > 1e-9 && nz / L > 0.99 && p[i + 2] > 1) zs.add(Math.round(p[i + 2] * 10) / 10);   // (below 1 mm: the step of the narrower first layers)
      }
      if ([...zs].some(z => !near(z, 22.5, 0.05))) bad.push(`${en}: white faces up at ${[...zs].sort((x, y) => x - y).join(', ')} mm`);
    }
    // put together, it is shown as it comes to rest on a table (the sizes put together): مريم/Maryam,
    // whose weight is past its footing, tips over onto its side (266.9 × 142.1; 252.1 × 175.7 printed: the angle
    // hangs on the bottom of the letters, made on the name's own pixels and rounded); عمر/Omar
    // rolls a little onto the English (210.1 × 186.9; 209.1 × 187.8 printed); جود/Joud, يوسف/Yousef and محمد/Mohammed
    // stand as they are, and so does ريم/Reem, whose size hangs on one pixel of the draft's height. Omar's English is joined (its O pulled onto «mar») at the very size it is given
    // which tips on a pixel: on Linux, where the fonts render a little differently, all within 3 mm
    for (const [ar, en, w, h] of [['مريم', 'Maryam', 266.9, 142.1], ['جود', 'Joud', 248.6, 99.3], ['يوسف', 'Yousef', 251.4, 84.5],
      ['عمر', 'Omar', 210.1, 186.9], ['محمد', 'Mohammed', 234.7, 187.8], ['ريم', 'Reem', 214.1, 186.7]]) {
      const parts = await K.KITS.bilingual.build({ ...K.kitDefaults('bilingual'), arW: 250, ar, en }, S), g = parts.assembled.find(q => q.file === 'arabic').geometry;
      g.computeBoundingBox(); const B = g.boundingBox, aw = B.max.x - B.min.x, ah = B.max.z - B.min.z, t = linux ? 3 : 0.3;
      if (!near(aw, w, t) || !near(ah, h, t)) bad.push(`${en} put together: ${aw.toFixed(1)} × ${ah.toFixed(1)} (ref ${w} × ${h})`);
      // printed, the English stands on the floor with the Arabic
      const lowY = f => { const q = parts.find(x => x.file === f).geometry; q.computeBoundingBox(); return q.boundingBox.min.y; }, dz = lowY('english') - lowY('arabic');
      if (Math.abs(dz) > (linux ? 0.4 : 0.15)) bad.push(`${en}: the English stands ${dz.toFixed(2)} mm off the Arabic's floor`);
    }
    // «سماكة الإنجليزي» only matters (and is only offered) with the white on top
    const offered = () => { const e = $('[data-kit] [data-k="d2"]'); return !!e && !e.closest('label').hidden; };
    const d2Thru = offered(); await kitSet('mode', 'after'); const d2After = offered(); await kitSet('mode', 'thru');
    if (d2Thru || !d2After) bad.push(`English thickness offered: thru ${d2Thru}, after ${d2After}`);
    await pickModel(DEF);
    return !bad.length || bad.join('; ');
  });
  await T('C35', 'Bilingual name: with its fonts drawn a little differently (as on other computers), it makes the same choices each time', async () => {
    // Fonts are drawn a few pixels differently on each kind of computer (Linux, Android, ...), and near choices tip
    // with them: how a name rests, how big it is, where its English stands and joins. Here all the text is drawn a
    // little smaller (0.4%), lower (0.37 px) or further right (0.31 px), and the names come out
    // so: نورة stays unturned, أحمد rests on its other side, سارة's English moves 4 mm,
    // the J of Joud joins in its place. Measured on Windows: on Linux the fonts differ already.
    // (The graphics card is not tested here: lowered 0.37 px, نورة comes out the same whether canvases are drawn in
    // software, as these tests draw them, or on a graphics card)
    if (/Linux/.test(navigator.platform)) return true;
    const K = await import('../kits.js'), S = await import('../shapes.js'), bad = [];
    // both kinds of canvas (the models draw on an OffscreenCanvas where there is one)
    const prs = [CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D].filter(Boolean).map(C => C.prototype);
    const orig = prs.map(pr => ({ pr, font: Object.getOwnPropertyDescriptor(pr, 'font'), fill: pr.fillText, stroke: pr.strokeText }));
    // printed: the Arabic's width and height, the English's, and the English's left end from the Arabic's (mm)
    const measure = async (ar, en) => { const P = await K.KITS.bilingual.build({ ...K.kitDefaults('bilingual'), arW: 250, ar, en }, S);
      const box = f => { const g = P.find(q => q.file === f).geometry; g.computeBoundingBox(); return g.boundingBox; }, A = box('arabic'), E = box('english');
      return [A.max.x - A.min.x, A.max.y - A.min.y, E.max.x - E.min.x, E.max.y - E.min.y, E.min.x - A.min.x]; };
    for (const [d, ar, en, ref] of [[{ s: 0.996 }, 'نورة', 'Noura', [250.4, 148.9, 138.3, 44.6, 104.4]], [{ dy: 0.37 }, 'أحمد', 'Ahmed', [250.4, 177.1, 138.1, 44.9, 104.5]], [{ dy: 0.37 }, 'سارة', 'Sara', [249.9, 151.3, 130.7, 59.0, 101.9]], [{ dx: 0.31 }, 'جود', 'Joud', [249.5, 99.9, 130.5, 69.6, -27.0]]]) {
      for (const { pr, font, fill, stroke } of orig) {
        Object.defineProperty(pr, 'font', { ...font, set(v) { font.set.call(this, String(v).replace(/(\d+(?:\.\d+)?)px/, (_, n) => n * (d.s || 1) + 'px')); } });
        pr.fillText = function (t, x, y, ...r) { return fill.call(this, t, x + (d.dx || 0), y + (d.dy || 0), ...r); };
        pr.strokeText = function (t, x, y, ...r) { return stroke.call(this, t, x + (d.dx || 0), y + (d.dy || 0), ...r); };
      }
      let got;
      try { got = await measure(ar, en); } finally { for (const { pr, font, fill, stroke } of orig) { Object.defineProperty(pr, 'font', font); pr.fillText = fill; pr.strokeText = stroke; } }
      if (!got.every((x, i) => Math.abs(x - ref[i]) <= 0.5)) bad.push(`${en} ${JSON.stringify(d)}: ${got.map(x => x.toFixed(1)).join(', ')} (ref ${ref.join(', ')})`);
    }
    return !bad.length || bad.join('; ');
  });
  await T('C34', 'NFC stand: the buttons offer brand marks (Simple Icons, CC0), each a closed inlay inside the button rim; the right button is Facebook by default', async () => {
    await pickModel('nfcStand');
    const K = await import('../kits.js'), S = await import('../shapes.js'), bad = [];
    const THREE = await import('three'), { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const open = g0 => {
      const g = g0.index ? g0.toNonIndexed() : g0, m = mergeVertices(new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')), 1e-4), ix = m.index.array, c = new Map();
      for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = ix[i + k], b = ix[i + (k + 1) % 3], key = a < b ? `${a}_${b}` : `${b}_${a}`; c.set(key, (c.get(key) || 0) + 1); }
      let n = 0; for (const v of c.values()) if (v !== 2) n++; return n;
    };
    const brands = ['instagram', 'whatsapp', 'tiktok', 'x', 'facebook', 'youtube', 'messenger', 'discord', 'etsy', 'ebay', 'paypal', 'zelle', 'venmo', 'klarna', 'snapchat'];
    const offered = $$('[data-kit] [data-k="b1"] option').map(o => o.value), missing = brands.filter(n => !offered.includes('b-' + n));
    if (missing.length) bad.push(`not offered: ${missing.join(', ')}`);
    const def = K.kitDefaults('nfcStand');
    if (def.b1 !== 'b-facebook' || def.b2 !== 'heart' || def.b3 !== 'mail') bad.push(`defaults ${def.b1}/${def.b2}/${def.b3}`);
    // ic0 is the left button (b3), ic2 the right one (b1)
    for (let i = 0; i < brands.length; i += 3) {
      const set = { b3: 'b-' + brands[i], b2: 'b-' + brands[i + 1], b1: 'b-' + brands[i + 2] };
      const P = await K.KITS.nfcStand.build({ ...def, ...set }, S);
      for (const [j, k] of [[0, 'b3'], [1, 'b2'], [2, 'b1']]) {
        const ic = P.find(q => q.file === `ic${j}`);
        if (!ic) { bad.push(`${set[k]}: no inlay`); continue; }
        const e = open(ic.geometry); ic.geometry.computeBoundingBox(); const B = ic.geometry.boundingBox, w = B.max.x - B.min.x, h = B.max.y - B.min.y;
        if (e || w < 8 || w > 30 || h < 2 || h > 30) bad.push(`${set[k]}: ${e} open edges, ${w.toFixed(1)} × ${h.toFixed(1)}`);
      }
    }
    await pickModel(DEF);
    return !bad.length || bad.join('; ');
  });
  await T('T01', 'Tools: the «الأدوات» tab lists both tools; the splitter cuts a box into closed parts', async () => {
    $$('.mtab')[1].click(); await wait(30);
    const cards = $$('.tcard b').map(b => b.textContent).join('|');
    $$('.mtab')[0].click(); await wait(30);
    const { toolParts: P } = await import('/tools.js');
    const THREE = await import('three'), { mergeVertices } = await import('three/addons/utils/BufferGeometryUtils.js');
    const open = arr => { const g = mergeVertices(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(arr, 3)), 1e-4), ix = g.index.array, c = new Map();
      for (let k = 0; k < ix.length; k += 3) for (let m = 0; m < 3; m++) { const a = ix[k + m], b = ix[k + (m + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a; c.set(key, (c.get(key) || 0) + 1); }
      let n = 0; for (const v of c.values()) if (v !== 2) n++; return n; };
    const box = new THREE.BoxGeometry(400, 120, 60, 4, 2, 2).toNonIndexed(); box.translate(0, 0, 30);
    const t = box.getAttribute('position').array, bad = [];
    for (const kind of ['none', 'round', 'square', 'tapered', 'dowel']) {
      const r = P.cutPiece({ t }, 0, 10, { kind, count: 'a', flip: false, size: 'm', fit: 's' });
      if (open(r.lo.t) || open(r.hi.t)) bad.push(kind);
    }
    for (const kind of ['none', 'round', 'dowel']) {            // a slanted hand cut, drawn on the model
      const r = P.cutPlane({ t }, [0.9, 0.3, 0.2], 15, { kind, count: 'a', flip: false, size: 'm', fit: 's' });
      if (!r || open(r.lo.t) || open(r.hi.t)) bad.push('slanted ' + kind);
    }
    const plan = P.cutPlan(t, 0, 250, 'even', true);
    return ((cards === 'تقسيم المجسم|تايم لابس الطباعة' || cards === 'Split a model|Print timelapse') && !bad.length && plan.length === 1) || `cards ${cards}, open ${bad}, plan ${plan}`;
  });
  await T('T02', 'Timelapse: G-code moves, layers, colours and tool changes are read', async () => {
    const { toolParts: P } = await import('/tools.js');
    const g = '; filament_colour = #E03131;#1C7ED6\nG90\nM83\nG1 Z0.2\n;TYPE:Outer wall\nG1 X10 Y0 E1\nG1 X10 Y10 E1\nG1 Z0.4\nT1\n;TYPE:Sparse infill\nG1 X0 Y10 E1\nG0 X5 Y5\n';
    const d = P.parseGcode(g);
    // «التصميم الحالي»: a 20 × 10 × 2 mm block slices into 10 layers, each with its outline and its fill
    const THREE = await import('three'), blk = new THREE.BoxGeometry(20, 10, 2).translate(0, 0, 1);
    const sd = P.sliceDesign([{ geometry: blk, color: '#ff0000' }]);
    const per = Array.from({ length: sd.layers }, (_, L) => sd.segs.filter(q => q.layer === L));
    const sliced = sd.layers === 10 && per.every(q => q.filter(x => x.outer).length >= 4 && q.some(x => !x.outer)) && sd.colors[0] === '#ff0000';
    if (!sliced) return `slicer: ${sd.layers} layers, ${sd.segs.length} moves`;
    // the video file: its one chunk offset points at the first frame's bytes, and the boxes add up
    const fr = Uint8Array.from([0, 0, 0, 1, 0x65, 7, 7]), mp4 = new Uint8Array(await P.mp4File([{ data: fr, key: true }, { data: fr, key: false }], Uint8Array.from([1, 0x64, 0, 0x28, 0xff, 0xe0, 0]), 16, 16, 30).arrayBuffer());
    const dv = new DataView(mp4.buffer), at = t => { for (let i = 0; i < mp4.length - 4; i++) if (String.fromCharCode(...mp4.subarray(i, i + 4)) === t) return i; return -1; };
    let top = 0, n = 0; while (top < mp4.length && n < 5) { top += dv.getUint32(top); n++; }
    const off = dv.getUint32(at('stco') + 12);
    if (top !== mp4.length || mp4[off + 4] !== 0x65 || at('avcC') < 0) return `mp4: boxes ${top}/${mp4.length}, first frame at ${off}`;
    return (d.segs.length === 3 && d.layers === 2 && d.colors.join() === '#E03131,#1C7ED6' && d.segs[0].outer && !d.segs[2].outer && d.segs[2].tool === 1) || JSON.stringify(d);
  });
  await T('C01', '⤢ widens and restores the model list', async () => {
    if (mobile) return true;
    const w0 = $('#rail').getBoundingClientRect().width;
    $('#widelist').click(); await wait(50); const w1 = $('#rail').getBoundingClientRect().width;
    $('#widelist').click(); await wait(50); const w2 = $('#rail').getBoundingClientRect().width;
    return (w1 > w0 + 100 && Math.abs(w2 - w0) < 1) || `widths ${w0} → ${w1} → ${w2}`;
  });
  await openLegacy();
  let wBeforeTpl;
  await T('C02', 'Template applies its preset and keeps letter and name', async () => {
    wBeforeTpl = W.value;
    await setVal(letter, 'ب'); await setVal(nm, 'Test');
    $('[data-tpl=thin]').click();
    for (let i = 0; i < 100 && $('#letterFont').value !== 'thin'; i++) await wait(50);
    await wait(500);
    const ok = $('#letterFont').value === 'thin' && W.value === '160' && D.value === '12' && letter.value === 'ب' && nm.value === 'Test';
    return ok || `font ${$('#letterFont').value}, size ${W.value}, depth ${D.value}, letter ${letter.value}, name ${nm.value}`;
  });
  await T('C03', 'Change history records the template and undo restores it', async () => {
    const before = $$('#hist li').length;
    $('#undo').click();
    for (let i = 0; i < 100 && $('#letterFont').value !== 'bold'; i++) await wait(50);
    await wait(300);
    return ($('#letterFont').value === 'bold' && W.value === wBeforeTpl && before > 0) || `font ${$('#letterFont').value}, size ${W.value}, history ${before}`;
  });
  await T('C04', 'Typing a change is added to the history after a pause', async () => {
    const n = $$('#hist li').length; await setVal(D, '24'); await wait(900);
    const ok = $$('#hist li').length === Math.min(n + 1, 6) && /24/.test($('#hist li').textContent);
    await setVal(D, saved.d); return ok || `history: ${$('#hist li')?.textContent}`;
  });
  await T('C06', 'Stand test: A stands (120 mm tall on 20 mm it takes only 10° front and back, so it is warned of); و (balanced on its tail) falls; the panel shows the pushes and closes', async () => {
    const head = () => $('#physout p')?.textContent ?? '';
    await setVal(letter, 'A'); await wait(300); $('#stand').click(); await wait(50); const a = head(), bars = $$('#physout .physbar').length, shown = !$('#physpanel').hidden;
    await setVal(letter, 'و'); await wait(1500); $('#stand').click(); await wait(50); const w = head();
    $('#physclose').click(); const closed = $('#physpanel').hidden;
    await setVal(letter, 'A'); await wait(300);
    return (/^[✓⚠]/.test(a) && w.startsWith('✗') && bars >= 4 && shown && closed) || `A: ${a} (${bars} pushes, shown ${shown}) | و: ${w} | closed ${closed}`;
  });
  await T('C07', 'Printer menu: fit check updates and remembers the printer', async () => {
    const mk = $('#maker'), pr = $('#printer');
    mk.value = 'Bambu Lab'; mk.dispatchEvent(new Event('change'));
    pr.value = 'Bambu Lab A1 mini'; pr.dispatchEvent(new Event('change'));
    await setVal(W, '220'); await wait(300); const big = $('#fitnote').classList.contains('bad');
    await setVal(W, '100'); await wait(300); const small = !$('#fitnote').classList.contains('bad');
    const stored = JSON.parse(localStorage.getItem('tk.settings') || '{}').printer;
    await setVal(W, saved.w);
    return (big && small && stored === 'Bambu Lab A1 mini') || `220 too big: ${big}, 100 fits: ${small}, saved: ${stored}`;
  });
  await T('C08', 'Settings: default format changes the main download', async () => {
    const f = $('#setFormat'); f.value = 'stl'; f.dispatchEvent(new Event('change'));
    const blob = await press('#exp'); const name = names.at(-1);
    f.value = '3mf'; f.dispatchEvent(new Event('change'));
    return (blob && name.endsWith('.stl') && !$('[data-format="3mf"]').hidden) || `got ${name}`;
  });
  await T('C09', 'Settings: grid and inset switches', async () => {
    const i = $('#setInset'); i.checked = false; i.dispatchEvent(new Event('change'));
    const hid = $('#inset').hidden; i.checked = true; i.dispatchEvent(new Event('change'));
    return (hid && !$('#inset').hidden) || 'inset did not hide';
  });
  await T('C10', 'English switch: direction, labels, and back', async () => {
    $('#langbtn').click(); await wait(150);
    const en = document.documentElement.dir === 'ltr' && $('#exp .lbl').textContent.includes('Download') && localStorage.getItem('tk.lang') === 'en';
    $('#langbtn').click(); await wait(150);
    return (en && document.documentElement.dir === 'rtl') || 'language did not switch';
  });
  await T('C11', 'My designs: save, open and two-step delete; names shown as text', async () => {
    localStorage.removeItem('tk.designs');
    await setVal(nm, '<b>x</b>'); $('#openAccount').click(); await wait(50);
    $('#saveDesign').click(); await wait(50);
    const shown = $('#designs li b')?.textContent, html = $('#designs b b');
    await setVal(nm, 'other');
    $('#designs .btn-s').click(); await wait(600);
    const opened = nm.value === '<b>x</b>';
    $('#openAccount').click(); await wait(50);
    const del = $('#designs .btn-d'); del.click(); const armed = $$('#designs li').length === 1; del.click(); await wait(50);
    const gone = $$('#designs li').length === 0; $('#dlgAccount').close();
    await setVal(nm, saved.n);
    return (shown?.includes('<b>x</b>') && !html && opened && armed && gone) || `shown ${shown}, opened ${opened}, armed ${armed}, gone ${gone}`;
  });
  await T('C12', 'Sign-in dialog asks for no password', async () => {
    return $$('#dlgSignin input').length === 0 || 'sign-in dialog has inputs';
  });
  await T('C13', 'Name list: ZIP with one valid 3MF per name, duplicates removed', async () => {
    $('#openList').click(); await wait(50);
    const ta = $('#listNames'); ta.value = 'Sara\nعائشة\nSara\n\n'; ta.dispatchEvent(new Event('input'));
    const n = caps.length; $('#listGo').click();
    for (let i = 0; i < 300 && $('#dlgList').open; i++) await wait(50);
    const zip = caps.slice(n).at(-1); if (!zip) return 'no file';
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    const keys = Object.keys(files); let parts = 0;
    for (const k of keys) new ThreeMFLoader().parse(files[k].slice().buffer).traverse(o => o.isMesh && parts++);
    return (keys.length === 2 && parts === 6) || `${keys.length} files, ${parts} parts`;
  });
  await T('C14', 'Name list: rejects too many and too long names', async () => {
    $('#openList').click(); await wait(50);
    const ta = $('#listNames'), e = $('#listErr');
    ta.value = Array.from({ length: 51 }, (_, i) => 'n' + i).join('\n'); $('#listGo').click(); const many = !e.hidden;
    ta.value = 'x'.repeat(31); $('#listGo').click(); const long = !e.hidden;
    ta.value = ''; $('#dlgList').close();
    return (many && long) || `many ${many}, long ${long}`;
  });
  await T('C15', 'New design saves the old one, resets, and an immediate undo brings it back', async () => {
    localStorage.removeItem('tk.designs');
    await setVal(letter, 'ع'); await wait(1200);
    $('#openNew').click(); await wait(50); $('#newGo').click();
    for (let i = 0; i < 100 && !$('[data-kit] [data-k="letter"]'); i++) await wait(50);
    await kitReady();
    const reset = $('[data-kit] [data-k="letter"]')?.value === 'A' && $$('.mb')[DEF].classList.contains('on');
    const savedOk = JSON.parse(localStorage.getItem('tk.designs') || '[]')[0]?.design.letter === 'ع';
    $('#undo').click();          // pressed straight away, while the reset may still be loading fonts
    for (let i = 0; i < 100 && letter.value !== 'ع'; i++) await wait(50);
    const undone = letter.value === 'ع';
    localStorage.removeItem('tk.designs'); await setVal(letter, 'A'); await wait(300);
    return (reset && savedOk && undone) || `reset ${reset}, saved ${savedOk}, undone ${undone}`;
  });
  await T('S01', 'Security policy is set and every file loads from this site', () => {
    const csp = $('meta[http-equiv="Content-Security-Policy"]')?.content || '';
    if (!/default-src 'self'/.test(csp)) return 'no Content-Security-Policy';
    const outside = performance.getEntriesByType('resource').map(e => e.name).filter(u => new URL(u).origin !== location.origin);
    return outside.length === 0 || `outside requests: ${outside.slice(0, 3).join(', ')}`;
  });
  await T('S02', 'The import map comes before every module preload and module script', () => {
    // a preload read first can resolve "three" before the map exists: from cache, the next visit then has no 3D view
    const map = $('script[type="importmap"]');
    if (!map) return 'no import map';
    const early = [...document.querySelectorAll('link[rel="modulepreload"], script[type="module"]')].filter(e => e.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING);
    return early.length === 0 || `before the import map: ${early.map(e => e.getAttribute('href') || e.getAttribute('src')).slice(0, 3).join(', ')}`;
  });
  await T('C36', 'A model whose build fails is never downloaded: no file, and its own reason is shown', async () => {
    await pickModel('qrPlaque');
    await kitSet('url', 'https://example.com/' + 'ع'.repeat(170));   // too long for a clear code
    const n = caps.length; exp.click(); await wait(300);
    for (let i = 0; i < 100 && exp.disabled; i++) await wait(50);
    const none = caps.length === n, said = /أطول/.test($('#toast').textContent) && /أطول/.test($('#dims').textContent);
    await kitSet('url', 'https://example.com'); await press('#exp');
    const after = caps.length === n + 1;
    await pickModel(DEF);
    return (none && said && after) || `no file ${none}, reason shown ${said}, downloads again ${after}`;
  });
  await T('C37', 'Text a model cannot print (an emoji, or Arabic in an English-only model) is marked and blocks the download', async () => {
    await pickModel('medallion');
    const el = $('[data-kit] [data-k="name"]'), was = el.value, err = el.parentElement.querySelector('.err');
    await kitSet('name', 'نورة 😀');
    const flagged = el.getAttribute('aria-invalid') === 'true' && !err.hidden && err.textContent.includes('😀');
    const n = caps.length; exp.click(); await wait(300);
    const blocked = caps.length === n && $('#toast').textContent.includes('صحّح');
    await kitSet('name', was);
    const cleared = err.hidden && el.getAttribute('aria-invalid') === 'false';
    await pickModel('hingeName');
    const h = $('[data-kit] [data-k="name"]'), hv = h.value;
    await kitSet('name', 'محمد'); const latin = h.getAttribute('aria-invalid') === 'true';
    await kitSet('name', hv);
    await pickModel(DEF);
    return (flagged && blocked && cleared && latin) || `flagged ${flagged}, blocked ${blocked}, cleared ${cleared}, latin-only ${latin}`;
  });
  await T('C38', 'The name typed follows to the next model where it fits; the design is kept in this browser; saved designs from a newer page survive a save', async () => {
    const St = await import('../store.js');
    await pickModel('medallion');
    const m = $('[data-kit] [data-k="name"]'), mv = m.value;
    await kitSet('name', 'سارة');
    await pickModel('plaque'); const carried = $('[data-kit] [data-k="t1"]').value === 'سارة';
    await pickModel('hingeName'); const notLatin = $('[data-kit] [data-k="name"]').value !== 'سارة';
    await wait(100); const kept = JSON.parse(localStorage.getItem('tk.draft') || 'null')?.design.kit === 'hingeName';
    await pickModel('medallion'); await kitSet('name', mv);   // its own default: nothing is carried after this
    const was = localStorage.getItem('tk.designs');
    localStorage.setItem('tk.designs', JSON.stringify([{ id: 'fut', savedAt: 1, v: 2, design: { kit: 'futureKit' }, price: 9 }, { id: 'old', savedAt: 2, design: { kit: 'medallion', params: {} }, price: 5 }]));
    const L = St.loadDesigns(); St.saveDesigns([{ id: 'new', savedAt: 3, design: St.cleanDesign({}) }, ...L]);
    const back = JSON.parse(localStorage.getItem('tk.designs'));
    if (was === null) localStorage.removeItem('tk.designs'); else localStorage.setItem('tk.designs', was);
    const survive = L[0].newer && back[1].price === 9 && back[1].design.kit === 'futureKit' && back[2].price === 5 && back[0].v === 1;
    await pickModel(DEF);
    return (carried && notLatin && kept && survive) || `carried ${carried}, not into Latin-only ${notLatin}, draft kept ${kept}, newer designs survive ${survive}`;
  });
  await T('C39', 'A keychain longer than its model allows is warned about; the default block-letter keychain is not', async () => {
    await pickModel('blockKeychain');
    const dflt = !/أطول من المعتاد/.test($('#fitnote').textContent);
    await kitSet('name', 'MOHAMED'); const long = /أطول من المعتاد/.test($('#fitnote').textContent) && $('#fitnote').classList.contains('bad');
    await kitSet('name', 'NAME');
    await pickModel(DEF);
    return (dflt && long) || `default not warned ${dflt}, long name warned ${long}`;
  });
  await T('C40', 'The price follows the owner\'s formula; slicer numbers replace the estimate; the quote prints the same total', async () => {
    const Pr = await import('../pricing.js'), THREE = await import('three');
    const s = Pr.loadPricing().s;
    // the owner's spreadsheet: 7 g, 40 min printing, 20 min of work → cost 12.02, price 24.04, 27.65 with VAT
    const D = { ...s, ...Object.fromEntries(Object.entries(Pr.PRICE_FIELDS).map(([k, [d]]) => [k, d])), elecVat: true, vatOn: true };
    const r = Pr.priceOf({ grams: 7, hours: 40 / 60, labourMin: 20 }, D);
    // rounded up to 5 → 30 with VAT; a minimum of 35 → 35; what they add is profit, never less than the formula
    const r5 = Pr.priceOf({ grams: 7, hours: 40 / 60, labourMin: 20 }, { ...D, roundTo: 5 }), m35 = Pr.priceOf({ grams: 7, hours: 40 / 60, labourMin: 20 }, { ...D, minPrice: 35 });
    const formula = r.cost.toFixed(2) === '12.02' && r.price.toFixed(2) === '24.04' && r.total.toFixed(2) === '27.65' && r.adjust === 0
      && r5.total === 30 && Math.abs(r5.profit - (r5.price - r5.cost)) < 1e-9 && r5.adjust > 0 && m35.total.toFixed(2) === '35.00';
    // a 10 mm cube: 1000 mm³ solid, 600 mm² skin × 0.85 mm, the rest 15 % infill; two colours stacked need one change
    const S0 = { ...s, wall: 0.85, infill: 15, density: 1.24 };
    const cube = Pr.measureParts([{ color: '#fff', geometry: new THREE.BoxGeometry(10, 10, 10) }], S0);
    const two = Pr.measureParts([{ color: '#fff', geometry: new THREE.BoxGeometry(10, 10, 2).translate(0, 0, 1) }, { color: '#000', geometry: new THREE.BoxGeometry(10, 10, 2).translate(0, 0, 3) }], S0);
    const est = Math.abs(cube.grams - 0.7235) < 0.001 && cube.swaps === 0 && two.swaps === 1 && two.colours === 2;
    // on the page: off until turned on in the settings
    const card = $('#priceCard'), was = card.hidden;
    $('#setPrice').checked = true; $('#setPrice').dispatchEvent(new Event('change', { bubbles: true }));
    for (let i = 0; i < 100 && !/\d/.test($('#pcTotal').textContent); i++) await wait(50);
    const shown = was && !card.hidden && /\d/.test($('#pcTotal').textContent) && /تقدير/.test($('#pcMeta').textContent);
    card.click(); await wait(50);
    const typeNum = (sel, v) => { $(sel).value = v; $(sel).dispatchEvent(new Event('input', { bubbles: true })); };
    typeNum('#prGrams', 7); typeNum('#prMin', 40); typeNum('#prLabour', 20); await wait(50);
    const slicer = /27\.65/.test($('#pcTotal').textContent) && /برنامج التقطيع/.test($('#pcMeta').textContent) && /12\.02/.test($('#prTable').textContent);
    const realPrint = window.print; let printed = '';
    window.print = () => { printed = $('#quote').textContent; };
    $('#prPrint').click(); window.print = realPrint;
    const quote = /27\.65/.test(printed) && /ليس فاتورة ضريبية/.test(printed) && !/12\.02/.test(printed);   // the customer copy has no cost
    typeNum('[data-pk="roundTo"]', 5); await wait(50);
    const rounded = /30\.00/.test($('#pcTotal').textContent) && /التقريب/.test($('#prTable').textContent);
    typeNum('[data-pk="roundTo"]', 0); await wait(50);
    const back = /27\.65/.test($('#pcTotal').textContent) && !/التقريب/.test($('#prTable').textContent);
    typeNum('#prLabour', ''); $('#dlgPrice').close();
    $('#setPrice').checked = false; $('#setPrice').dispatchEvent(new Event('change', { bubbles: true }));
    const off = card.hidden;
    return (formula && est && shown && slicer && quote && rounded && back && off) || `formula ${formula}, estimate ${est} (${cube.grams.toFixed(4)} g, ${two.swaps} change), card ${shown}, slicer numbers ${slicer}, quote ${quote}, rounded ${rounded}, unrounded again ${back}, off again ${off}`;
  });
  await T('C41', 'The split tool shows its sections as tabs; its printer is the one at the top, and picking one there changes the top one', async () => {
    const { PRINTERS } = await import('../data.js');
    const top = $('#printer'), maker = $('#maker'), was = { p: top.value, m: maker.value };
    $('#toolSplit').click(); await wait(300);
    const d = $('dialog.tooldlg'), q = s => d.querySelector(s), shown = () => [...d.querySelectorAll('.tsec')].filter(s => !s.hidden);
    try {
      const tabs = d.querySelectorAll('[role=tab]').length === 5 && shown().length === 1 && shown()[0].contains(q('#spFile'));
      const follows = q('#spPrinter').value === top.value && +q('#spBx').value === PRINTERS.find(p => p.name === top.value).bed[0];
      q('#spPrinter').value = 'سرير 180 × 180'; q('#spPrinter').dispatchEvent(new Event('change')); await wait(50);
      const picked = top.value === 'سرير 180 × 180' && q('#spBx').value === '180' && q('#spBz').value === '180';
      q('#spBx').value = 300; q('#spBx').dispatchEvent(new Event('input')); await wait(20);
      const custom = q('#spPrinter').value === 'custom' && top.value === 'سرير 180 × 180' && /مخصص/.test(q('#spBedNote').textContent);
      q('#spTab0').focus(); q('[role=tablist]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); await wait(20);
      const keys = document.activeElement === q('#spTab1') && shown()[0].contains(q('#spPrinter'));
      return (tabs && follows && picked && custom && keys) || `tabs ${tabs}, follows the top ${follows}, picking changes the top ${picked}, custom size ${custom}, arrow keys ${keys}`;
    } finally {
      d.close(); await wait(50);
      maker.value = was.m; maker.dispatchEvent(new Event('change'));
      top.value = was.p; top.dispatchEvent(new Event('change')); await wait(50);
    }
  });
  await T('C42', 'Medium review fixes: every tab in sight, a model opens on its name, field borders 3:1, solid colour only for the download, the rail tabs in English, one toolbar row on a phone', async () => {
    const R = e => e.getBoundingClientRect();
    await pickModel('plaque');
    const bar = R($('#tabs')), shown = $$('#tabs button').filter(b => !b.hidden);
    const inSight = shown.every(b => { const q = R(b); return q.left >= bar.left - 1 && q.right <= bar.right + 1 && q.bottom <= bar.bottom + 1; });
    const onName = $('#tabs button.on:not([hidden])')?.textContent === 'الكتابة';
    const f = $('.sec.on input[type=text], .sec.on select'), border = ratio(getComputedStyle(f).borderTopColor, bgOf(f.parentElement)) >= 3;
    const solid = e => getComputedStyle(e).backgroundColor === getComputedStyle($('#exp')).backgroundColor;
    const one = !solid($('#tabs button.on:not([hidden])')) && !solid($('.mb.on') || document.body) && !solid($('.mtab.on'));
    const { setLang } = await import('../i18n.js'); setLang('en'); await wait(100);
    const en = $$('.mtab').map(b => b.textContent).join('/') === 'Models/Tools' && $('#toolSplit b').textContent === 'Split a model';
    setLang('ar'); await wait(100);
    const row = !mobile || new Set($$('.vtools > *').filter(visible).map(e => Math.round(R(e).top))).size <= 2;   // the selects sit 2 px lower
    await pickModel(DEF);
    return (inSight && onName && border && one && en && row) || `tabs in sight ${inSight}, opens on the name ${onName}, field border ${border}, one solid button ${one}, English ${en}, one toolbar row ${row}`;
  });
  await T('C43', 'The size line is in sight; version numbers are not; designs export and import back; a full storage says so', async () => {
    const st = await import('../store.js');
    await pickModel('plaque');
    const sum = $('#sumLine'), line = (mobile || visible(sum)) && sum.textContent.startsWith($('#dims').textContent) && /✓|✗|⚠/.test(sum.textContent);
    const noVer = !$$('.mrow .ver:not(.soon)').some(visible);
    // a file of two designs: both come in; a second time none do; a file of something else is refused
    const was = localStorage.getItem('tk.designs');
    localStorage.removeItem('tk.designs');
    const d = { kit: 'plaque', params: {} }, file = JSON.stringify({ kind: 'tk-designs', v: 1, designs: [{ v: 1, id: 't1', savedAt: 2, design: d }, { v: 1, id: 't2', savedAt: 1, design: d }] });
    const a = st.importDesigns(file), b = st.importDesigns(file), c = st.importDesigns('{"x":1}');
    const back = JSON.parse(st.exportDesigns());
    const io = a.added === 2 && b.error === 'none' && c.error === 'bad' && back.kind === 'tk-designs' && back.designs.map(x => x.id).join() === 't1,t2';
    // the browser refuses for want of room: the message says the storage is full, not that it is blocked
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
    try { localStorage.removeItem('tk.designs'); $('#saveDesign').click(); await wait(30); } finally { Storage.prototype.setItem = real; }
    const full = /ممتلئة|is full/.test($('#toast').textContent);
    was === null ? localStorage.removeItem('tk.designs') : localStorage.setItem('tk.designs', was);
    await pickModel(DEF);
    return (line && noVer && io && full) || `size line ${line} (${sum.textContent}), versions hidden ${noVer}, export and import ${io} (${JSON.stringify([a, b, c])}), full storage ${full} (${$('#toast').textContent})`;
  });
  await T('A09', 'Closing a dialog returns focus to the button that opened it', async () => {
    const pairs = [['#openSettings', '#dlgSettings'], ['#openAccount', '#dlgAccount'], ['#openList', '#dlgList'], ['#openNew', '#dlgNew']];
    for (const [btn, dlg] of pairs) {
      document.body.focus(); $(btn).click(); await wait(40);
      $(dlg).close(); await wait(40);
      if (document.activeElement !== $(btn)) return `${btn}: focus went to ${document.activeElement.id || document.activeElement.tagName}`;
    }
  });

  mo.disconnect();
  URL.createObjectURL = origURL; HTMLAnchorElement.prototype.click = origClick;
  await setVal(W, saved.w); await setVal(D, saved.d); await setVal(nm, saved.n); await setVal(letter, saved.l);
  for (const [k, v] of [['tk.settings', keep.s], ['tk.designs', keep.d], ['tk.lang', keep.l], ['tk.price', keep.p]]) v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);

  return out;
};
