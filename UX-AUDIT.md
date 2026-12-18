# UX, QA & Release-Readiness Audit — 3D Designer prototype

Date: 2026-12-17 (round 3 added the print-file download) · Build under test: `index.html`, `styles.css`, `script.js`, `export.js` in this folder · Environment: local static server (`python -m http.server 5173`).

> **Evidence key** — **EXEC** = executed in a browser with recorded result · **AUTO** = executed by the automated suite `tests/regression.js` · **CODE** = code inspection only · **SIM** = simulated persona judgement (not real user research) · **NOT TESTED** = designed but not run.
> No real people took part. Persona findings below are hypotheses, not measured user behaviour.

---

## A. Executive summary

**What the application is.** A single-page, front-end-only prototype of a 3D-print personalisation tool (Arabic, RTL): a model library (right rail), a settings panel with 7 tabs, and a Three.js 3D preview. There is **no backend, no accounts, no API, no database, and no file export**. Many controls are visual placeholders by design.

**Overall.** The *interface* is now in good shape: after two rounds of fixes, all 30 automated checks pass at all 7 screen sizes tested (the 5 mobile-only checks are N/A on desktop, and 1 desktop-only check is N/A on mobile), up from 8–10 passing before fixes. The *product* is not releasable: the main job a user comes for — downloading a print file — does not exist, and neither does sign-in.

**Highest-risk findings (all fixed unless marked):**
1. On mobile, tapping «النماذج» opened the models sheet but a second tap did not close it (the issue you reported). Fixed.
2. The «الحرف» (letter) field had no effect on the 3D model — a control that silently lies. Fixed: the model now rebuilds from a real font, with validation.
3. The download button and 16 other buttons did nothing when pressed. **Partly fixed:** they now say so via a status message; the features themselves remain unbuilt (**open, release-blocking**).
4. Phone landscape (844×390) received the cramped three-column desktop layout. Fixed.
5. No visible keyboard focus, tabs without ARIA roles, unlabeled controls, an inaccessible 3D canvas. Fixed.

**Round 3 — download built.** The download button now produces a real print file: a multi-colour **3MF** (letter body, dots, name — 3 parts in millimetres), plus **STL** (one piece) and a **ZIP with one STL per colour**. Files were loaded back with Three.js's 3MF/STL readers: every part is watertight (0 open edges, 0 non-manifold edges), and sizes match the sliders (see §14). **Not verified in a real slicer** (Bambu Studio, PrusaSlicer, Cura were not available).

**Release decision: NOT READY FOR RELEASE** as a public product (see §12). As a front-end design prototype for internal review, it is **ready with minor improvements**.

