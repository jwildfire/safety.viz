// The link-share picture (#459): the 1200×630 card a chat or a post shows for a
// link to the docs site, written to site/share.png, which the site build serves
// from the site root and every page's og:image names (scripts/site-lib.mjs,
// renderShareTags).
//
//   npm run site && npm run share-image
//
// It serves the built _site/ on 127.0.0.1, captures the Safety Histogram of
// albumin from its own live demo (the public example data the site ships, from
// the CDISC Pilot 01 study as pharmaverseadam publishes it), and lays it out
// beside the site's mark, its name and one sentence, in the site's own colours
// and typefaces as site/site.css names them. Every request to any other host is
// refused, so nothing is fetched from the network: where the stylesheet's web
// typefaces are not installed, the browser falls back to the system faces the
// same stylesheet lists. The PNG is committed; CI does not remake it, because
// typefaces differ from one machine to another.

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { LOGO_SVG } from './site-mark.mjs';
import { SHARE_IMAGE } from './site-lib.mjs';

const rootDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const siteDir = path.join(rootDir, '_site');
const out = path.join(rootDir, 'site', SHARE_IMAGE.file);
const { width, height } = SHARE_IMAGE;

// The chart the card shows, and the words beside it.
const DEMO = 'histogram/index.html';
// The demo opens on every measure as small charts; one measure drawn large,
// with its normal-range band, is what reads at thumbnail size.
const MEASURE = 'Albumin (g/L)';
const SENTENCE = 'Interactive clinical-safety charts, built on Chart.js.';
const ADDRESS = 'jwildfire.github.io/safety.viz';

if (!existsSync(path.join(siteDir, DEMO))) {
  console.error('✗ _site/ is not built: run `npm run site` first.');
  process.exit(1);
}

// The site's own design tokens, read from its stylesheet so the card follows it.
const css = readFileSync(path.join(rootDir, 'site', 'site.css'), 'utf8');
const token = (name) => {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`site/site.css names no --${name}`);
  return match[1].trim();
};
const paper = token('paper');
const ink = token('ink');
const muted = token('muted');
const rule = token('rule');
const band = token('accent-bright');
const serif = token('serif');
const sans = token('sans');
const mono = token('mono');

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.csv': 'text/csv',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.map': 'application/json'
};

const server = createServer(async (req, res) => {
  try {
    let file = path.join(siteDir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(siteDir)) throw new Error('outside the site');
    if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch {
    res.statusCode = 404;
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch();
try {
  // Nothing leaves this machine: only the local server answers.
  const local = (route) =>
    route.request().url().startsWith(origin) || route.request().url().startsWith('data:')
      ? route.continue()
      : route.abort();
  // The chart is captured at twice the size it is drawn on the card, so it
  // stays sharp; the card itself is drawn at its own size.
  const context = await browser.newContext({
    // This width draws the chart at about the shape of the card's chart panel.
    viewport: { width: 940, height: 900 },
    deviceScaleFactor: 2
  });
  await context.route('**/*', local);

  // 1. The chart, from the built site's own demo.
  const demo = await context.newPage();
  await demo.goto(`${origin}/${DEMO}`);
  await demo.locator('#container canvas:visible').first().waitFor({ state: 'visible' });
  await demo.locator('#container select').first().selectOption({ label: MEASURE });
  const canvas = demo.locator('#container canvas:visible').first();
  await canvas.waitFor({ state: 'visible' });
  // The chart animates in; let it settle before the capture.
  await demo.waitForTimeout(1500);
  const chart = await canvas.screenshot();
  await context.close();

  // 2. The card.
  const cardContext = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1
  });
  await cardContext.route('**/*', local);
  const card = await cardContext.newPage();
  await card.setContent(`<!doctype html>
<html><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; margin: 0; }
  html, body { width: ${width}px; height: ${height}px; overflow: hidden; }
  body { background: ${paper}; color: ${ink}; font-family: ${sans}; position: relative; }
  .band { position: absolute; top: 0; left: 0; right: 0; height: 10px; background: ${band}; }
  .left { position: absolute; left: 56px; top: 74px; bottom: 56px; width: 452px;
    display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 18px; }
  .brand svg { width: 96px; height: 96px; flex: none; }
  .name { font-family: ${serif}; font-size: 76px; line-height: 1; letter-spacing: -0.5px; }
  .sentence { margin-top: 40px; font-size: 36px; line-height: 1.3; color: ${ink}; }
  .address { margin-top: auto; font-family: ${mono}; font-size: 25px; color: ${muted}; }
  .chart { position: absolute; left: 540px; right: 56px; top: 74px; bottom: 56px;
    background: #ffffff; border: 2px solid ${rule}; border-radius: 22px;
    box-shadow: 0 6px 24px rgba(39, 24, 16, 0.08); padding: 18px; display: flex; }
  .chart img { width: 100%; height: 100%; object-fit: contain; object-position: left center; }
</style></head><body>
  <div class="band"></div>
  <div class="left">
    <div class="brand">${LOGO_SVG}<div class="name">safety.viz</div></div>
    <p class="sentence">${SENTENCE}</p>
    <p class="address">${ADDRESS}</p>
  </div>
  <div class="chart"><img alt="" src="data:image/png;base64,${chart.toString('base64')}"></div>
</body></html>`);
  await card.evaluate(() => document.fonts.ready);
  await card.locator('.chart img').evaluate((img) => img.decode());
  writeFileSync(out, await card.screenshot({ type: 'png' }));
  await cardContext.close();
} finally {
  await browser.close();
  server.close();
}

console.log(
  `✓ ${path.relative(rootDir, out)} — ${width}×${height}, ${Math.round(statSync(out).size / 1024)} KB`
);
