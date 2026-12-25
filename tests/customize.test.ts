import { beforeEach, expect, test } from 'vitest';
import { dropSlots } from '../src/core/drop';
import { buildScene, scaleStyle } from '../src/core/scene';
import { approxMeasure } from '../src/core/measure';
import { defaultStyle } from '../src/core/style';
import { layoutTree } from '../src/core/layout';
import { exportForest } from '../src/core/latex';
import { clearElementOverrides, applyBuild, applyStyle } from '../src/overrides';
import { activeId, addTree, appearanceScope, build, canvasSettings, restore, snapshot, source, sources, style, tree as active, trees } from '../src/state';
import { copyScope, moveNode, nodeByKey, setCopyPronunciation, setOption } from '../src/actions';
import { overridePolicy } from '../src/ask';
import { tree } from './helpers';

beforeEach(()=>{overridePolicy.value='replace';copyScope.value='all';restore({s:'[S [A a] [B b] [C c]]'});});
test('daughter gaps are n+1 and sister slots are ordered',()=>{
  const t=tree(source.value),sc=buildScene(t,defaultStyle,approxMeasure);
  const root=sc.hits.find(h=>h.node===t.root)!;
  const slots=dropSlots(root,sc);
  expect(slots.map(s=>s.index)).toEqual([0,1,2,3]);
  expect(slots.every((s,i)=>i===0||s.x>slots[i-1].x)).toBe(true);
  const sisters=dropSlots(sc.hits.find(h=>h.node.id==='a')??sc.hits[1],sc).filter(s=>s.mode==='sister');
  expect(sisters.map(s=>s.index)).toEqual([0,1]);
});
test('moving within the same mother omits the two gaps around the current position',()=>{
  const t=tree(source.value),sc=buildScene(t,defaultStyle,approxMeasure);
  const root=sc.hits.find(h=>h.node===t.root)!;
  const [a,b,c]=t.root.children;
  expect(dropSlots(root,sc,a).map(s=>s.index)).toEqual([2,3]);
  expect(dropSlots(root,sc,b).map(s=>s.index)).toEqual([0,3]);
  expect(dropSlots(root,sc,c).map(s=>s.index)).toEqual([0,1]);
  // No move is supplied for a copy or an independent source tree.
  expect(dropSlots(root,sc).map(s=>s.index)).toEqual([0,1,2,3]);
  expect(dropSlots(root,sc,tree('[X]').root).map(s=>s.index)).toEqual([0,1,2,3]);
});
test('neighbouring sister targets omit the same unchanged positions',()=>{
  const t=tree(source.value),sc=buildScene(t,defaultStyle,approxMeasure);
  const [a,b,c]=t.root.children;
  const before=sc.hits.find(h=>h.node===a)!,after=sc.hits.find(h=>h.node===c)!;
  expect(dropSlots(before,sc,b).filter(s=>s.mode==='sister').map(s=>s.index)).toEqual([0]);
  expect(dropSlots(after,sc,b).filter(s=>s.mode==='sister').map(s=>s.index)).toEqual([1]);
});
test('an only daughter has no alternative position under its current mother',()=>{
  const t=tree('[S [A a]]'),sc=buildScene(t,defaultStyle,approxMeasure);
  expect(dropSlots(sc.hits.find(h=>h.node===t.root)!,sc,t.root.children[0])).toEqual([]);
});
test('branch can move to first daughter and before a sister',()=>{
  moveNode(active.value!.root.children[2],active.value!.root,'daughter',false,{index:0});
  expect(active.value!.root.children.map(n=>n.src!.kind==='node'?n.src!.label:'')).toEqual(['C','A','B']);
  moveNode(active.value!.root.children[2],active.value!.root.children[0],'sister',false,{index:0});
  expect(active.value!.root.children.map(n=>n.src!.kind==='node'?n.src!.label:'')).toEqual(['B','C','A']);
});
test('shift-style copy is independent and alt-style copy is linked',()=>{
  moveNode(active.value!.root.children[0],active.value!.root,'daughter',true,{index:3});
  expect(active.value!.root.children).toHaveLength(4);
  expect(source.value).not.toContain(';link=');
  moveNode(active.value!.root.children[1],active.value!.root,'daughter','linked',{index:0});
  expect(source.value.match(/;link=/g)).toHaveLength(2);
});
test('expression edges have independent source options',()=>{
  const word=active.value!.root.children[0].children[0];
  setOption(word,'width','3');
  expect(source.value).toContain(';wordwidth=3');
  expect(active.value!.root.children[0].edgeWidth).toBeUndefined();
  expect(active.value!.root.children[0].children[0].edgeWidth).toBe(3);
});
test('general styles remove only corresponding private values, including chain positions and shapes',()=>{
  const s='[S;outline="s1 oval branch red 2 dashed 8" [A#a@red;size=30;edge=blue a] #a]\n#a/2: @green width=4 size=22\n#a/2 -> #a/1 dashed width=3 @red';
  const next=clearElementOverrides(s,['nodeColor','fontSize','arrowPattern','shapeColor']);
  expect(next.split('\n').slice(0,2).join('\n')).not.toMatch(/@(?:red|green)|size=/);
  expect(next).toContain('@red');
  expect(next).toContain(';edge=blue');
  expect(next).toContain('width=4');
  expect(next).toContain('width=3');
  expect(next).toContain('s1 oval branch - 2 dashed 8');
});
test('canvas style reaches private elements in inactive trees',async()=>{
  const id=addTree('[X;edge=red [Y y]]');
  appearanceScope.value='canvas';
  applyStyle({lineColor:'blue'});
  await new Promise(resolve=>setTimeout(resolve,0));
  const e=trees.value.find(e=>e.id===id)!;
  expect(sources.value[e.srcId]).not.toContain(';edge=red');
  expect(nodeByKey(active.value!.root.key)).toBeTruthy();
});

