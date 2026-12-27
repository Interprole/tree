import { arrowEnd, cubicAt, layoutArrows } from './arrows';
import type { ArrowGeom } from './arrows';
import { edgeLenFor, noteSide, semDisplay, spelloutDomainNodes, spelloutRuns, spelloutSide } from './layout';
import type { Layout } from './layout';
import type { DArrow, DNode, DTree } from './model';
import { parseRich, plain, LATEX_SYMBOLS } from './richtext';
import type { Run, Runs } from './richtext';
import type { Scene } from './scene';
import type { TreeStyle } from './style';

/**
 * LaTeX export.
 *  - forest (default): editable bracket code; arrows and extra multidominance branches are
 *    TikZ code after the tree.
 *  - tikz-qtree: classic qtree syntax (multidominance shown as copies).
 *  - tikz: exact picture with absolute coordinates, identical to the app's layout.
 * The output compiles with pdfLaTeX (and LuaLaTeX); see tests/latex.test.ts.
 */

export type LatexFormat = 'forest' | 'qtree' | 'tikz';

export interface LatexOptions {
  format: LatexFormat;
  /** full compilable document (standalone class) instead of just the picture */
  standalone: boolean;
}

/* ---------------------------------------------------------------- text */

const MATH: Record<string, string> = {
  α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta', ε: '\\varepsilon', ζ: '\\zeta', η: '\\eta', θ: '\\theta', ι: '\\iota',
  κ: '\\kappa', λ: '\\lambda', μ: '\\mu', ν: '\\nu', ξ: '\\xi', π: '\\pi', ρ: '\\rho', σ: '\\sigma', τ: '\\tau', υ: '\\upsilon',
  φ: '\\varphi', ϕ: '\\phi', χ: '\\chi', ψ: '\\psi', ω: '\\omega', Γ: '\\Gamma', Δ: '\\Delta', Θ: '\\Theta', Λ: '\\Lambda',
  Ξ: '\\Xi', Π: '\\Pi', Σ: '\\Sigma', Φ: '\\Phi', Ψ: '\\Psi', Ω: '\\Omega',
  '∅': '\\varnothing', Ø: '\\varnothing', '′': "{}'", '″': "{}''", '⟨': '\\langle', '⟩': '\\rangle', '→': '\\rightarrow',
  '←': '\\leftarrow', '⇒': '\\Rightarrow', '⇔': '\\Leftrightarrow', '⇄': '\\rightleftarrows', '±': '\\pm', '×': '\\times', '·': '\\cdot', '√': '\\surd', '∀': '\\forall',
  '∃': '\\exists', '∈': '\\in', '∪': '\\cup', '∩': '\\cap', '¬': '\\neg', '⊂': '\\subset', '⊃': '\\supset', '≺': '\\prec',
  '⁰': '^{0}', '∧': '\\wedge', '∨': '\\vee', '↔': '\\leftrightarrow', '⟦': '[\\![', '⟧': ']\\!]', '•': '\\bullet', '♯': '\\sharp', '♭': '\\flat', '✓': '\\checkmark',
};

// every other symbol typed as \\name goes back to the same command (LaTeX core or amssymb)
const NOT_MATH = new Set(['powerset', 'coloneqq', 'S', 'P', 'copyright', 'degree', 'implies', 'impliedby', 'iff', 'llbracket', 'rrbracket']);
for (const [name, ch] of Object.entries(LATEX_SYMBOLS)) {
  if (name.startsWith('text') || NOT_MATH.has(name) || /^[\x00-\x7f]$/.test(ch) || ch in MATH) continue;
  MATH[ch] = '\\' + name;
}
MATH['≔'] = '\\mathrel{:}=';

