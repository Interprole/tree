import { beforeEach, describe, expect, test } from 'vitest';
import { applyAgreeRules, resetAgreeDefaults, runAgreeOnTree } from '../src/agree';
import { overridePolicy, question } from '../src/ask';
import {
  defaultAgreeSettings,
  formatPhaseHeads,
  isDefaultAgreeSettings,
  normalizeAgreeSettings,
  parsePhaseHeads,
  runAgree,
  togglePhaseHead,
  visibleAgreeControls,
} from '../src/core/agree';
import type { AgreeSettings } from '../src/core/agree';
import { parse } from '../src/core/parser';
import { examples } from '../src/examples';
import {
  activeId,
  addTree,
  agreeOwner,
  canvasAgreeSettings,
  effectiveAgreeSettings,
  restore,
  setAgreeOptions,
  snapshot,
  source,
  trees,
} from '../src/state';

const chomsky2001: Partial<AgreeSettings> = {
  direction: 'downward',
  interpretabilityLink: 'biconditional',
  featureGeometry: 'flat',
  caseAssignment: 'agree-reflex',
  activityCondition: 'active-only',
  caseDiscrimination: 'none',
  failureOutcome: 'crash',
};

const preminger2014: Partial<AgreeSettings> = {
  direction: 'downward',
  featureGeometry: 'privative-geometry',
  thirdPersonRep: 'absent',
  probeGranularity: 'split',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'unmarked-only',
  caseAssignment: 'independent',
  intervention: 'defective',
  failureOutcome: 'default',
  defaultValue: '3SG',
};

const nevins2011: Partial<AgreeSettings> = {
  direction: 'downward',
  featureGeometry: 'hybrid-nevins2011',
  probeModel: 'multiple',
  multipleConstraints: 'contiguous-matched',
  multiGoalResolution: 'cumulative',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  intervention: 'relativized',
  failureOutcome: 'default',
};

const marusic2015: Partial<AgreeSettings> = {
  locus: 'two-step',
  direction: 'downward',
  probeGranularity: 'split',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  failureOutcome: 'default',
  conjunctionAgree: 'closest',
  conjunctionConsistency: true,
};

const zeijlstra2012: Partial<AgreeSettings> = {
  direction: 'upward',
  upwardTrigger: 'interpretability',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  caseAssignment: 'independent',
  failureOutcome: 'crash',
};

const wurmbrand2014: Partial<AgreeSettings> = {
  direction: 'upward',
  upwardTrigger: 'valuation-reverse',
  interpretabilityLink: 'dissociated',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  caseAssignment: 'independent',
  failureOutcome: 'crash',
};

const deal2024: Partial<AgreeSettings> = {
  direction: 'downward',
  featureGeometry: 'privative-geometry',
  thirdPersonRep: 'phi-node',
  probeModel: 'interaction-satisfaction',
  defaultSatisfaction: 'participant',
  multiGoalResolution: 'cumulative',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  intervention: 'relativized',
  failureOutcome: 'default',
};

const coonKeine2021: Partial<AgreeSettings> = {
  direction: 'downward',
  featureGeometry: 'privative-geometry',
  thirdPersonRep: 'phi-node',
  probeModel: 'articulated',
  multiGoalResolution: 'gluttony-crash',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  failureOutcome: 'default',
};

const georgi2017: Partial<AgreeSettings> = {
  direction: 'upward',
  upwardTrigger: 'valuation-reverse',
  agreeMoveTiming: 'georgi-pii',
  caseDiscrimination: 'none',
  failureOutcome: 'delete',
};

