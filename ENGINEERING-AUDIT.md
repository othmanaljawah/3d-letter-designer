# Engineering audit — round 7 (inert controls made to work)

Date: 18 December 2026 · Project: `takhsees3d-copy` (local design copy) · Companion to `UX-AUDIT.md` (§1–§17).

**Evidence labels used below**
- **EXEC**: done by hand in the built-in browser (Chromium).
- **AUTO**: a check in `tests/regression.js` that was run, with its result recorded.
- **CODE**: read from the source only, not run.
- **N/A**: does not exist in this project.
- **NOT TESTED**: not run.

Nothing is marked Verified without an EXEC or AUTO result.

---

## 1. Executive summary

The page had **15 controls that did nothing** except show a "not active yet" message, plus «الأدوات» on desktop. **All 16 now work** (§4).
- **Results:** the automated suite grew from 43 to 60 checks, and every applicable check passes at desktop (1366×768) and phone (390×844) sizes (§8).
- **Bugs found and fixed:** four found during this round (ENG-02 to ENG-05), all fixed and re-tested.
- **What it is:** still a **front-end-only static site**. There is no server, database, accounts, API, build step or CI. Those audit areas are N/A and are not scored. Follow-up: the folder is now a git repository with a headless test runner (`npm test`).
- **Blocked on a decision from you (4 items):**
  - sign-in and accounts (needs a server);
  - what picking a model should do (needs the real catalogue);
  - the content of the «الحفر والتركيب», «الزخرفة» and «الطباعة» tabs;
  - confirming the printer bed sizes.
- **Security, follow-up:** three.js and every font are now served from the project's own `vendor/` folder, pinned to fixed versions, and a Content-Security-Policy blocks loading anything from other sites (SEC-01 to SEC-03, Verified). One item needs the hosting setup: clickjacking protection (SEC-07).

## 2. Scope, method and limits

| Area | Status | How |
|---|---|---|
| Front-end UI, all controls | Reviewed and tested | EXEC + AUTO, Arabic and English, desktop and phone |
| 3D export (3MF/STL/ZIP) | Tested | AUTO: parse the files, check part count, size and watertightness |
| Client storage (localStorage) | Tested | EXEC: tampered values loaded and checked |
| Static security review | Done | CODE: HTML sinks, external URLs, storage, CSP/SRI |
| Backend / API / database / auth | **N/A** | none exist |
| Hosting, CI/CD, infra config | **N/A** | none in the folder; the original's hosting was not inspected |
| Load / performance testing | **NOT TESTED** | no target environment; not run against the original site |
| Firefox, Safari, real phones, screen readers | **NOT TESTED** | only Chromium, in the app's built-in browser, was available |

Limits found while testing:
- The browser pane was hidden for part of the session, so the page ran as a background tab. That is what exposed ENG-03 and ENG-05.
- There is no git repository, so before and after can't be compared by diff. The baseline in §3 is from my own notes, taken before editing.

## 3. Architecture

**Before this round** (baseline):
```
takhsees3d-copy/
  index.html        201 lines   markup; controls marked data-todo
  styles.css        371         all styles
  script.js         699         everything: UI, 3D, export wiring, fonts
  export.js         132         3MF / STL / ZIP writers, name mesh
  tests/regression.js 336       in-page suite (43 checks)
  UX-AUDIT.md
```
**After** (only new modules with a single clear job were added):
```
  index.html        262   + 5 native <dialog>s, data-i18n attributes
  styles.css        426   + dialog, history, template, wide-list styles
  script.js        1054  UI wiring, design state/undo, 3D preview, export
  panels.js         178  NEW: the 5 dialogs (settings, my designs, sign-in, name list, new design)
  i18n.js           338   NEW: Arabic/English strings, t(), applyI18n(), setLang()
  data.js            54   NEW: models, colours, templates, printers, limits, defaults
  store.js           57   NEW: validated localStorage (settings, saved designs)
  export.js         132   unchanged
  tests/regression.js       60 checks
  vendor/three/     1.9 MB  NEW (follow-up): three.js 0.160.0 + the 9 addon files the app uses, MIT LICENSE
  vendor/fonts/     0.9 MB  NEW (follow-up): 7 OFL fonts + their OFL.txt, helvetiker (+ licence), SOURCE-COMMIT.txt
```
- **Runtime:** ES modules loaded straight by the browser, with no build step.
- **Dependencies, served from `vendor/` (follow-up to this round):**
  - three@0.160.0, copied from unpkg, with the addons the app and the tests import (OrbitControls, FontLoader, TTFLoader + opentype, STLExporter, BufferGeometryUtils, fflate, 3MFLoader, STLLoader);
  - fonts copied from the google/fonts repository at commit `ff5f6bca9517e1875f133deba6cc680c1212a936` (recorded in `vendor/fonts/SOURCE-COMMIT.txt`); the page font Tajawal is now a local `@font-face` instead of Google Fonts CSS.
  - To update one: replace the file in `vendor/`, update the commit or version note, and re-run the suite. If the import map in `index.html` changes, its hash in the CSP must be recomputed (see the comment there).
