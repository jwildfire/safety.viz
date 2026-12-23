// Settings defaults + merge for the hep-explorer module (#43). Mirrors the
// outlier-explorer's configure.js shape (DEFAULT_SETTINGS + syncSettings),
// extended for the eDISH/mDISH hepatotoxicity explorer the original
// SafetyGraphics hep-explorer exposes: the four liver measures (ALT/AST/TB/ALP)
// mapped from the TEST column, the ×ULN / ×Baseline display modes, the Hy's-Law
// quadrant cutpoints, and the R-Ratio / timing controls. Field-list settings
// (filters, groups, details) accept column-name strings or { value_col, label }
// specs. Requirement IDs use the condensed HEP-* scheme (HEP-CTRL-*, HEP-DISPLAY-*,
// HEP-QUAD-*, HEP-DATA-*).

/** The "no grouping" sentinel value for the color-by control (HEP-CTRL-009). */
import { normalizeFilterSpec } from '../filters.js';
import { resolveScreen } from '../hep-core/quadrants.js';
import { normalizeXAxis } from '../x-axis.js';

/**
 * The view the time slider opens on when `x_axis` names no default
 * (HEP-XAX-001): Study day, because the playback was a study-day animation
 * before the toggle and a reviewer watching a liver event unfold reads it in
 * days.
 * @type {string}
 */
export const X_AXIS_DEFAULT = 'day';

export const GROUP_NONE = 'hep_none';

/**
 * Standardization / display modes offered by the Display Type control
 * (HEP-DISPLAY-001). `relative_uln` ("eDISH") divides each value by its ULN;
 * `relative_baseline` ("mDISH") divides by the participant's baseline value.
 * @type {Array<{value: string, label: string}>}
 */
export const DISPLAY_MODES = [
  { value: 'relative_uln', label: 'Upper limit of normal adjusted (eDISH)' },
  { value: 'relative_baseline', label: 'Baseline adjusted (mDISH)' }
];

/**
 * Top-level view modes offered by the View control (HEP-COMP-006, HEP-MIG-001).
 * `scatter` is the classic one-point-per-participant eDISH/mDISH scatter;
 * `migration` is the bidirectional baseline → peak on-treatment Sankey with its
 * per-arm cross tables (Amirzadegan et al., Drug Safety 2025, Fig 3);
 * `composite` is the baseline-referenced composite plot (Tesfaldet et al., Drug
 * Safety 2024, and the same paper's Fig 4) for subjects with abnormal baseline
 * liver tests — pretreatment and on-treatment eDISH panels, a four-panel
 * ×Baseline shift plot, and a migration table.
 *
 * The order is the paper's own, and it is also the direction of the two-step
 * hand-off: the Sankey categorizes and compares arms, then carries a selected
 * flow into the composite plot for individual case review (HEP-STEP-003).
 * @type {Array<{value: string, label: string}>}
 */
export const VIEW_MODES = [
  { value: 'scatter', label: 'eDISH / mDISH scatter' },
  { value: 'migration', label: 'Migration (Sankey)' },
  { value: 'composite', label: 'Composite plot (baseline-referenced)' }
];

/**
 * The two DILI screens offered by the Screen control (HEP-AP-006): eDISH, the
 * hepatocellular screen (ALT against bilirubin), and eDISH-AP, the cholestatic
 * screen (ALP against bilirubin) from FDA's hepatology review for fitusiran
 * (NDA 219019, 2025). The quadrant sets behind them live in
 * src/hep-core/quadrants.js (QUADRANT_SETS).
 * @type {Array<{value: string, label: string}>}
 */
export const SCREEN_OPTIONS = [
  { value: 'hepatocellular', label: 'eDISH (hepatocellular)' },
  { value: 'cholestatic', label: 'eDISH-AP (cholestatic)' }
];

/** Axis-type options for the Axis Type control (HEP-CTRL-006). */
export const AXIS_TYPES = ['linear', 'log'];

/**
 * Log-base options for the Log Base control (HEP-CTRL-017), offered only while
 * the Axis Type is `log`. Base 10 is the conventional decade axis; base 2 puts
 * a gridline at every doubling, which is the reading clinicians ask for on
 * fold-change data — "each unit increase is an X-fold increase on the original
 * scale" (SafetyGraphics/hep-explorer#112).
 * @type {Array<{value: number, label: string}>}
 */