test('replacing one branch colour property preserves its other element colours',()=>{
  const original='[S@@red [A a] [B b]]';
  const render=(text:string)=>buildScene(tree(text),{...defaultStyle,nodeColor:'blue',leafColor:'green',lineColor:'orange'},approxMeasure);
  const expressions=render(clearElementOverrides(original,['leafColor']));
  expect(expressions.prims.filter(p=>p.t==='text'&&p.role==='leaf').every(p=>p.t==='text'&&p.color==='green')).toBe(true);
  expect(expressions.prims.filter(p=>p.t==='path'&&p.role==='edge').every(p=>p.t==='path'&&p.stroke==='red')).toBe(true);
  const labels=render(clearElementOverrides(original,['nodeColor']));
  expect(labels.prims.filter(p=>p.t==='text'&&p.role==='label').every(p=>p.t==='text'&&p.color==='blue')).toBe(true);
  expect(labels.prims.filter(p=>p.t==='text'&&p.role==='leaf').every(p=>p.t==='text'&&p.color==='red')).toBe(true);
  const edges=render(clearElementOverrides(original,['lineColor']));
  for(const e of edges.edges) {
    const child=tree(clearElementOverrides(original,['lineColor'])).nodes.find(n=>n.key===e.child)!;
    expect(edges.prims.find(p=>p.t==='path'&&p.role==='edge'&&p.node===child.key)).toMatchObject({stroke:child.kind==='leaf'?'red':'orange'});
  }
  expect(edges.prims.filter(p=>p.t==='text'&&p.role==='label').every(p=>p.t==='text'&&p.color==='red')).toBe(true);
});