- No new dependencies were added this round. The ZIP library (fflate) already came with three.js.

**ADR-1: native `<dialog>` instead of a modal library.** It gives a focus trap, Esc to close and `inert` behind the dialog with no extra code or dependency. The catch is that focus return is unreliable when the `close` event is delayed (ENG-05). The fix focuses the opener before `showModal()`.

**ADR-2: strings in a dictionary (`i18n.js`), not a framework.** Two languages and about 200 strings don't justify a library. HTML is allowed only for dictionary keys used with `data-i18n-html` (one key). User text is always set as `textContent`.

**ADR-3: a "my designs" list stored in the browser, not fake accounts.** Without a server there is no safe way to have accounts. The sign-in button says so honestly and asks for **no password** (C12). Saved data is checked again every time it is read (`store.js`).

**ADR-4: design changes run one at a time.** Templates, undo, opening a saved design and "new design" all go through one queue (`applyDesignToControls`). Each may wait for a font download, and two at once could undo the wrong step (ENG-02).

## 4. Inert controls: what each one does now

| # | Control | Before | Now | Evidence |
|---|---|---|---|---|
| 1 | ⚙ الإعدادات | toast | Settings dialog: language, default download format, show inset preview, show grid. Saved in this browser | C08, C09, EXEC |
| 2 | Avatar → «تصاميمي» | toast | Save the current design, list saved ones (up to 30), open, two-step delete. "Stored in this browser only" note | C11, EXEC |
| 3 | «تسجيل الدخول» | toast | Explains that accounts need a server and offers «تصاميمي». Asks for no password | C12, F15 |
| 4 | «الأدوات» (desktop) | toast | Moves focus into the tools panel and highlights it | EXEC |
| 5 | ⤢ (model list) | toast | Widens the list to 3 columns; press again to restore | C01 |
| 6 | «↩ الإصدار السابق» | toast | Now «سجل التعديلات»: plain-language change history and an «تراجع» undo button (50 steps) | C03, C04, C15 |
| 7–10 | Templates قالب ١–٤ | toast | Classic, decorative, thin and Ruqaa presets; letter and name are kept | C02 |
| 11 | EN | toast | Full English interface, left-to-right; choice remembered | C10, EXEC |
| 12 | «عرض بعد التركيب ▶» | toast | Turntable rotation; label changes to «إيقاف العرض ⏸» | C05 |
| 13 | «⚖ اختبار الوقوف» | toast | Checks whether the letter stands: centre of mass against the base, with ✓/⚠/✗ and a marker in 3D | C06, EXEC |
| 14 | Printer + manufacturer menus | inert | Fit check of the print layout against the bed. Shows the largest size that fits. Warns when downloading a design that doesn't fit | C07, EXEC |
| 15 | «قائمة أسماء» | toast | Up to 50 names → one ZIP with one 3MF per name; duplicates removed; progress and cancel | C13, C14 |
| 16 | «تصميم جديد» | toast | Confirm dialog, saves the current design to «تصاميمي», resets, and can be undone | C15 |

Two things still are not real features, and the UI now says so plainly. See PRD-01 and PRD-02.

## 5. Findings register

Status values: Identified · Under Investigation · Fix Proposed · In Progress · Fixed · Verified · Blocked · Accepted Risk.

