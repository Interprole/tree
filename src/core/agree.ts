import type { AArrow, ANode, PosMods } from './ast';
import { buildTree, defaultBuildOptions } from './build';
import type { BuildOptions } from './build';
import * as E from './edits';
import { formatFeature, parseFeature } from './features';
import type { DFeature } from './features';
import { formatDoc } from './format';
import { analyseLabel } from './modes';
import type { DNode, DTree } from './model';
import { parse } from './parser';
import { parseRich, plain } from './richtext';

/* -------------------------------------------------------------------------- */
/*  1. Audited 9-Group Parametric Typology of Agree Theories                  */
/* -------------------------------------------------------------------------- */

export type AgreeLocus = 'syntactic' | 'two-step' | 'postsyntactic';
export type AgreeDirection = 'downward' | 'upward' | 'cyclic' | 'bidirectional';
export type UpwardTrigger = 'interpretability' | 'valuation-reverse' | 'accessibility';
export type CyclicExpansion = 'head-projection' | 'xp-projection';
export type BidirectionalPriority = 'down-first' | 'up-first' | 'simultaneous';

export type InterpretabilityLink = 'biconditional' | 'dissociated';

export type ProbeModel = 'single' | 'multiple' | 'interaction-satisfaction' | 'articulated' | 'probe-activation';
export type MultiProbeBehavior = 'independent' | 'composite' | 'ordered-stop' | 'ordered-pmc';
export type MultipleConstraints = 'unrestricted' | 'contiguous-matched';
export const BUILTIN_DYNAMIC_INTERACTION_OPTIONS = ['part', 'spkr', 'pl'] as const;
export type BuiltinDynamicInteractionOption = (typeof BUILTIN_DYNAMIC_INTERACTION_OPTIONS)[number];
export type DynamicInteractionSet = string;

export function parseDynamicInteraction(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const tok = part.trim().toLowerCase().replace(/\s+/g, '');
    if (!tok || tok === 'target-marked' || tok === 'off') continue;
    if (!seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  }
  return out;
}

export function formatDynamicInteraction(opts: Iterable<string>): DynamicInteractionSet {
  const seen = new Set<string>();
  const builtins: string[] = [];
  const custom: string[] = [];
  for (const raw of opts) {
    const tok = raw.trim().toLowerCase().replace(/[,\s]+/g, '');
    if (!tok || tok === 'target-marked' || tok === 'off' || seen.has(tok)) continue;
    seen.add(tok);
    if ((BUILTIN_DYNAMIC_INTERACTION_OPTIONS as readonly string[]).includes(tok)) builtins.push(tok);
    else custom.push(tok);
  }
  const orderedBuiltins = BUILTIN_DYNAMIC_INTERACTION_OPTIONS.filter((b) => builtins.includes(b));
  return [...orderedBuiltins, ...custom].join(',');
}

export function toggleDynamicInteraction(raw: string, opt: string): DynamicInteractionSet {
  const norm = opt.trim().toLowerCase().replace(/[,\s]+/g, '');
  if (!norm || norm === 'target-marked') return formatDynamicInteraction(parseDynamicInteraction(raw));
  const next = new Set(parseDynamicInteraction(raw));
  if (next.has(norm)) next.delete(norm);
  else next.add(norm);
  return formatDynamicInteraction(next);
}

export function addDynamicInteraction(raw: string, token: string): DynamicInteractionSet {
  const norm = token.trim().toLowerCase().replace(/[,\s]+/g, '');
  if (!norm || norm === 'target-marked' || norm === 'off') return formatDynamicInteraction(parseDynamicInteraction(raw));
  const next = new Set(parseDynamicInteraction(raw));
  next.add(norm);
  return formatDynamicInteraction(next);
}
export type MultiGoalResolution = 'separate' | 'cumulative' | 'marked-wins';
export type ArticulatedDeactivation = 'some-is-enough' | 'all-or-nothing';
export type ArticulatedLogic = 'conjunctive' | 'disjunctive';

export type ValuationMechanism = 'copy' | 'sharing' | 'form-copy';
export type DefectiveGoalsMode = 'off' | 'incorporate';
export type NomCaseMode = 'off' | 'nom-agree' | 'nom-default';
export type AccCaseMode = 'off' | 'acc-v' | 'acc-dep';
export type ErgCaseMode = 'off' | 'erg-v' | 'erg-dep';
export type DatCaseMode = 'off' | 'dat-appl' | 'dat-dep';
export type CaseAssignmentOption =
  | 'nom-agree'
  | 'nom-default'
  | 'acc-v'
  | 'acc-dep'
  | 'erg-v'
  | 'erg-dep'
  | 'dat-appl'
  | 'dat-dep';
export const ALL_CASE_ASSIGNMENT_OPTIONS: readonly CaseAssignmentOption[] = [
  'nom-agree',
  'nom-default',
  'acc-v',
  'acc-dep',
  'erg-v',
  'erg-dep',
  'dat-appl',
  'dat-dep',
];
export type CaseAssignmentSet = string;

export interface CaseAssignmentConfig {
  nom: NomCaseMode;
  acc: AccCaseMode;
  erg: ErgCaseMode;
  dat: DatCaseMode;
  hasAnyDep: boolean;
}

export function parseCaseAssignment(raw: string): CaseAssignmentOption[] {
  const tokens = raw
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  const hasRawDepMech = tokens.includes('dependent-transitive') || tokens.includes('dependent-stack');
  const hasExplicitDepSlot = tokens.includes('acc-dep') || tokens.includes('erg-dep') || tokens.includes('dat-dep');
  const present = new Set<CaseAssignmentOption>();
  for (const tok of tokens) {
    if (tok === 'agree-nom') {
      present.add('nom-agree');
    } else if (tok === 'agree-acc') {
      present.add('acc-v');
    } else if (tok === 'agree-reflex') {
      present.add('nom-agree');
      if (!hasRawDepMech && !tokens.includes('acc-dep')) present.add('acc-v');
    } else if ((ALL_CASE_ASSIGNMENT_OPTIONS as readonly string[]).includes(tok)) {
      present.add(tok as CaseAssignmentOption);
    }
  }
  // Legacy bare dependent-transitive / dependent-stack without explicit slot tokens
  if (hasRawDepMech && !hasExplicitDepSlot) {
    if (!present.has('acc-v')) present.add('acc-dep');
    if (!present.has('erg-v')) present.add('erg-dep');
  }
  // Per-slot mutual exclusions (v cannot assign structural Agree to both ACC and ERG simultaneously)
  if (present.has('nom-agree') && present.has('nom-default')) present.delete('nom-agree');
  if (present.has('acc-v') && present.has('acc-dep')) present.delete('acc-v');
  if (present.has('erg-v') && present.has('erg-dep')) present.delete('erg-v');
  if (present.has('acc-v') && present.has('erg-v')) present.delete('acc-v');
  if (present.has('dat-appl') && present.has('dat-dep')) present.delete('dat-appl');
  return ALL_CASE_ASSIGNMENT_OPTIONS.filter((o) => present.has(o));
}

export function getCaseConfig(raw: string): CaseAssignmentConfig {
  const opts = new Set(parseCaseAssignment(raw));
  const nom: NomCaseMode = opts.has('nom-default')
    ? 'nom-default'
    : opts.has('nom-agree')
      ? 'nom-agree'
      : 'off';
  const acc: AccCaseMode = opts.has('acc-dep')
    ? 'acc-dep'
    : opts.has('acc-v')
      ? 'acc-v'
      : 'off';
  const erg: ErgCaseMode = opts.has('erg-dep')
    ? 'erg-dep'
    : opts.has('erg-v')
      ? 'erg-v'
      : 'off';
  const dat: DatCaseMode = opts.has('dat-dep')
    ? 'dat-dep'
    : opts.has('dat-appl')
      ? 'dat-appl'
      : 'off';
  const hasAnyDep = acc === 'acc-dep' || erg === 'erg-dep' || dat === 'dat-dep';
  return { nom, acc, erg, dat, hasAnyDep };
}

export function formatCaseAssignment(opts: Iterable<CaseAssignmentOption>): CaseAssignmentSet {
  const present = new Set(opts);
  return ALL_CASE_ASSIGNMENT_OPTIONS.filter((o) => present.has(o)).join(',');
}

export function setCaseConfig(
  raw: string,
  patch: Partial<Omit<CaseAssignmentConfig, 'hasAnyDep'>>,
): CaseAssignmentSet {
  const cur = getCaseConfig(raw);
  const nom = patch.nom ?? cur.nom;
  let acc = patch.acc ?? cur.acc;
  let erg = patch.erg ?? cur.erg;
  const dat = patch.dat ?? cur.dat;
  if (patch.acc === 'acc-v' && erg === 'erg-v') erg = 'off';
  else if (patch.erg === 'erg-v' && acc === 'acc-v') acc = 'off';
  const opts: CaseAssignmentOption[] = [];
  if (nom !== 'off') opts.push(nom);
  if (acc !== 'off') opts.push(acc);
  if (erg !== 'off') opts.push(erg);
  if (dat !== 'off') opts.push(dat);
  return formatCaseAssignment(opts);
}

export function toggleCaseAssignment(raw: string, opt: CaseAssignmentOption): CaseAssignmentSet {
  const cur = getCaseConfig(raw);
  switch (opt) {
    case 'nom-agree':
      return setCaseConfig(raw, { nom: cur.nom === 'nom-agree' ? 'off' : 'nom-agree' });
    case 'nom-default':
      return setCaseConfig(raw, { nom: cur.nom === 'nom-default' ? 'off' : 'nom-default' });
    case 'acc-v':
      return setCaseConfig(raw, { acc: cur.acc === 'acc-v' ? 'off' : 'acc-v' });
    case 'acc-dep':
      return setCaseConfig(raw, { acc: cur.acc === 'acc-dep' ? 'off' : 'acc-dep' });
    case 'erg-v':
      return setCaseConfig(raw, { erg: cur.erg === 'erg-v' ? 'off' : 'erg-v' });
    case 'erg-dep':
      return setCaseConfig(raw, { erg: cur.erg === 'erg-dep' ? 'off' : 'erg-dep' });
    case 'dat-appl':
      return setCaseConfig(raw, { dat: cur.dat === 'dat-appl' ? 'off' : 'dat-appl' });
    case 'dat-dep':
      return setCaseConfig(raw, { dat: cur.dat === 'dat-dep' ? 'off' : 'dat-dep' });
  }
}

export type CheckedMarking = 'strike-uninterpretable' | 'keep-plain';

export type SearchOrder = 'bfs' | 'dfs';
export type EquidistantSpecs = 'strict' | 'equidistant' | 'best-match';
export type LocalityModel = 'pic1' | 'pic2' | 'horizons' | 'none';
export type PhaseHead = 'C' | 'v' | 'D' | 'P';
export const ALL_PHASE_HEADS: readonly PhaseHead[] = ['C', 'v', 'D', 'P'];
export type PhaseHeadSet = string;

export function parsePhaseHeads(raw: string): PhaseHead[] {
  const present = new Set(
    raw
      .split(',')
      .map((x) => x.trim())
      .filter((x): x is PhaseHead => (ALL_PHASE_HEADS as readonly string[]).includes(x)),
  );
  return ALL_PHASE_HEADS.filter((h) => present.has(h));
}

export function formatPhaseHeads(heads: Iterable<PhaseHead>): PhaseHeadSet {
  const present = new Set(heads);
  return ALL_PHASE_HEADS.filter((h) => present.has(h)).join(',');
}

export function togglePhaseHead(raw: string, head: PhaseHead): PhaseHeadSet {
  const next = new Set(parsePhaseHeads(raw));
  if (next.has(head)) next.delete(head);
  else next.add(head);
  return formatPhaseHeads(next);
}
export type HorizonCategory = 'CP' | 'TP' | 'vP' | 'PP';
export type SpecifierOpacity = 'opaque-interior' | 'transparent';

export type ActivityCondition = 'active-only' | 'inactive-ok';
export type CaseDiscrimination = 'none' | 'unmarked-only' | 'unmarked-dependent';
export type InterventionModel = 'defective' | 'skip' | 'relativized';

export type FailureOutcome = 'crash' | 'default' | 'delete';
export type PersonLicensing = 'off' | 'plc-participant' | 'case-filter';

export type ConjunctionAgree = 'resolved-only' | 'highest' | 'closest';
export type AgreeMoveTiming = 'agree-before-move' | 'move-before-agree' | 'georgi-pii' | 'georgi-piii' | 'all-copies';

export interface AgreeSettings {
  // Group 1 — Modular locus
  locus: AgreeLocus;
  // Group 2 — Directionality
  direction: AgreeDirection;
  upwardTrigger: UpwardTrigger;
  cyclicExpansion: CyclicExpansion;
  bidirectionalPriority: BidirectionalPriority;
  // Group 3 — Feature system
  interpretabilityLink: InterpretabilityLink;
  // Group 4 — Probe & multi-goal behavior
  probeModel: ProbeModel;
  multiProbeBehavior: MultiProbeBehavior;
  multipleConstraints: MultipleConstraints;
  dynamicInteraction: DynamicInteractionSet;
  featureGluttony: boolean;
  articulatedDeactivation: ArticulatedDeactivation;
  // Group 5 — Valuation & feature effects
  valuationMechanism: ValuationMechanism;
  defectiveGoals: DefectiveGoalsMode;
  caseAssignment: CaseAssignmentSet;
  checkedMarking: CheckedMarking;
  // Group 6 — Minimal search & locality
  searchOrder: SearchOrder;
  equidistantSpecs: EquidistantSpecs;
  locality: LocalityModel;
  phaseHeads: PhaseHeadSet;
  horizonCategory: HorizonCategory;
  specifierOpacity: SpecifierOpacity;
  // Group 7 — Goal eligibility & intervention
  activityCondition: ActivityCondition;
  caseDiscrimination: CaseDiscrimination;
  intervention: InterventionModel;
  // Group 8 — Failure, defaults & licensing
  failureOutcome: FailureOutcome;
  defaultValue: string;
  personLicensing: PersonLicensing;
  // Group 9 — Conjunctions (&P) agreement
  conjunctionAgree: ConjunctionAgree;
  conjunctionConsistency: boolean;
  // Group 10 — Agree vs. Move timing
  agreeMoveTiming: AgreeMoveTiming;
}

export const defaultAgreeSettings: AgreeSettings = {
  locus: 'syntactic',
  direction: 'cyclic',
  upwardTrigger: 'interpretability',
  cyclicExpansion: 'head-projection',
  bidirectionalPriority: 'down-first',

  interpretabilityLink: 'dissociated',

  probeModel: 'single',
  multiProbeBehavior: 'independent',
  multipleConstraints: 'unrestricted',
  dynamicInteraction: '',
  featureGluttony: false,
  articulatedDeactivation: 'some-is-enough',

  valuationMechanism: 'copy',
  defectiveGoals: 'off',
  caseAssignment: '',
  checkedMarking: 'keep-plain',

  searchOrder: 'bfs',
  equidistantSpecs: 'strict',
  locality: 'pic1',
  phaseHeads: 'C,v',
  horizonCategory: 'CP',
  specifierOpacity: 'opaque-interior',

  activityCondition: 'inactive-ok',
  caseDiscrimination: 'unmarked-only',
  intervention: 'skip',

  failureOutcome: 'default',
  defaultValue: '3SG',
  personLicensing: 'off',

  conjunctionAgree: 'resolved-only',
  conjunctionConsistency: true,
  agreeMoveTiming: 'agree-before-move',
};

export interface AgreeControlVisibility {
  upwardTrigger: boolean;
  cyclicExpansion: boolean;
  bidirectionalPriority: boolean;
  interpretabilityLink: boolean;
  multipleConstraints: boolean;
  dynamicInteraction: boolean;
  featureGluttony: boolean;
  articulatedDeactivation: boolean;
  defectiveGoals: boolean;
  caseAssignment: boolean;
  searchOrder: boolean;
  equidistantSpecs: boolean;
  phaseHeads: boolean;
  horizonCategory: boolean;
  specifierOpacity: boolean;
  activityCondition: boolean;
  intervention: boolean;
  defaultValue: boolean;
  conjunctionClosest: boolean;
  conjunctionConsistency: boolean;
  agreeMoveTiming: boolean;
}

/** Single source of truth for conditional parameter gating (UI + engine + tests). */
export function visibleAgreeControls(s: AgreeSettings): AgreeControlVisibility {
  const activityVisible = s.locus !== 'postsyntactic' && s.valuationMechanism !== 'form-copy';
  const hasGoalEligibilityFilter =
    (activityVisible && s.activityCondition === 'active-only') || s.caseDiscrimination !== 'none';
  return {
    upwardTrigger: s.direction === 'upward',
    cyclicExpansion: s.direction === 'cyclic',
    bidirectionalPriority: s.direction === 'bidirectional',
    interpretabilityLink: s.valuationMechanism !== 'form-copy',
    multipleConstraints: s.probeModel === 'multiple',
    dynamicInteraction: s.probeModel === 'interaction-satisfaction',
    featureGluttony: s.probeModel !== 'single',
    articulatedDeactivation: s.probeModel === 'articulated',
    defectiveGoals: s.locus !== 'postsyntactic',
    caseAssignment: s.locus !== 'postsyntactic',
    searchOrder: s.direction !== 'upward',
    equidistantSpecs: s.direction !== 'upward',
    phaseHeads: s.locality === 'pic1' || s.locality === 'pic2',
    horizonCategory: s.locality === 'horizons',
    specifierOpacity: s.direction !== 'upward',
    activityCondition: activityVisible,
    intervention: hasGoalEligibilityFilter,
    defaultValue: s.failureOutcome === 'default',
    conjunctionClosest: s.locus !== 'syntactic',
    conjunctionConsistency: s.conjunctionAgree !== 'resolved-only',
    agreeMoveTiming: s.locus !== 'postsyntactic',
  };
}

