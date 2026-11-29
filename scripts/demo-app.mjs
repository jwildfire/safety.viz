// The demo app's directory (#150, #152, #214): the one recipe for everything
// the demo app's page needs beside it. `npm run demo` (scripts/demo.mjs) writes
// it to build/demo/. The site build wrote it to _site/demo/ too, until the app
// moved to study.viz and the site left pages there that send a reader on (#437):
//
//   index.html             the app's page (renderDemoAppPage, below)
//   safety.viz-app.js      the app bundle, with its source map
//   safety.viz-app.html    the single file, offered as a download
//   *.csv, renamed/, rbqm/ every demo study the app offers (#159, #233)
//   fonts/                 the app's typefaces and their licences (#165)
//   bio.viz.js             each further chart library's vendored bundle (#182)
//   statistics.R           the file R in the browser is given (#183)
//   gsm.viz.js             gsm.viz's vendored bundle, for the RBQM tab, and
//                          its licence (#232)
//   rbqm/pipeline.R,       what R is given to run the RBQM tab's metrics
//   rbqm/gsm.*/            (#235): the pipeline's R and gsm's own workflow
//                          files, each under the path R keeps it at
//   r-wasm/                the gsm packages built for R in the browser, as a
//                          package repository, and their record (#229)
//
// The app bundle and the single file are build products written here, not
// committed assets.

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { countWord, escapeHtml } from './site-lib.mjs';
import { LOGO_HREF } from './site-mark.mjs';
import { APP_BUNDLE, APP_HTML, buildApp } from './build-app.mjs';
import {
  APP_LIBRARIES,
  HOSTED_DESCRIPTION,
  HOSTED_PITCH,
  RBQM_CHARTS,
  chartLinks,
  chartTiers,
  inlineJson,
  librariesExpression,
  libraryManifest,
  libraryScript,
  rbqmTabExpression,
  servedBesideTheApp,
  withoutSourceMap
} from './app-libraries.mjs';
import { pipelineFiles } from './rbqm-lib.mjs';
import {
  builderFiles,
  builderSourceExpression,
  portfolioOptionsExpression
} from './builder-lib.mjs';
import { R_WASM_DIRECTORY, publishRWasm } from './r-wasm-lib.mjs';
import { DEMO_STUDIES } from '../src/app/studies.js';
import { SITE } from '../src/app/site.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The app's page, its typefaces and its links to the docs site were in
// scripts/site-lib.mjs until the docs site stopped building the app (#437);
// they are here, beside the one recipe that still writes the page, until the
// app leaves this repository.

/**
 * The demo app's typefaces (#165): the font files its page declares, served
 * from the site itself so the page asks no other host for anything. Each is
 * the Latin subset of one face, from an npm package that carries the family
 * under the SIL Open Font License; other scripts fall back to system fonts.
 *
 *   family   the name the app's stylesheet asks for (src/app/styles.js)
 *   weight   the weight the file covers; a range for a variable font
 *   file     the file's name, in the package's files/ and beside the app
 *   package  the devDependency the site build copies it from
 *
 * One file per face and no unicode-range: a face split into subsets fetches
 * each subset when a character in it first appears, which for a user's own
 * file and column names is after a file is chosen (APP-LOAD-014).
 */
export const DEMO_APP_FONTS = [
  {
    family: 'Instrument Sans',
    weight: '400 700',
    file: 'instrument-sans-latin-wght-normal.woff2',
    package: '@fontsource-variable/instrument-sans'
  },
  {
    family: 'Instrument Serif',
    weight: '400',
    file: 'instrument-serif-latin-400-normal.woff2',
    package: '@fontsource/instrument-serif'
  },
  ...['400', '500', '600'].map((weight) => ({
    family: 'IBM Plex Mono',
    weight,
    file: `ibm-plex-mono-latin-${weight}-normal.woff2`,
    package: '@fontsource/ibm-plex-mono'
  }))
];

/**
 * Where the demo app's page points the app's links to the docs site and the
 * Domains page when it is a page of that site (APP-PAGE-016).
 */
export const DEMO_APP_SITE_LINKS = Object.freeze({
  docs: '../index.html',
  domains: '../domains/index.html'
});

/** The directory beside the app's page that its font files are served from. */
const DEMO_APP_FONT_DIR = 'fonts';

/**
 * Copy the demo app's font files beside it, each family's licence with them.
 * @param {string} rootDir The repository root, whose node_modules holds the font packages.
 * @param {string} demoDir The app's directory in the site output.
 * @returns {string[]} Paths of the copied files: the fonts, then one licence per package.
 */
export function publishDemoAppFonts(rootDir, demoDir) {
  const fontDir = path.join(demoDir, DEMO_APP_FONT_DIR);
  mkdirSync(fontDir, { recursive: true });
  const packageDir = (name) => path.join(rootDir, 'node_modules', name);
  const copied = DEMO_APP_FONTS.map((font) => {
    const served = path.join(fontDir, font.file);
    copyFileSync(path.join(packageDir(font.package), 'files', font.file), served);
    return served;
  });
  for (const name of new Set(DEMO_APP_FONTS.map((font) => font.package))) {
    const served = path.join(fontDir, `LICENSE-${name.split('/').pop()}.txt`);
    copyFileSync(path.join(packageDir(name), 'LICENSE'), served);
    copied.push(served);
  }
  return copied;
}

