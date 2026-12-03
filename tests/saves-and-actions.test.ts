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
