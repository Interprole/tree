import * as A from './actions';
import type { AArrow, ANode, ARef } from './core/ast';
import { buildTree, defaultBuildOptions } from './core/build';
import * as E from './core/edits';
import { diffChange } from './core/format';
import { stripLinks } from './core/links';
import type { DArrow, DNode } from './core/model';
import { analyseLabel } from './core/modes';
import { parse, walkAst } from './core/parser';
import { parseRich } from './core/richtext';
import { build, doc, editable, selection, showToast, source } from './state';

/**
 * Arrows and movement. A new arrow is just an arrow (plain). Making it movement writes the
 * movement into the tree: two constituents of the same category become positions of one chain
 * (copies); two heads of different categories, head movement (;to= on the moved head). The arrow
 * line then only styles the movement's arrow, or hides it (hide) / shows it (visible) against the
 * setting for that kind of arrows.
 */

const cat = (n: ANode) => analyseLabel(parseRich(n.label, { primes: true }));
const isHead = (n: ANode) => n.children.every((c) => c.kind === 'leaf') && cat(n).level === 0;

/** the arrow is drawn by itself for this kind of movement (the global switch) */
const arrowsOn = (a: DArrow) => (a.headMove || (!a.chain && !a.plain && !a.agree) ? build.value.headArrows : build.value.chainArrows);

export type ArrowKind = 'plain' | 'movement' | 'agree';

export function isMovement(a: DArrow): boolean {
  return !a.plain && !a.agree && (!!a.chain || !!a.headMove || !!a.src);
}

export function arrowKind(a: DArrow): ArrowKind {
  if (a.agree) return 'agree';
  if (isMovement(a)) return 'movement';
  return 'plain';
}

/** no style of its own: only the two ends (and maybe hide / visible) */
function unstyled(a: AArrow): boolean {
  return a.line === 'solid' && a.route === 'under' && a.head === 'end' && !a.labels.length && !a.color && !a.via?.length && !(a.bend && (a.bend[0] || a.bend[1])) && !a.fromAt && !a.toAt;
}

/** other lines for the same movement (e.g. one that hides its arrow): one visible arrow stays */
function sameMovement(src: string, keep: AArrow, ends: Pick<AArrow, 'from' | 'to' | 'fromOcc' | 'toOcc'>): E.TextChange[] {
  const same = (x: AArrow) =>
    (x.from === ends.from && x.to === ends.to && x.fromOcc === ends.fromOcc && x.toOcc === ends.toOcc) ||
    (x.from === ends.to && x.to === ends.from && x.fromOcc === ends.toOcc && x.toOcc === ends.fromOcc);
  return (doc.value?.arrows ?? []).filter((x) => x !== keep && !x.plain && !x.agree && same(x)).map((x) => lineChange(src, x, null));
}

/** a single undo step from the current code to the given one */
function commit(next: string, select?: DNode | null) {
  const c = diffChange(source.value, next);
  if (c) A.applyEdit({ changes: [c] });
  if (select === null) selection.value = null;
}

function lineChange(src: string, a: AArrow, line: string | null): E.TextChange {
  if (line) return { from: a.span.from, to: a.span.to, insert: line };
  let to = a.span.to;
  while (to < src.length && src[to] !== '\n') to++;
  let from = a.span.from;
  if (src[from - 1] === '\n') from--;
  return { from, to, insert: '' };
}

/** the arrow line written for a movement: its style, and hide/visible against the global switch */
function movementLine(base: AArrow, ends: Pick<AArrow, 'from' | 'to' | 'fromOcc' | 'toOcc'>, on: boolean): string | null {
  const next: AArrow = { ...base, ...ends, plain: undefined, agree: undefined, hidden: undefined, visible: on ? undefined : true };
  if (on && unstyled(next)) return null;
  return E.arrowLine(next);
}