const TEXT: Record<string, string> = {
  '\\': '\\textbackslash{}', '#': '\\#', $: '\\$', '%': '\\%', '&': '\\&', '~': '\\textasciitilde{}', _: '\\_',
  '^': '\\textasciicircum{}', '{': '\\{', '}': '\\}', '<': '\\textless{}', '>': '\\textgreater{}', '|': '\\textbar{}',
  '\u00a0': '~', '…': '\\dots{}', '—': '---', '–': '--', '“': '``', '”': "''", '‘': '`', '’': "'", '«': '<<', '»': '>>',
  '*': '*', '"': "''",
};

export function texEscape(s: string): string {
  let out = '';
  for (const ch of s) {
    if (ch in MATH) out += `$${MATH[ch]}$`;
    else if (ch in TEXT) out += TEXT[ch];
    else out += ch;
  }
  // merge adjacent math: $a$$b$ → $ab$
  return out.replace(/\$\$/g, '');
}

function texRun(r: Run, baseItalic = false): string {
  let t = texEscape(r.sc ? r.text.toLowerCase() : r.text);
  if (r.sc) t = `\\textsc{${t}}`;
  if (r.b) t = `\\textbf{${t}}`;
  if (r.italic !== undefined || r.i) t = `\\${(r.italic ?? baseItalic) !== !!r.i ? 'textit' : 'textup'}{${t}}`;
  if (r.bold !== undefined) t = `\\${r.bold || r.b ? 'textbf' : 'textmd'}{${t}}`;
  if (r.s) t = `\\tfstrike{${t}}`;
  if (r.u) t = `\\underline{${t}}`;
  if (r.over) t = `$\\overline{\\mbox{${t}}}$`;
  if (r.sub) t = `\\textsubscript{${t}}`;
  if (r.sup) t = `\\textsuperscript{${t}}`;
  return t;
}

export function texRuns(runs: Runs, baseItalic = false): string {
  return runs.map(r => texRun(r, baseItalic)).join('');
}

/** Match expression italics and upright (optionally crossed) arrows in editable exports. */
function spelloutTex(n: DNode, style: TreeStyle): string {
  const runs = spelloutRuns(n, style.leafItalic).map((r) => n.spellout?.failed ? { ...r, text: r.text.replace('⇐', '⇍').replace('⇒', '⇏') } : r);
  const rendered = texRuns(runs);
  return n.spellout?.failed && n.spellout.lexical ? rendered.replace('\\Leftrightarrow', '\\not\\Leftrightarrow') : rendered;
}

function spelloutCircles(tree: DTree, style: TreeStyle): DNode[][] {
  return style.circlePhrasalSpellout ? tree.nodes.filter((n) => spelloutRuns(n).length).map(spelloutDomainNodes) : [];
}

function circleTikz(nodes: DNode[], names: Map<DNode, string>, style: TreeStyle): string {
  return `\\node[draw, ellipse, fit=${nodes.map((n) => '(' + names.get(n) + ')').join('')}, inner sep=4pt, line width=${px2pt(style.lineWidth)}pt] {};`;
}

/* ---------------------------------------------------------------- colours */

const CSS_COLORS: Record<string, string> = {
  black: '000000', white: 'FFFFFF', red: 'D62828', darkred: '8B0000', crimson: 'DC143C', blue: '1D4ED8', navy: '000080',
  darkblue: '00008B', green: '15803D', darkgreen: '006400', orange: 'EA580C', purple: '7E22CE', violet: '7C3AED',
  magenta: 'C026D3', pink: 'DB2777', teal: '0F766E', cyan: '0891B2', brown: '8B4513', gray: '808080', grey: '808080',
  olive: '808000', maroon: '800000', gold: 'B8860B', indigo: '4B0082', yellow: 'CA8A04', lime: '65A30D',
};

export function colorHex(c: string): string | null {
  const k = c.toLowerCase();
  if (CSS_COLORS[k]) return CSS_COLORS[k];
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((x) => x + x).join('') : m[1];
  return h.toUpperCase();
}

