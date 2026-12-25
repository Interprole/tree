import { describe, expect, test } from 'vitest';
import { parse } from '../src/core/parser';
import type { ADoc, ANode, ALeaf } from '../src/core/ast';
import * as E from '../src/core/edits';

function doc(src: string): ADoc {
  const r = parse(src);
  if (!r.ok) throw new Error(r.error.message);
  return r.doc;
}
function find(d: ADoc, label: string): ANode {
  let out: ANode | null = null;
  const visit = (n: ANode) => {
    if (n.label === label && !out) out = n;
    n.children.forEach((c) => c.kind === 'node' && visit(c));
  };
  visit(d.root!);
  if (!out) throw new Error('no ' + label);
  return out;
}
function run(src: string, f: (d: ADoc) => E.Edit) {
  const out = E.applyChanges(src, f(doc(src)).changes);
  const r = parse(out);
  if (!r.ok) throw new Error(`does not parse: ${out}\n${r.error.message}`);
  return out;
}

describe('canvas edits keep the text valid', () => {
  const src = '[S [NP John] [VP [V saw] [NP Mary]]]';
  test('rename', () => {
    expect(run(src, (d) => E.renameNode(src, find(d, 'VP'), "V'"))).toBe("[S [NP John] [V' [V saw] [NP Mary]]]");
    expect(run(src, (d) => E.renameNode(src, find(d, 'VP'), 'big [phrase]'))).toBe('[S [NP John] [big~\\[phrase\\] [V saw] [NP Mary]]]');
  });
  test('rename an empty label', () => {
    expect(run('[ [A x] [B y]]', (d) => E.renameNode('[ [A x] [B y]]', d.root!, 'S'))).toBe('[S [A x] [B y]]');
    expect(run('[[A x]]', (d) => E.renameNode('[[A x]]', d.root!, 'S'))).toBe('[S [A x]]');
  });
  test('rename a terminal', () => {
    expect(run(src, (d) => E.renameLeaf(find(d, 'V').children[0] as ALeaf, 'kissed'))).toBe('[S [NP John] [VP [V kissed] [NP Mary]]]');
  });
  test('add daughter and sister', () => {
    expect(run(src, (d) => E.addChild(find(d, 'VP')))).toBe('[S [NP John] [VP [V saw] [NP Mary] [X]]]');
    expect(run(src, (d) => E.addSister(find(d, 'V')))).toBe('[S [NP John] [VP [V saw] [X] [NP Mary]]]');
  });
  test('delete a node', () => {
    expect(run(src, (d) => E.deleteElement(src, d, find(d, 'VP')))).toBe('[S [NP John]]');
  });
  test('delete a shared node removes its references and arrows', () => {
    const s = '[S [A#1 x] [B #1]]\n#1 -> #1';
    const out = run(s, (d) => E.deleteElement(s, d, find(d, 'A')));
    expect(out).toBe('[S [B]]');
  });
  test('triangle on and off keeps the structure', () => {
    const tri = run(src, (d) => E.toggleTriangle(src, find(d, 'VP')));
    expect(tri).toBe('[S [NP John] [VP ^ [V saw] [NP Mary]]]');
    expect(run(tri, (d) => E.toggleTriangle(tri, find(d, 'VP')))).toBe(src);
    const s2 = '[ [A x] [B y]]';
    const t2 = run(s2, (d) => E.toggleTriangle(s2, d.root!));
    expect(t2).toBe('[^ [A x] [B y]]');
    expect(run(t2, (d) => E.toggleTriangle(t2, d.root!))).toBe('[[A x] [B y]]');
  });
  test('daughter of a terminal', () => {
    expect(run(src, (d) => E.addChild(find(d, 'V').children[0] as ALeaf))).toBe('[S [NP John] [VP [V [saw [X]]] [NP Mary]]]');
  });
  test('copies: a new position of an existing constituent', () => {
    expect(run(src, (d) => E.addCopy(d, find(d, 'NP'), { kind: 'daughter', of: find(d, 'VP') }))).toBe('[S [NP#np John] [VP [V saw] [NP Mary] #np]]');
    expect(run(src, (d) => E.addCopy(d, find(d, 'NP'), { kind: 'sister', of: find(d, 'V') }))).toBe('[S [NP#np John] [VP [V saw] #np [NP Mary]]]');
  });
  test('features and meanings', () => {
    expect(run(src, (d) => E.setFeatures(find(d, 'VP'), 'uφ, EPP'))).toBe('[S [NP John] [VP{uφ, EPP} [V saw] [NP Mary]]]');
    expect(run(src, (d) => E.setMeaning(find(d, 'V'), 'λx. λy. see(x)(y)'))).toBe('[S [NP John] [VP [V saw $λx. λy. see(x)(y)$] [NP Mary]]]');
  });
  test('pronunciation of chain positions', () => {
    const s3 = '[CP [DP#wh what] [VP see #wh]]';
    const d = doc(s3);
    const ref = (find(d, 'VP').children[1]) as never;
    expect(E.applyChanges(s3, E.setPronounce({ ref }, true).changes)).toBe('[CP [DP#wh what] [VP see #wh!]]');
    expect(E.applyChanges(s3, E.setPronounce({ node: find(d, 'DP') }, false).changes)).toBe('[CP [DP#wh? what] [VP see #wh]]');
  });
  test('changing the branching swaps the two daughters', () => {
    const r1 = '[XP X [Z a b]]';
    expect(run(r1, (d) => E.restructure(r1, d.root!, 'left'))).toBe('[XP [Z a b] X]');
    const r2 = '[XP [X] [Z [A a] b]]';
    expect(run(r2, (d) => E.restructure(r2, d.root!, 'left'))).toBe('[XP [Z [A a] b] [X]]');
    const l1 = '[XP [Z a b] X]';
    expect(run(l1, (d) => E.restructure(l1, d.root!, 'right'))).toBe('[XP X [Z a b]]');
    const l2 = '[XP [Z [A a]] [X]]';
    expect(run(l2, (d) => E.restructure(l2, d.root!, 'right'))).toBe('[XP [X] [Z [A a]]]');
  });
  test('changing the branching reports what does not fit', () => {
    const three = '[VP [V give] [DP a] [PP b]]';
    expect(E.restructure(three, doc(three).root!, 'left').error).toMatch(/exactly two daughters/);
    const left = '[XP [Z a b] X]';
    expect(E.restructure(left, doc(left).root!, 'left').error).toMatch(/Already left-branching/);
    const right = '[XP X [Z a b]]';
    expect(E.restructure(right, doc(right).root!, 'right').error).toMatch(/Already right-branching/);
  });
  test('node options and notes', () => {
    expect(run(src, (d) => E.setOption(find(d, 'VP'), 'edge', 'red'))).toBe('[S [NP John] [VP;edge=red [V saw] [NP Mary]]]');
    const o = '[S [VP;edge=red;width=2 x]]';
    expect(run(o, (d) => E.setOption(find(d, 'VP'), 'edge', null))).toBe('[S [VP;width=2 x]]');
    const withNote = run(src, (d) => E.setNotes(src, find(d, 'VP'), [{ text: 'focus "x"', side: 'right' }]));
    expect(withNote).toBe('[S [NP John] [VP [V saw] [NP Mary] &right"focus \\"x\\""]]');
    const d2 = doc(withNote);
    expect(E.applyChanges(withNote, E.setNoteOffset(find(d2, 'VP').notes![0], [5, -3]).changes)).toContain('&right"focus \\"x\\""@5,-3');
  });
  test('reverse an arrow', () => {
    const s7 = '[S [A#a x] [B#b y]]\n#a -> #b dashed';
    const d = doc(s7);
    expect(E.applyChanges(s7, E.reverseArrow(d.arrows[0]).changes)).toContain('#b -> #a dashed');
  });
  test('colours', () => {
    expect(run(src, (d) => E.setColor(find(d, 'VP'), 'red', false))).toBe('[S [NP John] [VP@red [V saw] [NP Mary]]]');
    expect(run(src, (d) => E.setColor(find(d, 'VP'), '#06c', true))).toBe('[S [NP John] [VP@@#06c [V saw] [NP Mary]]]');
    const c = '[S [VP#v@red x]]';
    expect(run(c, (d) => E.setColor(find(d, 'VP'), null, false))).toBe('[S [VP#v x]]');
  });
  test('arrows: add (with ids), restyle, delete', () => {
    const withArrow = run(src, (d) => E.addArrow(src, d, { node: find(d, 'V') }, { node: find(d, 'S') }));
    expect(withArrow).toBe('[S#s [NP John] [VP [V#v saw] [NP Mary]]]\n#v -> #s\n');
    const d2 = doc(withArrow);
    const restyled = E.applyChanges(withArrow, E.updateArrow(d2.arrows[0], { line: 'dashed', labels: [{ text: 'head mvt', side: 'auto', span: { from: 0, to: 0 } }], bend: [0, 20] }).changes);
    expect(restyled).toContain('#v -> #s dashed "head mvt" bend=0,20');
    const d3 = doc(restyled);
    expect(E.applyChanges(restyled, E.deleteArrow(restyled, d3.arrows[0]).changes).trim()).toBe('[S#s [NP John] [VP [V#v saw] [NP Mary]]]');
  });
  test('ids are unique', () => {
    const s = '[S [NP#np x] [NP y]]';
    const d = doc(s);
    const second = d.root!.children[1] as ANode;
    const r = E.ensureId(d, second);
    expect(r.id).toBe('np2');
  });
});

