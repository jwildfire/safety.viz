# Contributing

## Setup

```sh
npm ci
```

## Commands

| Command                                   | Purpose                                                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `npm run build`                           | esbuild `src/main.js` into versioned IIFE + ESM bundles under `dist/safety.viz-{version}/`                        |
| `npm run build:check-dist`                | Rebuild to a temp dir and fail if committed `dist/` has drifted from `src/`                                       |
| `npm run demo-data:check`                 | Rerun the demo-data generators to a temp dir and fail if `site/data/` has drifted                                 |
| `npm test`                                | Vitest unit tests (`tests/unit/`)                                                                                 |
| `npm run test:e2e`                        | Playwright browser tests (`tests/e2e/`)                                                                           |
| `npm run format` / `npm run format:check` | Prettier write / check                                                                                            |
| `npm run evidence` / `evidence:check`     | (Re)build `docs/evidence/<module>/evidence.json` from a fresh run / CI freshness guard                            |
| `npm run requirements` / `:check`         | (Re)build `docs/requirements/<module>.json` requirement-text extracts / CI freshness guard                        |
| `npm run docs:api`                        | Generate the `_api/<module>.json` API data artifact from JSDoc + the data schema, and `_api/kit.json` for the kit |
| `npm run site`                            | Build the docs site into `_site/` (gitignored); fails on broken links/missing screenshots                         |

`dist/` is committed — after any change under `src/`, run `npm run build`
and commit the regenerated bundle alongside it. CI's drift check fails the
build otherwise.

## The kit is public surface

`src/kit.js` re-exports, unchanged, the shared parts every chart is built from — the shell and its control builders, the filter contract, the axis-limit helpers, the record listing, the participant rail functions, the box drawing, the measure list, the Kaplan–Meier estimator and the bundled Chart.js constructor — as `SafetyViz.kit`, for a second chart library loaded beside safety.viz. The members are listed in [`requirements/kit.md`](requirements/kit.md) and documented on the site's kit page.

From v1.9.0 a change to any kit member is a breaking change: its name, its signature, what it returns, or the elements and class names it produces. So before editing an exported function in `src/shell.js`, `src/filters.js`, `src/axis-limits.js`, `src/histogram/listing.js`, `src/profile-host.js`, `src/box-whisker.js`, `src/measure-list.js` or `src/time-to-event/km.js`, check whether it is on the kit; if it is, the change needs a NEWS entry that says it breaks the kit. Adding a member is not breaking: add it to `src/kit.js`, to its `Kit` typedef (`npm run docs:api` fails without it), to the matrix and to the list in `tests/unit/kit/kit.test.js`.

## How a pull request merges

Branch rulesets run the merge. An increment pull request targets `dev`, opens non-draft with auto-merge enabled, and GitHub lands it once CI is green — nobody is asked to review it. A release candidate targets `main` and merges only on @jwildfire's approving review, which `main`'s ruleset requires. The rules themselves are the obot program's GitHub-flows standard, applied from the hub's `scripts/github-flows.sh`.

## How the check is laid out

`dev` requires one check, "Build, format, and test". It is the last of three jobs in `.github/workflows/ci.yml`:

| Job                                | What it runs                                                                                                          |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Static checks and unit tests       | Formatting, the build, the fresh-build check, the unit tests, the docs site build, the requirement-text guard         |
| Browser tests                      | Every browser test                                                                                                    |
| Build, format, and test (the gate) | Fails unless the two jobs above succeeded, then merges the browser report and runs the evidence guard on every result |

The first two run side by side, so each test runs once and the check takes about as long as its longer job. What keeps it honest:

- The gate always runs, and its first step fails unless each of the two jobs ended in success. GitHub counts a required job that was skipped as passed, so a gate that could be skipped, or that left a job out of its `needs`, would report green without every test having run.
- The browser job runs every browser test, in one step with no `--grep`, so no browser test is left out.
- The evidence guard reads the unit results and the browser results. A test that did not run is missing from them and the guard names it; a test that ran twice appears twice and the guard refuses the results.
- Results pass between jobs as artifacts of the same run, under fixed names, and are unpacked in the runner's temporary directory, never in the checkout.
- Every job names the `ubuntu-24.04` image and has a time limit, and the browser is installed with its system packages. The screenshots are compared on that image, so it changes by a commit to the workflow and not when GitHub moves `ubuntu-latest`.
- The check runs on `pull_request` and `push` with a read-only token. It never moves to `pull_request_target` or `workflow_run`, and nothing in it continues on error.

Two things hold this, and they hold different parts of it:

