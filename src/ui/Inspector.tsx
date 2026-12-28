import { signal, useSignal, useSignalEffect } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import * as A from '../actions';
import * as M from '../movement';
import type * as E from '../core/edits';
import { parseCaseAssignment, parseDynamicInteraction } from '../core/agree';
import { formatFeature, parseFeature } from '../core/features';
import type { DFeature, FeatureDraft } from '../core/features';
import type { DArrow, DNode } from '../core/model';
import { hasOnlyExponent } from '../core/arrows';
import { plain } from '../core/richtext';
import { t } from '../i18n';
import { agreeEnabled, agreeSettings, editable, focusLabel, linkCounts, selection, showToast, tree } from '../state';
import { IArrowTool, IChild, ICopyNode, IMother, ISister, ITrash, ITriangle } from './icons';

const PALETTE = ['#b91c1c', '#c2410c', '#a16207', '#15803d', '#0f766e', '#1d4ed8', '#6d28d9', '#be185d', '#57534e'];

/** colours picked with the custom picker, newest first (remembered in this browser) */
const recentColors = signal<string[]>(readRecent());
function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem('nanotrees:colors') ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}
function remember(c: string) {
  recentColors.value = [c, ...recentColors.value.filter((x) => x !== c)].slice(0, 8);
  try {
    localStorage.setItem('nanotrees:colors', JSON.stringify(recentColors.value));
  } catch {
    /* storage disabled */
  }
}

let focusConsumed = 0;

/** The editing panel beside the canvas: everything about the selected node, arrow or label. */
export function Inspector() {
  const sel = selection.value;
  const tr = tree.value;
  let body: ComponentChildren;
  if (sel?.kind === 'node') {
    const n = tr?.nodes.find((x) => x.key === sel.key);
    body = n ? <NodePanel key={n.key} n={n} /> : null;
  } else if (sel?.kind === 'arrow') {
    const a = tr?.arrows[sel.index];
    body = a ? <ArrowPanel key={sel.index} a={a} index={sel.index} /> : null;
  } else if (sel?.kind === 'label') {
    const text = A.labelText(sel.label, sel.owner, sel.index);
    body = text !== undefined ? <LabelPanel key={`${sel.label}${sel.owner}${sel.index}`} text={text} sel={sel} /> : null;
  }
  return (
    <div class="inspector" data-testid="inspector">
      {body ?? (
        <div class="insp-empty">
          <p class="hint">Click a node, an arrow or a note on the tree to edit it here. Double-click a node to rename it.</p>
          <ul class="hint insp-keys">
            <li><kbd>D</kbd> daughter · <kbd>S</kbd> sister · <kbd>M</kbd> mother</li>
            <li><kbd>T</kbd> triangle · <kbd>W</kbd> arrow from here · <kbd>Del</kbd> delete</li>
            <li>Double-click an arrow to add a bend point</li>
          </ul>
        </div>
      )}
    </div>
  );
}

function Group({ title, children, hint }: { title: string; children: ComponentChildren; hint?: string }) {
  return (
    <section class="insp-group">
      <h3 title={hint}>{title}</h3>
      {children}
    </section>
  );
}

/** A text field that applies on Enter or when it loses focus, and follows outside changes while not focused. */
function TextField({ value, onCommit, placeholder, label, live, autoFocusOn, mono }: { value: string; onCommit: (v: string) => void; placeholder?: string; label: string; live?: boolean; autoFocusOn?: number; mono?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const last = useRef(value);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.value = value;
    last.current = value;
  }, [value]);
  useEffect(() => {
    if (autoFocusOn && ref.current) {
      ref.current.focus();
      ref.current.select();
    }
  }, [autoFocusOn]);
  const commit = () => {
    const v = ref.current!.value;
    if (v !== last.current) {
      last.current = v;
      onCommit(v);
    }
  };
  return (
    <label class="insp-field">
      <span>{label}</span>
      <input
        ref={ref}
        class={mono ? 'mono' : ''}
        defaultValue={value}
        placeholder={placeholder}
        aria-label={label}
        onInput={() => live && commit()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') {
            commit();
            (e.currentTarget as HTMLInputElement).blur();
          }
          if (e.key === 'Escape') {
            ref.current!.value = last.current;
            (e.currentTarget as HTMLInputElement).blur();
          }
        }}
        onBlur={commit}
      />
    </label>
  );
}

/**
 * A number field that applies at once: typing, the ▲▼ buttons, the arrow keys and the mouse wheel
 * (over the focused field) all change the tree immediately. Emptying it removes the setting.
 */
export function NumField({ label, value, onCommit, placeholder, step = 1, min }: { label: string; value?: number; onCommit: (v: string | null) => void; placeholder: string; step?: number; min?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const current = value === undefined ? '' : String(value);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.value = current;
  }, [current]);
  const apply = (raw: string, final: boolean) => {
    const v = raw.trim();
    if (v === current) return;
    if (v === '') {
      if (final) onCommit(null);
      return;
    }
    if (Number.isFinite(Number(v))) onCommit(String(Math.max(min??-Infinity,Number(v))));
  };
  useEffect(() => {
    const el = ref.current!;
    const wheel = (e: WheelEvent) => {
      if (document.activeElement !== el) return;
      e.preventDefault();
      const base = el.value.trim() === '' ? Number(el.placeholder) || 0 : Number(el.value);
      let next = base + (e.deltaY < 0 ? step : -step);
      if (min !== undefined) next = Math.max(min, next);
      el.value = String(Math.round(next * 100) / 100);
      apply(el.value, false);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  return (
    <label class="num-field">
      <span>{label}</span>
      <input
        ref={ref}
        type="number"
        step={step}
        min={min}
        defaultValue={current}
        placeholder={placeholder}
        onInput={(e) => apply((e.currentTarget as HTMLInputElement).value, false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') apply((e.currentTarget as HTMLInputElement).value, true);
        }}
        onBlur={(e) => apply((e.currentTarget as HTMLInputElement).value, true)}
      />
    </label>
  );
}

/** Palette swatches, colours used before, a custom colour and "default". */
export function ColorPicker({ value, onPick }: { value?: string; onPick: (c: string | null) => void }) {
  const hex = value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#336699';
  const extra = recentColors.value.filter((c) => !PALETTE.includes(c));
  return (
    <div class="swatches">
      {[...PALETTE, ...extra].map((c) => (
        <button key={c} class={`swatch ${value?.toLowerCase() === c.toLowerCase() ? 'on' : ''}`} style={{ background: c }} title={c} aria-label={c} onClick={() => onPick(c)} />
      ))}
      <label class="swatch custom" title="Any colour…" aria-label="Any colour">
        <input
          type="color"
          value={hex}
          onInput={(e) => onPick((e.target as HTMLInputElement).value)}
          onChange={(e) => remember((e.target as HTMLInputElement).value)}
        />
      </label>
      <button class="swatch none" title="Default colour" aria-label="Default colour" onClick={() => onPick(null)} />
    </div>
  );
}

const SIDES = ['auto', 'outer', 'inner', 'left', 'right', 'above', 'below'] as const;

/** An editable list of labels (notes of a node, labels of an arrow). */
function LabelList({ initial, onApply, placeholder }: { initial: E.LabelSpec[]; onApply: (l: E.LabelSpec[]) => void; placeholder: string }) {
  const items = useSignal<E.LabelSpec[]>(initial.length ? initial : [{ text: '', side: 'auto' }]);
  const set = (i: number, patch: Partial<E.LabelSpec>) => (items.value = items.value.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <form
      class="label-list"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(items.value);
      }}
    >
      {items.value.map((it, i) => (
        <div class="row tight" key={i}>
          <input class="grow" value={it.text} placeholder={placeholder} onInput={(e) => set(i, { text: (e.target as HTMLInputElement).value })} onKeyDown={(e) => e.stopPropagation()} />
          <select value={it.side} onChange={(e) => set(i, { side: (e.target as HTMLSelectElement).value as E.LabelSpec['side'], off: undefined })} title="Position">
            {SIDES.map((sd) => (
              <option key={sd} value={sd}>
                {sd}
              </option>
            ))}
          </select>
          <button type="button" class="icon-btn small" title="Remove" aria-label="Remove" onClick={() => (items.value = items.value.filter((_, k) => k !== i))}>
            ✕
          </button>
        </div>
      ))}
      <div class="row">
        <button type="button" class="btn small" onClick={() => (items.value = [...items.value, { text: '', side: 'auto' }])}>
          + Add
        </button>
        <button class="btn small primary" type="submit">
          Apply
        </button>
      </div>
    </form>
  );
}

