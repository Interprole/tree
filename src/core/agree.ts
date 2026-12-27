import type { AArrow, ANode, PosMods } from './ast';
import { buildTree, defaultBuildOptions } from './build';
import type { BuildOptions } from './build';
import * as E from './edits';
import { formatFeature } from './features';
import type { DFeature } from './features';
import { analyseLabel } from './modes';
import type { DNode, DTree } from './model';
import { parse } from './parser';
import { plain } from './richtext';

/* -------------------------------------------------------------------------- */
/*  1. Audited 9-Group Parametric Typology of Agree Theories                  */
/* -------------------------------------------------------------------------- */

export type AgreeLocus = 'syntactic' | 'two-step' | 'postsyntactic';
export type AgreeDirection = 'downward' | 'upward' | 'cyclic' | 'bidirectional';
export type UpwardTrigger = 'interpretability' | 'valuation-reverse' | 'accessibility';
export type CyclicExpansion = 'head-projection' | 'xp-projection';
export type BidirectionalPriority = 'down-first' | 'up-first' | 'simultaneous';

export type InterpretabilityLink = 'biconditional' | 'dissociated';
export type FeatureGeometry = 'flat' | 'privative-geometry' | 'binary' | 'hybrid-nevins2011';
export type ThirdPersonRep = 'phi-node' | 'absent';
export type ProbeGranularity = 'bundled' | 'split';

export type ProbeModel = 'single' | 'multiple' | 'interaction-satisfaction' | 'articulated';
export type MultipleConstraints = 'unrestricted' | 'contiguous-matched';
export type DefaultSatisfaction = 'participant' | 'speaker' | 'plural' | 'insatiable';
export type MultiGoalResolution = 'cumulative' | 'marked-wins' | 'gluttony-crash';

export type ValuationMechanism = 'copy' | 'sharing';
export type CaseAssignment = 'agree-reflex' | 'independent';
export type CheckedMarking = 'strike-uninterpretable' | 'keep-plain';

export type SearchOrder = 'bfs' | 'dfs' | 'equidistant-specs';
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
  featureGeometry: FeatureGeometry;
  thirdPersonRep: ThirdPersonRep;
  probeGranularity: ProbeGranularity;
  // Group 4 — Probe & multi-goal behavior
  probeModel: ProbeModel;
  multipleConstraints: MultipleConstraints;
  defaultSatisfaction: DefaultSatisfaction;
  multiGoalResolution: MultiGoalResolution;
  // Group 5 — Valuation & feature effects
  valuationMechanism: ValuationMechanism;
  caseAssignment: CaseAssignment;
  checkedMarking: CheckedMarking;
  // Group 6 — Minimal search & locality
  searchOrder: SearchOrder;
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
  // Group 9 — Conjunctions (&P) & Agree–Move timing
  conjunctionAgree: ConjunctionAgree;
  conjunctionConsistency: boolean;
  agreeMoveTiming: AgreeMoveTiming;
}

export const defaultAgreeSettings: AgreeSettings = {
  locus: 'syntactic',
  direction: 'cyclic',
  upwardTrigger: 'interpretability',
  cyclicExpansion: 'head-projection',
  bidirectionalPriority: 'down-first',

  interpretabilityLink: 'dissociated',
  featureGeometry: 'privative-geometry',
  thirdPersonRep: 'phi-node',
  probeGranularity: 'bundled',

  probeModel: 'single',
  multipleConstraints: 'unrestricted',
  defaultSatisfaction: 'participant',
  multiGoalResolution: 'cumulative',

  valuationMechanism: 'copy',
  caseAssignment: 'independent',
  checkedMarking: 'strike-uninterpretable',

  searchOrder: 'bfs',
  locality: 'pic1',
  phaseHeads: 'C,v',
  horizonCategory: 'CP',
  specifierOpacity: 'opaque-interior',

  activityCondition: 'inactive-ok',
  caseDiscrimination: 'unmarked-only',
  intervention: 'defective',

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
  thirdPersonRep: boolean;
  multipleConstraints: boolean;
  defaultSatisfaction: boolean;
  multiGoalResolution: boolean;
  caseAssignment: boolean;
  searchOrder: boolean;
  phaseHeads: boolean;
  horizonCategory: boolean;
  specifierOpacity: boolean;
  activityCondition: boolean;
  defaultValue: boolean;
  conjunctionClosest: boolean;
  conjunctionConsistency: boolean;
  agreeMoveTiming: boolean;
}