/** Enforce hard cross-parameter invariants, migrate legacy snapshots, and return only the 31 current keys. */
export function normalizeAgreeSettings(raw: Partial<AgreeSettings> = {}): AgreeSettings {
  const r = raw as Record<string, unknown>;
  const s: AgreeSettings = {
    locus: (r.locus as AgreeLocus) ?? defaultAgreeSettings.locus,
    direction: (r.direction as AgreeDirection) ?? defaultAgreeSettings.direction,
    upwardTrigger: (r.upwardTrigger as UpwardTrigger) ?? defaultAgreeSettings.upwardTrigger,
    cyclicExpansion: (r.cyclicExpansion as CyclicExpansion) ?? defaultAgreeSettings.cyclicExpansion,
    bidirectionalPriority: (r.bidirectionalPriority as BidirectionalPriority) ?? defaultAgreeSettings.bidirectionalPriority,
    interpretabilityLink: (r.interpretabilityLink as InterpretabilityLink) ?? defaultAgreeSettings.interpretabilityLink,
    probeModel: (r.probeModel as ProbeModel) ?? defaultAgreeSettings.probeModel,
    multiProbeBehavior: (r.multiProbeBehavior as MultiProbeBehavior) ?? defaultAgreeSettings.multiProbeBehavior,
    multipleConstraints: (r.multipleConstraints as MultipleConstraints) ?? defaultAgreeSettings.multipleConstraints,
    dynamicInteraction: defaultAgreeSettings.dynamicInteraction,
    featureGluttony: typeof r.featureGluttony === 'boolean' ? r.featureGluttony : defaultAgreeSettings.featureGluttony,
    articulatedDeactivation: (r.articulatedDeactivation as ArticulatedDeactivation) ?? defaultAgreeSettings.articulatedDeactivation,
    valuationMechanism: (r.valuationMechanism as ValuationMechanism) ?? defaultAgreeSettings.valuationMechanism,
    defectiveGoals: (r.defectiveGoals as DefectiveGoalsMode) ?? defaultAgreeSettings.defectiveGoals,
    caseAssignment: defaultAgreeSettings.caseAssignment,
    checkedMarking: (r.checkedMarking as CheckedMarking) ?? defaultAgreeSettings.checkedMarking,
    searchOrder: (r.searchOrder as SearchOrder) ?? defaultAgreeSettings.searchOrder,
    equidistantSpecs: (r.equidistantSpecs as EquidistantSpecs) ?? defaultAgreeSettings.equidistantSpecs,
    locality: (r.locality as LocalityModel) ?? defaultAgreeSettings.locality,
    phaseHeads: typeof r.phaseHeads === 'string' ? r.phaseHeads : defaultAgreeSettings.phaseHeads,
    horizonCategory: (r.horizonCategory as HorizonCategory) ?? defaultAgreeSettings.horizonCategory,
    specifierOpacity: (r.specifierOpacity as SpecifierOpacity) ?? defaultAgreeSettings.specifierOpacity,
    activityCondition: (r.activityCondition as ActivityCondition) ?? defaultAgreeSettings.activityCondition,
    caseDiscrimination: (r.caseDiscrimination as CaseDiscrimination) ?? defaultAgreeSettings.caseDiscrimination,
    intervention: (r.intervention as InterventionModel) ?? defaultAgreeSettings.intervention,
    failureOutcome: (r.failureOutcome as FailureOutcome) ?? defaultAgreeSettings.failureOutcome,
    defaultValue: typeof r.defaultValue === 'string' ? r.defaultValue : defaultAgreeSettings.defaultValue,
    personLicensing: (r.personLicensing as PersonLicensing) ?? defaultAgreeSettings.personLicensing,
    conjunctionAgree: (r.conjunctionAgree as ConjunctionAgree) ?? defaultAgreeSettings.conjunctionAgree,
    conjunctionConsistency: typeof r.conjunctionConsistency === 'boolean' ? r.conjunctionConsistency : defaultAgreeSettings.conjunctionConsistency,
    agreeMoveTiming: (r.agreeMoveTiming as AgreeMoveTiming) ?? defaultAgreeSettings.agreeMoveTiming,
  };

  const rawDyn = r.dynamicInteraction;
  if (rawDyn === false || rawDyn === 'off' || rawDyn === undefined || rawDyn === null) s.dynamicInteraction = '';
  else if (rawDyn === true) s.dynamicInteraction = 'part';
  else if (rawDyn === 'part-spkr') s.dynamicInteraction = 'part,spkr';
  else if (typeof rawDyn === 'string') s.dynamicInteraction = formatDynamicInteraction(parseDynamicInteraction(rawDyn));

  if (r.searchOrder === 'equidistant-specs') {
    s.searchOrder = 'bfs';
    s.equidistantSpecs = 'best-match';
  }

  if (r.multiGoalResolution === 'gluttony-crash') {
    s.featureGluttony = true;
  }

  const rawCase = r.caseAssignment;
  if (rawCase === 'independent' || rawCase === false || rawCase === undefined || rawCase === null) {
    s.caseAssignment = '';
  } else if (typeof rawCase === 'string') {
    if (rawCase.toLowerCase().includes('dependent-stack') && r.multiProbeBehavior === undefined) {
      s.multiProbeBehavior = 'ordered-pmc';
    }
    s.caseAssignment = formatCaseAssignment(parseCaseAssignment(rawCase));
  }

  s.phaseHeads = formatPhaseHeads(parsePhaseHeads(s.phaseHeads));
  if (s.locus === 'syntactic' && s.conjunctionAgree === 'closest') {
    s.conjunctionAgree = 'highest';
  }
  if (!s.defaultValue.trim()) {
    s.defaultValue = defaultAgreeSettings.defaultValue;
  }
  return s;
}

/* -------------------------------------------------------------------------- */
/*  2. Parameter Labels & Default Helpers                                     */
/* -------------------------------------------------------------------------- */

export const AGREE_PARAM_LABELS: Record<keyof AgreeSettings, string> = {
  locus: 'modular locus',
  direction: 'search direction',
  upwardTrigger: 'upward Agree trigger',
  cyclicExpansion: 'cyclic expansion domain',
  bidirectionalPriority: 'bidirectional priority',
  interpretabilityLink: 'interpretability & valuation link',
  probeModel: 'probe architecture',
  multiProbeBehavior: 'multi-probe head behavior',
  multipleConstraints: 'Multiple Agree constraint',
  dynamicInteraction: 'dynamic interaction',
  featureGluttony: 'Feature Gluttony',
  articulatedDeactivation: 'default probe deactivation',
  valuationMechanism: 'valuation mechanism',
  defectiveGoals: 'defective goals',
  caseAssignment: 'case assignment',
  checkedMarking: 'checked feature marking',
  searchOrder: 'search order',
  equidistantSpecs: 'equidistant specifiers',
  locality: 'locality barriers',
  phaseHeads: 'phase heads',
  horizonCategory: 'default horizon category',
  specifierOpacity: 'specifier opacity (CED)',
  activityCondition: 'activity condition',
  caseDiscrimination: 'case discrimination',
  intervention: 'intervention model',
  failureOutcome: 'failure outcome',
  defaultValue: 'default φ-value',
  personLicensing: 'licensing check',
  conjunctionAgree: 'conjunction (&P) agreement',
  conjunctionConsistency: 'Consistency Principle',
  agreeMoveTiming: 'Agree vs. Move timing',
};

/** Active (currently visible/non-gated) settings keys for equality and diff checks. */
export function visibleAgreeKeys(s: AgreeSettings): (keyof AgreeSettings)[] {
  const vis = visibleAgreeControls(s);
  const keys: (keyof AgreeSettings)[] = [
    'locus',
    'direction',
    'probeModel',
    'multiProbeBehavior',
    'valuationMechanism',
    'checkedMarking',
    'locality',
    'caseDiscrimination',
    'failureOutcome',
    'personLicensing',
    'conjunctionAgree',
  ];
  if (vis.upwardTrigger) keys.push('upwardTrigger');
  if (vis.cyclicExpansion) keys.push('cyclicExpansion');
  if (vis.bidirectionalPriority) keys.push('bidirectionalPriority');
  if (vis.interpretabilityLink) keys.push('interpretabilityLink');
  if (vis.multipleConstraints) keys.push('multipleConstraints');
  if (vis.dynamicInteraction) keys.push('dynamicInteraction');
  if (vis.featureGluttony) keys.push('featureGluttony');
  if (vis.articulatedDeactivation) keys.push('articulatedDeactivation');
  if (vis.defectiveGoals) keys.push('defectiveGoals');
  if (vis.caseAssignment) keys.push('caseAssignment');
  if (vis.searchOrder) keys.push('searchOrder');
  if (vis.equidistantSpecs) keys.push('equidistantSpecs');
  if (vis.phaseHeads) keys.push('phaseHeads');
  if (vis.horizonCategory) keys.push('horizonCategory');
  if (vis.specifierOpacity) keys.push('specifierOpacity');
  if (vis.activityCondition) keys.push('activityCondition');
  if (vis.intervention) keys.push('intervention');
  if (vis.defaultValue) keys.push('defaultValue');
  if (vis.conjunctionConsistency) keys.push('conjunctionConsistency');
  if (vis.agreeMoveTiming) keys.push('agreeMoveTiming');
  return keys;
}

/** True when all currently visible parameters match `defaultAgreeSettings`. */
export function isDefaultAgreeSettings(raw: AgreeSettings): boolean {
  const s = normalizeAgreeSettings(raw);
  return visibleAgreeKeys(s).every((k) => s[k] === defaultAgreeSettings[k]);
}

/* -------------------------------------------------------------------------- */
/*  3. Feature Parsing & Family Normalization                                 */
/* -------------------------------------------------------------------------- */

export type FeatureFamily = 'phi' | 'person' | 'number' | 'gender' | 'case' | 'other';
export type CaseTier = 'unmarked' | 'dependent' | 'lexical';

interface ParsedAgreeFeat {
  index: number;
  spec: DFeature;
  family: FeatureFamily;
  normAttr: string;
  interpretable: boolean;
  valued: boolean;
  value?: string;
  checked: boolean;
  /** Deleted silently by failure repair (`failureOutcome: 'delete'`). Always renders struck through. */
  deleted?: boolean;
  /** Optional inline INT / SAT / DEACT / RES / Horizon / Articulated metadata. */
  intSpec?: string[];
  satSpec?: string[];
  deactSpec?: ArticulatedDeactivation;
  resSpec?: MultiGoalResolution;
  horizonCat?: string;
  articulated?: string[];
  articulatedOp?: ArticulatedLogic;
  /** Movement trigger markers (Georgi 2017): •F•, •WH•, EPP, •EF•. */
  moveTrigger?: 'final' | 'ef';
  /** Deal (2024/2025) target-side dynamic interaction marker `↑`. */
  dynamicUp?: boolean;
  /** Parsed φ subcomponents when valued. */
  person?: 1 | 2 | 3;
  number?: 'SG' | 'DU' | 'PL';
  gender?: string;
  caseVal?: string;
  caseTier?: CaseTier;
  /** Co-index assigned during Pesetsky & Torrego feature sharing. */
  shareIndex?: number;
}

const UNMARKED_CASES = new Set(['NOM', 'ABS']);
const DEPENDENT_CASES = new Set(['ACC', 'ERG']);
const LEXICAL_CASES = new Set(['DAT', 'GEN', 'INS', 'LOC', 'ABL', 'OBL', 'PREP', 'PAR', 'COM', 'ALL', 'ELA']);

function classifyCase(v: string): { caseVal: string; caseTier: CaseTier } {
  const up = v.toUpperCase().replace(/[^A-Z]/g, '');
  if (UNMARKED_CASES.has(up)) return { caseVal: up, caseTier: 'unmarked' };
  if (DEPENDENT_CASES.has(up)) return { caseVal: up, caseTier: 'dependent' };
  if (LEXICAL_CASES.has(up)) return { caseVal: up, caseTier: 'lexical' };
  return { caseVal: up || v, caseTier: 'unmarked' };
}