/** Make a plain arrow movement. */
export function makeMovement(a: DArrow) {
  if (!editable.value || !a.src || !doc.value) return;
  const d = doc.value;
  const src = source.value;
  const s = a.src;
  const from = d.ids.get(s.from);
  const to = d.ids.get(s.to);
  if (!from || !to) return;
  // already positions of one chain: the movement is there, only its arrow is shown
  if (s.from === s.to && s.fromOcc && s.toOcc) {
    commit(E.applyChanges(src, [lineChange(src, s, movementLine(s, s, build.value.chainArrows)), ...sameMovement(src, s, s)]));
    return;
  }
  const ca = cat(from);
  const cb = cat(to);
  const heads = isHead(from) && isHead(to);
  if (heads && ca.cat !== cb.cat) return headMovement(a, from, to);
  if (ca.cat !== cb.cat || ca.level !== cb.level) {
    showToast(`Movement needs two constituents of one category: ${from.label || '(no label)'} and ${to.label || '(no label)'} differ. It stays just an arrow.`);
    return;
  }
  chainMovement(a, from, to);
}

const hasHeadSpellout = (n: ANode) => n.opts?.spell !== undefined || n.children.some((c) => c.kind === 'leaf');

function headMovement(a: DArrow, from: ANode, to: ANode) {
  const d = doc.value!;
  const src = source.value;
  const s = a.src!;
  const on = build.value.headArrows;
  const changes: E.TextChange[] = [];
  const reserved = new Set<string>();
  const tid = E.ensureId(d, to, reserved);
  if (!hasHeadSpellout(to)) {
    changes.push({
      from: to.labelSpan.to,
      to: to.headerSpan.to,
      insert: E.modifiers({ id: tid.id, color: to.color, branchColor: to.branchColor, pronounce: to.pronounce, opts: { ...(to.opts ?? {}), spell: '\\empty' } }) + (to.headerSpan.from === to.headerSpan.to ? ' ' : ''),
    });
  } else if (tid.change) changes.push(tid.change);
  const fid = from.id ?? E.ensureId(d, from, reserved).id;
  if (from.opts?.to === tid.id) {
    // the head movement is there already: one visible arrow
    changes.push(lineChange(src, s, movementLine(s, { from: fid, to: tid.id }, on)), ...sameMovement(src, s, { from: fid, to: tid.id }));
  } else {
    changes.push({ from: from.labelSpan.to, to: from.headerSpan.to, insert: E.modifiers({ id: fid, color: from.color, branchColor: from.branchColor, pronounce: from.pronounce, opts: { ...(from.opts ?? {}), to: tid.id } }) + (from.headerSpan.from === from.headerSpan.to ? ' ' : '') });
    changes.push(lineChange(src, s, movementLine(s, { from: fid, to: tid.id }, on)));
  }
  commit(E.applyChanges(src, changes));
}

function depth(n: DNode): number {
  let k = 0;
  for (let c = n.parents[0]; c; c = c.parents[0]) k++;
  return k;
}