/** Single source of truth for conditional parameter gating (UI + engine + tests). */
export function visibleAgreeControls(s: AgreeSettings): AgreeControlVisibility {
  return {
    upwardTrigger: s.direction === 'upward',
    cyclicExpansion: s.direction === 'cyclic',
    bidirectionalPriority: s.direction === 'bidirectional',
    thirdPersonRep: s.featureGeometry === 'privative-geometry',
    multipleConstraints: s.probeModel === 'multiple',
    defaultSatisfaction: s.probeModel === 'interaction-satisfaction',
    multiGoalResolution: s.probeModel !== 'single',
    caseAssignment: s.locus !== 'postsyntactic',
    searchOrder: s.direction !== 'upward',
    phaseHeads: s.locality === 'pic1' || s.locality === 'pic2',
    horizonCategory: s.locality === 'horizons',
    specifierOpacity: s.direction !== 'upward',
    activityCondition: s.locus !== 'postsyntactic',
    defaultValue: s.failureOutcome === 'default',
    conjunctionClosest: s.locus !== 'syntactic',
    conjunctionConsistency: s.conjunctionAgree !== 'resolved-only',
    agreeMoveTiming: s.locus !== 'postsyntactic',
  };
}

/** Enforce hard cross-parameter invariants. */
export function normalizeAgreeSettings(raw: Partial<AgreeSettings> = {}): AgreeSettings {
  const s: AgreeSettings = { ...defaultAgreeSettings, ...raw };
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
  featureGeometry: 'feature geometry',
  thirdPersonRep: '3rd person representation',
  probeGranularity: 'probe granularity',
  probeModel: 'probe architecture',
  multipleConstraints: 'Multiple Agree constraint',
  defaultSatisfaction: 'default satisfaction (SAT)',
  multiGoalResolution: 'multi-goal resolution',
  valuationMechanism: 'valuation mechanism',
  caseAssignment: 'case assignment',
  checkedMarking: 'checked feature marking',
  searchOrder: 'search order',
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
    'interpretabilityLink',
    'featureGeometry',
    'probeGranularity',
    'probeModel',
    'valuationMechanism',
    'checkedMarking',
    'locality',
    'caseDiscrimination',
    'intervention',
    'failureOutcome',
    'personLicensing',
    'conjunctionAgree',
  ];
  if (vis.upwardTrigger) keys.push('upwardTrigger');
  if (vis.cyclicExpansion) keys.push('cyclicExpansion');
  if (vis.bidirectionalPriority) keys.push('bidirectionalPriority');
  if (vis.thirdPersonRep) keys.push('thirdPersonRep');
  if (vis.multipleConstraints) keys.push('multipleConstraints');
  if (vis.defaultSatisfaction) keys.push('defaultSatisfaction');
  if (vis.multiGoalResolution) keys.push('multiGoalResolution');
  if (vis.caseAssignment) keys.push('caseAssignment');
  if (vis.searchOrder) keys.push('searchOrder');
  if (vis.phaseHeads) keys.push('phaseHeads');
  if (vis.horizonCategory) keys.push('horizonCategory');
  if (vis.specifierOpacity) keys.push('specifierOpacity');
  if (vis.activityCondition) keys.push('activityCondition');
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
  /** Optional inline INT / SAT / Horizon / Articulated metadata. */
  intSpec?: string[];
  satSpec?: string[];
  horizonCat?: string;
  articulated?: string[];
  /** Movement trigger markers (Georgi 2017): •F•, •WH•, EPP, •EF•. */
  moveTrigger?: 'final' | 'ef';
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
  if (/^u(?=[A-ZφΦπΠ]|case|pers|num|gen|phi|wh|neg|foc|class)/i.test(trimmed) && trimmed.length > 1) {
    // Wait: avoid stripping leading 'u' from words like 'unmarked' unless clear prefix
    if (/^u([A-ZφΦ])/.test(trimmed) || /^u(case|pers|num|gen|phi|wh|neg|foc|class)/i.test(trimmed)) {
      interpretable = false;
      core = trimmed.slice(1);
    }
  } else if (/^i([A-ZφΦ])/.test(trimmed) || /^i(case|pers|num|gen|phi|wh|neg|foc|class)/i.test(trimmed)) {
    interpretable = true;
    core = trimmed.slice(1);
  }
  const low = core.toLowerCase();
  if (low === 'φ' || low === 'phi') return { family: 'phi', interpretable, normAttr: 'phi' };
  if (low === 'pers' || low === 'person' || low === 'part' || low === 'participant' || low === 'spkr' || low === 'speaker' || low === 'auth' || low === 'author' || low === 'π') {
    return { family: 'person', interpretable, normAttr: low === 'π' ? 'person' : low };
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

  // Clean attribute when horizon suffix is attached
  const cleanAttr = spec.attr.replace(/⊣\s*[A-Za-z']+/, '').trim();
  const { family, interpretable: baseInterp, normAttr } = classifyFamily(cleanAttr);
  // Treat `_ INT:PART SAT:SPKR` / `? ...` / `□ ...` as unvalued
  const hasInlineMeta = !!(intSpec || satSpec || horizonCat);
  const valueLooksBlank = !!spec.value && /^(_+|—+|–+|\?|□|\[\s*\])(\s|$)/.test(spec.value.trim());
  let valued = hasInlineMeta && valueLooksBlank ? false : spec.valuation === 'valued';
  let value = valued ? spec.value : undefined;
  let person: 1 | 2 | 3 | undefined;
  let number: 'SG' | 'DU' | 'PL' | undefined;
  let gender: string | undefined;
  let caseVal: string | undefined;
  let caseTier: CaseTier | undefined;

  // Recognize plain privative φ-features (e.g. `φ`, `PART`, `SPKR`, `PL`) as valued interpretable goals
  const hasUOrI = /^u([A-ZφΦ]|case|pers|num|gen|phi|wh|neg|foc|class)/i.test(cleanAttr) || /^i([A-ZφΦ]|case|pers|num|gen|phi|wh|neg|foc|class)/i.test(cleanAttr);
  if (!valued && spec.valuation === 'unspecified' && !hasUOrI) {
    if (normAttr === 'spkr' || normAttr === 'speaker' || normAttr === 'auth' || normAttr === 'author') {
      valued = true; person = 1; value = '1';
    } else if (normAttr === 'part' || normAttr === 'participant') {
      valued = true; person = 2; value = '2';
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
    horizonCat,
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
      }
    : f.horizonCat
      ? { horizon: f.horizonCat }
      : {};
  if (f.spec.notation === 'sign' && (f.value === '+' || f.value === '-')) {
    const h = f.horizonCat ? `⊣${f.horizonCat}` : '';
    const body = `${f.value}${attr}${h}${shareSuffix}`;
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
    const body = `${attr}${shareSuffix}`;
    return checked ? `~~${body}~~` : body;
  }
  const val = `${f.value ?? 'val'}${shareSuffix}`;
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
  if (s.locus === 'postsyntactic' || s.activityCondition === 'inactive-ok') return true;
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

function isPrivativeAbsent(f: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (!f.valued) return false;
  if (s.featureGeometry === 'hybrid-nevins2011' && f.family === 'number' && f.number === 'SG') return true;
  if (s.featureGeometry === 'privative-geometry' && s.thirdPersonRep === 'absent' && f.family === 'person' && f.person === 3) return true;
  return false;
}

function isGoalEligibleFeature(f: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (f.checked) return false;
  if (s.interpretabilityLink === 'biconditional' && !f.interpretable && f.family !== 'case') return false;
  return (f.valued || s.valuationMechanism === 'sharing') && !isPrivativeAbsent(f, s);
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
      if (probe.family === 'person' && phi.person !== undefined && !(s.featureGeometry === 'privative-geometry' && s.thirdPersonRep === 'absent' && phi.person === 3)) return phi;
      if (probe.family === 'number' && phi.number !== undefined && !(s.featureGeometry === 'hybrid-nevins2011' && phi.number === 'SG')) return phi;
      if (probe.family === 'gender' && phi.gender !== undefined) return phi;
    }
  }
  return null;
}

function extractPhiFromState(g: NodeState, s: AgreeSettings): { person?: 1 | 2 | 3; number?: 'SG' | 'DU' | 'PL'; gender?: string } {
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
      else if (f.family === 'phi' && f.person === 3) hasBarePhi = true;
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
  // Privative / hybrid ontologies: absent 3rd person or singular number
  if (out.person === 3 && (s.featureGeometry === 'privative-geometry' && s.thirdPersonRep === 'absent')) {
    delete out.person;
  }
  if (out.number === 'SG' && s.featureGeometry === 'hybrid-nevins2011') {
    // Singular is syntactically absent in Nevins (2011)
    delete out.number;
  }
  return out;
}

function hasAnyPhiFeature(g: NodeState): boolean {
  return g.feats.some((f) => f.family === 'phi' || f.family === 'person' || f.family === 'number' || f.family === 'gender');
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
    } else if (t === 'PHI' || t === 'φ') {
      if (comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined) return true;
    } else if (g.feats.some((f) => f.valued && f.normAttr.toUpperCase() === t)) {
      return true;
    }
  }
  return false;
}