| ID | Sev. | Finding | Status | Evidence / next step |
|---|---|---|---|---|
| ENG-01 | High | 15 controls (+ «الأدوات» on desktop) did nothing but show a toast | **Verified** | §4; AUTO F15, C01–C15 |
| ENG-02 | Medium | Undo pressed while «تصميم جديد» was still loading fonts undid the wrong step. Found by C15 | **Verified** | Fix: design changes are queued (ADR-4). C15 passes |
| ENG-03 | Low | The size readout and fit note waited for a screen redraw, so they went stale in background tabs. C07 failed while the pane was hidden | **Verified** | Fix: a timer backs up the redraw. C07 passes |
| ENG-04 | Low | The stand test showed ✓ next to a "may tip over" warning for tall, thin letters (ا) | **Verified** | Fix: shows ⚠ instead. EXEC: ا at 4 mm depth gives ⚠ |
| ENG-05 | Medium (a11y) | After closing a dialog, focus did not return to the button that opened it. The `close` event did not fire within 2.5 s on the hidden page, and Safari does not focus clicked buttons | **Verified** (Chromium) | Fix: focus the opener before `showModal()`. AUTO A09 passes. Safari NOT TESTED |
| ENG-06 | Medium | On desktop and tablet widths, clicking «النماذج» only moved focus into the search box. The list is always on screen there, so nothing visibly changed and it looked broken (reported by you). Phone sizes were fine | **Verified** | Fix: the click now highlights the model list (as «الأدوات» does for the tools panel), scrolls the chosen model into view and focuses search. EXEC: real click at 1024×768; AUTO D01 |
| ENG-07 | Low | The default A (120 mm tall, 20 mm deep, exactly 6×) was warned "may tip over": when fixing ENG-04 I had lowered the threshold from 6× to 5× | **Verified** | Threshold back to more than 6×. Found by C06 on the phone run; thin ا at 4 mm depth still warns |
| SEC-01 | Medium | three.js (unpkg) and fonts (jsDelivr, Google Fonts) loaded without Subresource Integrity. A compromised CDN could run code on the page | **Verified** | Self-hosted in `vendor/` (approved by you). AUTO S01: no request leaves the site; EXEC: no outside requests while using every font |
| SEC-02 | Medium | Font URLs used `google/fonts@main`, a branch that can change at any time | **Verified** | Copies taken from one fixed commit (recorded). Files checked to be valid TrueType |
| SEC-03 | Low | No Content-Security-Policy | **Verified** | `<meta>` CSP: `default-src 'self'`, import map allowed by hash, no workers, objects, `<base>` or form posts. EXEC: an outside fetch and an injected inline script were both blocked; the full suite passes under it with no violations |
| SEC-07 | Low | Clickjacking: `frame-ancestors` and `X-Frame-Options` cannot be set from a `<meta>` tag | **Identified** | Set `Content-Security-Policy: frame-ancestors 'none'` as a header on the host (and move the whole CSP there). Depends on where you host it |
| SEC-04 | Info | Two `innerHTML` writes (`i18n.js:320`, `script.js:598`) | **Accepted Risk** | CODE: both write one fixed dictionary string with no variables. User text never reaches them |
| SEC-05 | Info | Saved data in localStorage can be edited by hand | **Verified** | EXEC: tampered settings and designs (script tags, out-of-range sizes, bad fonts and colours, junk entries) were cleaned, clamped or dropped. No HTML ran and no console errors |
| SEC-06 | — | Sign-in / accounts | **Blocked** | Needs a decision: an auth provider and a server. The UI does not pretend to sign in |
| PRD-01 | Medium | Picking a model in the list only highlighted it | **Verified** for all four groups | The list is now the reference site's 33 models (`docs/MODEL-CATALOGUE.md`). The letter-and-name group (0, 3, 5, 14, 17) the flat-plate group (4, 7, 8, 10, 11, 13, 20, 26, 27, 28, 31) the QR plaque and car-plate keychain (6, 9) and group D (1, 2, 12, 15, 16, 18, 19, 21, 22, 23, 24, 25, 29, 30, 32) each show their own tabs and controls and build their own geometry (`kits.js`, `shapes.js`); switching model is undoable and saved with the design. No model says "soon" any more. EXEC: each model opened and looked at, 3MF exported and read back, every part checked closed (0 open edges); QR codes decoded by jsQR from the encoder, from the built parts and from screenshots of the 3D preview; group D: 41 settings built with every part closed, all 15 looked at in the app, pictures picked through the real file input; Ramadan export holds all 30 slices, each two coloured layers (3MF read back: slice objects of two parts, frame colour under slice colour); AUTO C16, C17 (all 32 kit models), C18 (QR panel and encoder fingerprint), C19 (picture control, vase presets). Nothing printed: hinges, pegs, slots and the clicker's switch fit are untested. Controls not built are listed in the catalogue |
| PRD-02 | Medium | The «الحفر والتركيب», «الزخرفة» and «الطباعة» tabs have no features. They now say "not available in this version" | **Blocked** | Needs product scope |
| DATA-01 | Low | Printer bed sizes in `data.js` are from my own knowledge, not checked against manufacturer spec sheets | **Identified** | Confirm the 9 sizes before relying on the fit check |
| ALG-01 | Info | The stand test is a 2D estimate. It uses the outline's centre of mass and contact width, plus a height-to-depth warning. It ignores infill and printed supports | **Accepted Risk** | Explained in the result text. Good for catching obvious cases (و balanced on its tail, very thin ا) |
| QA-01 | Low | F17 (tashkeel) failed once in an earlier round, then passed on rerun | **Identified** | Has not recurred in the 4 full runs this round |
| QA-02 | Medium | Only Chromium was tested. No Firefox, Safari, real phones or screen readers | **Identified** | Needs those environments |
| ARC-01 | Low | `script.js` (1054 lines) mixes DOM wiring with the three.js viewer and export assembly | **Fix Proposed** | See §9. Not done this round, because the rules ask for approval before restructuring |
| ARC-03 | Medium | The site was not published anywhere | **Verified** | Public repository `othmanaljawah/3d-letter-designer` (history rewritten so commits carry the GitHub no-reply address; the old private repository is kept as `3d-letter-designer-private`). Pages source: GitHub Actions; the deploy job runs after lint and tests on `main`. EXEC: run 50230107139 test + deploy passed; live https://othmanaljawah.github.io/3d-letter-designer/ checked in a browser: 3D on, sizes shown, 17 requests all from the site, CSP present, no console errors |
| ARC-02 | Medium | No version control, linting or CI. The suite ran only by hand in the browser | **Verified** (git, runner, CI, ESLint) | `git init` on `main`, first commit made. `npm test` (`tests/run.mjs` + dev dependency `playwright-core` 1.66.1) serves the site, runs the suite in headless Chrome or Edge at 1366×768 and 390×844, and exits 1 on any failed check, page error or HTTP error. EXEC: two clean runs on Chrome, one on Edge; a copy with one template value changed failed C02 and exited 1 |

