// Headless test runner: serves the site, opens it in Chrome (or Edge) without a
// window, runs tests/regression.js at a desktop and a phone size, and exits with
// code 1 if any check fails or the page throws.
//
//   npm test                     both sizes
//   npm run test:desktop         1366×768 only
//   npm run test:phone           390×844 only
//   npm run serve                just serve the site at http://localhost:5173
//
// Options: --only desktop|phone   --headed (show the browser)   --port N
// Env: BROWSER=chrome|msedge (default: try chrome, then msedge)
/* global document, window -- only used inside page.evaluate() callbacks, which run in the browser */
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };

// ---------- static server (no dependencies) ----------
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
};
function serve(port) {
  const server = http.createServer(async (req, res) => {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (path.endsWith('/')) path += 'index.html';
      const file = normalize(join(ROOT, path));
      // stay inside the project, and never serve dependencies or git data
      if (!file.startsWith(ROOT + sep) || /[\\/](node_modules|\.git)([\\/]|$)/.test(file.slice(ROOT.length))) throw 404;
      if (!(await stat(file)).isFile()) throw 404;
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('not found');
    }
  });
  return new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', () => ok(server)));
}

if (opt('serve')) {
  const server = await serve(+opt('port') || 5173);
  console.log(`Serving ${ROOT} at http://localhost:${server.address().port} (Ctrl+C to stop)`);
} else {
  process.exitCode = await runTests();
}

async function runTests() {
  let chromium;
  try { ({ chromium } = await import('playwright-core')); }
  catch { console.error('playwright-core is missing: run `npm install` first.'); return 2; }

  const server = await serve(+opt('port') || 0);
  const base = `http://127.0.0.1:${server.address().port}/`;
  const launchOpts = {
    headless: !opt('headed'),
    // software WebGL, so the 3D view also works on machines without a GPU (CI)
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  };
  let browser, lastErr;
  for (const channel of process.env.BROWSER ? [process.env.BROWSER] : ['chrome', 'msedge']) {
    try { browser = await chromium.launch({ ...launchOpts, channel }); console.log(`Browser: ${channel} ${browser.version()}`); break; }
    catch (e) { lastErr = e; }
  }
  if (!browser) {
    server.close();
    console.error('Could not start Chrome or Edge. Install one, or set BROWSER=chrome|msedge.\n' + lastErr?.message);
    return 2;
  }

  const sizes = [
    { name: 'desktop', viewport: { width: 1366, height: 768 } },
    { name: 'phone', viewport: { width: 390, height: 844 }, hasTouch: true },
  ].filter(s => !opt('only') || s.name === opt('only'));

  let failed = 0;
  for (const size of sizes) {
    const ctx = await browser.newContext({ viewport: size.viewport, hasTouch: !!size.hasTouch, acceptDownloads: false });
    const page = await ctx.newPage();
    const problems = [];
    page.on('pageerror', e => problems.push('page error: ' + e.message));
    // HTTP errors are reported with their address below, so skip the browser's address-less copy
    page.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) problems.push('console error: ' + m.text()); });
    page.on('response', r => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
    page.on('requestfailed', r => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));

    const t0 = Date.now();
    await page.goto(base, { waitUntil: 'networkidle' });
    // the 3D view is ready once the first letter has been built (dimensions shown)
    await page.waitForFunction(() => /\d/.test(document.querySelector('#dims')?.textContent ?? ''), null, { timeout: 30000 });
    const webgl = await page.evaluate(() => document.querySelector('#vfallback')?.hidden !== false);
    await page.addScriptTag({ url: 'tests/regression.js' });
    const results = await page.evaluate(() => window.runSuite(), null);
    const secs = ((Date.now() - t0) / 1000).toFixed(0);

    const count = s => results.filter(r => r.status === s).length;
    console.log(`\n== ${size.name} ${size.viewport.width}×${size.viewport.height}  (${secs} s, WebGL ${webgl ? 'on' : 'OFF'})`);
    for (const r of results.filter(r => r.status === 'FAIL')) console.log(`  FAIL ${r.id} ${r.name}\n       ${r.detail}`);
    console.log(`  ${count('PASS')} pass, ${count('FAIL')} fail, ${count('N/A')} not applicable`);
    if (!webgl) { console.log('  FAIL: WebGL unavailable, so the 3D and export checks could not run'); failed++; }
    for (const p of problems) console.log('  ' + p);
    failed += count('FAIL') + problems.length;
    await ctx.close();
  }
  await browser.close();
  server.close();
  console.log(failed ? `\n${failed} problem(s).` : '\nAll checks passed.');
  return failed ? 1 : 0;
}