- `tests/unit/ci-workflow.test.js` reads the workflow file and holds the layout. It fails when the gate could be skipped or leaves a job out, when a command the check rests on is missing, reworded, narrowed, given a condition or written so that it cannot fail (the format check, the build, the unit tests, the browser job's test command, the evidence guard and the rest of the list at the top of the test), when the browser tests are filtered or split across steps, when a step is given its own shell, and when an artifact, a runner image, a trigger or a permission moves. A change to the layout is a change to that test, made in the same pull request.
- The evidence guard holds the results, each time the check runs. The test cannot see which tests ran. The guard can: it fails when a test in the evidence is missing from the results, failed, or appears twice.

When a browser test fails, the merged HTML report is the `playwright-report` artifact of the run.

Until #438 the check had a fourth job, for the demo app's browser tests that started real R. They left with the app, so no test needs R and the job went too.

## Traceability convention

Test names are keyed to requirement IDs from the
[requirement matrices](https://github.com/jwildfire/safety.viz/tree/HEAD/requirements)
and reference the GitHub issue(s) they evidence, in qcthat's `(#N)` style:

```js
test('SH-CTRL-004: normal range checkbox displays overlay when available (#N)', …)
```

where `#N` is the safety.viz implementation issue for the work. The
matrix's `Evidence Type` column routes each row: `unit` rows → Vitest,
`browser` rows → Playwright.

Scaffold/infrastructure tests that aren't tied to a specific safety.agent
requirement (like the placeholder smoke tests in this repo) omit the `SH-*`
prefix but still carry the `(#N)` issue reference, e.g. `tests/unit/main.test.js`
and `tests/e2e/smoke.spec.js` both reference `(#1)`.

Each renderer module also maintains a coverage table under `docs/` mapping
requirement ID → issue → test file — see [docs/README.md](docs/README.md)
for the template. Development follows red-green TDD: matrix row → failing
test → minimal implementation.

### Requirement text on the evidence pages

So the evidence pages can show what each test evidences without leaving the
page, the reviewed requirement **text** is vendored into
`docs/requirements/<module>.json` (`{ module, matrix, requirements: { id: text } }`)
and rendered beneath each ID in the evidence table's Requirement column. The
site build is a pure function of the repo tree, so the text is committed rather
than fetched at build time. The matrices themselves live in this repo under
[`requirements/`](requirements/README.md) — one Markdown file per renderer,
the reviewed source of record. `npm run requirements` regenerates the extracts
from them (`REQUIREMENTS_SRC` overrides the source directory if you ever need
to point it elsewhere). The set of modules is data-driven from
`site/config.json`, so a new renderer needs no edits — add its config entry
with the `matrix` filename and its extract appears on the next run. A module
whose matrix has not been harvested yet is skipped and its evidence page simply
shows requirement IDs. `npm run requirements:check` (a CI step) fails if a
committed extract has drifted from its matrix.

Because matrix and code are now in the same repo, a behavior change and the
requirement rows that describe it belong in the **same PR**: edit
`requirements/<matrix>.md`, run `npm run requirements`, and commit the
regenerated extract alongside the implementation.

qcthat itself doesn't support JS test frameworks yet; this issue-linked
naming convention future-proofs the evidence until full qcthat-compatible
reporting for the JS stack lands (tracked as
[obot.roadmap#15](https://github.com/jwildfire/obot.roadmap/issues/15)).

## Evidence pipeline

Each renderer module owns one evidence set: `docs/evidence/<module>/` holds
`evidence.json` plus the canonical screenshots. `npm run evidence` runs Vitest
and Playwright **once each** and routes every test record to its module by
test-file path:

- `tests/unit/<module>/**` → `<module>`
- `tests/e2e/<module>.spec.js` → `<module>`
- everything else (`site.spec.js`, `smoke.spec.js`, `tests/unit/main.test.js`,
  `tests/unit/evidence.test.js`, `tests/unit/api/`, `tests/unit/site/`) is
  shared scaffold evidence, included in **every** module's `evidence.json`

`<module>` must match a `module` entry in `site/config.json` (any status) —
that registry is the module universe, so plugging a new renderer in takes no
pipeline edits: add the config entry, name the test paths as above, and its
`docs/evidence/<module>/evidence.json` appears on the next `npm run evidence`.

In browser specs, capture evidence screenshots with the shared helper — the
module (and so the output directory) is derived from the spec's file name:

```js
import { captureEvidence } from './evidence.js';
await captureEvidence(page, 'SSP-CHART-001', 'baseline-scatter');
// → docs/evidence/shift-plot/SSP-CHART-001-baseline-scatter.png (from shift-plot.spec.js)
```

Baselines are canonical to the Linux CI runner: on Linux `captureEvidence` is
a visual-regression assertion; on macOS it writes a preview under
`test-results/evidence-preview/<module>/` instead. Refresh baselines with the
**evidence-update workflow** (Actions tab), which runs
`npm run evidence:update` on the canonical environment and commits
`docs/evidence/` back to the branch.

That run rewrites only the baselines whose capture now differs beyond the 2%
comparison limit. A visible change that stays under the limit leaves its
baseline stale. To rewrite named baselines whatever the difference, give the
workflow's optional `refresh` input a Playwright `--grep` pattern: after the
default run it reruns the matching tests with `--update-snapshots=all`, then
rebuilds `evidence.json`. Every other baseline is left as the default run left
it.

```bash
gh workflow run evidence-update.yml -R jwildfire/safety.viz --ref <branch> -f refresh='SH-CTRL-006'
```

Besides `module` and `records`, each `evidence.json` carries provenance in
three top-level keys — `generatedAt` (ISO timestamp), `environment`
(`{ os, node, playwright, chromium }` versions), and `run` (`{ id, url }` of
the GitHub Actions run, `null` for local runs). The freshness guard
(`npm run evidence:check`, run by CI) ignores provenance and compares only the
record set and pass/fail statuses, keyed by test title — so don't rename tests
without regenerating evidence.

Run by hand, `npm run evidence:check` runs both suites itself. CI runs each
suite once, in jobs of their own (see "How the check is laid out"), and its
gate hands the guard the two JSON reports:
`npm run evidence:check -- --vitest-json=<file> --playwright-json=<file>`.
Given the reports it runs no suite, and it exits with an error, naming the
file, on a report that is missing, empty or not a clean run of every test.

## The demo app

The demo app now lives in [study.viz](https://github.com/jwildfire/study.viz), at https://jwildfire.github.io/study.viz/, with its conventions, its tests and its requirement matrix (#438). This repository keeps the charts and the parts the app takes from them: the bundle in `dist/`, `src/tiers.js`, `src/status-label.js` and `src/data/schema/portfolio.json`, which study.viz copies. The docs site's Demo app link, and the two pages left at `demo/`, lead to the app on study.viz's site (#437).

A chart drawn with no page around it shows its status label itself, unless its host says it is showing one with a `data-sv-status-host` attribute. The rows of the label and of the ladder are in [`requirements/status-label.md`](requirements/status-label.md).

## Renderer definition of done

Per [obot.roadmap#21](https://github.com/jwildfire/obot.roadmap/issues/21), a
renderer module is **not done** — and its migration requirement is not
Released — until its entry on the
[docs site](https://jwildfire.github.io/safety.viz/) is complete:

- [ ] **Gallery card**: `site/config.json` entry flipped to `available`, with
      a hero screenshot chosen from the committed evidence set.
- [ ] **Rung of the status ladder**: the same entry says how far to trust the
      chart, as `tier`: `exploratory` (the default when `tier` is absent),
      `experimental` or `prototype`, in the order Qualified, Exploratory,
      Experimental, Prototype. Below Exploratory it also carries `tierNote`,
      the one sentence that says why, which the status label shows on the
      chart and on the docs site. Never `qualified`: nothing in safety.viz has been
      through qualification, and the build stops with a sentence if an entry
      says so. After changing a rung run `npm run tiers`, which writes the
      file the charts read their own rung from, and commit it;
      `npm run tiers:check` fails the check otherwise.
- [ ] **Live demo page**: mounts the committed `dist/` bundle against
      committed real example data (`site/data/`, built from the canonical
      pharmaverseadam CDISC Pilot 01 source — see
      [`docs/DATA_SOURCES.md`](docs/DATA_SOURCES.md)) with the full control
      panel active (`site/demo/<module>.js`).
- [ ] **Shared shell chrome**: the module renders into the shared layout from
      `src/shell.js` (collapsible `sv-*` control sidebar + main-column slots,
      see #17) rather than rolling its own shell or styles — enforced per
      available renderer by `tests/e2e/site.spec.js`.
- [ ] **Evidence page**: `docs/<module>-coverage.md` +
      `docs/evidence/<module>/` (evidence.json + screenshots) green for every
      matrix-routed row.
- [ ] **API reference**: JSDoc on the whole public surface —
      `npm run docs:api` fails on gaps — plus the schema-derived data
      contract.
- [ ] **R widget**: the renderer's `gsm.safety` widget is delivered — or its
      delivery is a **filed, milestoned requirement** on the hub, named in the
      renderer's own requirement from the start (@jwildfire, 2026-08-15:
      "Every renderer gets an R widget"; hub
      [obot.roadmap#164](https://github.com/jwildfire/obot.roadmap/issues/164)).
      An informal "widget follows later" does not satisfy this pillar;
      gsm.safety's `safety-viz-parity` CI enforces it against every release,
      with `.github/parity-allowlist.yaml` there holding the cited deferrals.

`npm run site` must build clean (it validates internal links and screenshot
references), and the renderer's requirement moves to Released on the hub board
only after the site entry deploys.