## 6. Security review (CODE + EXEC)

- **Injection:**
  - All user text (letter, name, list names, saved designs) is written with `textContent`.
  - Download file names are cleaned of `\ / : * ? " < > |` and control characters, and capped at 40 characters.
  - Inside 3MF files, names are XML-escaped (`export.js`).
- **Storage:**
  - Every field read back is validated (`store.js`): letters against the allowed set, fonts and colours against fixed lists, numbers clamped to the slider ranges, names capped at 30 characters.
  - If storage is blocked or full, the app tells the user and doesn't break.
- **Secrets:** no keys, tokens or credentials are in the code or used by it. No forms send data anywhere.
- **Third-party code:** all served from this site (SEC-01 to SEC-03). Licences are kept next to the files: three.js MIT, fonts SIL OFL 1.1, helvetiker's own licence.
- **Not done:** penetration testing, because there is no server to test and the original site was not tested; dependency CVE scan, because no package manifest exists (three@0.160.0 is from late 2023).

## 7. UI/UX notes for the new controls

- All five dialogs are native modals. They have a heading, Esc and backdrop-click to close, and focus returns to the opener (A09).
- On phones, settings and «تصاميمي» sit in the top bar. «تسجيل الدخول» is hidden for space, and its notice is reachable from «تصاميمي».
- «سجل التعديلات» describes changes in words (e.g. «الحرف: A ← ب»). Typing becomes one entry after a 0.7-second pause, not one entry per keystroke.
- The fit note sits under the dimensions. It turns red when the design is too big and gives the largest size that fits.
- English mode flips the layout to left-to-right, including the tab arrow keys, and translates every message, including errors and toasts.