function chainMovement(a: DArrow, from: ANode, to: ANode) {
  const d = doc.value!;
  const src = source.value;
  const s = a.src!;
  // the higher one stays (it is written in the code), the lower one becomes a position of it
  const [upper, lower, upperIsTo] = depth(a.to) <= depth(a.from) ? [to, from, true] : [from, to, false];
  if ((lower.span.from <= upper.span.from && lower.span.to >= upper.span.to) || (upper.span.from <= lower.span.from && upper.span.to >= lower.span.to)) {
    showToast('One of them contains the other: that cannot be movement.');
    return;
  }
  // the lower one disappears into the chain: nothing else may point at it
  const lowerIds = new Set<string>();
  walkAst(lower, (n) => void (n.id && lowerIds.add(n.id)));
  const usedElsewhere = [...lowerIds].some((id) => d.arrows.some((x) => x !== s && (x.from === id || x.to === id)) || d.posStyles.some((p) => p.id === id));
  if (usedElsewhere || (d.root && refsTo(d.root, lowerIds, lower))) {
    showToast('The lower constituent is used elsewhere (an arrow or a chain points at it): remove that first.');
    return;
  }
  const changes: E.TextChange[] = [];
  const up = E.ensureId(d, upper);
  // the same words: a silent copy; other words: pronounced with them
  const content = (n: ANode) => stripLinks(src.slice(n.headerSpan.to, n.span.to - 1)).replace(/\s+/g, ' ').trim();
  const same = upper.label === lower.label && content(upper) === content(lower);
  if (same && !upperIsTo) {
    changes.push({
      from: upper.labelSpan.to,
      to: upper.headerSpan.to,
      insert: E.modifiers({ id: up.id, color: upper.color, branchColor: upper.branchColor, pronounce: false, opts: upper.opts }) + (upper.headerSpan.from === upper.headerSpan.to ? ' ' : ''),
    });
  } else if (up.change) changes.push(up.change);
  const words: string[] = [];
  walkAst(lower, (n) => n.children.forEach((c) => c.kind === 'leaf' && words.push(c.text)));
  const ref = same ? (upperIsTo ? `#${up.id}` : `#${up.id}!`) : words.length ? `#${up.id}"${words.join(' ').replace(/"/g, "''")}"` : `#${up.id}!`;
  changes.push({ from: lower.span.from, to: lower.span.to, insert: ref });
  const refAt = lower.span.from;
  // the arrow line goes, for now: written again below with the positions of the chain
  changes.push(lineChange(src, s, null));
  let next = E.applyChanges(src, changes);
  const refNew = E.mapPos(refAt, changes.filter((c) => c.to <= refAt)) ;
  // which positions of the chain the two are now
  const r = parse(next);
  if (!r.ok) {
    showToast(r.error.message);
    return;
  }
  const t = buildTree(r.doc, { ...defaultBuildOptions, chains: 'copies' });
  const inst = t?.nodes.filter((n) => n.chainRef?.id === up.id) ?? [];
  const upperInst = inst.find((n) => !n.copyOf);
  const lowerInst = inst.find((n) => {
    const p = n.parents[0]?.src;
    return n.copyOf && p?.kind === 'node' && p.span.from <= refNew && p.span.to >= refNew;
  });
  if (upperInst?.chainRef && lowerInst?.chainRef) {
    const ends = upperIsTo
      ? { from: up.id, to: up.id, fromOcc: lowerInst.chainRef.occ, toOcc: upperInst.chainRef.occ }
      : { from: up.id, to: up.id, fromOcc: upperInst.chainRef.occ, toOcc: lowerInst.chainRef.occ };
    const line = movementLine({ ...s }, ends, build.value.chainArrows);
    if (line) next = next.replace(/\s*$/, '') + '\n' + line + '\n';
  }
  commit(next, null);
}

function refsTo(root: ANode, ids: Set<string>, inside: ANode): boolean {
  let found = false;
  walkAst(root, (n) => {
    if (n.span.from >= inside.span.from && n.span.to <= inside.span.to) return;
    for (const c of n.children) if (c.kind === 'ref' && ids.has(c.id)) found = true;
  });
  return found;
}

/** Delete the arrow, keep the movement: hide (arrows of this kind on) or no line (off). */
export function hideMovementArrow(a: DArrow) {
  if (!editable.value || !doc.value) return;
  const src = source.value;
  const on = arrowsOn(a);
  if (a.src) {
    const next: AArrow = { ...a.src, hidden: on || undefined, visible: undefined };
    const line = !on && unstyled(next) && !next.hidden ? null : E.arrowLine(next);
    commit(E.applyChanges(src, [lineChange(src, a.src, line)]), null);
    return;
  }
  // an automatic arrow: a line that hides it
  if (!on) return;
  const ends = a.chain ? { from: a.chain.id, to: a.chain.id, fromOcc: a.chain.from, toOcc: a.chain.to } : a.headMove ? { from: a.headMove.from, to: a.headMove.to } : null;
  if (!ends) return;
  const line = E.arrowLine({ ...ends, head: 'end', line: 'solid', route: 'under', labels: [], hidden: true });
  const end = src.replace(/\s+$/, '').length;
  commit(src.slice(0, end) + '\n' + line + '\n', null);
}