class Colors {
  defs = new Map<string, string>();
  name(c: string | undefined): string | null {
    if (!c) return null;
    const hex = colorHex(c);
    if (!hex) return null;
    if (hex === '000000' || hex === '111111' || hex === '1A1A1A') return null;
    let n = this.defs.get(hex);
    if (!n) {
      n = 'tf' + String.fromCharCode(65 + this.defs.size % 26) + (this.defs.size >= 26 ? Math.floor(this.defs.size / 26) : '');
      this.defs.set(hex, n);
    }
    return n;
  }
  preamble(): string {
    return [...this.defs].map(([hex, n]) => `\\definecolor{${n}}{HTML}{${hex}}`).join('\n');
  }
}

/* ---------------------------------------------------------------- shared */

const px2pt = (px: number) => Math.round(px * 0.75 * 100) / 100;

function edgeOptions(n: DNode, parent: DNode, style: TreeStyle, colors: Colors): string[] {
  const word = n.kind === 'leaf';
  const fallback = word ? style.wordLineColor : style.lineColor;
  const gray = n.copy && style.copyStyle === 'gray';
  const color = n.edgeColor === 'default' ? fallback
    : n.posColor && n.posColor !== 'default' && parent.posColor === n.posColor ? n.posColor
    : gray ? 'gray' : n.edgeColor ?? (n.branchColor && parent.branchColor === n.branchColor ? n.branchColor : fallback);
  const width = n.edgeWidth ?? (word ? style.wordLineWidth : style.lineWidth);
  const pattern = n.edgeLine ?? (word ? style.wordLinePattern : style.linePattern);
  return [colors.name(color), width !== 1 ? `line width=${px2pt(width)}pt` : null,
    gray ? 'densely dashed' : pattern !== 'solid' ? pattern : null].filter((v): v is string => !!v);
}

function hasCyrillic(s: string) {
  return /[\u0400-\u04FF]/.test(s);
}

export function preamble(body: string, colors: string, extra: string[] = []): string {
  const cyr = hasCyrillic(body);
  const lines = ['\\documentclass[border=8pt]{standalone}'];
  if (cyr) lines.push('\\usepackage[T1,T2A]{fontenc}', '\\usepackage[utf8]{inputenc}', '\\usepackage[english,russian]{babel}');
  else lines.push('\\usepackage[T1]{fontenc}', '\\usepackage[utf8]{inputenc}', '\\usepackage{lmodern}');
  lines.push('\\usepackage{amssymb}', '\\usepackage{xcolor}', ...extra);
  if (body.includes('\\tfstrike')) lines.push('\\newcommand\\tfstrike[1]{\\setbox0\\hbox{#1}\\rlap{\\rule[.6ex]{\\wd0}{.45pt}}\\box0}');
  if (colors) lines.push(colors);
  return lines.join('\n');
}

function labelTex(n: DNode, style: TreeStyle): string {
  let t = texRuns(n.label, n.kind === 'leaf' && style.leafItalic);
  if (n.kind === 'leaf' && style.leafItalic && t) t = `\\textit{${t}}`;
  if (n.kind === 'phrase' && style.nodeBold && t) t = `\\textbf{${t}}`;
  if (n.copy && t) {
    if (style.copyStyle === 'angle' && n.kind === 'leaf') t = `$\\langle$${t}$\\rangle$`;
    else if (style.copyStyle === 'strike') t = `\\tfstrike{${t}}`;
    else if (style.copyStyle === 'gray') t = `\\textcolor{gray}{${t}}`;
  }
  if (n.struck && !(n.copy && style.copyStyle === 'strike') && t) t = `\\tfstrike{${t}}`;
  if(n.fontSize)t=`{\\fontsize{${px2pt(n.fontSize)}}{${px2pt(n.fontSize*1.2)}}\\selectfont ${t}}`;
  const lines = [t];
  if (n.features?.length) {
    const f = n.features
      .map((x, i) => {
        const spec = n.featureSpecs?.[i];
        if (spec?.slot) {
          const slot = spec.checked ? '\\tfstrike{\\underline{\\hspace{1.2em}}}' : '\\underline{\\hspace{1.2em}}';
          return texRuns(spec.runs) + slot + (spec.afterRuns?.length ? texRuns(spec.afterRuns) : '');
        }
        return texRuns(spec ? spec.runs : x);
      })
      .join('\\\\ ');
    lines.push(`{\\footnotesize$\\left[\\mbox{\\begin{tabular}{@{}l@{}}${f}\\end{tabular}}\\right]$}`);
  }
  const sem = semDisplay(n);
  if (sem && sem.kind !== 'error') lines.push(`{\\small ${texRuns(sem.runs)}}`);
  if (n.gloss?.length) for (const g of n.gloss) lines.push(`{\\small ${texRuns(g)}}`);
  return lines.join('\\\\ ');
}