## 8. QA results

| Run | Viewport | Result |
|---|---|---|
| Suite, after the flat-plate models | 1366×768 | **58 pass, 0 fail**, 5 N/A (phone-only) |
| Suite, after the flat-plate models | 390×844 | **61 pass, 0 fail**, 2 N/A |
| Suite, after the QR plaque and car plate | 1366×768 | **59 pass, 0 fail**, 5 N/A (phone-only) |
| Suite, after the QR plaque and car plate | 390×844 | **62 pass, 0 fail**, 2 N/A |
| Suite, after group D | 1366×768 | **60 pass, 0 fail**, 5 N/A (phone-only) |
| Suite, after group D | 390×844 | **63 pass, 0 fail**, 2 N/A |
| Manual (EXEC) | 1366×768, 375×812 | Every control in §4, in Arabic and English; tampered storage; English screenshots; dialogs on phone |

Not re-run this round: 1920×1080, 844×390, 768×1024, 360×800.

## 9. Proposed structure (not applied; needs approval)

The current split is good enough. The one change with a clear engineering reason is moving the three.js viewer out of `script.js` into **`viewer.js`**: the scene, letter building, stand test and export assembly. That would separate the code that needs WebGL from the code that only needs the DOM, and let the no-WebGL fallback skip loading it entirely. It is not about line count. Nothing else is worth splitting now.

## 10. Scorecard

Only tested areas are scored. Score = applicable automated checks passing, plus manual checks done.

| Area | Score | Basis |
|---|---|---|
| Functional (controls, export) | 43 / 43 | AUTO F01–F18, X01–X10, C01–C15 |
| Accessibility (automated subset) | 9/9 | AUTO A01–A09; no screen-reader test |
| Responsive (2 sizes) | pass | AUTO R01–R02, M01–M05 |
| Security | S01 1/1; 1 open item | SEC-01–03 Verified; SEC-07 needs a hosting header |
| Backend, DB, infra, performance | **not scored** | N/A or NOT TESTED |

## 11. Remediation roadmap

1. **Needs your decision:**
   - accounts (SEC-06);
   - the model catalogue (PRD-01);
   - the content of the three empty tabs (PRD-02);
   - confirm the printer sizes (DATA-01).
2. **Done:** three.js and fonts self-hosted, CSP added (SEC-01 to SEC-03). **Left:** add `frame-ancestors 'none'` as a hosting header once you choose a host (SEC-07).
3. **Done:** git, the headless runner, and a GitHub Actions workflow (`.github/workflows/test.yml`: Ubuntu, Node 22, `npm ci` + `npm test`, actions pinned to commits, read-only permissions) (ARC-02). First GitHub run (private repo `othmanaljawah/3d-letter-designer`, run 50225412195, 18 Dec 2026): passed on Ubuntu with Chrome 158, WebGL on, desktop 55 pass / phone 59 pass, 0 fail.
4. **Optional:** split out `viewer.js` (ARC-01); test on Firefox, Safari and a real phone (QA-02).

## 12. Conclusion

1. **Do the controls work?** Yes. All 16 controls in §4 work, with tests.
2. **Is it production-ready?** As a static design tool, yes for the features it has. Not as a product with accounts, real models or the three empty tabs.
3. **Critical issues?** None open. The two medium security items (SEC-01, SEC-02) are fixed and verified.
4. **What was verified?** Every Verified item has an AUTO check or a recorded EXEC step (§5, §8).
5. **What is only assumed?** Printer bed sizes (DATA-01), behaviour on Safari and Firefox, and screen-reader behaviour.
6. **What couldn't be reviewed?** Backend, database, hosting, CI, performance under load. They don't exist here, or no environment was available.
7. **What changed?** Four new modules (`i18n.js`, `data.js`, `store.js`, `panels.js`), plus edits to `index.html`, `styles.css`, `script.js` and the test suite. `export.js` is unchanged. Nothing was deleted.
8. **Is anything risky still open?** Only low items: clickjacking protection needs a hosting header (SEC-07), and three.js 0.160.0 is from late 2023 and has not been scanned for known issues.
9. **What next?** §11, in order.