test.each([
  ['lineColor','edge','wordedge'], ['lineWidth','width','wordwidth'], ['linePattern','edgeline','wordline'],
  ['wordLineColor','wordedge','edge'], ['wordLineWidth','wordwidth','width'], ['wordLinePattern','wordline','edgeline'],
])('%s replaces only its own class of private line settings', (key,removed,kept)=>{
  const text='[S [A#a;edge=red;width=2;edgeline=dashed;wordedge=blue;wordwidth=3;wordline=dotted a] #a]\n#a/2: edge=green width=4 edgeline=dotted wordedge=purple wordwidth=5 wordline=dashed';
  const next=clearElementOverrides(text,[key]);
  expect(next).not.toMatch(new RegExp('(?:;|\\s)'+removed+'='));
  expect(next).toMatch(new RegExp(';'+kept+'='));
  expect(next).toMatch(new RegExp(' '+kept+'='));
});

test('node and expression lines render independent colour, width, pattern and hand drawing',()=>{
  const t=tree('[S [N word]]');
  const sc=buildScene(t,{...defaultStyle,lineColor:'red',lineWidth:2,linePattern:'dashed',handDrawn:true,
    wordLineColor:'blue',wordLineWidth:3,wordLinePattern:'dotted',wordHandDrawn:false},approxMeasure);
  const node=t.root.children[0],word=node.children[0];
  const nodeLine=sc.prims.find(p=>p.t==='path'&&p.role==='edge'&&p.node===node.key);
  const wordLine=sc.prims.find(p=>p.t==='path'&&p.role==='edge'&&p.node===word.key);
  expect(nodeLine).toMatchObject({stroke:'red',width:2,dash:[5,3.5]});
  expect(wordLine).toMatchObject({stroke:'blue',width:3,dash:[1.2,2.8]});
  expect(nodeLine?.t==='path'&&nodeLine.d).toContain('Q');
  expect(wordLine?.t==='path'&&wordLine.d).not.toContain('Q');
});

test('tree and canvas changes keep the other line class independent, including inactive trees',async()=>{
  const first=activeId.value;
  const second=addTree('[X;edge=red;wordedge=green;wordwidth=3 word]');
  appearanceScope.value='tree';
  applyStyle({lineColor:'blue',lineWidth:2});
  await new Promise(r=>setTimeout(r,0));
  expect(style.value).toMatchObject({lineColor:'blue',lineWidth:2,wordLineColor:defaultStyle.wordLineColor,wordLineWidth:1});
  expect(source.value).toContain(';wordedge=green');
  expect(trees.value.find(e=>e.id===first)!.style.lineColor).toBe(defaultStyle.lineColor);
  appearanceScope.value='canvas';
  applyStyle({wordLineColor:'purple',wordLineWidth:4});
  await new Promise(r=>setTimeout(r,0));
  expect(trees.value.find(e=>e.id===second)!.style).toMatchObject({lineColor:'blue',lineWidth:2,wordLineColor:'purple',wordLineWidth:4});
  expect(canvasSettings.value.style.lineColor).toBe(defaultStyle.lineColor);
  expect(source.value).not.toContain(';wordedge=green');
});

test('old saved shared lines migrate, while new independent defaults survive save/restore',()=>{
  restore({s:'[N word]',st:{lineColor:'red',lineWidth:2,linePattern:'dashed',handDrawn:true}});
  expect(style.value).toMatchObject({wordLineColor:'red',wordLineWidth:2,wordLinePattern:'dashed',wordHandDrawn:true});
  restore({s:'[N word]'});
  style.value={...style.value,lineColor:'blue',lineWidth:3,linePattern:'dotted',handDrawn:true};
  const saved=snapshot(true);restore(saved);
  expect(style.value).toMatchObject({lineColor:'blue',lineWidth:3,linePattern:'dotted',handDrawn:true,
    wordLineColor:defaultStyle.wordLineColor,wordLineWidth:1,wordLinePattern:'solid',wordHandDrawn:false});
});
test('an expression of a chain position can have its own size',()=>{
  restore({s:'[S [DP#d;spell="word"] [VP #d]]'});copyScope.value='this';
  const copy=active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!;setOption(copy.children[0],'wordsize','24');
  expect(source.value).toContain('#d/2: wordsize=24');
  expect(active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===1)!.children[0].fontSize).toBeUndefined();
  expect(active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!.children[0].fontSize).toBe(24);
});

