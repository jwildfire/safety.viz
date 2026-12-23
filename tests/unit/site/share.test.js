import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import {
  DEMO_FORWARDS,
  SHARE_IMAGE,
  SITE_URL,
  pageUrl,
  renderForwardPage,
  renderShell
} from '../../../scripts/site-lib.mjs';

// The link-share picture and tags (#459): what a chat or a post shows for a
// link to the docs site. The browser test in tests/e2e/site.spec.js reads
// every page the build writes; this holds the picture and what the generators
// write.

const shell = readFileSync(new URL('../../../site/shell.html', import.meta.url), 'utf8');
const pictureFile = new URL('../../../site/share.png', import.meta.url);

/** The width and height a PNG's header says, read from its first bytes. */
const pngSize = (bytes) => {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  expect([...bytes.subarray(0, 8)]).toEqual(signature);
  // The first chunk is IHDR: its length (13), its type, then width and height.
  expect(bytes.readUInt32BE(8)).toBe(13);
  expect(bytes.toString('latin1', 12, 16)).toBe('IHDR');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

/** Every meta element in a page's head, as `name or property → content`. */
const metaOf = (html) => {
  const head = html.slice(0, html.indexOf('</head>'));
  const tags = {};
  for (const [element] of head.matchAll(/<meta\b[^>]*>/g)) {
    const key = /\b(?:name|property)="([^"]+)"/.exec(element)?.[1];
    const content = /\bcontent="([^"]*)"/.exec(element)?.[1];
    if (key) {
      expect(tags, `${key} is written once`).not.toHaveProperty([key]);
      tags[key] = content;
    }
  }
  return tags;
};

const SHARE_KEYS = [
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

describe('the link-share picture and tags', () => {
  it('SITE-SHARE-001: the committed picture is a PNG of exactly 1200 by 630 pixels, under 1 MB (#459)', () => {
    const bytes = readFileSync(pictureFile);
    expect(pngSize(bytes)).toEqual({ width: 1200, height: 630 });
    expect(statSync(pictureFile).size).toBeLessThan(1024 * 1024);
    expect(SHARE_IMAGE).toMatchObject({ file: 'share.png', width: 1200, height: 630 });
  });

  it('SITE-SHARE-002: a page of the shell carries every link-share tag, with its own title, description and address, and the picture’s absolute address (#459)', () => {
    const html = renderShell({
      shell,
      title: 'Safety Histogram demo · safety.viz',
      content: '<p>x</p>',
      root: '../',
      description: 'A "described" page',
      pagePath: 'histogram/index.html'
    });
    expect(html).not.toContain('{{');
    const tags = metaOf(html);
    for (const key of SHARE_KEYS) expect(tags, key).toHaveProperty([key]);
    expect(tags).toMatchObject({
      description: 'A &quot;described&quot; page',
      'og:type': 'website',
      'og:site_name': 'safety.viz',
      'og:title': 'Safety Histogram demo · safety.viz',
      'og:description': 'A &quot;described&quot; page',
      'og:url': 'https://jwildfire.github.io/safety.viz/histogram/',
      'og:image': 'https://jwildfire.github.io/safety.viz/share.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'twitter:card': 'summary_large_image'
    });
    expect(tags['og:image:alt'].length).toBeGreaterThan(20);
    // A page's address is its own, under the site's live address; the home
    // page is the site's address itself.
    expect(SITE_URL).toBe('https://jwildfire.github.io/safety.viz/');
    expect(pageUrl('index.html')).toBe(SITE_URL);
    expect(pageUrl('histogram/evidence.html')).toBe(`${SITE_URL}histogram/evidence.html`);
    expect(pageUrl('domains/index.html')).toBe(`${SITE_URL}domains/`);
    // A page with no description of its own still says what the site is.
    const bare = metaOf(renderShell({ shell, title: 'T', content: 'C' }));
    expect(bare['og:description'].length).toBeGreaterThan(20);
    expect(bare['og:url']).toBe(SITE_URL);
  });

  it('SITE-SHARE-002: the forwarding pages at demo/ carry every link-share tag too, with their own address (#459)', () => {
    for (const [file, target] of Object.entries(DEMO_FORWARDS)) {
      const tags = metaOf(renderForwardPage(target, `demo/${file}`));
      for (const key of SHARE_KEYS) expect(tags, `${file}: ${key}`).toHaveProperty([key]);
      expect(tags['og:url']).toBe(pageUrl(`demo/${file}`));
      expect(tags['og:image']).toBe(`${SITE_URL}share.png`);
      expect(tags['twitter:card']).toBe('summary_large_image');
      expect(tags['og:title']).toBe('The demo app has moved to study.viz');
    }
  });
});