describe('Agree defaults and conditional visibility', () => {
  test('defaultAgreeSettings matches requested mainstream configuration', () => {
    expect(defaultAgreeSettings.activityCondition).toBe('inactive-ok');
    expect(defaultAgreeSettings.caseDiscrimination).toBe('unmarked-only');
    expect(defaultAgreeSettings.failureOutcome).toBe('default');
    expect(defaultAgreeSettings.defaultValue).toBe('3SG');
    expect(defaultAgreeSettings.direction).toBe('cyclic');
    expect(defaultAgreeSettings.cyclicExpansion).toBe('head-projection');
    expect(defaultAgreeSettings.interpretabilityLink).toBe('dissociated');
    expect(defaultAgreeSettings.featureGeometry).toBe('privative-geometry');
    expect(defaultAgreeSettings.thirdPersonRep).toBe('phi-node');
    expect(defaultAgreeSettings.probeModel).toBe('single');
    expect(defaultAgreeSettings.locus).toBe('syntactic');
    expect(defaultAgreeSettings.locality).toBe('pic1');
    expect(defaultAgreeSettings.phaseHeads).toBe('C,v');
    expect(defaultAgreeSettings.intervention).toBe('defective');
    expect(isDefaultAgreeSettings(defaultAgreeSettings)).toBe(true);
    // Changing a hidden field (e.g. upwardTrigger while direction is 'cyclic') stays default
    expect(isDefaultAgreeSettings({ ...defaultAgreeSettings, upwardTrigger: 'accessibility' })).toBe(true);
    expect(isDefaultAgreeSettings({ ...defaultAgreeSettings, direction: 'downward' })).toBe(false);
  });

  test('conditional visibility gates every dependent control cleanly', () => {
    const base = visibleAgreeControls(defaultAgreeSettings);
    expect(base.upwardTrigger).toBe(false);
    expect(base.cyclicExpansion).toBe(true);
    expect(base.bidirectionalPriority).toBe(false);
    expect(base.thirdPersonRep).toBe(true);
    expect(base.multipleConstraints).toBe(false);
    expect(base.defaultSatisfaction).toBe(false);
    expect(base.multiGoalResolution).toBe(false);
    expect(base.caseAssignment).toBe(true);
    expect(base.searchOrder).toBe(true);
    expect(base.phaseHeads).toBe(true);
    expect(base.horizonCategory).toBe(false);
    expect(base.specifierOpacity).toBe(true);
    expect(base.activityCondition).toBe(true);
    expect(base.defaultValue).toBe(true);
    expect(base.conjunctionClosest).toBe(false);
    expect(base.conjunctionConsistency).toBe(false);
    expect(base.agreeMoveTiming).toBe(true);

    const up = visibleAgreeControls(normalizeAgreeSettings({ direction: 'upward' }));
    expect(up.upwardTrigger).toBe(true);
    expect(up.searchOrder).toBe(false);
    expect(up.specifierOpacity).toBe(false);

    const pf = visibleAgreeControls(normalizeAgreeSettings({ locus: 'postsyntactic', conjunctionAgree: 'closest' }));
    expect(pf.caseAssignment).toBe(false);
    expect(pf.activityCondition).toBe(false);
    expect(pf.agreeMoveTiming).toBe(false);
    expect(pf.conjunctionClosest).toBe(true);
    expect(pf.conjunctionConsistency).toBe(true);

    const syn = normalizeAgreeSettings({ locus: 'syntactic', conjunctionAgree: 'closest' });
    expect(syn.conjunctionAgree).toBe('highest');
  });

  test('phase head multi-select helpers canonicalize subsets', () => {
    expect(parsePhaseHeads('v,C')).toEqual(['C', 'v']);
    expect(parsePhaseHeads('')).toEqual([]);
    expect(formatPhaseHeads(['P', 'C', 'C'])).toBe('C,P');
    expect(togglePhaseHead('C,v', 'v')).toBe('C');
    expect(togglePhaseHead('C', 'D')).toBe('C,D');
    expect(togglePhaseHead('C', 'C')).toBe('');
    expect(normalizeAgreeSettings({ phaseHeads: 'v,C' }).phaseHeads).toBe('C,v');
  });
});

