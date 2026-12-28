import { describe, expect, test } from 'vitest';
import { buildTree, defaultBuildOptions } from '../src/core/build';
import * as E from '../src/core/edits';
import { formatFeature, parseFeature } from '../src/core/features';
import { exportForest, exportQtree } from '../src/core/latex';
import { approxMeasure } from '../src/core/measure';
import { parse } from '../src/core/parser';
import { plain } from '../src/core/richtext';
import { buildScene } from '../src/core/scene';
import { serialize } from '../src/core/serialize';
import { defaultStyle } from '../src/core/style';
import * as M from '../src/movement';
import { clearElementOverrides } from '../src/overrides';
import { restore, source, tree } from '../src/state';

function build(src: string, opts = defaultBuildOptions) {
  const r = parse(src);
  if (!r.ok) throw new Error(r.error.message);
  return buildTree(r.doc, opts)!;
}

describe('agreement arrows', () => {
  test('parse, serialize, and build agree arrows without triggering movement', () => {
    const src = '[TP [T#t{uφ: _} will] [vP [DP#dp{iφ: 3SG, uCase: _} the cat] [V#v sleep]]]\n#t -> #dp agree\n#t -> #v agree';
    const r = parse(src);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.doc.arrows).toHaveLength(2);
    expect(r.doc.arrows[0].agree).toBe(true);
    expect(r.doc.arrows[0].plain).toBeUndefined();
    expect(E.arrowLine(r.doc.arrows[0])).toBe('#t -> #dp agree');

    const tr = buildTree(r.doc)!;
    expect(tr.arrows).toHaveLength(2);
    expect(tr.arrows[0].agree).toBe(true);
    // Agreement arrow between two heads (#t -> #v) must NOT trigger head movement
    expect(tr.nodes.some((n) => n.struck)).toBe(false);
    expect(plain(tr.nodes.find((n) => n.id === 'v')!.label)).toBe('V');
    expect(plain(tr.nodes.find((n) => n.id === 't')!.label)).toBe('T');
  });

  test('agreement arrows default to dashed in scene and LaTeX, while allowing overrides', () => {
    const src = '[TP [T#t will] [DP#dp cat]]\n#t -> #dp agree\n#t -> #dp agree solid';
    const tr = build(src);
    const sc = buildScene(tr, defaultStyle, approxMeasure);
    const arrowPrims = sc.prims.filter((p) => p.t === 'path' && p.role === 'arrow');
    expect(arrowPrims).toHaveLength(2);
    // First agree arrow uses default agreeArrowPattern ('dashed')
    expect(arrowPrims[0].t === 'path' && arrowPrims[0].dash).toBeTruthy();
    // Second explicitly sets 'solid'
    expect(arrowPrims[1].t === 'path' && arrowPrims[1].dash).toBeUndefined();

    // Changing style.agreeArrowPattern to 'dotted' affects unoverridden agree arrows only
    const scDotted = buildScene(tr, { ...defaultStyle, agreeArrowPattern: 'dotted' }, approxMeasure);
    const dottedPrims = scDotted.prims.filter((p) => p.t === 'path' && p.role === 'arrow');
    expect(dottedPrims[0].t === 'path' && dottedPrims[0].dash).toEqual([1.2, 2.8]);
    expect(dottedPrims[1].t === 'path' && dottedPrims[1].dash).toBeUndefined();

    const forest = exportForest(tr, defaultStyle, sc.layout, false);
    expect(forest).toContain('dashed');
    const qtree = exportQtree(tr, defaultStyle, sc.layout, false);
    expect(qtree).toContain('dashed');
  });

  test('switching between plain, agreement, and movement arrows preserves tree integrity', () => {
    restore({ s: '[TP [T#t -s] [VP [V#v sing]]]\n#v -> #t plain' });
    expect(M.arrowKind(tree.value!.arrows[0])).toBe('plain');

    M.setArrowKind(tree.value!.arrows[0], 'agree');
    expect(source.value).toContain('#v -> #t agree');
    expect(M.arrowKind(tree.value!.arrows[0])).toBe('agree');
    expect(M.isMovement(tree.value!.arrows[0])).toBe(false);
    expect(tree.value!.nodes.some((n) => n.struck)).toBe(false);

    // Reverse an agreement arrow swaps endpoints and keeps agree
    M.reverseArrow(tree.value!.arrows[0]);
    expect(source.value).toContain('#t -> #v agree');
    expect(M.arrowKind(tree.value!.arrows[0])).toBe('agree');

    // Convert agreement arrow to head movement, then back to agreement
    M.reverseArrow(tree.value!.arrows[0]);
    M.setArrowKind(tree.value!.arrows[0], 'movement');
    expect(M.arrowKind(tree.value!.arrows[0])).toBe('movement');
    expect(tree.value!.nodes.find((n) => n.id === 'v')!.struck).toBe(true);

    M.setArrowKind(tree.value!.arrows[0], 'agree');
    expect(M.arrowKind(tree.value!.arrows[0])).toBe('agree');
    expect(source.value).toContain('agree');
    expect(tree.value!.nodes.some((n) => n.struck)).toBe(false);

    // Delete removes the agree arrow cleanly
    M.deleteArrow(tree.value!.arrows[0]);
    expect(tree.value!.arrows).toHaveLength(0);
  });

  test('clearElementOverrides keeps agreeArrowPattern and arrowPattern independent', () => {
    const src = '[TP [T#t a] [DP#dp b]]\n#t -> #dp agree solid\n#dp -> #t plain dashed';
    const clearedAgree = clearElementOverrides(src, ['agreeArrowPattern']);
    expect(clearedAgree).toContain('#t -> #dp agree\n');
    expect(clearedAgree).toContain('#dp -> #t plain dashed');
    const clearedPlain = clearElementOverrides(src, ['arrowPattern']);
    expect(clearedPlain).toContain('#t -> #dp agree solid');
    expect(clearedPlain).toContain('#dp -> #t plain');
    expect(clearedPlain).not.toContain('dashed');
  });

  test('failed agreement arrows parse, serialize, render cross/slash/double-slash marks, and export to LaTeX', () => {
    const src = '[TP [T#t{uφ: _} seem] [DP#dat{iφ: 3SG, Case: DAT} me]]\n#t -> #dat agree fail';
    const r = parse(src);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.doc.arrows[0].agree).toBe(true);
    expect(r.doc.arrows[0].failed).toBe(true);
    expect(E.arrowLine(r.doc.arrows[0])).toBe('#t -> #dat agree fail');

    const tr = build(src);
    expect(tr.arrows[0].failed).toBe(true);

    const scCross = buildScene(tr, { ...defaultStyle, agreeFailMark: 'cross' }, approxMeasure);
    const failDecosCross = scCross.prims.filter((p) => p.t === 'path' && p.role === 'deco' && p.arrow === 0);
    expect(failDecosCross).toHaveLength(1);
    expect(failDecosCross[0].t === 'path' && failDecosCross[0].stroke).toBe(defaultStyle.agreeFailColor);
    expect(failDecosCross[0].t === 'path' && (failDecosCross[0].d.match(/M/g) ?? []).length).toBe(2);

    const scSlash = buildScene(tr, { ...defaultStyle, agreeFailMark: 'slash' }, approxMeasure);
    const failDecosSlash = scSlash.prims.filter((p) => p.t === 'path' && p.role === 'deco' && p.arrow === 0);
    expect(failDecosSlash[0].t === 'path' && (failDecosSlash[0].d.match(/M/g) ?? []).length).toBe(1);

    const scDouble = buildScene(tr, { ...defaultStyle, agreeFailMark: 'double-slash' }, approxMeasure);
    const failDecosDouble = scDouble.prims.filter((p) => p.t === 'path' && p.role === 'deco' && p.arrow === 0);
    expect(failDecosDouble[0].t === 'path' && (failDecosDouble[0].d.match(/M/g) ?? []).length).toBe(2);

    const forest = exportForest(tr, defaultStyle, scCross.layout, false);
    expect(forest).toContain('\\times');
    expect(forest).toContain('Agree');
  });

  test('default Agree label renders with smart auto/outer/inner placement and respects customization', () => {
    const src = '[TP [T#t will] [DP#dp cat]]\n#t -> #dp agree';
    const tr = build(src);

    const scDefault = buildScene(tr, defaultStyle, approxMeasure);
    const labelsDefault = scDefault.prims.filter((p) => p.t === 'text' && p.role === 'arrowlabel');
    expect(labelsDefault).toHaveLength(1);
    expect(labelsDefault[0].t === 'text' && labelsDefault[0].pieces.map((p) => p.text).join('')).toBe('Agree');
    // Virtual default label should not register as an editable drag label hit
    expect(scDefault.labels.filter((l) => l.kind === 'arrow')).toHaveLength(0);

    const scHidden = buildScene(tr, { ...defaultStyle, agreeShowLabel: false }, approxMeasure);
    expect(scHidden.prims.filter((p) => p.t === 'text' && p.role === 'arrowlabel')).toHaveLength(0);

    const scCustom = buildScene(tr, { ...defaultStyle, agreeDefaultLabel: 'φ-Agree', agreeLabelSide: 'inner' }, approxMeasure);
    const customText = scCustom.prims.filter((p) => p.t === 'text' && p.role === 'arrowlabel');
    expect(customText[0].t === 'text' && customText[0].pieces.map((p) => p.text).join('')).toBe('φ-Agree');

    // outer vs inner prefixes parse cleanly on explicit labels
    const explicit = parse('[TP [T#t will] [DP#dp cat]]\n#t -> #dp agree outer"α"');
    expect(explicit.ok).toBe(true);
    if (explicit.ok) expect(explicit.doc.arrows[0].labels[0].side).toBe('outer');

    // Independent agreeArrowColor, agreeArrowWidth, and agreeArrowHead clearing
    const ovSrc = '[TP [T#t a] [DP#dp b]]\n#t <-> #dp agree @blue width=3\n#dp <-> #t plain @green width=4';
    const clearedAgreeCol = clearElementOverrides(ovSrc, ['agreeArrowColor', 'agreeArrowWidth', 'agreeArrowHead']);
    expect(clearedAgreeCol).toContain('#t -> #dp agree\n');
    expect(clearedAgreeCol).toContain('#dp <-> #t plain @green width=4');
  });
});

