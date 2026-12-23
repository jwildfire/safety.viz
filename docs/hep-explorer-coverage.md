# Hep-explorer requirement coverage

Traceability for the hep-explorer module (a Chart.js reimplementation of the
[SafetyGraphics/hep-explorer](https://github.com/SafetyGraphics/hep-explorer)
eDISH hepatotoxicity explorer matching its core behavior, under
[#43](https://github.com/jwildfire/safety.viz/issues/43)), per the convention
in [CONTRIBUTING.md](../CONTRIBUTING.md). Requirement IDs use the module's
condensed **`HEP-*`** scheme cited in the source and test names — `HEP-CHART-*`
(scatter/axes), `HEP-QUAD-*` (quadrants/cutpoints), `HEP-CTRL-*` (controls),
`HEP-DISPLAY-*` (eDISH/mDISH standardization), `HEP-SELECT-*` (participant
detail/visit path), `HEP-DATA-*` (data contract/cleaning), `HEP-API-*`
(lifecycle/events), and `HEP-COMP-*` (the composite plot for abnormal-baseline
subjects, [#67](https://github.com/jwildfire/safety.viz/issues/67)). A reviewed source requirement matrix (`hep-explorer.md` in
the requirements repo) is not yet published, so the source-matrix column is
pending; each row lists the module IDs its test covers.

## Browser evidence (Playwright — `tests/e2e/hep-explorer.spec.js`)

| Requirement ID                                      | Source matrix rows | Issue | Test                                                                                                                                            |
| --------------------------------------------------- | ------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| HEP-CTRL-001/002/006/007/008/009/010/011/012        | —                  | #43   | renders the full control panel                                                                                                                  |
| HEP-DATA-001, HEP-CTRL-011                          | —                  | #43   | participant note reports N and % and updates on filter                                                                                          |
| HEP-DATA-003                                        | —                  | #43   | missing and non-numeric results are dropped with a reported count and note                                                                      |
| HEP-QUAD-002/003/004/005                            | —                  | #43   | quadrant cut-lines classify one participant per quadrant and drive the summary table                                                            |
| HEP-MARG-001/002/003                                | —                  | #47   | marginal box plots and axis rugs summarize each measure beside the cloud                                                                        |
| HEP-QUAD-007/008, HEP-CTRL-013/014, HEP-CAUTION-001 | —                  | #54   | the labels, the legend and the caution say what the chart means                                                                                 |
| HEP-QUAD-006                                        | —                  | #45   | the cut-lines can be dragged, reclassifying live and writing back to the inputs                                                                 |
| HEP-QUAD-001/004                                    | —                  | #43   | changing the x-axis reference line reclassifies the quadrants                                                                                   |
| HEP-DISPLAY-001/002, HEP-CHART-002                  | —                  | #43   | the display toggle switches eDISH and mDISH axis titles and cutpoints                                                                           |
| HEP-SELECT-001/002/003/005/006                      | —                  | #43   | clicking a point draws the visit path, detail panels, and linked listing                                                                        |
| HEP-ANIM-001/003/006/007                            | —                  | #46   | the study-day playback bar scrubs the cloud through time and resets back to the peaks                                                           |
| HEP-ANIM-004/005/008                                | —                  | #46   | the play control runs the animation, leaves motion trails, and yields to a scrub                                                                |
| HEP-SELECT-008                                      | —                  | #48   | the selected participant's measure table draws a sparkline per row and expands it into a full chart                                             |
| HEP-PALT-001/003                                    | —                  | #49   | the opted-in P_ALT estimate is shown in the profile header with the arithmetic behind it                                                        |
| HEP-SELECT-002                                      | —                  | #43   | selecting a second participant without a background click destroys the prior detail chart (no Chart.js leak)                                    |
| HEP-SELECT-007                                      | —                  | #43   | clicking the background clears the selection, detail panels, and listing                                                                        |
| HEP-SELECT-006                                      | —                  | #43   | changing Display Type while a participant is selected re-renders the coordinated panels in the new units                                        |
| HEP-CTRL-009                                        | —                  | #43   | grouping colors the points and renders a legend                                                                                                 |
| HEP-CTRL-006, HEP-CHART-003                         | —                  | #43   | the axis-type toggle switches both axes between linear and log                                                                                  |
| HEP-CTRL-017                                        | —                  | #54   | the log base picker appears with the log axis and moves the gridlines to every doubling                                                         |
| HEP-AXIS-001/002/003/004                            | —                  | #54   | each axis carries editable limits that seed from the domain in force                                                                            |
| HEP-CHART-004                                       | —                  | #43   | point tooltips list participant, R Ratio, nR Ratio, peaks with days, and the day difference                                                     |
| HEP-DISPLAY-008, HEP-CTRL-007/014, HEP-CHART-004    | —                  | #334  | Point Size can scale points by the nR ratio, which takes AST when it is the higher                                                              |
| HEP-AP-005/006/007/008                              | —                  | #344  | the Screen control switches the scatter, the migration Sankey and the composite plot to eDISH-AP: ALP on x at 2×ULN, cholestatic quadrant names |
| HEP-API-003                                         | —                  | #43   | participantsSelected fires on select and clear                                                                                                  |
| HEP-API-001                                         | —                  | #43   | lifecycle API supports init, setData, setSettings, render, resize, and destroy                                                                  |
| HEP-COMP-006                                        | —                  | #67   | opens on the composite view with a reduced control set                                                                                          |
| HEP-COMP-001/002/003                                | —                  | #67   | draws the eDISH panels, xBLN four-panel plot, and baseline-quadrant legend                                                                      |
| HEP-COMP-004/005                                    | —                  | #67   | migration table counts and by-arm concern summary                                                                                               |
| HEP-COMP-006                                        | —                  | #67   | the View control toggles between the composite and scatter views                                                                                |
| HEP-COMP-006                                        | —                  | #67   | degrades gracefully when baseline or on-treatment values are absent                                                                             |
| HEP-COMP-007                                        | —                  | #67   | hovering and clicking a point traces the participant across all panels                                                                          |
| HEP-COMP-008                                        | HEP-COMP-008       | #285  | two tables scroll sideways inside their own boxes and the page stays as wide as the viewport                                                    |
| HEP-MIG-001, HEP-MIG-014                            | —                  | #92   | the migration view renders BOTH an svg diagram and cross tables in the main column                                                              |
| HEP-MIG-002/003/010/015                             | —                  | #92   | geometry is stashed on the root, placebo runs left, active runs right, Hy's Law on top                                                          |
| HEP-ACC-001/002/003                                 | —                  | #92   | ribbons are named, focusable buttons activated by Enter and Space                                                                               |
| HEP-STEP-001/002/003                                | —                  | #92   | a ribbon click carries its participants into the composite plot                                                                                 |
| HEP-MIG-007                                         | —                  | #92   | clicking the centroid computed from $hepSankey selects that flow, so geometry and pointer agree                                                 |
| HEP-XTAB-001/002/004/005                            | —                  | #92   | per-arm cross tables agree with the ribbons and select the same participants                                                                    |
| HEP-STEP-005                                        | —                  | #92   | the Hy's Law self-flow raises the caution the paper acknowledges                                                                                |
| HEP-MIG-013                                         | —                  | #92   | the Hide unchanged control drops the diagonal ribbons and reports the hidden count                                                              |
| HEP-STEP-004                                        | —                  | #92   | a selection made in any view survives a switch to either other view                                                                             |
| HEP-ARM-004/005, HEP-DATA-012                       | —                  | #92   | the notes account for every participant the diagram cannot show                                                                                 |
| HEP-ARM-005                                         | —                  | #92   | the Migration option is disabled with an explanation when no arm column is mapped                                                               |
| HEP-MIG-017                                         | —                  | #92   | hovering a ribbon highlights it with both endpoint nodes and opens an HTML tooltip                                                              |
| HEP-ARM-007                                         | —                  | #92   | arm designation scopes the migration cohort only, not the scatter or composite views                                                            |
| HEP-CTRL-019 (Reset Chart)                          | HEP-CTRL-019       | #136  | reset restores the controls, preserving the view and measures                                                                                   |
| HEP-XAX-004/005                                     | —                  | #375  | the time slider steps by study day, then by visit after a switch                                                                                |

## Unit evidence (Vitest — `tests/unit/hep-explorer/`)

| Requirement ID                                                                                                                     | Source matrix rows                                      | Issue      | Test file                                         |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------- | ------------------------------------------------- |
| HEP-CTRL-001/002/006/007/008/009/010/011 (defaults, control specs)                                                                 | —                                                       | #43        | `configure.test.js`                               |
| HEP-QUAD-001, HEP-DATA-001/002, HEP-DISPLAY-001, HEP-SELECT-006 (cuts back-fill, mappings)                                         | —                                                       | #43        | `configure.test.js`                               |
| HEP-DATA-005 (schema required columns)                                                                                             | —                                                       | #43        | `checkInputs.test.js`                             |
| HEP-DATA-002/003/004 (measure resolution, cleaning)                                                                                | —                                                       | #43        | `structureData.test.js`                           |
| HEP-DISPLAY-001/002/003/004/007 (×ULN, ×Baseline, peaks, R-Ratio)                                                                  | —                                                       | #43        | `structureData.test.js`                           |
| HEP-DISPLAY-006 (display availability)                                                                                             | —                                                       | #55        | `availability.test.js`                            |
| HEP-CHART-001, HEP-CTRL-008/009/011 (points, timing, group, filters)                                                               | —                                                       | #43        | `structureData.test.js`                           |
| HEP-QUAD-004 (quadrant classification counts/percents)                                                                             | —                                                       | #43        | `structureData.test.js`                           |
| HEP-QUAD-006 (which cut-line the pointer holds, what a drag to a pixel means)                                                      | —                                                       | #45        | `cutDrag.test.js`                                 |
| HEP-ANIM-001..005 (day range, frames, position at a day, trails, duration)                                                         | —                                                       | #46        | `animation.test.js`                               |
| HEP-PALT-001/002/003 (AUC × peak^0.18 / 1e5, when it declines, the shown note)                                                     | —                                                       | #49        | `palt.test.js`                                    |
| HEP-SELECT-002/003/005 (drill-down series)                                                                                         | —                                                       | #43        | `structureData.test.js`                           |
| HEP-CHART-002/003/004, HEP-CTRL-006, HEP-DISPLAY-001 (domains, log, labels)                                                        | —                                                       | #43        | `getScales.test.js`                               |
| HEP-CTRL-017, HEP-AXIS-004 (log-base gridlines; limit overrides a chart may not draw)                                              | —                                                       | #54        | `getScales.test.js`                               |
| HEP-CHART-004, HEP-CTRL-009, HEP-QUAD-002, HEP-SELECT-001 (tooltip, palette, plugin)                                               | —                                                       | #43        | `getPlugins.test.js`                              |
| HEP-DISPLAY-008 (nR ratio: higher of ALT and AST over ALP, on each point)                                                          | —                                                       | #334       | `structureData.test.js`                           |
| HEP-AP-001/002/003/004/005/006 (eDISH-AP quadrant sets, classification, screen resolution, reduction, scatter labels, settings)    | —                                                       | #344       | `edish-ap.test.js`                                |
| HEP-CTRL-014, HEP-CHART-004 (the nrRatio note, the nR tooltip line)                                                                | —                                                       | #334       | `getPlugins.test.js`                              |
| HEP-DISPLAY-005 (filled or hollow on the demo study days: 131 of 318 hollow)                                                       | —                                                       | #365       | `demo-timing.test.js`                             |
| HEP-CTRL-007 (the nrRatio Point Size option)                                                                                       | —                                                       | #334       | `configure.test.js`                               |
| HEP-API-001 (module export)                                                                                                        | —                                                       | #43        | `export.test.js`                                  |
| HEP-COMP-001/002/003/004/005/006 (classification, migration, concern matrix, by-arm)                                               | —                                                       | #67        | `composite.test.js`                               |
| HEP-MIG-001..009, HEP-MIG-012/013/016 (Sankey geometry: stacking, shared scale, paths)                                             | —                                                       | #92        | `sankeyLayout.test.js`                            |
| HEP-MIG-004/008/010/011/013/014/015 (painting, labels, hover, tooltip, geometry stash)                                             | —                                                       | #92        | `migration-view.test.js`                          |
| HEP-XTAB-001..006 (per-arm cross tables, shading, ribbon/cell parity, composite untouched)                                         | —                                                       | #92        | `migration-view.test.js`                          |
| HEP-STEP-001/002/003/005 (selection, hand-off footnote, Hy's-Law caution)                                                          | —                                                       | #92        | `migration-view.test.js`                          |
| HEP-ARM-003/004/005/006, HEP-DATA-012 (arm scoping, degradation, exclusion notes)                                                  | —                                                       | #92        | `migration-view.test.js`                          |
| HEP-ACC-001/002/003 (ribbon role/name/keys, svg role and summary)                                                                  | —                                                       | #92        | `migration-view.test.js`                          |
| HEP-DOC-001 (the Clinical guide links its R / nR primary sources)                                                                  | —                                                       | #54        | `guide.test.js`                                   |
| HEP-FILT-001..004 (shared filter contract)                                                                                         | HEP-FILT-001, HEP-FILT-002, HEP-FILT-003, HEP-FILT-004  | #166       | `../shared/filter-contract.test.js`               |
| HEP-CTRL-018, HEP-DATA-013 (unscheduled visits)                                                                                    | HEP-CTRL-018, HEP-DATA-013                              | #136       | `unscheduled.test.js`, `unscheduled-note.test.js` |
| HEP-XAX-001..005 (the slider steps by visit or by study day, its label and its reset)                                              | —                                                       | #375       | `x-axis-slider.test.js`                           |
| HEP-XAX-006/007 (timing within, outside or not evaluated; crosses and the footnote)                                                | —                                                       | #376       | `timing.test.js`, `demo-timing.test.js`           |
| HEP-XAX-008 (Visit and Study day columns in the listing)                                                                           | —                                                       | #377       | `listing.test.js`                                 |
| PPRF-XAX-009, PPRF-XAX-010 (side panel opens on the slider's view, follows it and setSettings, and switching it leaves the slider) | PPRF-XAX-009, PPRF-XAX-010 (participant-profile matrix) | #370, #384 | `profile-adoption.test.js`                        |

## Source-matrix routing status

No reviewed source requirement matrix exists yet for this module (the config's
`hep-explorer.md` matrix link resolves once it is published in the requirements
repo), so routing is against the port spec's scope rather than matrix rows.

- **Implemented (`browser`/`unit` above):** the peak-vs-peak eDISH scatter
  (HEP-CHART-001), participant counts (HEP-CHART-002), axis domains including
  the cutpoints (HEP-CHART-003), point tooltips (HEP-CHART-004), the Hy's-Law
  quadrant cut-lines, labels, and live percents (HEP-QUAD-001..004) plus the
  quadrant summary table (HEP-QUAD-005), the full control panel — measure
  pickers, reference lines, display type, axis type, point size, timing window,
  grouping, filters, R-Ratio range, and reset (HEP-CTRL-001..012) — the
  ×ULN/×Baseline standardization with baseline and drop handling
  (HEP-DISPLAY-001..007), the coordinated participant drill-down: point
  selection with visit-path overlay, lab-over-time panel, measure summary
  table, and linked listing (HEP-SELECT-001..007), data cleaning and the data
  contract (HEP-DATA-001..005), the lifecycle API + `participantsSelected`
  event (HEP-API-001/003), and the baseline-referenced **composite plot** for
  subjects with abnormal baseline liver tests (Tesfaldet et al., Drug Safety 2024) — the pretreatment and peak on-treatment eDISH panels colored by
  baseline quadrant, the four-panel ×Baseline shift plot, the migration table
  with concern coding, the by-arm concern-vs-benefit summary, and the
  participant cross-linking that traces a hovered/clicked participant across
  every panel with an id header (HEP-COMP-001..007), and the **migration
  (Sankey) view** — Figure 3 of Amirzadegan et al., Drug Safety 2025 — with its
  mirrored three-column diagram (HEP-MIG-001..016), per-arm cross tables
  (HEP-XTAB-001..006), the two-step hand-off into the composite plot
  (HEP-STEP-001..005), arm designation and its exclusion notes
  (HEP-ARM-001..006, HEP-DATA-012), and keyboard/screen-reader access to every
  ribbon (HEP-ACC-001..003).

- **Deferred (follow-ups, not part of the coordinated-views claim):**
  draggable cut-lines (v1 uses the reference-line number inputs), the study-day
  animation with play/stop and motion trails, marginal box plots and axis rugs,
  per-row sparklines in the measure summary table and the sparkline
  drill-down (the lab-over-time panel covers the trajectory-over-time need),
  the exposure (EX domain) track and P_ALT hepatocyte estimate, CSV downloads
  of dropped rows/participants, population-profile links, and imputation of
  below-LLOQ values (v1 drops non-numeric results like the other modules).

## View-selector rollout (VIEW-2, #76)

The View selector (HEP-COMP-006) is now the shared shell builder [`renderViewSelector`](../src/shell.js) — the module-scoped `hep-view-*` CSS + builder were removed with no visual or behavioral change (option class names moved to the neutral `sv-view-*` namespace). See [view-selector-inventory.md](view-selector-inventory.md).