/** The node and anchor an arrow end is drawn at: the same choice as on the canvas. */
/**
 * The node and anchor an arrow end is drawn at: the node it touches on the canvas, at the angle
 * from its centre where the arrow leaves (as TikZ anchors a node at an angle: (n1.-90)).
 */
function endAnchor(a: DArrow, which: 'from' | 'to', layout: Layout | undefined, geom: ArrowGeom | undefined): { node: DNode; anchor: string } {
  const e = arrowEnd(a, which);
  const ln = layout?.nodes.get(e.node);
  const p = geom && (which === 'from' ? geom.segs[0][0] : geom.segs[geom.segs.length - 1][3]);
  if (!ln || !p) return { node: e.node, anchor: 'south' };
  const cx = ln.x;
  const cy = ln.y + (ln.block.point ? 0 : ln.block.fullH / 2);
  const deg = Math.round((Math.atan2(-(p[1] - cy), p[0] - cx) * 180) / Math.PI);
  return { node: e.node, anchor: String(deg) };
}

function arrowTikz(a: DArrow, names: Map<DNode, string>, level: number, colors: Colors, geom: ArrowGeom | undefined, layout: Layout | undefined): string {
  const opts: string[] = [];
  const style = layout?.style;
  const effectiveHead = a.agree && !a.headOwn ? (style?.agreeArrowHead ?? 'end') : a.head;
  opts.push(effectiveHead === 'both' ? '{Stealth}-{Stealth}' : effectiveHead === 'start' ? '{Stealth}-' : effectiveHead === 'none' ? '-' : '-{Stealth}');
  const defaultPattern = a.agree ? (style?.agreeArrowPattern ?? 'dashed') : (style?.arrowPattern ?? 'solid');
  const line = a.lineOwn || a.line !== 'solid' ? a.line : defaultPattern;
  if (line !== 'solid') opts.push(line);
  const effectiveColor = a.color ?? (a.agree ? (a.failed ? style?.agreeFailColor : style?.agreeArrowColor) : undefined);
  const col = colors.name(effectiveColor);
  if (col) opts.push(col);
  const effectiveWidth = a.width ?? (a.agree ? style?.agreeArrowWidth : style?.arrowWidth);
  opts.push(effectiveWidth !== undefined ? `line width=${px2pt(effectiveWidth)}pt` : 'semithick');
  const sideFromGeom = (g: ArrowGeom, idx: number, fallback: string): string => {
    const gl = g.labels.find((x) => x.index === idx);
    if (!gl) return fallback;
    const mp = cubicAt(g, 0.5);
    const dx = gl.x - mp[0];
    const dy = gl.y - mp[1];
    if (Math.abs(dy) >= Math.abs(dx)) return dy >= 0 ? 'below' : 'above';
    return dx >= 0 ? 'right' : 'left';
  };
  const effLabels: { runs: Runs; side: DArrow['labels'][number]['side']; off?: [number, number]; index: number }[] =
    a.labels.length > 0
      ? a.labels
      : a.agree && style?.agreeShowLabel && style.agreeDefaultLabel.trim()
        ? [{ runs: parseRich(style.agreeDefaultLabel.trim()), side: style.agreeLabelSide, index: -1 }]
        : [];
  const labelNodes: string[] = [];
  if (a.failed) {
    const mark = style?.agreeFailMark === 'slash' ? '/' : style?.agreeFailMark === 'double-slash' ? '//' : '$\\times$';
    const failCol = colors.name(a.color ?? style?.agreeFailColor);
    labelNodes.push(` node[midway, sloped, inner sep=1pt${failCol ? ', text=' + failCol : ''}, font=\\bfseries]{${mark}}`);
  }
  for (const l of effLabels) {
    const fallback = a.route === 'under' ? 'below' : 'right';
    const side =
      l.side === 'auto' || l.side === 'outer' || l.side === 'inner'
        ? geom
          ? sideFromGeom(geom, l.index, fallback)
          : fallback
        : l.side;
    const shift = l.off ? `, xshift=${px2pt(l.off[0])}pt, yshift=${px2pt(-l.off[1])}pt` : '';
    labelNodes.push(` node[midway, ${side}${shift}, font=\\small\\itshape]{${texRuns(l.runs, true)}}`);
  }
  const label = labelNodes.join('');
  const es = endAnchor(a, 'from', layout, geom);
  const et = endAnchor(a, 'to', layout, geom);
  const sa = `${names.get(es.node)!}.${es.anchor}`;
  const ta = `${names.get(et.node)!}.${et.anchor}`;
  if (geom) {
    // the same curve as on the canvas, placed relative to the middle of the two ends
    const rel = ([x, y]: [number, number]) => `($(${sa})!0.5!(${ta})+(${px2pt(x - geom.mid[0])}pt,${px2pt(geom.mid[1] - y)}pt)$)`;
    const parts = geom.segs.map((c, i) => `.. controls ${rel(c[1])} and ${rel(c[2])} .. ${i === geom.segs.length - 1 ? `(${ta})` : rel(c[3])}`);
    // labels sit at the middle of the path: on the middle segment
    const k = Math.floor(geom.segs.length / 2);
    if (label) parts[k] = parts[k].replace(/ \.\. (\S+)$/, (_, end: string) => ` ..${label} ${end}`);
    return `\\draw[${opts.join(', ')}] (${sa}) ${parts.join(' ')};`;
  }
  if (a.route === 'curve') return `\\draw[${opts.join(', ')}] (${sa}) to[out=150, in=-60, looseness=1.1]${label} (${ta});`;
  const depth = (1.6 + level * 0.9 + (a.bend[1] ?? 0) / 20).toFixed(2);
  return `\\draw[${opts.join(', ')}] (${sa}) .. controls ($(${sa} |- tf-bottom)+(0,-${depth}em)$) and ($(${ta} |- tf-bottom)+(0,-${depth}em)$) ..${label} (${ta});`;
}