describe('smart branching side for sister/daughter insertion', () => {
  test('smartInsertSide matches branching direction of phrasal constituent', () => {
    const cases: [string, string, 'before' | 'after'][] = [
      ['[M [XP X [YP]]]', 'XP', 'before'],
      ['[M [XP [X] [YP [Y]]]]', 'XP', 'before'],
      ['[M [XP [YP] X]]', 'XP', 'after'],
      ['[M [XP [YP [Y]] [X]]]', 'XP', 'after'],
      ['[M [XP [X] [Y]]]', 'XP', 'before'],
      ['[M [XP [AP [A]] [BP [B]]]]', 'XP', 'before'],
      ['[M [XP [X]]]', 'XP', 'before'],
      ['[S [NP John] [VP runs]]', 'NP', 'after'],
    ];
    for (const [src, label, expected] of cases) {
      const d = doc(src);
      expect(E.smartInsertSide(find(d, label), d), src).toBe(expected);
    }
  });

  test('addChild and addSister place the new node on the expected side via actions', async () => {
    const { addChild, addSister } = await import('../src/actions');
    const { restore, tree: active } = await import('../src/state');
    const { plain } = await import('../src/core/richtext');

    // Right-branching XP: sister of XP and daughter of M go to the left
    restore({ s: '[M [XP X [YP]]]' });
    addSister(active.value!.root.children[0]);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['X', 'XP']);

    restore({ s: '[M [XP X [YP]]]' });
    addChild(active.value!.root);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['X', 'XP']);

    // Left-branching XP: sister of XP and daughter of M go to the right
    restore({ s: '[M [XP [YP] X]]' });
    addSister(active.value!.root.children[0]);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['XP', 'X']);

    restore({ s: '[M [XP [YP] X]]' });
    addChild(active.value!.root);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['XP', 'X']);

    // Ambiguous (two heads or two phrases): defaults to left
    restore({ s: '[M [XP [X] [Y]]]' });
    addSister(active.value!.root.children[0]);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['X', 'XP']);

    restore({ s: '[M [XP [AP [A]] [BP [B]]]]' });
    addChild(active.value!.root);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['X', 'XP']);

    // Non-phrasal [NP John]: adds on the right
    restore({ s: '[S [NP John] [VP runs]]' });
    addSister(active.value!.root.children[0]);
    expect(active.value!.root.children.map((c) => plain(c.label))).toEqual(['NP', 'X', 'VP']);
  });
});