describe('Automatic Agree derivations', () => {
  beforeEach(() => {
    canvasAgreeSettings.value = defaultAgreeSettings;
    overridePolicy.value = 'ask';
  });

  test('Chomsky (2001): Downward Agree values T[uφ], assigns NOM reflex, and strikes uninterpretable features', () => {
    const src = '[TP [T{uφ: _, EPP} will] [vP [DP{iφ: 3PL, uCase: _} students] [V sleep]]]';
    const res = runAgree(src, chomsky2001);
    expect(res.ok).toBe(true);
    expect(res.status).toBe('convergent');
    expect(res.agreedCount).toBe(1);
    expect(res.failedCount).toBe(0);
    expect(res.derivedSource).toContain('~~uφ: 3PL~~');
    expect(res.derivedSource).toContain('~~uCase: NOM~~');
    expect(res.derivedSource).toMatch(/->\s*#\S+\s+agree/);
    expect(parse(res.derivedSource).ok).toBe(true);
  });

  test('Icelandic Dative Intervention: default inserts 3SG with failed arrow; Chomsky crashes', () => {
    const src = '[TP [T#t{uφ: _} virðast] [vP [DP#dat{iφ: 3SG, Case: DAT} mér] [v\' [v seem] [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]';
    const def = runAgree(src, defaultAgreeSettings);
    expect(def.status).toBe('defaulted');
    expect(def.failedCount).toBe(1);
    expect(def.derivedSource).toContain('#t -> #dat agree fail');
    expect(def.derivedSource).toContain('~~uφ: 3SG~~');

    const ch = runAgree(src, chomsky2001);
    expect(ch.status).toBe('crashed');
    expect(ch.failedCount).toBe(1);
    expect(ch.derivedSource).toContain('#t -> #dat agree fail');
    expect(ch.derivedSource).toContain('*crash');

    const pr = runAgree(src, preminger2014);
    expect(pr.status).toBe('defaulted');
    expect(pr.failedCount).toBe(1);
    expect(pr.derivedSource).toContain('~~uφ: 3SG~~');
  });

  test('binary and privative φ-feature bundles resolve accurately', () => {
    const bin2 = runAgree('[TP [T#t{uφ: _} do] [DP#dp{+PART, -AUTH, -PL} you]]', {
      ...defaultAgreeSettings,
      featureGeometry: 'binary',
      caseDiscrimination: 'none',
    });
    expect(bin2.status).toBe('convergent');
    expect(bin2.derivedSource).toContain('~~uφ: 2SG~~');

    const bin1Pl = runAgree('[TP [T#t{uφ: _} do] [DP#dp{+PART, +AUTH, +PL} we]]', {
      ...defaultAgreeSettings,
      featureGeometry: 'binary',
      caseDiscrimination: 'none',
    });
    expect(bin1Pl.status).toBe('convergent');
    expect(bin1Pl.derivedSource).toContain('~~uφ: 1PL~~');

    const priv1Pl = runAgree('[TP [T#t{uφ: _} do] [DP#dp{PART, SPKR, PL} we]]', {
      ...defaultAgreeSettings,
      featureGeometry: 'privative-geometry',
      caseDiscrimination: 'none',
    });
    expect(priv1Pl.status).toBe('convergent');
    expect(priv1Pl.derivedSource).toContain('~~uφ: 1PL~~');

    const priv3 = runAgree('[TP [T#t{uφ: _} does] [DP#dp{φ} she]]', {
      ...defaultAgreeSettings,
      featureGeometry: 'privative-geometry',
      thirdPersonRep: 'phi-node',
      caseDiscrimination: 'none',
    });
    expect(priv3.status).toBe('convergent');
    expect(priv3.derivedSource).toContain('~~uφ: 3~~');
  });

  test('all 30 AgreeSettings fields produce measurably distinct effects', () => {
    // 1. locus: syntactic vs two-step vs postsyntactic
    const locSrc = '[TP [T#t{uφ: _} will] [DP#dp{iφ: 3PL, uCase: _} they]]';
    const lSyn = runAgree(locSrc, { ...defaultAgreeSettings, locus: 'syntactic', caseAssignment: 'agree-reflex' });
    const lTwo = runAgree(locSrc, { ...defaultAgreeSettings, locus: 'two-step', caseAssignment: 'agree-reflex' });
    const lPf = runAgree(locSrc, { ...defaultAgreeSettings, locus: 'postsyntactic', caseAssignment: 'agree-reflex' });
    expect(lTwo.steps[0].detail).toContain('Agree-Link → Agree-Copy');
    expect(lPf.steps[0].detail).toContain('PF Agree');
    expect(lSyn.derivedSource).toContain('uCase: NOM');
    expect(lPf.derivedSource).not.toContain('uCase: NOM');

    // 2. direction: downward vs upward vs cyclic vs bidirectional
    const dirSrc = '[TP [DP#hi{iφ: 2SG} you] [T\' [T#t{uφ: _} do] [VP [V see]]]]';
    expect(runAgree(dirSrc, { ...defaultAgreeSettings, direction: 'downward', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(dirSrc, { ...defaultAgreeSettings, direction: 'upward' }).agreedCount).toBe(1);
    expect(runAgree(dirSrc, { ...defaultAgreeSettings, direction: 'cyclic' }).agreedCount).toBe(1);
    expect(runAgree(dirSrc, { ...defaultAgreeSettings, direction: 'bidirectional' }).agreedCount).toBe(1);

    // 3. upwardTrigger: interpretability vs valuation-reverse vs accessibility
    const revSrc = '[TP [DP#dp{uφ: 3PL} they] [T\' [T#t{uφ: _} -s]]]';
    expect(runAgree(revSrc, zeijlstra2012).status).toBe('crashed');
    expect(runAgree(revSrc, wurmbrand2014).status).toBe('convergent');
    const accSrc = '[TP [DP#dp{uφ: _, iCase: NOM} who] [T\' [T#t{iφ: 3SG, uCase: _} runs]]]';
    expect(runAgree(accSrc, { ...zeijlstra2012, upwardTrigger: 'accessibility', failureOutcome: 'default' }).agreedCount).toBeGreaterThanOrEqual(1);

    // 4. cyclicExpansion: head-projection vs xp-projection
    const cycSrc = '[vP [DP#ext{iφ: 1PL} we] [TP [T\' [T#t{uφ: _} do] [VP [V go]]]]]';
    const cycHp = runAgree(cycSrc, { ...defaultAgreeSettings, direction: 'cyclic', cyclicExpansion: 'head-projection', failureOutcome: 'crash', locality: 'none' });
    const cycXp = runAgree(cycSrc, { ...defaultAgreeSettings, direction: 'cyclic', cyclicExpansion: 'xp-projection', failureOutcome: 'crash', locality: 'none' });
    expect(cycHp.status).toBe('crashed');
    expect(cycXp.status).toBe('convergent');

    // 5. bidirectionalPriority: down-first vs up-first vs simultaneous
    const biSrc = '[TP [DP#up{iφ: 2SG} you] [T\' [T#t{uφ: _} do] [vP [v ∅] [VP [V see] [DP#dn{iφ: 3PL} them]]]]]';
    const biDown = runAgree(biSrc, { ...defaultAgreeSettings, direction: 'bidirectional', bidirectionalPriority: 'down-first', locality: 'none' });
    const biUp = runAgree(biSrc, { ...defaultAgreeSettings, direction: 'bidirectional', bidirectionalPriority: 'up-first', locality: 'none' });
    expect(biDown.derivedSource).toContain('3PL');
    expect(biUp.derivedSource).toContain('2SG');
    const biSim = runAgree(biSrc, { ...defaultAgreeSettings, direction: 'bidirectional', bidirectionalPriority: 'simultaneous', locality: 'none' });
    expect(biSim.derivedSource).toContain('2SG');

    // 6. interpretabilityLink: biconditional vs dissociated (both probe AND goal!)
    const uGoalSrc = '[TP [T#t{uT: _} will] [VP [V#v{uT: PST} ran]]]';
    expect(runAgree(uGoalSrc, { ...defaultAgreeSettings, interpretabilityLink: 'biconditional', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(uGoalSrc, { ...defaultAgreeSettings, interpretabilityLink: 'dissociated', failureOutcome: 'crash' }).status).toBe('convergent');

    // 7. featureGeometry: all 4 modes genuinely distinct
    const sgPlSrc = '[vP [v#v{uNum: _} saw] [DP#io{iNum: SG} him] [DP#do{iNum: PL} them]]';
    const binGeo = runAgree(sgPlSrc, { ...nevins2011, featureGeometry: 'binary' });
    const hybGeo = runAgree(sgPlSrc, { ...nevins2011, featureGeometry: 'hybrid-nevins2011' });
    expect(binGeo.status).toBe('crashed');
    expect(binGeo.derivedSource).toContain('*NCC');
    expect(hybGeo.status).toBe('convergent');
    expect(hybGeo.derivedSource).toContain('~~uNum: PL~~');

    const pcc31 = '[vP [v#v{uφ: _} gave] [DP#io{iφ: 3SG} him] [DP#do{iφ: 1SG} me]]';
    const privGeo = runAgree(pcc31, { ...nevins2011, featureGeometry: 'privative-geometry' });
    expect(privGeo.status).toBe('convergent');

    const art31 = runAgree(pcc31, { ...coonKeine2021, featureGeometry: 'flat' });
    const art31Priv = runAgree(pcc31, { ...coonKeine2021, featureGeometry: 'privative-geometry' });
    expect(art31.status).toBe('convergent'); // flat has atomic PHI, satisfied by first goal
    expect(art31Priv.status).toBe('crashed'); // privative articulated keeps probing for PART/SPKR -> gluttony!

    // 8. thirdPersonRep: phi-node vs absent
    const tp3 = '[TP [T#t{uφ: _} does] [DP#d3{iφ: 3SG} he]]';
    expect(runAgree(tp3, { ...defaultAgreeSettings, featureGeometry: 'privative-geometry', thirdPersonRep: 'phi-node' }).derivedSource).toContain('~~uφ: 3SG~~');
    expect(runAgree(tp3, { ...defaultAgreeSettings, featureGeometry: 'privative-geometry', thirdPersonRep: 'absent' }).derivedSource).toContain('~~uφ: SG~~');
    expect(runAgree(tp3, { ...defaultAgreeSettings, featureGeometry: 'privative-geometry', thirdPersonRep: 'absent' }).derivedSource).not.toContain('~~uφ: 3SG~~');

    // 9. probeGranularity: bundled vs split
    const splitSrc = '[TP [T#t{uφ: _} aux] [vP [DP#d1{iPers: 1} me] [DP#d2{iNum: PL} them]]]';
    expect(runAgree(splitSrc, { ...defaultAgreeSettings, probeGranularity: 'bundled', locality: 'none' }).agreedCount).toBe(1);
    expect(runAgree(splitSrc, { ...defaultAgreeSettings, probeGranularity: 'split', locality: 'none' }).agreedCount).toBe(2);

    // 10. probeModel: single vs multiple vs interaction-satisfaction vs articulated
    const pmSrc = '[vP [v#v{uφ: _} saw] [DP#io{iφ: 3SG} him] [DP#do{iφ: 1SG} me]]';
    expect(runAgree(pmSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'single', caseDiscrimination: 'none' }).agreedCount).toBe(1);
    expect(runAgree(pmSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', caseDiscrimination: 'none' }).agreedCount).toBe(2);
    expect(runAgree(pmSrc, { ...deal2024, defaultSatisfaction: 'participant' }).agreedCount).toBe(2);
    expect(runAgree(pmSrc, { ...coonKeine2021 }).status).toBe('crashed');

    // 11. multipleConstraints: unrestricted vs contiguous-matched
    expect(runAgree(pmSrc, { ...nevins2011, multipleConstraints: 'unrestricted' }).status).toBe('convergent');
    expect(runAgree(pmSrc, { ...nevins2011, multipleConstraints: 'contiguous-matched' }).status).toBe('crashed');

    // 12. defaultSatisfaction: participant vs speaker vs plural vs insatiable
    const satSrc = '[vP [v#v{uφ: _} saw] [DP#d2{iφ: 2SG} you] [DP#d1{iφ: 1SG} me]]';
    expect(runAgree(satSrc, { ...deal2024, defaultSatisfaction: 'participant' }).agreedCount).toBe(1);
    expect(runAgree(satSrc, { ...deal2024, defaultSatisfaction: 'speaker' }).agreedCount).toBe(2);
    expect(runAgree(satSrc, { ...deal2024, defaultSatisfaction: 'plural' }).agreedCount).toBe(2);
    const satIns = '[vP [v#v{uφ: _} saw] [DP#d1{iφ: 1SG} me] [DP#d3{iφ: 3PL} them]]';
    expect(runAgree(satIns, { ...deal2024, defaultSatisfaction: 'speaker' }).agreedCount).toBe(1);
    expect(runAgree(satIns, { ...deal2024, defaultSatisfaction: 'insatiable' }).agreedCount).toBe(2);

    // 13. multiGoalResolution: cumulative vs marked-wins vs gluttony-crash
    const mgSrc = '[vP [v#v{uφ: _} saw] [DP#d1{iφ: 3PL} them] [DP#d2{iφ: 1SG} me]]';
    expect(runAgree(mgSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', multiGoalResolution: 'cumulative' }).derivedSource).toContain('1PL');
    expect(runAgree(mgSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', multiGoalResolution: 'marked-wins' }).derivedSource).toContain('1SG');
    expect(runAgree(mgSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', multiGoalResolution: 'gluttony-crash' }).status).toBe('crashed');

    // 14. valuationMechanism: copy vs sharing (co-indexing!)
    const shSrc = '[TP [T#t{uφ: _} will] [DP#dp{iφ: 3SG} she]]';
    expect(runAgree(shSrc, { ...defaultAgreeSettings, valuationMechanism: 'copy' }).derivedSource).not.toContain('[1]');
    expect(runAgree(shSrc, { ...defaultAgreeSettings, valuationMechanism: 'sharing' }).derivedSource).toContain('[1]');

    // 15. caseAssignment: agree-reflex vs independent
    const caSrc = '[TP [T#t{uφ: _} will] [DP#dp{iφ: 3SG, uCase: _} she]]';
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'agree-reflex' }).derivedSource).toContain('Case: NOM');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'independent' }).derivedSource).not.toContain('Case: NOM');

    // 16. checkedMarking: strike-uninterpretable vs keep-plain
    expect(runAgree(caSrc, { ...defaultAgreeSettings, checkedMarking: 'strike-uninterpretable' }).derivedSource).toContain('~~uφ: 3SG~~');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, checkedMarking: 'keep-plain' }).derivedSource).not.toContain('~~uφ: 3SG~~');

    // 17. searchOrder: bfs vs dfs vs equidistant-specs
    const bfsDfsSrc = '[TP [T#t{uφ: _} aux] [XP [YP [DP#deep{iφ: 1SG} me]] [DP#shal{iφ: 3PL} them]]]';
    expect(runAgree(bfsDfsSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'bfs', locality: 'none' }).derivedSource).toContain('3PL');
    expect(runAgree(bfsDfsSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'dfs', locality: 'none' }).derivedSource).toContain('1SG');

    const eqSrc = '[TP [T#t{uφ: _} aux] [vP [DP#spec1{iφ: 3SG, Case: DAT} [D him]] [v\' [DP#spec2{iφ: 3PL, uCase: _} [D they]] [v\' [v see] [VP [V go]]]]]]';
    expect(runAgree(eqSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'bfs', intervention: 'defective', caseDiscrimination: 'unmarked-only', locality: 'none' }).status).toBe('defaulted');
    expect(runAgree(eqSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'equidistant-specs', intervention: 'defective', caseDiscrimination: 'unmarked-only', locality: 'none' }).status).toBe('convergent');

    // 18. locality & phaseHeads & horizonCategory
    const picSrc = '[TP [T#t{uφ: _} seem] [vP [v ∅] [VP [V arrive] [DP#dp{iφ: 3PL} guests]]]]';
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'pic1', phaseHeads: 'C,v', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'pic2', phaseHeads: 'C,v', failureOutcome: 'crash' }).status).toBe('convergent');
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'none', failureOutcome: 'crash' }).status).toBe('convergent');
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'pic1', phaseHeads: 'C', failureOutcome: 'crash' }).status).toBe('convergent');
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'horizons', horizonCategory: 'vP', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(picSrc, { ...defaultAgreeSettings, locality: 'horizons', horizonCategory: 'CP', failureOutcome: 'crash' }).status).toBe('convergent');

    // 19. specifierOpacity: opaque-interior vs transparent
    const specSrc = '[TP [T#t{uφ: _} aux] [vP [DP#outer [D the] [NP#inner{iφ: 3PL} cats]] [v\' [v sleep]]]]';
    expect(runAgree(specSrc, { ...defaultAgreeSettings, direction: 'downward', specifierOpacity: 'opaque-interior', failureOutcome: 'crash', locality: 'none' }).status).toBe('crashed');
    expect(runAgree(specSrc, { ...defaultAgreeSettings, direction: 'downward', specifierOpacity: 'transparent', failureOutcome: 'crash', locality: 'none' }).status).toBe('convergent');

    // 20. activityCondition: active-only vs inactive-ok
    const actSrc = '[TP [T#t{uφ: _} aux] [DP#dp{iφ: 3PL, Case: NOM} they]]';
    expect(runAgree(actSrc, { ...defaultAgreeSettings, activityCondition: 'active-only', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(actSrc, { ...defaultAgreeSettings, activityCondition: 'inactive-ok', failureOutcome: 'crash' }).status).toBe('convergent');

    // 21. caseDiscrimination: none vs unmarked-only vs unmarked-dependent
    const accSrc2 = '[TP [T#t{uφ: _} aux] [DP#dp{iφ: 3PL, Case: ACC} them]]';
    const datSrc2 = '[TP [T#t{uφ: _} aux] [DP#dp{iφ: 3PL, Case: DAT} him]]';
    expect(runAgree(accSrc2, { ...defaultAgreeSettings, caseDiscrimination: 'unmarked-only', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(accSrc2, { ...defaultAgreeSettings, caseDiscrimination: 'unmarked-dependent', failureOutcome: 'crash' }).status).toBe('convergent');
    expect(runAgree(datSrc2, { ...defaultAgreeSettings, caseDiscrimination: 'unmarked-dependent', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(datSrc2, { ...defaultAgreeSettings, caseDiscrimination: 'none', failureOutcome: 'crash' }).status).toBe('convergent');

    // 22. intervention: defective vs skip vs relativized
    const intSrc = '[TP [T#t{uNum: _} aux] [vP [DP#dat{iNum: SG, Case: DAT} mér] [DP#nom{iNum: PL, uCase: _} hestarnir]]]';
    expect(runAgree(intSrc, { ...defaultAgreeSettings, featureGeometry: 'hybrid-nevins2011', intervention: 'defective', failureOutcome: 'crash', locality: 'none' }).status).toBe('crashed');
    expect(runAgree(intSrc, { ...defaultAgreeSettings, featureGeometry: 'hybrid-nevins2011', intervention: 'relativized', failureOutcome: 'crash', locality: 'none' }).status).toBe('convergent');
    const intMatch = '[TP [T#t{uNum: _} aux] [vP [DP#dat{iNum: PL, Case: DAT} þeim] [DP#nom{iNum: PL, uCase: _} hestarnir]]]';
    expect(runAgree(intMatch, { ...defaultAgreeSettings, intervention: 'relativized', failureOutcome: 'crash', locality: 'none' }).status).toBe('crashed');
    expect(runAgree(intMatch, { ...defaultAgreeSettings, intervention: 'skip', failureOutcome: 'crash', locality: 'none' }).status).toBe('convergent');

    // 23. failureOutcome & defaultValue
    const failSrc = '[TP [T#t{uφ: _} will] [VP [V sleep]]]';
    expect(runAgree(failSrc, { ...defaultAgreeSettings, failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(failSrc, { ...defaultAgreeSettings, failureOutcome: 'default', defaultValue: '3PL' }).derivedSource).toContain('3PL');
    expect(runAgree(failSrc, { ...defaultAgreeSettings, failureOutcome: 'delete', checkedMarking: 'keep-plain' }).derivedSource).toContain('~~uφ: _~~');

    // 24. personLicensing: off vs plc-participant vs case-filter
    const plcSrc = '[TP [DP#d1{iφ: 1SG} me] [T will]]';
    expect(runAgree(plcSrc, { ...defaultAgreeSettings, personLicensing: 'off' }).status).toBe('convergent');
    expect(runAgree(plcSrc, { ...defaultAgreeSettings, personLicensing: 'plc-participant' }).status).toBe('crashed');
    const cfSrc = '[TP [DP#d1{iφ: 3SG, uCase: _} he] [T will]]';
    expect(runAgree(cfSrc, { ...defaultAgreeSettings, personLicensing: 'off' }).status).toBe('convergent');
    expect(runAgree(cfSrc, { ...defaultAgreeSettings, personLicensing: 'case-filter' }).status).toBe('crashed');

    // 25. conjunctionAgree & conjunctionConsistency
    const conjSrc = '[TP [T#t{uφ: _} are] [&P#amp [DP#c1{iφ: 3SG.F} cow] [&\' [& and] [DP#c2{iφ: 3PL.M} bulls]]]]';
    expect(runAgree(conjSrc, { ...marusic2015, conjunctionAgree: 'resolved-only' }).derivedSource).toContain('PL.M');
    expect(runAgree(conjSrc, { ...marusic2015, conjunctionAgree: 'highest', conjunctionConsistency: false }).derivedSource).toContain('PL.F');
    expect(runAgree(conjSrc, { ...marusic2015, conjunctionAgree: 'closest', conjunctionConsistency: true }).derivedSource).toContain('PL.M');

    // 26. agreeMoveTiming: agree-before-move vs move-before-agree vs georgi-pii vs georgi-piii vs all-copies
    const mvSrc = '[CP [DP#wh{iφ: 3PL} who] [C\' [C#c{uφ: _} did] [TP [T saw] #wh]]]';
    expect(runAgree(mvSrc, { ...defaultAgreeSettings, direction: 'upward', agreeMoveTiming: 'agree-before-move', failureOutcome: 'crash' }).status).toBe('crashed');
    expect(runAgree(mvSrc, { ...defaultAgreeSettings, direction: 'upward', agreeMoveTiming: 'move-before-agree', failureOutcome: 'crash' }).status).toBe('convergent');
    const piiFinal = '[CP [DP#wh{iφ: 3PL} who] [C\' [C#c{uφ: _, •WH•} did] [TP [T saw] #wh]]]';
    const piiEf = '[CP [DP#wh{iφ: 3PL} who] [C\' [C#c{uφ: _, •EF•} that] [TP [T saw] #wh]]]';
    expect(runAgree(piiFinal, georgi2017).status).toBe('convergent');
    expect(runAgree(piiEf, georgi2017).steps[0].outcome).toBe('deleted');
    expect(runAgree(piiFinal, { ...georgi2017, agreeMoveTiming: 'georgi-piii' }).steps[0].outcome).toBe('deleted');
    expect(runAgree(piiEf, { ...georgi2017, agreeMoveTiming: 'georgi-piii' }).status).toBe('convergent');
    expect(runAgree(mvSrc, { ...defaultAgreeSettings, direction: 'upward', agreeMoveTiming: 'all-copies', failureOutcome: 'crash' }).status).toBe('convergent');
  });

  test('Tree vs. Canvas scope for Agree settings mirrors Nanosyntax Ask / Replace / Keep', async () => {
    restore({ s: '[TP [T{uφ: _} will] [DP{iφ: 3SG} she]]' });
    const t1 = activeId.value;
    const t2 = addTree('[TP [T{uφ: _} will] [DP{iφ: 3PL} they]]');

    // Tree override affects only t1
    setAgreeOptions('tree', { direction: 'downward', failureOutcome: 'crash' }, t1);
    expect(effectiveAgreeSettings(t1).direction).toBe('downward');
    expect(effectiveAgreeSettings(t2).direction).toBe(defaultAgreeSettings.direction);

    // Canvas change with Ask policy: Keep leaves t1's override intact
    const pKeep = applyAgreeRules('canvas', { direction: 'upward' });
    expect(question.value?.message).toContain('search direction');
    question.value?.answer(false, false);
    await pKeep;
    expect(canvasAgreeSettings.value.direction).toBe('upward');
    expect(effectiveAgreeSettings(t2).direction).toBe('upward');
    expect(effectiveAgreeSettings(t1).direction).toBe('downward');

    // Canvas change with Ask policy: Replace clears t1's override (different key to avoid 1.2s slider debounce)
    setAgreeOptions('tree', { locality: 'pic2' }, t1);
    const pRep = applyAgreeRules('canvas', { locality: 'none' });
    expect(question.value?.message).toContain('locality barriers');
    question.value?.answer(true, false);
    await pRep;
    expect(effectiveAgreeSettings(t1).locality).toBe('none');
    expect(effectiveAgreeSettings(t2).locality).toBe('none');

    // Reset canvas defaults clears conflicting override when confirmed
    const pReset = resetAgreeDefaults('canvas');
    expect(question.value?.message).toContain('custom Agree settings');
    question.value?.answer(true, false);
    await pReset;
    expect(isDefaultAgreeSettings(canvasAgreeSettings.value)).toBe(true);
    expect(trees.value.find((t) => t.id === t1)?.agree).toBeUndefined();

    // Round-trip through snapshot / restore preserves canvas and per-tree overrides
    setAgreeOptions('canvas', { locality: 'pic2' });
    setAgreeOptions('tree', { defaultValue: '3PL' }, t1);
    const snap = snapshot(true);
    restore({ s: '[XP [X]]' });
    expect(canvasAgreeSettings.value.locality).toBe('pic1');
    restore(snap);
    expect(canvasAgreeSettings.value.locality).toBe('pic2');
    expect(effectiveAgreeSettings(t1).defaultValue).toBe('3PL');
    expect(effectiveAgreeSettings(t2).defaultValue).toBe('3SG');
  });

  test('all 4 built-in Agree examples produce expected theoretical outcomes', () => {
    const ex = (id: string) => examples.find((e) => e.id === id)!;

    const eng = runAgree(ex('agree-english').src, ex('agree-english').agree!.settings);
    expect(eng.status).toBe('convergent');
    expect(eng.derivedSource).toContain('~~uφ: 3PL~~');
    expect(eng.derivedSource).toContain('~~uCase: NOM~~');

    const ice = runAgree(ex('agree-icelandic').src, ex('agree-icelandic').agree!.settings);
    expect(ice.status).toBe('defaulted');
    expect(ice.failedCount).toBe(1);
    expect(ice.derivedSource).toContain('~~uφ: 3SG~~');

    const pcc = runAgree(ex('agree-pcc').src, ex('agree-pcc').agree!.settings);
    expect(pcc.status).toBe('crashed');
    expect(pcc.steps.some((st) => st.outcome === 'pcc')).toBe(true);

    const conjSrc = ex('agree-conjunction').src;
    const conjNoPeek = runAgree(conjSrc, { ...ex('agree-conjunction').agree!.settings, conjunctionAgree: 'resolved-only' });
    expect(conjNoPeek.derivedSource).toContain('PL.M');

    const conjHca = runAgree(conjSrc, { ...ex('agree-conjunction').agree!.settings, conjunctionAgree: 'highest' });
    expect(conjHca.derivedSource).toContain('PL.F');
    expect(conjHca.derivedSource).toContain('#c1');

    const conjCca = runAgree(conjSrc, { ...ex('agree-conjunction').agree!.settings, conjunctionAgree: 'closest' });
    expect(conjCca.derivedSource).toContain('PL.N');
    expect(conjCca.derivedSource).toContain('#c2');
  });

  test('runAgreeOnTree creates a full independent copy linked to agreeOwner without mutating the source tree', () => {
    const orig = '[TP [T{uφ: _} will] [DP{iφ: 3SG, uCase: _} she]]';
    restore({ s: orig });
    const origId = activeId.value;
    const beforeCount = trees.value.length;

    const res = runAgreeOnTree();
    expect(res?.ok).toBe(true);
    expect(trees.value.length).toBe(beforeCount + 1);
    expect(activeId.value).not.toBe(origId);
    // Derived copy has arrows and valued features
    expect(source.value).toContain('agree');
    expect(source.value).toContain('~~uφ: 3SG~~');
    // Original source tree stays untouched and agreeOwner resolves back to it
    const origEntry = trees.value.find((t) => t.id === origId)!;
    expect(origEntry.name).not.toContain('Agree');
    expect(trees.value.find((t) => t.id === activeId.value)?.agreeFrom?.sourceId).toBe(origId);
    expect(agreeOwner(activeId.value).id).toBe(origId);
  });
});