/** Check whether a goal matches an Interaction & Satisfaction probe's INT specification. */
function matchesInt(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (!probe.intSpec || !probe.intSpec.length) return !!nodeMatchesFamily(g, probe, s);
  const comps = extractPhiFromState(g, s);
  for (const tok of probe.intSpec) {
    const t = tok.toUpperCase();
    if (t === 'PHI' || t === 'φ') {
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
    } else if (g.feats.some((f) => f.valued && !isPrivativeAbsent(f, s) && f.normAttr.toUpperCase() === t)) {
      return true;
    }
  }
  return false;
}

/** Initial unsatisfied feature segments for an articulated probe (Béjar & Rezac 2009; Coon & Keine 2021). */
function initialArticulatedSegments(probe: ParsedAgreeFeat, s: AgreeSettings): Set<string> {
  if (s.featureGeometry === 'flat') {
    return new Set([probe.family === 'phi' ? 'PHI' : probe.normAttr.toUpperCase()]);
  }
  if (probe.family === 'phi' || probe.family === 'person') {
    const absent3 = s.featureGeometry === 'privative-geometry' && s.thirdPersonRep === 'absent';
    return new Set(absent3 ? ['PART', 'SPKR'] : ['PHI', 'PART', 'SPKR']);
  }
  if (probe.family === 'number') {
    return new Set(s.featureGeometry === 'hybrid-nevins2011' ? ['PL'] : ['NUM', 'PL']);
  }
  return new Set([probe.normAttr.toUpperCase()]);
}