test('an explicit expression colour at a silent position overrides its gray copy style',()=>{
  const t=tree('[S [DP#d;spell="word"] [VP #d]]\n#d/2: wordcolor=blue');
  const lower=t.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!;
  const picture=buildScene(t,defaultStyle,approxMeasure);
  expect(picture.prims.find(p=>p.t==='text'&&p.node===lower.children[0].key&&p.role==='leaf')).toMatchObject({color:'blue'});
});

test('node and expression line lengths apply independently, scale, export to forest, and survive save/restore',()=>{
  const t=tree('[S [N word]]');
  const base=layoutTree(t,defaultStyle,approxMeasure);
  const moreNode=layoutTree(t,{...defaultStyle,lineLength:20},approxMeasure);
  const moreWord=layoutTree(t,{...defaultStyle,wordLineLength:15},approxMeasure);
  const negWord=layoutTree(t,{...defaultStyle,wordLineLength:-5},approxMeasure);
  const aligned=layoutTree(tree('[S [A [B word]] [C c]]'),{...defaultStyle,leavesAtBottom:true,lineLength:10,wordLineLength:12},approxMeasure);
  const root=t.root,n=root.children[0],w=n.children[0];
  expect(moreNode.nodes.get(n)!.y-base.nodes.get(n)!.y).toBe(20);
  expect(moreNode.nodes.get(w)!.y-moreNode.nodes.get(n)!.y).toBe(base.nodes.get(w)!.y-base.nodes.get(n)!.y);
  expect(moreWord.nodes.get(n)!.y-base.nodes.get(n)!.y).toBe(0);
  expect(moreWord.nodes.get(w)!.y-moreWord.nodes.get(n)!.y).toBe(base.nodes.get(w)!.y-base.nodes.get(n)!.y+15);
  expect(negWord.nodes.get(w)!.y-negWord.nodes.get(n)!.y).toBe(base.nodes.get(w)!.y-base.nodes.get(n)!.y-5);
  const alignedLeaves=[...aligned.nodes.entries()].filter(([k])=>k.kind==='leaf').map(([,v])=>v.y);
  expect(alignedLeaves[0]).toBe(alignedLeaves[1]);

  const scaled=scaleStyle({...defaultStyle,lineLength:10,wordLineLength:6},2);
  expect(scaled.lineLength).toBe(20);
  expect(scaled.wordLineLength).toBe(12);

  const forest=exportForest(t,{...defaultStyle,lineLength:12,wordLineLength:8},moreNode,false);
  expect(forest).toContain('l+=');

  restore({s:'[S [N word]]'});
  style.value={...style.value,lineLength:14,wordLineLength:9};
  const saved=snapshot(true);
  restore(saved);
  expect(style.value).toMatchObject({lineLength:14,wordLineLength:9});
});

test('lineLength and wordLineLength clear only their own private overrides at tree and canvas scopes',async()=>{
  const text='[S [A#a;len=12;wordlen=7 a] #a]\n#a/2: len=15 wordlen=9';
  const clearedNode=clearElementOverrides(text,['lineLength']);
  expect(clearedNode).not.toMatch(/(?:;|\s)len=/);
  expect(clearedNode).toContain(';wordlen=7');
  expect(clearedNode).toContain(' wordlen=9');
  const clearedWord=clearElementOverrides(text,['wordLineLength']);
  expect(clearedWord).not.toMatch(/(?:;|\s)wordlen=/);
  expect(clearedWord).toContain(';len=12');
  expect(clearedWord).toContain(' len=15');

  restore({s:'[S [A#a;len=12;wordlen=7 a] #a]'});
  const second=addTree('[X;len=20;wordlen=5 x]');
  appearanceScope.value='canvas';
  overridePolicy.value='keep';
  applyStyle({lineLength:30});
  await new Promise(r=>setTimeout(r,0));
  expect(source.value).toContain(';len=20');

  overridePolicy.value='replace';
  applyStyle({lineLength:30});
  await new Promise(r=>setTimeout(r,0));
  expect(source.value).not.toContain(';len=20');
  expect(source.value).toContain(';wordlen=5');
  expect(trees.value.find(e=>e.id===second)!.style.lineLength).toBe(30);
});