/**
 * The demo app's page (#150, #152, obot.roadmap#352): a full-page web app with
 * its own header, so a standalone document and not a page in the docs shell.
 * The app bundle the site build writes beside it (scripts/build-app.mjs) draws
 * everything; this document loads it, the site's three type families and the
 * hex mark, and tells the app where the demo extracts and its links are.
 *
 * The typefaces are the site's own files (#165), fetched as the page opens:
 * each is preloaded, and every declared face is loaded at once rather than
 * when a weight is first used, so no request follows a user choosing a file.
 * @param {Object} options Page options.
 * @param {string} options.bundle File name of the app bundle beside the page.
 * @param {string} options.download File name of the single-file build beside the page.
 * @param {string} options.repoUrl The repository URL, for the app's source link.
 * @param {Array<{name: string, global: string, file: string}>} [options.libraries] Further chart libraries (#182): each bundle is loaded from beside the page after the app's and handed to the app when it mounts.
 * @param {string} [options.charts] What the app reviews a study in, for the page's description: its charts, counted.
 * @param {Object<string, {guide?: string, evidence?: string}>} [options.chartLinks] Each chart's own pages (#246), as scripts/app-libraries.mjs::chartLinks gives them: handed to the app for the footnote under each chart. Given none, the app is told of none.
 * @param {Object<string, {tier: string, note?: string}>} [options.tiers] Each chart's and each tab's rung of the status ladder (#272), as scripts/app-libraries.mjs::chartTiers gives them: handed to the app. Given none, the app is told of none.
 * @param {{docs?: ?string, domains?: ?string}} [options.links] Where the app's links to the docs site and the Domains page lead: by default into the site the page is part of. One given no address is left out, and the app's own default, the published site, stands (#214): the page `npm run demo` serves has no site beside it.
 * @returns {string} The complete HTML document.
 */