export const LOG_BASES = [
  { value: 10, label: 'log10 (decades)' },
  { value: 2, label: 'log2 (doublings)' }
];

/**
 * Point-size options for the Point Size control: a uniform radius, or scaled by
 * the participant R-Ratio or nR-Ratio (HEP-CTRL-007, nrRatio added with #334).
 */
export const POINT_SIZE_OPTIONS = ['Uniform', 'rRatio', 'nrRatio'];

// The four liver measures (MEASURE_KEYS) and the Hy's-Law cutpoint resolver
// (cutFor) moved VERBATIM to src/hep-core/rows.js in safety.viz#98 so the
// participant-profile module (PPRF-1) consumes them without importing this
// renderer file. Re-exported here so every existing hep-explorer caller keeps
// its original import path, identity-equal to the hep-core binding.
export { MEASURE_KEYS, cutFor } from '../hep-core/rows.js';

/**
 * Rendering and data-mapping settings for the hep-explorer module. Every key
 * has a default in DEFAULT_SETTINGS; callers pass only the overrides they need
 * and syncSettings fills in the rest. Field-list settings (filters, groups,
 * details) accept column-name strings or spec objects, singly or as an array.
 * The flat snake_case keys replace the original renderer's nested
 * `settings.measure.{x,y}` / `settings.x` / `settings.y` webcharts config; the
 * mapping is documented in docs/hep-explorer-coverage.md.
 * @typedef {Object} HepExplorerSettings
 * @property {string} [id_col='USUBJID'] Participant identifier column; drives the one-point-per-participant scatter, the participant counts, and the linked listing (HEP-DATA-001).
 * @property {string} [measure_col='TEST'] Column holding the measure name; required in the data. Rows are matched to the ALT/AST/TB/ALP keys via measure_values (HEP-DATA-002).
 * @property {string} [value_col='STRESN'] Column holding the numeric result; required in the data. Rows with missing or non-numeric values are removed with a console warning (HEP-DATA-003).
 * @property {string} [unit_col='STRESU'] Optional unit column, appended to measure labels and shown in the linked listing.
 * @property {string} [normal_col_high='STNRHI'] Upper-limit-of-normal (ULN) column; required in the data — the ×ULN standardization divides each value by it (HEP-DISPLAY-002).
 * @property {?string} [normal_col_low='STNRLO'] Optional lower-limit-of-normal column, carried into the linked listing.
 * @property {?string} [studyday_col='DY'] Optional study-day column; drives the day_diff timing test and the visit-path ordering. A given `x_axis` day option's column takes its place. When the data has no study day the timing test is not evaluated — every point is drawn as a cross and the footnote says why — and a per-participant per-measure input-order sequence is derived for the visit path (HEP-SELECT-004, HEP-DATA-004, HEP-XAX-007).
 * @property {?string} [visit_col='VISIT'] Optional categorical visit column; labels the visit-path overlay and pairs the X/Y trajectory points (HEP-SELECT-003).
 * @property {?string} [visitn_col='VISITNUM'] Optional numeric visit column; orders visit-keyed series when present. Without `x_axis`, the time slider's Visit view needs it: with it null, Visit is greyed (#384).
 * @property {?Object} [x_axis=null] The x-axis toggle for the time slider beneath the scatter, the same shape every chart takes: `{ options: [{ key: 'visit', col: 'VISITNUM', label_col: 'VISIT', type: 'ordinal', title: 'Visit' }, { key: 'day', col: 'DY', type: 'linear', title: 'Study day' }], default: 'day' }`. In Visit view the slider and the play-through step through the visits in visit-number order; in Study day view they step through the study days. The default view is Study day. When null it is built from `visitn_col`, `visit_col` and `studyday_col`; when given, its day option's column is the study-day column every day-based reading uses — the 30-day timing test whatever the view, the tooltips and the visit path — falling back to `studyday_col` when it has no day option (HEP-XAX-001..003).
 * @property {?string} [arm_col='ARM'] Treatment-arm column, structural for the migration view — it decides which side of the centre column a participant's flow leaves from. Auto-detected across ARM, ACTARM, TRT01A, TREATMENT and TRTA when the named column is absent; deliberately not a globally required column, so arm-less data still renders the scatter and composite views (HEP-ARM-001).
 * @property {?string} [placebo_arm=null] Arm value plotted on the left (placebo) side of the migration Sankey; when null it is auto-detected by matching the arm values against /placebo|control/i (HEP-ARM-002).
 * @property {?Array<string>} [active_arms=null] Arm values plotted on the right (active) side; when null every non-placebo arm pools right and the pooled arms are named in the notes (HEP-ARM-003).
 * @property {?string} [baseline_col=null] Optional baseline-flag column (e.g. ABLFL). When supplied, the flagged record is the baseline, outranking the day-0-else-earliest heuristic (HEP-CORE-003).
 * @property {string} [baseline_value='Y'] The value of baseline_col that marks the baseline record (HEP-CORE-003).
 * @property {number} [jaundice_uln=2] New-onset-jaundice threshold on the total-bilirubin ×ULN scale: flagged when baseline is at or below it and the on-treatment maximum exceeds it. Defaults to the composite plot's bilirubin cutpoint so the flag and the quadrants stay mutually consistent (HEP-CORE-006).
 * @property {boolean} [hide_unchanged=false] Migration view: suppress the diagonal (no-migration) ribbons; the hidden participant count stays in the notes and the cross tables (HEP-MIG-013).
 * @property {boolean} [unscheduled_visits=true] Include records taken at an unscheduled visit — matched by unscheduled_visit_values, else by unscheduled_visit_pattern, against visit_col — in the baseline and peak reduction. Defaults to TRUE, diverging deliberately from results-over-time's `false`: an unscheduled draw in a hepatic study is often the draw a suspected injury prompted, so excluding it by default would hide the very peak that caused the visit. Turning it off re-derives every baseline and peak from the scheduled records alone, and a participant left with no retained record leaves the chart (HEP-CTRL-018, HEP-DATA-013).
 * @property {string} [unscheduled_visit_pattern='/unscheduled|early termination/i'] Regular expression, in /source/flags string form, identifying an unscheduled visit; parity with results-over-time's setting of the same name (HEP-DATA-013).
 * @property {?Array<string>} [unscheduled_visit_values=null] Explicit list of unscheduled visit names; takes precedence over unscheduled_visit_pattern when set (HEP-DATA-013).
 * @property {Object} [measure_values] Map of the short measure key (ALT/AST/TB/ALP) to the full TEST string in the data; controls present the short keys but resolve rows via these strings (HEP-DATA-002).
 * @property {string} [x_default='ALT'] Measure plotted on the x-axis on first render (HEP-CTRL-001).
 * @property {string} [y_default='TB'] Measure plotted on the y-axis on first render (HEP-CTRL-002).
 * @property {string[]} [x_options=['ALT','AST','TB','ALP']] Measures offered by the X-axis Measure control (HEP-CTRL-001).
 * @property {string[]} [y_options=['TB']] Measures offered by the Y-axis Measure control; when only one option the control is dropped (HEP-CTRL-002).
 * @property {Object} [cuts] Per-measure Hy's-Law cutpoints keyed by measure then display mode; a `defaults` entry back-fills any measure without its own cuts (HEP-QUAD-001).
 * @property {string} [screen='hepatocellular'] Initial DILI screen: `hepatocellular` (eDISH — ALT against total bilirubin) or `cholestatic` (eDISH-AP — ALP against total bilirubin, cut at 2×ULN, with the cholestatic quadrant names in the scatter, the migration Sankey and the composite plot). On the scatter the screen follows the X-axis Measure: choosing eDISH-AP puts ALP on x, and choosing ALP on x is eDISH-AP. Unknown values fall back to `hepatocellular` (HEP-AP-006).
 * @property {string} [view='scatter'] Initial view mode: `scatter` (eDISH/mDISH scatter), `migration` (the bidirectional baseline → on-treatment Sankey with per-arm cross tables), or `composite` (baseline-referenced composite plot for abnormal-baseline subjects) (HEP-COMP-006, HEP-MIG-001).
 * @property {?string} [group_order_col=null] Numeric companion column (e.g. `TRTN` beside `TRT`) that orders the colour-by legend; null leaves the groups alphabetical (HEP-CTRL-015).
 * @property {Object} [imputation_methods] Below-LLOQ handling per measure key: `data-driven` (limit = the smallest positive recorded value), `user-defined` (limit from imputation_values), or `drop` (remove non-positive records). Defaults to `data-driven` for ALT, AST, TB and ALP, matching the original renderer (HEP-IMPUTE-001).
 * @property {?Object} [imputation_values=null] Per-measure lower limits of quantitation, used by the `user-defined` method (HEP-IMPUTE-001).
 * @property {string} [quadrant_labels='shown'] Whether the scatter draws the four quadrant corner labels: `shown` or `hidden` (HEP-QUAD-007).
 * @property {number} [log_base=10] Gridline base for a logarithmic axis: 10 (decades) or 2 (doublings). Only in force while the Axis Type is `log`; the axis POSITIONS are unchanged by it, the gridlines and their labels are not (HEP-CTRL-017).
 * @property {string} [marginals='box_rug'] Marginal distributions drawn beside the eDISH scatter: `box_rug` (marginal box plots and axis rugs), `box`, `rug`, or `none` (HEP-MARG-001, HEP-MARG-002, HEP-MARG-003).
 * @property {number} [visit_window=30] Timing window (days): points whose peak-X and peak-Y days are within this many days render filled, else hollow (HEP-CTRL-008, HEP-DISPLAY-005).
 * @property {boolean} [profile=true] Mount the shared participant-profile module (header, labs-over-time spaghetti, measure table) in the shell's rail slot beside the chart, driven by every selection path via the participantsSelected event; false restores the pre-#98 behaviour of no drill-down block (#98, PPRF-7; obot.roadmap#75 moved the mount from the dock to the rail).
 * @property {?Array<string|Object>} [profile_details=null] Demographic columns for the railed profile's header, as names or { value_col, label } specs; null falls back to the caller's own `details` value. Use this when `details` is configured for the linked listing rather than demographics (#98, PPRF-2).
 * @property {?string} [participantProfileURL=null] Optional link-out URL for the railed profile's header, templated by every literal `{id}` token (#98, PPRF-2, closes #53).
 * @property {boolean} [calculate_palt=false] Opt in to computing the P_ALT hepatocyte-loss estimate (Chung et al., PMID 30303523) from each participant's ALT trajectory when `p_alt_col` supplies none; shown in the railed profile's header with the arithmetic behind it (HEP-PALT-001). Off by default because the estimate assumes ALT in IU/L and a study-day axis dense enough for a trapezoidal AUC.
 * @property {?string} [p_alt_col=null] Optional column carrying a pre-computed P_ALT shown in the railed profile's header; passed through where present, never computed client-side (#98, PPRF-2).
 * @property {number[]} [measureBounds=[0.01, 0.99]] Population-extent quantiles for the railed profile's sparkline / inset guides (#98, PPRF-4; parity with the original renderer's measureBounds).
 * @property {boolean} [r_ratio_filter=true] Whether to render the R-Ratio range filter control (HEP-CTRL-010).
 * @property {number[]} [r_ratio=[0,null]] Initial R-Ratio [min, max] range; a null max is resolved from the data on first render (HEP-CTRL-010).
 * @property {Array<string|Object>} [filters=[]] Filter controls: column names or { value_col, label } specs. Filters whose column is absent from the data are dropped with a console warning (HEP-CTRL-011). Filter specs take `{ value_col, label, start, all, multiple }`: `start` is the opening selection (an array for a `multiple` filter, and a start of `0` or `false` is a real value, not an absent one); `all` controls the "All" option and defaults to true whether or not a start is given — pass `all: false` to remove it, and the filter then always holds one value, the first unless `start` names another; a start value the data lacks is dropped with a console warning; `multiple: true` renders a checkbox multiselect whose state is null (everything) or an array of values (#136).
 * @property {Array<string|Object>} [groups=[]] Color-by options; a "None" option is always offered first (HEP-CTRL-009).
 * @property {string} [group_by='hep_none'] Column the points are colored by on first render; 'hep_none' disables grouping.
 * @property {?Array<string|Object>} [details=null] Columns for the linked participant listing; when null, defaults derive from the measure/day/value mappings (HEP-SELECT-006).
 * @property {number} [page_size=10] Rows per page in the linked participant listing.
 * @property {string} [width='100%'] Widget width, carried over for the R widget bindings; the shell always spans its container.
 * @property {number} [height=460] Chart-area height in pixels, carried over for the R widget bindings; the shell fixes the chart-area height.
 */

