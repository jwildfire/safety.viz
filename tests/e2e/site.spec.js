import { execSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { test, expect, devices } from '@playwright/test';
import { CANONICAL } from './evidence.js';

// Docs-site smoke (#7): every available renderer's built demo page must mount
// from the committed dist/ bundle with no console errors, served straight out
// of _site/ — proving the emitted relative URLs work at any mount path. The
// build runs here so every context that runs the browser suite (CI, the
// evidence-update workflow, local runs) exercises the current tree.
//
// The shared-shell assertions are the layout contract (#17): a renderer is
// not "available" unless its demo renders the shared control sidebar chrome
// from src/shell.js.

const config = JSON.parse(readFileSync(new URL('../../site/config.json', import.meta.url), 'utf8'));
const available = config.renderers.filter((renderer) => renderer.status === 'available');
const manifestFile = new URL('../../src/data/portfolio.json', import.meta.url);
const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// What a page's main content lays out past the viewport, and whether a box
// that scrolls sideways holds it. The docs site clips sideways overflow on the
// page, so on a phone whatever runs past the viewport with no such box round it
// is cut off where it cannot be reached (#285, #162).
const phoneLayout = (page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const scrolls = (element) => ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);
    const boxOf = (element) => {
      for (let box = element.parentElement; box; box = box.parentElement) {
        if (box.matches('main')) return null;
        if (scrolls(box)) return box;
      }
      return null;
    };
    const past = [...document.querySelectorAll('main *')].filter(
      (element) =>
        element.getClientRects().length > 0 && element.getBoundingClientRect().right > width + 0.5
    );
    const boxes = [...new Set(past.map(boxOf).filter(Boolean))];
    return {
      width,
      page: document.documentElement.scrollWidth,
      past: past.length,
      cutOff: past
        .filter((element) => !boxOf(element))
        .map((element) => `${element.tagName.toLowerCase()}.${element.className}`),
      boxes: boxes.map((box) => {
        const { left, right } = box.getBoundingClientRect();
        return { left, right, scrollWidth: box.scrollWidth, clientWidth: box.clientWidth };
      })
    };
  });