/** Segments entailed by a goal's syntactically active feature geometry. */
function entailedSegments(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): Set<string> {
  const segs = new Set<string>();
  const comps = extractPhiFromState(g, s);
  if (s.featureGeometry === 'flat') {
    if (nodeMatchesFamily(g, probe, s)) {
      segs.add(probe.family === 'phi' ? 'PHI' : probe.normAttr.toUpperCase());
    }
    return segs;
  }
  if (probe.family === 'phi' || probe.family === 'person') {
    if (comps.person === 1) { segs.add('PHI'); segs.add('PART'); segs.add('SPKR'); }
    else if (comps.person === 2) { segs.add('PHI'); segs.add('PART'); }
    else if (comps.person === 3) { segs.add('PHI'); }
    else if (probe.family === 'phi' && (comps.number !== undefined || comps.gender !== undefined)) {
      segs.add('PHI');
    }
    return segs;
  }
  if (probe.family === 'number') {
    if (comps.number === 'PL' || comps.number === 'DU') { segs.add('NUM'); segs.add('PL'); }
    else if (comps.number === 'SG' && s.featureGeometry !== 'hybrid-nevins2011') { segs.add('NUM'); }
    return segs;
  }
  if (nodeMatchesFamily(g, probe, s)) segs.add(probe.normAttr.toUpperCase());
  return segs;
}