/**
 * Built-in defaults for every hep-explorer setting; syncSettings merges caller
 * overrides onto these. Cutpoint defaults reproduce the original renderer's
 * settings.cuts: TB 2×ULN / 4.8×Baseline, ALP 3.8×Baseline, rRatio 5/5, and a
 * `defaults` fallback of 3×ULN / 3.8×Baseline used by ALT, AST, and any
 * unlisted measure — so the default eDISH view is ALT ≥ 3×ULN vs TB ≥ 2×ULN
 * (HEP-QUAD-001). ALP's ×ULN cut is 2, not the original renderer's 1: with ALP
 * on x the scatter is eDISH-AP, and 2×ULN is the usual threshold for
 * cholestatic injury (HEP-AP-006).
 * @type {HepExplorerSettings}
 */
export const DEFAULT_SETTINGS = {
  id_col: 'USUBJID',
  measure_col: 'TEST',
  value_col: 'STRESN',
  unit_col: 'STRESU',
  normal_col_high: 'STNRHI',
  normal_col_low: 'STNRLO',
  studyday_col: 'DY',
  visit_col: 'VISIT',
  visitn_col: 'VISITNUM',
  x_axis: null,
  arm_col: 'ARM',
  placebo_arm: null,
  active_arms: null,
  baseline_col: null,
  baseline_value: 'Y',
  // Defaults to BILI_ULN_CUT (2) from src/hep-core/quadrants.js so a new-onset
  // jaundice flag and a Cholestasis/Hy's-Law classification can never disagree.
  jaundice_uln: 2,
  hide_unchanged: false,
  unscheduled_visits: true,
  unscheduled_visit_pattern: '/unscheduled|early termination/i',
  unscheduled_visit_values: null,
  measure_values: {
    ALT: 'Aminotransferase, alanine (ALT)',
    AST: 'Aminotransferase, aspartate (AST)',
    TB: 'Total Bilirubin',
    ALP: 'Alkaline phosphatase (ALP)'
  },
  screen: 'hepatocellular',
  view: 'scatter',
  x_default: 'ALT',
  y_default: 'TB',
  x_options: ['ALT', 'AST', 'TB', 'ALP'],
  y_options: ['TB'],
  cuts: {
    TB: { relative_uln: 2, relative_baseline: 4.8 },
    ALP: { relative_uln: 2, relative_baseline: 3.8 },
    rRatio: { relative_uln: 5, relative_baseline: 5 },
    defaults: { relative_uln: 3, relative_baseline: 3.8 }
  },
  group_order_col: null,
  imputation_methods: {
    ALT: 'data-driven',
    AST: 'data-driven',
    TB: 'data-driven',
    ALP: 'data-driven'
  },
  imputation_values: null,
  quadrant_labels: 'shown',
  log_base: 10,
  marginals: 'box_rug',
  visit_window: 30,
  profile: true,
  profile_details: null,
  participantProfileURL: null,
  p_alt_col: null,
  calculate_palt: false,
  measureBounds: [0.01, 0.99],
  r_ratio_filter: true,
  r_ratio: [0, null],
  filters: [],
  groups: [],
  group_by: GROUP_NONE,
  details: null,
  page_size: 10,
  width: '100%',
  height: 460
};