export function renderDemoAppPage({
  bundle,
  download,
  repoUrl,
  libraries = [],
  charts = 'thirteen clinical safety charts',
  links = {},
  chartLinks = {},
  tiers = {}
}) {
  const siteLinks = { ...DEMO_APP_SITE_LINKS, ...links };
  const js = (value) => `'${String(value).replace(/[\\']/g, '\\$&')}'`;
  const fontUrl = (font) => `./${DEMO_APP_FONT_DIR}/${font.file}`;
  const preloads = DEMO_APP_FONTS.map(
    (font) => `<link rel="preload" href="${fontUrl(font)}" as="font" type="font/woff2" crossorigin>`
  ).join('\n');
  const faces = DEMO_APP_FONTS.map(
    (font) =>
      `@font-face{font-family:"${font.family}";font-style:normal;font-weight:${font.weight};` +
      `font-display:swap;src:url(${fontUrl(font)}) format("woff2")}`
  ).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="The safety.viz demo app: load a study, check how its columns map, and review it in ${escapeHtml(charts)}. ${libraries.length ? HOSTED_DESCRIPTION : 'It runs in your browser; nothing is uploaded.'}">
<title>safety.viz demo</title>
<link rel="icon" href="${LOGO_HREF}">
${preloads}
<style>
${faces}
body{margin:0;background:#fafaf8}
</style>
<script>if (document.fonts) document.fonts.forEach(function (face) { face.load(); });</script>
</head>
<body>
<div id="app"></div>
<noscript>The safety.viz demo app needs JavaScript: it reads and draws your data in this browser.</noscript>
<script src="./${escapeHtml(bundle)}"></script>
${libraries.map((library) => `<script src="./${escapeHtml(library.file)}"></script>\n`).join('')}<script>
window.__safetyVizApp = SafetyVizApp.mount('#app', {
  demo: { base: './' },${libraries.length ? `\n  ${portfolioOptionsExpression()}\n  libraries: ${librariesExpression(libraries, { r: 'request', more: [rbqmTabExpression(), builderSourceExpression()] })},\n  pitch: ${js(HOSTED_PITCH)},` : ''}${Object.keys(chartLinks).length ? `\n  chartLinks: ${inlineJson(chartLinks)},` : ''}${Object.keys(tiers).length ? `\n  tiers: ${inlineJson(tiers)},` : ''}
  links: {${Object.keys(DEMO_APP_SITE_LINKS)
    .filter((name) => siteLinks[name])
    .map((name) => `\n    ${name}: ${js(siteLinks[name])},`)
    .join('')}
    download: ${js(`./${download}`)},
    github: ${js(repoUrl)}
  }
});
</script>
</body>
</html>
`;
}

/**
 * The links of a page with no docs site beside it (#214): neither is given an
 * address, so the app's own defaults, the published site, stand.
 */
export const LOCAL_LINKS = Object.freeze({ docs: null, domains: null });

/**
 * Where a page with no docs site beside it finds each chart's own pages
 * (#246): on the published site.
 */
export const LOCAL_SITE = SITE;

const counted = (count, noun) => `${countWord(count)} ${noun}${count === 1 ? '' : 's'}`;

/**
 * What the app reviews a study in, for its page's description: every chart it
 * carries, counted by library, as "thirteen clinical safety charts and five
 * biomarker charts".
 * @returns {string} The phrase.
 */
export function chartsCarried() {
  const ownManifest = JSON.parse(
    readFileSync(path.join(rootDir, 'src/data/portfolio.json'), 'utf8')
  );
  return [
    counted(Object.keys(ownManifest.modules).length, 'clinical safety chart'),
    ...APP_LIBRARIES.map((library) =>
      counted(Object.keys(libraryManifest(library).modules).length, `${library.kind} chart`)
    )
  ].join(' and ');
}

/**
 * Build the demo app's directory: the page and everything it loads from
 * beside itself.
 * @param {string} outDir The directory to write into; created if absent.
 * @param {Object} [options] Build options.
 * @param {{docs?: ?string, domains?: ?string}} [options.links] Where the app's links to the docs site and the Domains page lead; by default into the site the directory is part of. `LOCAL_LINKS` for a directory served on its own.
 * @param {string} [options.site] The docs site as the page reaches it, for each chart's own pages (#246): by default `'../'`, the site the directory is part of. `LOCAL_SITE` for a directory served on its own.
 * @returns {Promise<{dir: string, page: string}>} The directory and its page.
 */
export async function buildDemoAppDir(outDir, { links, site = '../' } = {}) {
  const config = JSON.parse(readFileSync(path.join(rootDir, 'site/config.json'), 'utf8'));
  await buildApp(outDir);
  // Every demo study the app offers (#159) is copied from where the repository
  // keeps it into the study's own directory beside the app.
  for (const study of DEMO_STUDIES) {
    mkdirSync(path.join(outDir, study.dir), { recursive: true });
    for (const file of study.files) {
      copyFileSync(path.join(rootDir, study.source, file), path.join(outDir, study.dir, file));
    }
  }
  // The app's typefaces (#165) are served from beside it, with their licences,
  // so its page asks no other host for anything.
  publishDemoAppFonts(rootDir, outDir);
  // Each further chart library's vendored bundle (#182) is served beside the app
  // and loaded after it; the page's description counts every chart it carries.
  // The copy served drops the bundle's source-map comment line, since no map is
  // served beside it; the vendored file itself stays bio.viz's, byte for byte.
  for (const library of APP_LIBRARIES) {
    writeFileSync(path.join(outDir, library.file), withoutSourceMap(libraryScript(library)));
    // The statistics file R in the browser is given when the reader starts R (#183).
    if (library.r) {
      copyFileSync(
        path.join(rootDir, library.r.statistics.path),
        path.join(outDir, library.r.statistics.file)
      );
    }
  }
  // gsm.viz's vendored bundle (#232) is served beside the app with its licence,
  // for the RBQM tab. Like the libraries' bundles, the copy served drops the
  // source-map comment line; the vendored file stays gsm.viz's, byte for byte.
  writeFileSync(path.join(outDir, RBQM_CHARTS.file), withoutSourceMap(libraryScript(RBQM_CHARTS)));
  copyFileSync(
    path.join(rootDir, RBQM_CHARTS.license.path),
    path.join(outDir, RBQM_CHARTS.license.file)
  );
  // What R is given for the RBQM tab (#235): the pipeline's R and gsm's
  // workflow files, each served under the path R keeps it at, so the page asks
  // its own address for them when the reader starts R.
  for (const entry of pipelineFiles()) {
    const served = path.join(outDir, servedBesideTheApp(entry));
    mkdirSync(path.dirname(served), { recursive: true });
    copyFileSync(path.join(rootDir, entry.file), served);
  }
  // study.builder, for the Build a study source: its bundle and the files its R
  // reads, served in a folder of their own beside the app.
  for (const entry of builderFiles()) {
    const served = path.join(outDir, entry.served);
    mkdirSync(path.dirname(served), { recursive: true });
    copyFileSync(path.join(rootDir, entry.file), served);
  }
  // The gsm packages built for R in the browser (#229) are served beside the
  // app as a package repository, so R installs them from the page's own address.
  publishRWasm(path.join(rootDir, R_WASM_DIRECTORY), outDir);
  const page = path.join(outDir, 'index.html');
  writeFileSync(
    page,
    renderDemoAppPage({
      bundle: APP_BUNDLE,
      download: APP_HTML,
      repoUrl: config.repoUrl,
      libraries: APP_LIBRARIES,
      charts: chartsCarried(),
      links,
      chartLinks: chartLinks({ site }),
      tiers: chartTiers()
    })
  );
  return { dir: outDir, page };
}
