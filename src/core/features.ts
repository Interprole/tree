import { parseRich } from './richtext';
import type { Runs } from './richtext';

export type FeatureValuation = 'valued' | 'unvalued' | 'unspecified';
export type FeatureNotation = 'colon' | 'sign' | 'box' | 'plain';

export interface DFeature {
  raw: string;
  /** Runs drawn before a blank valuation slot (or the complete runs when `slot` is false). */
  runs: Runs;
  /** Runs drawn immediately after a blank valuation slot (e.g. ` [INT:PART, SAT:SPKR]`). */
  afterRuns?: Runs;
  /** Full readable runs (with `___` text for blank slots) for plain-text compatibility. */
  displayRuns: Runs;
  /** Attribute name without valuation syntax or horizon tag (e.g. "uφ", "Case", "PART"). */
  attr: string;
  valuation: FeatureValuation;
  /** Feature value when valued (e.g. "3SG", "NOM", "+", "val"). */
  value?: string;
  /** Draw a crisp horizontal baseline rule (`___`) after `runs`. */
  slot?: boolean;
  /** Feature is checked / deleted (struck through via `~~...~~`). */
  checked?: boolean;
  notation: FeatureNotation;
  /** Optional Interaction specification for I&S probes (Deal 2024). */
  intSpec?: string;
  /** Optional Satisfaction specification for I&S probes (Deal 2024). */
  satSpec?: string;
  /** Optional per-probe deactivation mode for articulated probes (Hammerly 2024). */
  deactSpec?: 'some' | 'all';
  /** Optional per-probe multi-goal realization override. */
  resSpec?: 'separate' | 'cumulative' | 'marked';
  /** Optional category horizon tag attached to a probe (Keine 2020, e.g. `CP`, `vP`). */
  horizon?: string;
  /** Deal (2024/2025) target-side dynamic interaction marker `↑` (e.g. `PART↑`, `SPKR↑`, `iφ: 1SG↑`). */
  dynamicUp?: boolean;
}

/** Width of an unvalued blank slot relative to the feature font size. */
export const FEATURE_SLOT_EM = 1.25;

/** Find the first `:` at brace depth 0 outside quotes and backslash escapes. */
function findTopLevelColon(s: string): number {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\' && i + 1 < s.length) {
      i++;
      continue;
    }
    if (c === '"') {
      const j = s.indexOf('"', i + 1);
      if (j < 0) return -1;
      i = j;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') depth = Math.max(0, depth - 1);
    else if (c === ':' && depth === 0) return i;
  }
  return -1;
}

function applyChecked(runs: Runs, checked: boolean): Runs {
  return checked ? runs.map((r) => ({ ...r, s: true })) : runs;
}

const SLOT_RE = /^(_+|—+|–+)$/;
const SYMBOL_UNVALUED_RE = /^(\?|□|\[\s*\])$/;

/**
 * Parse a single feature token from `{...}` into structured valuation metadata and display runs.
 *
 * Supported syntax:
 *  - Unvalued: `uφ: _`, `uφ: ___`, `uφ:`, `uφ: □`, `uφ: ?`, `uT[]`
 *  - Valued:   `iφ: 3SG`, `Case: NOM`, `φ: val`, `+PART`, `-SG`
 *  - Plain:    `uφ`, `iT`, `EPP`
 *  - Checked:  `~~...~~` wrapping any of the above
 */