/**
 * Normalize a single value or nullish to an array.
 * @private
 */
export function arrayify(value) {
  if (value === undefined || value === null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Normalize a column name or spec object to { value_col, label, ...extra },
 * preserving extra keys (e.g. a filter's start value).
 * @private
 */
export function fieldSpec(value, fallbackLabel) {
  if (typeof value === 'string') return { value_col: value, label: fallbackLabel || value };
  return { ...value, value_col: value.value_col, label: value.label || value.value_col };
}

/**
 * Merge caller settings onto DEFAULT_SETTINGS and normalize them: field lists
 * become spec arrays, the group list always offers None, group_by falls back
 * when its column is not offered, cuts and measure_values deep-merge onto the
 * defaults (so a partial override still back-fills every measure), and the
 * measure-option lists are coerced to arrays.
 * @param {HepExplorerSettings} settings Caller overrides; pass {} for the defaults.
 * @returns {HepExplorerSettings} The merged, normalized settings.
 */
export function syncSettings(settings) {
  const synced = { ...DEFAULT_SETTINGS, ...settings };

  synced.filters = arrayify(synced.filters)
    .map((value) => normalizeFilterSpec(value))
    .filter((d) => d.value_col);

  const defaultGroup = { value_col: GROUP_NONE, label: 'None' };
  synced.groups = [
    defaultGroup,
    ...arrayify(synced.groups)
      .map((value) => fieldSpec(value))
      .filter((d) => d.value_col)
  ];
  if (synced.group_by && !synced.groups.some((group) => group.value_col === synced.group_by)) {
    synced.groups.push({ value_col: synced.group_by, label: synced.group_by });
  }
  synced.group_by = synced.groups.some((group) => group.value_col === synced.group_by)
    ? synced.group_by
    : synced.groups[0].value_col;

  synced.details = arrayify(synced.details)
    .map((value) => fieldSpec(value))
    .filter((d) => d.value_col);

  synced.x_options = arrayify(synced.x_options);
  synced.y_options = arrayify(synced.y_options);

  synced.measure_values = {
    ...DEFAULT_SETTINGS.measure_values,
    ...(settings.measure_values || {})
  };

  const cutKeys = new Set([
    ...Object.keys(DEFAULT_SETTINGS.cuts),
    ...Object.keys(settings.cuts || {})
  ]);
  const mergedCuts = {};
  cutKeys.forEach((key) => {
    mergedCuts[key] = {
      ...(DEFAULT_SETTINGS.cuts[key] || {}),
      ...((settings.cuts || {})[key] || {})
    };
  });
  synced.cuts = mergedCuts;

  synced.screen = resolveScreen(synced.screen);

  synced.r_ratio = arrayify(synced.r_ratio);
  if (synced.r_ratio.length < 2) synced.r_ratio = [0, null];

  // Arm designation (HEP-ARM-003): a single active arm may be given as a bare
  // string; an empty list means "not designated" and falls back to null, i.e.
  // every non-placebo arm pools onto the active side, rather than leaving the
  // active side silently empty.
  const activeArms = arrayify(synced.active_arms).map(String);
  synced.active_arms = activeArms.length ? activeArms : null;
  synced.placebo_arm =
    synced.placebo_arm === undefined || synced.placebo_arm === null || synced.placebo_arm === ''
      ? null
      : String(synced.placebo_arm);

  synced.jaundice_uln = Number.isFinite(Number(synced.jaundice_uln))
    ? Number(synced.jaundice_uln)
    : DEFAULT_SETTINGS.jaundice_uln;
  synced.hide_unchanged = Boolean(synced.hide_unchanged);
  synced.profile = Boolean(synced.profile);

  // Railed-profile pass-throughs (#98): profile_details normalizes to a spec
  // array only when provided (null keeps the details fallback), and
  // measureBounds is coerced back to a two-quantile array.
  synced.profile_details =
    synced.profile_details === undefined || synced.profile_details === null
      ? null
      : arrayify(synced.profile_details)
          .map((value) => fieldSpec(value))
          .filter((d) => d.value_col);
  const bounds = arrayify(synced.measureBounds).map(Number).filter(Number.isFinite);
  synced.measureBounds = bounds.length === 2 ? bounds : [...DEFAULT_SETTINGS.measureBounds];

  // The x-axis toggle (HEP-XAX-001): a given x_axis names the study-day column
  // through its day option, so every day-based reading — the timing test, the
  // tooltips, the playback in Study day view — reads the column the toggle
  // plots, never one beside it. Without a day option, studyday_col stands.
  const day = timeAxis(synced).options.find((entry) => entry.key === 'day');
  if (synced.x_axis && day && day.col) synced.studyday_col = day.col;

  return synced;
}

/**
 * The time slider's x-axis setting in its full shape (HEP-XAX-001): the
 * caller's `x_axis`, or one built from `visitn_col`, `visit_col` and
 * `studyday_col`, defaulting to Study day. Both a Visit and a Study day option
 * are always present; one with no column is offered greyed out.
 * @param {HepExplorerSettings} settings Normalized settings.
 * @returns {{options: Object[], default: string}} The normalized x-axis setting.
 */
export function timeAxis(settings) {
  const axis = normalizeXAxis(settings, { fallback: X_AXIS_DEFAULT });
  // Both views are always offered, so a missing one is greyed out with its
  // reason rather than silently absent: "No study day in this data" is what
  // tells a reader why the timing test was not evaluated (HEP-XAX-007).
  ['visit', 'day'].forEach((key, index) => {
    if (axis.options.some((entry) => entry.key === key)) return;
    const missing = {
      key,
      col: null,
      label_col: null,
      type: key === 'day' ? 'linear' : 'ordinal',
      title: key === 'day' ? 'Study day' : 'Visit'
    };
    axis.options.splice(index === 0 ? 0 : axis.options.length, 0, missing);
  });
  return axis;
}