/* ---------------------------------------------------------------- forest */

export function exportForest(tree: DTree, style: TreeStyle, layout: Layout | undefined, standalone: boolean): string {
  const colors = new Colors();
  const names = new Map<DNode, string>();
  let counter = 0;
  const nameOf = (n: DNode) => {
    let s = names.get(n);
    if (!s) {
      s = `n${++counter}`;
      names.set(n, s);
    }
    return s;
  };
  const circles = spelloutCircles(tree, style);
  for (const nodes of circles) for (const n of nodes) nameOf(n);
  // arrow endpoints and multidominance participants need names
  const geoms = arrowGeoms(tree, layout);
  tree.arrows.forEach((a, i) => {
    nameOf(endAnchor(a, 'from', layout, geoms[i]).node);
    nameOf(endAnchor(a, 'to', layout, geoms[i]).node);
  });
  // where to write each shared node: under its lowest mother (last in order)
  const depth = new Map<DNode, number>();
  const order = new Map(tree.nodes.map((n, i) => [n, i]));
  const setDepth = (n: DNode, d: number) => {
    if ((depth.get(n) ?? -1) >= d) return;
    depth.set(n, d);
    for (const c of n.children) setDepth(c, d + 1);
  };
  setDepth(tree.root, 0);
  const host = new Map<DNode, DNode>();
  const extra: [DNode, DNode][] = [];
  for (const n of tree.nodes) {
    if (n.parents.length < 2) continue;
    const ps = [...n.parents].sort((a, b) => depth.get(b)! - depth.get(a)! || order.get(b)! - order.get(a)!);
    host.set(n, ps[0]);
    for (const p of ps.slice(1)) extra.push([p, n]);
    nameOf(n);
    for (const p of ps) nameOf(p);
  }

  const emit = (n: DNode, parent: DNode | null, indent: string): string => {
    const opts: string[] = [];
    if (names.has(n)) opts.push(`name=${names.get(n)}`);
    const content = labelTex(n, style);
    if (content.includes('\\\\')) opts.push('align=center', 'base=top');
    if (parent?.triangle && n.kind === 'leaf') opts.push('roof');
    const tc = colors.name(n.posColor ?? (n.copy && style.copyStyle === 'gray' ? undefined : n.color));
    if (tc) opts.push(`text=${tc}`);
    const edgeOpts = parent ? edgeOptions(n, parent, style, colors) : [];
    if (edgeOpts.length && parent) opts.push(`edge={${edgeOpts.join(', ')}}`);
    const len = edgeLenFor(n, tree.root, style);
    if (len) opts.push(`l+=${px2pt(len)}pt`);
    if (n.spread) opts.push(`for children={s sep+=${px2pt(n.spread)}pt}`);
    for (const note of n.notes ?? []) {
      // same placement as on the canvas: auto = left of a first daughter, right otherwise; drag offset as a shift
      const side = noteSide(n, note.side);
      const shift = note.off ? `, xshift=${px2pt(note.off[0])}pt, yshift=${px2pt(-note.off[1])}pt` : '';
      opts.push(`label={[font=\\small${shift}]${side}:{${texRuns(note.runs)}}}`);
    }
    if (spelloutRuns(n).length) opts.push(`label={[font=\\small]${spelloutSide(n)}:{${spelloutTex(n, style)}}}`);
    if (!plain(n.label).trim() && !n.features?.length && n.kind === 'phrase') opts.push('coordinate');
    const kids = n.children.filter((c) => c.parents.length < 2 || host.get(c) === n);
    const head = `[{${content}}${opts.length ? ', ' + opts.join(', ') : ''}`;
    if (!kids.length) return `${indent}${head}]`;
    return `${indent}${head}\n${kids.map((k) => emit(k, n, indent + '  ')).join('\n')}\n${indent}]`;
  };

  const lsep = px2pt(Math.max(4, style.levelGap * 0.45));
  const ssep = px2pt(style.siblingGap);
  const treeOpts = [
    `for tree={parent anchor=south, child anchor=north, l sep=${lsep}pt, s sep=${ssep}pt, inner sep=1.5pt}`,
  ];
  if (style.leavesAtBottom) treeOpts.push('where n children=0{tier=word}{}');
  const body = emit(tree.root, null, '');
  const tikz: string[] = circles.map((nodes) => circleTikz(nodes, names, style));
  if (tree.arrows.length) tikz.push('\\coordinate (tf-bottom) at (current bounding box.south);');
  for (const [p, n] of extra) {
    const opts = edgeOptions(n, p, style, colors);
    tikz.push(`\\draw${opts.length ? `[${opts.join(', ')}]` : ''} (${names.get(p)}.south) -- (${names.get(n)}.north);`);
  }
  tree.arrows.forEach((a, i) => tikz.push(arrowTikz(a, names, geoms[i]?.level ?? i, colors, geoms[i], layout)));
  const forest = ['\\begin{forest}', treeOpts.join(',\n'), body, ...tikz, '\\end{forest}'].join('\n');
  if (!standalone) return forest;
  const doc = preamble(forest, colors.preamble(), ['\\usepackage[linguistics]{forest}', '\\usetikzlibrary{arrows.meta, calc, fit, shapes.geometric}']);
  return `${doc}\n\\begin{document}\n${forest}\n\\end{document}\n`;
}