test('hideCopyPronunciation and copyspell hide/show matching expressions with correct precedence',()=>{
  const src='[CP [DP#wh what] [C\' [C did] [TP [DP you] [VP [V see] #wh]]]]';
  const shown=tree(src);
  const lowerShown=shown.nodes.find(n=>n.chainRef?.id==='wh'&&n.chainRef.occ===2)!;
  expect(lowerShown.hasCopyPronunciation).toBe(true);
  expect(lowerShown.copyPronunciationHidden).toBe(false);
  expect(lowerShown.children).toHaveLength(1);

  const hidden=tree(src,{hideCopyPronunciation:true});
  const lowerHidden=hidden.nodes.find(n=>n.chainRef?.id==='wh'&&n.chainRef.occ===2)!;
  expect(lowerHidden.hasCopyPronunciation).toBe(true);
  expect(lowerHidden.copyPronunciationHidden).toBe(true);
  expect(lowerHidden.children).toHaveLength(0);

  // Per-copy override wins over tree setting in both directions
  const perHide=tree(src+'\n#wh/2: copyspell=hide',{hideCopyPronunciation:false});
  const ph=perHide.nodes.find(n=>n.chainRef?.id==='wh'&&n.chainRef.occ===2)!;
  expect(ph.copyPronunciationHidden).toBe(true);
  expect(ph.copySpellOwn).toBe('hide');
  expect(ph.children).toHaveLength(0);

  const perShow=tree(src+'\n#wh/2: copyspell=show',{hideCopyPronunciation:true});
  const ps=perShow.nodes.find(n=>n.chainRef?.id==='wh'&&n.chainRef.occ===2)!;
  expect(ps.copyPronunciationHidden).toBe(false);
  expect(ps.copySpellOwn).toBe('show');
  expect(ps.children).toHaveLength(1);

  // Chain-level option applies to all unpronounced copies unless a copy overrides it
  const chainSrc='[CP [DP#wh;copyspell=hide what] [TP #wh [VP [V see] #wh]]]\n#wh/2: copyspell=show';
  const chainTree=tree(chainSrc,{hideCopyPronunciation:false});
  const [,c2,c3]=chainTree.nodes.filter(n=>n.chainRef?.id==='wh');
  expect(c2.copyPronunciationHidden).toBe(false);
  expect(c2.children).toHaveLength(1);
  expect(c3.copyPronunciationHidden).toBe(true);
  expect(c3.children).toHaveLength(0);

  // Complex phrase, reversed chain, and triangle copies lay out cleanly when hidden
  for(const s of [
    '[CP [DP#wh [D which] [N book]] [VP [V see] #wh]]',
    '[CP [DP#wh? what] [VP [V see] #wh!]]',
    '[CP [DP#wh ^ [D the] [N cat]] [VP [V see] #wh]]',
  ]) {
    const t=tree(s,{hideCopyPronunciation:true});
    const silent=t.nodes.find(n=>n.chainRef?.id==='wh'&&n.copy)!;
    expect(silent.copyPronunciationHidden).toBe(true);
    expect(buildScene(t,defaultStyle,approxMeasure).prims.length).toBeGreaterThan(0);
  }

  // Traces and custom pronunciation on the overt copy are not treated as matching copy pronunciation
  const traced=tree(src,{chains:'traces',hideCopyPronunciation:true});
  expect(traced.nodes.some(n=>n.trace&&n.hasCopyPronunciation)).toBe(false);
  const custom=tree('[CP [DP#wh? who] [VP [V see] #wh"whom"]]',{hideCopyPronunciation:true});
  const upperCustom=custom.nodes.find(n=>n.chainRef?.id==='wh'&&n.chainRef.occ===1)!;
  expect(upperCustom.hasCopyPronunciation).toBeFalsy();
  expect(upperCustom.children).toHaveLength(1);
});