function ToolRow({ children }: { children: ComponentChildren }) {
  return <div class="insp-tools">{children}</div>;
}

function Tool({ title, icon, text, onClick, disabled, active, danger }: { title: string; icon: preact.JSX.Element; text: string; onClick: () => void; disabled?: boolean; active?: boolean; danger?: boolean }) {
  return (
    <button class={`insp-tool ${active ? 'active' : ''} ${danger ? 'danger' : ''}`} title={title} aria-label={title} disabled={disabled} onClick={onClick}>
      {icon}
      <span>{text}</span>
    </button>
  );
}

function getInterpPrefix(attr: string): 'i' | 'u' | null {
  const t = attr.trim();
  if (/^i([A-ZφΦπΠδΔ]|case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(t)) return 'i';
  if (/^u([A-ZφΦπΠδΔ]|case|pers|num|gen|phi|wh|neg|foc|class|anim|hum|eld|delta|pi)/i.test(t)) return 'u';
  return null;
}

function setInterpPrefix(attr: string, mode: 'i' | 'u'): string {
  const t = attr.trim();
  if (!t) return mode === 'u' ? 'uφ' : 'iφ';
  if (getInterpPrefix(t)) return mode + t.slice(1);
  return mode + t;
}

function nextArticulatedSeg(attr: string, op: '∧' | '∨'): string {
  const upper = attr.toUpperCase();
  const candidates = op === '∧' ? ['PART', 'SPKR', 'ADDR', 'PL', 'F'] : ['PL', 'PART', 'SPKR', 'ADDR', 'F'];
  for (const c of candidates) {
    if (!upper.includes(c)) return c;
  }
  return 'F';
}

function isFeatureGloballyDynamic(feat: DFeature, activeDyn: string[]): boolean {
  if (activeDyn.length === 0 || feat.valuation === 'unvalued') return false;
  if (feat.notation === 'sign' && feat.value === '-') return false;
  const rawAttr = feat.attr.trim();
  const lowAttr = rawAttr.toLowerCase();
  const na = getInterpPrefix(rawAttr) ? lowAttr.slice(1) : lowAttr;
  const val = (feat.value ?? '').trim();
  const isPhiOrPers = na === 'φ' || na === 'phi' || na === 'pers' || na === 'person';
  const isPhiOrNum = na === 'φ' || na === 'phi' || na === 'num' || na === 'number';
  for (const tok of activeDyn) {
    if (tok === 'part') {
      if (na === 'part' || na === 'participant') return true;
      if (isPhiOrPers && /\b[12](sg|pl|du)?\b|1|2/i.test(val)) return true;
    } else if (tok === 'spkr') {
      if (na === 'spkr' || na === 'speaker' || na === 'auth' || na === 'author') return true;
      if (isPhiOrPers && /\b1(sg|pl|du)?\b|1/i.test(val)) return true;
    } else if (tok === 'pl') {
      if (na === 'pl' || na === 'plural') return true;
      if (isPhiOrNum && /pl/i.test(val)) return true;
    } else if (na === tok || lowAttr === tok) {
      return true;
    }
  }
  return false;
}

/** Interactive list for marking each feature on a node as plain, unvalued (___), or valued,
 *  adapting to the active Agree feature representation when Agree mode is enabled. */
function FeatureEditor({ rawFeatures, disabled, onCommit }: { rawFeatures: string[]; disabled: boolean; onCommit: (text: string) => void }) {
  const parsed = rawFeatures.map(parseFeature);
  const showAgree = agreeEnabled.value;
  const agree = agreeSettings.value;
  const isDissociated = agree.interpretabilityLink === 'dissociated';
  const commitDrafts = (next: FeatureDraft[]) => {
    const serialized = next.map(formatFeature).filter(Boolean).join(', ');
    onCommit(serialized);
  };
  const toDrafts = (): FeatureDraft[] =>
    parsed.map((f) => ({
      attr: f.attr,
      valuation: f.valuation,
      value: f.value,
      checked: f.checked,
      notation: f.notation,
      intSpec: f.intSpec,
      satSpec: f.satSpec,
      deactSpec: f.deactSpec,
      resSpec: f.resSpec,
      horizon: f.horizon,
      dynamicUp: f.dynamicUp,
    }));
  const updateAt = (index: number, patch: Partial<FeatureDraft>) => {
    const next = toDrafts();
    const cur = next[index];
    if (!cur) return;
    const merged: FeatureDraft = { ...cur, ...patch };
    if (patch.valuation === 'valued' && !merged.value?.trim()) {
      merged.value = 'val';
      merged.notation = 'colon';
      merged.intSpec = undefined;
      merged.satSpec = undefined;
      merged.deactSpec = undefined;
      merged.resSpec = undefined;
    } else if (patch.valuation === 'unvalued') {
      merged.value = undefined;
      if (merged.notation !== 'box') merged.notation = 'colon';
    } else if (patch.valuation === 'unspecified') {
      merged.value = undefined;
      merged.notation = 'plain';
      merged.intSpec = undefined;
      merged.satSpec = undefined;
      merged.deactSpec = undefined;
      merged.resSpec = undefined;
    }
    // Under Chomsky biconditional (val ⇔ int), keep u/i prefix locked to valuation
    if (showAgree && !isDissociated && agree.valuationMechanism !== 'form-copy' && patch.valuation) {
      if (patch.valuation === 'unvalued') {
        merged.attr = setInterpPrefix(merged.attr, 'u');
      } else if (patch.valuation === 'valued' && merged.notation !== 'sign') {
        if (/^ucase$/i.test(merged.attr)) merged.attr = 'Case';
        else if (getInterpPrefix(merged.attr) === 'u') merged.attr = setInterpPrefix(merged.attr, 'i');
      }
    }
    if (patch.value !== undefined && merged.notation === 'sign' && patch.value !== '+' && patch.value !== '-') {
      merged.notation = 'colon';
    }
    next[index] = merged;
    commitDrafts(next);
  };
  const removeAt = (index: number) => {
    const next = toDrafts().filter((_, i) => i !== index);
    commitDrafts(next);
  };
  const addFeature = () => {
    const next = toDrafts();
    next.push({
      attr: 'uφ',
      valuation: 'unvalued',
      notation: 'colon',
      ...(showAgree && agree.probeModel === 'interaction-satisfaction' ? { intSpec: 'φ' } : {}),
    });
    commitDrafts(next);
  };
  const upsertChip = (chip: FeatureDraft) => {
    const next = toDrafts();
    const formatted = formatFeature(chip);
    if (next.some((f) => formatFeature(f) === formatted)) return;
    if (chip.notation === 'sign' && (chip.value === '+' || chip.value === '-')) {
      const idx = next.findIndex((f) => f.notation === 'sign' && f.attr.toLowerCase() === chip.attr.toLowerCase());
      if (idx >= 0) {
        next[idx] = chip;
        commitDrafts(next);
        return;
      }
    }
    const isCase = /^(u|i)?case$/i.test(chip.attr);
    if (isCase) {
      const idx = next.findIndex((f) => /^(u|i)?case$/i.test(f.attr));
      if (idx >= 0) {
        next[idx] = chip;
        commitDrafts(next);
        return;
      }
    }
    if (chip.attr === 'iφ' && chip.valuation === 'valued') {
      const idx = next.findIndex((f) => f.attr === 'iφ' && f.valuation === 'valued');
      if (idx >= 0) {
        next[idx] = chip;
        commitDrafts(next);
        return;
      }
    }
    next.push(chip);
    commitDrafts(next);
  };

  // Consistent Agree helpers independent of feature ontology
  const probeChips: { label: string; title: string; draft: FeatureDraft }[] = [
    agree.probeModel === 'interaction-satisfaction'
      ? { label: '+ uφ: _ [INT:φ]', title: 'Add insatiable I&S probe (uφ: _ INT:φ)', draft: { attr: 'uφ', valuation: 'unvalued', notation: 'colon', intSpec: 'φ' } }
      : { label: '+ uφ: _', title: 'Add unvalued φ-probe', draft: { attr: 'uφ', valuation: 'unvalued', notation: 'colon' } },
    { label: '+ uPers: _', title: 'Add unvalued Person probe', draft: { attr: 'uPers', valuation: 'unvalued', notation: 'colon' } },
    { label: '+ uNum: _', title: 'Add unvalued Number probe', draft: { attr: 'uNum', valuation: 'unvalued', notation: 'colon' } },
    { label: '+ uGen: _', title: 'Add unvalued Gender probe', draft: { attr: 'uGen', valuation: 'unvalued', notation: 'colon' } },
  ];
  if (agree.probeModel === 'articulated') {
    probeChips.push(
      { label: '+ uφ∧PART: _', title: 'Add conjunctive articulated probe (Hammerly 2024)', draft: { attr: 'uφ∧PART', valuation: 'unvalued', notation: 'colon' } },
      { label: '+ uPART∨PL: _', title: 'Add disjunctive articulated probe (Hammerly 2024)', draft: { attr: 'uPART∨PL', valuation: 'unvalued', notation: 'colon' } },
    );
  }
  if (agree.probeModel === 'probe-activation') {
    probeChips.push(
      { label: '+ uπ: _', title: 'Add Extended Person probe (Sichel & Toosarvandani 2025)', draft: { attr: 'uπ', valuation: 'unvalued', notation: 'colon' } },
    );
  }
  if (isDissociated || agree.valuationMechanism === 'sharing') {
    probeChips.push({ label: '+ iT: _', title: 'Add interpretable unvalued probe (Pesetsky & Torrego 2007)', draft: { attr: 'iT', valuation: 'unvalued', notation: 'colon' } });
  }
  if (agree.locality === 'horizons') {
    probeChips.push({
      label: `+ uφ⊣${agree.horizonCategory}: _`,
      title: `Add probe with category horizon ⊣${agree.horizonCategory} (Keine 2020)`,
      draft: { attr: 'uφ', valuation: 'unvalued', notation: 'colon', horizon: agree.horizonCategory },
    });
  }
  if (agree.agreeMoveTiming === 'georgi-pii' || agree.agreeMoveTiming === 'georgi-piii') {
    probeChips.push(
      { label: '+ •F•', title: 'Add final movement trigger (Georgi 2017)', draft: { attr: '•F•', valuation: 'unspecified', notation: 'plain' } },
      { label: '+ •EF•', title: 'Add intermediate edge feature (Georgi 2017)', draft: { attr: '•EF•', valuation: 'unspecified', notation: 'plain' } },
    );
  }

  const goalChips: { label: string; title: string; draft: FeatureDraft }[] = [
    { label: '+ iφ: 1SG', title: 'Add bundled 1SG value', draft: { attr: 'iφ', valuation: 'valued', value: '1SG', notation: 'colon' } },
    { label: '+ iφ: 2SG', title: 'Add bundled 2SG value', draft: { attr: 'iφ', valuation: 'valued', value: '2SG', notation: 'colon' } },
    { label: '+ iφ: 3SG', title: 'Add bundled 3SG value', draft: { attr: 'iφ', valuation: 'valued', value: '3SG', notation: 'colon' } },
    { label: '+ iφ: 3PL', title: 'Add bundled 3PL value', draft: { attr: 'iφ', valuation: 'valued', value: '3PL', notation: 'colon' } },
    { label: '+ [φ]', title: 'Add bare privative [φ] node (3rd person)', draft: { attr: 'φ', valuation: 'unspecified', notation: 'plain' } },
    { label: '+ [PART]', title: 'Add privative [PART] (participant)', draft: { attr: 'PART', valuation: 'unspecified', notation: 'plain' } },
    { label: '+ [SPKR]', title: 'Add privative [SPKR] (1st person)', draft: { attr: 'SPKR', valuation: 'unspecified', notation: 'plain' } },
    { label: '+ [ADDR]', title: 'Add privative [ADDR] (2nd person)', draft: { attr: 'ADDR', valuation: 'unspecified', notation: 'plain' } },
    { label: '+ [PL]', title: 'Add privative [PL] (plural)', draft: { attr: 'PL', valuation: 'unspecified', notation: 'plain' } },
    { label: '+ +PART', title: 'Add binary [+PART] (1st/2nd person)', draft: { attr: 'PART', valuation: 'valued', value: '+', notation: 'sign' } },
    { label: '+ -PART', title: 'Add binary [-PART] (3rd person)', draft: { attr: 'PART', valuation: 'valued', value: '-', notation: 'sign' } },
    { label: '+ +AUTH', title: 'Add binary [+AUTH] (1st person)', draft: { attr: 'AUTH', valuation: 'valued', value: '+', notation: 'sign' } },
    { label: '+ -AUTH', title: 'Add binary [-AUTH] (2nd/3rd person)', draft: { attr: 'AUTH', valuation: 'valued', value: '-', notation: 'sign' } },
    { label: '+ +PL', title: 'Add binary [+PL] (plural)', draft: { attr: 'PL', valuation: 'valued', value: '+', notation: 'sign' } },
    { label: '+ -PL', title: 'Add binary [-PL] (singular)', draft: { attr: 'PL', valuation: 'valued', value: '-', notation: 'sign' } },
  ];
  if (isDissociated) {
    goalChips.push({ label: '+ uT: PST', title: 'Add uninterpretable valued feature (Pesetsky & Torrego 2007)', draft: { attr: 'uT', valuation: 'valued', value: 'PST', notation: 'colon' } });
  }
  const showDynamicUp = showAgree && agree.probeModel === 'interaction-satisfaction';
  const activeDyn = showDynamicUp ? parseDynamicInteraction(agree.dynamicInteraction) : [];
  if (showDynamicUp) {
    goalChips.push(
      { label: '+ PART↑', title: 'Add target-side dynamic [PART]↑ (Deal 2025)', draft: { attr: 'PART', valuation: 'unspecified', notation: 'plain', dynamicUp: true } },
      { label: '+ SPKR↑', title: 'Add target-side dynamic [SPKR]↑ (Deal 2025)', draft: { attr: 'SPKR', valuation: 'unspecified', notation: 'plain', dynamicUp: true } },
      { label: '+ PL↑', title: 'Add target-side dynamic [PL]↑ (Deal 2025)', draft: { attr: 'PL', valuation: 'unspecified', notation: 'plain', dynamicUp: true } },
    );
  }
  if (agree.probeModel === 'probe-activation') {
    goalChips.push(
      { label: '+ [δ]', title: 'Add nominal [δ] feature (lexical DP, Sichel & Toosarvandani 2025)', draft: { attr: 'δ', valuation: 'unspecified', notation: 'plain' } },
      { label: '+ [π]', title: 'Add pronominal [π] feature (entails [δ])', draft: { attr: 'π', valuation: 'unspecified', notation: 'plain' } },
      { label: '+ [ANIM]', title: 'Add animate [ANIM] feature (entails [δ, π])', draft: { attr: 'ANIM', valuation: 'unspecified', notation: 'plain' } },
      { label: '+ [HUM]', title: 'Add human [HUM] feature (entails [δ, π, ANIM])', draft: { attr: 'HUM', valuation: 'unspecified', notation: 'plain' } },
      { label: '+ [ELD]', title: 'Add elder [ELD] feature (entails [δ, π, ANIM, HUM])', draft: { attr: 'ELD', valuation: 'unspecified', notation: 'plain' } },
    );
  }
  if (agree.defectiveGoals === 'incorporate') {
    goalChips.push({ label: '+ CL', title: 'Mark defective goal / clitic for incorporation (Roberts 2010)', draft: { attr: 'CL', valuation: 'unspecified', notation: 'plain' } });
  }

  const showCaseChips =
    agree.caseDiscrimination !== 'none' ||
    parseCaseAssignment(agree.caseAssignment).length > 0 ||
    agree.activityCondition === 'active-only' ||
    agree.personLicensing === 'case-filter';

  return (
    <div class="feat-editor" data-testid="feature-editor">
      {parsed.length > 0 && (
        <div class="feat-list">
          {parsed.map((feat, i) => {
            const isSign = feat.notation === 'sign' && (feat.value === '+' || feat.value === '-');
            const interp = getInterpPrefix(feat.attr);
            const showInterpToggle = showAgree && isDissociated && agree.valuationMechanism !== 'form-copy' && !isSign;
            const showIS = feat.valuation === 'unvalued' && (agree.probeModel === 'interaction-satisfaction' || !!feat.intSpec || !!feat.satSpec);
            const showArt = feat.valuation === 'unvalued' && agree.probeModel === 'articulated';
            const showDeact = feat.valuation === 'unvalued' && (agree.probeModel === 'articulated' || !!feat.deactSpec);
            const showRes = feat.valuation === 'unvalued' && ((agree.probeModel !== 'single' && !agree.featureGluttony) || !!feat.resSpec);
            const showHorizon = feat.valuation === 'unvalued' && (agree.locality === 'horizons' || !!feat.horizon);
            const satDisplay =
              feat.satSpec && feat.satSpec.toUpperCase() !== 'INSATIABLE'
                ? feat.satSpec.replace(/\+/g, ', ')
                : '';
            return (
              <div key={`${i}:${feat.raw}`} class={`feat-item feat-${feat.valuation}`}>
                <div class="feat-top">
                  {isSign && (
                    <button
                      type="button"
                      class="icon-btn small feat-sign-btn"
                      title="Flip polarity (+ / −)"
                      aria-label={`Flip polarity on feature ${i + 1}`}
                      disabled={disabled}
                      onClick={() => updateAt(i, { value: feat.value === '+' ? '-' : '+', notation: 'sign' })}
                    >
                      {feat.value === '+' ? '+' : '−'}
                    </button>
                  )}
                  <input
                    class="feat-attr"
                    aria-label={`Feature ${i + 1} name`}
                    defaultValue={feat.attr}
                    placeholder="uφ, Case, T"
                    disabled={disabled}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                    }}
                    onBlur={(e) => {
                      const v = (e.currentTarget as HTMLInputElement).value.trim();
                      if (v && v !== feat.attr) updateAt(i, { attr: v });
                      else if (!v) removeAt(i);
                    }}
                  />
                  {feat.valuation === 'valued' && !isSign && (
                    <input
                      class="feat-val"
                      aria-label={`Feature ${i + 1} value`}
                      defaultValue={feat.value ?? ''}
                      placeholder="3SG, NOM, +"
                      disabled={disabled}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                      }}
                      onBlur={(e) => {
                        const v = (e.currentTarget as HTMLInputElement).value.trim();
                        if (v !== (feat.value ?? '')) updateAt(i, { value: v || 'val' });
                      }}
                    />
                  )}
                  {feat.valuation === 'unvalued' && (
                    <span class="feat-slot-badge" title="Unvalued feature">___</span>
                  )}
                  {showDynamicUp && feat.valuation !== 'unvalued' && (() => {
                    const isGlobalDyn = isFeatureGloballyDynamic(feat, activeDyn);
                    const isDynOn = !!feat.dynamicUp || isGlobalDyn;
                    const dynTitle = isGlobalDyn
                      ? feat.dynamicUp
                        ? 'Dynamic globally via Agree → Dynamic interaction (click to remove explicit ↑)'
                        : 'Dynamic globally via Agree → Dynamic interaction'
                      : feat.dynamicUp
                        ? 'Remove dynamic interaction marker (↑)'
                        : 'Dynamic interaction trigger (↑, Deal 2025)';
                    return (
                      <button
                        type="button"
                        class={`icon-btn small feat-strike-btn ${isDynOn ? 'on' : ''} ${isGlobalDyn ? 'global-dyn' : ''}`}
                        data-global-dynamic={isGlobalDyn ? 'true' : undefined}
                        title={dynTitle}
                        aria-label={`Toggle dynamic interaction ↑ on feature ${i + 1}`}
                        disabled={disabled || (isGlobalDyn && !feat.dynamicUp)}
                        onClick={() => updateAt(i, { dynamicUp: !feat.dynamicUp })}
                      >
                        ↑
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    class={`icon-btn small feat-strike-btn ${feat.checked ? 'on' : ''}`}
                    title={feat.checked ? 'Unmark checked (remove strike-through)' : 'Mark checked / deleted (strike-through)'}
                    aria-label={`Toggle checked on feature ${i + 1}`}
                    disabled={disabled}
                    onClick={() => updateAt(i, { checked: !feat.checked })}
                  >
                    <s>F</s>
                  </button>
                  <button
                    type="button"
                    class="icon-btn small"
                    title="Remove feature"
                    aria-label={`Remove feature ${i + 1}`}
                    disabled={disabled}
                    onClick={() => removeAt(i)}
                  >
                    ✕
                  </button>
                </div>
                <div class="seg small feat-val-seg" role="group" aria-label={`Valuation of feature ${i + 1}`}>
                  <button
                    type="button"
                    class={feat.valuation === 'unspecified' ? 'on' : ''}
                    disabled={disabled}
                    title="Plain unmarked feature"
                    onClick={() => updateAt(i, { valuation: 'unspecified' })}
                  >
                    Plain
                  </button>
                  <button
                    type="button"
                    class={`feat-btn-unvalued ${feat.valuation === 'unvalued' ? 'on' : ''}`}
                    disabled={disabled}
                    title="Unvalued feature (writes F: _, renders F: ___)"
                    onClick={() => updateAt(i, { valuation: 'unvalued' })}
                  >
                    Unvalued
                  </button>
                  <button
                    type="button"
                    class={`feat-btn-valued ${feat.valuation === 'valued' ? 'on' : ''}`}
                    disabled={disabled}
                    title="Valued feature (writes F: val)"
                    onClick={() => updateAt(i, { valuation: 'valued' })}
                  >
                    Valued
                  </button>
                </div>
                {showInterpToggle && (
                  <div class="seg small feat-interp-seg" role="group" aria-label={`Interpretability of feature ${i + 1}`}>
                    <button
                      type="button"
                      data-testid={`feat-interp-i-${i}`}
                      class={interp === 'i' ? 'on' : ''}
                      disabled={disabled}
                      title="Interpretable (adds i prefix in tree)"
                      onClick={() => updateAt(i, { attr: setInterpPrefix(feat.attr, 'i') })}
                    >
                      Int (i)
                    </button>
                    <button
                      type="button"
                      data-testid={`feat-interp-u-${i}`}
                      class={interp === 'u' ? 'on' : ''}
                      disabled={disabled}
                      title="Uninterpretable (adds u prefix in tree)"
                      onClick={() => updateAt(i, { attr: setInterpPrefix(feat.attr, 'u') })}
                    >
                      Unint (u)
                    </button>
                  </div>
                )}
                {showArt && (
                  <div class="feat-art-row">
                    <button
                      type="button"
                      class="btn small"
                      data-testid={`feat-art-and-${i}`}
                      disabled={disabled}
                      title="Append conjunct segment (∧) to this articulated probe"
                      onClick={() => updateAt(i, { attr: `${feat.attr}∧${nextArticulatedSeg(feat.attr, '∧')}` })}
                    >
                      + ∧
                    </button>
                    <button
                      type="button"
                      class="btn small"
                      data-testid={`feat-art-or-${i}`}
                      disabled={disabled}
                      title="Append disjunct segment (∨) to this articulated probe"
                      onClick={() => updateAt(i, { attr: `${feat.attr}∨${nextArticulatedSeg(feat.attr, '∨')}` })}
                    >
                      + ∨
                    </button>
                    <span class="hint"><code>uφ∧PART: _</code> or <code>uPART∨PL: _</code></span>
                  </div>
                )}
                {(showIS || showDeact || showRes || showHorizon) && (
                  <div class="feat-agree-meta">
                    {showIS && (
                      <>
                        <label class="feat-meta-field">
                          <span>INT</span>
                          <input
                            type="text"
                            aria-label={`Interaction spec on feature ${i + 1}`}
                            defaultValue={(feat.intSpec ?? '').replace(/\+/g, ', ')}
                            placeholder="φ (comma-separated)"
                            disabled={disabled}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                            }}
                            onBlur={(e) => {
                              const cleaned = (e.currentTarget as HTMLInputElement).value
                                .split(/[+,]/)
                                .map((x) => x.trim())
                                .filter(Boolean)
                                .join('+');
                              updateAt(i, { intSpec: cleaned || undefined });
                            }}
                          />
                        </label>
                        <label class="feat-meta-field">
                          <span>SAT</span>
                          <input
                            type="text"
                            aria-label={`Satisfaction spec on feature ${i + 1}`}
                            defaultValue={satDisplay}
                            placeholder="empty = insatiable"
                            disabled={disabled}
                            onKeyDown={(e) => {
                              e.stopPropagation();
                              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
                            }}
                            onBlur={(e) => {
                              const cleaned = (e.currentTarget as HTMLInputElement).value
                                .split(/[+,]/)
                                .map((x) => x.trim())
                                .filter(Boolean)
                                .join('+');
                              updateAt(i, { satSpec: cleaned || undefined });
                            }}
                          />
                        </label>
                      </>
                    )}
                    {showDeact && (
                      <label class="feat-meta-field">
                        <span>Deact</span>
                        <select
                          aria-label={`Deactivation mode on feature ${i + 1}`}
                          value={feat.deactSpec ?? ''}
                          disabled={disabled}
                          onChange={(e) => updateAt(i, { deactSpec: (e.currentTarget.value || undefined) as FeatureDraft['deactSpec'] })}
                        >
                          <option value="">Default ({agree.articulatedDeactivation === 'all-or-nothing' ? 'all' : 'some'})</option>
                          <option value="some">Some-is-enough</option>
                          <option value="all">All-or-nothing</option>
                        </select>
                      </label>
                    )}
                    {showRes && (
                      <label class="feat-meta-field">
                        <span>Multi-goal</span>
                        <select
                          aria-label={`Multi-goal realization on feature ${i + 1}`}
                          value={feat.resSpec ?? ''}
                          disabled={disabled}
                          onChange={(e) => updateAt(i, { resSpec: (e.currentTarget.value || undefined) as FeatureDraft['resSpec'] })}
                        >
                          <option value="">Separate</option>
                          <option value="cumulative">Cumulative</option>
                          <option value="marked">Most marked</option>
                        </select>
                      </label>
                    )}
                    {showHorizon && (
                      <label class="feat-meta-field">
                        <span>Horizon</span>
                        <select
                          aria-label={`Horizon category on feature ${i + 1}`}
                          value={feat.horizon ?? ''}
                          disabled={disabled}
                          onChange={(e) => updateAt(i, { horizon: e.currentTarget.value || undefined })}
                        >
                          <option value="">Default (⊣{agree.horizonCategory})</option>
                          <option value="CP">⊣CP</option>
                          <option value="TP">⊣TP</option>
                          <option value="vP">⊣vP</option>
                          <option value="PP">⊣PP</option>
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div class="row wrap feat-add-row">
        <button type="button" class="btn small" data-testid="add-feature" disabled={disabled} onClick={addFeature} title="Add a feature (adjust Plain / Unvalued / Valued and options inside)">
          + Feature
        </button>
      </div>
      {showAgree && (
        <div class="feat-agree-box" data-testid="agree-feature-helpers">
          <div class="feat-agree-title">Agree helpers</div>
          <div class="feat-chip-row">
            {probeChips.map((ch) => (
              <button key={ch.label} type="button" class="feat-chip" disabled={disabled} title={ch.title} onClick={() => upsertChip(ch.draft)}>
                {ch.label}
              </button>
            ))}
          </div>
          <div class="feat-chip-row">
            {goalChips.map((ch) => (
              <button key={ch.label} type="button" class="feat-chip" disabled={disabled} title={ch.title} onClick={() => upsertChip(ch.draft)}>
                {ch.label}
              </button>
            ))}
          </div>
          {showCaseChips && (
            <div class="feat-chip-row">
              {[
                { label: '+ uCase: _', title: 'Add unvalued Case feature', draft: { attr: 'uCase', valuation: 'unvalued' as const, notation: 'colon' as const } },
                { label: '+ Case: NOM', title: 'Add nominative Case (unmarked)', draft: { attr: 'Case', valuation: 'valued' as const, value: 'NOM', notation: 'colon' as const } },
                { label: '+ Case: ACC', title: 'Add accusative Case (dependent)', draft: { attr: 'Case', valuation: 'valued' as const, value: 'ACC', notation: 'colon' as const } },
                { label: '+ Case: ERG', title: 'Add ergative Case (structural/dependent)', draft: { attr: 'Case', valuation: 'valued' as const, value: 'ERG', notation: 'colon' as const } },
                { label: '+ Case: DAT', title: 'Add dative Case (structural/dependent)', draft: { attr: 'Case', valuation: 'valued' as const, value: 'DAT', notation: 'colon' as const } },
              ].map((ch) => (
                <button key={ch.label} type="button" class="feat-chip" disabled={disabled} title={ch.title} onClick={() => upsertChip(ch.draft)}>
                  {ch.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div class="feat-guide">
        <p>
          <strong>Syntax:</strong>{' '}
          <code>uφ: _</code> / <code>uPers: _</code> / <code>uNum: _</code> (unvalued probe),{' '}
          <code>iφ: 3SG</code> (bundled), <code>φ, PART, SPKR, ADDR, PL</code> (privative),{' '}
          <code>+PART, -AUTH, -PL</code> (binary), <code>~~…~~</code> (checked/deleted).
        </p>
        <p>
          <strong>Per-probe modifiers:</strong>{' '}
          <code>INT:φ SAT:PART</code> (comma-separated in inputs; saved as <code>+</code>; empty <code>SAT</code> = insatiable),{' '}
          <code>PART↑</code> (dynamic trigger), <code>uφ∧PART: _</code> / <code>uPART∨PL: _</code> (articulated; ASCII <code>&amp;</code>/<code>|</code> also accepted),{' '}
          <code>DEACT:some|all</code>, <code>RES:separate|cumulative|marked</code>, <code>uφ⊣CP: _</code> (horizon), <code>CL</code> (defective goal).
        </p>
        <p>
          <strong>Depends on Agree tab:</strong>{' '}
          <em>Interpretability &amp; valuation</em> shows/hides <code>i</code>/<code>u</code> toggles;{' '}
          <em>Probe architecture</em> switches <code>INT</code>/<code>SAT</code> + <code>↑</code> (I&amp;S) vs. <code>∧</code>/<code>∨</code> + <code>DEACT</code> (Articulated) vs. Extended Person <code>[δ], [π], [ANIM], [HUM], [ELD]</code> (Probe Activation) and <code>Multi-goal</code>;{' '}
          <em>Locality</em> shows <code>⊣XP</code> horizons; <em>Defective goals</em> adds <code>+ CL</code>; Case/Activity settings add Case chips; <em>Agree vs. Move timing</em> adds <code>•F•</code>/<code>•EF•</code>.
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ node */

function NodePanel({ n }: { n: DNode }) {
  const disabled = !n.src || !editable.value;
  const srcNode = n.src?.kind === 'node' ? n.src : n.parents[0]?.src?.kind === 'node' ? n.parents[0].src : null;
  const inChain = !!(n.chainRef || n.id);
  const overt = !n.copy && !n.trace;
  const ref = A.chainRef(n);
  /** inside a lower position of a chain: triangle and colour apply to this position only */
  const linked = A.linkedBranchOf(n);
  // a position of a chain (or inside one): edits go to this copy only, or to all copies
  const inst = A.instanceOf(n);
  const scopeThis = !!inst && A.copyScope.value === 'this';
  const own = scopeThis ? A.posStyle(A.positionAt(n))?.mods : undefined;
  /** this copy: what it has of its own, else what all share */
  const pick = <T,>(mine: T | undefined, shared: T): T => (scopeThis && A.positionAt(n) && mine !== undefined ? mine : shared);
  const focus = useSignal(0);
  // a double-click, Enter or a new node: type the label right away (each request once)
  useSignalEffect(() => {
    const f = focusLabel.value;
    if (f && f.key === n.key && f.id !== focusConsumed) {
      focusConsumed = f.id;
      focus.value = f.id;
    }
  });
  const labelValue = n.kind==='leaf'&&n.src?.kind==='node' ? n.src.opts?.spell??plain(n.label) : n.src ? (n.src.kind === 'leaf' ? n.src.text : n.src.label.replace(/~/g, ' ')) : plain(n.label);
  const kind = n.kind === 'leaf' ? 'Expression' : n.trace ? 'Trace' : n.copy ? 'Silent copy' : 'Node';
  return (
    <div class="insp-panel">
      <header class="insp-head">
        <h2>{kind}</h2>
        {inChain && <span class="chip" title="A position of a movement chain">#{n.chainRef?.id ?? n.id}{n.chainRef ? `/${n.chainRef.occ}` : ''}</span>}
      </header>
      {inst && (
        <div class="scope">
          <span class="end-lbl">Apply to</span>
          <div class="seg small grow">
            <button class={A.copyScope.value === 'this' ? 'on' : ''} onClick={() => (A.copyScope.value = 'this')} title="Colour, triangle, features, meaning, notes and the edge of this copy only">
              This copy #{inst.chainRef!.id}/{inst.chainRef!.occ}
            </button>
            <button class={A.copyScope.value === 'all' ? 'on' : ''} onClick={() => (A.copyScope.value = 'all')} title="The constituent: every copy of it">
              All copies
            </button>
          </div>
        </div>
      )}
      {n.synthetic && !inst && <p class="hint">{t('syntheticNode')}</p>}
      {linked && (
        <div class="linked-note" style={{ borderColor: 'currentColor' }}>
          <span>
            {linked.root === n ? 'A linked branch' : 'Inside a linked branch'} · {linkCounts.value.get(linked.group) ?? 1} copies: what changes {linked.root === n ? 'inside it' : 'here'} changes in all of them; sisters, mothers and moving the branch are free.
          </span>
          {linked.root === n && (
            <button class="btn small" onClick={() => A.unlinkBranch(n)}>
              Unlink
            </button>
          )}
        </div>
      )}
      <TextField key={n.key} label={n.kind === 'leaf' ? 'Expression' : 'Label'} value={labelValue} live autoFocusOn={focus.value} onCommit={(v) => A.renameNode(n, v)} placeholder={n.kind === 'leaf' ? 'words' : 'e.g. DP, T′, V_i'} />
      {n.kind === 'phrase' && !n.synthetic && n.src?.kind === 'node' && (
        <div class="expression-field">
          <TextField
            key={'x' + n.key}
            label="Expression (its words or morpheme)"
            value={n.src.opts?.spell ?? (n.src.children.find((c) => c.kind === 'leaf') as { text: string } | undefined)?.text ?? ''}
            live
            placeholder="e.g. student, -s, ∅"
            onCommit={(v) => A.setExpression(n, v)}
          />
          <label class="row hint"><input type="checkbox" aria-label="Failed expression" checked={n.src.opts?.spellfail === 'yes'} onChange={(e) => A.setOption(n, 'spellfail', e.currentTarget.checked ? 'yes' : null)} /> Failed expression</label>
          {(n.src.children.some((c) => c.kind !== 'leaf') || n.src.opts?.spell !== undefined || n.src.opts?.spellfail === 'yes') && <label class="insp-field"><span>Expression side</span><select aria-label="Expression side" value={n.src.opts?.spellside ?? 'auto'} onChange={(e) => A.setOption(n, 'spellside', e.currentTarget.value === 'auto' ? null : e.currentTarget.value)}><option value="auto">Automatic (free side)</option><option value="left">Left: expression ⇐</option><option value="right">Right: ⇒ expression</option></select></label>}
        </div>
      )}
      <ToolRow>
        <Tool title={t('addChild')} icon={<IChild />} text="New daughter" disabled={disabled} onClick={() => A.addChild(n)} />
        <Tool title={t('addSister')} icon={<ISister />} text="New sister" disabled={disabled || !n.parents.length} onClick={() => A.addSister(n)} />
        <Tool title="Remerge a constituent as daughter" icon={<ICopyNode />} text="Remerged daughter" disabled={disabled} onClick={()=>A.startPick('daughter',n)}/>
        <Tool title="Remerge a constituent as sister" icon={<ICopyNode />} text="Remerged sister" disabled={disabled||!n.parents.length} onClick={()=>A.startPick('sister',n)}/>
        <Tool title="Add a mother above (M)" icon={<IMother />} text="Mother" disabled={disabled} onClick={() => A.addMother(n)} />
        <Tool
          title={scopeThis ? 'Triangle over this copy only (the other copies stay as they are)' : t('triangle')}
          icon={<ITriangle />}
          text="Triangle"
          disabled={disabled && !scopeThis}
          active={scopeThis ? !!inst?.triangle : !!n.triangle || !!n.parents[0]?.triangle}
          onClick={() => A.toggleTriangle(n)}
        />
        <Tool title="Draw an arrow from here, then click the target (W)" icon={<IArrowTool />} text="Arrow" onClick={() => A.startArrow(n)} />
        <Tool title={t('delete')} icon={<ITrash />} text="Delete" danger disabled={disabled} onClick={() => A.deleteNode(n)} />
      </ToolRow>

      {n.kind === 'phrase' && (
        <Group title="Branching" hint="Swaps the two daughters">
          <div class="row tight">
            <button class="btn small" onClick={() => A.restructure(n, 'left')} disabled={disabled} title="[XP X [Z]] → [XP [Z] X]">
              ← left
            </button>
            <button class="btn small" onClick={() => A.restructure(n, 'right')} disabled={disabled} title="[XP [Z] X] → [XP X [Z]]">
              right →
            </button>
          </div>
        </Group>
      )}

      <Group title="Movement">
        {inChain && (
          <button class="btn small" onClick={() => A.togglePronounce(n)}>
            {overt ? 'Silence this position' : 'Pronounce this position'}
          </button>
        )}
        {ref && (
          <TextField
            key={'as' + n.key}
            label="Pronounced as (other words, e.g. a pronoun copy)"
            value={ref.text ?? ''}
            placeholder="e.g. zij | she   (empty = the same words)"
            onCommit={(v) => A.setPronounceAs(n, v.trim() ? v : null)}
          />
        )}
        {(() => {
          const headTarget = n.headParts && n.headParts.length > 1 ? n : n.kind === 'leaf' && n.parents[0]?.headParts && n.parents[0].headParts.length > 1 ? n.parents[0] : null;
          if (!headTarget?.headParts) return null;
          const parts = headTarget.headParts;
          const keys = parts.map((p) => p.key);
          const headDisabled = !headTarget.src || !editable.value;
          const move = (i: number, delta: number) => {
            const j = i + delta;
            if (j < 0 || j >= keys.length) return;
            const next = [...keys];
            [next[i], next[j]] = [next[j], next[i]];
            A.setHeadOrder(headTarget, next);
          };
          return (
            <div class="head-order" data-testid="head-order">
              <div class="head-order-head">
                <span class="end-lbl">Head order</span>
                <span class="chip">{parts.map((p) => p.label).join('+')}</span>
              </div>
              <div class="head-order-list">
                {parts.map((p, i) => (
                  <div key={p.key} class="head-order-item">
                    <span class="head-order-label">
                      <strong>{p.label}</strong>
                      {p.words.length > 0 && <small>{p.words.join(' ')}</small>}
                    </span>
                    <button class="btn small" disabled={headDisabled || i === 0} aria-label={`Move ${p.label} left`} title="Move left" onClick={() => move(i, -1)}>
                      ←
                    </button>
                    <button class="btn small" disabled={headDisabled || i === parts.length - 1} aria-label={`Move ${p.label} right`} title="Move right" onClick={() => move(i, 1)}>
                      →
                    </button>
                  </div>
                ))}
              </div>
              <div class="row wrap">
                <button class="btn small" disabled={headDisabled} onClick={() => A.setHeadOrder(headTarget, [...keys].reverse())}>
                  ⇄ Reverse order
                </button>
                {headTarget.headOrderCustom && (
                  <button class="btn small" disabled={headDisabled} onClick={() => A.setHeadOrder(headTarget, null)}>
                    ↺ Merge order
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </Group>

      <Group title="Features and meaning">
        <TextField key={'f' + n.key + scopeThis} label="Features, separated by commas" value={pick(own?.features?.join(', '), srcNode?.features?.join(', ') ?? '')} placeholder="uφ: _, iφ: 3SG, EPP" onCommit={(v) => A.setFeatures(n, v)} />
        <FeatureEditor
          rawFeatures={pick(own?.features, srcNode?.features ?? []) ?? []}
          disabled={disabled && !scopeThis}
          onCommit={(v) => A.setFeatures(n, v)}
        />
        <TextField key={'m' + n.key + scopeThis} mono label="Meaning: formula : type" value={pick(own?.sem ?? (scopeThis ? A.chainRef(n)?.sem : undefined), srcNode?.sem ?? '')} placeholder="lambda x_e. cat(x) : <e,t>" onCommit={(v) => A.setMeaning(n, v)} />
        {n.sem?.computed && n.sem.source && (
          <button class="btn small" onClick={() => A.keepComputedMeaning(n)} title={n.sem.source}>
            Write the computed meaning into the code
          </button>
        )}
        {n.sem?.error && <p class="pop-error">{n.sem.error}</p>}
      </Group>

      <Group title="Notes beside the node">
        <LabelList
          key={'n' + n.key + scopeThis + (srcNode?.notes?.length ?? 0) + (own?.notes?.length ?? 0)}
          initial={(scopeThis && A.positionAt(n) ? own?.notes ?? [] : srcNode?.notes ?? []).map((x) => ({ text: x.text, side: x.side, off: x.off }))} placeholder="e.g. focus, [+wh], ✓" onApply={(l) => A.setNotes(n, l)} />
      </Group>

      <Group title="Copy and paste" hint="A pasted copy is a constituent of its own (its #ids are renamed), not one more position of the original">
        <div class="row wrap">
          <button class="btn small" disabled={!n.src} onClick={() => A.copyNode(n, false, false, true) && showToast('Copied.')} title="Ctrl+C">
            Copy
          </button>
          <button class="btn small" disabled={disabled || n.kind === 'leaf'} onClick={() => A.copyNode(n, true, false, true) && showToast('Copied as a linked branch: paste it anywhere, the copies stay in sync.')} title="Pasted, it stays linked: what changes inside one copy changes in all">
            Copy linked
          </button>
          <button class="btn small" disabled={disabled} onClick={() => A.cutNode(n)} title="Ctrl+X">
            Cut
          </button>
          <button class="btn small" disabled={disabled} onClick={() => A.duplicateNode(n)} title="Ctrl+D: a copy right after it">
            Duplicate
          </button>
        </div>
        {A.clip.value && (
          <div class="row wrap">
            <button class="btn small" disabled={disabled} onClick={() => A.paste(A.clip.value, n, 'daughter')} title="Ctrl+V">
              Paste as daughter
            </button>
            <button class="btn small" disabled={disabled || !n.parents.length} onClick={() => A.paste(A.clip.value, n, 'sister')} title="Ctrl+Shift+V">
              as sister
            </button>
            <button class="btn small" onClick={() => A.paste(A.clip.value, null)} title="Ctrl+V with nothing selected">
              as a new tree
            </button>
          </div>
        )}
      </Group>

    </div>
  );
}

/* ------------------------------------------------------------ arrow */

function ArrowPanel({ a, index }: { a: DArrow; index: number }) {
  const up = (p: Parameters<typeof A.updateArrow>[1]) => A.updateArrow(a, p);
  const kind = M.arrowKind(a);
  const movement = kind === 'movement';
  const initial = (a.src?.labels ?? []).map((l) => ({ text: l.text, side: l.side, off: l.off }));
  const nVia = a.via?.length ?? 0;
  return (
    <div class="insp-panel">
      <header class="insp-head">
        <h2>Arrow</h2>
        {a.auto && <span class="chip">automatic</span>}
        {a.plain && <span class="chip">plain</span>}
        {a.agree && <span class="chip chip-agree">agreement</span>}
        {a.failed && <span class="chip chip-fail">failed</span>}
      </header>
      <Group title="Meaning" hint="Movement is written in the tree; Agreement marks an Agree relation (dashed by default, without moving either constituent)">
        <div class="seg small">
          <button class={kind === 'plain' ? 'on' : ''} onClick={() => M.setArrowKind(a, 'plain')} title="Just an arrow from node to node: nothing moves">
            Just an arrow
          </button>
          <button class={kind === 'movement' ? 'on' : ''} onClick={() => M.setArrowKind(a, 'movement')} title="Phrases (or heads) of one category become copies; heads of different categories: head movement">
            Movement
          </button>
          <button class={kind === 'agree' ? 'on' : ''} onClick={() => M.setArrowKind(a, 'agree')} title="Syntactic Agree relation between probe and goal (dashed by default; neither endpoint moves)">
            Agreement
          </button>
        </div>
        {movement && (
          <p class="hint">
            {a.chain ? `Phrasal movement: positions ${a.chain.from} → ${a.chain.to} of #${a.chain.id}.` : 'Head movement: the source is struck through, the target shows the complex head.'}
          </p>
        )}
        {kind === 'agree' && (
          <>
            <p class="hint">
              Agreement (Agree) relation between two constituents (dashed by default; does not move either endpoint).
            </p>
            <label class="toggle" title="Mark this Agree attempt as failed (crossed out on the arrow)">
              <input type="checkbox" checked={!!a.failed} onChange={(e) => up({ failed: (e.currentTarget as HTMLInputElement).checked || undefined })} />
              <span class="track" aria-hidden="true"><span class="thumb" /></span>
              <span>Failed (crossed out)</span>
            </label>
          </>
        )}
      </Group>
      <Group title="Leaves and enters" hint="By default the arrow takes the sides that touch nothing; below first">
        {(['out', 'in'] as const).map((k) => (
          <div class="row tight" key={k}>
            <span class="end-lbl">{k === 'out' ? 'Leaves' : 'Enters'}</span>
            <div class="seg small grow">
              {(['auto', 'below', 'above', 'left', 'right'] as const).map((side) => {
                const cur = (k === 'out' ? a.outSide : a.inSide) ?? 'auto';
                return (
                  <button key={side} class={cur === side ? 'on' : ''} onClick={() => up(k === 'out' ? { outSide: side === 'auto' ? undefined : side, via: undefined } : { inSide: side === 'auto' ? undefined : side, via: undefined })}>
                    {side === 'auto' ? 'best' : side}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </Group>
      {(hasOnlyExponent(a.from) || hasOnlyExponent(a.to)) && (
        <Group title="Ends" hint="Where the arrow leaves and enters a node that has only a word or a morpheme">
          {hasOnlyExponent(a.from) && (
            <div class="row tight">
              <span class="end-lbl">From</span>
              <div class="seg small grow">
                <button class={a.fromAt !== 'node' ? 'on' : ''} onClick={() => up({ fromAt: undefined })} title="From under its word or morpheme">
                  the word
                </button>
                <button class={a.fromAt === 'node' ? 'on' : ''} onClick={() => up({ fromAt: 'node' })} title="From the side of the node's label">
                  the node {plain(a.from.label)}
                </button>
              </div>
            </div>
          )}
          {hasOnlyExponent(a.to) && (
            <div class="row tight">
              <span class="end-lbl">To</span>
              <div class="seg small grow">
                <button class={a.toAt !== 'node' ? 'on' : ''} onClick={() => up({ toAt: undefined })} title="Into the bottom of its word or morpheme">
                  the word
                </button>
                <button class={a.toAt === 'node' ? 'on' : ''} onClick={() => up({ toAt: 'node' })} title="Into the side of the node's label">
                  the node {plain(a.to.label)}
                </button>
              </div>
            </div>
          )}
        </Group>
      )}
      <button class="btn small" title="Swap source and target" onClick={() => M.reverseArrow(a)}>⇄ Reverse</button>
      <Group title="Shape">
        <p class="hint">
          {nVia ? `${nVia} bend point${nVia > 1 ? 's' : ''}: drag a round handle to move it, double-click it to remove it.` : 'Drag the round handle to bend the arrow. Double-click the arrow to add bend points.'}
        </p>
        <div class="row tight">
          <button class="btn small" disabled={!nVia && !a.bend[0] && !a.bend[1]} onClick={() => up({ bend: [0, 0], via: undefined })} title={t('arrowResetBend')}>
            ⟲ Automatic shape
          </button>
        </div>
      </Group>
      <Group title="Labels">
        <LabelList key={index + ':' + initial.length} initial={initial} placeholder={t('arrowLabel')} onApply={(l) => up({ labels: l.filter((x) => x.text.trim()).map((x) => ({ ...x, span: { from: 0, to: 0 } })) })} />
      </Group>
      <div class="row wrap">
        {movement ? (
          <>
            <button class="btn small danger-btn" onClick={() => M.deleteArrow(a, false)} title="Only the arrow goes; the movement stays (Delete)">
              <ITrash size={15} /> Delete arrow, keep movement
            </button>
            <button class="btn small danger-btn" onClick={() => M.deleteArrow(a, true)} title="The movement is undone: the lower copy becomes a constituent of its own, the head stays in place">
              <ITrash size={15} /> Delete with movement
            </button>
          </>
        ) : (
          <button class="btn small danger-btn" onClick={() => M.deleteArrow(a)}>
            <ITrash size={15} /> Delete arrow
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ note / arrow label */

function LabelPanel({ text, sel }: { text: string; sel: { label: 'note' | 'arrow'; owner: string | number; index: number } }) {
  return (
    <div class="insp-panel">
      <header class="insp-head">
        <h2>{sel.label === 'note' ? 'Note' : 'Arrow label'}</h2>
      </header>
      <TextField label="Text (Markdown: **bold**, *italic*)" value={text} autoFocusOn={1} onCommit={(v) => A.editLabel(sel.label, sel.owner, sel.index, v)} />
      <p class="hint">Drag the label on the tree to move it.</p>
      <div class="row">
        <button
          class="btn small danger-btn"
          onClick={() => {
            A.editLabel(sel.label, sel.owner, sel.index, null);
            selection.value = null;
          }}
        >
          <ITrash size={15} /> Delete label
        </button>
      </div>
    </div>
  );
}