/** True when an ineligible goal bears a syntactically present feature in `probe`'s exact feature class. */
function bearsMatchingClassFeature(g: NodeState, probe: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (probe.family === 'phi') {
    return g.feats.some((f) => (f.family === 'phi' || f.family === 'person' || f.family === 'number' || f.family === 'gender') && !isPrivativeAbsent(f, s));
  }
  if (probe.family === 'person' || probe.family === 'number' || probe.family === 'gender') {
    const hasExact = g.feats.some((f) => f.family === probe.family && !isPrivativeAbsent(f, s));
    if (hasExact) return true;
    const comps = extractPhiFromState(g, s);
    if (probe.family === 'person') return comps.person !== undefined;
    if (probe.family === 'number') return comps.number !== undefined;
    return comps.gender !== undefined;
  }
  return g.feats.some((f) => f.family === probe.family && (probe.family !== 'other' || f.normAttr === probe.normAttr) && !isPrivativeAbsent(f, s));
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

function defaultSatTokens(s: AgreeSettings): string[] {
  switch (s.defaultSatisfaction) {
    case 'participant': return ['PART'];
    case 'speaker': return ['SPKR'];
    case 'plural': return ['PL'];
    case 'insatiable': return ['INSATIABLE'];
  }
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

function isProbeFeature(f: ParsedAgreeFeat, s: AgreeSettings): boolean {
  if (f.moveTrigger) return false;
  if (f.checked) return false;
  if (f.family === 'case' && s.direction !== 'upward' && s.valuationMechanism !== 'sharing') {
    return false;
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
  const steps: AgreeStep[] = [];
  const warnings: string[] = [];
  let crashed = false;
  let defaulted = false;
  let nextShareIdx = 1;

  // Highest (pronounced, occ === 1) copy of each chain for PF linearization (Marušič et al. 2015)
  const chainHighestNode = new Map<string, DNode>();
  for (const n of dtree.nodes) {
    if (n.chainRef && (n.chainRef.occ === 1 || !chainHighestNode.has(n.chainRef.id))) {
      chainHighestNode.set(n.chainRef.id, n);
    }
  }
  // Whether any node in the tree specifies gender (controls whether split φ emits a gender sub-probe)
  const treeHasGender = dtree.nodes.some((n) => {
    const st = states.get(n);
    return !!st?.feats.some((f) => f.gender !== undefined || f.family === 'gender');
  });

  // For Bjorkman & Zeijlstra (2019): upward checking records accessible pairs (higher -> lower)
  const accessibleDown = new Map<DNode, DNode[]>();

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
      if (s.searchOrder === 'equidistant-specs') {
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
      // BFS (default) or equidistant-specs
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
        if (s.searchOrder === 'equidistant-specs') {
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

  // Case reflex helper (Chomsky 2001): prefers explicit Case feature on the probe head itself
  const applyCaseReflex = (probeNode: DNode, goalState: NodeState) => {
    if (s.caseAssignment !== 'agree-reflex' || s.locus === 'postsyntactic') return;
    const cf = goalState.feats.find((f) => f.family === 'case' && !f.valued);
    if (!cf) return;
    const pState = states.get(probeNode);
    const probeCase = pState?.feats.find((f) => f.family === 'case' && f.valued && f.value)?.value;
    const pCat = normCat(probeNode).toUpperCase();
    const val =
      probeCase ??
      (pCat === 'T' || pCat === 'INFL' || pCat === 'I' || pCat === 'C'
        ? 'NOM'
        : pCat === 'V' || pCat === 'VOICE' || pCat === 'APPL'
          ? 'ACC'
          : undefined);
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
      if (s.searchOrder !== 'equidistant-specs') return false;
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

    for (let candIdx = 0; candIdx < cands.length; candIdx++) {
      const cand = cands[candIdx];
      if (cand.chainRef && seenChains.has(cand.chainRef.id)) continue;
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

      // Interaction & Satisfaction (Deal 2024): dissociate INT (value copying) from SAT (search halt)
      if (s.probeModel === 'interaction-satisfaction') {
        const sat = pf.satSpec ?? defaultSatTokens(s);
        const doesInt = matchesInt(gState, pf, s);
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
        }
        if (doesSat) break;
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
        const idx = pf.shareIndex ?? matchFeat.shareIndex ?? nextShareIdx++;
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

      // Articulated probe entailment check (Béjar & Rezac 2009; Coon & Keine 2021)
      if (articulatedRemaining) {
        const ent = entailedSegments(gState, pf, s);
        const hits = [...ent].filter((seg) => articulatedRemaining.has(seg));
        if (!hits.length) continue;
        for (const seg of hits) articulatedRemaining.delete(seg);
        if (cand.chainRef) seenChains.add(cand.chainRef.id);
        matchedGoals.push({ node: cand, state: gState, feat: matchFeat });
        if (articulatedRemaining.size === 0) break;
        continue;
      }

      if (cand.chainRef) seenChains.add(cand.chainRef.id);
      matchedGoals.push({ node: cand, state: gState, feat: matchFeat });

      if (s.probeModel === 'single') break;
    }

    // Check Nevins (2007/2011) Contiguous Agree & Matched Values under Multiple Agree
    if (s.probeModel === 'multiple' && s.multipleConstraints === 'contiguous-matched' && matchedGoals.length >= 2) {
      const binaryPerson = s.featureGeometry === 'binary' || s.featureGeometry === 'hybrid-nevins2011';
      if ((pf.family === 'phi' || pf.family === 'person') && binaryPerson) {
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
      // Full binary [±PL] (Nevins 2007 vs Nevins 2011): SG ([-PL]) interrupts Contiguous Agree before PL ([+PL])
      if ((pf.family === 'phi' || pf.family === 'number') && s.featureGeometry === 'binary') {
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
            detail: 'Number Contiguous Agree violation: binary [-PL] (SG) interrupts before [+PL] (PL)',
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

    if (nonShared.length >= 2 && s.multiGoalResolution === 'gluttony-crash') {
      const vals = new Set(nonShared.map((mg) => mg.resolvedVal ?? phiValueString(extractPhiFromState(mg.state, s), mg.feat.value)));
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
      const mg = nonShared[0];
      if (pf.family === 'person') {
        const p = extractPhiFromState(mg.state, s).person;
        finalVal = p ? String(p) : mg.feat.value ?? '3';
      } else if (pf.family === 'number') {
        finalVal = mg.resolvedVal ?? mg.conjNum ?? extractPhiFromState(mg.state, s).number ?? mg.feat.value ?? 'SG';
      } else if (pf.family === 'gender') {
        finalVal = mg.resolvedVal ?? extractPhiFromState(mg.state, s).gender ?? mg.feat.value ?? 'M';
      } else if (pf.family === 'phi') {
        const comps = extractPhiFromState(mg.state, s);
        const hasComps = comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined;
        finalVal = mg.resolvedVal ?? (hasComps ? phiValueString(comps, mg.feat.value) : mg.feat.value ?? '3SG');
      } else {
        finalVal = mg.resolvedVal ?? mg.feat.value ?? phiValueString(extractPhiFromState(mg.state, s));
      }
    } else if (s.multiGoalResolution === 'marked-wins') {
      const best = [...nonShared].sort(
        (a, b) => featureRankScore(extractPhiFromState(b.state, s)) - featureRankScore(extractPhiFromState(a.state, s)),
      )[0];
      if (pf.family === 'person') {
        const p = extractPhiFromState(best.state, s).person;
        finalVal = p ? String(p) : best.feat.value ?? '3';
      } else if (pf.family === 'number') {
        finalVal = best.resolvedVal ?? best.conjNum ?? extractPhiFromState(best.state, s).number ?? best.feat.value ?? 'SG';
      } else if (pf.family === 'gender') {
        finalVal = best.resolvedVal ?? extractPhiFromState(best.state, s).gender ?? best.feat.value ?? 'M';
      } else if (pf.family === 'phi') {
        const comps = extractPhiFromState(best.state, s);
        const hasComps = comps.person !== undefined || comps.number !== undefined || comps.gender !== undefined;
        finalVal = best.resolvedVal ?? (hasComps ? phiValueString(comps, best.feat.value) : best.feat.value ?? '3SG');
      } else {
        finalVal = best.resolvedVal ?? best.feat.value ?? phiValueString(extractPhiFromState(best.state, s));
      }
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
        finalVal = anyPl ? 'PL' : s.featureGeometry === 'hybrid-nevins2011' ? 'SG' : nonShared[0].feat.value ?? 'SG';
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
      if (s.valuationMechanism === 'sharing') {
        const idx = pf.shareIndex ?? nonShared[0].feat.shareIndex ?? nextShareIdx++;
        pf.shareIndex = idx;
        for (const mg of nonShared) {
          if (mg.feat.index >= 0) {
            mg.feat.shareIndex = idx;
            mg.state.dirty = true;
          }
          addArrow(pNode, mg.node, false);
          applyCaseReflex(pNode, mg.state);
        }
      } else {
        for (const mg of nonShared) {
          addArrow(pNode, mg.node, false);
          applyCaseReflex(pNode, mg.state);
        }
      }
    }

    steps.push({
      probe: nodeTag(pNode),
      feature: featLabel,
      goal: nonShared.map((mg) => nodeTag(mg.node)).join(', '),
      outcome: s.valuationMechanism === 'sharing' ? 'shared' : 'agreed',
      detail:
        (nonShared.length > 1
          ? `${featLabel} → ${finalVal} (${nonShared.length} goals, ${s.multiGoalResolution})`
          : `${featLabel} → ${finalVal} from ${nodeTag(nonShared[0].node)}`) + locusNote,
    });
    return { label: subLabel ?? '', family: pf.family, valued: true, value: finalVal, status: 'agreed', goals: nonShared.map((m) => m.node) };
  };

  // Main Agree pass
  for (const pNode of orderedNodes) {
    const pState = states.get(pNode)!;
    const probes = pState.feats.filter((f) => isProbeFeature(f, s));
    if (!probes.length) continue;

    for (const pf of probes) {
      if (s.probeGranularity === 'split' && pf.family === 'phi') {
        const subSpecs: { fam: FeatureFamily; label: string }[] = [
          { fam: 'person', label: 'Pers' },
          { fam: 'number', label: 'Num' },
        ];
        if (treeHasGender) subSpecs.push({ fam: 'gender', label: 'Gen' });

        const outcomes: SubProbeOutcome[] = [];
        for (const sub of subSpecs) {
          const subPf: ParsedAgreeFeat = {
            ...pf,
            family: sub.fam,
            normAttr: sub.fam,
            valued: false,
            value: undefined,
            checked: false,
            deleted: false,
          };
          outcomes.push(runSingleProbe(pNode, pState, subPf, sub.label, true));
        }

        // Check whether all succeeding sub-probes targeted the exact same single goal
        const succeeded = outcomes.filter((o) => o.status === 'agreed');
        const allGoalSet = new Set<DNode>();
        for (const o of succeeded) for (const g of o.goals) allGoalSet.add(g);
        const splitAcrossGoals = allGoalSet.size > 1;

        for (const o of succeeded) {
          for (const g of o.goals) {
            addArrow(pNode, g, false, splitAcrossGoals ? o.label : undefined);
            applyCaseReflex(pNode, states.get(g)!);
          }
        }

        // Combine sub-values onto the φ feature
        const persVal = outcomes.find((o) => o.family === 'person')?.value;
        const numVal = outcomes.find((o) => o.family === 'number')?.value;
        const genVal = outcomes.find((o) => o.family === 'gender')?.value;
        const anyValued = outcomes.some((o) => o.valued);
        const allDeleted = outcomes.every((o) => o.status === 'deleted');
        if (anyValued) {
          const combined = `${persVal ?? ''}${numVal ?? ''}${genVal ? `.${genVal}` : ''}` || s.defaultValue;
          pf.valued = true;
          pf.value = combined;
          pf.checked = !pf.interpretable && s.checkedMarking === 'strike-uninterpretable';
          pState.dirty = true;
        } else if (allDeleted) {
          pf.checked = true;
          pf.deleted = true;
          pState.dirty = true;
        }
      } else {
        runSingleProbe(pNode, pState, pf);
      }
    }
  }

  // Post-Agree Licensing checks (PLC / Case Filter)
  if (s.personLicensing !== 'off') {
    const agreedTargets = new Set(arrows.filter((a) => !a.failed).map((a) => a.to));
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
    const needsSpace = src.labelSpan.to === src.headerSpan.to && src.headerSpan.from === src.headerSpan.to;
    changes.push({
      from: src.labelSpan.to,
      to: src.headerSpan.to,
      insert: E.modifiers({ id, color: src.color, branchColor: src.branchColor, pronounce: src.pronounce, opts: src.opts }) + (needsSpace ? ' ' : ''),
    });
    return { id };
  };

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

  // Assign #ids to arrow endpoints before applying text edits
  const arrowLines: string[] = [];
  for (const ap of arrows) {
    const f = getOrAssignId(ap.from);
    const t = getOrAssignId(ap.to);
    if (!f || !t) continue;
    const lineObj: Omit<AArrow, 'span'> = {
      from: f.id,
      to: t.id,
      fromOcc: f.occ,
      toOcc: t.occ,
      head: 'end',
      line: 'solid',
      route: 'under',
      agree: true,
      ...(ap.failed ? { failed: true } : {}),
      labels: ap.label ? [{ text: ap.label, side: 'auto', span: { from: 0, to: 0 } }] : [],
    };
    arrowLines.push(E.arrowLine(lineObj));
  }

  // Apply AST edits (id insertions, feature updates, notes, old agree arrow removal)
  let derivedSource = changes.length ? E.applyChanges(source, changes) : source;

  // Apply posStyle patches on the updated text so spans stay exact
  for (const { id, occ, patch } of posPatches.values()) {
    const reparsed = parse(derivedSource);
    if (reparsed.ok) {
      derivedSource = E.applyChanges(derivedSource, E.setPosStyle(derivedSource, reparsed.doc, id, occ, patch).changes);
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
    agreedCount: arrows.filter((a) => !a.failed).length,
    failedCount: arrows.filter((a) => a.failed).length,
    warnings,
    settings: s,
  };
}