test.describe('docs site', () => {
  test.beforeAll(() => {
    execSync('npm run site', { stdio: 'inherit', cwd: new URL('../..', import.meta.url) });
  });

  // The demo app now lives at study.viz (#437). The header still offers it,
  // and the addresses it was served at on this site send a reader on there.
  const STUDY_VIZ = 'https://jwildfire.github.io/study.viz/';
  // study.viz's site answered from here, so the tests ask nothing of the network
  // and see where the browser was sent.
  const answerForStudyViz = (target) =>
    target.route(/^https:\/\/jwildfire\.github\.io\/study\.viz\//, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><title>study.viz</title><p>study.viz</p>'
      })
    );

  test('APP-PAGE-029: the header sets the Demo app link apart with a border and an arrow, and still fits a phone (#172)', async ({
    page
  }) => {
    await answerForStudyViz(page);
    await page.goto('/_site/index.html');
    const link = page.locator('.site-nav a.nav-app');
    await expect(link).toHaveText('Demo app');
    await expect(link).toHaveAttribute('href', STUDY_VIZ);
    // It is the first entry of the header, ahead of Gallery.
    expect(
      await page.evaluate(() => document.querySelector('.site-nav').firstElementChild.className)
    ).toBe('nav-app');
    const look = (locator) =>
      locator.evaluate((node) => {
        const style = getComputedStyle(node);
        const after = getComputedStyle(node, '::after');
        return {
          border: parseFloat(style.borderTopWidth),
          arrow: after.content !== 'none' && parseFloat(after.width) > 0
        };
      });
    // Bordered, with an arrow drawn beside the words.
    expect(await look(link)).toEqual({ border: 1, arrow: true });
    // Its neighbours are plain links.
    expect(await look(page.locator('.site-nav > a', { hasText: 'Domains' }))).toEqual({
      border: 0,
      arrow: false
    });
    // It leads to the app, on study.viz's site (#437).
    await link.click();
    await expect(page).toHaveURL(STUDY_VIZ);
    // On a phone the header wraps and the page does not scroll sideways.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/_site/index.html');
    await expect(page.locator('.site-nav a.nav-app')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    ).toBeLessThanOrEqual(0);
  });

  test('APP-PAGE-039: the built docs pages serve the same favicon, the hex mark, as a data address: the home page, a chart’s demo and evidence pages and the Domains page (#270)', async ({
    page
  }) => {
    // The unit test holds what the shell renders; this holds what the built
    // site serves. It was one test with the demo app's page until the app
    // left (#438), and the docs pages' half is kept here.
    const icon = () => page.locator('link[rel="icon"]');
    await page.goto('/_site/index.html');
    await expect(icon()).toHaveCount(1);
    const home = await icon().getAttribute('href');
    expect(home.startsWith('data:image/svg+xml,')).toBe(true);
    expect(decodeURIComponent(home).match(/<polygon/g)).toHaveLength(7);
    for (const address of [
      '/_site/histogram/index.html',
      '/_site/histogram/evidence.html',
      '/_site/domains/index.html'
    ]) {
      await page.goto(address);
      await expect(icon()).toHaveCount(1);
      expect(await icon().getAttribute('href'), address).toBe(home);
    }
  });

  test('SITE-SHARE-001: the built site serves the link-share picture at its root, the committed PNG of 1200 by 630 pixels, under 1 MB (#459)', async ({
    page
  }) => {
    const built = readFileSync(new URL('../../_site/share.png', import.meta.url));
    expect(built.equals(readFileSync(new URL('../../site/share.png', import.meta.url)))).toBe(true);
    expect(built.toString('latin1', 1, 4)).toBe('PNG');
    expect([built.readUInt32BE(16), built.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(built.length).toBeLessThan(1024 * 1024);
    const response = await page.goto('/_site/share.png');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('image/png');
  });

  test('SITE-SHARE-002: every page the build writes carries every link-share tag: its own title, description and address, the picture’s absolute https address and the large-picture card (#459)', async ({
    page
  }) => {
    const siteRoot = new URL('../../_site/', import.meta.url);
    const pages = readdirSync(siteRoot, { recursive: true })
      .map((file) => String(file).split('\\').join('/'))
      .filter((file) => file.endsWith('.html'))
      .sort();
    // The home page, the About, Architecture, Domains and kit pages, each
    // available chart's demo, evidence and API pages (and its guide, when it
    // has one), and the two forwarding pages at demo/.
    const available = config.renderers.filter((renderer) => renderer.status === 'available');
    const guides = available.filter((renderer) => renderer.guide).length;
    expect(pages).toHaveLength(5 + available.length * 3 + guides + 2);
    const keys = [
      'description',
      'og:type',
      'og:site_name',
      'og:title',
      'og:description',
      'og:url',
      'og:image',
      'og:image:width',
      'og:image:height',
      'og:image:alt',
      'twitter:card'
    ];
    for (const file of pages) {
      const html = readFileSync(new URL(file, siteRoot), 'utf8');
      const head = html.slice(0, html.indexOf('</head>'));
      const tags = {};
      for (const [element] of head.matchAll(/<meta\b[^>]*>/g)) {
        const key = /\b(?:name|property)="([^"]+)"/.exec(element)?.[1];
        if (key) tags[key] = /\bcontent="([^"]*)"/.exec(element)?.[1];
      }
      for (const key of keys) {
        expect(tags[key], `${file}: ${key}`).toBeTruthy();
      }
      expect(tags['og:type'], file).toBe('website');
      expect(tags['og:site_name'], file).toBe('safety.viz');
      expect(tags['og:image'], file).toBe('https://jwildfire.github.io/safety.viz/share.png');
      expect(tags['og:image:width'], file).toBe('1200');
      expect(tags['og:image:height'], file).toBe('630');
      expect(tags['twitter:card'], file).toBe('summary_large_image');
      expect(tags['og:description'], file).toBe(tags.description);
      const own = `https://jwildfire.github.io/safety.viz/${file.replace(/(^|\/)index\.html$/, '$1')}`;
      expect(tags['og:url'], file).toBe(own);
      const title = /<title>([^<]*)<\/title>/.exec(head)?.[1];
      expect(tags['og:title'], file).toBe(title);
    }
    // A browser reads the same tags from a built page.
    await page.goto('/_site/histogram/index.html');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://jwildfire.github.io/safety.viz/share.png'
    );
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      'content',
      'summary_large_image'
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      'content',
      'https://jwildfire.github.io/safety.viz/histogram/'
    );
  });

  test('the demo app’s old addresses send a reader on to study.viz: demo/#rbqm opens study.viz at #rbqm, the part after ? and # is kept, the single file’s old address opens study.viz’s single file, and a browser with no script is sent on too; demo/ holds those two pages and nothing else (#437)', async ({
    page,
    browser
  }) => {
    expect(readdirSync(new URL('../../_site/demo', import.meta.url)).sort()).toEqual([
      'index.html',
      'safety.viz-app.html'
    ]);
    await answerForStudyViz(page);
    for (const [from, to] of [
      ['/_site/demo/#rbqm', `${STUDY_VIZ}#rbqm`],
      ['/_site/demo/index.html#rbqm', `${STUDY_VIZ}#rbqm`],
      ['/_site/demo/?x=1#rbqm', `${STUDY_VIZ}?x=1#rbqm`],
      ['/_site/demo/', STUDY_VIZ],
      ['/_site/demo/safety.viz-app.html', `${STUDY_VIZ}study.viz-app.html`]
    ]) {
      await page.goto(from);
      await expect(page, from).toHaveURL(to);
      await expect(page.locator('p')).toHaveText('study.viz');
    }
    // With no script the meta refresh sends the reader to study.viz itself,
    // and the page says where the app is, with the link.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const plain = await context.newPage();
    await answerForStudyViz(plain);
    await plain.goto('/_site/demo/#rbqm');
    await expect(plain).toHaveURL(STUDY_VIZ);
    await context.close();
  });

  // The status label on the docs site (#275, obot.roadmap#403): one chart of each
  // rung in use.
  const RUNGS = [
    ['histogram', 'Exploratory', 'solid', 'Safety Histogram is exploratory', null],
    [
      'time-to-event',
      'Experimental',
      'dashed',
      'Time-to-Event Explorer is experimental',
      'Experimental until an external clinical review confirms its Kaplan–Meier estimates.'
    ],
    [
      'patient-journey-explorer',
      'Prototype',
      'dotted',
      'Patient Journey Explorer is a prototype',
      null
    ]
  ];
  const statusOf = (scope) => scope.locator('.sv-status');
  const outline = (label) =>
    label
      .locator('.sv-status-label')
      .evaluate((element) => getComputedStyle(element).borderTopStyle);

  test('APP-TIER-024: every gallery card shows its chart’s rung with the status label, and a click opens its panel over the cards beside it: the four rungs, the chart’s own marked and, below Exploratory, its reason; no pill remains (#275)', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/_site/index.html');
    const available = config.renderers.filter((renderer) => renderer.status === 'available');
    await expect(page.locator('.card .sv-status')).toHaveCount(available.length);
    await expect(page.locator('.site-badge')).toHaveCount(0);
    await expect(page.locator('.sv-status-label[data-tier="qualified"]')).toHaveCount(0);
    for (const [module, word, border, heading, reason] of RUNGS) {
      const card = page.locator('.card', { has: page.locator(`a[href="${module}/index.html"]`) });
      const label = statusOf(card);
      await expect(label.locator('.sv-status-word'), module).toHaveText(word);
      expect(await outline(label), module).toBe(border);
      const panel = label.locator('.sv-status-panel');
      await expect(panel, module).toBeHidden();
      await label.locator('.sv-status-label').click();
      await expect(panel, module).toBeVisible();
      await expect(panel.getByRole('heading'), module).toHaveText(heading);
      await expect(panel.locator('.sv-status-step'), module).toHaveCount(4);
      await expect(panel.locator('.sv-status-here .sv-status-rung'), module).toHaveText(word);
      await expect(panel.locator('.sv-status-mark'), module).toHaveText(['This chart']);
      if (reason) await expect(panel.locator('.sv-status-text').first(), module).toHaveText(reason);
      // The panel is not clipped by its card: all of it can be clicked, to its last line.
      const [inside, around] = [await panel.boundingBox(), await card.boundingBox()];
      expect(inside.width, module).toBeGreaterThan(300);
      expect(inside.y + inside.height, module).toBeGreaterThan(around.y);
      await panel.getByRole('link', { name: 'What each rung means' }).click({ trial: true });
      if (module === 'time-to-event') {
        await page.screenshot({
          path: 'test-results/evidence-preview/site/APP-TIER-024-gallery-label-panel.png'
        });
      }
      // Opening the next closes this one; Escape closes the last.
    }
    await expect(page.locator('.sv-status-panel:visible')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(page.locator('.sv-status-panel:visible')).toHaveCount(0);
  });

  test('APP-TIER-025: the title of each of a chart’s pages shows its rung with the status label, on the demo, evidence, API and guide pages, and a click opens its panel; the kit page’s note carries the Time-to-Event Explorer’s (#275)', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const [module, word, border, heading, reason] of RUNGS) {
      const renderer = config.renderers.find((entry) => entry.module === module);
      const pages = [
        'index.html',
        'evidence.html',
        'api.html',
        ...(renderer.guide ? ['guide.html'] : [])
      ];
      for (const file of pages) {
        const where = `${module}/${file}`;
        await page.goto(`/_site/${where}`);
        const label = statusOf(page.locator('h1'));
        await expect(label, where).toHaveCount(1);
        await expect(label.locator('.sv-status-word'), where).toHaveText(word);
        expect(await outline(label), where).toBe(border);
        await expect(page.locator('.site-badge'), where).toHaveCount(0);
        await label.locator('.sv-status-label').click();
        const panel = label.locator('.sv-status-panel');
        await expect(panel, where).toBeVisible();
        await expect(panel.getByRole('heading'), where).toHaveText(heading);
        if (reason)
          await expect(panel.locator('.sv-status-text').first(), where).toHaveText(reason);
        // The panel is set in its own type, not the title's.
        expect(
          await panel
            .locator('.sv-status-meaning')
            .first()
            .evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
          where
        ).toBeLessThan(15);
        await page.keyboard.press('Escape');
        await expect(panel, where).toBeHidden();
      }
    }
    // A chart below Exploratory still says so itself on its demo page, where no host shows a label for it.
    await page.goto('/_site/hep-waterfall/index.html');
    await expect(page.locator('.sv-main > .sv-status-row .sv-status-word')).toHaveText(
      'Experimental'
    );
    // The kit page's one conditional member carries the chart's label.
    await page.goto('/_site/kit/index.html');
    const followed = statusOf(page.locator('.kit-status'));
    await expect(followed.locator('.sv-status-word')).toHaveText('Experimental');
    await followed.locator('.sv-status-label').click();
    await expect(followed.getByRole('heading')).toHaveText(
      'Time-to-Event Explorer is experimental'
    );
    await expect(page.locator('.site-badge')).toHaveCount(0);
  });

  test('APP-TIER-026: at 390 pixels a gallery card’s label and a page title’s label are on screen, and each panel opens inside the window with nothing running off the page (#275)', async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const [where, scope] of [
      ['index.html', '.card:has(a[href="time-to-event/index.html"])'],
      ['time-to-event/index.html', 'h1'],
      ['patient-journey-explorer/evidence.html', 'h1']
    ]) {
      await page.goto(`/_site/${where}`);
      const label = statusOf(page.locator(scope));
      await label.locator('.sv-status-label').scrollIntoViewIfNeeded();
      const pillBox = await label.locator('.sv-status-label').boundingBox();
      expect(pillBox.x, where).toBeGreaterThanOrEqual(0);
      expect(pillBox.x + pillBox.width, where).toBeLessThanOrEqual(390);
      expect(await overflow(), where).toBeLessThanOrEqual(0);
      await label.locator('.sv-status-label').click();
      const panel = label.locator('.sv-status-panel');
      await expect(panel, where).toBeVisible();
      const box = await panel.boundingBox();
      expect(box.x, where).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, where).toBeLessThanOrEqual(390);
      expect(await overflow(), where).toBeLessThanOrEqual(0);
      if (where === 'time-to-event/index.html') {
        await page.screenshot({
          path: 'test-results/evidence-preview/site/APP-TIER-026-phone-title-label-panel.png'
        });
      }
      await panel.getByRole('button', { name: 'Close' }).click();
      await expect(panel, where).toBeHidden();
    }
  });

  test('APP-TIER-028: a status label’s hover line stays inside the window and never widens the page: on every gallery card at 1,280, 1,024 and 390 pixels, and on a page title’s label at 390 pixels after its panel is closed under the pointer or with Escape (#309)', async ({
    page
  }) => {
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const inside = async (pill, width, where) => {
      const tip = pill.locator('.sv-status-tip');
      await expect(tip, where).toBeVisible();
      const box = await tip.boundingBox();
      expect(box.x, where).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, where).toBeLessThanOrEqual(width);
      expect(await overflow(), where).toBeLessThanOrEqual(0);
    };
    for (const width of [1280, 1024, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/_site/index.html');
      const pills = page.locator('.card .sv-status-label');
      const count = await pills.count();
      expect(count).toBe(available.length);
      for (let index = 0; index < count; index += 1) {
        const pill = pills.nth(index);
        await pill.scrollIntoViewIfNeeded();
        await pill.hover();
        await inside(pill, width, `card ${index + 1} at ${width}`);
        // The last card of the first row is the one nearest the right edge.
        if (width === 1280 && index === 2) {
          await page.screenshot({
            path: 'test-results/evidence-preview/site/APP-TIER-028-hover-line-inside.png'
          });
        }
      }
    }
    // A page title's label at 390 pixels: its panel opened and closed with the
    // pointer still on it, and then closed with Escape, which leaves the
    // keyboard on it. Either way the line shows again.
    await page.goto('/_site/time-to-event/index.html');
    const pill = statusOf(page.locator('h1')).locator('.sv-status-label');
    await pill.click();
    await pill.click();
    await inside(pill, 390, 'title, closed under the pointer');
    await pill.click();
    await page.mouse.move(0, 800);
    await page.keyboard.press('Escape');
    await expect(pill).toBeFocused();
    await inside(pill, 390, 'title, closed with Escape');
  });

  test('APP-TIER-028: on a phone’s screen, where the window grows with what overflows it, a label’s panel and its hover line are inside the screen on a gallery card and on a page title, and the page is no wider than the screen (#309)', async ({
    browser,
    baseURL
  }) => {
    // A phone as the browser emulates one: touch, and a window whose inner
    // width is not the screen's once something runs past the edge.
    const context = await browser.newContext({ ...devices['Pixel 5'], baseURL });
    const page = await context.newPage();
    const screen = () => page.evaluate(() => document.documentElement.clientWidth);
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
    const inside = async (part, where) => {
      await expect(part, where).toBeVisible();
      const box = await part.boundingBox();
      expect(box.x, where).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, where).toBeLessThanOrEqual(await screen());
      expect(await overflow(), where).toBeLessThanOrEqual(0);
    };
    for (const [where, scope] of [
      ['index.html', '.card:has(a[href="time-to-event/index.html"])'],
      ['index.html', '.card:has(a[href="histogram/index.html"])'],
      ['time-to-event/index.html', 'h1'],
      ['hep-explorer/guide.html', 'h1']
    ]) {
      await page.goto(`/_site/${where}`);
      const label = statusOf(page.locator(scope));
      const pill = label.locator('.sv-status-label');
      await pill.scrollIntoViewIfNeeded();
      await pill.tap();
      await inside(label.locator('.sv-status-panel'), `${where} ${scope}: the panel`);
      // Tapped closed, the line shows: the tap's hover stays on the label.
      await pill.tap();
      await expect(label.locator('.sv-status-panel')).toBeHidden();
      await inside(pill.locator('.sv-status-tip'), `${where} ${scope}: the hover line`);
    }
    await context.close();
  });

  test('gallery shows one card per available renderer (#7)', async ({ page }) => {
    await page.goto('/_site/index.html');
    await expect(page.locator('.card.status-available')).toHaveCount(available.length);
  });

  test('the built home page describes itself with the number of charts the configuration lists as available and not Prototype (#286)', async ({
    page
  }) => {
    // A Prototype is named by the status ladder's one field, `tier` (#272).
    const listed = available.filter((renderer) => renderer.tier !== 'prototype').length;
    const words = { 13: 'Thirteen', 14: 'Fourteen', 15: 'Fifteen', 16: 'Sixteen' };
    await page.goto('/_site/index.html');
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description.split(' ')[0]).toBe(words[listed] || String(listed));
    expect(description).toMatch(/^\S+ classic clinical-safety graphics from the safetyGraphics /);
  });

  for (const renderer of available) {
    test(`built ${renderer.module} demo mounts the shared shell with no console errors (#7) (#17)`, async ({
      page
    }) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });

      await page.goto(`/_site/${renderer.module}/index.html`);
      // .first(): a linked-charts demo (participant-profile, #98) mounts two
      // shells on one page — the host chart's sidebar is the first.
      await expect(page.locator('#container .sv-sidebar .sv-controls').first()).toBeVisible();
      // Any visible chart canvas counts: the histogram opens on the
      // all-measures overview (#39), which hides the main-chart canvas in
      // favor of the per-measure panels. Table-first renderers (ae-explorer,
      // #60) satisfy the contract with a visible table in the main column
      // instead of a canvas.
      await expect(
        page
          .locator('#container .sv-main canvas:visible, #container .sv-main table:visible')
          .first()
      ).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  // Gallery nav dropdown (#71): the top-nav "Gallery" item still navigates to
  // the gallery index, and its disclosure button reveals one link per available
  // renderer straight to that chart's demo. The list is data-driven, so its
  // count tracks the config; interaction is hover + click + full keyboard.
  // The docs site clips sideways overflow on the page, so on a phone whatever
  // runs past the viewport cannot be reached unless a box of its own scrolls
  // it. The Hepatic Explorer's demo page opens on the composite view, whose
  // two tables are wider than a phone (#285).
  test('the Hepatic Explorer demo page holds at a 390px viewport: in each of its views nothing in the main content runs past the viewport without a scrolling box of its own around it, and the composite view’s tables scroll to their last column (#285)', async ({
    page
  }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/_site/hep-explorer/index.html');
    await expect(page.locator('.safety-hep-explorer .hep-composite-panels canvas')).toHaveCount(4);

    const layout = () => phoneLayout(page);

    const views = await page.locator('.safety-hep-explorer .sv-view-option').allTextContents();
    expect(views).toHaveLength(3);
    for (const view of views) {
      await page.locator('.safety-hep-explorer .sv-view-option', { hasText: view }).click();
      await expect(page.locator('.safety-hep-explorer .sv-view-option.is-active')).toHaveText(view);
      const held = await layout();
      expect(held.width).toBe(390);
      expect(held.page, view).toBe(390);
      expect(held.cutOff, view).toEqual([]);
      // Every box that scrolls is itself inside the viewport.
      held.boxes.forEach((box) => {
        expect(box.left).toBeGreaterThanOrEqual(0);
        expect(box.right).toBeLessThanOrEqual(390);
      });
    }

    // The check is not vacuous: the composite view, the last of the three and
    // the one the page opens on, has two tables wider than their boxes.
    await expect(page.locator('.safety-hep-explorer .sv-view-option.is-active')).toHaveText(
      /Composite/
    );
    const composite = await layout();
    expect(composite.past).toBeGreaterThan(0);
    expect(composite.boxes).toHaveLength(2);
    composite.boxes.forEach((box) => expect(box.scrollWidth).toBeGreaterThan(box.clientWidth));
    // Each scrolls to its table's last column.
    const reached = await page.evaluate(() =>
      [...document.querySelectorAll('.safety-hep-explorer .hep-composite .hep-migration')].map(
        (box) => {
          box.scrollLeft = box.scrollWidth;
          const last = box.querySelector('thead tr:first-child th:last-child');
          return {
            scrolled: box.scrollLeft > 0,
            lastRight: last.getBoundingClientRect().right,
            boxRight: box.getBoundingClientRect().right
          };
        }
      )
    );
    expect(reached).toHaveLength(2);
    reached.forEach((table) => {
      expect(table.scrolled).toBe(true);
      expect(table.lastRight).toBeLessThanOrEqual(table.boxRight + 0.5);
    });
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
    expect(errors).toEqual([]);
  });

  // Every chart's API reference (#162): stacked under its contents list on a
  // phone, the body is held to the viewport, and each table wider than it
  // scrolls in a box of its own.
  test('every chart’s API reference page holds at a 390px viewport: the page is no wider than the viewport, and nothing in its main content runs past it without a scrolling box of its own around it (#162)', async ({
    page
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 390, height: 844 });
    expect(available.length).toBeGreaterThan(9);
    for (const renderer of available) {
      await page.goto(`/_site/${renderer.module}/api.html`);
      await expect(page.locator('.api-layout .api-body h2').first()).toBeVisible();
      const held = await phoneLayout(page);
      expect(held.width).toBe(390);
      expect(held.page, renderer.module).toBe(390);
      expect(held.cutOff, renderer.module).toEqual([]);
      held.boxes.forEach((box) => {
        expect(box.left, renderer.module).toBeGreaterThanOrEqual(0);
        expect(box.right, renderer.module).toBeLessThanOrEqual(390);
      });
      // Not vacuous: the page has tables wider than a phone, in boxes that scroll.
      expect(held.boxes.length, renderer.module).toBeGreaterThan(0);
      expect(
        held.boxes.some((box) => box.scrollWidth > box.clientWidth),
        renderer.module
      ).toBe(true);
      // The contents list and the body are stacked, each as wide as the column.
      const columns = await page.evaluate(() =>
        ['.api-toc', '.api-body'].map(
          (selector) => document.querySelector(selector).getBoundingClientRect().width
        )
      );
      columns.forEach((width) => expect(width, renderer.module).toBeLessThanOrEqual(390));
    }
  });

  test.describe('gallery nav dropdown (#71)', () => {
    test('lists one chart link per available renderer, closed by default (#71)', async ({
      page
    }) => {
      await page.goto('/_site/index.html');
      const menu = page.locator('.nav-group .nav-menu');
      await expect(menu.locator('a')).toHaveCount(available.length);
      await expect(menu).toBeHidden();
      await expect(page.locator('.nav-disclosure')).toHaveAttribute('aria-expanded', 'false');
    });

    test('opens on hover and the top link still points at the gallery index (#71)', async ({
      page
    }) => {
      await page.goto('/_site/index.html');
      await page.locator('.nav-group').hover();
      await expect(page.locator('.nav-group .nav-menu')).toBeVisible();
      await expect(page.locator('.nav-group > a').first()).toHaveAttribute('href', 'index.html');
    });

    test('is keyboard operable: ArrowDown opens and focuses, Escape closes (#71)', async ({
      page
    }) => {
      await page.goto('/_site/index.html');
      const button = page.locator('.nav-disclosure');
      const menu = page.locator('.nav-group .nav-menu');
      await button.focus();
      await page.keyboard.press('ArrowDown');
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(menu).toBeVisible();
      // Focus lands on the first chart link, then arrows move down the list.
      await expect(menu.locator('a').first()).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(menu.locator('a').nth(1)).toBeFocused();
      // Escape closes and returns focus to the disclosure button.
      await page.keyboard.press('Escape');
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(menu).toBeHidden();
      await expect(button).toBeFocused();
    });

    test('a chart link navigates straight to that renderer demo (#71)', async ({ page }) => {
      await page.goto('/_site/index.html');
      await page.locator('.nav-group').hover();
      await page.locator('.nav-menu a', { hasText: 'Safety Shift Plot' }).click();
      await expect(page).toHaveURL(/\/_site\/shift-plot\/index\.html$/);
      await expect(page.locator('#container .sv-sidebar .sv-controls')).toBeVisible();
    });

    test('marks the current chart inside the dropdown on a renderer sub-page (#71)', async ({
      page
    }) => {
      await page.goto('/_site/histogram/index.html');
      const current = page.locator('.nav-menu a.current');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText('Safety Histogram');
    });
  });

  // Domains page (#139): the standard domain set and every chart's column
  // needs, generated from the portfolio manifest, which the build also serves
  // from the site root. The unit suite (tests/unit/site/domains-page.test.js)
  // holds the content to the manifest; these two hold what only a built site
  // and a real layout can show — that the nav reaches the page, that its wide
  // tables scroll inside their own container on a phone instead of pushing the
  // page sideways, and that the file at the root is the manifest itself.
  test.describe('domains page (#139)', () => {
    test('PF-SITE-019: the Domains page opens from the nav, lists every chart in the manifest and fits a 390px phone with no sideways page scroll (#139)', async ({
      page
    }) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/_site/index.html');
      await page.locator('.site-nav > a', { hasText: 'Domains' }).click();
      await expect(page).toHaveURL(/\/_site\/domains\/index\.html$/);
      await expect(page.locator('.site-nav a.current')).toHaveText('Domains');
      await expect(page.locator('h1')).toHaveText('Standard domain set');

      const modules = Object.values(manifest.modules);
      expect(modules).toHaveLength(13);
      await expect(page.locator('section.domain')).toHaveCount(
        Object.keys(manifest.domains).length
      );
      // Every chart reads the standard set, so there is no section for charts
      // outside it, and the experimental Patient Journey Explorer is not listed (#165).
      // Only safety.viz's charts are listed. bio.viz's charts are not listed here
      // any more (#437): bio.viz's own site describes them.
      await expect(page.locator('section.chart-needs h3')).toHaveText(
        modules.map((entry) => entry.title)
      );
      await expect(page.locator('section.library-charts')).toHaveCount(0);
      await expect(page.locator('#outside')).toHaveCount(0);
      await expect(page.locator('.domains-page')).not.toContainText('Patient Journey');

      const layout = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const scrollers = [...document.querySelectorAll('.table-scroll')];
        return {
          width,
          scrollWidth: document.documentElement.scrollWidth,
          // Anything not inside a scrolling table container must end within
          // the viewport; the containers themselves are held to it too.
          escaping: [...document.querySelectorAll('body *')]
            .filter((el) => !el.parentElement.closest('.table-scroll'))
            .filter((el) => el.getBoundingClientRect().right > width + 0.5).length,
          tables: scrollers.length,
          scrollingInside: scrollers.filter((el) => el.scrollWidth > el.clientWidth).length
        };
      });
      expect(layout.width).toBe(390);
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.width);
      expect(layout.escaping).toBe(0);
      // The check above is not vacuous: tables wider than the phone exist, and
      // their own container is what scrolls.
      expect(layout.tables).toBeGreaterThan(0);
      expect(layout.scrollingInside).toBeGreaterThan(0);
      expect(errors).toEqual([]);
    });

    test('PF-SITE-020: the Domains page links portfolio.json at the site root, and it is the manifest byte for byte (#139)', async ({
      page
    }) => {
      await page.goto('/_site/domains/index.html');
      const link = page.locator('.facts a', { hasText: 'portfolio.json' });
      await expect(link).toHaveAttribute('href', '../portfolio.json');
      const response = await page.request.get('/_site/portfolio.json');
      expect(response.ok()).toBe(true);
      expect((await response.body()).equals(readFileSync(manifestFile))).toBe(true);
    });
  });

  // Kit page (#154): the API reference for the shared parts the bundle exports
  // as `kit`. The unit suite (tests/unit/kit/reference.test.js) holds its
  // content to the kit itself; this holds what only a built site and a real
  // layout can show — that the page exists where the other pages link to it,
  // lists every member the committed bundle carries, and reads on a phone
  // without the page scrolling sideways.
  test.describe('kit page (#154)', () => {
    test('KIT-DOC-009: the kit page opens from the architecture page and a chart’s API reference, lists every member the bundle carries and fits a 390px phone with no sideways page scroll (#154)', async ({
      page
    }) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/_site/architecture.html');
      await page.locator('.site-main a', { hasText: /^kit$/ }).click();
      await expect(page).toHaveURL(/\/_site\/kit\/index\.html$/);
      await expect(page.locator('h1')).toHaveText('Kit API reference');

      // The members on the page are the members on the bundle the site serves.
      const { version } = JSON.parse(
        readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
      );
      await page.addScriptTag({ url: `../dist/safety.viz-${version}/safety.viz.js` });
      const onBundle = await page.evaluate(() => Object.keys(window.SafetyViz.kit));
      expect(onBundle.length).toBeGreaterThan(0);
      const onPage = await page
        .locator('.kit-group tbody tr')
        .evaluateAll((rows) => rows.map((row) => row.id));
      expect(onPage).toEqual(onBundle);
      await expect(page.locator('.facts .fact').first()).toContainText(String(onBundle.length));

      const layout = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        return {
          width,
          scrollWidth: document.documentElement.scrollWidth,
          // Anything not inside a container that scrolls by itself — a member
          // table or a code sample — must end within the viewport.
          escaping: [...document.querySelectorAll('body *')]
            .filter((el) => !el.parentElement.closest('.table-scroll, pre'))
            .filter((el) => el.getBoundingClientRect().right > width + 0.5).length,
          samples: document.querySelectorAll('.kit-page pre').length
        };
      });
      expect(layout.width).toBe(390);
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.width);
      expect(layout.escaping).toBe(0);
      expect(layout.samples).toBe(2);

      // A chart's API reference links to it too.
      await page.goto(`/_site/${available[0].module}/api.html`);
      await page.locator('#overview a', { hasText: 'kit reference' }).click();
      await expect(page).toHaveURL(/\/_site\/kit\/index\.html$/);
      expect(errors).toEqual([]);
    });
  });

  // Patient Journey Explorer against the real demo data (#142, PJE-DEMO-003):
  // the module's own spec runs against a hand-computed fixture and reads
  // every expected number from it, so nothing there proves the Definition of
  // Done sentence — that the seeded CDISC Pilot 01 participant's day-30
  // anchor lists the con-meds, abnormal labs and dose changes documented in
  // docs/guides/patient-journey-explorer.md. This block runs against the
  // built demo page (after this file's `npm run site`), and the counts below
  // are the pilot numbers verified against the source extracts by the demo
  // data build (docs/DATA_SOURCES.md, "Patient Journey Explorer extracts").
  test.describe('patient journey explorer demo (#142)', () => {
    const SUBJECT = '01-716-1447';
    const ANCHOR = { label: 'ERYTHEMA', day: 30 };
    const COUNTS = { conMeds: 7, conMedsLater: 2, abnormalLabs: 1, doseChanges: 1, priorEvents: 0 };

    test("PJE-DEMO-003: the seeded CDISC Pilot 01 participant's day-30 anchor produces the documented context (#142)", async ({
      page
    }) => {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await page.goto('/_site/patient-journey-explorer/index.html');
      await page.waitForFunction(() => window.__safetyPatientJourneyInstance?.laneCharts?.size);
      expect(await page.evaluate(() => window.__safetyPatientJourneyInstance.subject)).toBe(
        SUBJECT
      );

      // The anchor is found by what it is, not by a row index that would move
      // if the extract were rebuilt.
      const anchorId = await page.evaluate(
        ({ label, day }) =>
          window.__safetyPatientJourneyInstance.structured.byLane.adverseEvents.find(
            (event) => event.label === label && event.day === day
          )?.id,
        ANCHOR
      );
      expect(anchorId).toBeTruthy();
      await page.locator(`.sv-pje-mark[data-event-id="${anchorId}"]`).click();
      await page.waitForFunction(
        (id) => window.__safetyPatientJourneyInstance.anchoredEvent?.id === id,
        anchorId
      );

      const context = await page.evaluate(() => {
        const bundle = window.__safetyPatientJourneyInstance.getContext();
        return {
          anchor: { label: bundle.anchor.label, day: bundle.anchor.day },
          counts: bundle.counts,
          notEvaluated: bundle.notEvaluated,
          conMeds: bundle.conMeds.map((event) => event.label)
        };
      });
      expect(context.anchor).toEqual(ANCHOR);
      expect(context.counts).toMatchObject(COUNTS);
      expect(context.notEvaluated.conMedsEndUnrecorded).toBe(COUNTS.conMeds);
      expect(context.conMeds).toEqual(
        expect.arrayContaining([
          'MAALOX',
          'GELATIN',
          'ALEVE',
          'CALCIUM',
          'B COMPLEX',
          'MULTIVITAMIN',
          'VITAMIN E'
        ])
      );

      // The panel prints what the bundle holds: the marginal AST flag with
      // its ratio beside it (1.06 × ULN, so a flag cannot read as a signal),
      // the dose step, and the end-not-recorded sentence for all seven.
      const rail = page.locator('.sv-rail');
      await expect(rail.locator('[data-section="conMeds"] h3')).toHaveText(
        `Con-meds active at the anchor (${COUNTS.conMeds})`
      );
      await expect(rail.locator('[data-section="conMeds"]')).toContainText(
        `None of these ${COUNTS.conMeds} has a recorded end date`
      );
      await expect(rail.locator('[data-section="conMedsLater"] h4')).toHaveText(
        `Started later in the window (${COUNTS.conMedsLater})`
      );
      await expect(rail.locator('[data-section="abnormalLabs"]')).toContainText(
        'Aspartate Aminotransferase'
      );
      await expect(rail.locator('[data-section="abnormalLabs"]')).toContainText('1.06 × ULN');
      await expect(rail.locator('[data-section="doseChanges"]')).toContainText('54 → 81');
      await expect(rail.locator('[data-section="priorEvents"] h3')).toHaveText(
        `Earlier or same-day adverse events with the same preferred term (${COUNTS.priorEvents})`
      );
      await expect(rail.locator('[data-section="priorEvents"] .sv-pje-empty')).toHaveCount(1);

      // A con-med row jumps to its source record in the drawer.
      const item = rail.locator('[data-section="conMeds"] .sv-pje-item').first();
      const target = await item.getAttribute('data-source-anchor');
      expect(target).toMatch(/^pje-src-CM-\d+$/);
      await item.click();
      await page.waitForFunction((id) => document.activeElement?.id === id, target);
      await expect(page.locator(`#${target}`)).toBeFocused();

      // Evidence lands in the module's set, not this shared spec's: the
      // record routes to patient-journey-explorer by its PJE- id and the
      // screenshot attaches by the same prefix (scripts/evidence-lib.mjs).
      const name = 'PJE-DEMO-003-pilot-anchor.png';
      if (CANONICAL) {
        await expect(page).toHaveScreenshot(['patient-journey-explorer', name]);
      } else {
        await page.screenshot({
          path: `test-results/evidence-preview/patient-journey-explorer/${name}`
        });
      }
      expect(errors).toEqual([]);
    });

    test("PJE-KEY-001: the seeded participant's eight same-day history records share one mark whose pointer target names the others, and the journey fits the default height (#142)", async ({
      page
    }) => {
      await page.goto('/_site/patient-journey-explorer/index.html');
      await page.waitForFunction(() => window.__safetyPatientJourneyInstance?.laneCharts?.size);
      // The pointer lands on the same (first, chronological) record the
      // keyboard tab stop starts on, and that button enumerates the rest.
      await page
        .locator('.sv-pje-lane[data-lane="medicalHistory"] .sv-pje-mark')
        .first()
        .scrollIntoViewIfNeeded();
      const stacked = await page.evaluate(() => {
        const buttons = [
          ...document.querySelectorAll('.sv-pje-lane[data-lane="medicalHistory"] .sv-pje-mark')
        ];
        const boxes = buttons.map((b) => b.getBoundingClientRect());
        const hits = boxes.map((box) => {
          const el = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return el && el.closest('.sv-pje-mark') ? el.closest('.sv-pje-mark') : null;
        });
        const winner = hits[0];
        return {
          count: buttons.length,
          allSame: hits.every((hit) => hit === winner),
          winnerIsTabStop: winner ? winner.getAttribute('tabindex') === '0' : false,
          winnerLabel: winner ? winner.getAttribute('aria-label') : '',
          winnerCount: winner ? Number(winner.dataset.sameDayCount) : 0,
          badge: [
            ...window.__safetyPatientJourneyInstance.laneCharts.get('medicalHistory').$pjeLabels
          ].map((label) => label.text)
        };
      });
      expect(stacked.count).toBe(8);
      expect(stacked.allSame).toBe(true);
      expect(stacked.winnerIsTabStop).toBe(true);
      expect(stacked.winnerCount).toBe(7);
      expect(stacked.winnerLabel).toContain('7 more records at this mark');
      expect(stacked.badge).toContain('×8');
      // The Definition-of-Done participant fits the DEFAULT height (D21/D32):
      // the demo passes none.
      const fit = await page.evaluate(() => {
        const lanes = document.querySelector('.sv-pje-lanes');
        const instance = window.__safetyPatientJourneyInstance;
        return {
          scrollHeight: lanes.scrollHeight,
          clientHeight: lanes.clientHeight,
          stackHeight: instance.stackHeight,
          height: instance.settings.height
        };
      });
      expect(fit.height).toBe(760);
      expect(fit.scrollHeight).toBeLessThanOrEqual(fit.clientHeight + 1);
      expect(fit.stackHeight).toBeLessThanOrEqual(fit.height);
    });
  });
});
