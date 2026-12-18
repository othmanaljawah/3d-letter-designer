# 3D letter-and-name designer

A static web page: pick a letter and a name, preview them in 3D, and download a print file (3MF, STL or a ZIP of STLs). Arabic and English. There is no build step and no server code.

## Run it

```
npm run serve
```
Then open http://localhost:5173. Any static file server works too. Opening `index.html` straight from disk does not, because browsers block ES modules from `file://`.

## Test it

```
npm install
npm run lint
npm test
```
`npm test` serves the site, opens it in headless Chrome (or Edge if Chrome is missing) at 1366×768 and 390×844, runs `tests/regression.js`, and exits with code 1 if any check fails. Use `npm run test:desktop` or `npm run test:phone` for one size, and add `-- --headed` to watch it. Downloads made by the tests are intercepted, so nothing is saved. `npm run lint` runs ESLint (`eslint.config.js`; `vendor/` is skipped). On GitHub, `.github/workflows/test.yml` runs lint and then the tests on every push and pull request.

## Publish

On a push to `main`, after lint and tests pass, `.github/workflows/test.yml` publishes the page files (not tests, docs or configs) to GitHub Pages. It is switched off until Pages is enabled for the repository (Settings → Pages → Source: GitHub Actions) and the Actions variable `DEPLOY_PAGES` is `true`. The site works from a sub-path such as `/3d-letter-designer/`.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `styles.css` | Page and styles |
| `script.js` | UI wiring, design state and undo, 3D preview, export |
| `kits.js` | The models with their own settings panel: each one's tabs and controls, and how it is built |
| `qr.js` | QR code encoder for the QR plaque, no outside library |
| `shapes.js` | 2D shape engine for those models: text, plate outlines and symbols drawn in mm, grown, shrunk, combined and rounded, then extruded into closed solids |
| `panels.js` | The five dialogs (settings, my designs, sign-in notice, name list, new design) |
| `i18n.js` | Arabic and English text |
| `data.js` | Models (33, matching the reference catalogue in `docs/MODEL-CATALOGUE.md`), the model fonts, colours, templates, printers, limits |
| `store.js` | Settings and saved designs in localStorage, validated on read |
| `export.js` | 3MF / STL / ZIP writers |
| `vendor/` | three.js 0.160.0 and the fonts, with their licences |
| `tests/` | `regression.js` (the checks) and `run.mjs` (headless runner and dev server) |

## Updating vendored files

Replace the file in `vendor/`, update `vendor/fonts/SOURCE-COMMIT.txt` or the version in this README, and run `npm test`. If you edit the import map in `index.html`, recompute its hash in the Content-Security-Policy (the comment there explains how), or three.js will not load.

See `ENGINEERING-AUDIT.md` for known issues and open decisions.