test('head movement copy pronunciation hides only when matching landing head',()=>{
  const tHidden=tree('[TP [T#t;spell="\\\\empty"] [VP [V#v;to=t sing]]]',{hideCopyPronunciation:true});
  const vHidden=tHidden.nodes.find(n=>n.id==='v')!;
  expect(vHidden.struck).toBe(true);
  expect(vHidden.hasCopyPronunciation).toBe(true);
  expect(vHidden.copyPronunciationHidden).toBe(true);
  expect(vHidden.children).toHaveLength(0);

  const tShown=tree('[TP [T#t;spell="\\\\empty"] [VP [V#v;to=t;copyspell=show sing]]]',{hideCopyPronunciation:true});
  const vShown=tShown.nodes.find(n=>n.id==='v')!;
  expect(vShown.copyPronunciationHidden).toBe(false);
  expect(vShown.children).toHaveLength(1);

  // 3-step V -> v -> T: v receives V's overt leaf 'walk', which matches landing head T ('walk+-ed')
  const three=tree('[TP [T#t -ed] [vP [v#vl;to=t \\empty] [VP [V#v;to=vl walk]]]]',{hideCopyPronunciation:true});
  const vRoot=three.nodes.find(n=>n.id==='v')!;
  const vLight=three.nodes.find(n=>n.id==='vl')!;
  expect(vRoot.copyPronunciationHidden).toBe(true);
  expect(vRoot.children).toHaveLength(0);
  expect(vLight.copyPronunciationHidden).toBe(true);
  expect(vLight.children).toHaveLength(0);

  // Standalone \empty head moving into an overt head does not match overt landing parts
  const emptyToOvert=tree('[TP [T#t -ed] [vP [v#vl;to=t \\empty]]]',{hideCopyPronunciation:true});
  const vlEmpty=emptyToOvert.nodes.find(n=>n.id==='vl')!;
  expect(vlEmpty.hasCopyPronunciation).toBeFalsy();
  expect(vlEmpty.children).toHaveLength(1);
});

test('hideCopyPronunciation respects Ask/Keep/Replace across tree and canvas scopes and setCopyPronunciation',async()=>{
  restore({s:'[CP [DP#wh what] [VP [V see] #wh]]\n#wh/2: copyspell=show'});
  const second=addTree('[CP [DP#d;copyspell=hide what] [VP [V see] #d]]');
  appearanceScope.value='canvas';
  overridePolicy.value='keep';
  applyBuild({hideCopyPronunciation:true});
  await new Promise(r=>setTimeout(r,0));
  expect(source.value).toContain(';copyspell=hide');
  const first=trees.value.find(e=>e.id!==second)!;
  expect(sources.value[first.srcId]).toContain('copyspell=show');

  overridePolicy.value='replace';
  applyBuild({hideCopyPronunciation:false});
  await new Promise(r=>setTimeout(r,0));
  expect(build.value.hideCopyPronunciation).toBe(false);
  expect(source.value).not.toContain(';copyspell=');
  expect(sources.value[first.srcId]).not.toContain('copyspell=');

  // setCopyPronunciation writes per-copy or chain-level override and clears when matching inherited
  copyScope.value='this';
  const copy2=active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!;
  setCopyPronunciation(copy2,true);
  expect(source.value).toContain('#d/2: copyspell=hide');
  setCopyPronunciation(copy2,false);
  expect(source.value).not.toContain('copyspell=');

  copyScope.value='all';
  setCopyPronunciation(active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!,true);
  expect(source.value).toContain(';copyspell=hide');
  setCopyPronunciation(active.value!.nodes.find(n=>n.chainRef?.id==='d'&&n.chainRef.occ===2)!,null);
  expect(source.value).not.toContain(';copyspell=');
});
