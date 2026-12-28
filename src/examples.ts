import type { AgreeSettings } from './core/agree';
import type { BuildOptions } from './core/build';
import type { TreeStyle } from './core/style';
import { nanosyntaxExamples } from './core/nanosyntaxExamples';
import type { NanosyntaxExample } from './core/nanosyntaxExamples';

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export interface AgreeExampleTree {
  name: string;
  src: string;
  settings?: Partial<AgreeSettings>;
  row?: number;
  unvalued?: boolean;
  derivedFromIndex?: number;
}

export interface AgreeExamplePair {
  group: string;
  inputName?: string;
  derivedName?: string;
  src: string;
  settings?: Partial<AgreeSettings>;
  row?: number;
}

export interface Example {
  id: string;
  title: string;
  note: string;
  src: string;
  build?: DeepPartial<BuildOptions>;
  style?: Partial<TreeStyle>;
  nanosyntax?: NanosyntaxExample;
  agree?: { settings?: Partial<AgreeSettings>; pairs?: AgreeExamplePair[]; trees?: AgreeExampleTree[] };
}

export const examples: Example[] = [
  {
    id: 'xbar',
    title: 'X-bar: auto-projected clause',
    note: 'Written in shorthand; X-bar mode builds the X′ levels.',
    src: `% X-bar mode completes XP → X′ → X
[TP [DP [D the] [NP student]]
    [T will]
    [VP [V read]
        [DP [D a] [NP book]]]]`,
    build: { mode: 'xbar' },
  },
  {
    id: 'wh',
    title: 'Wh-movement (chain) and T-to-C (head movement)',
    note: '[DP#wh …] and #wh are two positions of one constituent: switch between copies, traces and multidominance. T-to-C is head movement (;to=c on T): C shows T+C.',
    src: `% #wh marks the positions of a moved phrase; ;to=c on T is head movement to C
[CP [DP#wh what]
    [C' [C#c ∅]
        [TP [DP Mary]
            [T' [T#t;to=c did]
                [VP [V buy] #wh]]]]]`,
  },
  {
    id: 'head',
    title: 'Head movement: V-to-v-to-T',
    note: ';to=v on a head is head movement to the head #v: the source is struck through, the target becomes V+v; the arrow is drawn by itself.',
    src: `[TP [DP#subj she]
    [T' [T#t -s]
        [vP #subj
            [v' [v#v;to=t ∅]
                [VP [V#root;to=v sing] [DP songs]]]]]]`,
  },
  {
    id: 'copy-words',
    title: 'Copies pronounced differently: Wambeek Dutch pronoun copy',
    note: 'A lower copy is spelled out with other words: #subj"zij | she" shows the pronoun (with a gloss) in the position of the copy.',
    build: { chainIndices: true },
    src: `% Wambeek Dutch pronoun copy (van Craenenbroeck & van Koppen 2002: 56)
% 'That woman is going.' The lower copy of the subject is pronounced as a pronoun.
[CP [DP#subj Dei vrou | that woman]
    [C' [C gui | go]
        [TP #subj"zij | she"
            [T' [T ∅] [VP [V ∅]]]]]]`,
  },
  {
    id: 'atb',
    title: 'Multidominance: ATB wh-movement',
    note: 'One wh-phrase with three mothers: [DP#wh …] defines it, #wh re-merges it.',
    build: { chains: 'multidominance' },
    src: `[CP [DP#wh which book]
    [C' [C did]
        [&P [TP [DP John] [VP [V buy] #wh]]
            [&' [& and]
                [TP [DP Mary] [VP [V sell] #wh]]]]]]`,
  },
  ...['starke-sugar-of', 'caha-mara-portmanteau', 'caha-friulian-1sg'].map((id): Example => {
    const example = nanosyntaxExamples.find((entry) => entry.id === id)!;
    return { id: example.id, title: example.title, note: example.description, src: '% ' + example.citation + '\n' + example.source, nanosyntax: example };
  }),
  {
    id: 'russian',
    title: 'Russian sentence with glosses',
    note: 'Glosses go after | ; ALL-CAPS abbreviations are set in small caps.',
    src: `[TP [DP мальчик | boy.NOM]
    [T' [T ∅]
        [VP [V читает | read.PRS.3SG]
            [DP [AP интересную | interesting.ACC.F]
                [NP книгу | book.ACC]]]]]`,
    style: { leavesAtBottom: true },
  },
  {
    id: 'semantics',
    title: 'Compositional semantics: Event Identification',
    note: 'Meanings go between $…$. The tree computes the rest: FA, Predicate Conjunction, Event Identification, Function Composition.',
    src: `% meanings of the leaves; the rest is computed (Kratzer 1996)
[VoiceP [DP Mary $mary : e$]
  [Voice' [Voice $λx_e.λe_s. agent(e)(x)$]
          [VP [V fed $λx_e.λe_s. feed(e) ∧ theme(e)(x)$]
              [DP [D the $λP_<e,t>. ιx. P(x)$]
                  [NP [A gray $λx. gray(x)$] [N cat $λx. cat(x)$]]]]]]`,
    build: { semantics: { show: true, compute: true, types: true, rules: true } },
  },
  {
    id: 'qr',
    title: 'Quantifier raising: a trace with a meaning',
    note: '#q$x : e$ gives the lower position its own meaning (a variable); its sister is then abstracted over it (Predicate Abstraction, PA).',
    src: `% the lower copy is interpreted as the variable x
[S [DP#q [D every $lambda P. lambda Q. forall x. P(x) -> Q(x)$] [NP cat $lambda x. cat(x)$]]
   [S' [DP Mary $mary : e$]
       [VP [V likes $lambda y. lambda x. like(x, y)$] #q$x : e$]]]`,
    build: { chains: 'traces', semantics: { show: true, compute: true, types: false, rules: true } },
  },
  {
    id: 'agree-english',
    title: 'Agree: English T–DP, Case & EPP (Chomsky 2001)',
    note: 'Paired Input + Agreed group: T[uφ: _, EPP] probes the students, values φ and NOM Case, raises the DP to Spec,TP, and keeps the Agree arrow on the lower copy.',
    src: `% Standard Downward Agree: T probes [uφ: _, EPP] and values DP's [uCase: _] as NOM
[TP [T#t{uφ: _, EPP} will]
    [vP [DP#subj{iφ: 3PL, uCase: _} the students]
        [v' [v sleep]]]]`,
    agree: {
      settings: {
        direction: 'downward',
        interpretabilityLink: 'biconditional',
        caseAssignment: 'nom-agree,acc-v',
        checkedMarking: 'strike-uninterpretable',
        activityCondition: 'active-only',
        caseDiscrimination: 'none',
        failureOutcome: 'crash',
      },
      pairs: [
        {
          group: 'Chomsky (2001): Downward Agree + Case + EPP',
          inputName: 'Input',
          derivedName: 'Agreed (+ EPP)',
          row: 0,
          src: `[TP [T#t{uφ: _, EPP} will]
    [vP [DP#subj{iφ: 3PL, uCase: _} the students]
        [v' [v sleep]]]]`,
        },
      ],
    },
  },
  {
    id: 'agree-icelandic',
    title: 'Agree: Icelandic Dative Intervention (Chomsky vs. Preminger vs. Bobaljik)',
    note: 'Each theory gets its own Input + Agreed group with pre-selected Agree parameters: Chomsky (2000/2001) crashes, Preminger (2014) inserts default 3SG, and Bobaljik (2008) skips DAT at PF to agree with 3PL.',
    src: `% Quirky dative experiencer intervenes between T and nominative object
[TP [T#t{uφ: _} virðast]
    [vP [DP#dat{iφ: 3SG, Case: DAT} mér]
        [v' [v seem]
            [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]`,
    agree: {
      pairs: [
        {
          group: 'Chomsky (2000/2001): Defective Intervention (*crash)',
          inputName: 'Input',
          derivedName: 'Derived (*crash)',
          row: 0,
          src: `[TP [T#t{uφ: _} virðast]
    [vP [DP#dat{iφ: 3SG, Case: DAT} mér]
        [v' [v seem]
            [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]`,
          settings: {
            direction: 'downward',
            interpretabilityLink: 'biconditional',
            activityCondition: 'active-only',
            caseDiscrimination: 'none',
            caseAssignment: 'nom-agree,acc-v',
            checkedMarking: 'strike-uninterpretable',
            intervention: 'defective',
            failureOutcome: 'crash',
          },
        },
        {
          group: 'Preminger (2014): Agree Failure → default 3SG',
          inputName: 'Input',
          derivedName: 'Derived (3SG)',
          row: 0,
          src: `[TP [T#t{uφ: _} virðast]
    [vP [DP#dat{iφ: 3SG, Case: DAT} mér]
        [v' [v seem]
            [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]`,
          settings: {
            direction: 'downward',
            interpretabilityLink: 'dissociated',
            activityCondition: 'inactive-ok',
            caseDiscrimination: 'unmarked-only',
            caseAssignment: '',
            checkedMarking: 'keep-plain',
            intervention: 'defective',
            failureOutcome: 'default',
            defaultValue: '3SG',
          },
        },
        {
          group: 'Bobaljik (2008): PF Case Discrimination (skip DAT → 3PL)',
          inputName: 'Input',
          derivedName: 'Derived (3PL)',
          row: 1,
          src: `[TP [T#t{uφ: _} virðast]
    [vP [DP#dat{iφ: 3SG, Case: DAT} mér]
        [v' [v seem]
            [DP#nom{iφ: 3PL, uCase: _} hestarnir]]]]`,
          settings: {
            locus: 'postsyntactic',
            direction: 'downward',
            locality: 'none',
            caseDiscrimination: 'unmarked-only',
            intervention: 'skip',
            failureOutcome: 'default',
            checkedMarking: 'keep-plain',
          },
        },
      ],
    },
  },
  {
    id: 'agree-pcc',
    title: 'Agree: PCC — Deal (2024), Béjar & Rezac, Nevins, Coon & Keine',
    note: 'Five grouped Input + Agreed pairs: Deal (2024) Strong PCC (1-goal vs. 2-goal), Béjar & Rezac (2003) *PLC, Nevins (2007) Contiguous Agree *PCC, and Coon & Keine (2021) *Gluttony.',
    src: `% Deal (2024, ex. 19c) Strong PCC under Interaction & Satisfaction (cyclic low probe on Appl)
[vP [v ∅]
    [ApplP [DP#io{iφ: 3SG, Case: DAT} him]
        [Appl' [Appl#appl{uφ: _ INT:φ SAT:PART} ∅]
            [VP [V gave]
                [DP#do{iφ: 1SG, uCase: _} me]]]]]`,
    agree: {
      pairs: [
        {
          group: 'Deal (2024): Strong PCC — 3IO > 1DO (1 goal)',
          inputName: 'Input',
          derivedName: 'Derived (1 goal)',
          row: 0,
          src: `[vP [v ∅]
    [ApplP [DP#io{iφ: 3SG, Case: DAT} him]
        [Appl' [Appl#appl{uφ: _ INT:φ SAT:PART} ∅]
            [VP [V gave]
                [DP#do{iφ: 1SG, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: '',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Deal (2024): Strong PCC — 1IO > 3DO (2 goals)',
          inputName: 'Input',
          derivedName: 'Derived (2 goals)',
          row: 0,
          src: `[vP [v ∅]
    [ApplP [DP#io{iφ: 1SG, Case: DAT} me]
        [Appl' [Appl#appl{uφ: _ INT:φ SAT:PART} ∅]
            [VP [V gave]
                [DP#do{iφ: 3SG, uCase: _} him]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: '',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Béjar & Rezac (2003): Defective Intervention + *PLC',
          inputName: 'Input',
          derivedName: 'Derived (*PLC)',
          row: 1,
          src: `[vP [v#v{uPers: _} gave]
    [ApplP [DP#io{iφ: 3SG, Case: DAT} him]
        [Appl' [Appl ∅]
            [VP [V ∅]
                [DP#do{iφ: 1SG, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            probeModel: 'single',
            caseDiscrimination: 'unmarked-only',
            intervention: 'defective',
            failureOutcome: 'default',
            personLicensing: 'plc-participant',
          },
        },
        {
          group: 'Nevins (2007): Contiguous Agree (*PCC)',
          inputName: 'Input',
          derivedName: 'Derived (*PCC)',
          row: 1,
          src: `[vP [v#v{uφ: _} gave]
    [ApplP [DP#io{-PART, -AUTH, -PL, Case: DAT} him]
        [Appl' [Appl ∅]
            [VP [V ∅]
                [DP#do{+PART, +AUTH, -PL, uCase: _} me]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'multiple',
            multipleConstraints: 'contiguous-matched',
            caseDiscrimination: 'none',
            intervention: 'relativized',
            failureOutcome: 'crash',
          },
        },
        {
          group: 'Coon & Keine (2021): Feature Gluttony (*Gluttony)',
          inputName: 'Input',
          derivedName: 'Derived (*Gluttony)',
          row: 2,
          src: `[vP [v#v{uφ: _} gave]
    [ApplP [DP#io{φ, Case: DAT} him]
        [Appl' [Appl ∅]
            [VP [V ∅]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'articulated',
            featureGluttony: true,
            caseDiscrimination: 'none',
            intervention: 'relativized',
            failureOutcome: 'default',
          },
        },
      ],
    },
  },
  {
    id: 'agree-pcc-dynamic',
    title: 'Agree: Weak PCC — Deal (2024) Dynamic I&S vs. Hammerly (2024)',
    note: 'Side-by-side 2×2 comparison: Row 1 uses Deal (2024) insatiable I&S with dynamic [PART]↑; Row 2 remodels the exact same 2IO>1DO vs. *3IO>1DO contrast in Hammerly (2024) via [uφ∧PART∧SPKR∧ADDR] + some-is-enough.',
    src: `% Deal (2024) Weak PCC: 2IO > 1DO under dynamic [PART]↑
[vP [v ∅]
    [ApplP [DP#io{φ, PART, Case: DAT} you]
        [Appl' [Appl#appl{uφ: _ INT:φ} ∅]
            [VP [V gave]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
    agree: {
      pairs: [
        {
          group: 'Deal (2024): Weak PCC — 2IO > 1DO (dynamic [PART]↑, 2 goals)',
          inputName: 'Input',
          derivedName: 'Derived (2 goals)',
          row: 0,
          src: `[vP [v ∅]
    [ApplP [DP#io{φ, PART, Case: DAT} you]
        [Appl' [Appl#appl{uφ: _ INT:φ} ∅]
            [VP [V gave]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: 'part',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Deal (2024): Weak PCC — 3IO > 1DO (dynamic [PART]↑, 1 goal)',
          inputName: 'Input',
          derivedName: 'Derived (1 goal)',
          row: 0,
          src: `[vP [v ∅]
    [ApplP [DP#io{φ, Case: DAT} him]
        [Appl' [Appl#appl{uφ: _ INT:φ} ∅]
            [VP [V gave]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: 'part',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Hammerly (2024): Weak PCC — 2IO > 1DO (some-is-enough, 2 goals)',
          inputName: 'Input',
          derivedName: 'Derived (2 goals)',
          row: 1,
          src: `[vP [v ∅]
    [ApplP [DP#io{φ, PART, ADDR, Case: DAT} you]
        [Appl' [Appl#appl{uφ∧PART∧SPKR∧ADDR: _} ∅]
            [VP [V gave]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'articulated',
            articulatedDeactivation: 'some-is-enough',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Hammerly (2024): Weak PCC — 3IO > 1DO (some-is-enough, 1 goal)',
          inputName: 'Input',
          derivedName: 'Derived (1 goal)',
          row: 1,
          src: `[vP [v ∅]
    [ApplP [DP#io{φ, Case: DAT} him]
        [Appl' [Appl#appl{uφ∧PART∧SPKR∧ADDR: _} ∅]
            [VP [V gave]
                [DP#do{φ, PART, SPKR, uCase: _} me]]]]]`,
          settings: {
            direction: 'cyclic',
            cyclicExpansion: 'head-projection',
            probeModel: 'articulated',
            articulatedDeactivation: 'some-is-enough',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
      ],
    },
  },
  {
    id: 'agree-dependent-case',
    title: 'Agree: Dependent Case as Agree (Clem & Deal 2024 vs. Poole 2024)',
    note: 'Three grouped Input + Agreed pairs comparing transitive goal flagging with dynamic [PART]↑ in Shawi (Clem & Deal 2024) against an ordered probe stack with PMC (Poole 2024).',
    src: `% Clem & Deal (2024) Shawi 1S > 2O: dynamic [PART]↑ yields ERG on subject
[vP [DP#subj{φ, PART, SPKR, uCase: _} 1SG]
    [v' [v#v{uφ: _ INT:φ SAT:SPKR} ∅]
        [VP [V see]
            [DP#obj{φ, PART, uCase: _} 2SG]]]]`,
    agree: {
      pairs: [
        {
          group: 'Clem & Deal (2024): Shawi 3S > 2O (no ERG)',
          inputName: 'Input',
          derivedName: 'Derived (no ERG)',
          row: 0,
          src: `[vP [DP#subj{φ, uCase: _} 3SG]
    [v' [v#v{uφ: _ INT:φ SAT:SPKR} ∅]
        [VP [V see]
            [DP#obj{φ, PART, uCase: _} 2SG]]]]`,
          settings: {
            direction: 'cyclic',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: 'part',
            caseAssignment: 'erg-dep',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Clem & Deal (2024): Shawi 1S > 2O (→ ERG)',
          inputName: 'Input',
          derivedName: 'Derived (→ ERG)',
          row: 0,
          src: `[vP [DP#subj{φ, PART, SPKR, uCase: _} 1SG]
    [v' [v#v{uφ: _ INT:φ SAT:SPKR} ∅]
        [VP [V see]
            [DP#obj{φ, PART, uCase: _} 2SG]]]]`,
          settings: {
            direction: 'cyclic',
            probeModel: 'interaction-satisfaction',
            dynamicInteraction: 'part',
            caseAssignment: 'erg-dep',
            caseDiscrimination: 'none',
            intervention: 'relativized',
          },
        },
        {
          group: 'Poole (2024): Probe Stack + PMC (→ ACC)',
          inputName: 'Input',
          derivedName: 'Derived (→ ACC)',
          row: 1,
          src: `[TP [T#t{uφ: _} PST]
    [vP [DP#subj{iφ: 3SG, uCase: _} she]
        [v' [v saw]
            [DP#obj{iφ: 1SG, uCase: _} me]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'single',
            multiProbeBehavior: 'ordered-pmc',
            caseAssignment: 'nom-agree,acc-dep',
            caseDiscrimination: 'none',
            locality: 'none',
          },
        },
        {
          group: 'Poole (2024): Sakha Ditransitive (NOM–DAT–ACC)',
          inputName: 'Input',
          derivedName: 'Derived (NOM–DAT–ACC)',
          row: 1,
          src: `[TP [T#t{uφ: _} PST]
    [vP [DP#ea{iφ: 1SG, uCase: _} Min]
        [v' [DP#do{iφ: 3SG, uCase: _} kinige]
            [v' [v ∅]
                [VP [DP#io{iφ: 3SG, uCase: _} Masha]
                    [V' [V#v{uφ: _} bier]
                        #do]]]]]]`,
          settings: {
            direction: 'cyclic',
            probeModel: 'single',
            multiProbeBehavior: 'ordered-pmc',
            caseAssignment: 'nom-default,acc-dep,dat-dep',
            caseDiscrimination: 'unmarked-only',
            locality: 'pic1',
            phaseHeads: 'C,v',
            agreeMoveTiming: 'all-copies',
          },
        },
      ],
    },
  },
  {
    id: 'agree-direction',
    title: 'Agree: Downward vs. Upward Agree (Chomsky vs. Zeijlstra)',
    note: 'Chomsky (2001): T agrees downward with the lower copy (#subj/2) and EPP raises the DP to Spec,TP. Zeijlstra (2012): the DP moves to Spec,TP first, then T agrees upward with the higher copy (#subj/1).',
    src: `% Chomsky (2001) Downward Agree followed by EPP movement
[TP [T#t{uφ: _, EPP} will]
    [vP [DP#subj{iφ: 3PL, uCase: _} the students]
        [v' [v sleep]]]]`,
    agree: {
      pairs: [
        {
          group: 'Chomsky (2001): Downward Agree ≺ EPP Move',
          inputName: 'Input',
          derivedName: 'Agreed (+ EPP)',
          row: 0,
          src: `[TP [T#t{uφ: _, EPP} will]
    [vP [DP#subj{iφ: 3PL, uCase: _} the students]
        [v' [v sleep]]]]`,
          settings: {
            direction: 'downward',
            interpretabilityLink: 'biconditional',
            caseAssignment: 'nom-agree,acc-v',
            checkedMarking: 'strike-uninterpretable',
            activityCondition: 'active-only',
            caseDiscrimination: 'none',
            agreeMoveTiming: 'agree-before-move',
            failureOutcome: 'crash',
          },
        },
        {
          group: 'Zeijlstra (2012): Move ≺ Upward Agree',
          inputName: 'Input (moved)',
          derivedName: 'Agreed (upward)',
          row: 0,
          src: `[TP [DP#subj{iφ: 3PL} the students]
    [T' [T#t{uφ: _} will]
        [vP #subj
            [v' [v sleep]]]]]`,
          settings: {
            direction: 'upward',
            upwardTrigger: 'interpretability',
            agreeMoveTiming: 'move-before-agree',
            caseDiscrimination: 'none',
            failureOutcome: 'crash',
          },
        },
      ],
    },
  },
  {
    id: 'agree-merge-defective',
    title: 'Agree: Agree as Merge & Defective Goals',
    note: 'Two pairs: (1) Agree as Merge / Form Copy — unvalued T[uφ: _] re-merges the DP’s φ-bundle (solid arrow, [1], lower DP un-struck). (2) Roberts (2010), van der Wal (2022) & den Dikken & Dékány (2021) — Feature copying with a defective clitic goal incorporates les onto v (φ+v) and strikes out the lower copy.',
    src: `% Agree as Merge / Form Copy: unvalued T re-merges full DP's φ-bundle
[TP [T#t{uφ: _} will]
    [vP [DP#subj{iφ: 3PL} the students]
        [v' [v sleep]]]]`,
    agree: {
      pairs: [
        {
          group: 'Agree as Merge / Form Copy (unvalued T[uφ: _] + full DP)',
          inputName: 'Input',
          derivedName: 'Re-merged ([1])',
          row: 0,
          src: `[TP [T#t{uφ: _} will]
    [vP [DP#subj{iφ: 3PL} the students]
        [v' [v sleep]]]]`,
          settings: {
            valuationMechanism: 'form-copy',
            direction: 'downward',
            caseDiscrimination: 'none',
          },
        },
        {
          group: 'Roberts (2010), van der Wal (2022) & den Dikken & Dékány (2021): Defective Goal (les → v)',
          inputName: 'Input',
          derivedName: 'Incorporated (φ+v)',
          row: 0,
          src: `[vP [v#v{uφ: _} ∅]
    [VP [V surpris]
        [φP [φ#cl{iφ: 3PL.F} les]]]]`,
          settings: {
            valuationMechanism: 'copy',
            direction: 'downward',
            defectiveGoals: 'incorporate',
            caseDiscrimination: 'none',
          },
        },
      ],
    },
  },
  {
    id: 'agree-probe-activation',
    title: 'Agree: Probe Activation & Zapotec Blocking (Sichel & Toosarvandani 2025)',
    note: 'Extended Person geometry [δ] ⊂ [π] ⊂ [ANIM] ⊂ [HUM] ⊂ [ELD]. After G1 activates probe P, G′ may Agree iff G′ ⊆ P; otherwise Agree is blocked with ⊈P. Combines directly with Dependent Case as Agree (2nd goal of T → ACC).',
    src: `% Lexical DP Blocking (LDB): DP [δ] activates probe, blocking pronoun [δ, π]
[TP [T#t{uπ: _} carry]
    [vP [DP#subj{δ} Juana]
        [v' [v ∅]
            [VP [V carry]
                [DP#obj{δ, π} it]]]]]`,
    agree: {
      pairs: [
        {
          group: 'LDB: *Lexical DP [δ] > Pronoun [δ, π]',
          inputName: 'Input',
          derivedName: 'Blocked (⊈P)',
          row: 0,
          src: `[TP [T#t{uπ: _} carry]
    [vP [DP#subj{δ} Juana]
        [v' [v ∅]
            [VP [V carry]
                [DP#obj{δ, π} it]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'probe-activation',
            caseDiscrimination: 'none',
            locality: 'none',
          },
        },
        {
          group: 'GCC: 3.HU > 3.AN (convergent, G′ ⊆ P)',
          inputName: 'Input',
          derivedName: 'Agreed (2 goals)',
          row: 0,
          src: `[TP [T#t{uπ: _} bite]
    [vP [DP#subj{δ, π, ANIM, HUM} 3.HU]
        [v' [v ∅]
            [VP [V bite]
                [DP#obj{δ, π, ANIM} 3.AN]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'probe-activation',
            caseDiscrimination: 'none',
            locality: 'none',
          },
        },
        {
          group: 'GCC: *3.AN > 3.HU (blocked, HUM ∉ P)',
          inputName: 'Input',
          derivedName: 'Blocked (⊈P)',
          row: 1,
          src: `[TP [T#t{uπ: _} bite]
    [vP [DP#subj{δ, π, ANIM} 3.AN]
        [v' [v ∅]
            [VP [V bite]
                [DP#obj{δ, π, ANIM, HUM} 3.HU]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'probe-activation',
            caseDiscrimination: 'none',
            locality: 'none',
          },
        },
        {
          group: 'Probe Activation + Dependent Case (2nd goal of T → ACC)',
          inputName: 'Input',
          derivedName: 'Derived (NOM–ACC)',
          row: 1,
          src: `[TP [T#t{uπ: _} bite]
    [vP [DP#subj{δ, π, ANIM, HUM, uCase: _} 3.HU]
        [v' [v ∅]
            [VP [V bite]
                [DP#obj{δ, π, ANIM, uCase: _} 3.AN]]]]]`,
          settings: {
            direction: 'downward',
            probeModel: 'probe-activation',
            caseAssignment: 'nom-agree,acc-dep',
            caseDiscrimination: 'none',
            locality: 'none',
          },
        },
      ],
    },
  },
];