function classifyFamily(attr: string): { family: FeatureFamily; interpretable: boolean; normAttr: string } {
  const trimmed = attr.trim();
  let interpretable = true;
  let core = trimmed;
  if (/^u(?=[A-ZφΦπΠδΔ]|case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(trimmed) && trimmed.length > 1) {
    // Wait: avoid stripping leading 'u' from words like 'unmarked' unless clear prefix
    if (/^u([A-ZφΦπΠδΔ])/.test(trimmed) || /^u(case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(trimmed)) {
      interpretable = false;
      core = trimmed.slice(1);
    }
  } else if (/^i([A-ZφΦπΠδΔ])/.test(trimmed) || /^i(case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(trimmed)) {
    interpretable = true;
    core = trimmed.slice(1);
  }
  const low = core.toLowerCase();
  if (low === 'φ' || low === 'phi') return { family: 'phi', interpretable, normAttr: 'phi' };
  if (low === 'δ' || low === 'delta') return { family: 'person', interpretable, normAttr: 'delta' };
  if (low === 'π' || low === 'pi') return { family: 'person', interpretable, normAttr: 'pi' };
  if (low === 'anim' || low === 'animate') return { family: 'person', interpretable, normAttr: 'anim' };
  if (low === 'hum' || low === 'human') return { family: 'person', interpretable, normAttr: 'hum' };
  if (low === 'eld' || low === 'elder') return { family: 'person', interpretable, normAttr: 'eld' };
  if (low === 'pers' || low === 'person' || low === 'part' || low === 'participant' || low === 'spkr' || low === 'speaker' || low === 'auth' || low === 'author' || low === 'addr' || low === 'addressee') {
    return { family: 'person', interpretable, normAttr: low };
  }
  if (low === 'num' || low === 'number' || low === 'pl' || low === 'plural' || low === 'sg' || low === 'du' || low === 'aug' || low === '#') {
    return { family: 'number', interpretable, normAttr: low === '#' ? 'number' : low };
  }
  if (low === 'gen' || low === 'gender' || low === 'class') {
    return { family: 'gender', interpretable, normAttr: low };
  }
  if (low === 'case' || low === 'k') {
    return { family: 'case', interpretable: false, normAttr: 'case' };
  }
  return { family: 'other', interpretable, normAttr: low };
}

function parsePhiComponents(val: string): { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string } {
  const out: { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string } = {};
  const mPers = /([123])/.exec(val);
  if (mPers) out.person = Number(mPers[1]) as 1 | 2 | 3;
  if (/\bPL\b|PLURAL|PL$/i.test(val) || /[123]PL/i.test(val)) out.number = 'PL';
  else if (/\bDU\b|DUAL|DU$/i.test(val) || /[123]DU/i.test(val)) out.number = 'DU';
  else if (/\bSG\b|SING|SG$/i.test(val) || /[123]SG/i.test(val)) out.number = 'SG';
  const mGen = /\b(M|F|N|MASC|FEM|NEUT)\b/i.exec(val);
  if (mGen) {
    const g = mGen[1].toUpperCase();
    out.gender = g.startsWith('M') ? 'M' : g.startsWith('F') ? 'F' : 'N';
  }
  return out;
}

function parseAgreeFeat(spec: DFeature, index: number): ParsedAgreeFeat {
  const raw = spec.raw;
  const trimmed = raw.trim();
  const checked = !!spec.checked;
  const inner = checked ? trimmed.slice(2, -2).trim() : trimmed;

  // Movement triggers (Georgi 2017)
  if (/^•EF•$|^\[?EF\]?$/i.test(inner)) {
    return { index, spec, family: 'other', normAttr: 'ef', interpretable: false, valued: true, checked, moveTrigger: 'ef' };
  }
  if (/^•[^•]+•$|^EPP$/i.test(inner)) {
    return { index, spec, family: 'other', normAttr: 'epp', interpretable: false, valued: true, checked, moveTrigger: 'final' };
  }

  // Horizon annotation on a probe: e.g. uφ⊣CP or ⊣PP
  const horizonCat = spec.horizon ?? (/⊣\s*([A-Za-z']+)/.exec(inner)?.[1] || undefined);

  // Inline INT / SAT annotations: e.g. INT:φ or SAT:PART
  const intSpec = spec.intSpec
    ? spec.intSpec.split(/[+,]/).map((x) => x.trim().toUpperCase()).filter(Boolean)
    : undefined;
  const satSpec = spec.satSpec
    ? spec.satSpec.split(/[+,]/).map((x) => x.trim().toUpperCase()).filter(Boolean)
    : undefined;
  const deactSpec: ArticulatedDeactivation | undefined =
    spec.deactSpec === 'some'
      ? 'some-is-enough'
      : spec.deactSpec === 'all'
        ? 'all-or-nothing'
        : undefined;
  const resSpec: MultiGoalResolution | undefined =
    spec.resSpec === 'marked'
      ? 'marked-wins'
      : spec.resSpec === 'separate' || spec.resSpec === 'cumulative'
        ? spec.resSpec
        : undefined;

  // Clean attribute when horizon suffix or dynamic ↑ marker is attached
  const cleanAttr = spec.attr.replace(/⊣\s*[A-Za-z']+/, '').replace(/↑$/, '').trim();
  const dynamicUp = !!spec.dynamicUp || spec.attr.trim().endsWith('↑') || (!!spec.value && spec.value.trim().endsWith('↑'));

  // Inline Hammerly (2024) logically joined articulated probe: e.g. uPART∨PL, uφ∧PART (also accepts ASCII | and &)
  let articulated: string[] | undefined;
  let articulatedOp: ArticulatedLogic | undefined;
  if (/[∨∧|&]/.test(cleanAttr)) {
    articulatedOp = /[∨|]/.test(cleanAttr) ? 'disjunctive' : 'conjunctive';
    articulated = cleanAttr
      .split(/[∨∧|&]/)
      .map((rawPart) => {
        const part = rawPart.trim().replace(/^[ui](?=[A-ZφΦ]|part|spkr|auth|addr|pl|num|phi)/i, '');
        const low = part.toLowerCase();
        if (low === 'φ' || low === 'phi') return 'PHI';
        if (low === 'part' || low === 'participant') return 'PART';
        if (low === 'spkr' || low === 'speaker' || low === 'auth' || low === 'author') return 'SPKR';
        if (low === 'addr' || low === 'addressee') return 'ADDR';
        if (low === 'pl' || low === 'plural') return 'PL';
        if (low === 'num' || low === 'number') return 'NUM';
        return part.toUpperCase();
      })
      .filter(Boolean);
  }

  const classified = classifyFamily(cleanAttr);
  const family: FeatureFamily = articulated ? 'phi' : classified.family;
  const baseInterp = articulated ? false : classified.interpretable;
  const normAttr = articulated ? 'phi' : classified.normAttr;
  // Treat `_ INT:PART SAT:SPKR` / `? ...` / `□ ...` as unvalued
  const hasInlineMeta = !!(intSpec || satSpec || horizonCat);
  const valueLooksBlank = !!spec.value && /^(_+|—+|–+|\?|□|\[\s*\])(\s|$)/.test(spec.value.trim());
  let valued = hasInlineMeta && valueLooksBlank ? false : spec.valuation === 'valued';
  let value = valued ? spec.value?.replace(/↑$/, '').trim() : undefined;
  let person: 1 | 2 | 3 | undefined;
  let number: 'SG' | 'DU' | 'PL' | undefined;
  let gender: string | undefined;
  let caseVal: string | undefined;
  let caseTier: CaseTier | undefined;

  // Recognize plain privative φ-features (e.g. `φ`, `PART`, `SPKR`, `PL`, and Extended Person `δ`, `π`, `ANIM`, `HUM`, `ELD`) as valued interpretable goals
  const hasUOrI = /^u([A-ZφΦπΠδΔ]|case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(cleanAttr) || /^i([A-ZφΦπΠδΔ]|case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(cleanAttr);
  if (!valued && spec.valuation === 'unspecified' && !hasUOrI) {
    if (normAttr === 'spkr' || normAttr === 'speaker' || normAttr === 'auth' || normAttr === 'author') {
      valued = true; person = 1; value = '1';
    } else if (normAttr === 'part' || normAttr === 'participant' || normAttr === 'addr' || normAttr === 'addressee') {
      valued = true; person = 2; value = '2';
    } else if (normAttr === 'delta') {
      valued = true; person = 3; value = 'δ';
    } else if (normAttr === 'pi') {
      valued = true; person = 3; value = 'π';
    } else if (normAttr === 'anim') {
      valued = true; person = 3; value = 'ANIM';
    } else if (normAttr === 'hum') {
      valued = true; person = 3; value = 'HUM';
    } else if (normAttr === 'eld') {
      valued = true; person = 3; value = 'ELD';
    } else if (normAttr === 'phi') {
      valued = true; person = 3; value = '3';
    } else if (normAttr === 'pl' || normAttr === 'plural') {
      valued = true; number = 'PL'; value = 'PL';
    } else if (normAttr === 'du' || normAttr === 'dual') {
      valued = true; number = 'DU'; value = 'DU';
    } else if (normAttr === 'sg') {
      valued = true; number = 'SG'; value = 'SG';
    }
  }

  const interpretable =
    family === 'case' ? false : !valued ? (cleanAttr.startsWith('i') ? true : false) : baseInterp;

  if (spec.notation === 'sign' && (value === '+' || value === '-')) {
    if (normAttr === 'part' || normAttr === 'participant') {
      person = value === '+' ? 2 : 3;
    } else if (normAttr === 'spkr' || normAttr === 'speaker' || normAttr === 'auth' || normAttr === 'author') {
      person = value === '+' ? 1 : 3;
    } else if (normAttr === 'pl' || normAttr === 'plural') {
      number = value === '+' ? 'PL' : 'SG';
    }
  } else if (valued && value && person === undefined && number === undefined && gender === undefined) {
    if (family === 'phi' || family === 'person' || family === 'number' || family === 'gender') {
      const comps = parsePhiComponents(value);
      person = comps.person;
      number = comps.number;
      gender = comps.gender;
      if (family === 'gender' && !gender) gender = value.toUpperCase();
    } else if (family === 'case') {
      const c = classifyCase(value);
      caseVal = c.caseVal;
      caseTier = c.caseTier;
    }
  }

  return {
    index,
    spec,
    family,
    normAttr,
    interpretable,
    valued,
    value,
    checked,
    intSpec,
    satSpec,
    deactSpec,
    resSpec,
    horizonCat,
    articulated,
    articulatedOp,
    dynamicUp: dynamicUp || undefined,
    person,
    number,
    gender,
    caseVal,
    caseTier,
  };
}

function normCat(n: DNode): string {
  const lbl = plain(n.label).trim();
  if (!lbl) return '';
  return analyseLabel(n.label).cat.replace(/['′⁰0]+$/, '').trim();
}

function isConjunctionPhrase(n: DNode): boolean {
  const { cat, level } = analyseLabel(n.label);
  if (level === 'P' && /^(&|Bool|Conj|Coord)$/i.test(cat)) return true;
  if (level !== 1 && level !== 0 && /^(Bool|Conj|Coord)P$/i.test(plain(n.label).trim())) return true;
  return level !== 1 && n.children.some((c) => /^(&|Conj|Bool)$/.test(analyseLabel(c.label).cat) && analyseLabel(c.label).level === 0);
}

function getConjuncts(n: DNode): DNode[] {
  const isConjBarOrHead = (c: DNode) => {
    const a = analyseLabel(c.label);
    return /^(&|Conj|Bool)$/i.test(a.cat);
  };
  const direct = n.children.filter((c) => c.kind === 'phrase' && !isConjBarOrHead(c));
  const bar = n.children.find((c) => c.kind === 'phrase' && isConjBarOrHead(c) && analyseLabel(c.label).level === 1);
  if (bar) {
    const right = bar.children.filter((c) => c.kind === 'phrase' && !isConjBarOrHead(c));
    return [...direct, ...right];
  }
  return direct;
}

function formatFeat(f: ParsedAgreeFeat, s: AgreeSettings): string {
  const attr = f.spec.attr.trim();
  const checked = !!f.deleted || (f.checked && s.checkedMarking === 'strike-uninterpretable');
  const shareSuffix = f.shareIndex !== undefined ? `[${f.shareIndex}]` : '';
  const meta = !f.valued
    ? {
        ...(f.horizonCat ? { horizon: f.horizonCat } : {}),
        ...(f.intSpec?.length ? { intSpec: f.intSpec.join('+') } : {}),
        ...(f.satSpec?.length ? { satSpec: f.satSpec.join('+') } : {}),
        ...(f.deactSpec ? { deactSpec: (f.deactSpec === 'all-or-nothing' ? 'all' : 'some') as 'some' | 'all' } : {}),
        ...(f.resSpec ? { resSpec: (f.resSpec === 'marked-wins' ? 'marked' : f.resSpec) as 'separate' | 'cumulative' | 'marked' } : {}),
      }
    : f.horizonCat
      ? { horizon: f.horizonCat }
      : {};
  if (f.spec.notation === 'sign' && (f.value === '+' || f.value === '-')) {
    const h = f.horizonCat ? `⊣${f.horizonCat}` : '';
    const up = f.dynamicUp ? '↑' : '';
    const body = `${f.value}${attr}${h}${up}${shareSuffix}`;
    return checked ? `~~${body}~~` : body;
  }
  if (!f.valued) {
    const base = formatFeature({
      attr,
      valuation: 'unvalued',
      notation: f.spec.notation === 'box' ? 'box' : 'colon',
      checked,
      ...meta,
    });
    if (!shareSuffix) return base;
    return checked ? `~~${base.slice(2, -2)}${shareSuffix}~~` : `${base}${shareSuffix}`;
  }
  if (f.spec.valuation === 'unspecified' && f.spec.notation === 'plain') {
    const up = f.dynamicUp ? '↑' : '';
    const body = `${attr}${up}${shareSuffix}`;
    return checked ? `~~${body}~~` : body;
  }
  const val = `${f.value ?? 'val'}${f.dynamicUp ? '↑' : ''}${shareSuffix}`;
  return formatFeature({
    attr,
    valuation: 'valued',
    value: val,
    checked,
    notation: f.spec.notation === 'box' ? 'colon' : f.spec.notation,
    ...(f.horizonCat ? { horizon: f.horizonCat } : {}),
  });
}

/* -------------------------------------------------------------------------- */
/*  4. Derivation Engine & Report Types                                       */
/* -------------------------------------------------------------------------- */

export interface AgreeStep {
  probe: string;
  feature: string;
  goal?: string;
  outcome: 'agreed' | 'failed' | 'defaulted' | 'deleted' | 'gluttony' | 'pcc' | 'plc' | 'shared';
  detail: string;
}

export interface AgreeArrowPlan {
  from: DNode;
  to: DNode;
  failed: boolean;
  label?: string;
}

export interface AgreeReport {
  status: AgreeResult['status'];
  agreedCount: number;
  failedCount: number;
  steps: AgreeStep[];
  warnings: string[];
  error?: string;
}

export function toAgreeReport(res: AgreeResult): AgreeReport {
  return {
    status: res.status,
    agreedCount: res.agreedCount,
    failedCount: res.failedCount,
    steps: res.steps,
    warnings: res.warnings,
    ...(res.error ? { error: res.error } : {}),
  };
}

export interface AgreeResult {
  ok: boolean;
  error?: string;
  status: 'convergent' | 'defaulted' | 'crashed';
  derivedSource: string;
  steps: AgreeStep[];
  agreedCount: number;
  failedCount: number;
  warnings: string[];
  settings: AgreeSettings;
}

interface NodeState {
  node: DNode;
  feats: ParsedAgreeFeat[];
  dirty: boolean;
  notes: string[];
}

function getChainMaxOcc(tree: DTree): Map<string, number> {
  const maxOcc = new Map<string, number>();
  for (const n of tree.nodes) {
    if (n.chainRef) {
      maxOcc.set(n.chainRef.id, Math.max(maxOcc.get(n.chainRef.id) ?? 0, n.chainRef.occ));
    }
  }
  return maxOcc;
}

function getLinearOrder(tree: DTree): Map<DNode, number> {
  const pos = new Map<DNode, number>();
  let idx = 0;
  const visit = (n: DNode) => {
    if (!n.children.length) {
      pos.set(n, idx++);
      return;
    }
    const start = idx;
    for (const c of n.children) visit(c);
    pos.set(n, (start + idx - 1) / 2);
  };
  visit(tree.root);
  return pos;
}

function getDepthMap(tree: DTree): Map<DNode, number> {
  const depth = new Map<DNode, number>();
  const visit = (n: DNode, d: number) => {
    depth.set(n, d);
    for (const c of n.children) visit(c, d + 1);
  };
  visit(tree.root, 0);
  return depth;
}

/** Shortest undirected edge distance between two nodes via their LCA. */
function treeDistance(a: DNode, b: DNode, depthMap: Map<DNode, number>): number {
  const ancA = new Set<DNode>();
  let cur: DNode | undefined = a;
  while (cur) {
    ancA.add(cur);
    cur = cur.parents[0];
  }
  cur = b;
  while (cur) {
    if (ancA.has(cur)) {
      return (depthMap.get(a) ?? 0) + (depthMap.get(b) ?? 0) - 2 * (depthMap.get(cur) ?? 0);
    }
    cur = cur.parents[0];
  }
  return Infinity;
}

/** True when `ch` is a phrasal specifier of `parent` (sister to X′, never a complement of bare head X⁰). */
function isSpecChild(ch: DNode, parent: DNode): boolean {
  if (parent.children.length < 2 || ch.kind !== 'phrase') return false;
  if (isHeadOf(ch, parent) || isConjunctionPhrase(ch)) return false;
  if (!ch.children.some((g) => g.kind === 'phrase')) return false;
  const pCat = analyseLabel(parent.label).cat;
  return parent.children.some((sib) => {
    if (sib === ch) return false;
    const sa = analyseLabel(sib.label);
    return sa.cat === pCat && sa.level === 1;
  });
}

/** Maximal projection XP grouping multiple specifiers of the same head as equidistant. */
function eqProjectionOf(cand: DNode): DNode | null {
  const parent = cand.parents[0];
  if (!parent || !isSpecChild(cand, parent)) return null;
  const cat = analyseLabel(parent.label).cat;
  let proj = parent;
  while (proj.parents[0]) {
    const pInfo = analyseLabel(proj.label);
    const gpInfo = analyseLabel(proj.parents[0].label);
    if (pInfo.level === 1 && gpInfo.cat === cat) proj = proj.parents[0];
    else break;
  }
  return proj;
}

function isHeadOf(h: DNode, phrase: DNode): boolean {
  const hInfo = analyseLabel(h.label);
  const pInfo = analyseLabel(phrase.label);
  if (hInfo.level !== 0 || hInfo.cat !== pInfo.cat) return false;
  if (h.parents[0] === phrase) return true;
  if (h.parents[0]?.parents[0] === phrase && analyseLabel(h.parents[0].label).level === 1) return true;
  return false;
}

function isSpecifierOf(cand: DNode, phrase: DNode): boolean {
  return phrase.children.length >= 2 && phrase.children[0] === cand;
}

function hasLabelMatch(n: DNode, targetCat: string): boolean {
  const c = normCat(n).toLowerCase();
  const t = targetCat.replace(/['′⁰0]+$/, '').trim().toLowerCase();
  const tBase = t.endsWith('p') && t.length > 1 ? t.slice(0, -1) : t;
  return c === t || c === tBase;
}

function parsePhaseSet(ph: PhaseHeadSet): Set<string> {
  return new Set<string>(parsePhaseHeads(ph));
}

function isPhaseNode(n: DNode, phases: Set<string>): boolean {
  const c = normCat(n);
  if (phases.has(c)) return true;
  if (c.endsWith('P') && phases.has(c.slice(0, -1))) return true;
  return false;
}

function isDominatedBy(node: DNode, ancestor: DNode): boolean {
  let cur: DNode | undefined = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parents[0];
  }
  return false;
}

function phiValueString(comps: { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string }, fallback?: string): string {
  const parts: string[] = [];
  if (comps.person) parts.push(String(comps.person));
  if (comps.number) parts.push(comps.number);
  if (comps.gender) parts.push(comps.gender);
  if (parts.length) return parts.join('');
  return fallback ?? '3SG';
}

function nodeCaseTier(st: NodeState): CaseTier | undefined {
  const cf = st.feats.find((f) => f.family === 'case');
  if (!cf) return undefined;
  if (cf.caseTier) return cf.caseTier;
  if (cf.value) return classifyCase(cf.value).caseTier;
  return undefined;
}

function isGoalActive(st: NodeState, s: AgreeSettings): boolean {
  if (s.locus === 'postsyntactic' || s.valuationMechanism === 'form-copy' || s.activityCondition === 'inactive-ok') return true;
  const cf = st.feats.find((f) => f.family === 'case');
  if (!cf) return true; // No Case feature specified: treat as active in toy trees
  if (!cf.valued && !cf.checked) return true;
  return false;
}

function matchesCaseDiscrim(st: NodeState, s: AgreeSettings): boolean {
  if (s.caseDiscrimination === 'none') return true;
  const tier = nodeCaseTier(st);
  if (!tier) return true; // unspecified case treated as unmarked
  if (s.caseDiscrimination === 'unmarked-only') return tier === 'unmarked';
  return tier === 'unmarked' || tier === 'dependent';
}

function isGoalEligibleFeature(f: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (f.checked) return false;
  if (s.valuationMechanism !== 'form-copy' && s.interpretabilityLink === 'biconditional' && !f.interpretable && f.family !== 'case') return false;
  return f.valued || s.valuationMechanism === 'sharing';
}

function nodeMatchesFamily(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): ParsedAgreeFeat | null {
  if (probe.family === 'phi') {
    const phi = g.feats.find((f) => f.family === 'phi' && isGoalEligibleFeature(f, s));
    if (phi) return phi;
    const sub = g.feats.find(
      (f) => (f.family === 'person' || f.family === 'number' || f.family === 'gender') && isGoalEligibleFeature(f, s),
    );
    return sub ?? null;
  }
  const exact = g.feats.find(
    (f) =>
      f.family === probe.family &&
      (probe.family !== 'other' || f.normAttr === probe.normAttr) &&
      isGoalEligibleFeature(f, s),
  );
  if (exact) return exact;
  // A bundled φ value on a goal can satisfy a split person/number/gender probe
  if (probe.family === 'person' || probe.family === 'number' || probe.family === 'gender') {
    const phi = g.feats.find((f) => f.family === 'phi' && f.valued && isGoalEligibleFeature(f, s));
    if (phi) {
      if (probe.family === 'person' && phi.person !== undefined) return phi;
      if (probe.family === 'number' && phi.number !== undefined) return phi;
      if (probe.family === 'gender' && phi.gender !== undefined) return phi;
    }
  }
  return null;
}

function extractPhiFromState(g: NodeState, _s?: AgreeSettings): { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string } {
  const out: { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string } = {};
  let signPart: '+' | '-' | undefined;
  let signAuth: '+' | '-' | undefined;
  let hasPrivativeSpkr = false;
  let hasPrivativePart = false;
  let hasBarePhi = false;
  for (const f of g.feats) {
    if (!f.valued) continue;
    if (f.spec.notation === 'sign' && (f.value === '+' || f.value === '-')) {
      if (f.normAttr === 'part' || f.normAttr === 'participant') signPart = f.value;
      else if (f.normAttr === 'auth' || f.normAttr === 'author' || f.normAttr === 'spkr' || f.normAttr === 'speaker') signAuth = f.value;
      else if (f.normAttr === 'pl' || f.normAttr === 'plural') out.number = f.value === '+' ? 'PL' : 'SG';
      continue;
    }
    if (f.spec.valuation === 'unspecified' && f.spec.notation === 'plain') {
      if (f.person === 1) hasPrivativeSpkr = true;
      else if (f.person === 2) hasPrivativePart = true;
      else if ((f.family === 'phi' || f.family === 'person') && f.person === 3) hasBarePhi = true;
    } else if (f.person !== undefined) {
      out.person = f.person;
    }
    if (f.number !== undefined) out.number = f.number;
    if (f.gender !== undefined) out.gender = f.gender;
  }
  if (out.person === undefined) {
    if (signPart !== undefined || signAuth !== undefined) {
      if (signAuth === '+') out.person = 1;
      else if (signPart === '+') out.person = 2;
      else out.person = 3;
    } else if (hasPrivativeSpkr) {
      out.person = 1;
    } else if (hasPrivativePart) {
      out.person = 2;
    } else if (hasBarePhi) {
      out.person = 3;
    }
  }
  return out;
}

function hasAnyPhiFeature(g: NodeState): boolean {
  return g.feats.some((f) => f.family === 'phi' || f.family === 'person' || f.family === 'number' || f.family === 'gender');
}

/** Entailed featural footprint for Probe Activation (Sichel & Toosarvandani 2025 §3–4). */
function goalActivationFeatures(g: NodeState, pf: ParsedAgreeFeat, s: AgreeSettings): Set<string> {
  const out = new Set<string>();
  const addPerson = (p: 1 | 2 | 3) => {
    out.add('δ');
    out.add('π');
    if (p === 2) out.add('PART');
    else if (p === 1) {
      out.add('PART');
      out.add('SPKR');
    }
  };
  for (const f of g.feats) {
    if (!f.valued) continue;
    if (f.spec.notation === 'sign' && f.value === '-') continue;
    const na = f.normAttr;
    if (na === 'delta') {
      out.add('δ');
    } else if (na === 'pi') {
      out.add('δ');
      out.add('π');
    } else if (na === 'anim') {
      out.add('δ');
      out.add('π');
      out.add('ANIM');
    } else if (na === 'hum') {
      out.add('δ');
      out.add('π');
      out.add('ANIM');
      out.add('HUM');
    } else if (na === 'eld') {
      out.add('δ');
      out.add('π');
      out.add('ANIM');
      out.add('HUM');
      out.add('ELD');
    } else if (na === 'spkr' || na === 'speaker' || na === 'auth' || na === 'author') {
      addPerson(1);
    } else if (na === 'part' || na === 'participant') {
      addPerson(2);
    } else if (na === 'addr' || na === 'addressee') {
      out.add('δ');
      out.add('π');
      out.add('PART');
      out.add('ADDR');
    } else if (f.family === 'phi' || f.family === 'person') {
      if (f.person) addPerson(f.person);
    }
    if ((pf.family === 'phi' || pf.family === 'number') && (f.family === 'phi' || f.family === 'number')) {
      if (f.number === 'PL') out.add('PL');
      else if (f.number === 'DU') out.add('DU');
    }
    if ((pf.family === 'phi' || pf.family === 'gender') && f.gender) {
      out.add(f.gender.toUpperCase());
    }
    if (pf.family === 'other' && f.family === 'other' && f.normAttr === pf.normAttr) {
      out.add(f.value ?? f.normAttr.toUpperCase());
    }
  }
  const comps = extractPhiFromState(g, s);
  if (out.size === 0 && (pf.family === 'phi' || pf.family === 'person')) {
    if (comps.person) addPerson(comps.person);
  }
  if (out.size === 0 && (pf.family === 'phi' || pf.family === 'number') && comps.number === 'PL') {
    out.add('PL');
  }
  return out;
}

/** Most specific Extended Person label when a goal uses privative δ/π/ANIM/HUM/ELD features. */
function extendedPersonLabel(g: NodeState): string | undefined {
  let hasExt = false;
  let hasSpkr = false;
  let hasPart = false;
  let hasEld = false;
  let hasHum = false;
  let hasAnim = false;
  let hasPi = false;
  let hasDelta = false;
  for (const f of g.feats) {
    if (!f.valued) continue;
    if (f.spec.valuation === 'unspecified' && f.spec.notation === 'plain') {
      if (f.normAttr === 'delta') { hasExt = true; hasDelta = true; }
      else if (f.normAttr === 'pi') { hasExt = true; hasPi = true; }
      else if (f.normAttr === 'anim') { hasExt = true; hasAnim = true; }
      else if (f.normAttr === 'hum') { hasExt = true; hasHum = true; }
      else if (f.normAttr === 'eld') { hasExt = true; hasEld = true; }
      else if (f.normAttr === 'spkr' || f.normAttr === 'speaker' || f.normAttr === 'auth' || f.normAttr === 'author') hasSpkr = true;
      else if (f.normAttr === 'part' || f.normAttr === 'participant' || f.normAttr === 'addr' || f.normAttr === 'addressee') hasPart = true;
    } else if (f.family === 'phi' && f.spec.valuation === 'valued') {
      return undefined;
    }
  }
  if (!hasExt) return undefined;
  if (hasSpkr) return '1';
  if (hasPart) return '2';
  if (hasEld) return '3.ELD';
  if (hasHum) return '3.HUM';
  if (hasAnim) return '3.ANIM';
  if (hasPi) return 'π';
  if (hasDelta) return 'δ';
  return undefined;
}

function satisfiesSat(g: NodeState, satTokens: string[], s: AgreeSettings): boolean {
  const comps = extractPhiFromState(g, s);
  for (const tok of satTokens) {
    const t = tok.toUpperCase();
    if (t === 'INSATIABLE' || t === 'ALL' || t === 'NONE') return false;
    if (t === 'PART' || t === 'PARTICIPANT') {
      if (comps.person === 1 || comps.person === 2) return true;
    } else if (t === 'SPKR' || t === 'SPEAKER' || t === 'AUTH' || t === '1') {
      if (comps.person === 1) return true;
    } else if (t === 'ADDR' || t === '2') {
      if (comps.person === 2) return true;
    } else if (t === 'PL' || t === 'PLURAL') {
      if (comps.number === 'PL') return true;
    } else if (t === 'PHI' || t === 'φ' || t === 'Φ') {
      if (comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined) return true;
    } else if (g.feats.some((f) => f.valued && f.normAttr.toUpperCase() === t)) {
      return true;
    }
  }
  return false;
}

/** Check whether a goal matches an Interaction & Satisfaction probe's current INT specification. */
function matchesIntTokens(g: NodeState, probe: ParsedAgreeFeat, intTokens: string[] | undefined, s: AgreeSettings): boolean {
  if (!intTokens || !intTokens.length) return !!nodeMatchesFamily(g, probe, s);
  const comps = extractPhiFromState(g, s);
  for (const tok of intTokens) {
    const t = tok.toUpperCase();
    if (t === 'PHI' || t === 'φ' || t === 'Φ') {
      if (comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined) return true;
    } else if (t === 'PART' || t === 'PARTICIPANT') {
      if (comps.person === 1 || comps.person === 2) return true;
    } else if (t === 'SPKR' || t === 'SPEAKER' || t === 'AUTH' || t === '1') {
      if (comps.person === 1) return true;
    } else if (t === 'ADDR' || t === '2') {
      if (comps.person === 2) return true;
    } else if (t === 'PL' || t === 'PLURAL') {
      if (comps.number === 'PL') return true;
    } else if (t === 'NUM' || t === 'NUMBER') {
      if (comps.number !== undefined) return true;
    } else if (t === 'GEN' || t === 'GENDER') {
      if (comps.gender !== undefined) return true;
    } else if (g.feats.some((f) => f.valued && f.normAttr.toUpperCase() === t)) {
      return true;
    }
  }
  return false;
}

const PERSON_INT_RANK: Record<string, number> = {
  PHI: 1,
  φ: 1,
  Φ: 1,
  PART: 2,
  PARTICIPANT: 2,
  SPKR: 3,
  SPEAKER: 3,
  AUTH: 3,
  '1': 3,
};

/** Compute geometric-closure dynamic interaction narrowing triggered by `gState` (Deal 2024 §5.2; Deal 2025 ex. 30). */
function dynamicNarrowForGoal(gState: NodeState, s: AgreeSettings): string[] | null {
  const active = new Set(parseDynamicInteraction(s.dynamicInteraction));
  const triggered: string[] = [];
  const add = (tok: string) => {
    if (!triggered.includes(tok)) triggered.push(tok);
  };
  // 1. Target-side ↑ markers on the goal's features are ALWAYS active in I&S mode (Deal 2025 ex. 30)
  for (const f of gState.feats) {
    if (!f.dynamicUp) continue;
    const na = f.normAttr;
    if (na === 'spkr' || na === 'speaker' || na === 'auth' || na === 'author') add('SPKR');
    else if (na === 'part' || na === 'participant') add('PART');
    else if (na === 'pl' || na === 'plural') add('PL');
    else if (f.family === 'phi' || f.family === 'person') {
      if (f.person === 1) add('SPKR');
      else if (f.person === 2) add('PART');
      else if (f.number === 'PL') add('PL');
    } else if (f.family === 'number' && f.number === 'PL') {
      add('PL');
    } else {
      add(na.toUpperCase());
    }
  }
  // 2. Grammar-wide dynamic interaction feature list (built-in + custom tokens)
  if (active.size > 0) {
    const comps = extractPhiFromState(gState, s);
    for (const tok of active) {
      if (tok === 'spkr' && comps.person === 1) add('SPKR');
      else if (tok === 'part' && (comps.person === 1 || comps.person === 2)) add('PART');
      else if (tok === 'pl' && comps.number === 'PL') add('PL');
      else if (
        tok !== 'spkr' &&
        tok !== 'part' &&
        tok !== 'pl' &&
        gState.feats.some((f) => (f.valued || f.spec.valuation === 'unspecified') && f.normAttr.toLowerCase() === tok)
      ) {
        add(tok.toUpperCase());
      }
    }
  }
  if (!triggered.length) return null;
  // Within person geometry, SPKR strictly entails PART (keep most specific)
  if (triggered.includes('SPKR') && triggered.includes('PART')) {
    return triggered.filter((t) => t !== 'PART');
  }
  return triggered;
}

/** Monotonically narrow an I&S probe's active INT specification (never widen person geometry). */
function narrowIntSpec(current: string[] | undefined, incoming: string[]): string[] {
  if (!current || !current.length) return incoming;
  const curPersonRank = Math.max(0, ...current.map((t) => PERSON_INT_RANK[t.toUpperCase()] ?? 0));
  const incPersonRank = Math.max(0, ...incoming.map((t) => PERSON_INT_RANK[t.toUpperCase()] ?? 0));
  if (curPersonRank > 0 && incPersonRank > 0 && incPersonRank < curPersonRank) {
    return current;
  }
  return incoming;
}

/** Initial unsatisfied feature segments for an articulated probe (Béjar & Rezac 2009; Coon & Keine 2021; Hammerly 2024). */
function initialArticulatedSegments(probe: ParsedAgreeFeat, _s?: AgreeSettings): Set<string> {
  if (probe.articulated?.length) {
    return new Set(probe.articulated);
  }
  if (probe.family === 'phi' || probe.family === 'person') {
    return new Set(['PHI', 'PART', 'SPKR']);
  }
  if (probe.family === 'number') {
    return new Set(['NUM', 'PL']);
  }
  return new Set([probe.normAttr.toUpperCase()]);
}

/** Segments entailed by a goal's syntactically active feature bundle (auto-detected from the goal itself). */
function entailedSegments(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): Set<string> {
  const segs = new Set<string>();
  const comps = extractPhiFromState(g, s);
  if (probe.family === 'phi' || probe.family === 'person') {
    if (comps.person === 1) { segs.add('PHI'); segs.add('PART'); segs.add('SPKR'); }
    else if (comps.person === 2) { segs.add('PHI'); segs.add('PART'); segs.add('ADDR'); }
    else if (comps.person === 3) { segs.add('PHI'); }
    else if (probe.family === 'phi' && (comps.number !== undefined || comps.gender !== undefined)) {
      segs.add('PHI');
    }
    if (probe.family === 'phi' && (comps.number === 'PL' || comps.number === 'DU')) {
      segs.add('PL');
      segs.add('NUM');
    }
    // Also expose any explicit non-φ attributes on the goal (e.g. ANIM, TOP) for custom articulated probes
    for (const f of g.feats) {
      if (f.valued && !f.checked) segs.add(f.normAttr.toUpperCase());
    }
    return segs;
  }
  if (probe.family === 'number') {
    if (comps.number === 'PL' || comps.number === 'DU') { segs.add('NUM'); segs.add('PL'); }
    else if (comps.number === 'SG') { segs.add('NUM'); }
    return segs;
  }
  if (nodeMatchesFamily(g, probe, s)) segs.add(probe.normAttr.toUpperCase());
  return segs;
}

/** True when an ineligible goal bears a syntactically present feature in `probe`'s exact feature class. */
function bearsMatchingClassFeature(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (probe.family === 'phi') {
    return g.feats.some((f) => f.family === 'phi' || f.family === 'person' || f.family === 'number' || f.family === 'gender');
  }
  if (probe.family === 'person' || probe.family === 'number' || probe.family === 'gender') {
    const hasExact = g.feats.some((f) => f.family === probe.family);
    if (hasExact) return true;
    const comps = extractPhiFromState(g, s);
    if (probe.family === 'person') return comps.person !== undefined;
    if (probe.family === 'number') return comps.number !== undefined;
    return comps.gender !== undefined;
  }
  return g.feats.some((f) => f.family === probe.family && (probe.family !== 'other' || f.normAttr === probe.normAttr));
}

function featureRankScore(comps: { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string }): number {
  let sc = 0;
  if (comps.person === 1) sc += 30;
  else if (comps.person === 2) sc += 20;
  else if (comps.person === 3) sc += 5;
  if (comps.number === 'PL') sc += 8;
  else if (comps.number === 'DU') sc += 5;
  else if (comps.number === 'SG') sc += 1;
  return sc;
}

function nodeTag(n: DNode): string {
  const lbl = plain(n.label).trim() || 'node';
  return n.chainRef ? `${lbl}[${n.chainRef.id}/${n.chainRef.occ}]` : n.id ? `${lbl}#${n.id}` : lbl;
}

function isMoveTriggerHead(n: DNode, states: Map<DNode, NodeState>, kind: 'final' | 'ef'): boolean {
  const st = states.get(n);
  if (!st) return false;
  return st.feats.some((f) => f.moveTrigger === kind);
}

function isChainCopyVisible(
  cand: DNode,
  probeNode: DNode,
  chainMaxOcc: Map<string, number>,
  states: Map<DNode, NodeState>,
  s: AgreeSettings,
): boolean {
  if (!cand.chainRef) return true;
  const maxOcc = chainMaxOcc.get(cand.chainRef.id) ?? 1;
  if (maxOcc <= 1) return true;
  const occ = cand.chainRef.occ;
  if (s.locus === 'postsyntactic' || s.agreeMoveTiming === 'move-before-agree') {
    return occ === 1;
  }
  if (s.agreeMoveTiming === 'agree-before-move') {
    return occ === maxOcc;
  }
  if (s.agreeMoveTiming === 'all-copies') return true;
  // Georgi (2017): PII (final feeds Agree, EF counterfeeds) vs PIII (EF feeds Agree, final counterfeeds)
  const hp = probeNode.parents[0];
  const isSpec = hp ? isSpecifierOf(cand, hp) || (hp.parents[0] ? isSpecifierOf(cand, hp.parents[0]) : false) : false;
  if (isSpec) {
    const hasFinal = isMoveTriggerHead(probeNode, states, 'final');
    const hasEf = isMoveTriggerHead(probeNode, states, 'ef');
    if (s.agreeMoveTiming === 'georgi-pii') {
      if (hasFinal) return occ === 1;
      if (hasEf) return occ === maxOcc;
      return occ === 1;
    }
    if (s.agreeMoveTiming === 'georgi-piii') {
      if (hasEf) return occ === 1;
      if (hasFinal) return occ === maxOcc;
      return occ === maxOcc;
    }
  }
  return occ === 1;
}

function isFunctionalHeadForFormCopy(n: DNode): boolean {
  if (analyseLabel(n.label).level !== 0) return false;
  const c = normCat(n);
  return !/^(D|DP|N|NP|n|nP|φ|φP|phi|phiP|Cl|ClP|K|KP|P|PP)$/i.test(c);
}

function isHeadLeafContainer(n: DNode): boolean {
  return n.kind === 'phrase' && n.children.every((c) => c.kind === 'leaf') && analyseLabel(n.label).level === 0;
}

function findHeadChild(n: DNode): DNode | null {
  if (isHeadLeafContainer(n)) return n;
  return n.children.find(isHeadLeafContainer) ?? null;
}

function isDefectiveGoalNode(gNode: DNode, gState: NodeState, pf: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (s.defectiveGoals !== 'incorporate' || s.locus === 'postsyntactic') return false;
  const cat = normCat(gNode);
  const hasClMarker = gState.feats.some((f) => /^(cl|clitic|def|defective)$/i.test(f.normAttr));
  const isBareNominal = /^(φ|φP|phi|phiP|Cl|ClP|n|nP|N|NP)$/i.test(cat);
  if (!isBareNominal && !hasClMarker) return false;
  return !!nodeMatchesFamily(gState, pf, s);
}

function isProbeFeature(f: ParsedAgreeFeat, s: AgreeSettings, pNode?: DNode): boolean {
  if (f.moveTrigger) return false;
  if (f.checked) return false;
  if (f.family === 'case' && s.direction !== 'upward' && s.valuationMechanism !== 'sharing') {
    return false;
  }
  if (s.valuationMechanism === 'form-copy') {
    if (!f.valued) return true;
    const isPhi = f.family === 'phi' || f.family === 'person' || f.family === 'number' || f.family === 'gender';
    return isPhi && !!pNode && isFunctionalHeadForFormCopy(pNode);
  }
  if (s.interpretabilityLink === 'biconditional') {
    return !f.valued && !f.interpretable;
  }
  // Dissociated (Pesetsky & Torrego / Wurmbrand): any unvalued feature can probe
  return !f.valued;
}

function isCheckingProbe(f: ParsedAgreeFeat): boolean {
  return !f.interpretable && f.family !== 'case';
}

function computeResolvedNumber(conjuncts: DNode[], states: Map<DNode, NodeState>): 'SG' | 'DU' | 'PL' | undefined {
  if (conjuncts.length < 2) return undefined;
  for (const c of conjuncts) {
    const st = states.get(c);
    if (!st || !hasAnyPhiFeature(st)) return undefined;
  }
  return 'PL';
}

function pickConjunctNumber(c: DNode, states: Map<DNode, NodeState>): 'SG' | 'DU' | 'PL' | undefined {
  const st = states.get(c);
  if (!st) return undefined;
  return st.feats.find((f) => f.number !== undefined)?.number;
}

function pickConjunctGender(c: DNode, states: Map<DNode, NodeState>): string | undefined {
  const st = states.get(c);
  if (!st) return undefined;
  return st.feats.find((f) => f.gender !== undefined)?.gender;
}

/** Main automatic Agree derivation entry point. */
export function runAgree(
  source: string,
  rawSettings: Partial<AgreeSettings> = {},
  buildOpts: BuildOptions = defaultBuildOptions,
): AgreeResult {
  const s = normalizeAgreeSettings(rawSettings);
  const parsed = parse(source);
  if (!parsed.ok || !parsed.doc.root) {
    return {
      ok: false,
      error: parsed.ok ? 'The tree is empty.' : parsed.error.message,
      status: 'crashed',
      derivedSource: source,
      steps: [],
      agreedCount: 0,
      failedCount: 0,
      warnings: [],
      settings: s,
    };
  }
  const doc = parsed.doc;
  const dtree = buildTree(doc, { ...buildOpts, chains: 'copies' });
  if (!dtree) {
    return {
      ok: false,
      error: 'Could not build display tree.',
      status: 'crashed',
      derivedSource: source,
      steps: [],
      agreedCount: 0,
      failedCount: 0,
      warnings: [],
      settings: s,
    };
  }

  const states = new Map<DNode, NodeState>();
  for (const n of dtree.nodes) {
    const specs = n.featureSpecs ?? [];
    states.set(n, {
      node: n,
      feats: specs.map((sp, i) => parseAgreeFeat(sp, i)),
      dirty: false,
      notes: [],
    });
  }

  const chainMaxOcc = getChainMaxOcc(dtree);
  const depthMap = getDepthMap(dtree);
  const linearMap = getLinearOrder(dtree);
  const phases = parsePhaseSet(s.phaseHeads);
  const arrows: AgreeArrowPlan[] = [];
  const remergeArrows: { from: DNode; to: DNode }[] = [];
  const steps: AgreeStep[] = [];
  const warnings: string[] = [];
  let crashed = false;
  let defaulted = false;
  let nextShareIdx = 1;

  const unifyShareIndices = (keepIdx: number, dropIdx: number) => {
    if (keepIdx === dropIdx) return;
    for (const st of states.values()) {
      for (const f of st.feats) {
        if (f.shareIndex === dropIdx) {
          f.shareIndex = keepIdx;
          st.dirty = true;
        }
      }
    }
  };

  const propagateSharedValue = (idx: number, val: string) => {
    const comps = parsePhiComponents(val);
    for (const st of states.values()) {
      for (const f of st.feats) {
        if (f.shareIndex === idx && !f.valued) {
          f.valued = true;
          f.value = val;
          if (comps.person !== undefined) f.person = comps.person;
          if (comps.number !== undefined) f.number = comps.number;
          if (comps.gender !== undefined) f.gender = comps.gender;
          if (s.checkedMarking === 'strike-uninterpretable' && !f.interpretable) {
            f.checked = true;
          }
          st.dirty = true;
        }
      }
    }
  };

  // Highest (pronounced, occ === 1) copy of each chain for PF linearization (Marušič et al. 2015)
  const chainHighestNode = new Map<string, DNode>();
  for (const n of dtree.nodes) {
    if (n.chainRef && (n.chainRef.occ === 1 || !chainHighestNode.has(n.chainRef.id))) {
      chainHighestNode.set(n.chainRef.id, n);
    }
  }

  // For Bjorkman & Zeijlstra (2019): upward checking records accessible pairs (higher -> lower)
  const accessibleDown = new Map<DNode, DNode[]>();
  // For Poole (2024): Principle of Minimal Compliance (PMC) ignores previous goals of the same head
  const pmcIgnoredByHead = new Map<DNode, Set<DNode>>();
  const headAgreedGoals = new Map<DNode, DNode[]>();
  // For Roberts (2010) / den Dikken & Dékány (2021): defective-goal cliticization / incorporation
  const defectiveIncorps: { probeNode: DNode; goalNode: DNode; headTarget: DNode | null }[] = [];
  const defectiveGoalsSeen = new Set<string>();
  const recordDefectiveIncorp = (probeNode: DNode, goalNode: DNode, gState: NodeState, pf: ParsedAgreeFeat) => {
    if (!isDefectiveGoalNode(goalNode, gState, pf, s)) return false;
    const key = `${probeNode.key}->${goalNode.key}`;
    if (defectiveGoalsSeen.has(key)) return true;
    defectiveGoalsSeen.add(key);
    defectiveIncorps.push({ probeNode, goalNode, headTarget: findHeadChild(goalNode) });
    steps.push({
      probe: nodeTag(probeNode),
      feature: pf.spec.attr,
      goal: nodeTag(goalNode),
      outcome: 'agreed',
      detail: `Defective goal ${nodeTag(goalNode)} incorporated onto ${nodeTag(probeNode)} (F(G) ⊂ F(P), Roberts 2010; den Dikken & Dékány 2021)`,
    });
    return true;
  };
  // For automatic EPP movement to Spec,HP when an EPP-bearing head agrees
  const eppMoves: { headNode: DNode; goalNode: DNode; eppFeat: ParsedAgreeFeat }[] = [];
  const eppMovedHeads = new Set<DNode>();

  const findMaxProjection = (headNode: DNode): DNode | null => {
    const parent = headNode.parents[0];
    if (!parent) return null;
    if (
      analyseLabel(parent.label).level === 1 &&
      parent.parents[0] &&
      analyseLabel(parent.parents[0].label).cat === analyseLabel(headNode.label).cat
    ) {
      return parent.parents[0];
    }
    return parent;
  };

  const canEppMove = (headNode: DNode, goalNode: DNode): boolean => {
    if (s.locus === 'postsyntactic' || goalNode.kind !== 'phrase' || goalNode === headNode) return false;
    // Roberts (2010, p. 5): defective goals incorporate onto the probe head and cannot satisfy XP-EPP
    if (s.defectiveGoals === 'incorporate') {
      const gSt = states.get(goalNode);
      const pSt = states.get(headNode);
      const pf = pSt?.feats.find((f) => f.family === 'phi' || f.family === 'person' || f.family === 'number');
      if (gSt && pf && isDefectiveGoalNode(goalNode, gSt, pf, s)) return false;
    }
    const hp = findMaxProjection(headNode);
    if (!hp) return false;
    if (!isDominatedBy(goalNode, hp) || isDominatedBy(headNode, goalNode)) return false;
    if (goalNode.parents[0] === hp) return false;
    // Never extract from an existing specifier of HP
    const hpInfo = analyseLabel(hp.label);
    for (const ch of hp.children) {
      if (isSpecChild(ch, hp) && isDominatedBy(goalNode, ch)) return false;
      if (ch.kind === 'phrase' && ch !== goalNode && isDominatedBy(goalNode, ch)) {
        const chInfo = analyseLabel(ch.label);
        if (chInfo.cat !== hpInfo.cat && hp.children.length >= 2 && ch === hp.children[0] && !isHeadOf(ch, hp)) {
          return false;
        }
      }
    }
    // Never re-move a chain that already has an occurrence as Spec,HP or outside HP
    if (goalNode.chainRef) {
      for (const n of dtree.nodes) {
        if (n.chainRef?.id === goalNode.chainRef.id && (n.parents[0] === hp || !isDominatedBy(n, hp))) {
          return false;
        }
      }
    }
    return true;
  };

  const maybeScheduleEppMove = (headNode: DNode, headState: NodeState, candidateGoals: DNode[]) => {
    if (eppMovedHeads.has(headNode)) return;
    const eppFeat = headState.feats.find((f) => f.moveTrigger === 'final' && !f.checked);
    if (!eppFeat) return;
    const target = candidateGoals.find((g) => canEppMove(headNode, g));
    if (!target) return;
    eppMovedHeads.add(headNode);
    eppFeat.checked = s.checkedMarking === 'strike-uninterpretable';
    headState.dirty = true;
    eppMoves.push({ headNode, goalNode: target, eppFeat });
    const hp = findMaxProjection(headNode);
    steps.push({
      probe: nodeTag(headNode),
      feature: eppFeat.spec.attr,
      goal: nodeTag(target),
      outcome: 'agreed',
      detail: `EPP moved ${nodeTag(target)} to Spec,${hp ? normCat(hp) : 'HP'} (Agree arrow stays on lower copy)`,
    });
  };

  // Bottom-up probe ordering: deepest first, right-to-left on ties
  const orderedNodes = [...dtree.nodes]
    .filter((n) => n.kind === 'phrase')
    .sort((a, b) => (depthMap.get(b)! - depthMap.get(a)!) || ((linearMap.get(b) ?? 0) - (linearMap.get(a) ?? 0)));

  const addArrow = (from: DNode, to: DNode, failed: boolean, label?: string) => {
    const existing = arrows.find((x) => x.from === from && x.to === to && x.failed === failed);
    if (!existing) {
      arrows.push({ from, to, failed, label });
    } else if (label && existing.label && !existing.label.split(', ').includes(label)) {
      existing.label = `${existing.label}, ${label}`;
    } else if (label && !existing.label) {
      existing.label = label;
    }
  };

  const addRemergeArrow = (from: DNode, to: DNode) => {
    if (!remergeArrows.some((x) => x.from === from && x.to === to)) {
      remergeArrows.push({ from, to });
    }
  };

  const addNodeNote = (st: NodeState, note: string) => {
    if (!st.notes.includes(note)) st.notes.push(note);
  };

  // Phase / Horizon boundary check when descending from probeNode into `node`
  const blockedBoundary = (probeNode: DNode, probeFeat: ParsedAgreeFeat, node: DNode, visitedFromRoot: DNode[]): string | null => {
    if (s.locality === 'none') return null;

    if (s.locality === 'horizons') {
      const hCat = probeFeat.horizonCat ?? s.horizonCategory;
      if (hasLabelMatch(node, hCat) && !isDominatedBy(probeNode, node)) {
        return `Horizon boundary (⊣${hCat})`;
      }
      return null;
    }

    // Check PIC1 / PIC2 on phase phrases strictly between probe and node
    const parent = node.parents[0];
    if (!parent || !isPhaseNode(parent, phases)) return null;
    if (isDominatedBy(probeNode, parent)) return null;

    // Head and specifier edge of phase HP remain accessible under PIC1 & PIC2
    if (isHeadOf(node, parent) || isSpecifierOf(node, parent)) return null;
    // Allow descending along bar-level projections of the phase head so multiple specifiers stay at the edge
    const nodeInfo = analyseLabel(node.label);
    const parentInfo = analyseLabel(parent.label);
    if (nodeInfo.level === 1 && nodeInfo.cat === parentInfo.cat) return null;

    if (s.locality === 'pic1') {
      // PIC1: complement of phase head H is inaccessible immediately outside HP
      return `PIC1 phase boundary (${normCat(parent)})`;
    }
    // PIC2: complement of H is inaccessible once a higher phase head Z (either the probe itself
    // or a phase projection between probe and H) merges above HP
    const probeIsHigherPhase = isPhaseNode(probeNode, phases);
    const hasHigherPhase =
      probeIsHigherPhase ||
      visitedFromRoot.some(
        (anc) => anc !== parent && isPhaseNode(anc, phases) && isDominatedBy(parent, anc) && !isDominatedBy(probeNode, anc),
      );
    if (hasHigherPhase) return `PIC2 phase boundary (${normCat(parent)})`;
    return null;
  };

  const collectDownward = (
    probeNode: DNode,
    probeFeat: ParsedAgreeFeat,
  ): { cands: DNode[]; blocked: { node: DNode; reason: string }[]; eqGroups: Map<DNode, DNode> } => {
    const cands: DNode[] = [];
    const blocked: { node: DNode; reason: string }[] = [];
    const eqGroups = new Map<DNode, DNode>();
    const seen = new Set<DNode>();

    const startRoots: DNode[] = [];
    let cur: DNode | undefined = probeNode;
    while (cur && cur.parents[0]) {
      const p: DNode = cur.parents[0];
      if (p.children.length >= 2) {
        for (const sib of p.children) {
          if (sib !== cur) startRoots.push(sib);
        }
        break;
      }
      cur = p;
    }

    const pushBlocked = (node: DNode, reason: string) => {
      if (node.kind !== 'phrase') return;
      const st = states.get(node);
      if (st && nodeMatchesFamily(st, probeFeat, s) && isChainCopyVisible(node, probeNode, chainMaxOcc, states, s)) {
        if (!blocked.some((b) => b.node === node)) blocked.push({ node, reason });
      }
      for (const ch of node.children) pushBlocked(ch, reason);
    };

    const recordCandidate = (n: DNode) => {
      if (!isChainCopyVisible(n, probeNode, chainMaxOcc, states, s)) return;
      cands.push(n);
      if (s.equidistantSpecs !== 'strict') {
        const proj = eqProjectionOf(n);
        if (proj) eqGroups.set(n, proj);
      }
    };

    if (s.searchOrder === 'dfs') {
      const dfs = (n: DNode, ancs: DNode[], inSpec: boolean) => {
        if (seen.has(n) || n === probeNode || n.kind !== 'phrase') return;
        seen.add(n);
        const reason = blockedBoundary(probeNode, probeFeat, n, ancs);
        if (reason) {
          pushBlocked(n, reason);
          return;
        }
        recordCandidate(n);
        if (inSpec && s.specifierOpacity === 'opaque-interior') {
          for (const ch of n.children) pushBlocked(ch, 'Specifier island (CED)');
          return;
        }
        n.children.forEach((ch) => {
          dfs(ch, [...ancs, n], isSpecChild(ch, n));
        });
      };
      for (const r of startRoots) dfs(r, r.parents[0] ? [r.parents[0]] : [], false);
    } else {
      // BFS (Minimal Search)
      const queue: { n: DNode; ancs: DNode[]; inSpec: boolean }[] = startRoots.map((r) => ({
        n: r,
        ancs: r.parents[0] ? [r.parents[0]] : [],
        inSpec: false,
      }));
      while (queue.length) {
        const { n, ancs, inSpec } = queue.shift()!;
        if (seen.has(n) || n === probeNode || n.kind !== 'phrase') continue;
        seen.add(n);
        const reason = blockedBoundary(probeNode, probeFeat, n, ancs);
        if (reason) {
          pushBlocked(n, reason);
          continue;
        }
        recordCandidate(n);
        if (inSpec && s.specifierOpacity === 'opaque-interior') {
          for (const ch of n.children) pushBlocked(ch, 'Specifier island (CED)');
          continue;
        }
        if (s.equidistantSpecs !== 'strict') {
          const specs = n.children.filter((ch) => isSpecChild(ch, n));
          const rest = n.children.filter((ch) => !specs.includes(ch));
          for (const ch of [...specs, ...rest]) {
            queue.push({ n: ch, ancs: [...ancs, n], inSpec: specs.includes(ch) });
          }
        } else {
          n.children.forEach((ch) => {
            queue.push({ n: ch, ancs: [...ancs, n], inSpec: isSpecChild(ch, n) });
          });
        }
      }
    }

    return { cands, blocked, eqGroups };
  };

  const collectUpward = (
    probeNode: DNode,
    probeFeat?: ParsedAgreeFeat,
  ): { cands: DNode[]; blocked: { node: DNode; reason: string }[] } => {
    const cands: DNode[] = [];
    const blocked: { node: DNode; reason: string }[] = [];
    const seen = new Set<DNode>();
    let phasesExited = 0;
    let blockedReason: string | null = null;
    const hCat = probeFeat?.horizonCat ?? s.horizonCategory;

    const recordCandidate = (node: DNode) => {
      if (seen.has(node) || node.kind !== 'phrase') return;
      seen.add(node);
      if (!isChainCopyVisible(node, probeNode, chainMaxOcc, states, s)) return;
      if (blockedReason) {
        const st = states.get(node);
        if (probeFeat && st && nodeMatchesFamily(st, probeFeat, s)) {
          blocked.push({ node, reason: blockedReason });
        }
      } else {
        cands.push(node);
      }
    };

    let cur: DNode | undefined = probeNode;
    while (cur && cur.parents[0]) {
      const p: DNode = cur.parents[0];
      if (p.children.length >= 2) {
        for (const sib of p.children) {
          if (sib === cur || sib.kind !== 'phrase') continue;
          // Direct c-commanding sister (e.g., Spec,HP or higher head's phrase)
          recordCandidate(sib);
          // Under Upward Agree, a higher head's projection also makes that head visible
          if (sib.parents[0] && sib !== cur) {
            const headChild = sib.children.find((ch) => ch.kind === 'phrase' && !ch.children.some((g) => g.kind === 'phrase'));
            if (headChild) recordCandidate(headChild);
          }
        }
      }
      // Update upward locality barrier when exiting `p` into its mother
      if (!blockedReason && s.locality !== 'none') {
        if (s.locality === 'horizons' && hasLabelMatch(p, hCat)) {
          blockedReason = `Horizon boundary (⊣${hCat})`;
        } else if ((s.locality === 'pic1' || s.locality === 'pic2') && isPhaseNode(p, phases)) {
          const atEdge = isHeadOf(cur, p) || isSpecifierOf(cur, p);
          if (!atEdge) {
            phasesExited++;
            if (s.locality === 'pic1' && phasesExited >= 1) {
              blockedReason = `PIC1 phase boundary (${normCat(p)})`;
            } else if (s.locality === 'pic2' && phasesExited >= 2) {
              blockedReason = `PIC2 phase boundary (${normCat(p)})`;
            }
          }
        }
      }
      cur = p;
    }
    return { cands, blocked };
  };

  const collectCyclic = (probeNode: DNode, probeFeat: ParsedAgreeFeat): { cands: DNode[]; blocked: { node: DNode; reason: string }[]; eqGroups: Map<DNode, DNode> } => {
    // Cycle 1: complement (downward)
    const down = collectDownward(probeNode, probeFeat);
    // Cycle 2: Spec,HP (first specifier of projection HP)
    const cands = [...down.cands];
    const seen = new Set(cands);
    const parent = probeNode.parents[0];
    const hp = parent && parent.label.some((r) => r.text.includes("'") || r.text.includes('′')) ? parent.parents[0] : parent;
    if (hp && hp.children.length >= 2) {
      const spec = hp.children[0];
      if (spec !== probeNode && spec.kind === 'phrase' && !seen.has(spec) && isChainCopyVisible(spec, probeNode, chainMaxOcc, states, s)) {
        seen.add(spec);
        cands.push(spec);
      }
    }
    // Cycle 3 (Clem 2023): XP projection expands to HP's sister
    if (s.cyclicExpansion === 'xp-projection' && hp && hp.parents[0]) {
      const gp = hp.parents[0];
      for (const sib of gp.children) {
        if (sib !== hp && sib.kind === 'phrase' && !seen.has(sib) && isChainCopyVisible(sib, probeNode, chainMaxOcc, states, s)) {
          seen.add(sib);
          cands.push(sib);
        }
      }
    }
    return { cands, blocked: down.blocked, eqGroups: down.eqGroups };
  };

  // Pass 0 (Bjorkman & Zeijlstra 2019): Upward Checking establishes Accessibility links
  if (s.direction === 'upward' && s.upwardTrigger === 'accessibility') {
    for (const pNode of orderedNodes) {
      const pState = states.get(pNode)!;
      const checkingFeats = pState.feats.filter(isCheckingProbe);
      if (!checkingFeats.length) continue;
      for (const pf of checkingFeats) {
        const upCands = collectUpward(pNode, pf).cands;
        for (const gNode of upCands) {
          const gState = states.get(gNode)!;
          const match = gState.feats.find(
            (gf) => gf.interpretable && gf.family === pf.family && (pf.family !== 'other' || gf.normAttr === pf.normAttr),
          );
          if (match) {
            const list = accessibleDown.get(gNode) ?? [];
            if (!list.includes(pNode)) list.push(pNode);
            accessibleDown.set(gNode, list);
            if (!pf.valued && match.valued) {
              pf.valued = true;
              pf.value = match.value;
              pf.person = match.person;
              pf.number = match.number;
              pf.gender = match.gender;
              pf.checked = true;
              pState.dirty = true;
              addArrow(pNode, gNode, false);
              steps.push({
                probe: nodeTag(pNode),
                feature: pf.spec.attr,
                goal: nodeTag(gNode),
                outcome: 'agreed',
                detail: `Upward checking (iF > uF) valued ${pf.spec.attr}: ${match.value} and licensed accessibility`,
              });
            }
            break;
          }
        }
      }
    }
  }

  const caseCfg = getCaseConfig(s.caseAssignment);
  const unmarkedCaseLabel = caseCfg.erg !== 'off' && caseCfg.acc === 'off' ? 'ABS' : 'NOM';

  const maximalProjOf = (h: DNode): DNode => {
    const hCat = analyseLabel(h.label).cat;
    let cur = h;
    while (cur.parents[0]) {
      const p = cur.parents[0];
      const pInfo = analyseLabel(p.label);
      if (pInfo.cat === hCat && (pInfo.level === 1 || pInfo.level === 'P')) {
        cur = p;
        if (pInfo.level === 'P') break;
      } else {
        break;
      }
    }
    return cur;
  };

  // Dependent Case as Agree helper (pure head-based 2nd-goal assignment: T→ACC, v→ERG, V/Appl→DAT)
  const resolveDependentCaseValue = (probeNode: DNode): string | undefined => {
    const pState = states.get(probeNode);
    const probeCase = pState?.feats.find((f) => f.family === 'case' && f.valued && f.value)?.value;
    if (probeCase) return probeCase;
    const pRawCat = normCat(probeNode);
    const pUpper = pRawCat.toUpperCase();
    if ((pUpper === 'T' || pUpper === 'INFL' || pUpper === 'I' || pUpper === 'C') && caseCfg.acc === 'acc-dep') {
      return 'ACC';
    }
    if ((pRawCat === 'v' || /^voice$/i.test(pRawCat)) && caseCfg.erg === 'erg-dep') {
      return 'ERG';
    }
    if ((pRawCat === 'V' || /^appl$/i.test(pRawCat)) && caseCfg.dat === 'dat-dep') {
      return 'DAT';
    }
    return undefined;
  };

  const assignDependentCaseToGoal = (
    probeNode: DNode,
    firstGoal: DNode,
    secondGoalState: NodeState,
    reason: string,
  ): boolean => {
    if (s.locus === 'postsyntactic') return false;
    const val = resolveDependentCaseValue(probeNode);
    if (!val) return false;
    const cf = secondGoalState.feats.find((f) => f.family === 'case' && !f.valued);
    if (cf) {
      cf.valued = true;
      cf.value = val;
      cf.caseVal = val;
      cf.caseTier = classifyCase(val).caseTier;
      cf.checked = s.checkedMarking === 'strike-uninterpretable';
      secondGoalState.dirty = true;
    } else if (!secondGoalState.feats.some((f) => f.family === 'case')) {
      const parsedCase = parseAgreeFeat(parseFeature(`Case: ${val}`), secondGoalState.feats.length);
      secondGoalState.feats.push(parsedCase);
      secondGoalState.dirty = true;
    } else {
      return false;
    }
    steps.push({
      probe: nodeTag(probeNode),
      feature: 'Case',
      goal: nodeTag(secondGoalState.node),
      outcome: 'agreed',
      detail: `Dependent case ${val} assigned to ${nodeTag(secondGoalState.node)} after ${nodeTag(firstGoal)} — ${reason}`,
    });
    return true;
  };

  // Structural Agree case reflex helper: prefers explicit Case feature on the probe head itself
  const applyCaseReflex = (probeNode: DNode, goalState: NodeState) => {
    const hasNom = caseCfg.nom === 'nom-agree';
    const hasAcc = caseCfg.acc === 'acc-v';
    const hasErg = caseCfg.erg === 'erg-v';
    const hasDat = caseCfg.dat === 'dat-appl';
    if ((!hasNom && !hasAcc && !hasErg && !hasDat) || s.locus === 'postsyntactic') return;
    const cf = goalState.feats.find((f) => f.family === 'case' && !f.valued);
    if (!cf) return;
    const pState = states.get(probeNode);
    const probeCase = pState?.feats.find((f) => f.family === 'case' && f.valued && f.value)?.value;
    const rawCat = normCat(probeNode);
    const pCat = rawCat.toUpperCase();
    const isNomHead = pCat === 'T' || pCat === 'INFL' || pCat === 'I' || pCat === 'C';
    const isVHead = rawCat === 'v' || /^voice$/i.test(rawCat);
    const isApplHead = /^appl$/i.test(rawCat);
    const isInSpec = isVHead && isSpecifierOf(goalState.node, maximalProjOf(probeNode));
    let val: string | undefined;
    if (probeCase) {
      const upperCase = probeCase.toUpperCase();
      if (upperCase === 'NOM' || upperCase === 'ABS') {
        if (hasNom) val = probeCase;
      } else if (upperCase === 'ACC') {
        if (hasAcc && !isInSpec) val = probeCase;
      } else if (upperCase === 'ERG') {
        if (hasErg) val = probeCase;
      } else if (upperCase === 'DAT') {
        if (hasDat) val = probeCase;
      } else {
        val = probeCase;
      }
    } else if (isNomHead && hasNom) {
      val = unmarkedCaseLabel;
    } else if (isVHead && hasAcc && !isInSpec) {
      val = 'ACC';
    } else if (isVHead && hasErg && isInSpec) {
      val = 'ERG';
    } else if (isApplHead && hasDat) {
      val = 'DAT';
    }
    if (!val) return;
    cf.valued = true;
    cf.value = val;
    cf.caseVal = val;
    cf.caseTier = classifyCase(val).caseTier;
    cf.checked = s.checkedMarking === 'strike-uninterpretable';
    goalState.dirty = true;
  };

  interface SubProbeOutcome {
    label: string;
    family: FeatureFamily;
    valued: boolean;
    value?: string;
    status: 'agreed' | 'defaulted' | 'deleted' | 'crashed' | 'shared';
    goals: DNode[];
    failedGoal?: DNode;
  }

  const runSingleProbe = (
    pNode: DNode,
    pState: NodeState,
    pf: ParsedAgreeFeat,
    subLabel?: string,
    deferWrite = false,
  ): SubProbeOutcome => {
    const featLabel = subLabel ? `${pf.spec.attr}.${subLabel}` : pf.spec.attr;
    let cands: DNode[] = [];
    let blocked: { node: DNode; reason: string }[] = [];
    let eqGroups = new Map<DNode, DNode>();

    if (s.direction === 'downward') {
      const res = collectDownward(pNode, pf);
      cands = res.cands;
      blocked = res.blocked;
      eqGroups = res.eqGroups;
    } else if (s.direction === 'upward') {
      const upRes = collectUpward(pNode, pf);
      cands = upRes.cands;
      blocked = upRes.blocked;
      if (s.upwardTrigger === 'accessibility') {
        const acc = accessibleDown.get(pNode) ?? [];
        for (const g of acc) if (!cands.includes(g)) cands.push(g);
      }
      // Track downward-only candidates as blocked due to wrong direction
      const downRes = collectDownward(pNode, pf);
      for (const dn of downRes.cands) {
        if (!cands.includes(dn)) {
          const st = states.get(dn);
          if (st && nodeMatchesFamily(st, pf, s)) {
            blocked.push({ node: dn, reason: 'Upward Agree only (goal is below probe)' });
          }
        }
      }
    } else if (s.direction === 'cyclic') {
      const res = collectCyclic(pNode, pf);
      cands = res.cands;
      blocked = res.blocked;
      eqGroups = res.eqGroups;
    } else {
      // bidirectional
      const downRes = collectDownward(pNode, pf);
      const upRes = collectUpward(pNode, pf);
      blocked = [...downRes.blocked, ...upRes.blocked];
      eqGroups = downRes.eqGroups;
      if (s.bidirectionalPriority === 'up-first') {
        cands = [...upRes.cands, ...downRes.cands.filter((x) => !upRes.cands.includes(x))];
      } else if (s.bidirectionalPriority === 'simultaneous') {
        const combined = [...new Set([...downRes.cands, ...upRes.cands])];
        combined.sort((a, b) => treeDistance(pNode, a, depthMap) - treeDistance(pNode, b, depthMap));
        cands = combined;
      } else {
        cands = [...downRes.cands, ...upRes.cands.filter((x) => !downRes.cands.includes(x))];
      }
    }

    const hasEquidistantEligible = (candIdx: number): boolean => {
      if (s.equidistantSpecs === 'strict') return false;
      const grp = eqGroups.get(cands[candIdx]);
      if (!grp) return false;
      for (let j = candIdx + 1; j < cands.length; j++) {
        const other = cands[j];
        if (eqGroups.get(other) !== grp) continue;
        const oState = states.get(other);
        if (oState && nodeMatchesFamily(oState, pf, s) && isGoalActive(oState, s) && matchesCaseDiscrim(oState, s)) {
          return true;
        }
      }
      return false;
    };

    const matchedGoals: { node: DNode; state: NodeState; feat: ParsedAgreeFeat; resolvedVal?: string; conjunctUsed?: DNode; conjNum?: 'SG' | 'DU' | 'PL' }[] = [];
    let stoppedByDefective: { node: DNode; reason: string } | null = null;
    const seenChains = new Set<string>();
    const articulatedRemaining = s.probeModel === 'articulated' ? initialArticulatedSegments(pf, s) : null;
    const artOp: ArticulatedLogic = pf.articulatedOp ?? 'conjunctive';
    const deactMode: ArticulatedDeactivation = pf.deactSpec ?? s.articulatedDeactivation;
    const goalRes: MultiGoalResolution = pf.resSpec ?? 'separate';
    const bestMatchSkipped = new Set<DNode>();
    let bestMatchUsed = false;
    let activeIntSpec: string[] | undefined = pf.intSpec;
    const dynamicUpdates: string[] = [];
    let satHaltedBefore: DNode[] = [];
    let activatedFootprint: Set<string> | undefined;
    const activationBlocked: { node: DNode; extra: string[] }[] = [];
    const pmcIgnored = s.multiProbeBehavior === 'ordered-pmc' ? pmcIgnoredByHead.get(pNode) : undefined;

    for (let candIdx = 0; candIdx < cands.length; candIdx++) {
      const cand = cands[candIdx];
      if (cand.chainRef && seenChains.has(cand.chainRef.id)) continue;
      if (pmcIgnored?.has(cand)) continue;
      if (bestMatchSkipped.has(cand)) continue;

      // Hammerly (2024) Best Match across equidistant specifiers of the same head
      if (articulatedRemaining && s.equidistantSpecs === 'best-match') {
        const grp = eqGroups.get(cand);
        if (grp) {
          const groupCands = cands.slice(candIdx).filter((x) => {
            if (eqGroups.get(x) !== grp) return false;
            if (bestMatchSkipped.has(x)) return false;
            if (x.chainRef && seenChains.has(x.chainRef.id)) return false;
            if (pmcIgnored?.has(x)) return false;
            const st = states.get(x)!;
            return !!nodeMatchesFamily(st, pf, s) && isGoalActive(st, s) && matchesCaseDiscrim(st, s);
          });
          if (groupCands.length >= 2) {
            const scored = groupCands.map((x) => ({
              node: x,
              score: [...entailedSegments(states.get(x)!, pf, s)].filter((seg) => articulatedRemaining.has(seg)).length,
            }));
            const maxScore = Math.max(...scored.map((it) => it.score));
            if (maxScore > 0) {
              for (const it of scored) {
                if (it.score < maxScore) {
                  bestMatchSkipped.add(it.node);
                  bestMatchUsed = true;
                }
              }
              if (bestMatchSkipped.has(cand)) continue;
            }
          }
        }
      }

      const gState = states.get(cand)!;

      // Check Upward interpretability restriction (Zeijlstra 2012)
      if (s.direction === 'upward' && s.upwardTrigger === 'interpretability') {
        const matchAny = nodeMatchesFamily(gState, pf, s);
        if (matchAny && !matchAny.interpretable && !accessibleDown.get(pNode)?.includes(cand)) {
          blocked.push({ node: cand, reason: 'Zeijlstra Upward Agree requires interpretable [iF] goal' });
          continue;
        }
      }

      // Conjunction phrase (&P / BoolP) handling (Marušič, Nevins & Badecker 2015)
      if (isConjunctionPhrase(cand) && (pf.family === 'phi' || pf.family === 'number' || pf.family === 'gender')) {
        const linBase =
          s.conjunctionAgree === 'closest' && cand.chainRef
            ? (chainHighestNode.get(cand.chainRef.id) ?? cand)
            : cand;
        const conjuncts = getConjuncts(cand);
        const linConjuncts = getConjuncts(linBase);
        if (conjuncts.length >= 2) {
          const resNum = computeResolvedNumber(conjuncts, states);
          const pickPool = s.conjunctionAgree === 'closest' ? linConjuncts : conjuncts;
          const first = pickPool[0];
          const closest = [...pickPool].sort(
            (a, b) =>
              Math.abs((linearMap.get(a) ?? 0) - (linearMap.get(pNode) ?? 0)) -
              Math.abs((linearMap.get(b) ?? 0) - (linearMap.get(pNode) ?? 0)),
          )[0];
          let targetConj = s.conjunctionAgree === 'closest' ? closest : first;
          // If computed Num is undefined (φ-less conjunct such as 5&Up), fall back to the φ-bearing conjunct under HCA/CCA
          if (!resNum && s.conjunctionAgree !== 'resolved-only' && !hasAnyPhiFeature(states.get(targetConj)!)) {
            const alt = pickPool.find((c) => hasAnyPhiFeature(states.get(c)!));
            if (alt) targetConj = alt;
          }
          const conjNum = pickConjunctNumber(targetConj, states);
          const conjGen = pickConjunctGender(targetConj, states);
          const defGen = 'M';

          let outNum = resNum ?? 'SG';
          let outGen = defGen;
          let arrowTarget = cand;
          let conjunctUsed: DNode | undefined;

          if (pf.family === 'number') {
            if (resNum) {
              outNum = resNum;
              arrowTarget = cand;
            } else if (s.conjunctionAgree !== 'resolved-only' && conjNum) {
              outNum = conjNum;
              arrowTarget = targetConj;
              conjunctUsed = targetConj;
            } else {
              outNum = 'SG';
              arrowTarget = cand;
            }
          } else if (s.conjunctionAgree === 'resolved-only') {
            outGen = defGen;
            if (!resNum) outNum = 'SG';
          } else {
            const consistent = !s.conjunctionConsistency || !resNum || conjNum === resNum;
            if (consistent && conjGen) {
              outGen = conjGen;
              arrowTarget = targetConj;
              conjunctUsed = targetConj;
              if (!resNum && conjNum) outNum = conjNum;
            } else if (!consistent) {
              steps.push({
                probe: nodeTag(pNode),
                feature: featLabel,
                goal: nodeTag(targetConj),
                outcome: 'defaulted',
                detail: `Consistency Principle blocked partial gender from ${nodeTag(targetConj)} (${conjNum} ≠ ${resNum}); using default ${defGen}`,
              });
              defaulted = true;
            }
          }
          const resolvedVal = pf.family === 'number' ? outNum : pf.family === 'gender' ? outGen : `${outNum}.${outGen}`;
          const dummyFeat: ParsedAgreeFeat = {
            index: -1,
            spec: pf.spec,
            family: pf.family,
            normAttr: pf.normAttr,
            interpretable: true,
            valued: true,
            value: resolvedVal,
            checked: false,
            number: outNum,
            gender: outGen,
          };
          matchedGoals.push({ node: arrowTarget, state: states.get(arrowTarget)!, feat: dummyFeat, resolvedVal, conjunctUsed, conjNum: outNum });
          if (s.probeModel === 'single') break;
          continue;
        }
      }

      const matchFeat = nodeMatchesFamily(gState, pf, s);

      // Interaction & Satisfaction (Deal 2024): dissociate INT (value copying) from SAT (search halt); empty SAT = insatiable
      if (s.probeModel === 'interaction-satisfaction') {
        const sat = pf.satSpec ?? [];
        const doesInt = matchesIntTokens(gState, pf, activeIntSpec, s);
        const doesSat = satisfiesSat(gState, sat, s);
        if (!doesInt && !doesSat) continue;
        const active = isGoalActive(gState, s);
        const caseOk = matchesCaseDiscrim(gState, s);
        const caseTier = nodeCaseTier(gState);
        if (!active || !caseOk) {
          const reason = !caseOk ? `Case inaccessible (${caseTier?.toUpperCase()})` : `Inactive goal (Case already valued)`;
          if ((s.intervention === 'defective' || (s.intervention === 'relativized' && bearsMatchingClassFeature(gState, pf, s))) && !hasEquidistantEligible(candIdx)) {
            stoppedByDefective = { node: cand, reason: `${s.intervention === 'relativized' ? 'Relativized' : 'Defective'} Intervention: ${reason}` };
            break;
          }
          blocked.push({ node: cand, reason });
          continue;
        }
        if (doesInt && matchFeat) {
          if (cand.chainRef) seenChains.add(cand.chainRef.id);
          matchedGoals.push({ node: cand, state: gState, feat: matchFeat });
          const narrow = dynamicNarrowForGoal(gState, s);
          if (narrow) {
            const nextInt = narrowIntSpec(activeIntSpec, narrow);
            const prevKey = (activeIntSpec ?? []).join('+');
            const nextKey = nextInt.join('+');
            if (nextKey !== prevKey) {
              activeIntSpec = nextInt;
              dynamicUpdates.push(`dynamic interaction updated INT → [${nextKey}]`);
            }
          }
        }
        if (doesSat) {
          satHaltedBefore = cands.slice(candIdx + 1).filter((other) => {
            if (other.chainRef && (other.chainRef.id === cand.chainRef?.id || seenChains.has(other.chainRef.id))) return false;
            const oState = states.get(other)!;
            return (
              matchesIntTokens(oState, pf, activeIntSpec, s) &&
              !!nodeMatchesFamily(oState, pf, s) &&
              isGoalActive(oState, s) &&
              matchesCaseDiscrim(oState, s)
            );
          });
          break;
        }
        continue;
      }

      // Under Defective Intervention (Chomsky 2000; Holmberg & Hróarsdóttir 2004), an ineligible
      // φ-bearing DP blocks a φ/person/number/gender probe even if it lacks the exact matching sub-feature.
      const defectiveHit =
        !matchFeat &&
        s.intervention === 'defective' &&
        (pf.family === 'phi' || pf.family === 'person' || pf.family === 'number' || pf.family === 'gender') &&
        hasAnyPhiFeature(gState) &&
        (!isGoalActive(gState, s) || !matchesCaseDiscrim(gState, s));
      if (defectiveHit) {
        const caseTier = nodeCaseTier(gState);
        const reason = !matchesCaseDiscrim(gState, s) ? `Case inaccessible (${caseTier?.toUpperCase()})` : `Inactive goal (Case already valued)`;
        if (hasEquidistantEligible(candIdx)) {
          blocked.push({ node: cand, reason });
          continue;
        }
        stoppedByDefective = { node: cand, reason: `Defective Intervention: ${reason}` };
        break;
      }

      if (!matchFeat) continue;

      // Feature sharing accepts unvalued goal features too
      if (s.valuationMechanism === 'sharing' && !matchFeat.valued) {
        let idx: number;
        if (pf.shareIndex !== undefined && matchFeat.shareIndex !== undefined) {
          idx = Math.min(pf.shareIndex, matchFeat.shareIndex);
          unifyShareIndices(idx, Math.max(pf.shareIndex, matchFeat.shareIndex));
        } else {
          idx = pf.shareIndex ?? matchFeat.shareIndex ?? nextShareIdx++;
        }
        pf.shareIndex = idx;
        matchFeat.shareIndex = idx;
        pState.dirty = true;
        gState.dirty = true;
        if (!deferWrite) addArrow(pNode, cand, false);
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(cand),
          outcome: 'shared',
          detail: `Feature sharing linked ${pf.spec.attr}[${idx}] ↔ ${matchFeat.spec.attr}[${idx}]`,
        });
        matchedGoals.push({ node: cand, state: gState, feat: matchFeat });
        if (s.probeModel === 'single') break;
        continue;
      }

      // Activity & Case Discrimination checks
      const active = isGoalActive(gState, s);
      const caseOk = matchesCaseDiscrim(gState, s);
      const caseTier = nodeCaseTier(gState);
      const eligible = active && caseOk;

      if (!eligible) {
        const reason = !caseOk ? `Case inaccessible (${caseTier?.toUpperCase()})` : `Inactive goal (Case already valued)`;
        if (s.intervention === 'defective' && !hasEquidistantEligible(candIdx)) {
          stoppedByDefective = { node: cand, reason: `Defective Intervention: ${reason}` };
          break;
        }
        if (s.intervention === 'relativized' && bearsMatchingClassFeature(gState, pf, s) && !hasEquidistantEligible(candIdx)) {
          stoppedByDefective = { node: cand, reason: `Relativized Intervention: ${reason}` };
          break;
        }
        // 'skip' (or non-matching feature class under 'relativized' / equidistant spec): look past
        blocked.push({ node: cand, reason });
        continue;
      }

      // Articulated probe entailment check (Béjar & Rezac 2009; Coon & Keine 2021; Hammerly 2024)
      if (articulatedRemaining) {
        const ent = entailedSegments(gState, pf, s);
        const hits = [...ent].filter((seg) => articulatedRemaining.has(seg));
        if (!hits.length) continue;
        if (cand.chainRef) seenChains.add(cand.chainRef.id);
        matchedGoals.push({ node: cand, state: gState, feat: matchFeat });

        const curGrp = s.equidistantSpecs !== 'strict' ? eqGroups.get(cand) : undefined;
        const hasTiedEqSibling =
          !!curGrp &&
          cands.slice(candIdx + 1).some((sib) => {
            if (eqGroups.get(sib) !== curGrp) return false;
            if (bestMatchSkipped.has(sib)) return false;
            if (sib.chainRef && seenChains.has(sib.chainRef.id)) return false;
            if (pmcIgnored?.has(sib)) return false;
            const sst = states.get(sib)!;
            if (!nodeMatchesFamily(sst, pf, s) || !isGoalActive(sst, s) || !matchesCaseDiscrim(sst, s)) return false;
            return [...entailedSegments(sst, pf, s)].some((seg) => articulatedRemaining.has(seg));
          });

        if (artOp === 'disjunctive') {
          if (!hasTiedEqSibling) break;
          continue;
        }
        // Conjunctive articulated probe
        if (hits.length === articulatedRemaining.size) {
          if (!hasTiedEqSibling) {
            articulatedRemaining.clear();
            break;
          }
          continue;
        }
        // Partial match: some-is-enough deactivates matched segments; all-or-nothing keeps them active
        if (deactMode === 'some-is-enough') {
          for (const seg of hits) articulatedRemaining.delete(seg);
        }
        continue;
      }

      // Probe Activation (Sichel & Toosarvandani 2025 §4, ex. 47ii): after G1 activates P,
      // subsequent goal G′ may Agree iff G′ ⊆ P (no unlicensed extra features).
      if (s.probeModel === 'probe-activation') {
        const candFeats = goalActivationFeatures(gState, pf, s);
        if (!activatedFootprint) {
          activatedFootprint = candFeats;
          if (cand.chainRef) seenChains.add(cand.chainRef.id);
          matchedGoals.push({ node: cand, state: gState, feat: matchFeat });
          continue;
        }
        const extra = [...candFeats].filter((f) => !activatedFootprint!.has(f));
        if (extra.length > 0) {
          activationBlocked.push({ node: cand, extra });
          continue;
        }
        if (cand.chainRef) seenChains.add(cand.chainRef.id);
        matchedGoals.push({ node: cand, state: gState, feat: matchFeat });
        continue;
      }

      if (cand.chainRef) seenChains.add(cand.chainRef.id);
      matchedGoals.push({ node: cand, state: gState, feat: matchFeat });

      if (s.probeModel === 'single') break;
    }

    // Check Nevins (2007/2011) Contiguous Agree & Matched Values under Multiple Agree
    if (s.probeModel === 'multiple' && s.multipleConstraints === 'contiguous-matched' && matchedGoals.length >= 2) {
      const hasBinaryPerson = matchedGoals.some((mg) =>
        mg.state.feats.some((f) => f.spec.notation === 'sign' && (f.normAttr === 'part' || f.normAttr === 'participant' || f.normAttr === 'auth' || f.normAttr === 'author')),
      );
      if ((pf.family === 'phi' || pf.family === 'person') && hasBinaryPerson) {
        const persons = matchedGoals.map((mg) => extractPhiFromState(mg.state, s).person);
        const has3Then12 = persons.some((p, i) => p === 3 && persons.slice(i + 1).some((q) => q === 1 || q === 2));
        if (has3Then12) {
          const intervener = matchedGoals.find((mg) => extractPhiFromState(mg.state, s).person === 3)!.node;
          const lower12 = matchedGoals.find((_, i) => {
            const p = persons[i];
            return (p === 1 || p === 2) && persons.slice(0, i).includes(3);
          })!.node;
          addArrow(pNode, lower12, true, '*PCC');
          addNodeNote(pState, '*PCC');
          crashed = true;
          steps.push({
            probe: nodeTag(pNode),
            feature: featLabel,
            goal: `${nodeTag(intervener)} > ${nodeTag(lower12)}`,
            outcome: 'pcc',
            detail: 'PCC violation: binary [-PART] (3rd person) interrupts Contiguous Agree before [+PART] (1st/2nd)',
          });
          return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: lower12 };
        }
        // Matched Values on [auth]/[author] (e.g. 1 [+AUTH] vs 2 [-AUTH])
        const isAuthProbe = pf.normAttr === 'auth' || pf.normAttr === 'author' || pf.normAttr === 'spkr' || pf.normAttr === 'speaker';
        if (isAuthProbe) {
          const has1 = persons.some((p) => p === 1);
          const has2 = persons.some((p) => p === 2);
          if (has1 && has2) {
            const second = matchedGoals[1].node;
            addArrow(pNode, second, true, '*PCC');
            addNodeNote(pState, '*PCC');
            crashed = true;
            steps.push({
              probe: nodeTag(pNode),
              feature: featLabel,
              goal: `${nodeTag(matchedGoals[0].node)} > ${nodeTag(second)}`,
              outcome: 'pcc',
              detail: 'Matched Values violation: [+AUTH] (1st) and [-AUTH] (2nd) disagree for [±author]',
            });
            return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: second };
          }
        }
      }
      // Explicit SG ([-PL] or iNum: SG) interrupts Contiguous Agree before PL ([+PL] or iNum: PL);
      // if SG is omitted (privative number, Nevins 2011), there is no conflict.
      if (pf.family === 'phi' || pf.family === 'number') {
        const nums = matchedGoals.map((mg) => extractPhiFromState(mg.state, s).number);
        const hasSgThenPl = nums.some((num, i) => num === 'SG' && nums.slice(i + 1).some((q) => q === 'PL'));
        if (hasSgThenPl) {
          const intervener = matchedGoals.find((mg) => extractPhiFromState(mg.state, s).number === 'SG')!.node;
          const lowerPl = matchedGoals.find((_, i) => nums[i] === 'PL' && nums.slice(0, i).includes('SG'))!.node;
          addArrow(pNode, lowerPl, true, '*NCC');
          addNodeNote(pState, '*NCC');
          crashed = true;
          steps.push({
            probe: nodeTag(pNode),
            feature: featLabel,
            goal: `${nodeTag(intervener)} > ${nodeTag(lowerPl)}`,
            outcome: 'pcc',
            detail: 'Number Contiguous Agree violation: explicit SG ([-PL]) interrupts before PL ([+PL])',
          });
          return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: lowerPl };
        }
      }
      // Explicit binary +/- signs mismatch check (Matched Values)
      const signs = new Set(
        matchedGoals
          .map((mg) => (mg.feat.spec.notation === 'sign' ? mg.feat.value : undefined))
          .filter((v): v is '+' | '-' => v === '+' || v === '-'),
      );
      if (signs.size >= 2) {
        const second = matchedGoals[1].node;
        addArrow(pNode, second, true, '*PCC');
        addNodeNote(pState, '*PCC');
        crashed = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: `${nodeTag(matchedGoals[0].node)} > ${nodeTag(second)}`,
          outcome: 'pcc',
          detail: `Matched Values violation: conflicting binary values (+ vs -) for ${pf.spec.attr}`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: second };
      }
    }

    // Check defective / relativized intervention block
    if (stoppedByDefective && matchedGoals.length === 0) {
      addArrow(pNode, stoppedByDefective.node, true);
      if (s.failureOutcome === 'crash') {
        addNodeNote(pState, '*crash');
        crashed = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(stoppedByDefective.node),
          outcome: 'failed',
          detail: `${stoppedByDefective.reason} — derivation crashes`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: stoppedByDefective.node };
      } else if (s.failureOutcome === 'default') {
        const defVal =
          pf.family === 'gender' ? 'M' : pf.family === 'number' ? 'SG' : pf.family === 'person' ? '3' : s.defaultValue;
        if (!deferWrite) {
          pf.valued = true;
          pf.value = defVal;
          pf.checked = s.checkedMarking === 'strike-uninterpretable';
          pState.dirty = true;
        }
        defaulted = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(stoppedByDefective.node),
          outcome: 'defaulted',
          detail: `${stoppedByDefective.reason} — inserted default ${defVal}`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: true, value: defVal, status: 'defaulted', goals: [], failedGoal: stoppedByDefective.node };
      } else {
        if (!deferWrite) {
          pf.checked = true;
          pf.deleted = true;
          pState.dirty = true;
        }
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(stoppedByDefective.node),
          outcome: 'deleted',
          detail: `${stoppedByDefective.reason} — probe deleted`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'deleted', goals: [], failedGoal: stoppedByDefective.node };
      }
    }

    // No eligible goal found
    if (matchedGoals.length === 0) {
      const failTarget = blocked[0]?.node;
      const failReason = blocked[0]?.reason ?? 'No matching goal in search domain';
      if (failTarget) addArrow(pNode, failTarget, true);
      if (s.failureOutcome === 'crash') {
        addNodeNote(pState, '*crash');
        crashed = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: failTarget ? nodeTag(failTarget) : undefined,
          outcome: 'failed',
          detail: `${failReason} — derivation crashes`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: failTarget };
      } else if (s.failureOutcome === 'default') {
        const defVal =
          pf.family === 'gender' ? 'M' : pf.family === 'number' ? 'SG' : pf.family === 'person' ? '3' : s.defaultValue;
        if (!deferWrite) {
          pf.valued = true;
          pf.value = defVal;
          pf.checked = s.checkedMarking === 'strike-uninterpretable';
          pState.dirty = true;
        }
        defaulted = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: failTarget ? nodeTag(failTarget) : undefined,
          outcome: 'defaulted',
          detail: `${failReason} — inserted default ${defVal}`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: true, value: defVal, status: 'defaulted', goals: [], failedGoal: failTarget };
      } else {
        if (!deferWrite) {
          pf.checked = true;
          pf.deleted = true;
          pState.dirty = true;
        }
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: failTarget ? nodeTag(failTarget) : undefined,
          outcome: 'deleted',
          detail: `${failReason} — probe deleted`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'deleted', goals: [], failedGoal: failTarget };
      }
    }

    // Apply successful valuation across matched goals
    const nonShared = matchedGoals.filter((mg) => !(s.valuationMechanism === 'sharing' && !mg.feat.valued));
    if (!nonShared.length) {
      return { label: subLabel ?? '', family: pf.family, valued: false, status: 'shared', goals: matchedGoals.map((m) => m.node) };
    }

    const formatGoalVal = (mg: (typeof nonShared)[number]): string => {
      if (pf.family === 'person') {
        const ext = extendedPersonLabel(mg.state);
        if (ext) return ext;
        const p = extractPhiFromState(mg.state, s).person;
        return p ? String(p) : mg.feat.value ?? '3';
      }
      if (pf.family === 'number') {
        return mg.resolvedVal ?? mg.conjNum ?? extractPhiFromState(mg.state, s).number ?? mg.feat.value ?? 'SG';
      }
      if (pf.family === 'gender') {
        return mg.resolvedVal ?? extractPhiFromState(mg.state, s).gender ?? mg.feat.value ?? 'M';
      }
      if (pf.family === 'phi') {
        const ext = extendedPersonLabel(mg.state);
        if (ext) return ext;
        const comps = extractPhiFromState(mg.state, s);
        const hasComps = comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined;
        return mg.resolvedVal ?? (hasComps ? phiValueString(comps, mg.feat.value) : mg.feat.value ?? '3SG');
      }
      return mg.resolvedVal ?? mg.feat.value ?? phiValueString(extractPhiFromState(mg.state, s));
    };

    // Agree as Merge / Form Copy (Collins 2026; Roberts 2024): check identity of externally merged φ-copies
    if (s.valuationMechanism === 'form-copy' && pf.valued) {
      const mg = nonShared[0];
      const probeCanon = phiValueString(parsePhiComponents(pf.value ?? ''), pf.value ?? '').toUpperCase();
      const goalVal = formatGoalVal(mg);
      const goalCanon = phiValueString(parsePhiComponents(goalVal), goalVal).toUpperCase();
      if (probeCanon === goalCanon) {
        let idx: number;
        if (pf.shareIndex !== undefined && mg.feat.shareIndex !== undefined) {
          idx = Math.min(pf.shareIndex, mg.feat.shareIndex);
          unifyShareIndices(idx, Math.max(pf.shareIndex, mg.feat.shareIndex));
        } else {
          idx = pf.shareIndex ?? mg.feat.shareIndex ?? nextShareIdx++;
        }
        pf.shareIndex = idx;
        if (mg.feat.index >= 0) {
          mg.feat.shareIndex = idx;
          mg.state.dirty = true;
        }
        pState.dirty = true;
        if (!deferWrite) {
          const inc = recordDefectiveIncorp(pNode, mg.node, mg.state, pf);
          if (!inc) addRemergeArrow(mg.node, pNode);
        }
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(mg.node),
          outcome: 'shared',
          detail: `Agree as Merge / Form Copy linked identical φ-copies ${pf.value}[${idx}] ↔ ${goalVal}[${idx}] (Roberts 2024; Collins 2026)`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: true, value: pf.value, status: 'shared', goals: [mg.node] };
      }
      // Mismatch: fails Full Interpretation (*FI)
      addArrow(pNode, mg.node, true, '*FI');
      addNodeNote(pState, '*FI');
      if (s.failureOutcome === 'crash') {
        crashed = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(mg.node),
          outcome: 'failed',
          detail: `Form Copy mismatch (${pf.value} ≠ ${goalVal}) — Full Interpretation violation (*FI)`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [], failedGoal: mg.node };
      }
      if (s.failureOutcome === 'delete') {
        if (!deferWrite) {
          pf.checked = true;
          pf.deleted = true;
          pState.dirty = true;
        }
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nodeTag(mg.node),
          outcome: 'deleted',
          detail: `Form Copy mismatch (${pf.value} ≠ ${goalVal}) — copy deleted`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'deleted', goals: [], failedGoal: mg.node };
      }
      defaulted = true;
      steps.push({
        probe: nodeTag(pNode),
        feature: featLabel,
        goal: nodeTag(mg.node),
        outcome: 'defaulted',
        detail: `Form Copy mismatch (${pf.value} ≠ ${goalVal}) — kept default ${pf.value} (*FI)`,
      });
      return { label: subLabel ?? '', family: pf.family, valued: true, value: pf.value, status: 'defaulted', goals: [], failedGoal: mg.node };
    }

    if (nonShared.length >= 2 && s.featureGluttony) {
      const vals = new Set(
        nonShared.map(
          (mg) => mg.resolvedVal ?? extendedPersonLabel(mg.state) ?? phiValueString(extractPhiFromState(mg.state, s), mg.feat.value),
        ),
      );
      if (vals.size >= 2) {
        for (const mg of nonShared) addArrow(pNode, mg.node, true);
        addNodeNote(pState, '*Gluttony');
        crashed = true;
        steps.push({
          probe: nodeTag(pNode),
          feature: featLabel,
          goal: nonShared.map((mg) => nodeTag(mg.node)).join(', '),
          outcome: 'gluttony',
          detail: `Feature Gluttony conflict: probe agreed with incompatible values (${[...vals].join(' vs ')})`,
        });
        return { label: subLabel ?? '', family: pf.family, valued: false, status: 'crashed', goals: [] };
      }
    }

    let finalVal: string;
    if (nonShared.length === 1) {
      finalVal = formatGoalVal(nonShared[0]);
    } else if (goalRes === 'separate') {
      finalVal = nonShared.map(formatGoalVal).join(' + ');
    } else if (goalRes === 'marked-wins') {
      const best = [...nonShared].sort(
        (a, b) => featureRankScore(extractPhiFromState(b.state, s)) - featureRankScore(extractPhiFromState(a.state, s)),
      )[0];
      finalVal = formatGoalVal(best);
    } else {
      // cumulative resolution (e.g. Omnivorous Number: PL if any goal is PL)
      const anyPl = nonShared.some((mg) => extractPhiFromState(mg.state, s).number === 'PL');
      const comps = nonShared.map((mg) => extractPhiFromState(mg.state, s));
      const bestPerson = comps.some((c) => c.person === 1)
        ? 1
        : comps.some((c) => c.person === 2)
          ? 2
          : comps.some((c) => c.person === 3)
            ? 3
            : undefined;
      const bestGender = comps.find((c) => c.gender)?.gender;
      if (pf.family === 'number') {
        finalVal = anyPl ? 'PL' : nonShared[0].feat.value ?? 'SG';
      } else if (pf.family === 'person') {
        finalVal = bestPerson ? String(bestPerson) : nonShared[0].feat.value ?? '3';
      } else if (pf.family === 'gender') {
        finalVal = bestGender ?? nonShared[0].resolvedVal ?? 'M';
      } else {
        finalVal = phiValueString(
          { person: bestPerson, number: anyPl ? 'PL' : comps.find((c) => c.number)?.number, gender: bestGender },
          nonShared[0].feat.value,
        );
      }
    }

    const satNote = satHaltedBefore.length
      ? `; halted by SAT before ${satHaltedBefore.map(nodeTag).join(', ')}`
      : '';
    const dynNote = dynamicUpdates.length ? `; ${dynamicUpdates.join('; ')}` : '';
    const bestMatchNote = bestMatchUsed ? '; Best Match (Hammerly 2024)' : '';
    const locusNote =
      s.locus === 'two-step'
        ? ' (Agree-Link → Agree-Copy)'
        : s.locus === 'postsyntactic'
          ? ' (PF Agree)'
          : '';
    if (!deferWrite) {
      pf.valued = true;
      pf.value = finalVal;
      pf.checked = !pf.interpretable && s.checkedMarking === 'strike-uninterpretable';
      pState.dirty = true;
      // Run Dependent Case as Agree BEFORE direct Agree reflex so hybrid systems assign NOM to G1 and ERG/ACC/DAT to G2
      if (
        s.locus !== 'postsyntactic' &&
        (pf.family === 'phi' || pf.family === 'person' || pf.family === 'number')
      ) {
        const prevGoals = headAgreedGoals.get(pNode) ?? [];
        if (caseCfg.hasAnyDep) {
          if (prevGoals.length > 0) {
            // Explicit split/ordered probe #2 (Poole 2024): 2nd distinct goal of this head receives dependent case
            const firstGoal = prevGoals[0];
            for (const mg of nonShared) {
              if (mg.node === firstGoal) continue;
              if (mg.node.chainRef && firstGoal.chainRef && mg.node.chainRef.id === firstGoal.chainRef.id) continue;
              assignDependentCaseToGoal(pNode, firstGoal, mg.state, 'Ordered probe stack + PMC (Poole 2024)');
            }
          } else if (nonShared.length >= 2) {
            // Multi-goal single probe (Clem & Deal 2024 or Sichel & Toosarvandani 2025 Probe Activation): 2nd+ goal
            const firstGoal = nonShared[0].node;
            const depReason =
              s.probeModel === 'probe-activation'
                ? 'Probe Activation (Sichel & Toosarvandani 2025) + Dependent Case as Agree'
                : 'Transitive goal flagging (Clem & Deal 2024)';
            for (const mg of nonShared.slice(1)) {
              assignDependentCaseToGoal(pNode, firstGoal, mg.state, depReason);
            }
          } else if (
            nonShared.length === 1 &&
            s.multiProbeBehavior === 'ordered-pmc' &&
            resolveDependentCaseValue(pNode) &&
            !pState.feats.some((other) => other !== pf && !other.valued && (other.family === 'phi' || other.family === 'person' || other.family === 'number'))
          ) {
            // Shorthand single-probe head under Ordered + PMC (Poole 2024 implicit stack ⟨[⋆φ⋆]unm ≺ [⋆φ⋆]dep⟩)
            let ignored = pmcIgnoredByHead.get(pNode);
            if (!ignored) {
              ignored = new Set<DNode>();
              pmcIgnoredByHead.set(pNode, ignored);
            }
            const firstGoal = nonShared[0].node;
            ignored.add(firstGoal);
            for (let j = 0; j < cands.length; j++) {
              const g2 = cands[j];
              if (ignored.has(g2)) continue;
              if (g2.chainRef && firstGoal.chainRef && g2.chainRef.id === firstGoal.chainRef.id) continue;
              const g2State = states.get(g2)!;
              const match2 = nodeMatchesFamily(g2State, pf, s);
              if (!match2) continue;
              const active2 = isGoalActive(g2State, s);
              const caseOk2 = matchesCaseDiscrim(g2State, s);
              if (!active2 || !caseOk2) {
                if (s.intervention === 'defective' || (s.intervention === 'relativized' && bearsMatchingClassFeature(g2State, pf, s))) {
                  break;
                }
                continue;
              }
              ignored.add(g2);
              addArrow(pNode, g2, false, 'dep');
              assignDependentCaseToGoal(pNode, firstGoal, g2State, 'Ordered probe stack + PMC (Poole 2024)');
              break;
            }
          }
        }
        headAgreedGoals.set(pNode, [...prevGoals, ...nonShared.map((m) => m.node)]);
      }
      if (activationBlocked.length && activatedFootprint) {
        for (const blk of activationBlocked) {
          addArrow(pNode, blk.node, true, '⊈P');
          steps.push({
            probe: nodeTag(pNode),
            feature: featLabel,
            goal: nodeTag(blk.node),
            outcome: 'failed',
            detail: `Probe Activation blocked (Sichel & Toosarvandani 2025): goal bears [${blk.extra.join(', ')}] ∉ activated footprint [${[...activatedFootprint].join(', ')}]`,
          });
        }
      }
      if (s.valuationMechanism === 'sharing') {
        let idx = pf.shareIndex ?? nonShared[0].feat.shareIndex ?? nextShareIdx++;
        for (const mg of nonShared) {
          if (mg.feat.shareIndex !== undefined && mg.feat.shareIndex !== idx) {
            const keep = Math.min(idx, mg.feat.shareIndex);
            unifyShareIndices(keep, Math.max(idx, mg.feat.shareIndex));
            idx = keep;
          }
        }
        pf.shareIndex = idx;
        for (const mg of nonShared) {
          if (mg.feat.index >= 0) {
            mg.feat.shareIndex = idx;
            mg.state.dirty = true;
          }
          addArrow(pNode, mg.node, false);
          applyCaseReflex(pNode, mg.state);
          recordDefectiveIncorp(pNode, mg.node, mg.state, pf);
        }
        propagateSharedValue(idx, finalVal);
      } else if (s.valuationMechanism === 'form-copy') {
        let idx = pf.shareIndex ?? nonShared[0].feat.shareIndex ?? nextShareIdx++;
        for (const mg of nonShared) {
          if (mg.feat.shareIndex !== undefined && mg.feat.shareIndex !== idx) {
            const keep = Math.min(idx, mg.feat.shareIndex);
            unifyShareIndices(keep, Math.max(idx, mg.feat.shareIndex));
            idx = keep;
          }
        }
        pf.shareIndex = idx;
        for (const mg of nonShared) {
          if (mg.feat.index >= 0) {
            mg.feat.shareIndex = idx;
            mg.state.dirty = true;
          }
          const inc = recordDefectiveIncorp(pNode, mg.node, mg.state, pf);
          if (!inc) addRemergeArrow(mg.node, pNode);
          applyCaseReflex(pNode, mg.state);
        }
      } else {
        for (const mg of nonShared) {
          addArrow(pNode, mg.node, false);
          applyCaseReflex(pNode, mg.state);
          recordDefectiveIncorp(pNode, mg.node, mg.state, pf);
        }
      }
    }

    const fcShareIdx = pf.shareIndex;
    steps.push({
      probe: nodeTag(pNode),
      feature: featLabel,
      goal: nonShared.map((mg) => nodeTag(mg.node)).join(', '),
      outcome: s.valuationMechanism === 'sharing' || s.valuationMechanism === 'form-copy' ? 'shared' : 'agreed',
      detail:
        s.valuationMechanism === 'form-copy'
          ? `Agree as Merge / Form Copy re-merged φ-features (${finalVal}${fcShareIdx !== undefined ? `[${fcShareIdx}]` : ''}) from ${nonShared.map((mg) => nodeTag(mg.node)).join(', ')}` + dynNote + bestMatchNote + satNote + locusNote
          : (nonShared.length > 1
              ? `${featLabel} → ${finalVal} (${nonShared.length} goals, ${goalRes})`
              : `${featLabel} → ${finalVal} from ${nodeTag(nonShared[0].node)}`) + dynNote + bestMatchNote + satNote + locusNote,
    });

    return { label: subLabel ?? '', family: pf.family, valued: true, value: finalVal, status: 'agreed', goals: nonShared.map((m) => m.node) };
  };

  // Main Agree pass (supports multiProbeBehavior: independent | composite | ordered-stop | ordered-pmc)
  for (const pNode of orderedNodes) {
    const pState = states.get(pNode)!;
    const probes = pState.feats.filter((f) => isProbeFeature(f, s, pNode));
    if (!probes.length) continue;

    // Composite probing (Coon & Bale 2014; van Urk 2015; Scott 2021; Deal 2024):
    // When a head has 2+ unvalued φ-family probes (e.g. uPers, uNum, uGen), find one shared goal jointly.
    const phiBundle = probes.filter(
      (f) => !f.valued && (f.family === 'person' || f.family === 'number' || f.family === 'gender'),
    );
    if (s.multiProbeBehavior === 'composite' && phiBundle.length >= 2) {
      const dummyPhiProbe: ParsedAgreeFeat = {
        ...phiBundle[0],
        family: 'phi',
        normAttr: 'phi',
      };
      const domRes =
        s.direction === 'downward'
          ? collectDownward(pNode, dummyPhiProbe)
          : s.direction === 'upward'
            ? collectUpward(pNode, dummyPhiProbe)
            : s.direction === 'cyclic'
              ? collectCyclic(pNode, dummyPhiProbe)
              : {
                  cands:
                    s.bidirectionalPriority === 'up-first'
                      ? [...collectUpward(pNode, dummyPhiProbe).cands, ...collectDownward(pNode, dummyPhiProbe).cands]
                      : [...collectDownward(pNode, dummyPhiProbe).cands, ...collectUpward(pNode, dummyPhiProbe).cands],
                  blocked: [],
                };
      const eligibleCands = domRes.cands.filter((c) => {
        const st = states.get(c)!;
        return isGoalActive(st, s) && matchesCaseDiscrim(st, s);
      });
      const matchCount = (c: DNode) => {
        const st = states.get(c)!;
        return phiBundle.filter((bp) => !!nodeMatchesFamily(st, bp, s)).length;
      };
      const sharedGoal =
        eligibleCands.find((c) => matchCount(c) === phiBundle.length) ??
        eligibleCands.find((c) => matchCount(c) > 0);
      if (sharedGoal) {
        const gSt = states.get(sharedGoal)!;
        const comps = extractPhiFromState(gSt, s);
        const matchedLabels: string[] = [];
        for (const bp of phiBundle) {
          const mf = nodeMatchesFamily(gSt, bp, s);
          if (!mf) continue;
          const val =
            bp.family === 'person'
              ? comps.person !== undefined
                ? String(comps.person)
                : mf.value
              : bp.family === 'number'
                ? comps.number ?? mf.value
                : comps.gender ?? mf.value;
          if (val !== undefined) {
            bp.valued = true;
            bp.value = val;
            bp.checked = !bp.interpretable && s.checkedMarking === 'strike-uninterpretable';
            pState.dirty = true;
            matchedLabels.push(`${bp.spec.attr}=${val}`);
          }
        }
        addArrow(pNode, sharedGoal, false, 'comp');
        applyCaseReflex(pNode, gSt);
        recordDefectiveIncorp(pNode, sharedGoal, gSt, dummyPhiProbe);
        steps.push({
          probe: nodeTag(pNode),
          feature: phiBundle.map((bp) => bp.spec.attr).join('+'),
          goal: nodeTag(sharedGoal),
          outcome: 'agreed',
          detail: `Composite probing satisfied jointly by ${nodeTag(sharedGoal)} (${matchedLabels.join(', ')})`,
        });
        maybeScheduleEppMove(pNode, pState, [sharedGoal]);
      } else {
        for (const bp of phiBundle) {
          if (s.failureOutcome === 'crash') {
            crashed = true;
            addNodeNote(pState, '*crash');
          } else if (s.failureOutcome === 'delete') {
            bp.checked = true;
            bp.deleted = true;
            pState.dirty = true;
          } else {
            defaulted = true;
            bp.valued = true;
            bp.value = s.defaultValue;
            bp.checked = !bp.interpretable && s.checkedMarking === 'strike-uninterpretable';
            pState.dirty = true;
          }
        }
        steps.push({
          probe: nodeTag(pNode),
          feature: phiBundle.map((bp) => bp.spec.attr).join('+'),
          outcome: s.failureOutcome === 'crash' ? 'failed' : s.failureOutcome === 'delete' ? 'deleted' : 'defaulted',
          detail: `Composite probing found no eligible shared goal`,
        });
      }
      // Run any remaining non-φ-split probes on this head normally
      const rest = probes.filter((f) => !phiBundle.includes(f));
      for (const pf of rest) {
        const outcome = runSingleProbe(pNode, pState, pf);
        if ((outcome.status === 'agreed' || outcome.status === 'shared') && outcome.goals.length) {
          maybeScheduleEppMove(pNode, pState, outcome.goals);
        }
      }
      continue;
    }

    let abortedRemaining = false;
    for (const pf of probes) {
      if (abortedRemaining) {
        if (s.failureOutcome === 'crash') {
          crashed = true;
          addNodeNote(pState, '*crash');
          steps.push({
            probe: nodeTag(pNode),
            feature: pf.spec.attr,
            outcome: 'failed',
            detail: `Aborted: earlier probe on ${nodeTag(pNode)} failed (ordered-stop)`,
          });
        } else if (s.failureOutcome === 'delete') {
          pf.checked = true;
          pf.deleted = true;
          pState.dirty = true;
          steps.push({
            probe: nodeTag(pNode),
            feature: pf.spec.attr,
            outcome: 'deleted',
            detail: `Deleted without probing: earlier probe on ${nodeTag(pNode)} failed (ordered-stop)`,
          });
        } else {
          defaulted = true;
          pf.valued = true;
          pf.value = s.defaultValue;
          pf.checked = !pf.interpretable && s.checkedMarking === 'strike-uninterpretable';
          pState.dirty = true;
          steps.push({
            probe: nodeTag(pNode),
            feature: pf.spec.attr,
            outcome: 'defaulted',
            detail: `Default ${s.defaultValue} inserted without probing: earlier probe failed (ordered-stop)`,
          });
        }
        continue;
      }

      const outcome = runSingleProbe(pNode, pState, pf);
      if ((outcome.status === 'agreed' || outcome.status === 'shared') && outcome.goals.length) {
        if (s.multiProbeBehavior === 'ordered-pmc') {
          let ignored = pmcIgnoredByHead.get(pNode);
          if (!ignored) {
            ignored = new Set<DNode>();
            pmcIgnoredByHead.set(pNode, ignored);
          }
          for (const g of outcome.goals) ignored.add(g);
        }
        maybeScheduleEppMove(pNode, pState, outcome.goals);
      } else if (
        s.multiProbeBehavior === 'ordered-stop' &&
        (outcome.status === 'crashed' || outcome.status === 'defaulted' || outcome.status === 'deleted')
      ) {
        abortedRemaining = true;
      }
    }
  }

  const collectValuedCaseChains = (): Set<string> => {
    const out = new Set<string>();
    for (const n of dtree.nodes) {
      if (!n.chainRef) continue;
      const st = states.get(n);
      if (st?.feats.some((f) => f.family === 'case' && f.valued)) {
        out.add(n.chainRef.id);
      }
    }
    return out;
  };

  // Pass 2: Default unmarked case (NOM/ABS) for remaining unvalued uCase features
  if (s.locus !== 'postsyntactic' && caseCfg.nom === 'nom-default') {
    const valuedChains = collectValuedCaseChains();
    for (const n of dtree.nodes) {
      if (n.kind !== 'phrase') continue;
      if (n.chainRef && (valuedChains.has(n.chainRef.id) || n.copyOf)) continue;
      const st = states.get(n)!;
      const cf = st.feats.find((f) => f.family === 'case' && !f.valued);
      if (!cf) continue;
      cf.valued = true;
      cf.value = unmarkedCaseLabel;
      cf.caseVal = unmarkedCaseLabel;
      cf.caseTier = classifyCase(unmarkedCaseLabel).caseTier;
      cf.checked = s.checkedMarking === 'strike-uninterpretable';
      st.dirty = true;
      if (n.chainRef) valuedChains.add(n.chainRef.id);
      steps.push({
        probe: 'Default',
        feature: 'Case',
        goal: nodeTag(n),
        outcome: 'agreed',
        detail: `Default unmarked case ${unmarkedCaseLabel} assigned to unvalued ${cf.spec.attr} (Marantz 1991; Baker 2015; Preminger 2014)`,
      });
    }
  }

  // Post-Agree Licensing checks (PLC / Case Filter)
  if (s.personLicensing !== 'off') {
    const agreedTargets = new Set(arrows.filter((a) => !a.failed).map((a) => a.to));
    const valuedChains = s.personLicensing === 'case-filter' ? collectValuedCaseChains() : new Set<string>();
    for (const n of dtree.nodes) {
      if (n.kind !== 'phrase') continue;
      const st = states.get(n)!;
      if (s.personLicensing === 'plc-participant') {
        const comps = extractPhiFromState(st, s);
        const isParticipant = comps.person === 1 || comps.person === 2;
        if (isParticipant && !agreedTargets.has(n) && !normCat(n).match(/^(T|v|C|Infl|Voice)$/i)) {
          addNodeNote(st, '*PLC');
          crashed = true;
          steps.push({
            probe: nodeTag(n),
            feature: 'Person',
            outcome: 'plc',
            detail: `Person Licensing Condition violated: ${comps.person}${comps.number ?? ''} argument was not agreed with`,
          });
        }
      } else if (s.personLicensing === 'case-filter') {
        if (n.chainRef && valuedChains.has(n.chainRef.id)) continue;
        const cf = st.feats.find((f) => f.family === 'case');
        if (cf && !cf.valued) {
          addNodeNote(st, '*Case');
          crashed = true;
          steps.push({
            probe: nodeTag(n),
            feature: 'Case',
            outcome: 'plc',
            detail: `Case Filter violated: ${nodeTag(n)} has unvalued ${cf.spec.attr}`,
          });
        }
      }
    }
  }

  /* ------------------------------------------------------------------------ */
  /*  5. Materialize derivedSource via minimal AST TextChange[]               */
  /* ------------------------------------------------------------------------ */

  const changes: E.TextChange[] = [];
  const reservedIds = new Set<string>(doc.ids.keys());
  const assignedIds = new Map<ANode, string>();
  const extraOpts = new Map<ANode, Record<string, string>>();

  const getOrAssignId = (node: DNode): { id: string; occ?: number } | null => {
    if (node.chainRef) {
      return { id: node.chainRef.id, occ: node.chainRef.occ };
    }
    const src = node.src;
    if (!src || src.kind !== 'node') return null;
    if (src.id) return { id: src.id };
    if (assignedIds.has(src)) return { id: assignedIds.get(src)! };
    let base = E.freshId(doc, src.label.replace(/[_^{}\\'"].*$/, ''));
    let id = base;
    for (let k = 2; reservedIds.has(id); k++) id = `${base}${k}`;
    reservedIds.add(id);
    assignedIds.set(src, id);
    return { id };
  };

  // Prepare defective-goal incorporation (;to=probeId on headTarget, or note + plain arrow)
  const plainIncorpArrows: { from: DNode; to: DNode }[] = [];
  for (const inc of defectiveIncorps) {
    const pInfo = getOrAssignId(inc.probeNode);
    if (!pInfo) continue;
    if (inc.headTarget && isHeadLeafContainer(inc.probeNode) && inc.headTarget.src?.kind === 'node') {
      const hSrc = inc.headTarget.src;
      getOrAssignId(inc.headTarget);
      extraOpts.set(hSrc, { ...(extraOpts.get(hSrc) ?? {}), to: pInfo.id });
    } else {
      const gSt = states.get(inc.goalNode);
      if (gSt) addNodeNote(gSt, `inc→${normCat(inc.probeNode) || 'H'}`);
      plainIncorpArrows.push({ from: inc.goalNode, to: inc.probeNode });
    }
  }

  // Collect posStyle patches for non-primary chain occurrences
  const posPatches = new Map<string, { id: string; occ: number; patch: Partial<PosMods> }>();
  const primaryUpdated = new Set<ANode>();

  for (const st of states.values()) {
    if (!st.dirty && !st.notes.length) continue;
    const n = st.node;
    const formattedFeats = st.feats.map((f) => formatFeat(f, s));

    if (n.chainRef && n.copyOf) {
      const key = `${n.chainRef.id}/${n.chainRef.occ}`;
      const existing = posPatches.get(key) ?? { id: n.chainRef.id, occ: n.chainRef.occ, patch: {} };
      if (st.dirty) existing.patch.features = formattedFeats;
      if (st.notes.length) {
        const curPos = doc.posStyles.find((p) => p.id === n.chainRef!.id && p.occ === n.chainRef!.occ);
        const merged = [...(curPos?.mods.notes ?? [])];
        for (const nt of st.notes) {
          if (!merged.some((x) => x.text === nt)) merged.push({ text: nt, side: 'auto', span: { from: 0, to: 0 } });
        }
        existing.patch.notes = merged;
      }
      posPatches.set(key, existing);
      continue;
    }

    const src = n.src;
    if (!src || src.kind !== 'node' || primaryUpdated.has(src)) continue;
    primaryUpdated.add(src);

    if (st.dirty) {
      changes.push(...E.setFeatures(src, formattedFeats.join(', ')).changes);
    }
    if (st.notes.length) {
      const merged: E.LabelSpec[] = [...(src.notes ?? []).map((x) => ({ text: x.text, side: x.side, off: x.off }))];
      for (const nt of st.notes) {
        if (!merged.some((x) => x.text === nt)) merged.push({ text: nt, side: 'auto' });
      }
      changes.push(...E.setNotes(source, src, merged).changes);
    }
  }

  // Remove any previous `agree` arrows from the copy (keep movement & plain arrows)
  for (const a of doc.arrows) {
    if (a.agree) {
      changes.push(...E.deleteArrow(source, a).changes);
    }
  }

  // Assign #ids to EPP move endpoints before applying Phase 1 edits
  const resolvedEppMoves: { headId: string; goalId: string; depth: number }[] = [];
  const movedGoalShift = new Map<string, number>();
  for (const mv of eppMoves) {
    const h = getOrAssignId(mv.headNode);
    const g = getOrAssignId(mv.goalNode);
    if (!h || !g) continue;
    resolvedEppMoves.push({ headId: h.id, goalId: g.id, depth: depthMap.get(mv.headNode) ?? 0 });
    movedGoalShift.set(g.id, (movedGoalShift.get(g.id) ?? 0) + 1);
  }
  resolvedEppMoves.sort((a, b) => b.depth - a.depth);

  // Assign #ids to arrow endpoints before applying text edits
  const arrowLines: string[] = [];
  for (const ap of arrows) {
    const f = getOrAssignId(ap.from);
    const t = getOrAssignId(ap.to);
    if (!f || !t) continue;
    const fShift = movedGoalShift.get(f.id) ?? 0;
    const tShift = movedGoalShift.get(t.id) ?? 0;
    const lineObj: Omit<AArrow, 'span'> = {
      from: f.id,
      to: t.id,
      fromOcc: fShift > 0 ? (f.occ ?? 1) + fShift : f.occ,
      toOcc: tShift > 0 ? (t.occ ?? 1) + tShift : t.occ,
      head: 'end',
      line: 'solid',
      route: 'under',
      agree: true,
      ...(ap.failed ? { failed: true } : {}),
      labels: ap.label ? [{ text: ap.label, side: 'auto', span: { from: 0, to: 0 } }] : [],
    };
    arrowLines.push(E.arrowLine(lineObj));
  }

  for (const rm of remergeArrows) {
    const f = getOrAssignId(rm.from);
    const t = getOrAssignId(rm.to);
    if (!f || !t) continue;
    const fShift = movedGoalShift.get(f.id) ?? 0;
    const tShift = movedGoalShift.get(t.id) ?? 0;
    arrowLines.push(
      E.arrowLine({
        from: f.id,
        to: t.id,
        fromOcc: fShift > 0 ? (f.occ ?? 1) + fShift : f.occ,
        toOcc: tShift > 0 ? (t.occ ?? 1) + tShift : t.occ,
        head: 'end',
        line: 'solid',
        route: 'under',
        plain: true,
        labels: [],
      }),
    );
  }

  for (const pa of plainIncorpArrows) {
    const f = getOrAssignId(pa.from);
    const t = getOrAssignId(pa.to);
    if (!f || !t) continue;
    arrowLines.push(
      E.arrowLine({
        from: f.id,
        to: t.id,
        fromOcc: f.occ,
        toOcc: t.occ,
        head: 'end',
        line: 'dashed',
        route: 'under',
        plain: true,
        labels: [{ text: 'inc', side: 'auto', span: { from: 0, to: 0 } }],
      }),
    );
  }

  // Emit combined header modifier edits (#id + ;to=...) once per ANode so spans never overlap
  const headerTouched = new Set<ANode>([...assignedIds.keys(), ...extraOpts.keys()]);
  for (const src of headerTouched) {
    const id = src.id ?? assignedIds.get(src);
    const opts = extraOpts.has(src) ? { ...(src.opts ?? {}), ...extraOpts.get(src)! } : src.opts;
    const needsSpace = src.labelSpan.to === src.headerSpan.to && src.headerSpan.from === src.headerSpan.to;
    changes.push({
      from: src.labelSpan.to,
      to: src.headerSpan.to,
      insert: E.modifiers({ id, color: src.color, branchColor: src.branchColor, pronounce: src.pronounce, opts }) + (needsSpace ? ' ' : ''),
    });
  }

  // Apply AST edits (id insertions, ;to=, feature updates, notes, old agree arrow removal)
  let derivedSource = changes.length ? E.applyChanges(source, changes) : source;

  // Apply posStyle patches on the updated text so spans stay exact
  for (const { id, occ, patch } of posPatches.values()) {
    const reparsed = parse(derivedSource);
    if (reparsed.ok) {
      derivedSource = E.applyChanges(derivedSource, E.setPosStyle(derivedSource, reparsed.doc, id, occ, patch).changes);
    }
  }

  // Apply EPP movements bottom-up (before appending arrow lines so spans stay clean)
  for (const mv of resolvedEppMoves) {
    const p2 = parse(derivedSource);
    if (!p2.ok || !p2.doc.root) continue;
    const parentOf = new Map<ANode, ANode>();
    const mapParents = (n: ANode) => {
      for (const ch of n.children) {
        if (ch.kind === 'node') {
          parentOf.set(ch, n);
          mapParents(ch);
        }
      }
    };
    mapParents(p2.doc.root);
    const headANode = p2.doc.ids.get(mv.headId);
    const goalANode = p2.doc.ids.get(mv.goalId);
    if (!headANode || !goalANode) continue;
    const hParent = parentOf.get(headANode);
    if (!hParent) continue;
    const hCatInfo = analyseLabel(parseRich(headANode.label, { primes: true }));
    const hpInfo = analyseLabel(parseRich(hParent.label, { primes: true }));
    let hpANode: ANode;
    let barANode: ANode | undefined;
    const gp = parentOf.get(hParent);
    if (hpInfo.level === 1 && gp && analyseLabel(parseRich(gp.label, { primes: true })).cat === hCatInfo.cat) {
      hpANode = gp;
      barANode = hParent;
    } else {
      hpANode = hParent;
      barANode = undefined;
    }
    if (goalANode.span.from <= hpANode.span.from || goalANode.span.to >= hpANode.span.to) continue;
    if (parentOf.get(goalANode) === hpANode) continue;
    const movedText = derivedSource.slice(goalANode.span.from, goalANode.span.to);
    const hCat = hCatInfo.cat || headANode.label;
    const barLabel = `${hCat}'`;
    let spliced: string;
    if (barANode && hpANode.children.length === 1 && hpANode.children[0] === barANode) {
      const relStart = goalANode.span.from - barANode.span.from;
      const relEnd = goalANode.span.to - barANode.span.from;
      const body = derivedSource.slice(barANode.span.from, barANode.span.to);
      const bodyWithTrace = body.slice(0, relStart) + `#${mv.goalId}` + body.slice(relEnd);
      spliced =
        derivedSource.slice(0, barANode.span.from) +
        `${movedText} ${bodyWithTrace}` +
        derivedSource.slice(barANode.span.to);
    } else {
      const first = hpANode.children[0];
      const last = hpANode.children[hpANode.children.length - 1];
      const cStart = first.kind === 'leaf' ? first.fullSpan.from : first.span.from;
      const cEnd = last.kind === 'leaf' ? last.fullSpan.to : last.span.to;
      if (goalANode.span.from < cStart || goalANode.span.to > cEnd) continue;
      const relStart = goalANode.span.from - cStart;
      const relEnd = goalANode.span.to - cStart;
      const body = derivedSource.slice(cStart, cEnd);
      const bodyWithTrace = body.slice(0, relStart) + `#${mv.goalId}` + body.slice(relEnd);
      spliced =
        derivedSource.slice(0, cStart) +
        `${movedText} [${barLabel} ${bodyWithTrace}]` +
        derivedSource.slice(cEnd);
    }
    const checkMove = parse(spliced);
    if (checkMove.ok) {
      derivedSource = formatDoc(spliced);
    }
  }

  if (arrowLines.length) {
    const end = derivedSource.replace(/\s+$/, '').length;
    derivedSource = derivedSource.slice(0, end) + '\n' + arrowLines.join('\n') + '\n';
  }

  const check = parse(derivedSource);
  if (!check.ok) {
    warnings.push(`Generated code had a parse warning: ${check.error.message}`);
    derivedSource = source;
  }

  const status: AgreeResult['status'] = crashed ? 'crashed' : defaulted ? 'defaulted' : 'convergent';
  return {
    ok: true,
    status,
    derivedSource,
    steps,
    agreedCount:
      arrows.filter((a) => !a.failed).length +
      remergeArrows.length +
      defectiveIncorps.filter(
        (d) =>
          !arrows.some((a) => !a.failed && a.from === d.probeNode && a.to === d.goalNode) &&
          !remergeArrows.some((rm) => rm.from === d.goalNode && rm.to === d.probeNode),
      ).length,
    failedCount: arrows.filter((a) => a.failed).length,
    warnings,
    settings: s,
  };
}