export function parseFeature(raw: string): DFeature {
  const trimmed = raw.trim();
  const checked = trimmed.length > 4 && trimmed.startsWith('~~') && trimmed.endsWith('~~');
  const inner = checked ? trimmed.slice(2, -2).trim() : trimmed;

  // Extract optional inline INT:… and SAT:… annotations (Deal 2024 Interaction & Satisfaction)
  let intSpec: string | undefined;
  let satSpec: string | undefined;
  let coreInner = inner;
  const intMatch = /\s*\bINT\s*:\s*([A-Za-zφΦ,+_\-]+)/i.exec(coreInner);
  if (intMatch) {
    intSpec = intMatch[1].trim();
    coreInner = (coreInner.slice(0, intMatch.index) + coreInner.slice(intMatch.index + intMatch[0].length)).trim();
  }
  const satMatch = /\s*\bSAT\s*:\s*([A-Za-zφΦ,+_\-]+)/i.exec(coreInner);
  if (satMatch) {
    satSpec = satMatch[1].trim();
    coreInner = (coreInner.slice(0, satMatch.index) + coreInner.slice(satMatch.index + satMatch[0].length)).trim();
  }
  let deactSpec: 'some' | 'all' | undefined;
  const deactMatch = /\s*\bDEACT\s*:\s*(some|all)\b/i.exec(coreInner);
  if (deactMatch) {
    deactSpec = deactMatch[1].toLowerCase() as 'some' | 'all';
    coreInner = (coreInner.slice(0, deactMatch.index) + coreInner.slice(deactMatch.index + deactMatch[0].length)).trim();
  }
  let resSpec: 'separate' | 'cumulative' | 'marked' | undefined;
  const resMatch = /\s*\bRES\s*:\s*(separate|cumulative|marked)\b/i.exec(coreInner);
  if (resMatch) {
    resSpec = resMatch[1].toLowerCase() as 'separate' | 'cumulative' | 'marked';
    coreInner = (coreInner.slice(0, resMatch.index) + coreInner.slice(resMatch.index + resMatch[0].length)).trim();
  }

  // Extract optional category horizon tag `⊣XP` (Keine 2020)
  let horizon: string | undefined;
  const extractHorizon = (s: string): string => {
    const hm = /\s*⊣\s*([A-Za-z']+)/.exec(s);
    if (!hm) return s;
    horizon = hm[1].trim();
    return (s.slice(0, hm.index) + s.slice(hm.index + hm[0].length)).trim();
  };

  const metaParts: string[] = [];
  if (intSpec) metaParts.push(`INT:${intSpec.replace(/\+/g, ', ')}`);
  if (satSpec) metaParts.push(`SAT:${satSpec.replace(/\+/g, ', ')}`);
  if (deactSpec) metaParts.push(`DEACT:${deactSpec}`);
  if (resSpec) metaParts.push(`RES:${resSpec}`);
  const metaSuffix = metaParts.length ? ` [${metaParts.join(', ')}]` : '';
  const metaRuns = metaSuffix ? applyChecked(parseRich(metaSuffix), checked) : undefined;
  const metaFields = () => ({
    ...(intSpec ? { intSpec } : {}),
    ...(satSpec ? { satSpec } : {}),
    ...(deactSpec ? { deactSpec } : {}),
    ...(resSpec ? { resSpec } : {}),
    ...(horizon ? { horizon } : {}),
  });

  const extractDynamicUp = (s: string): { text: string; up: boolean } => {
    if (s.endsWith('↑')) return { text: s.slice(0, -1).trim(), up: true };
    return { text: s, up: false };
  };

  const colon = findTopLevelColon(coreInner);
  if (colon >= 0) {
    const attr = extractHorizon(coreInner.slice(0, colon).trim());
    const rawRhs = extractHorizon(coreInner.slice(colon + 1).trim());
    const { text: rhs, up: dynamicUp } = extractDynamicUp(rawRhs);
    const attrLabel = horizon ? `${attr}⊣${horizon}` : attr;
    const attrRuns = parseRich(attrLabel);
    const extra = {
      ...metaFields(),
      ...(dynamicUp ? { dynamicUp } : {}),
    };
    if (rhs === '' || SLOT_RE.test(rhs)) {
      const runs = applyChecked([...attrRuns, { text: ': ' }], checked);
      const displayRuns = applyChecked([...attrRuns, { text: ': ___' }, ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
      return {
        raw: trimmed,
        runs,
        ...(metaRuns ? { afterRuns: metaRuns } : {}),
        displayRuns,
        attr,
        valuation: 'unvalued',
        slot: true,
        checked,
        notation: 'colon',
        ...extra,
      };
    }
    if (SYMBOL_UNVALUED_RE.test(rhs)) {
      const symbol = /^\[\s*\]$/.test(rhs) ? '[ ]' : rhs;
      const runs = applyChecked([...attrRuns, { text: ': ' + symbol }, ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
      return { raw: trimmed, runs, displayRuns: runs, attr, valuation: 'unvalued', checked, notation: 'colon', ...extra };
    }
    const valRuns = parseRich(dynamicUp ? `${rhs}↑` : rhs);
    const runs = applyChecked([...attrRuns, { text: ': ' }, ...valRuns, ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
    return { raw: trimmed, runs, displayRuns: runs, attr, valuation: 'valued', value: rhs, checked, notation: 'colon', ...extra };
  }

  const sign = /^([+-])(\S.*)$/.exec(coreInner);
  if (sign) {
    const rawAttr = extractHorizon(sign[2]);
    const { text: attr, up: dynamicUp } = extractDynamicUp(rawAttr);
    const attrLabel = `${horizon ? `${attr}⊣${horizon}` : attr}${dynamicUp ? '↑' : ''}`;
    const runs = applyChecked([...parseRich(`${sign[1]}${attrLabel}`), ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
    return {
      raw: trimmed,
      runs,
      displayRuns: runs,
      attr,
      valuation: 'valued',
      value: sign[1],
      checked,
      notation: 'sign',
      ...metaFields(),
      ...(dynamicUp ? { dynamicUp } : {}),
    };
  }

  const box = /^(.+?)\s*\[\s*\]$/.exec(coreInner);
  if (box) {
    const attr = extractHorizon(box[1].trim());
    const attrLabel = horizon ? `${attr}⊣${horizon}` : attr;
    const runs = applyChecked([...parseRich(attrLabel), { text: '[ ]' }, ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
    return {
      raw: trimmed,
      runs,
      displayRuns: runs,
      attr,
      valuation: 'unvalued',
      checked,
      notation: 'box',
      ...metaFields(),
    };
  }

  const rawAttr = extractHorizon(coreInner);
  const { text: attr, up: dynamicUp } = extractDynamicUp(rawAttr);
  const attrLabel = `${horizon ? `${attr}⊣${horizon}` : attr}${dynamicUp ? '↑' : ''}`;
  const runs = applyChecked([...parseRich(attrLabel), ...(metaSuffix ? parseRich(metaSuffix) : [])], checked);
  return {
    raw: trimmed,
    runs,
    displayRuns: runs,
    attr,
    valuation: 'unspecified',
    checked,
    notation: 'plain',
    ...metaFields(),
    ...(dynamicUp ? { dynamicUp } : {}),
  };
}

export interface FeatureDraft {
  attr: string;
  valuation: FeatureValuation;
  value?: string;
  checked?: boolean;
  notation?: FeatureNotation;
  intSpec?: string;
  satSpec?: string;
  deactSpec?: 'some' | 'all';
  resSpec?: 'separate' | 'cumulative' | 'marked';
  horizon?: string;
  dynamicUp?: boolean;
}

/** Serialize a structured feature back into bracket-notation syntax inside `{...}`. */
export function formatFeature(f: FeatureDraft): string {
  const attr = f.attr.trim();
  if (!attr) return '';
  const h = f.horizon?.trim();
  const attrWithHorizon = h ? `${attr}⊣${h}` : attr;
  const up = f.dynamicUp ? '↑' : '';
  let body: string;
  if (f.valuation === 'unvalued') {
    body = f.notation === 'box' ? `${attrWithHorizon}[]` : `${attrWithHorizon}: _`;
  } else if (f.valuation === 'valued') {
    const v = (f.value ?? '').trim();
    if (f.notation === 'sign' && (v === '+' || v === '-')) body = `${v}${attrWithHorizon}${up}`;
    else body = `${attrWithHorizon}: ${v || 'val'}${up}`;
  } else {
    body = `${attrWithHorizon}${up}`;
  }
  const intS = (f.intSpec ?? '')
    .split(/[+,]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .join('+');
  const satS = (f.satSpec ?? '')
    .split(/[+,]/)
    .map((x) => x.trim())
    .filter(Boolean)
    .join('+');
  if (intS) body += ` INT:${intS}`;
  if (satS) body += ` SAT:${satS}`;
  if (f.deactSpec) body += ` DEACT:${f.deactSpec}`;
  if (f.resSpec) body += ` RES:${f.resSpec}`;
  return f.checked ? `~~${body}~~` : body;
}
