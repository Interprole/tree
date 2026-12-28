import { beforeEach, describe, expect, test } from 'vitest';
import { applyAgreeRules, resetAgreeDefaults, runAgreeOnTree } from '../src/agree';
import { overridePolicy, question } from '../src/ask';
import {
  addDynamicInteraction,
  defaultAgreeSettings,
  formatCaseAssignment,
  formatDynamicInteraction,
  formatPhaseHeads,
  getCaseConfig,
  isDefaultAgreeSettings,
  normalizeAgreeSettings,
  parseCaseAssignment,
  parseDynamicInteraction,
  parsePhaseHeads,
  runAgree,
  setCaseConfig,
  toggleCaseAssignment,
  toggleDynamicInteraction,
  togglePhaseHead,
  visibleAgreeControls,
} from '../src/core/agree';
import type { AgreeSettings } from '../src/core/agree';
import { buildTree } from '../src/core/build';
import { parse } from '../src/core/parser';
import { examples } from '../src/examples';
import {
  activeId,
  addTree,
  agreeOwner,
  canvasAgreeSettings,
  effectiveAgreeSettings,
  loadExample,
  restore,
  setAgreeOptions,
  sheetSize,
  snapshot,
  sources,
  treeGroupBounds,
  treeGroups,
  trees,
} from '../src/state';

const chomsky2001: Partial<AgreeSettings> = {
  direction: 'downward',
  interpretabilityLink: 'biconditional',
  caseAssignment: 'agree-reflex',
  checkedMarking: 'strike-uninterpretable',
  activityCondition: 'active-only',
  caseDiscrimination: 'none',
  intervention: 'defective',
  failureOutcome: 'crash',
};

const preminger2014: Partial<AgreeSettings> = {
  direction: 'downward',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'unmarked-only',
  caseAssignment: '',
  checkedMarking: 'strike-uninterpretable',
  intervention: 'defective',
  failureOutcome: 'default',
  defaultValue: '3SG',
};

const nevins2011: Partial<AgreeSettings> = {
  direction: 'downward',
  probeModel: 'multiple',
  multipleConstraints: 'contiguous-matched',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  checkedMarking: 'strike-uninterpretable',
  intervention: 'relativized',
  failureOutcome: 'default',
};

const marusic2015: Partial<AgreeSettings> = {
  locus: 'two-step',
  direction: 'downward',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  checkedMarking: 'strike-uninterpretable',
  failureOutcome: 'default',
  conjunctionAgree: 'closest',
  conjunctionConsistency: true,
};

const zeijlstra2012: Partial<AgreeSettings> = {
  direction: 'upward',
  upwardTrigger: 'interpretability',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  caseAssignment: '',
  failureOutcome: 'crash',
};

const wurmbrand2014: Partial<AgreeSettings> = {
  direction: 'upward',
  upwardTrigger: 'valuation-reverse',
  interpretabilityLink: 'dissociated',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  caseAssignment: '',
  failureOutcome: 'crash',
};

const deal2024: Partial<AgreeSettings> = {
  direction: 'downward',
  probeModel: 'interaction-satisfaction',
  activityCondition: 'inactive-ok',
  caseDiscrimination: 'none',
  intervention: 'relativized',
  failureOutcome: 'default',
};

