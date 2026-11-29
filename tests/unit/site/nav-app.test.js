import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderShell } from '../../../scripts/site-lib.mjs';

// The docs site's Demo app link (#172), which leads to the demo app on
// study.viz's site since the site stopped building the app (#437). These two
// were in tests/unit/site/demo-app-page.test.js with the tests of the app's
// page, and are kept here, by the same names, with the link.

describe('site shell: the Demo app nav entry', () => {
  const shell = readFileSync(
    fileURLToPath(new URL('../../../site/shell.html', import.meta.url)),
    'utf8'
  );
  const css = readFileSync(
    fileURLToPath(new URL('../../../site/site.css', import.meta.url)),
    'utf8'
  );

  it('APP-PAGE-029: the shell marks the Demo app link as the app link at every mount depth, and its text stays "Demo app" (#172)', () => {
    for (const root of ['', '../']) {
      const page = renderShell({ shell, title: 'T', content: 'C', root, renderers: [] });
      expect(page).toContain(
        '<a class="nav-app" href="https://jwildfire.github.io/study.viz/">Demo app</a>'
      );
    }
    // One such link, and no other entry carries the mark.
    expect(shell.match(/class="nav-app"/g)).toHaveLength(1);
    // It comes first in the header, before the Gallery entry.
    expect(shell.indexOf('class="nav-app"')).toBeLessThan(shell.indexOf('{{galleryNav}}'));
    expect(shell.indexOf('class="nav-app"')).toBeGreaterThan(shell.indexOf('class="site-nav"'));
  });

  it('APP-PAGE-029: the stylesheet gives the app link a border and draws its arrow as decoration, not as text (#172)', () => {
    const rule = css.match(/\.site-nav a\.nav-app \{([^}]*)\}/);
    expect(rule, 'no .site-nav a.nav-app rule').not.toBeNull();
    expect(rule[1]).toMatch(/border: 1px solid/);
    const arrow = css.match(/\.site-nav a\.nav-app::after \{([^}]*)\}/);
    expect(arrow, 'no ::after arrow').not.toBeNull();
    expect(arrow[1]).toMatch(/mask:/);
  });
});
