import { beforeEach, describe, expect, test } from 'vitest';
import { moveNode } from '../src/actions';
import { parseFileText } from '../src/files';
import {
  canGoBackFromExample,
  clearExampleBack,
  currentName,
  error,
  goBackFromExample,
  pushExampleBack,
  restore,
  source,
  tree,
} from '../src/state';

describe('file format parsing & backwards compatibility', () => {
  test('parses current v1 .nanotrees envelope', () => {
    const raw = JSON.stringify({
      app: 'NanoTrees',
      version: 1,
      savedAt: '2026-01-01T00:00:00.000Z',
      canvas: { s: '[S [NP John] [VP runs]]' },
    });
    const res = parseFileText(raw);
    expect(res).toEqual({ kind: 'canvas', snap: { s: '[S [NP John] [VP runs]]' } });
  });

  test('parses legacy bare snapshot JSON', () => {
    const raw = JSON.stringify({ s: '[TP [DP she] [VP sleeps]]', b: { mode: 'xbar' } });
    const res = parseFileText(raw);
    expect(res).toEqual({ kind: 'canvas', snap: { s: '[TP [DP she] [VP sleeps]]', b: { mode: 'xbar' } } });
  });

  test('parses plain bracket code and rejects unrelated files', () => {
    expect(parseFileText('% comment\n[S [NP a] [VP b]]')).toEqual({ kind: 'code', snap: { s: '% comment\n[S [NP a] [VP b]]' } });
    expect(parseFileText('{"unrelated": true}')).toBeNull();
    expect(parseFileText('plain prose note')).toBeNull();
  });
});

describe('example back navigation history', () => {
  beforeEach(() => {
    clearExampleBack();
    restore({ s: '[S [NP Alice] [VP sleeps]]' });
    currentName.value = 'My tree';
  });

  test('returns step-by-step to previous trees and invokes file restore callback', () => {
    expect(canGoBackFromExample.value).toBe(false);
    let fileRestored = false;
    pushExampleBack(() => {
      fileRestored = true;
    });
    restore({ s: '[CP [DP what] [C′ did]]' });
    currentName.value = null;
    expect(canGoBackFromExample.value).toBe(true);

    pushExampleBack();
    restore({ s: '[TP [DP мальчик] [VP читает]]' });

    expect(goBackFromExample()).toBe(true);
    expect(source.value).toBe('[CP [DP what] [C′ did]]');
    expect(canGoBackFromExample.value).toBe(true);

    expect(goBackFromExample()).toBe(true);
    expect(source.value).toBe('[S [NP Alice] [VP sleeps]]');
    expect(currentName.value).toBe('My tree');
    expect(fileRestored).toBe(true);
    expect(canGoBackFromExample.value).toBe(false);
  });
});

describe('drag-and-drop error protection', () => {
  test('keeps last valid code and tree when moving a branch creates self-dominance', () => {
    const valid = `[CP
    [DP#wh what]
    [C'
        [C#c ∅]
        [TP
            [DP Mary]
            [T'
                [T#t;to=c did]
                [VP [V buy] #wh]]]]]`;
    restore({ s: valid });
    const tr = tree.value!;
    expect(tr).toBeTruthy();
    const dp = tr.nodes.find((n) => n.src?.kind === 'node' && n.src.id === 'wh')!;
    const cBar = tr.nodes.find((n) => n.src?.kind === 'node' && n.src.label === "C'")!;
    expect(dp).toBeTruthy();
    expect(cBar).toBeTruthy();

    moveNode(cBar, dp, 'daughter');

    expect(error.value).toBeNull();
    expect(source.value).toBe(valid);
    expect(tree.value).toBeTruthy();
  });
});

describe('clipboard sync guard and copy/paste isolation', () => {
  test('copyNode/copyTree keep unsyncedClip available until markClipSynced', async () => {
    const A = await import('../src/actions');
    const { activeId } = await import('../src/state');
    restore({ s: '[CP [DP#wh what] [VP [V see] #wh]]' });
    const c = A.copyNode(tree.value!.root, false, false, true);
    expect(c).toBeTruthy();
    expect(A.unsyncedClip()).toEqual(c);
    // Repeated reads do not drop the guard before clipboard sync completes
    expect(A.unsyncedClip()).toEqual(c);
    A.markClipSynced();
    expect(A.unsyncedClip()).toBeNull();

    const tc = A.copyTree(activeId.value);
    expect(tc).toBeTruthy();
    expect(A.unsyncedClip()).toEqual(tc);
    expect(A.clipText(tc!)).not.toContain('previously copied');
    A.markClipSynced();
  });

  test('pasting a copied ref branch as a new tree expands standalone without renaming IDs against old tree', async () => {
    const A = await import('../src/actions');
    const { sources, trees } = await import('../src/state');
    restore({ s: '[CP [DP#wh what] [VP#vp [V see] #wh]]' });
    const vp = tree.value!.nodes.find((n) => n.id === 'vp')!;
    const c = A.copyNode(vp);
    expect(c?.standalone).toBeTruthy();
    const prevCount = trees.value.length;
    expect(A.paste(c, null)).toBe(true);
    expect(trees.value).toHaveLength(prevCount + 1);
    const added = trees.value[trees.value.length - 1];
    const addedSrc = sources.value[added.srcId];
    expect(addedSrc).toContain('#vp');
    expect(addedSrc).not.toContain('#vp2');
    expect(addedSrc).toContain('[DP what]');
    expect(addedSrc).not.toContain('#wh');
  });

  test('duplicateNode preserves previous clip.value and clipFromText accepts % comment prefix', async () => {
    const A = await import('../src/actions');
    restore({ s: '[S [NP Alice] [VP runs]]' });
    const np = tree.value!.root.children[0];
    const vp = tree.value!.root.children[1];
    const saved = A.copyNode(np);
    A.duplicateNode(vp);
    expect(A.clip.value).toEqual(saved);

    const parsed = A.clipFromText('% note\n[TP [DP#d she] [VP sleeps]]\n#d -> #d');
    expect(parsed?.text).toBe('[TP [DP#d she] [VP sleeps]]');
    expect(parsed?.ids).toContain('d');
  });
});