function arrowGeoms(tree: DTree, layout: Layout | undefined): (ArrowGeom | undefined)[] {
  if (!layout) return tree.arrows.map(() => undefined);
  const { geoms } = layoutArrows(layout, tree.arrows);
  return tree.arrows.map((a) => geoms.find((g) => g.arrow === a));
}

/* ---------------------------------------------------------------- tikz-qtree */

export function exportQtree(tree: DTree, style: TreeStyle, layout: Layout | undefined, standalone: boolean): string {
  const colors = new Colors();
  const names = new Map<DNode, string>();
  let counter = 0;
  const geoms = arrowGeoms(tree, layout);
  tree.arrows.forEach((a, i) => {
    for (const w of ['from', 'to'] as const) {
      const n = endAnchor(a, w, layout, geoms[i]).node;
      if (!names.has(n)) names.set(n, `q${++counter}`);
    }
  });
  const spelled = tree.nodes.filter((n) => spelloutRuns(n).length);
  const circles = spelloutCircles(tree, style);
  for (const n of [...spelled, ...circles.flat()]) if (!names.has(n)) names.set(n, `q${++counter}`);
  const seen = new Set<DNode>();
  const emit = (n: DNode, parent: DNode | null): string => {
    const content = labelTex(n, style).replace(/\\\\ /g, '\\\\');
    const opts = parent ? edgeOptions(n, parent, style, colors) : [];
    if (parent?.triangle && n.kind === 'leaf') opts.unshift('roof');
    const edge = opts.length ? `\\edge[${opts.join(', ')}]; ` : '';
    const nm = names.get(n);
    const lab = nm ? `\\node(${nm}){${content}};` : `{${content}}`;
    if (seen.has(n) || n.children.length === 0) {
      seen.add(n);
      return `${edge}${lab}`;
    }
    seen.add(n);
    const kids = n.children.map((c) => emit(c, n)).join(' ');
    if (nm) return `${edge}[.\\node(${nm}){${content}}; ${kids} ]`;
    return `${edge}[.{${content}} ${kids} ]`;
  };
  const shared = tree.nodes.some((n) => n.parents.length > 1);
  const lines: string[] = [];
  if (shared) lines.push('% tikz-qtree cannot draw multidominance: shared nodes are repeated. Use the forest export instead.');
  lines.push('\\begin{tikzpicture}[every tree node/.style={align=center, anchor=north}]', `\\Tree ${emit(tree.root, null)}`);
  for (const nodes of circles) lines.push(circleTikz(nodes, names, style));
  for (const n of spelled) {
    const left = spelloutSide(n) === 'left';
    lines.push(`\\node[anchor=${left ? 'east' : 'west'}, inner sep=0pt, font=\\small] at ([xshift=${left ? '-4pt' : '4pt'}]${names.get(n)}.${left ? 'west' : 'east'}) {${spelloutTex(n, style)}};`);
  }
  if (tree.arrows.length) lines.push('\\coordinate (tf-bottom) at (current bounding box.south);');
  tree.arrows.forEach((a, i) => lines.push(arrowTikz(a, names, geoms[i]?.level ?? i, colors, geoms[i], layout)));
  lines.push('\\end{tikzpicture}');
  const pic = lines.join('\n');
  if (!standalone) return pic;
  const doc = preamble(pic, colors.preamble(), ['\\usepackage{tikz-qtree}', '\\usetikzlibrary{arrows.meta, calc, fit, shapes.geometric}']);
  return `${doc}\n\\begin{document}\n${pic}\n\\end{document}\n`;
}

