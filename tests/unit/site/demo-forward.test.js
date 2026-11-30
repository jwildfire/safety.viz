import { describe, it, expect } from 'vitest';
import { DEMO_FORWARDS, renderForwardPage } from '../../../scripts/site-lib.mjs';

// The demo app's old addresses (#437): the app now lives at study.viz, and the
// site keeps a page at each address it served the app at, which sends the
// reader on. The browser test in tests/e2e/site.spec.js follows them.

describe('the pages at demo/', () => {
  it('the site keeps a page at each of the demo app’s two old addresses, and each names the released study.viz: demo/ its home page and the single file its single file (#437)', () => {
    expect(DEMO_FORWARDS).toEqual({
      'index.html': 'https://jwildfire.github.io/study.viz/',
      'safety.viz-app.html': 'https://jwildfire.github.io/study.viz/study.viz-app.html'
    });
  });

  it('a page at an old address replaces it with study.viz’s, keeping the part after ? and #, and with no script still sends the reader on, names the address as canonical and says in one sentence, with the link, that the demo app now lives at study.viz (#437)', () => {
    const target = 'https://jwildfire.github.io/study.viz/';
    const html = renderForwardPage(target);
    // The script runs first, and carries the query and the fragment across.
    const script = html.indexOf(
      `<script>location.replace("${target}" + location.search + location.hash);</script>`
    );
    expect(script).toBeGreaterThan(0);
    // Only a browser with no script follows the refresh: it sits in a noscript
    // element, so it cannot race the script and drop the query and fragment.
    const refresh = html.indexOf(
      `<noscript><meta http-equiv="refresh" content="0; url=${target}"></noscript>`
    );
    expect(refresh).toBeGreaterThan(script);
    expect(html).toContain(`<link rel="canonical" href="${target}">`);
    // One sentence, with the link, in plain words.
    const sentences = html.match(/<p>[\s\S]*?<\/p>/g);
    expect(sentences).toEqual([
      `<p>The safety.viz demo app now lives at study.viz: <a href="${target}">${target}</a></p>`
    ]);
    expect(html).toContain('<title>The demo app has moved to study.viz</title>');
    // It loads nothing: no stylesheet, no script file, no picture.
    expect(html).not.toMatch(/\ssrc=/);
    expect(html).not.toContain('stylesheet');
    // An address is written as an address in each place it goes.
    const odd = renderForwardPage('https://example.org/a?b=1&c="</script>');
    expect(odd).toContain('href="https://example.org/a?b=1&amp;c=&quot;&lt;/script&gt;"');
    expect(odd).toContain('location.replace("https://example.org/a?b=1&c=\\"\\u003c/script>"');
    expect(odd.match(/<\/script>/g)).toHaveLength(1);
  });
});