describe('valued and unvalued features', () => {
  test('parseFeature distinguishes unvalued, valued, plain, and checked features without subscript mangling', () => {
    const u1 = parseFeature('uφ: _');
    expect(u1.valuation).toBe('unvalued');
    expect(u1.slot).toBe(true);
    expect(u1.attr).toBe('uφ');
    expect(plain(u1.displayRuns)).toBe('uφ: ___');
    expect(u1.runs.some((r) => r.sub)).toBe(false);

    const u2 = parseFeature('Case: ___');
    expect(u2.valuation).toBe('unvalued');
    expect(u2.slot).toBe(true);
    expect(u2.runs.some((r) => r.sub)).toBe(false);

    const u3 = parseFeature('iT:');
    expect(u3.valuation).toBe('unvalued');
    expect(u3.slot).toBe(true);

    const u4 = parseFeature('uT[]');
    expect(u4.valuation).toBe('unvalued');
    expect(u4.notation).toBe('box');
    expect(plain(u4.displayRuns)).toBe('uT[ ]');

    const v1 = parseFeature('iφ: 3SG');
    expect(v1.valuation).toBe('valued');
    expect(v1.attr).toBe('iφ');
    expect(v1.value).toBe('3SG');
    expect(plain(v1.displayRuns)).toBe('iφ: 3SG');

    const v2 = parseFeature('+PART');
    expect(v2.valuation).toBe('valued');
    expect(v2.attr).toBe('PART');
    expect(v2.value).toBe('+');
    expect(v2.notation).toBe('sign');

    const p1 = parseFeature('EPP');
    expect(p1.valuation).toBe('unspecified');
    expect(p1.attr).toBe('EPP');

    const c1 = parseFeature('~~uφ: 3SG~~');
    expect(c1.valuation).toBe('valued');
    expect(c1.checked).toBe(true);
    expect(c1.runs.every((r) => r.s)).toBe(true);
  });

  test('formatFeature produces canonical bracket notation', () => {
    expect(formatFeature({ attr: 'uφ', valuation: 'unvalued' })).toBe('uφ: _');
    expect(formatFeature({ attr: 'uT', valuation: 'unvalued', notation: 'box' })).toBe('uT[]');
    expect(formatFeature({ attr: 'iφ', valuation: 'valued', value: '3SG' })).toBe('iφ: 3SG');
    expect(formatFeature({ attr: 'PART', valuation: 'valued', value: '+', notation: 'sign' })).toBe('+PART');
    expect(formatFeature({ attr: 'EPP', valuation: 'unspecified' })).toBe('EPP');
    expect(formatFeature({ attr: 'uφ', valuation: 'valued', value: '3SG', checked: true })).toBe('~~uφ: 3SG~~');
  });

  test('scene, LaTeX export, and serialize handle valued and unvalued features cleanly', () => {
    const src = '[TP [T{uφ: _, iT: PST, ~~uCase: NOM~~} will]]';
    const tr = build(src);
    const tNode = tr.root.children[0];
    expect(tNode.featureSpecs?.map((f) => f.valuation)).toEqual(['unvalued', 'valued', 'valued']);
    expect(tNode.featureSpecs?.[2].checked).toBe(true);
    expect(serialize(tr)).toContain('{uφ: _, iT: PST, ~~uCase: NOM~~}');

    const sc = buildScene(tr, defaultStyle, approxMeasure);
    // Unvalued slot draws a baseline deco line, checked draws strike deco line
    const decoPrims = sc.prims.filter((p) => p.t === 'path' && p.role === 'deco' && p.node === tNode.key);
    expect(decoPrims.length).toBeGreaterThanOrEqual(2);

    const forest = exportForest(tr, defaultStyle, sc.layout, false);
    expect(forest).toContain('\\underline{\\hspace{1.2em}}');
    expect(forest).toContain('\\tfstrike{');
  });

  test('INT/SAT and Horizon metadata parse, format, round-trip, render after slot, and export to LaTeX', () => {
    const isFeat = parseFeature('uφ: _ INT:PART SAT:SPKR');
    expect(isFeat.valuation).toBe('unvalued');
    expect(isFeat.slot).toBe(true);
    expect(isFeat.attr).toBe('uφ');
    expect(isFeat.intSpec).toBe('PART');
    expect(isFeat.satSpec).toBe('SPKR');
    expect(plain(isFeat.runs)).toBe('uφ: ');
    expect(plain(isFeat.afterRuns ?? [])).toBe(' [INT:PART, SAT:SPKR]');
    expect(plain(isFeat.displayRuns)).toBe('uφ: ___ [INT:PART, SAT:SPKR]');
    expect(
      formatFeature({
        attr: isFeat.attr,
        valuation: isFeat.valuation,
        notation: isFeat.notation,
        intSpec: isFeat.intSpec,
        satSpec: isFeat.satSpec,
      }),
    ).toBe('uφ: _ INT:PART SAT:SPKR');

    const hzFeat = parseFeature('~~uφ⊣CP: _ SAT:PART~~');
    expect(hzFeat.valuation).toBe('unvalued');
    expect(hzFeat.checked).toBe(true);
    expect(hzFeat.slot).toBe(true);
    expect(hzFeat.attr).toBe('uφ');
    expect(hzFeat.horizon).toBe('CP');
    expect(hzFeat.satSpec).toBe('PART');
    expect(plain(hzFeat.runs)).toBe('uφ⊣CP: ');
    expect(plain(hzFeat.afterRuns ?? [])).toBe(' [SAT:PART]');
    expect(hzFeat.afterRuns?.every((r) => r.s)).toBe(true);
    expect(
      formatFeature({
        attr: hzFeat.attr,
        valuation: hzFeat.valuation,
        notation: hzFeat.notation,
        checked: hzFeat.checked,
        horizon: hzFeat.horizon,
        satSpec: hzFeat.satSpec,
      }),
    ).toBe('~~uφ⊣CP: _ SAT:PART~~');

    const src = '[TP [T{uφ: _ INT:PART SAT:SPKR} will]]';
    const tr = build(src);
    const tNode = tr.root.children[0];
    const sc = buildScene(tr, defaultStyle, approxMeasure);
    const featTexts = sc.prims
      .filter((p) => p.t === 'text' && p.role === 'feature' && p.node === tNode.key)
      .map((p) => (p.t === 'text' ? p.pieces.map((pc) => pc.text).join('') : ''));
    expect(featTexts.join('')).toContain('uφ: ');
    expect(featTexts.join('')).toContain('[INT:PART, SAT:SPKR]');

    const forest = exportForest(tr, defaultStyle, sc.layout, false);
    expect(forest).toContain('\\underline{\\hspace{1.2em}} [INT:PART, SAT:SPKR]');
  });

  test('Deal dynamic interaction ↑ marker parses, formats, round-trips, and exports to LaTeX', () => {
    const pPlain = parseFeature('PART↑');
    expect(pPlain.attr).toBe('PART');
    expect(pPlain.valuation).toBe('unspecified');
    expect(pPlain.dynamicUp).toBe(true);
    expect(plain(pPlain.displayRuns)).toBe('PART↑');
    expect(formatFeature({ attr: pPlain.attr, valuation: pPlain.valuation, notation: pPlain.notation, dynamicUp: pPlain.dynamicUp })).toBe('PART↑');

    const pSpkr = parseFeature('SPKR↑');
    expect(pSpkr.attr).toBe('SPKR');
    expect(pSpkr.dynamicUp).toBe(true);

    const pPl = parseFeature('PL↑');
    expect(pPl.attr).toBe('PL');
    expect(pPl.dynamicUp).toBe(true);

    const pVal = parseFeature('iφ: 1SG↑');
    expect(pVal.attr).toBe('iφ');
    expect(pVal.valuation).toBe('valued');
    expect(pVal.value).toBe('1SG');
    expect(pVal.dynamicUp).toBe(true);
    expect(plain(pVal.displayRuns)).toBe('iφ: 1SG↑');
    expect(formatFeature({ attr: pVal.attr, valuation: pVal.valuation, value: pVal.value, notation: pVal.notation, dynamicUp: pVal.dynamicUp })).toBe('iφ: 1SG↑');

    const pSign = parseFeature('+PART↑');
    expect(pSign.attr).toBe('PART');
    expect(pSign.value).toBe('+');
    expect(pSign.dynamicUp).toBe(true);
    expect(formatFeature({ attr: pSign.attr, valuation: pSign.valuation, value: pSign.value, notation: pSign.notation, dynamicUp: pSign.dynamicUp })).toBe('+PART↑');

    const tr = build('[DP{PART↑} me]');
    const sc = buildScene(tr, defaultStyle, approxMeasure);
    const forest = exportForest(tr, defaultStyle, sc.layout, false);
    expect(forest).toContain('$\\uparrow$');
  });

  test('per-probe DEACT and RES metadata parse, format, round-trip, and export to LaTeX', () => {
    const f1 = parseFeature('uφ: _ DEACT:all RES:cumulative');
    expect(f1.valuation).toBe('unvalued');
    expect(f1.slot).toBe(true);
    expect(f1.attr).toBe('uφ');
    expect(f1.deactSpec).toBe('all');
    expect(f1.resSpec).toBe('cumulative');
    expect(plain(f1.afterRuns ?? [])).toBe(' [DEACT:all, RES:cumulative]');
    expect(plain(f1.displayRuns)).toBe('uφ: ___ [DEACT:all, RES:cumulative]');
    expect(
      formatFeature({
        attr: f1.attr,
        valuation: f1.valuation,
        notation: f1.notation,
        deactSpec: f1.deactSpec,
        resSpec: f1.resSpec,
      }),
    ).toBe('uφ: _ DEACT:all RES:cumulative');

    const f2 = parseFeature('uφ∧PART: _ DEACT:some RES:marked');
    expect(f2.deactSpec).toBe('some');
    expect(f2.resSpec).toBe('marked');
    expect(
      formatFeature({
        attr: f2.attr,
        valuation: f2.valuation,
        notation: f2.notation,
        deactSpec: f2.deactSpec,
        resSpec: f2.resSpec,
      }),
    ).toBe('uφ∧PART: _ DEACT:some RES:marked');

    const f3 = parseFeature('~~uφ: _ RES:separate~~');
    expect(f3.checked).toBe(true);
    expect(f3.resSpec).toBe('separate');
    expect(
      formatFeature({
        attr: f3.attr,
        valuation: f3.valuation,
        notation: f3.notation,
        checked: f3.checked,
        resSpec: f3.resSpec,
      }),
    ).toBe('~~uφ: _ RES:separate~~');

    const tr = build('[TP [T{uφ: _ DEACT:all RES:marked} will]]');
    const sc = buildScene(tr, defaultStyle, approxMeasure);
    const forest = exportForest(tr, defaultStyle, sc.layout, false);
    expect(forest).toContain('[DEACT:all, RES:marked]');
  });

  test('multi-token INT/SAT renders comma-separated and formats commas as + inside brackets', () => {
    const f = parseFeature('uφ: _ INT:PART+PL SAT:SPKR+PL');
    expect(f.intSpec).toBe('PART+PL');
    expect(f.satSpec).toBe('SPKR+PL');
    expect(plain(f.afterRuns ?? [])).toBe(' [INT:PART, PL, SAT:SPKR, PL]');
    expect(
      formatFeature({
        attr: 'uφ',
        valuation: 'unvalued',
        notation: 'colon',
        intSpec: 'PART, PL',
        satSpec: 'SPKR, PL',
      }),
    ).toBe('uφ: _ INT:PART+PL SAT:SPKR+PL');
    // Empty SAT is omitted (insatiable)
    expect(
      formatFeature({
        attr: 'uφ',
        valuation: 'unvalued',
        notation: 'colon',
        intSpec: 'φ',
        satSpec: '   ',
      }),
    ).toBe('uφ: _ INT:φ');
  });
});