/* ---------------------------------------------------------------- exact TikZ */

/** Convert an SVG path (M, L, Q, C, Z with absolute coordinates) into TikZ path syntax. */
function svgPathToTikz(d: string, H: number): string {
  const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const out: string[] = [];
  let i = 0;
  const pt = () => {
    const x = Number(tokens[i++]);
    const y = Number(tokens[i++]);
    return `(${px2pt(x)}pt, ${px2pt(H - y)}pt)`;
  };
  let cur: string | null = null;
  while (i < tokens.length) {
    const t = tokens[i];
    if (/[MLQCZ]/i.test(t)) {
      cur = t.toUpperCase();
      i++;
      if (cur === 'Z') out.push('-- cycle');
      continue;
    }
    if (cur === 'M') out.push(pt());
    else if (cur === 'L') out.push('-- ' + pt());
    else if (cur === 'Q') {
      // quadratic: approximate with a single control point via "controls"
      const c = pt();
      const e = pt();
      out.push(`.. controls ${c} .. ${e}`);
    } else if (cur === 'C') {
      const c1 = pt();
      const c2 = pt();
      const e = pt();
      out.push(`.. controls ${c1} and ${c2} .. ${e}`);
    } else i++;
  }
  return out.join(' ');
}

export function exportTikz(scene: Scene, standalone: boolean): string {
  const colors = new Colors();
  const H = scene.height;
  const lines = ['\\begin{tikzpicture}[x=1pt, y=1pt, line cap=round, line join=round]'];
  lines.push(`\\path[use as bounding box] (0,0) rectangle (${px2pt(scene.width)}pt, ${px2pt(H)}pt);`);
  for (const p of scene.prims) {
    if (p.t === 'path') {
      const opts: string[] = [];
      const sc = colors.name(p.stroke);
      const fc = colors.name(p.fill);
      if (p.fill) opts.push(`fill${fc ? '=' + fc : ''}`, 'draw=none');
      else {
        opts.push(`line width=${px2pt(p.width ?? 1)}pt`);
        if (sc) opts.push(`draw=${sc}`);
        if (p.dash) opts.push(`dash pattern=on ${px2pt(p.dash[0])}pt off ${px2pt(p.dash[1])}pt`);
        if (p.role === 'bracket') opts.push('line cap=butt');
      }
      lines.push(`\\${p.fill ? 'path' : 'draw'}[${opts.join(', ')}] ${svgPathToTikz(p.d, H)};`);
    } else {
      // one node per label, centred on the label's baseline
      const first = p.pieces[0];
      const last = p.pieces[p.pieces.length - 1];
      if (!first) continue;
      const cx = (first.x + last.x + last.width) / 2;
      const base = p.pieces.find((q) => Math.abs(q.size - first.size) < 0.01)?.y ?? first.y;
      let content = '';
      for (const q of p.pieces) {
        let t = texEscape(q.upper ? q.text.toLowerCase() : q.text);
        if (q.upper) t = `\\textsc{${t}}`;
        if (q.italic) t = `\\textit{${t}}`;
        if (q.bold) t = `\\textbf{${t}}`;
        if (q.y > base + 0.5) t = `\\textsubscript{${t}}`;
        else if (q.y < base - 0.5) t = `\\textsuperscript{${t}}`;
        content += t;
      }
      const col = colors.name(p.color);
      const fs = px2pt(first.size);
      lines.push(`\\node[anchor=base, inner sep=0pt${col ? ', text=' + col : ''}, font=\\fontsize{${fs}}{${(fs * 1.2).toFixed(1)}}\\selectfont] at (${px2pt(cx)}pt, ${px2pt(H - base)}pt) {${content}};`);
    }
  }
  lines.push('\\end{tikzpicture}');
  const pic = lines.join('\n');
  if (!standalone) return pic;
  const doc = preamble(pic, colors.preamble(), ['\\usepackage{tikz}']);
  return `${doc}\n\\begin{document}\n${pic}\n\\end{document}\n`;
}

export function exportLatex(tree: DTree, scene: Scene, style: TreeStyle, opts: LatexOptions): string {
  if (opts.format === 'qtree') return exportQtree(tree, style, scene.layout, opts.standalone);
  if (opts.format === 'tikz') return exportTikz(scene, opts.standalone);
  return exportForest(tree, style, scene.layout, opts.standalone);
}
