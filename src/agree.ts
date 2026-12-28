import { batch } from '@preact/signals';
import { askOverride } from './ask';
import { AGREE_PARAM_LABELS, defaultAgreeSettings, normalizeAgreeSettings, runAgree, toAgreeReport } from './core/agree';
import type { AgreeResult, AgreeSettings } from './core/agree';
import {
  activateTree,
  activeId,
  activeTree,
  agreeOwner,
  build,
  canvasAgreeSettings,
  effectiveAgreeSettings,
  focusTreeRequest,
  lastAgreeReport,
  setAgreeOptions,
  sheetSize,
  showToast,
  source,
  sources,
  style,
  trees,
} from './state';
import type { TreeEntry } from './state';

const newId = () => Math.random().toString(36).slice(2, 9);

function nextCopyName(base: string): string {
  const names = new Set(trees.value.map((e) => e.name));
  if (!names.has(base)) return base;
  for (let k = 2; ; k++) if (!names.has(`${base} ${k}`)) return `${base} ${k}`;
}

/**
 * Update Agree settings for either the active tree or the whole canvas.
 * Mirrors Nanosyntax's `applyNanosyntaxRules`: canvas updates ask before overwriting
 * private per-tree overrides using the shared Ask / Replace / Keep dialog.
 */
export async function applyAgreeRules(
  scope: 'tree' | 'canvas',
  patch: Partial<AgreeSettings>,
  owner = agreeOwner().id,
) {
  if (scope === 'tree') {
    setAgreeOptions('tree', patch, owner);
    return;
  }
  const keys = Object.keys(patch) as (keyof AgreeSettings)[];
  for (const key of keys) {
    const value = patch[key];
    const before = canvasAgreeSettings.value;
    if (value === undefined || value === before[key]) continue;
    const owners = trees.value.filter((t) => !t.lexical && !t.derivation && !t.agreeFrom);
    const conflicting = owners.filter(
      (t) => t.agree?.[key] !== undefined && effectiveAgreeSettings(t.id)[key] !== value,
    );
    setAgreeOptions('canvas', { [key]: value } as Partial<AgreeSettings>);
    if (conflicting.length) {
      const names = conflicting.map((t) => t.name).join(', ');
      const replace = await askOverride(
        `canvas:agree:${key}`,
        (conflicting.length === 1 ? `${names} has` : `${conflicting.length} trees (${names}) have`) +
          ` their own ${AGREE_PARAM_LABELS[key]}. Replace it with the new one?`,
      );
      if (replace) {
        batch(() => {
          for (const t of conflicting) {
            const cur = trees.value.find((e) => e.id === t.id);
            if (!cur?.agree) continue;
            const next = { ...cur.agree };
            delete next[key];
            setAgreeOptions('tree', Object.keys(next).length ? next : undefined, t.id, true);
          }
        });
      }
    }
  }
}

/** Reset Agree settings to `defaultAgreeSettings` for either the active tree or the whole canvas. */
export async function resetAgreeDefaults(scope: 'tree' | 'canvas', owner = agreeOwner().id) {
  if (scope === 'tree') {
    const canvas = canvasAgreeSettings.value;
    const patch: Partial<AgreeSettings> = {};
    for (const k of Object.keys(defaultAgreeSettings) as (keyof AgreeSettings)[]) {
      if (defaultAgreeSettings[k] !== canvas[k]) {
        (patch as Record<string, unknown>)[k] = defaultAgreeSettings[k];
      }
    }
    setAgreeOptions('tree', Object.keys(patch).length ? patch : undefined, owner);
    return;
  }
  const owners = trees.value.filter((t) => !t.lexical && !t.derivation && !t.agreeFrom);
  const conflicting = owners.filter((t) => {
    if (!t.agree) return false;
    return (Object.keys(t.agree) as (keyof AgreeSettings)[]).some(
      (k) => t.agree![k] !== undefined && t.agree![k] !== defaultAgreeSettings[k],
    );
  });
  setAgreeOptions('canvas', undefined);
  if (conflicting.length) {
    const names = conflicting.map((t) => t.name).join(', ');
    const replace = await askOverride(
      'canvas:agree:reset',
      (conflicting.length === 1 ? `${names} has` : `${conflicting.length} trees (${names}) have`) +
        ' custom Agree settings. Reset them to defaults too?',
    );
    if (replace) {
      batch(() => {
        for (const t of conflicting) {
          if (trees.value.some((e) => e.id === t.id)) {
            setAgreeOptions('tree', undefined, t.id);
          }
        }
      });
    }
  }
}

function findFreeRightSpot(anchor: TreeEntry): { x: number; y: number } {
  let x = anchor.x + sheetSize(anchor.id).w + 48;
  const y = anchor.y;
  const gap = 40;
  // Avoid placing on top of an existing sheet at roughly the same vertical band
  let shifted = true;
  while (shifted) {
    shifted = false;
    for (const e of trees.value) {
      if (e.id === anchor.id) continue;
      const sz = sheetSize(e.id);
      if (Math.abs(e.y - y) < Math.max(sz.h, 160) && x < e.x + sz.w + gap && x + 240 > e.x - gap) {
        x = e.x + sz.w + gap;
        shifted = true;
      }
    }
  }
  return { x: Math.round(x), y: Math.round(y) };
}

/**
 * Run automatic Agree on the active tree (or `targetId`, e.g. the original un-agreed source tree,
 * or an explicit `overrideSource` input) and create one full independent copy on the canvas with
 * Agree arrows and valued features.
 */
export function runAgreeOnTree(targetId?: string, overrideSource?: string, settingsOverride?: AgreeSettings): AgreeResult | null {
  const entry = (targetId ? trees.value.find((t) => t.id === targetId) : activeTree.value) ?? activeTree.value;
  if (!entry) return null;
  const text = overrideSource ?? (entry.id === activeId.value ? source.value : sources.value[entry.srcId] ?? '');
  const entryBuild = entry.id === activeId.value ? build.value : entry.build;
  const entryStyle = entry.id === activeId.value ? style.value : entry.style;

  const result = runAgree(text, settingsOverride ?? normalizeAgreeSettings(effectiveAgreeSettings(entry)), entryBuild);

  if (!result.ok) {
    lastAgreeReport.value = result;
    showToast(result.error ?? 'Could not run Agree on this tree.');
    return result;
  }
  lastAgreeReport.value = null;

  const srcId = newId();
  const id = newId();
  const spot = findFreeRightSpot(entry);
  const baseName = entry.name.replace(/\s*·\s*Agree(?:\s+\d+)?$/, '');
  const copy: TreeEntry = {
    id,
    srcId,
    name: nextCopyName(`${baseName} · Agree`),
    build: { ...entryBuild },
    style: { ...entryStyle },
    x: spot.x,
    y: spot.y,
    agreeFrom: overrideSource ? { inputSource: overrideSource } : { sourceId: entry.id },
    agreeReport: toAgreeReport(result),
  };

  batch(() => {
    sources.value = { ...sources.value, [srcId]: result.derivedSource };
    trees.value = [...trees.value, copy];
  });
  activateTree(id);
  focusTreeRequest.value = { id };

  const statusText =
    result.status === 'crashed'
      ? 'crashed'
      : result.status === 'defaulted'
        ? 'defaulted'
        : 'convergent';
  showToast(`Agree (${statusText}): ${result.agreedCount} agreed, ${result.failedCount} failed.`);
  return result;
}
