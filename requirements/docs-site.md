# docs site requirements matrix

> Requirement matrix for the parts of the safety.viz **docs site** that its own tests hold and that were written in the demo app's matrix: the header's Demo app link, the favicon and two rows of the Domains page. Not a renderer. The rows keep the `APP-` IDs they were written under, because the tests and the evidence records are keyed on them.

## Requirement context

- Moved here from the demo app's matrix, `demo-app.md`, in [safety.viz#438](https://github.com/jwildfire/safety.viz/issues/438), when the demo app left safety.viz for study.viz ([obot.roadmap#441](https://github.com/jwildfire/obot.roadmap/issues/441)). They were moved word for word, and then what was about the app's own page was taken out of `APP-PAGE-029` and `APP-PAGE-039`.

## Requirements

| ID | Area | Requirement | Source | Evidence Type | Test/Evidence Link | Status | AI Review | Notes |
|---|---|---|---|---|---|---|---|---|
| APP-PAGE-029 | PAGE | The docs site's header sets the Demo app link apart from its neighbours: it comes first, ahead of Gallery, is bordered and carries an arrow, because it is the one entry that leaves the docs pages for a page of its own. Its text is still "Demo app", the other entries are unchanged, and at phone width the header wraps without the page scrolling sideways. | safety.viz site/shell.html; site/site.css | unit; browser | tests/unit/site/nav-app.test.js; tests/e2e/site.spec.js | ai-reviewed | OK for human review. | "Call out the demo app in the website header with more emphasis. Border + link arrow to indicate it opens a new page" (@jwildfire, 2026-10-02, #172). It opens in the same tab. Since #437 it leads to the app on study.viz's site. |
| APP-PAGE-039 | PAGE | The docs site's pages serve the same favicon: the seven-hex mark, as a data address that asks nothing of another file. | safety.viz scripts/site-mark.mjs::LOGO_HREF; scripts/site-lib.mjs::renderShell; site/shell.html | unit; browser | tests/unit/site/favicon.test.js; tests/e2e/site.spec.js | ai-reviewed | OK for human review. | The docs site's own icon, three orange bars, is retired. Until #438 the demo app's page served the same mark. |
| APP-LIB-014 | LIB | The Domains page says the manifest's format version, read from the manifest, and describes each field version 2 adds. | safety.viz scripts/site-lib.mjs::renderDomainsPage | unit | tests/unit/site/domains-page.test.js | ai-reviewed | OK for human review. |  |
| APP-BIO-011 | BIO | Given another library's chart list, the Domains page's generator lists that library's charts under their own heading, each with the tables it takes, what it reads, its settings and links to its demo and reference on that library's site; the lead and each domain count them. Since #437 no build of this site passes a library's list, so the built page lists safety.viz's charts only (PF-SITE-019). | safety.viz scripts/site-lib.mjs::renderDomainsPage | unit | tests/unit/site/domains-page.test.js | ai-reviewed | OK for human review. |  |