**Main limitations of this evaluation:** one browser engine (Chromium 156, the desktop app's built-in browser); viewports emulated, not real devices; no screen reader available; no network throttling tool (only total CDN failure was tested); every account/permission/data/concurrency category is not applicable because no backend exists.

---

## 1. Application inspection (Round 1)

| Item | Finding (CODE) |
|---|---|
| Architecture | Static HTML + CSS + one ES module. No build step, no framework. |
| Dependencies | Three.js 0.160 (+ OrbitControls, FontLoader) and Helvetiker Bold font from unpkg.com; Tajawal from Google Fonts. |
| Data | `MODELS` array hard-coded in `script.js` (18 placeholder models). No persistence. |
| Roles / permissions | None. No authentication. |
| Existing tests | None before this audit. Added `tests/regression.js`. |
| Design system | CSS custom properties on `:root` (colours, radii, sizes); reused button/pill/card classes. |
| Breakpoints | `≤1100px` narrower columns; `≤800px` **or height ≤520px** mobile layout (height rule added in this audit); container query `≤660px` hides the inset preview. |

## 2. Expert team — summary positions

| Expert | Key position | Conflict / resolution |
|---|---|---|
| UX Research | Letter field that does nothing breaks trust; the empty search result looked like a bug. | — |
| UI Design | The look matched the reference well; the «اختبار الوقوف» button failed contrast. Darken it slightly rather than recolour it. | Accepted: `#2e8c7a → #267a6a`, visually near-identical. |
| Usability Testing | The mobile sheet had no close path except picking a model or tapping «الأدوات». | — |
| Accessibility | Focus invisible; tabs not exposed; canvas unreachable by keyboard. | — |
| Product Manager | Download/sign-in absent = no product. Do not fake them. | **Conflict with QA**, who wanted buttons disabled. Resolved: keep them enabled and show an honest "not yet available" message, so the prototype still demonstrates the flow. |
| QA Automation | Built a 30-check suite, re-runnable in any browser console. | — |
| Mobile | Landscape phone was broken; the bottom bar must not cover the last field (verified OK). | — |
| Behavioural Psychology (SIM) | Silent buttons teach users that nothing works and push them to abandon. | Drove the status-message fix. |
| UX Writing | Error messages must say what *is* allowed, not just "invalid". | All new messages state the allowed input and give an example. |
| Release Manager | Interface checks pass, but the core workflow does not exist → not releasable. | §12. |

## 3. Personas (SIM)

| ID | Persona | Tech / domain | Device & context | Main goal | Likely friction (before fixes) | Scenarios |
|---|---|---|---|---|---|---|
| P01 | Beginner | Low / none | Phone 390×844 | Make a name keychain | Typing an Arabic letter in «الحرف» → nothing happens | F11–F13, M01 |
| P02 | Elderly | Low / low; needs larger text | Laptop 1366×768, zoomed | Read options, choose a model | 11–13 px secondary text; no explanation of the letter rule | A05, F12 |
| P03 | Busy professional | Medium | Desktop 1920 | Download a file in under a minute | Download does nothing, with no message | F15 |
| P04 | Experienced maker | High / high | Desktop | Tune depth/width, inspect the model | Slider thickness had no effect | F10, E05 |
| P05 | First-time visitor | Medium / none | Tablet 768×1024 | Understand what the site does | Unclear which controls are real | F15, F01 |
| P06 | Impatient | Medium | Phone | Find a model fast via search | "لوحه" (common spelling) returned nothing, with no message | F06, F08 |
| P07 | Error-prone | Low | Phone 360×800 | Type a name | Empty letter / overly long name unhandled | F13, F14 |
| P08 | Mobile-first | Medium | Phone, both orientations | Browse models in landscape | Landscape layout broken; sheet won't close | M01–M04, landscape run |
| P09 | Keyboard / AT user | High / medium | Desktop, keyboard only | Change tab, rotate model | No focus ring, no tab roles, canvas unreachable | A02, A04, A07, E03–E05 |
| P10 | Analytical | High | Desktop | Check dimensions and versions | Dimensions are static placeholder text | CODE only |
| P11 | Sceptical | Medium | Laptop | Confirm an action worked | Favourites had no state announced; buttons silent | F03, F15 |
| P12 | Power user | High | Desktop | Filter favourites, use shortcuts | The ★ favourites filter button did nothing | F03, favourites filter |
| P13 | Bilingual (added) | Medium | Phone | Mixed Arabic/Latin input | Latin ranges rendered reversed in the RTL hint | E06 |

## 4. Environments actually tested

| Dimension | Tested | Not tested (reason) |
|---|---|---|
| Viewports (emulated) | 1920×1080, 1366×768, 1101×800 (breakpoint edge), 768×1024, 390×844, 360×800, 844×390 landscape | Real phones/tablets (none available) |
| Browsers | Chromium 156.0.8078.129 (desktop app's built-in browser) | Chrome-branded, Edge, Firefox, Safari — **NOT TESTED** |
| Network | Normal; 3D library unreachable (simulated with a temporary page whose import URL 404s) | Slow / throttled / intermittent — no throttling tool available, **NOT TESTED** |
| Accounts, permissions, sessions | — | **N/A**: no authentication exists |
| Screen reader | — | **NOT TESTED** (no screen reader available); roles/names verified via DOM (AUTO) |

## 5. Feature inventory (complete)

| # | Area | Element | State after audit |
|---|---|---|---|
| 1 | Top nav | Site name | Placeholder |
| 2 | Top nav | «النماذج» | Desktop: focuses search. Mobile: opens/closes models sheet |
| 3 | Top nav | «الأدوات» | Mobile: closes sheet. Desktop: "not available" message |
| 4 | Top nav | Settings icon, account icon, «تسجيل الدخول» | Placeholder + message |
| 5 | Rail | Search | Working; Arabic-normalised; empty state |
| 6 | Rail | ★ favourites-only filter | **Implemented** in this audit |
| 7 | Rail | ⤢ expand | Placeholder + message |
| 8 | Rail | 18 model cards: select, ☆ favourite | Working (selection is visual only; it does not change the 3D model) |
| 9 | Rail | «ملاحظات الإصدار», «الإحصائيات والأبعاد» disclosures, «الإصدار السابق» | Static text; button is a placeholder + message |
| 10 | Rail | Download (3MF), «صيغ أخرى»: STL, ZIP per colour | **Working** (round 3); on mobile the other formats are inside the models sheet |
| 11 | Panel | 7 tabs | Working, ARIA tabs pattern + arrow keys |
| 12 | Tab النص | Letter, letter font, name, name font, name thickness | Letter, name and thickness drive the 3D view; font selects are inert |
| 13 | Tab الشكل والمقاس | Width, depth sliders | Working |
| 14 | Tab الألوان | 6 swatches | Working |
| 15 | Tabs قوالب / الحفر / الزخرفة / الطباعة | Templates (4) and placeholder text | Templates: placeholder + message |
| 16 | Stage | 3D view: drag/zoom, keyboard arrows/+/- | Working |
| 17 | Stage | EN, ملاءمة, عرض بعد التركيب, اختبار الوقوف, 2 printer selects | ملاءمة works; others placeholder + message; selects inert |
| 18 | Stage | Inset rotating preview, view cube, hint | Decorative (cube not interactive) |
| 19 | Stage | «تصميم جديد», «قائمة أسماء» | Placeholder + message |
| 20 | System | 3D-load failure fallback, status messages, Escape to close sheet | Added in this audit |

Not present (so not testable): registration, login, password reset, saving designs, export, payments, APIs, webhooks, database, roles, scheduled jobs.

## 6. Scenario library and execution

### 6.1 Automated suite — `tests/regression.js` (AUTO)

Run it headless with `npm install` (once) then `npm test` (see `tests/run.mjs`), or on the page from the browser console: `await import('/tests/regression.js'); await runSuite()`.

| ID | Pri | Scenario | Baseline (360×800) | Final |
|---|---|---|---|---|
| F01 | P1 | Each tab shows only its panel; `aria-selected` set | FAIL | PASS |
| F02 | P1 | Selecting a model leaves exactly one selected | PASS | PASS |
| F03 | P2 | Favourite toggles, exposes `aria-pressed` | FAIL | PASS |
| F04 | P2 | Favourite buttons have unique names | FAIL | PASS |
| F05 | P1 | Search filters to matching models | PASS | PASS |
| F06 | P1 | No-match search shows a helpful message | FAIL | PASS |
| F07 | P2 | Leading/trailing spaces ignored | PASS | PASS |
| F08 | P2 | Arabic variants match (ه/ة, ا/أ) | FAIL | PASS |
| F09 | P2 | Clearing search restores the list | PASS | PASS |
| F10 | P2 | Slider readout tracks value | PASS | PASS |
| F11 | P1 | Changing the letter updates the 3D model | FAIL | PASS |
| F12 | P1 | Unsupported letter (ع) → clear message | FAIL | PASS |
| F13 | P1 | Empty letter → clear message | FAIL | PASS |
| F14 | P3 | Name has a length limit | FAIL | PASS |
| F15 | P1 | Unbuilt actions give feedback | FAIL | PASS (message only) |
| A01 | P1 | All buttons have accessible names | PASS | PASS |
| A02 | P1 | Tabs expose `tablist`/`tab` roles | FAIL | PASS |
| A03 | P1 | All inputs/selects labelled | FAIL | PASS |
| A04 | P1 | `:focus-visible` style exists | FAIL | PASS (+ EXEC E04) |
| A05 | P2 | Text contrast ≥ 4.5:1 | FAIL (4.08) | PASS |
| A06 | P2 | Targets ≥ 24×24 px (WCAG 2.5.8) | PASS | PASS |
| A07 | P1 | 3D view focusable + described | FAIL | PASS |
| A08 | P3 | Swatches expose state | FAIL | PASS |
| R01 | P2 | No horizontal page scroll | PASS | PASS |
| R02 | P2 | Toolbar doesn't overlap inset (desktop) | N/A; FAIL at 1101 | PASS |
| M01 | P1 | «النماذج» opens **and closes** sheet | FAIL | PASS |
| M02 | P2 | Escape closes sheet | FAIL | PASS |
| M03 | P2 | Choosing a model closes sheet | PASS | PASS |
| M04 | P2 | Nav highlight matches sheet state | FAIL | PASS |
| M05 | P2 | Bottom bar doesn't hide last field | PASS | PASS |

### 6.2 Results per viewport (AUTO)

| Viewport | Baseline pass / applicable | Final pass / applicable |
|---|---|---|
| 1920×1080 | 9 / 25 | 25 / 25 |
| 1366×768 | 9 / 25 | 25 / 25 ¹ |
| 1101×800 | 8 / 25 | 25 / 25 |
| 768×1024 | 10 / 29 | 29 / 29 |
| 390×844 | not run ² | 29 / 29 |
| 360×800 | 10 / 29 | 29 / 29 ¹ |
| 844×390 (landscape) | layout broken (screenshot) ² | 29 / 29 |

¹ Final run made after the last edits (focus-outline CSS and the hint's RTL markup). The other final runs came just before those two edits, which touch no logic.
² The baseline suite was not run at this size; 360×800 stands in for small phones.

### 6.3 Manual browser scenarios (EXEC)

| ID | Scenario | Result |
|---|---|---|
| E01 | 390×844: real tap «النماذج» → sheet opens, focus moves to search; tap again → closes, `aria-expanded=false`, «الأدوات» highlighted | PASS (screenshots) |
| E02 | 3D library unreachable (temporary page with a 404 import URL) | PASS: message «تعذّر تحميل المعاينة…» + retry button; letter validation still works |
| E03 | Keyboard: focus «النص» tab, press ← | PASS: «الشكل والمقاس» focused, selected and shown |
| E04 | Keyboard: Tab into the sliders | **FAIL** (outline `none`, overridden by an old rule) → fixed → PASS (`solid 2px`) |
| E05 | Keyboard: focus 3D view, ← ×6 | PASS: model rotates (before/after screenshots) |
| E06 | Visual check of the letter hint in RTL | **FAIL** ("A–Z، 0–9" displayed reversed) → fixed with `<bdi dir="ltr">` (CODE; not re-screenshotted) |
| E07 | Visual check of all 7 viewports | PASS after fixes; before: landscape broken, 1101 inset overlap, model cropped/fogged |

### 6.4 Designed but NOT TESTED / N/A

| Category | Status | Reason |
|---|---|---|
| B. Validation: email, phone, dates, files, currency | N/A | No such fields |
| C. Double submit, refresh mid-save, multi-tab | N/A | Nothing is submitted or saved |
| D. Interruption during submission | N/A | No submissions; CDN failure covered by E02 |
| E. Roles / permissions / IDOR | N/A | No auth or server |
| F. Database, pagination, imports | N/A | Static array |
| G. Concurrency | N/A | Single-user, client-only |
| H. Export correctness | N/A | Export not built |
| J. XSS | CODE only | Model names come from a constant via `innerHTML` (safe while constant — **escape them if they ever come from users or a server**); name text is drawn on a canvas; search and messages use `textContent`. Payloads were not executed. |
| K. Integration failures | Partially | Only "3D library unreachable" executed; slow/timeouts NOT TESTED |
| L. English UI / language switch | N/A | «EN» is a placeholder |
| Browser zoom 200%, Firefox/Safari/Edge, screen reader | NOT TESTED | Tools unavailable |

### 6.5 Coverage (defined)

- **Automated checks:** 30 designed, 30 executed. Pass rate among applicable checks = 100% final (denominator: 25 on desktop, 29 on mobile).
- **Manual scenarios:** 7 designed, 7 executed; 2 failed and were fixed (E06's fix is verified by code only).
- **Feature coverage:** features with at least one executed test ÷ interactive features in §5 = 17 / 20 = **85%**. Untested: #9 disclosure text content, #18 view cube (decorative), #10 "other formats" items (placeholders; the shared message mechanism is tested via F15).
- **Role coverage:** N/A (0 roles). **Browser coverage:** 1 of 4 requested engines.

## 7. Decision trees

```mermaid
flowchart TD
  A[User edits «الحرف»] --> B{Trimmed value empty?}
  B -- yes --> E1[Show: اكتب حرفًا واحدًا… / aria-invalid=true / keep previous model]
  B -- no --> C{Matches A–Z, a–z, 0–9?}
  C -- no --> E2[Show: «X» غير مدعوم… / keep previous model]
  C -- yes --> D{Font loaded?}
  D -- yes --> F[Rebuild model with glyph, update canvas description]
  D -- no / failed --> G[Built-in A shape + message «تعذّر تحميل خط الحروف»]
```

```mermaid
flowchart TD
  T[Tap «النماذج»] --> M{Mobile layout? width ≤800 or height ≤520}
  M -- no --> S[Focus search]
  M -- yes --> O{Sheet open?}
  O -- no --> OP[Open sheet, aria-expanded=true, focus search]
  O -- yes --> CL[Close sheet, highlight «الأدوات»]
  OP --> X{Next action}
  X -- pick model --> CL
  X -- Escape --> CL2[Close + return focus to «النماذج»]
  X -- tap «الأدوات» --> CL
  X -- tap «النماذج» --> CL
```

## 8. Issues register

| ID | Page / area | Description | Personas | Severity | Status |
|---|---|---|---|---|---|
| D01 | Mobile nav | «النماذج» couldn't close the sheet; highlight wrong while closed | P01, P08 | High | Fixed, retested (M01, M04, E01) |
| D02 | Panel › النص | Letter field had no effect on the model | P01, P04, P07 | High | Fixed (F11) |
| D03 | Panel › النص | No validation for empty or unsupported letter | P01, P07 | Medium | Fixed (F12, F13) |
| D04 | Whole app | 17 buttons did nothing silently, including download | P03, P05, P11 | High | **Mitigated** (F15); features still missing |
| D05 | Rail search | No empty state | P06 | Medium | Fixed (F06) |
| D06 | Rail search | Arabic spelling variants didn't match | P06, P13 | Medium | Fixed (F08) |
| D07 | Rail | Favourites: no state, duplicate names; ★ filter inert | P11, P12 | Medium | Fixed (F03, F04) + filter built |
| D08 | Panel tabs | No tab roles, no arrow keys | P09 | Medium | Fixed (F01, A02, E03) |
| D09 | Search, printer selects | Unlabelled controls | P09 | Medium | Fixed (A03) |
| D10 | Global | No visible focus; old rule removed outlines | P09 | High | Fixed (A04, E04) |
| D11 | Stage toolbar | «اختبار الوقوف» contrast 4.08:1 | P02 | Low | Fixed (A05) |
| D12 | Stage | 3D view unreachable by keyboard, no text alternative | P09 | Medium | Fixed (A07, E05) |
| D13 | Panel › الألوان | Swatch state not exposed | P09 | Low | Fixed (A08) |
| D14 | Stage, 1101px | Inset preview overlapped wrapped toolbar | P05 | Medium | Fixed (R02) |
| D15 | Landscape phone | Desktop three-column layout at 844×390 | P08 | High | Fixed (E07, suite 29/29) |
| D16 | Stage, narrow | Model cropped, then too far/fogged | P05, P08 | Medium | Fixed (aspect-aware framing) |
| D17 | Stage | 3D load failure left a blank area | All | Medium | Fixed (E02) |
| D18 | Mobile sheet | Escape didn't close it | P09 | Low | Fixed (M02) |
| D19 | Panel › النص | Name unlimited; long names overflowed | P07 | Low | Fixed (maxlength 30 + auto-shrink) |
| D20 | Panel › النص | Thickness slider had no effect | P04 | Low | Fixed (stroke width) |
| D21 | Panel › النص | Latin ranges reversed in RTL hint | P13 | Low | Fixed (CODE) |
| D22 | Stage | Inset auto-rotates regardless of reduced-motion | P02 | Low | Fixed (CODE; preference not emulated) |
| O01 | Product | ~~Download, export formats~~ (built in round 3); sign-in, templates, language switch, «تصميم جديد», «قائمة أسماء» not built | All | High | Partly fixed — download done; the rest needs product/back-end decisions |
| O08 | Export | Files not opened in a real slicer; colour→filament mapping in Bambu/Prusa unverified | P03, P04 | High | Open — open the 3MF in your slicer once |
| O09 | Export | Name is a pixel-based solid (0.32 mm steps at default size): smooth to the eye at FDM scale but not true curves | P04 | Low | Open — an Arabic vector 3D font would remove it |
| O02 | Panel | Font selects, printer selects, engrave/decoration/print tabs inert, with no message | P04, P05 | Medium | Open |
| O03 | Stage | Letter supported Latin and digits only; no Arabic letters | P01, P13 | Medium | **Fixed in round 4** (§15) |
| O04 | Rail | Selecting a model doesn't change the 3D model | P05 | Medium | Open (needs real model data) |
| O05 | Mobile sheet | Focus not trapped inside the open sheet | P09 | Low | Open |
| O06 | Rail | Favourites lost on reload | P12 | Low | Open (localStorage would fix it) |
| O07 | Delivery | Runtime depends on unpkg and Google Fonts CDNs | All | Medium | Open — self-host for production |

## 9. Changes implemented (before → after)

| Fix | Before | Root cause | After | Evidence |
|---|---|---|---|---|
| D01 sheet toggle | `classList.toggle('sheet', tn==='models')` always forced the sheet open | Toggle tied to *which* button, not current state | `setSheet(!open)`; nav highlight and `aria-expanded` follow state; Escape closes | M01–M04, E01 |
| D02/D03 letter | Hard-coded "A" geometry; input not wired | Prototype shortcut | Helvetiker glyph → extruded mesh, outline and dots; validation with `aria-invalid` and `role=alert` | F11–F13 |
| D04 silent buttons | No response | Placeholders | `data-todo` → status message (`role=status`, `aria-live`) | F15 |
| D05/D06 search | Substring match; nothing shown on zero results | No normalisation, no empty state | Strips diacritics, unifies ا/أ/إ/آ, ه/ة, ي/ى; actionable empty message; favourites filter | F05–F09 |
| D08 tabs | Plain buttons | Missing ARIA pattern | `tablist`/`tab`/`tabpanel`, roving tabindex, ←/→/Home/End (RTL-aware) | F01, A02, E03 |
| D10 focus | `outline: none` on focus | Over-broad reset | Global `:focus-visible` 2px accent outline | A04, E04 |
| D12 canvas | Not focusable | — | `tabindex=0`, `role=img`, live description, arrow/+/- orbit | A07, E05 |
| D14–D16 layout | Overlaps and broken landscape | Viewport-only queries | `(max-height:520px)` → mobile layout; stage container query; aspect-aware camera | R02, E07 |
| D17 fallback | Blank area | No error path | Visible message + retry button | E02 |

## 10. Regression results

After every fix batch the full suite was re-run at all 7 viewports (§6.2): **no regressions**. One regression in the *test harness* was found and fixed: the suite's mobile check didn't match the new landscape rule, which produced 5 false failures at 844×390; the suite was updated and re-run, and all checks passed.

## 11. Scorecard (method: % of applicable automated checks passing in each area, baseline at 360×800 → final)

| Area | Checks | Baseline | Final |
|---|---|---|---|
| Navigation | F01, F02, M01–M04 | 2/6 | 6/6 |
| Search | F05–F09 | 3/5 | 5/5 |
| Forms | F10–F14 | 1/5 | 5/5 |
| Feedback & errors | F06, F12, F13, F15 | 0/4 | 4/4 |
| Accessibility | A01–A08 | 2/8 | 8/8 |
| Mobile / responsive | R01, M05 (+ R02 desktop, landscape E07) | 2/2 (R02 and landscape failed) | all pass |
| User confidence | — | not scored: needs real users | — |

A composite 0–100 usability score is **not given**: there are no measured task times, completion rates or real participants to base it on.

## 12. Release gate

**Decision: NOT READY FOR RELEASE** (as a public product).

Blocking:
- **O08** — the download now works and the files pass geometric checks, but nobody has opened one in a slicer and printed it. One real slicer + print test is needed before public release.
- **O01 (rest)** — sign-in and the other placeholder features don't exist (release-blocking only if they are part of the launch scope).
- Firefox, Safari and Edge are untested; no screen-reader pass; no real-device pass.

**As an internal design prototype: READY WITH MINOR IMPROVEMENTS.** All P0/P1 interface checks pass at every tested size, no data can be lost (none is stored), and the remaining interface issues (O02, O05, O06) are low or medium risk.

## 13. Recommended next steps (in order)

1. Open a downloaded 3MF in your slicer, check the three colours map to filaments, and do one test print (O08).
2. Wire model selection to real model definitions (O04) and the font selects to real typefaces, including an Arabic 3D font (O03).
3. Self-host Three.js, the font JSON and Tajawal (O07).
4. Run the suite in Firefox and Safari; do a VoiceOver/NVDA pass; test on a real phone.
5. Trap focus in the mobile sheet (O05); keep favourites in localStorage (O06).

## 14. Round 3 — print-file download

**What was built** (`export.js`, wiring in `script.js`):
- **3MF (main button):** one zip package, units in mm. Three objects with colours from 3MF base materials: letter body (the chosen swatch colour), dots (#E0D25A), name (#FFFFFF). The body and dots are grouped as one object, so they stay aligned in the slicer; the name is a second object placed 8 mm below the letter, lying flat.
- **STL — one piece** and **ZIP — one STL per colour** (`1-body.stl`, `2-dots.stl`, `3-name.stl`), in «صيغ أخرى».
- The **width slider is now the real letter width in mm**, the depth slider is the real thickness, and «سمك خط الاسم» adds that many mm around the name's letters. The «الإحصائيات والأبعاد» box shows live dimensions.
- The Arabic name is drawn with the page font (so letters join), then turned into a closed 3 mm solid.
- Busy state while preparing (buttons disabled, `aria-busy`), a confirmation with the file name and size, a clear error message on failure, and double clicks ignored. An invalid letter blocks the download, opens the «النص» tab and focuses the field. An empty name exports the letter only and says so.

**Verification (EXEC, Chromium 156, default design A + «اسم تجريبي», 120 mm × 20 mm):**

| Check | Result |
|---|---|
| 3MF re-loaded with Three.js `ThreeMFLoader` | 3 meshes; 3 colours `#1B2A41FF`, `#E0D25AFF`, `#FFFFFFFF`; 2 build items, 2 components |
| Body | 120.0 × 125.8 × 20.0 mm, 44 triangles, **0 open / 0 non-manifold edges** |
| Dots | 116.8 × 122.0 × 1.6 mm, start at z = 20 mm (on the top face), 12,384 triangles, **0 / 0** |
| Name | 112.2 × 24.8 × 3.0 mm, 41,512 triangles, **0 / 0** |
| Top view of the exported geometry | Name reads correctly (not mirrored), Arabic letters joined, centred under the letter (screenshot) |
| STL re-loaded with `STLLoader` | 53,940 triangles, 120 × 158.6 × 21.6 mm overall, bottom at z = 0 |
| File sizes / time | 3MF 405 KB, STL 2.6 MB, ZIP 0.4 MB; 3MF prepared in ~0.3 s |

**New automated tests (AUTO)** — added to `tests/regression.js`; downloads are intercepted, so running the suite saves nothing:

| ID | Scenario | Result |
|---|---|---|
| X01 | 3MF has 3 coloured parts; body width = width slider, thickness = depth slider; dots start on the top face; name 3 mm | PASS |
| X02 | Busy state appears, then a confirmation with the file name | PASS |
| X03 | Letter B, 60 mm, 8 mm, red swatch → file matches (60 × … × 8 mm, `#C8102EFF`, «-B-» in the file name) | PASS |
| X04 | Empty name → letter-only file (2 parts) and a message saying so | PASS |
| X05 | Invalid letter «ع» → no file, guidance message, focus on «الحرف» | PASS |
| X06 | Double click → exactly one file | PASS |
| X07 | STL parses; ZIP holds 3 STLs | PASS |

Full suite after round 3 (37 checks): **1920×1080 32/32, 1366×768 32/32, 390×844 36/36, 844×390 36/36** (5 mobile-only checks are N/A on desktop, and 1 desktop-only check is N/A on mobile). 768×1024, 1101×800 and 360×800 were **not re-run** in round 3. F15 now uses «تصميم جديد» instead of the download button, which is no longer a placeholder.

**Not verified:** opening the files in Bambu Studio / PrusaSlicer / Cura; whether each slicer maps the 3MF colours to filaments automatically; an actual print.

## 15. Round 4 — Arabic letters for the 3D letter

**What changed** (`script.js`, `index.html`):
- «الحرف» accepts Arabic letters (ء–ي, including أ إ آ ى ة ئ ؤ) and Arabic-Indic digits (٠–٩), as well as A–Z and 0–9. Tashkeel is ignored (بَ → ب); tatweel and symbols are rejected with a message naming what is allowed.
- Arabic glyphs come from **Tajawal ExtraBold** (SIL Open Font License, the same family as the page), loaded from jsDelivr only the first time an Arabic letter is typed. The hint reads «جارٍ تحميل الخط العربي…» while it loads; if loading fails, a message asks the user to check the connection, and the previous letter stays. Latin letters keep Helvetiker Bold.
- **The size slider is now «الحجم (مم)» = the letter's longest side.** Width no longer works for Arabic: «ا» is about 8× taller than it is wide, so "width 120 mm" would have made it nearly a metre tall. The stats box still shows the real width × height × depth.
- **Mesh repair for Tajawal «ص ض ط ظ»:** their inner loop's bottom edge is exactly in line with an outline point. Three.js's triangulator bridges the hole along that line and drops the point from the top and bottom faces only, which left 6–8 open edges (T-junctions). Every hole is now pulled in by 1e-4 units (≈0.004 mm, invisible). A hole that truly touches the outline gets a ~0.1 mm wall. In-line and duplicate outline points are also removed.
- **Bug found by the tests and fixed:** a size/depth change made just before pressing download could export the previous geometry, because rebuilds wait for the next animation frame and browsers pause those in background tabs. The export now applies any pending rebuild first.

**Verification (EXEC, Chromium 156):**
- **69 exports checked**: 51 characters at 120 mm (28 Arabic letters, 8 hamza/alef forms, 10 Arabic-Indic digits, A B Q g 8), plus «ص ض ط ظ ه و ق A B» at 40 mm and 220 mm. Every letter body and dot mesh has **every edge shared by exactly two faces** (strict check, vertex merge 1e-9), and the longest side equals the slider value ±0.5 mm. Before the repair, «ص ض ط ظ» failed with 6–8 open edges.
- Top-view render of 36 exported letters: all glyph shapes correct, including dots (ب ت ث ج خ ...) and holes (ه ص ط ف ق و ة).
- Preview: «ه» and «ع» render with correct holes; the canvas description and the stats box update («الحرف: 67 × 120 × 20 مم» for ع).

**Tests:** F12 and X05 now use «@» as the unsupported character. Added **F16** (Arabic letter loads its font and updates the model), **F17** (tashkeel ignored) and **X08** (Arabic «ص» exports a watertight body at the chosen size). X01 and X03 now check the longest side. Full suite (40 checks): **1366×768 35/35, 390×844 39/39**. Other viewports not re-run in round 4.

**Still open:** ~~the letter-font select («خط الحرف») is still inert~~ (fixed in round 5, §16). Arabic letters use their isolated form only (correct for a single letter). Not verified in a slicer or printed (O08).

## 16. Round 5 — the «خط الحرف» (letter font) menu

**What changed** (`script.js`, `index.html`):
- The menu now has real values and changes the letter in the preview and in every download format:
  - «خط عريض» (bold): Helvetiker Bold for Latin and Tajawal ExtraBold for Arabic. This is the default, unchanged from before.
  - «خط مزخرف» (decorative): Rakkas Regular, one font for both scripts.
  - «خط رفيع» (thin): Tajawal Light, one font for both scripts.
- All three fonts are SIL Open Font License and come from jsDelivr (google/fonts). Each font downloads only when it is first needed (28–110 KB) and is then cached. Before choosing the fonts, I checked that both new ones contain every character the letter field accepts.
- Loading shows «جارٍ تحميل الخط…». If loading fails, a toast appears, the model stays as it was, and the menu returns to the font actually in use, so the menu and model never disagree. Choosing the font again retries the load.
- Missing glyphs are now checked against the font's glyph table. three.js silently draws "?" for a missing character, so a missing glyph would otherwise have exported as a question mark.
- **Dots:** a dot is placed only where the *whole* dot sits on the letter, not just its centre, so thin strokes never get dots hanging over the edge. If no dot fits (thin font at small sizes, e.g. «ا» at 40 mm), the file has no dots part rather than an empty object, which would make the 3MF invalid.

**Verification (EXEC, Chromium 156):**
- **156 exports checked:**
  - decorative and thin, 58 characters each at 120 mm;
  - 10 tricky characters (ا ص ط ه و ق ع A B 8) in each of the two new fonts at 40 mm and 220 mm;
  - bold re-checked on the same 10 characters.
- Every body and dots mesh has every edge shared by exactly two faces. The longest side equals the slider ±0.5 mm, and no file has an empty object. The thin font at 40 mm left no room for dots on ا ص و ق ع, and those files correctly omit the dots part.
- Preview: «ع» in decorative (76 × 120 mm) and thin (63 × 120 mm) renders correctly.
- Simulated network failure for Rakkas: the toast was shown, the model was unchanged and the menu went back to «خط عريض». The retry loaded the font.
- Tests added: **F18** (menu changes the shape and keeps the choice) and **X09** (each font exports a different, watertight letter). Full suite (42 checks): **1366×768 37/37, 390×844 41/41**. Other viewports not re-run.

**Notes / not verified:**
- Thin strokes are about 3 mm wide at 40 mm («ا» is 3 × 40 × 20 mm). That is printable but fragile; a minimum size per font could be added if prints break.
- Rakkas contours were checked for open edges only, not for self-overlap. Slicers usually merge overlaps, but this was not tested in a slicer.
- ~~The «خط الاسم» (name font) menu is still inert.~~ Fixed in round 6 (§17).

## 17. Round 6 — the «خط الاسم» (name font) menu

**What changed** (`script.js`, `index.html`, `export.js`):
- The menu now has four fonts, all SIL Open Font License. They change the name in the preview and in every download format:
  - «خط عريض»: Tajawal ExtraBold (default, unchanged).
  - «خط عريض جدًا»: Lalezar.
  - «خط مزخرف»: Rakkas.
  - «خط رقعة»: Aref Ruqaa Bold.
- The three new fonts load through the FontFace API from jsDelivr, only when first chosen. The name hint shows «جارٍ تحميل الخط…» while loading. If loading fails, a toast appears and the menu goes back to the font in use. Choosing it again retries.
- Before building the file, the export waits until the chosen font can draw the exact characters of the name. Without this, the browser silently draws missing glyphs in a fallback font, so the printed name could differ from the preview.
- **Pre-existing bug found and fixed (`export.js`):** the name mesh could have two pixels touching only at a corner. That makes four walls share one edge, which is not a valid solid. It occurred with every font, including the original Tajawal: 9 of 48 test exports, e.g. «شمس». The round-3 check had tested only one name, so it missed this. The mesh builder now fills one of the two empty pixels (≈0.3 mm) wherever this happens.

**Verification (EXEC, Chromium 156):**
- **48 exports:** 4 fonts × 6 names (Arabic, Latin, mixed, long, Arabic digits) × outline thickness 0.2 mm and 2 mm. Every name mesh has every edge shared by exactly two faces. Before the corner fix, 9 of the 48 failed.
- **Top-view render of the exported name «عائشة Sara»:** all four fonts are visibly different and correctly shaped.
- **Simulated download failure for Lalezar:** a toast appeared and the menu returned to «خط عريض». The retry loaded the font and the preview switched to Lalezar.
- **New test X10:** each name font exports a different, watertight name, and the menu keeps the choice.
- **Full suite (43 checks):** 1366×768 38/38 and 390×844 42/42. **F17 (tashkeel) failed once** on the first run, right after a fresh server start. It passed on the immediate re-run, on the phone run, and when run by hand. Cause not found, so it is recorded as flaky.

**Not verified:** Aref Ruqaa has fine strokes. The outline-thickness slider widens them, but they were not tested in a slicer or printed.

## 18. Round 7 — inert controls

All placeholder controls now work. The engineering audit, findings register and test results for this round are in `ENGINEERING-AUDIT.md`. Rows in §5, §6.4 and §8 above that call these controls "placeholder" describe the state before round 7.