/**
 * Undo a movement: the lower position of a chain becomes a constituent of its own again (a copy),
 * a head movement is no longer written on the head. keepArrow: a plain or agreement arrow stays between them.
 */
export function unmove(a: DArrow, keepArrow: boolean | 'plain' | 'agree') {
  if (!editable.value || !doc.value) return;
  const keep = keepArrow === true ? 'plain' : keepArrow === false ? null : keepArrow;
  const keepExtra = keep === 'agree' ? { agree: true as const } : { plain: true as const };
  const d = doc.value;
  const src = source.value;
  const changes: E.TextChange[] = [];
  if (a.src) changes.push(lineChange(src, a.src, null));
  // head movement written on the head
  const hm = a.headMove ?? (a.src && !a.plain && !a.agree && !a.chain ? { from: a.src.from, to: a.src.to } : null);
  if (hm && !a.chain) {
    const head = d.ids.get(hm.from);
    if (head?.opts?.to === hm.to) changes.push(E.setOption(head, 'to', null).changes[0]);
    const target = d.ids.get(hm.to);
    if (target?.opts?.headorder && d.root) {
      let remaining = 0;
      walkAst(d.root, (x) => {
        if (x !== head && x.opts?.to === hm.to) remaining++;
      });
      if (!remaining) changes.push(E.setOption(target, 'headorder', null).changes[0]);
    }
    let next = E.applyChanges(src, changes);
    if (keep) next = next.replace(/\s*$/, '') + '\n' + E.arrowLine({ from: hm.from, to: hm.to, head: a.head, line: a.line, lineOwn: a.lineOwn, width: a.width, route: a.route, labels: a.src?.labels ?? [], color: a.color, ...keepExtra }) + '\n';
    commit(next, keep ? undefined : null);
    return;
  }
  if (!a.chain) return;
  // the lower position of the chain: its #ref becomes a copy of the constituent
  const lowerInst = a.chain.from > a.chain.to ? a.from : a.to;
  const ref = A.chainRef(lowerInst);
  const def = d.ids.get(a.chain.id);
  if (!ref || !def) {
    showToast('This position is the constituent itself: undo the movement from its other position.');
    return;
  }
  // the copy: the constituent without its own id, with new names for the ids inside, or with the words of the position
  let text = stripLinks(src.slice(def.span.from, def.span.to)).replace(/(?<![@=])#[\p{L}\p{N}_\-.:]+[!?]?/u, '');
  const used = new Set(d.ids.keys());
  const inner: string[] = [];
  walkAst(def, (n) => void (n !== def && n.id && inner.push(n.id)));
  for (const id of inner) {
    let k = 2;
    while (used.has(id + k)) k++;
    used.add(id + k);
    text = E.renameIds(text, new Map([[id, id + k]]));
  }
  if (ref.text !== undefined) text = `[${def.label} ${ref.text.split(/\s*\|\s*/)[0]}]`;
  let copyId = '';
  if (keep) {
    let k = 2;
    while (used.has(a.chain.id + k)) k++;
    copyId = a.chain.id + k;
    text = text.replace(/^\[([^\s[\]]*)/, (_, h: string) => `[${h.replace(/^([^#;@]*)/, `$1#${copyId}`)}`);
  }
  changes.push({ from: ref.span.from, to: ref.span.to, insert: text });
  if (def.pronounce === false && d.root) {
    let remainingRefs = 0;
    walkAst(d.root, (x) => {
      for (const c of x.children) if (c.kind === 'ref' && c.id === a.chain!.id && c !== ref) remainingRefs++;
    });
    if (!remainingRefs) {
      changes.push({
        from: def.labelSpan.to,
        to: def.headerSpan.to,
        insert: E.modifiers({ id: def.id, color: def.color, branchColor: def.branchColor, pronounce: undefined, opts: def.opts }),
      });
    }
  }
  for (const p of d.posStyles) if (p.id === a.chain.id && p.occ === Math.max(a.chain.from, a.chain.to)) changes.push(lineChange(src, { ...(p as unknown as AArrow), span: p.span }, null));
  let next = E.applyChanges(src, changes);
  if (keep) {
    const lowerIsFrom = a.chain.from > a.chain.to;
    const line = E.arrowLine({ from: lowerIsFrom ? copyId : a.chain.id, to: lowerIsFrom ? a.chain.id : copyId, head: a.head, line: a.line, lineOwn: a.lineOwn, width: a.width, route: a.route, labels: a.src?.labels ?? [], color: a.color, ...keepExtra });
    next = next.replace(/\s*$/, '') + '\n' + line + '\n';
  }
  commit(next, keep ? undefined : null);
}

function inlineChainPos(n: DNode, id: string): { node: ANode } | { ref: ARef } | null {
  let p: DNode | undefined = n.parents[0];
  while (p && !(p.src?.kind === 'node' && !p.synthetic)) p = p.parents[0];
  const mother = p?.src as ANode | undefined;
  if (!mother) return null;
  for (const c of mother.children) {
    if (c.kind === 'ref' && c.id === id) return { ref: c };
    if (c.kind === 'node' && c.id === id) return { node: c };
  }
  return null;
}

/**
 * Reverse an arrow. For movement arrows, also swap which copy is pronounced/silent (chains)
 * or swap the moved head and target (head movement, defaulting empty target spellout to \empty).
 */
export function reverseArrow(a: DArrow) {
  if (!editable.value || !doc.value) return;
  if (!isMovement(a)) {
    if (a.src) A.applyEdit(E.reverseArrow(a.src));
    return;
  }
  const d = doc.value;
  const src = source.value;
  // 1. Phrasal movement chain arrow
  if (a.chain && !a.plain) {
    const id = a.chain.id;
    const newFromOcc = a.chain.to;
    const newToOcc = a.chain.from;
    const fromOvert = !a.from.copy && !a.from.trace;
    const toOvert = !a.to.copy && !a.to.trace;
    const changes: E.TextChange[] = [];
    if (fromOvert !== toOvert) {
      const newFromPos = inlineChainPos(a.to, id);
      const newToPos = inlineChainPos(a.from, id);
      const newFromRef = newFromPos && 'ref' in newFromPos ? newFromPos.ref : null;
      const newFromFlag = newFromOcc === 1 ? false : newFromRef?.text !== undefined ? false : undefined;
      const newToFlag = newToOcc === 1 ? undefined : true;
      if (newFromPos) changes.push(...E.setPronounce(newFromPos, newFromFlag).changes);
      if (newToPos) changes.push(...E.setPronounce(newToPos, newToFlag).changes);
    }
    if (a.src) {
      const nextArrow: AArrow = { ...a.src, from: a.src.to, to: a.src.from, fromOcc: a.src.toOcc, toOcc: a.src.fromOcc };
      const redundant = unstyled(nextArrow) && !nextArrow.hidden && !nextArrow.visible && newFromOcc === newToOcc + 1 && build.value.chainArrows;
      changes.push(lineChange(src, a.src, redundant ? null : E.arrowLine(nextArrow)));
    }
    let next = E.applyChanges(src, changes);
    if (fromOvert !== toOvert) {
      for (const occ of [newFromOcc, newToOcc]) {
        const r = parse(next);
        if (!r.ok) break;
        const ps = r.doc.posStyles.find((p) => p.id === id && p.occ === occ);
        if (!ps || ps.mods.pronounce === undefined) continue;
        const keepFlag = occ === newFromOcc && ps.mods.text !== undefined ? false : undefined;
        next = E.applyChanges(next, E.setPosStyle(next, r.doc, id, occ, { pronounce: keepFlag }).changes);
      }
    }
    if (!a.src) {
      const line = E.arrowLine({ from: id, to: id, fromOcc: newFromOcc, toOcc: newToOcc, head: a.head, line: a.line, route: a.route, labels: [] });
      const end = next.replace(/\s+$/, '').length;
      next = next.slice(0, end) + '\n' + line + '\n';
    }
    commit(next);
    return;
  }
  // 2. Head movement written with ;to=
  if (a.headMove && !a.plain) {
    const oldFrom = d.ids.get(a.headMove.from);
    const oldTo = d.ids.get(a.headMove.to);
    if (!oldFrom || !oldTo) return;
    const fromOpts = { ...(oldFrom.opts ?? {}) };
    delete fromOpts.to;
    if (!hasHeadSpellout(oldFrom)) fromOpts.spell = '\\empty';
    const toOpts: Record<string, string> = { ...(oldTo.opts ?? {}), to: a.headMove.from };
    delete toOpts.headorder;
    const changes: E.TextChange[] = [
      { from: oldFrom.labelSpan.to, to: oldFrom.headerSpan.to, insert: E.modifiers({ id: oldFrom.id, color: oldFrom.color, branchColor: oldFrom.branchColor, pronounce: oldFrom.pronounce, opts: fromOpts }) + (oldFrom.headerSpan.from === oldFrom.headerSpan.to ? ' ' : '') },
      { from: oldTo.labelSpan.to, to: oldTo.headerSpan.to, insert: E.modifiers({ id: oldTo.id, color: oldTo.color, branchColor: oldTo.branchColor, pronounce: oldTo.pronounce, opts: toOpts }) + (oldTo.headerSpan.from === oldTo.headerSpan.to ? ' ' : '') },
    ];
    if (a.src) {
      const nextArrow: AArrow = { ...a.src, from: a.src.to, to: a.src.from };
      const redundant = unstyled(nextArrow) && !nextArrow.hidden && !nextArrow.visible && build.value.headArrows;
      changes.push(lineChange(src, a.src, redundant ? null : E.arrowLine(nextArrow)));
    }
    commit(E.applyChanges(src, changes));
    return;
  }
  // 3. Legacy head movement arrow
  if (a.src) {
    const changes: E.TextChange[] = [...E.reverseArrow(a.src).changes];
    const newTo = d.ids.get(a.src.from);
    if (newTo && isHead(newTo) && !hasHeadSpellout(newTo)) {
      changes.push({
        from: newTo.labelSpan.to,
        to: newTo.headerSpan.to,
        insert: E.modifiers({ id: newTo.id, color: newTo.color, branchColor: newTo.branchColor, pronounce: newTo.pronounce, opts: { ...(newTo.opts ?? {}), spell: '\\empty' } }) + (newTo.headerSpan.from === newTo.headerSpan.to ? ' ' : ''),
      });
    }
    commit(E.applyChanges(src, changes));
  }
}

/** Switch an arrow between plain, movement, and agreement. */
export function setArrowKind(a: DArrow, target: ArrowKind | boolean) {
  const kind: ArrowKind = target === true ? 'movement' : target === false ? 'plain' : target;
  if (kind === 'movement') return makeMovement(a);
  if (a.chain || a.headMove) return unmove(a, kind);
  if (a.src) {
    if (kind === 'agree') A.updateArrow(a, { plain: undefined, agree: true, hidden: undefined, visible: undefined });
    else A.updateArrow(a, { plain: true, agree: undefined, hidden: undefined, visible: undefined });
  }
}

/** Delete an arrow: a plain one goes; a movement arrow goes with or without its movement. */
export function deleteArrow(a: DArrow, withMovement = false) {
  if (!isMovement(a)) {
    if (a.src) A.applyEdit(E.deleteArrow(source.value, a.src));
    selection.value = null;
    return;
  }
  if (withMovement) unmove(a, false);
  else hideMovementArrow(a);
}