const coonKeine2021: Partial<AgreeSettings> = {
  direction: 'downward',
  probeModel: 'articulated',
  featureGluttony: true,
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
    expect(Object.keys(defaultAgreeSettings)).toHaveLength(31);
    expect(defaultAgreeSettings.activityCondition).toBe('inactive-ok');
    expect(defaultAgreeSettings.caseDiscrimination).toBe('unmarked-only');
    expect(defaultAgreeSettings.failureOutcome).toBe('default');
    expect(defaultAgreeSettings.defaultValue).toBe('3SG');
    expect(defaultAgreeSettings.direction).toBe('cyclic');
    expect(defaultAgreeSettings.cyclicExpansion).toBe('head-projection');
    expect(defaultAgreeSettings.interpretabilityLink).toBe('dissociated');
    expect(defaultAgreeSettings.probeModel).toBe('single');
    expect(defaultAgreeSettings.multiProbeBehavior).toBe('independent');
    expect(defaultAgreeSettings.featureGluttony).toBe(false);
    expect(defaultAgreeSettings.dynamicInteraction).toBe('');
    expect(defaultAgreeSettings.articulatedDeactivation).toBe('some-is-enough');
    expect(defaultAgreeSettings.defectiveGoals).toBe('off');
    expect(defaultAgreeSettings.caseAssignment).toBe('');
    expect(defaultAgreeSettings.equidistantSpecs).toBe('strict');
    expect(defaultAgreeSettings.checkedMarking).toBe('keep-plain');
    expect(defaultAgreeSettings.locus).toBe('syntactic');
    expect(defaultAgreeSettings.locality).toBe('pic1');
    expect(defaultAgreeSettings.phaseHeads).toBe('C,v');
    expect(defaultAgreeSettings.intervention).toBe('skip');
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
    expect(base.interpretabilityLink).toBe(true);
    expect(base.multipleConstraints).toBe(false);
    expect(base.dynamicInteraction).toBe(false);
    expect(base.featureGluttony).toBe(false);
    expect(base.articulatedDeactivation).toBe(false);
    expect(base.defectiveGoals).toBe(true);
    const art = visibleAgreeControls(normalizeAgreeSettings({ probeModel: 'articulated' }));
    expect(art.featureGluttony).toBe(true);
    expect(art.articulatedDeactivation).toBe(true);
    const isVis = visibleAgreeControls(normalizeAgreeSettings({ probeModel: 'interaction-satisfaction' }));
    expect(isVis.dynamicInteraction).toBe(true);
    expect(isVis.featureGluttony).toBe(true);
    expect(base.caseAssignment).toBe(true);
    expect(base.searchOrder).toBe(true);
    expect(base.equidistantSpecs).toBe(true);
    expect(base.phaseHeads).toBe(true);
    expect(base.horizonCategory).toBe(false);
    expect(base.specifierOpacity).toBe(true);
    expect(base.activityCondition).toBe(true);
    expect(base.intervention).toBe(true);
    expect(base.defaultValue).toBe(true);
    expect(base.conjunctionClosest).toBe(false);
    expect(base.conjunctionConsistency).toBe(false);
    expect(base.agreeMoveTiming).toBe(true);

    const noFilter = visibleAgreeControls(normalizeAgreeSettings({ activityCondition: 'inactive-ok', caseDiscrimination: 'none' }));
    expect(noFilter.intervention).toBe(false);
    const actFilter = visibleAgreeControls(normalizeAgreeSettings({ activityCondition: 'active-only', caseDiscrimination: 'none' }));
    expect(actFilter.intervention).toBe(true);

    const fc = visibleAgreeControls(normalizeAgreeSettings({ valuationMechanism: 'form-copy' }));
    expect(fc.interpretabilityLink).toBe(false);
    expect(fc.activityCondition).toBe(false);

    const up = visibleAgreeControls(normalizeAgreeSettings({ direction: 'upward' }));
    expect(up.upwardTrigger).toBe(true);
    expect(up.searchOrder).toBe(false);
    expect(up.equidistantSpecs).toBe(false);
    expect(up.specifierOpacity).toBe(false);

    const pf = visibleAgreeControls(normalizeAgreeSettings({ locus: 'postsyntactic', conjunctionAgree: 'closest' }));
    expect(pf.caseAssignment).toBe(false);
    expect(pf.defectiveGoals).toBe(false);
    expect(pf.activityCondition).toBe(false);
    expect(pf.agreeMoveTiming).toBe(false);
    expect(pf.conjunctionClosest).toBe(true);
    expect(pf.conjunctionConsistency).toBe(true);

    const syn = normalizeAgreeSettings({ locus: 'syntactic', conjunctionAgree: 'closest' });
    expect(syn.conjunctionAgree).toBe('highest');
  });

  test('legacy snapshot migrations and multi-select helpers work cleanly', () => {
    const migEq = normalizeAgreeSettings({ searchOrder: 'equidistant-specs' as unknown as AgreeSettings['searchOrder'] });
    expect(migEq.searchOrder).toBe('bfs');
    expect(migEq.equidistantSpecs).toBe('best-match');

    const migGl = normalizeAgreeSettings({
      multiGoalResolution: 'gluttony-crash',
      featureGeometry: 'binary',
      thirdPersonRep: 'absent',
      probeGranularity: 'split',
      defaultSatisfaction: 'speaker',
      articulatedLogic: 'disjunctive',
    } as Partial<AgreeSettings>);
    expect(migGl.featureGluttony).toBe(true);
    expect(Object.keys(migGl)).toHaveLength(31);

    const migInd = normalizeAgreeSettings({ caseAssignment: 'independent' });
    expect(migInd.caseAssignment).toBe('');

    expect(parseCaseAssignment('dependent-stack,nom-agree')).toEqual(['nom-agree', 'acc-dep', 'erg-dep']);
    expect(formatCaseAssignment(['nom-agree', 'acc-dep', 'nom-agree'])).toBe('nom-agree,acc-dep');
    expect(toggleCaseAssignment('', 'nom-agree')).toBe('nom-agree');
    expect(toggleCaseAssignment('nom-agree', 'acc-v')).toBe('nom-agree,acc-v');
    // Structural Agree on v cannot assign both ACC and ERG simultaneously
    expect(toggleCaseAssignment('nom-agree,acc-v', 'erg-v')).toBe('nom-agree,erg-v');
    expect(setCaseConfig('nom-agree,erg-v', { acc: 'acc-v' })).toBe('nom-agree,acc-v');
    expect(parseCaseAssignment('acc-v,erg-v')).toEqual(['erg-v']);
    // Legacy aliases migrate cleanly
    expect(parseCaseAssignment('agree-reflex')).toEqual(['nom-agree', 'acc-v']);
    expect(parseCaseAssignment('agree-nom,agree-acc')).toEqual(['nom-agree', 'acc-v']);
    expect(parseCaseAssignment('agree-reflex,dependent-stack')).toEqual(['nom-agree', 'acc-dep', 'erg-dep']);
    // Per-slot mutual exclusions
    expect(setCaseConfig('nom-agree,acc-v', { acc: 'acc-dep' })).toBe('nom-agree,acc-dep');
    expect(setCaseConfig('nom-agree,acc-dep,erg-dep', { acc: 'acc-v' })).toBe('nom-agree,acc-v,erg-dep');
    expect(setCaseConfig('nom-agree,erg-v', { erg: 'erg-dep' })).toBe('nom-agree,erg-dep');
    expect(setCaseConfig('dat-appl', { dat: 'dat-dep' })).toBe('dat-dep');
    expect(setCaseConfig('nom-agree', { nom: 'nom-default' })).toBe('nom-default');
    expect(getCaseConfig('nom-default,acc-dep,dat-dep')).toEqual({
      nom: 'nom-default',
      acc: 'acc-dep',
      erg: 'off',
      dat: 'dat-dep',
      hasAnyDep: true,
    });
    // Legacy dependent-stack migrates multiProbeBehavior to ordered-pmc
    const migDep = normalizeAgreeSettings({ caseAssignment: 'agree-reflex,dependent-transitive,dependent-stack' });
    expect(migDep.caseAssignment).toBe('nom-agree,acc-dep,erg-dep');
    expect(migDep.multiProbeBehavior).toBe('ordered-pmc');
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

  test('Icelandic Dative Intervention: default skips DAT to agree 3PL; defective inserts 3SG; Chomsky crashes', () => {
    const src = '[TP [T#t{uφ: _} virðast] [vP [DP#dat{iφ: 3SG, Case: DAT} mér] [v\' [v seem] [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]';
    const defSkip = runAgree(src, { ...defaultAgreeSettings, locality: 'none' });
    expect(defSkip.status).toBe('convergent');
    expect(defSkip.failedCount).toBe(0);
    expect(defSkip.derivedSource).toContain('#t -> #nom agree');
    expect(defSkip.derivedSource).toContain('uφ: 3PL');
    // Under default PIC1 (C,v), skipping DAT still hits the vP phase boundary
    const defSkipPic = runAgree(src, defaultAgreeSettings);
    expect(defSkipPic.status).toBe('defaulted');
    expect(defSkipPic.failedCount).toBe(1);
    expect(defSkipPic.derivedSource).toContain('#t -> #nom agree fail');

    const defInt = runAgree(src, { ...defaultAgreeSettings, intervention: 'defective' });
    expect(defInt.status).toBe('defaulted');
    expect(defInt.failedCount).toBe(1);
    expect(defInt.derivedSource).toContain('#t -> #dat agree fail');
    expect(defInt.derivedSource).toContain('uφ: 3SG');
    expect(defInt.derivedSource).not.toContain('~~uφ: 3SG~~');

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

  test('binary and privative φ-feature bundles resolve accurately without global geometry setting', () => {
    const bin2 = runAgree('[TP [T#t{uφ: _} do] [DP#dp{+PART, -AUTH, -PL} you]]', {
      ...defaultAgreeSettings,
      caseDiscrimination: 'none',
    });
    expect(bin2.status).toBe('convergent');
    expect(bin2.derivedSource).toContain('uφ: 2SG');

    const bin1Pl = runAgree('[TP [T#t{uφ: _} do] [DP#dp{+PART, +AUTH, +PL} we]]', {
      ...defaultAgreeSettings,
      caseDiscrimination: 'none',
    });
    expect(bin1Pl.status).toBe('convergent');
    expect(bin1Pl.derivedSource).toContain('uφ: 1PL');

    const priv1Pl = runAgree('[TP [T#t{uφ: _} do] [DP#dp{PART, SPKR, PL} we]]', {
      ...defaultAgreeSettings,
      caseDiscrimination: 'none',
    });
    expect(priv1Pl.status).toBe('convergent');
    expect(priv1Pl.derivedSource).toContain('uφ: 1PL');

    const priv3 = runAgree('[TP [T#t{uφ: _} does] [DP#dp{φ} she]]', {
      ...defaultAgreeSettings,
      caseDiscrimination: 'none',
    });
    expect(priv3.status).toBe('convergent');
    expect(priv3.derivedSource).toContain('uφ: 3');
  });

  test('all 31 AgreeSettings fields produce measurably distinct effects', () => {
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

    // 7. Auto-detected feature ontology (binary -PL vs privative absent SG)
    const sgPlBin = '[vP [v#v{uNum: _} saw] [DP#io{-PL} him] [DP#do{+PL} them]]';
    const sgPlPriv = '[vP [v#v{uNum: _} saw] [DP#io{φ} him] [DP#do{PL} them]]';
    expect(runAgree(sgPlBin, nevins2011).status).toBe('crashed');
    expect(runAgree(sgPlBin, nevins2011).derivedSource).toContain('*NCC');
    expect(runAgree(sgPlPriv, nevins2011).status).toBe('convergent');
    expect(runAgree(sgPlPriv, nevins2011).derivedSource).toContain('PL');

    const pcc31 = '[vP [v#v{uφ: _} gave] [DP#io{iφ: 3SG} him] [DP#do{iφ: 1SG} me]]';
    expect(runAgree(pcc31, nevins2011).status).toBe('convergent');
    expect(runAgree(pcc31, coonKeine2021).status).toBe('crashed');

    // 8. multiProbeBehavior: independent | composite | ordered-stop | ordered-pmc
    const mpSrc = '[TP [T#t{uPers: _, uNum: _} aux] [vP [DP#d1{iPers: 1} me] [DP#d2{iNum: PL} them]]]';
    const mpInd = runAgree(mpSrc, { ...defaultAgreeSettings, direction: 'downward', multiProbeBehavior: 'independent', locality: 'none', caseDiscrimination: 'none' });
    expect(mpInd.agreedCount).toBe(2);
    expect(mpInd.derivedSource).toContain('#t -> #d1 agree');
    expect(mpInd.derivedSource).toContain('#t -> #d2 agree');

    const mpComp = runAgree(mpSrc, { ...defaultAgreeSettings, direction: 'downward', multiProbeBehavior: 'composite', locality: 'none', caseDiscrimination: 'none' });
    expect(mpComp.agreedCount).toBe(1);
    expect(mpComp.derivedSource).toContain('#t -> #d1 agree "comp"');

    const mpCompJoint = runAgree('[TP [T#t{uPers: _, uNum: _} aux] [vP [DP#d1{iPers: 1} me] [DP#d2{iPers: 3, iNum: PL} them]]]', {
      ...defaultAgreeSettings,
      direction: 'downward',
      multiProbeBehavior: 'composite',
      locality: 'none',
      caseDiscrimination: 'none',
    });
    expect(mpCompJoint.derivedSource).toContain('#t -> #d2 agree "comp"');

    const mpStop = runAgree('[TP [T#t{uGen: _, uNum: _} aux] [vP [DP#d2{iNum: PL} them]]]', {
      ...defaultAgreeSettings,
      direction: 'downward',
      multiProbeBehavior: 'ordered-stop',
      locality: 'none',
      caseDiscrimination: 'none',
      failureOutcome: 'default',
    });
    expect(mpStop.agreedCount).toBe(0);
    expect(mpStop.status).toBe('defaulted');

    const mpPmc = runAgree('[TP [T#t{uPers: _, uNum: _} aux] [vP [DP#d1{iφ: 1SG} me] [DP#d2{iφ: 3PL} them]]]', {
      ...defaultAgreeSettings,
      direction: 'downward',
      multiProbeBehavior: 'ordered-pmc',
      locality: 'none',
      caseDiscrimination: 'none',
    });
    expect(mpPmc.agreedCount).toBe(2);
    expect(mpPmc.derivedSource).toContain('#t -> #d1 agree');
    expect(mpPmc.derivedSource).toContain('#t -> #d2 agree');

    // 10. probeModel: single vs multiple vs interaction-satisfaction vs articulated
    const pmSrc = '[vP [v#v{uφ: _} saw] [DP#io{iφ: 3SG} him] [DP#do{iφ: 1SG} me]]';
    expect(runAgree(pmSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'single', caseDiscrimination: 'none' }).agreedCount).toBe(1);
    expect(runAgree(pmSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', caseDiscrimination: 'none' }).agreedCount).toBe(2);
    expect(runAgree('[vP [v#v{uφ: _ INT:φ SAT:PART} saw] [DP#io{iφ: 3SG} him] [DP#do{iφ: 1SG} me]]', deal2024).agreedCount).toBe(2);
    expect(runAgree(pmSrc, coonKeine2021).status).toBe('crashed');

    // 11. multipleConstraints: unrestricted vs contiguous-matched
    const binPcc = '[vP [v#v{uφ: _} saw] [DP#io{-PART, -AUTH, -PL} him] [DP#do{+PART, +AUTH, -PL} me]]';
    expect(runAgree(binPcc, { ...nevins2011, multipleConstraints: 'unrestricted' }).status).toBe('convergent');
    expect(runAgree(binPcc, { ...nevins2011, multipleConstraints: 'contiguous-matched' }).status).toBe('crashed');

    // 12. Per-probe SAT (comma/+-separated; empty SAT = insatiable)
    const satPart = '[vP [v#v{uφ: _ INT:φ SAT:PART} saw] [DP#d2{iφ: 2SG} you] [DP#d1{iφ: 1SG} me]]';
    const satSpkr = '[vP [v#v{uφ: _ INT:φ SAT:SPKR} saw] [DP#d2{iφ: 2SG} you] [DP#d1{iφ: 1SG} me]]';
    const satMulti = '[vP [v#v{uφ: _ INT:φ SAT:SPKR+PL} saw] [DP#d2{iφ: 2SG} you] [DP#d1{iφ: 3PL} them] [DP#d3{iφ: 1SG} me]]';
    const satEmpty = '[vP [v#v{uφ: _ INT:φ} saw] [DP#d1{iφ: 1SG} me] [DP#d3{iφ: 3PL} them]]';
    expect(runAgree(satPart, deal2024).agreedCount).toBe(1);
    expect(runAgree(satSpkr, deal2024).agreedCount).toBe(2);
    expect(runAgree(satMulti, deal2024).agreedCount).toBe(2);
    expect(runAgree(satEmpty, deal2024).agreedCount).toBe(2);

    // 13. featureGluttony & per-probe RES:* (separate default | cumulative | marked)
    const mgSrc = '[vP [v#v{uφ: _} saw] [DP#d1{iφ: 3PL} them] [DP#d2{iφ: 1SG} me]]';
    expect(runAgree(mgSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple' }).derivedSource).toContain('3PL + 1SG');
    expect(runAgree(mgSrc, { ...defaultAgreeSettings, direction: 'downward', probeModel: 'multiple', featureGluttony: true }).status).toBe('crashed');
    expect(
      runAgree('[vP [v#v{uφ: _ RES:cumulative} saw] [DP#d1{iφ: 3PL} them] [DP#d2{iφ: 1SG} me]]', {
        ...defaultAgreeSettings,
        direction: 'downward',
        probeModel: 'multiple',
      }).derivedSource,
    ).toContain('1PL');
    expect(
      runAgree('[vP [v#v{uφ: _ RES:marked} saw] [DP#d1{iφ: 3PL} them] [DP#d2{iφ: 1SG} me]]', {
        ...defaultAgreeSettings,
        direction: 'downward',
        probeModel: 'multiple',
      }).derivedSource,
    ).toContain('1SG');

    // 13b. dynamicInteraction: built-in + custom tokens + always-on target ↑
    expect(parseDynamicInteraction('')).toEqual([]);
    expect(parseDynamicInteraction('ANIM,part,target-marked')).toEqual(['anim', 'part']);
    expect(formatDynamicInteraction(['pl', 'spkr', 'part', 'ANIM'])).toBe('part,spkr,pl,anim');
    expect(toggleDynamicInteraction('part', 'spkr')).toBe('part,spkr');
    expect(addDynamicInteraction('part', 'ANIM')).toBe('part,anim');
    expect(normalizeAgreeSettings({ dynamicInteraction: false as unknown as AgreeSettings['dynamicInteraction'] }).dynamicInteraction).toBe('');
    expect(normalizeAgreeSettings({ dynamicInteraction: true as unknown as AgreeSettings['dynamicInteraction'] }).dynamicInteraction).toBe('part');
    expect(normalizeAgreeSettings({ dynamicInteraction: 'off' }).dynamicInteraction).toBe('');
    expect(normalizeAgreeSettings({ dynamicInteraction: 'part-spkr' }).dynamicInteraction).toBe('part,spkr');

    const weakSrc = '[vP [v#v{uφ: _ INT:φ} gave] [DP#do{iφ: 1SG} me] [DP#io{iφ: 3SG} him]]';
    expect(runAgree(weakSrc, { ...deal2024, dynamicInteraction: '' }).agreedCount).toBe(2);
    expect(runAgree(weakSrc, { ...deal2024, dynamicInteraction: 'part' }).agreedCount).toBe(1);
    expect(runAgree(weakSrc, { ...deal2024, dynamicInteraction: 'spkr' }).agreedCount).toBe(1);

    // Custom dynamic interaction token (e.g. ANIM) narrows INT dynamically
    const animSrc = '[vP [v#v{uφ: _ INT:φ} gave] [DP#do{iφ: 3SG, ANIM} her] [DP#io{iφ: 3SG} book]]';
    expect(runAgree(animSrc, { ...deal2024, dynamicInteraction: 'anim' }).agreedCount).toBe(1);

    // Always-on target-side ↑ marker works even when global dynamicInteraction is empty!
    const tmUnmarked = '[vP [v#v{uφ: _ INT:φ} gave] [DP#do{φ, PART, SPKR} me] [DP#io{φ} him]]';
    const tmMarked = '[vP [v#v{uφ: _ INT:φ} gave] [DP#do{φ, PART↑, SPKR} me] [DP#io{φ} him]]';
    expect(runAgree(tmUnmarked, { ...deal2024, dynamicInteraction: '' }).agreedCount).toBe(2);
    expect(runAgree(tmMarked, { ...deal2024, dynamicInteraction: '' }).agreedCount).toBe(1);

    // 13c. Hammerly (2024): some-is-enough vs all-or-nothing, inline disjunctive ∨, and Best Match
    const ham33 = '[ApplP [DP#io{φ} him] [Appl\' [Appl#appl{uφ∧PART: _} ∅] [VP [V gave] [DP#do{φ} it]]]]';
    const ham31 = '[ApplP [DP#io{φ} him] [Appl\' [Appl#appl{uφ∧PART: _} ∅] [VP [V gave] [DP#do{φ, PART, SPKR} me]]]]';
    const hamCfg: Partial<AgreeSettings> = {
      ...defaultAgreeSettings,
      direction: 'cyclic',
      probeModel: 'articulated',
      caseDiscrimination: 'none',
      locality: 'none',
    };
    expect(runAgree(ham33, { ...hamCfg, articulatedDeactivation: 'some-is-enough' }).agreedCount).toBe(1);
    expect(runAgree(ham33, { ...hamCfg, articulatedDeactivation: 'all-or-nothing' }).agreedCount).toBe(2);
    expect(runAgree(ham31, { ...hamCfg, articulatedDeactivation: 'all-or-nothing' }).agreedCount).toBe(1);
    const ham33DeactAll = '[ApplP [DP#io{φ} him] [Appl\' [Appl#appl{uφ∧PART: _ DEACT:all} ∅] [VP [V gave] [DP#do{φ} it]]]]';
    const ham33DeactSome = '[ApplP [DP#io{φ} him] [Appl\' [Appl#appl{uφ∧PART: _ DEACT:some} ∅] [VP [V gave] [DP#do{φ} it]]]]';
    expect(runAgree(ham33DeactAll, { ...hamCfg, articulatedDeactivation: 'some-is-enough' }).agreedCount).toBe(2);
    expect(runAgree(ham33DeactSome, { ...hamCfg, articulatedDeactivation: 'all-or-nothing' }).agreedCount).toBe(1);

    const disjSrc = '[vP [v#v{uPART∨PL: _} saw] [DP#d1{φ} him] [DP#d2{φ, PL} them]]';
    const disjRes = runAgree(disjSrc, { ...hamCfg, direction: 'downward' });
    expect(disjRes.agreedCount).toBe(1);
    expect(disjRes.derivedSource).toContain('#v -> #d2 agree');
    expect(disjRes.derivedSource).not.toContain('#v -> #d1 agree');

    const bestMatchSrc = '[TP [T#t{uPART∨PL: _} aux] [vP [DP#spec1{iφ: 3PL} [D them]] [v\' [DP#spec2{iφ: 2PL} [D you-all]] [v\' [v see] [VP [V go]]]]]]';
    const bmBfs = runAgree(bestMatchSrc, { ...hamCfg, direction: 'downward', searchOrder: 'bfs', equidistantSpecs: 'strict' });
    expect(bmBfs.derivedSource).toContain('#t -> #spec1 agree');
    const bmEq = runAgree(bestMatchSrc, { ...hamCfg, direction: 'downward', searchOrder: 'bfs', equidistantSpecs: 'best-match' });
    expect(bmEq.agreedCount).toBe(1);
    expect(bmEq.derivedSource).toContain('#t -> #spec2 agree');
    expect(bmEq.steps[0].detail).toContain('Best Match (Hammerly 2024)');

    // Plain privative ADDR feature resolves to 2nd person
    const addrRes = runAgree('[TP [T#t{uφ: _} do] [DP#dp{φ, PART, ADDR} you]]', { ...defaultAgreeSettings, caseDiscrimination: 'none' });
    expect(addrRes.derivedSource).toContain('uφ: 2');

    // 14. valuationMechanism: copy vs sharing (transitive propagation!) vs form-copy (unvalued + valued)
    const shSrc = '[TP [T#t{uφ: _} will] [DP#dp{iφ: 3SG} she]]';
    expect(runAgree(shSrc, { ...defaultAgreeSettings, valuationMechanism: 'copy' }).derivedSource).not.toContain('[1]');
    expect(runAgree(shSrc, { ...defaultAgreeSettings, valuationMechanism: 'sharing' }).derivedSource).toContain('[1]');
    const shTransSrc = '[CP [DP#dp{iφ: 3PL} they] [TP [T#t{iφ: _} will] [vP [v#v{uφ⊣TP: _} ∅] [VP [V go]]]]]';
    const shTransCopy = runAgree(shTransSrc, { ...defaultAgreeSettings, direction: 'upward', valuationMechanism: 'copy', locality: 'horizons', horizonCategory: 'CP', failureOutcome: 'crash' });
    expect(shTransCopy.status).toBe('crashed');
    const shTransShare = runAgree(shTransSrc, { ...defaultAgreeSettings, direction: 'upward', valuationMechanism: 'sharing', locality: 'horizons', horizonCategory: 'CP', failureOutcome: 'crash' });
    expect(shTransShare.status).toBe('convergent');
    expect(shTransShare.derivedSource).toContain('T#t{iφ: 3PL[1]}');
    expect(shTransShare.derivedSource).toContain('v#v{uφ⊣TP: 3PL[1]}');
    expect(shTransShare.derivedSource).toContain('DP#dp{iφ: 3PL[1]}');

    const fcUnval = runAgree('[TP [T#t{uφ: _} will] [vP [DP#subj{iφ: 3PL} the students] [v\' [v sleep]]]]', {
      ...defaultAgreeSettings,
      valuationMechanism: 'form-copy',
      direction: 'downward',
      caseDiscrimination: 'none',
    });
    expect(fcUnval.status).toBe('convergent');
    expect(fcUnval.agreedCount).toBe(1);
    expect(fcUnval.derivedSource).toContain('3PL[1]');
    expect(fcUnval.derivedSource).toContain('#subj -> #t plain');
    expect(fcUnval.derivedSource).not.toContain('"FC"');
    expect(fcUnval.derivedSource).not.toContain('agree');
    const parsedFcUnval = parse(fcUnval.derivedSource);
    expect(parsedFcUnval.ok).toBe(true);
    if (parsedFcUnval.ok) {
      const builtFc = buildTree(parsedFcUnval.doc);
      expect(builtFc?.nodes.some((n) => n.struck)).toBe(false);
    }

    const fcMatch = runAgree('[TP [T#t{φ: 3SG} does] [vP [DP#subj{φ: 3SG} he] [v\' [v run]]]]', {
      ...defaultAgreeSettings,
      valuationMechanism: 'form-copy',
      direction: 'downward',
      caseDiscrimination: 'none',
    });
    expect(fcMatch.status).toBe('convergent');
    expect(fcMatch.agreedCount).toBe(1);
    expect(fcMatch.derivedSource).toContain('[1]');
    expect(fcMatch.derivedSource).toContain('#subj -> #t plain');
    expect(fcMatch.derivedSource).not.toContain('"FC"');

    const fcMismatch = runAgree('[TP [T#t{φ: 3SG} does] [vP [DP#subj{φ: 3PL} they] [v\' [v run]]]]', {
      ...defaultAgreeSettings,
      valuationMechanism: 'form-copy',
      direction: 'downward',
      caseDiscrimination: 'none',
      failureOutcome: 'crash',
    });
    expect(fcMismatch.status).toBe('crashed');
    expect(fcMismatch.derivedSource).toContain('*FI');

    const fcDefGoal = runAgree('[vP [v#v{uφ: _} ∅] [VP [V surpris] [φP [φ#cl{iφ: 3PL.F} les]]]]', {
      ...defaultAgreeSettings,
      valuationMechanism: 'form-copy',
      direction: 'downward',
      defectiveGoals: 'incorporate',
      caseDiscrimination: 'none',
    });
    expect(fcDefGoal.status).toBe('convergent');
    expect(fcDefGoal.agreedCount).toBe(1);
    expect(fcDefGoal.derivedSource).toContain(';to=v');
    expect(fcDefGoal.derivedSource).not.toContain('#cl -> #v plain');

    // 14b. defectiveGoals: off vs incorporate (Roberts 2010 / den Dikken & Dékány 2021)
    const defGoalSrc = '[vP [v#v{uφ: _, EPP} ∅] [VP [V surpris] [φP [φ#cl{iφ: 3PL.F} les]]]]';
    const defOff = runAgree(defGoalSrc, { ...defaultAgreeSettings, direction: 'downward', defectiveGoals: 'off', caseDiscrimination: 'none' });
    expect(defOff.derivedSource).not.toContain(';to=v');
    const defInc = runAgree(defGoalSrc, { ...defaultAgreeSettings, direction: 'downward', defectiveGoals: 'incorporate', caseDiscrimination: 'none' });
    expect(defInc.status).toBe('convergent');
    expect(defInc.derivedSource).toContain(';to=v');
    expect(defInc.derivedSource).not.toContain('#cl/2');
    const parsedInc = parse(defInc.derivedSource);
    expect(parsedInc.ok).toBe(true);
    if (parsedInc.ok) {
      const builtInc = buildTree(parsedInc.doc);
      expect(builtInc).not.toBeNull();
      expect(builtInc!.nodes.some((n) => n.label.some((r) => r.text.includes('φ+v'))) || defInc.derivedSource.includes(';to=v')).toBe(true);
    }

    // 15. caseAssignment: 4-case matrix (NOM/ABS, ACC, ERG, DAT)
    const caSrc = '[TP [T#t{uφ: _} will] [DP#dp{iφ: 3SG, uCase: _} she]]';
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'nom-agree' }).derivedSource).toContain('Case: NOM');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'acc-v' }).derivedSource).not.toContain('Case: NOM');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: '' }).derivedSource).not.toContain('Case: NOM');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'nom-default', personLicensing: 'case-filter' }).status).toBe('convergent');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, caseAssignment: 'nom-default,erg-dep' }).derivedSource).toContain('Case: ABS');
    const vAccSrc = '[vP [v#v{uφ: _} saw] [DP#obj{iφ: 1SG, uCase: _} me]]';
    expect(runAgree(vAccSrc, { ...defaultAgreeSettings, caseAssignment: 'acc-v', locality: 'none' }).derivedSource).toContain('Case: ACC');
    expect(runAgree(vAccSrc, { ...defaultAgreeSettings, caseAssignment: 'nom-agree', locality: 'none' }).derivedSource).not.toContain('Case: ACC');
    // Structural Agree: v → ERG (only via Agree with Spec,vP) and Appl → DAT (only via Agree)
    const ergAgreeSrc = '[vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v#v{uφ: _} slept]]]';
    const ergAgreeRes = runAgree(ergAgreeSrc, { ...defaultAgreeSettings, direction: 'cyclic', caseAssignment: 'erg-v', locality: 'none' });
    expect(ergAgreeRes.derivedSource).toContain('DP#ea{iφ: 3SG, uCase: ERG}');
    const ergCompSrc = '[vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v#v{uφ: _} saw] [DP#obj{iφ: 1SG, uCase: _} me]]]';
    const ergCompRes = runAgree(ergCompSrc, { ...defaultAgreeSettings, direction: 'downward', caseAssignment: 'erg-v', locality: 'none' });
    expect(ergCompRes.derivedSource).not.toContain('DP#obj{iφ: 1SG, uCase: ERG}');
    const ergNoProbeSrc = '[vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v#v slept]]]';
    expect(runAgree(ergNoProbeSrc, { ...defaultAgreeSettings, direction: 'cyclic', caseAssignment: 'erg-v', locality: 'none' }).derivedSource).not.toContain('ERG');
    const applAgreeSrc = '[ApplP [DP#io{iφ: 3SG, uCase: _} Mary] [Appl\' [Appl#a{uφ: _} ∅] [VP [V gave] [DP#do{iφ: 3SG, uCase: _} book]]]]';
    expect(runAgree(applAgreeSrc, { ...defaultAgreeSettings, direction: 'upward', caseAssignment: 'dat-appl', locality: 'none' }).derivedSource).toContain('DP#io{iφ: 3SG, uCase: DAT}');
    const applNoProbeSrc = '[ApplP [DP#io{iφ: 3SG, uCase: _} Mary] [Appl\' [Appl#a ∅] [VP [V gave] [DP#do{iφ: 3SG, uCase: _} book]]]]';
    expect(runAgree(applNoProbeSrc, { ...defaultAgreeSettings, direction: 'upward', caseAssignment: 'dat-appl', locality: 'none' }).derivedSource).not.toContain('DAT');
    const hybSrc = '[TP [T#t{uφ: _} PST] [vP [DP#subj{iφ: 3SG, uCase: _} she] [v\' [v saw] [DP#obj{iφ: 1SG, uCase: _} me]]]]';
    const hybRes = runAgree(hybSrc, {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'nom-agree,acc-dep',
      caseDiscrimination: 'none',
      locality: 'none',
    });
    expect(hybRes.derivedSource).toContain('uCase: NOM');
    expect(hybRes.derivedSource).toContain('uCase: ACC');
    // Poole (2024) §5 Sakha ditransitive: shifted DO → NOM–DAT–ACC; unshifted DO → NOM–DAT–NOM
    const sakhaShifted = `[TP [T#t{uφ: _} PST]
      [vP [DP#ea{iφ: 1SG, uCase: _} Min]
          [v' [DP#do{iφ: 3SG, uCase: _} kinige]
              [v' [v ∅]
                  [VP [DP#io{iφ: 3SG, uCase: _} Masha]
                      [V' [V#v{uφ: _} bier]
                          #do]]]]]]`;
    const sakhaShiftedRes = runAgree(sakhaShifted, {
      ...defaultAgreeSettings,
      direction: 'cyclic',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'nom-default,acc-dep,dat-dep',
      caseDiscrimination: 'unmarked-only',
      locality: 'pic1',
      phaseHeads: 'C,v',
      agreeMoveTiming: 'all-copies',
    });
    expect(sakhaShiftedRes.derivedSource).toContain('DP#ea{iφ: 1SG, uCase: NOM}');
    expect(sakhaShiftedRes.derivedSource).toContain('DP#io{iφ: 3SG, uCase: DAT}');
    expect(sakhaShiftedRes.derivedSource).toContain('DP#do{iφ: 3SG, uCase: ACC}');
    const sakhaUnshifted = `[TP [T#t{uφ: _} PST]
      [vP [DP#ea{iφ: 1SG, uCase: _} Min]
          [v' [v ∅]
              [VP [DP#io{iφ: 3SG, uCase: _} Masha]
                  [V' [V#v{uφ: _} bier]
                      [DP#do{iφ: 3SG, uCase: _} kinige]]]]]]`;
    const sakhaUnshiftedRes = runAgree(sakhaUnshifted, {
      ...defaultAgreeSettings,
      direction: 'cyclic',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'nom-default,acc-dep,dat-dep',
      caseDiscrimination: 'unmarked-only',
      locality: 'pic1',
      phaseHeads: 'C,v',
    });
    expect(sakhaUnshiftedRes.derivedSource).toContain('DP#ea{iφ: 1SG, uCase: NOM}');
    expect(sakhaUnshiftedRes.derivedSource).toContain('DP#io{iφ: 3SG, uCase: DAT}');
    expect(sakhaUnshiftedRes.derivedSource).toContain('DP#do{iφ: 3SG, uCase: NOM}');

    // 16. checkedMarking: strike-uninterpretable vs keep-plain
    expect(runAgree(caSrc, { ...defaultAgreeSettings, checkedMarking: 'strike-uninterpretable' }).derivedSource).toContain('~~uφ: 3SG~~');
    expect(runAgree(caSrc, { ...defaultAgreeSettings, checkedMarking: 'keep-plain' }).derivedSource).not.toContain('~~uφ: 3SG~~');

    // 17. searchOrder (bfs vs dfs) independent of equidistantSpecs (strict vs equidistant vs best-match)
    const bfsDfsSrc = '[TP [T#t{uφ: _} aux] [XP [YP [DP#deep{iφ: 1SG} me]] [DP#shal{iφ: 3PL} them]]]';
    expect(runAgree(bfsDfsSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'bfs', locality: 'none' }).derivedSource).toContain('3PL');
    expect(runAgree(bfsDfsSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'dfs', locality: 'none' }).derivedSource).toContain('1SG');

    const eqSrc = '[TP [T#t{uφ: _} aux] [vP [DP#spec1{iφ: 3SG, Case: DAT} [D him]] [v\' [DP#spec2{iφ: 3PL, uCase: _} [D they]] [v\' [v see] [VP [V go]]]]]]';
    expect(runAgree(eqSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'bfs', equidistantSpecs: 'strict', intervention: 'defective', caseDiscrimination: 'unmarked-only', locality: 'none' }).status).toBe('defaulted');
    expect(runAgree(eqSrc, { ...defaultAgreeSettings, direction: 'downward', searchOrder: 'bfs', equidistantSpecs: 'equidistant', intervention: 'defective', caseDiscrimination: 'unmarked-only', locality: 'none' }).status).toBe('convergent');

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
    const intSrc = '[TP [T#t{uNum: _} aux] [vP [DP#dat{iPers: 3, Case: DAT} mér] [DP#nom{iNum: PL, uCase: _} hestarnir]]]';
    expect(runAgree(intSrc, { ...defaultAgreeSettings, intervention: 'defective', failureOutcome: 'crash', locality: 'none' }).status).toBe('crashed');
    expect(runAgree(intSrc, { ...defaultAgreeSettings, intervention: 'relativized', failureOutcome: 'crash', locality: 'none' }).status).toBe('convergent');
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
    expect(runAgree(conjSrc, { ...marusic2015, conjunctionAgree: 'highest', conjunctionConsistency: true }).derivedSource).toContain('PL.M');
    expect(runAgree(conjSrc, { ...marusic2015, conjunctionAgree: 'closest', conjunctionConsistency: false }).derivedSource).toContain('PL.M');
    // Pre-verbal &P where highest conjunct ≠ closest conjunct to T
    const preConj = '[TP [&P#amp [DP#c1{iφ: 3SG.F} cow] [&\' [& and] [DP#c2{iφ: 3SG.M} bull]]] [T\' [T#t{uφ: _} are]]]';
    expect(runAgree(preConj, { ...marusic2015, direction: 'upward', upwardTrigger: 'valuation-reverse', conjunctionAgree: 'highest', conjunctionConsistency: false }).derivedSource).toContain('PL.F');
    expect(runAgree(preConj, { ...marusic2015, direction: 'upward', upwardTrigger: 'valuation-reverse', conjunctionAgree: 'closest', conjunctionConsistency: false }).derivedSource).toContain('PL.M');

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

  test('Dependent Case as Agree: Clem & Deal (2024) transitive flagging and Poole (2024) probe stack + PMC', () => {
    // Clem & Deal (2024) Shawi global ergative split: cyclic v[INT:φ SAT:SPKR] + dynamicInteraction
    const shawiCfg: Partial<AgreeSettings> = {
      ...defaultAgreeSettings,
      direction: 'cyclic',
      cyclicExpansion: 'head-projection',
      probeModel: 'interaction-satisfaction',
      dynamicInteraction: 'part',
      caseAssignment: 'dependent-transitive',
      caseDiscrimination: 'unmarked-only',
      locality: 'none',
    };
    const shawi12 = '[vP [DP#s{iφ: 1SG, uCase: _} ka] [v\' [v#v{uφ: _ INT:φ SAT:SPKR} ∅] [VP [V pera] [DP#o{iφ: 2SG, uCase: _} nken]]]]';
    const r12 = runAgree(shawi12, shawiCfg);
    expect(r12.status).toBe('convergent');
    expect(r12.agreedCount).toBe(2);
    expect(r12.derivedSource).toContain('Case: ERG');
    expect(r12.derivedSource).toContain('1SG');
    expect(r12.derivedSource).toContain('2SG');

    const shawi21 = '[vP [DP#s{iφ: 2SG, uCase: _} kema] [v\' [v#v{uφ: _ INT:φ SAT:SPKR} ∅] [VP [V nuwi] [DP#o{iφ: 1SG, uCase: _} ku]]]]';
    const r21 = runAgree(shawi21, shawiCfg);
    expect(r21.agreedCount).toBe(1);
    expect(r21.derivedSource).not.toContain('ERG');

    const shawi32 = '[vP [DP#s{iφ: 3SG, uCase: _} Pitru] [v\' [v#v{uφ: _ INT:φ SAT:SPKR} ∅] [VP [V nate] [DP#o{iφ: 2SG, uCase: _} nken]]]]';
    const r32 = runAgree(shawi32, shawiCfg);
    expect(r32.agreedCount).toBe(1);
    expect(r32.derivedSource).not.toContain('ERG');

    // Poole (2024) ordered probe stack + PMC (even with probeModel: 'single'!)
    const pooleLow = '[TP [T#t{uφ: _} will] [vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v ∅] [VP [V see] [DP#ia{iφ: 3PL, uCase: _} them]]]]]';
    const rLow = runAgree(pooleLow, {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'acc-dep',
      locality: 'none',
    });
    expect(rLow.status).toBe('convergent');
    expect(rLow.agreedCount).toBe(2);
    expect(rLow.derivedSource).toContain('uCase: ACC');
    expect(rLow.derivedSource).toContain('agree "dep"');

    // Explicit two-probe head with Ordered + PMC assigns NOM to G1 and ACC to G2 (no 3rd probe)
    const pooleExplicit = '[TP [T#t{uφ: _, uφ: _} will] [vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v ∅] [VP [V see] [DP#ia{iφ: 3PL, uCase: _} them]]]]]';
    const rExplicit = runAgree(pooleExplicit, {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'nom-agree,acc-dep',
      locality: 'none',
    });
    expect(rExplicit.agreedCount).toBe(2);
    expect(rExplicit.derivedSource).toContain('DP#ea{iφ: 3SG, uCase: NOM}');
    expect(rExplicit.derivedSource).toContain('DP#ia{iφ: 3PL, uCase: ACC}');

    const pooleIntrans = '[TP [T#t{uφ: _} will] [vP [DP#ea{iφ: 3SG, uCase: _} she] [V sleep]]]';
    const rIntrans = runAgree(pooleIntrans, {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'acc-dep',
      locality: 'none',
    });
    expect(rIntrans.status).toBe('convergent');
    expect(rIntrans.agreedCount).toBe(1);
    expect(rIntrans.derivedSource).not.toContain('ACC');

    const pooleHigh = '[vP [DP#ea{iφ: 3SG, uCase: _} she] [v\' [v#v{uφ: _} ∅] [VP [V see] [DP#ia{iφ: 3PL, uCase: _} them]]]]';
    const rHigh = runAgree(pooleHigh, {
      ...defaultAgreeSettings,
      direction: 'cyclic',
      probeModel: 'single',
      multiProbeBehavior: 'ordered-pmc',
      caseAssignment: 'erg-dep',
      locality: 'none',
    });
    expect(rHigh.status).toBe('convergent');
    expect(rHigh.agreedCount).toBe(2);
    expect(rHigh.derivedSource).toContain('uCase: ERG');

    // Pure head-based (non-configurational): v assigns ERG to its 2nd goal even when both goals are below v (Poole 2024 fn. 6)
    const bothBelowV = '[vP [v#v{uφ: _} ∅] [VP [DP#g1{iφ: 3SG, uCase: _} Mary] [V\' [V show] [DP#g2{iφ: 3PL, uCase: _} them]]]]';
    const rBelowV = runAgree(bothBelowV, {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'multiple',
      caseAssignment: 'erg-dep',
      locality: 'none',
    });
    expect(rBelowV.derivedSource).toContain('DP#g2{iφ: 3PL, uCase: ERG}');
    expect(rBelowV.derivedSource).not.toContain('DP#g1{iφ: 3SG, uCase: ERG}');
  });

  test('EPP movement raises agreed goal to Spec,HP and keeps Agree arrow on the lower copy', () => {
    const src = '[TP [T#t{uφ: _, EPP} will] [vP [DP#subj{iφ: 3PL, uCase: _} the students] [v\' [v sleep]]]]';
    const res = runAgree(src, chomsky2001);
    expect(res.status).toBe('convergent');
    expect(res.agreedCount).toBe(1);
    expect(res.derivedSource).toContain('~~EPP~~');
    expect(res.derivedSource).toContain('#t -> #subj/2 agree');
    expect(res.derivedSource).toContain("#subj");
    const parsed = parse(res.derivedSource);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const built = buildTree(parsed.doc);
      expect(built).not.toBeNull();
      const moveArrows = built!.arrows.filter((a) => a.chain);
      const agreeArrows = built!.arrows.filter((a) => a.agree);
      expect(moveArrows.length).toBe(1);
      expect(moveArrows[0].chain?.from).toBe(2);
      expect(moveArrows[0].chain?.to).toBe(1);
      expect(agreeArrows.length).toBe(1);
      expect(agreeArrows[0].to.chainRef?.occ).toBe(2);
    }

    // Does NOT move when Agree fails (Icelandic defective intervention + EPP)
    const iceEpp = '[TP [T#t{uφ: _, EPP} virðast] [vP [DP#dat{iφ: 3SG, Case: DAT} mér] [v\' [v seem] [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]';
    const iceRes = runAgree(iceEpp, { ...defaultAgreeSettings, intervention: 'defective', failureOutcome: 'default' });
    expect(iceRes.status).toBe('defaulted');
    expect(iceRes.derivedSource).not.toContain('#dat/2');
    expect(iceRes.derivedSource).not.toContain("#t'");

    // Does NOT re-move a chain that already has an occurrence in Spec,HP
    const alreadyRaised = '[TP [DP#s{iφ: 3PL} students] [T\' [T#t{uφ: _, EPP} will] [vP #s [v\' [v sleep]]]]]';
    const raisedRes = runAgree(alreadyRaised, chomsky2001);
    expect(raisedRes.status).toBe('convergent');
    expect(raisedRes.derivedSource).not.toContain('#s/3');
    expect(raisedRes.derivedSource.match(/#s\b/g)?.length).toBeGreaterThanOrEqual(2);
  });

  test('all 7 built-in grouped Agree examples load cleanly with per-pair inputs, groups, reports, and no overlaps', () => {
    const ex = (id: string) => examples.find((e) => e.id === id)!;
    expect(examples.find((e) => e.id === 'agree-conjunction')).toBeUndefined();

    const checkNoOverlap = () => {
      const list = trees.value;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        const sa = sheetSize(a.id);
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          const sb = sheetSize(b.id);
          const overlapX = a.x < b.x + sb.w && a.x + sa.w > b.x;
          const overlapY = a.y < b.y + sb.h && a.y + sa.h > b.y;
          expect(overlapX && overlapY).toBe(false);
        }
      }
      const gBounds = treeGroupBounds();
      for (let i = 0; i < gBounds.length; i++) {
        const a = gBounds[i];
        for (let j = i + 1; j < gBounds.length; j++) {
          const b = gBounds[j];
          const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
          const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
          expect(overlapX && overlapY).toBe(false);
        }
      }
    };

    const checkBinaryAll = (src: string) => {
      const p = parse(src);
      expect(p.ok).toBe(true);
      if (p.ok && p.doc.root) {
        const walk = (node: typeof p.doc.root) => {
          expect(node.children.length).toBeLessThanOrEqual(2);
          for (const ch of node.children) if (ch.kind === 'node') walk(ch);
        };
        walk(p.doc.root);
      }
    };

    const checkPairsInvariant = (expectedPairs: number) => {
      expect(trees.value.length).toBe(expectedPairs * 2);
      expect(treeGroups.value.length).toBe(expectedPairs);
      for (let i = 0; i < expectedPairs; i++) {
        const inp = trees.value[i * 2];
        const der = trees.value[i * 2 + 1];
        expect(inp.agreeReport).toBeUndefined();
        expect(der.agreeFrom?.sourceId).toBe(inp.id);
        expect(der.agreeReport).toBeDefined();
        expect(agreeOwner(der).id).toBe(inp.id);
        expect(treeGroups.value[i].members).toEqual([inp.id, der.id]);
      }
      checkNoOverlap();
    };

    // 1. English T-DP, Case & EPP (1 group = 2 sheets)
    loadExample(ex('agree-english'));
    checkPairsInvariant(1);
    expect(sources.value[trees.value[0].srcId]).toContain('uφ: _');
    expect(sources.value[trees.value[1].srcId]).toContain('#t -> #subj/2 agree');
    expect(sources.value[trees.value[1].srcId]).toContain('~~uφ: 3PL~~');
    expect(sources.value[trees.value[1].srcId]).toContain('~~uCase: NOM~~');
    expect(trees.value[1].agreeReport?.status).toBe('convergent');

    // 2. Icelandic Dative Intervention (3 groups = 6 sheets: Chomsky, Preminger, Bobaljik)
    loadExample(ex('agree-icelandic'));
    checkPairsInvariant(3);
    expect(effectiveAgreeSettings(trees.value[0]).failureOutcome).toBe('crash');
    expect(trees.value[1].agreeReport?.status).toBe('crashed');
    expect(sources.value[trees.value[1].srcId]).toContain('*crash');
    expect(effectiveAgreeSettings(trees.value[2]).failureOutcome).toBe('default');
    expect(trees.value[3].agreeReport?.status).toBe('defaulted');
    expect(sources.value[trees.value[3].srcId]).toContain('uφ: 3SG');
    expect(effectiveAgreeSettings(trees.value[4]).locus).toBe('postsyntactic');
    expect(trees.value[5].agreeReport?.status).toBe('convergent');
    expect(sources.value[trees.value[5].srcId]).toContain('#t -> #nom agree');
    expect(sources.value[trees.value[5].srcId]).toContain('uφ: 3PL');

    // 3. PCC (5 strictly binary groups = 10 sheets)
    const pccEx = ex('agree-pcc');
    loadExample(pccEx);
    checkPairsInvariant(5);
    for (const pair of pccEx.agree!.pairs!) checkBinaryAll(pair.src);
    expect(sources.value[trees.value[1].srcId]).toContain('#appl -> #do agree');
    expect(sources.value[trees.value[1].srcId]).not.toContain('#appl -> #io agree');
    expect(sources.value[trees.value[3].srcId]).toContain('#appl -> #do agree');
    expect(sources.value[trees.value[3].srcId]).toContain('#appl -> #io agree');
    expect(sources.value[trees.value[3].srcId]).toContain('uφ: 3SG + 1SG');
    expect(sources.value[trees.value[5].srcId]).toContain('#v -> #io agree fail');
    expect(sources.value[trees.value[5].srcId]).toContain('*PLC');
    expect(sources.value[trees.value[7].srcId]).toContain('*PCC');
    expect(sources.value[trees.value[9].srcId]).toContain('*Gluttony');

    // 4. Weak PCC: Deal (2024) dynamic [PART]↑ vs. Hammerly (2024) some-is-enough (4 groups = 8 sheets)
    const dynEx = ex('agree-pcc-dynamic');
    loadExample(dynEx);
    checkPairsInvariant(4);
    for (const pair of dynEx.agree!.pairs!) checkBinaryAll(pair.src);
    // Row 0: Deal (2024) dynamic [PART]↑
    expect(effectiveAgreeSettings(trees.value[0]).dynamicInteraction).toBe('part');
    expect(trees.value[1].agreeReport?.agreedCount).toBe(2);
    expect(trees.value[3].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[1].srcId]).toContain('#appl -> #io agree');
    expect(sources.value[trees.value[3].srcId]).not.toContain('#appl -> #io agree');
    // Row 1: Hammerly (2024) [uφ∧PART∧SPKR∧ADDR] + some-is-enough
    expect(effectiveAgreeSettings(trees.value[4]).probeModel).toBe('articulated');
    expect(effectiveAgreeSettings(trees.value[4]).articulatedDeactivation).toBe('some-is-enough');
    expect(trees.value[5].agreeReport?.agreedCount).toBe(2);
    expect(trees.value[7].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[5].srcId]).toContain('#appl -> #io agree');
    expect(sources.value[trees.value[7].srcId]).not.toContain('#appl -> #io agree');

    // 5. Dependent Case as Agree (4 groups = 8 sheets)
    loadExample(ex('agree-dependent-case'));
    checkPairsInvariant(4);
    expect(sources.value[trees.value[1].srcId]).not.toContain('ERG');
    expect(sources.value[trees.value[3].srcId]).toContain('Case: ERG');
    expect(sources.value[trees.value[5].srcId]).toContain('uCase: NOM');
    expect(sources.value[trees.value[5].srcId]).toContain('uCase: ACC');
    expect(sources.value[trees.value[5].srcId]).toContain('"dep"');
    expect(sources.value[trees.value[7].srcId]).toContain('DP#ea{iφ: 1SG, uCase: NOM}');
    expect(sources.value[trees.value[7].srcId]).toContain('DP#io{iφ: 3SG, uCase: DAT}');
    expect(sources.value[trees.value[7].srcId]).toContain('DP#do{iφ: 3SG, uCase: ACC}');

    // 6. Direction comparison: Chomsky (2001) vs Zeijlstra (2012) (2 groups = 4 sheets)
    loadExample(ex('agree-direction'));
    checkPairsInvariant(2);
    expect(effectiveAgreeSettings(trees.value[0]).direction).toBe('downward');
    expect(effectiveAgreeSettings(trees.value[2]).direction).toBe('upward');
    expect(sources.value[trees.value[1].srcId]).toContain('#t -> #subj/2 agree');
    expect(sources.value[trees.value[1].srcId]).toContain('~~uφ: 3PL~~');
    expect(sources.value[trees.value[3].srcId]).toContain('#t -> #subj/1 agree');
    expect(sources.value[trees.value[3].srcId]).toContain('uφ: 3PL');

    // 7. Agree as Merge & Defective Goals (2 groups = 4 sheets)
    loadExample(ex('agree-merge-defective'));
    checkPairsInvariant(2);
    expect(trees.value[1].agreeReport?.status).toBe('convergent');
    expect(trees.value[1].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[1].srcId]).toContain('3PL[1]');
    expect(sources.value[trees.value[1].srcId]).toContain('#subj -> #t plain');
    expect(sources.value[trees.value[1].srcId]).not.toContain('"FC"');
    expect(effectiveAgreeSettings(trees.value[2]).valuationMechanism).toBe('copy');
    expect(trees.value[3].agreeReport?.status).toBe('convergent');
    expect(trees.value[3].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[3].srcId]).toContain(';to=v');

    // 8. Probe Activation & Zapotec Blocking (Sichel & Toosarvandani 2025) (4 groups = 8 sheets)
    loadExample(ex('agree-probe-activation'));
    checkPairsInvariant(4);
    expect(effectiveAgreeSettings(trees.value[0]).probeModel).toBe('probe-activation');
    expect(trees.value[1].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[1].srcId]).toContain('⊈P');
    expect(trees.value[3].agreeReport?.agreedCount).toBe(2);
    expect(sources.value[trees.value[3].srcId]).not.toContain('⊈P');
    expect(trees.value[5].agreeReport?.agreedCount).toBe(1);
    expect(sources.value[trees.value[5].srcId]).toContain('⊈P');
    expect(trees.value[7].agreeReport?.agreedCount).toBe(2);
    expect(sources.value[trees.value[7].srcId]).toContain('uCase: NOM');
    expect(sources.value[trees.value[7].srcId]).toContain('uCase: ACC');
  });

  test('Probe Activation (Sichel & Toosarvandani 2025) enforces G′ ⊆ P and composes with Dependent Case as Agree & Feature Gluttony', () => {
    const baseCfg: Partial<AgreeSettings> = {
      ...defaultAgreeSettings,
      direction: 'downward',
      probeModel: 'probe-activation',
      caseDiscrimination: 'none',
      locality: 'none',
    };
    // LDB: DP[δ] > Pron[δ, π] blocks; Pron[δ, π] > DP[δ] agrees with both
    const ldbBad = '[TP [T#t{uπ: _} carry] [vP [DP#subj{δ} Juana] [v\' [v ∅] [VP [V carry] [DP#obj{δ, π} it]]]]]';
    const rLdbBad = runAgree(ldbBad, baseCfg);
    expect(rLdbBad.agreedCount).toBe(1);
    expect(rLdbBad.derivedSource).toContain('⊈P');
    const ldbGood = '[TP [T#t{uπ: _} carry] [vP [DP#subj{δ, π} she] [v\' [v ∅] [VP [V carry] [DP#obj{δ} Juana]]]]]';
    const rLdbGood = runAgree(ldbGood, baseCfg);
    expect(rLdbGood.agreedCount).toBe(2);
    expect(rLdbGood.derivedSource).not.toContain('⊈P');

    // GCC: 3.HU > 3.AN agrees; 3.AN > 3.HU blocks
    const gccGood = '[TP [T#t{uπ: _} bite] [vP [DP#subj{δ, π, ANIM, HUM, uCase: _} 3.HU] [v\' [v ∅] [VP [V bite] [DP#obj{δ, π, ANIM, uCase: _} 3.AN]]]]]';
    const gccBad = '[TP [T#t{uπ: _} bite] [vP [DP#subj{δ, π, ANIM, uCase: _} 3.AN] [v\' [v ∅] [VP [V bite] [DP#obj{δ, π, ANIM, HUM, uCase: _} 3.HU]]]]]';
    expect(runAgree(gccGood, baseCfg).agreedCount).toBe(2);
    expect(runAgree(gccBad, baseCfg).derivedSource).toContain('⊈P');

    // Dependent Case as Agree: ACC assigned iff G2 passes G′ ⊆ P
    const dcGood = runAgree(gccGood, { ...baseCfg, caseAssignment: 'nom-agree,acc-dep' });
    expect(dcGood.derivedSource).toContain('DP#subj{δ, π, ANIM, HUM, uCase: NOM}');
    expect(dcGood.derivedSource).toContain('DP#obj{δ, π, ANIM, uCase: ACC}');
    const dcBad = runAgree(gccBad, { ...baseCfg, caseAssignment: 'nom-agree,acc-dep' });
    expect(dcBad.derivedSource).toContain('DP#subj{δ, π, ANIM, uCase: NOM}');
    expect(dcBad.derivedSource).not.toContain('uCase: ACC');

    // Cyclic v + erg-dep: 1SG obj > 3SG subj assigns ERG; 3SG obj > 1SG subj blocks
    const ergOk = '[vP [DP#subj{iφ: 3SG, uCase: _} she] [v\' [v#v{uφ: _} saw] [VP [V saw] [DP#obj{iφ: 1SG, uCase: _} me]]]]';
    const ergBlk = '[vP [DP#subj{iφ: 1SG, uCase: _} me] [v\' [v#v{uφ: _} saw] [VP [V saw] [DP#obj{iφ: 3SG, uCase: _} her]]]]';
    expect(runAgree(ergOk, { ...baseCfg, direction: 'cyclic', caseAssignment: 'erg-dep' }).derivedSource).toContain('DP#subj{iφ: 3SG, uCase: ERG}');
    const rErgBlk = runAgree(ergBlk, { ...baseCfg, direction: 'cyclic', caseAssignment: 'erg-dep' });
    expect(rErgBlk.derivedSource).not.toContain('uCase: ERG');
    expect(rErgBlk.derivedSource).toContain('⊈P');

    // Weak PCC + PLC participant + Feature Gluttony
    const pccBad = '[TP [T#t{uφ: _} aux] [vP [DP#s{iφ: 3SG} him] [v\' [v ∅] [VP [V show] [DP#o{iφ: 1SG} me]]]]]';
    const rPlc = runAgree(pccBad, { ...baseCfg, personLicensing: 'plc-participant' });
    expect(rPlc.status).toBe('crashed');
    expect(rPlc.derivedSource).toContain('*PLC');
    const rGlut = runAgree(gccGood, { ...baseCfg, featureGluttony: true });
    expect(rGlut.status).toBe('crashed');
    expect(rGlut.derivedSource).toContain('*Gluttony');
  });

  test('runAgreeOnTree creates isolated per-tree agreeReport without leaking between copies or onto input', () => {
    const orig = '[TP [T#t{uφ: _} virðast] [vP [DP#dat{iφ: 3SG, Case: DAT} mér] [v\' [v seem] [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]';
    restore({ s: orig });
    const origId = activeId.value;

    const r1 = runAgreeOnTree(origId, undefined, normalizeAgreeSettings({ failureOutcome: 'crash' }));
    const copy1Id = activeId.value;
    const r2 = runAgreeOnTree(origId, undefined, normalizeAgreeSettings({ failureOutcome: 'default', defaultValue: '3SG' }));
    const copy2Id = activeId.value;

    expect(r1?.status).toBe('crashed');
    expect(r2?.status).toBe('defaulted');
    expect(trees.value.find((t) => t.id === origId)?.agreeReport).toBeUndefined();
    expect(trees.value.find((t) => t.id === copy1Id)?.agreeReport?.status).toBe('crashed');
    expect(trees.value.find((t) => t.id === copy2Id)?.agreeReport?.status).toBe('defaulted');
    expect(agreeOwner(copy1Id).id).toBe(origId);
    expect(agreeOwner(copy2Id).id).toBe(origId);
  });
});
