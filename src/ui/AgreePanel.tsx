import { applyAgreeRules, resetAgreeDefaults, runAgreeOnTree } from '../agree';
import {
  ALL_PHASE_HEADS,
  defaultAgreeSettings,
  isDefaultAgreeSettings,
  parsePhaseHeads,
  togglePhaseHead,
  visibleAgreeControls,
} from '../core/agree';
import type {
  ActivityCondition,
  AgreeDirection,
  AgreeLocus,
  AgreeMoveTiming,
  AgreeSettings,
  BidirectionalPriority,
  CaseAssignment,
  CaseDiscrimination,
  CheckedMarking,
  ConjunctionAgree,
  CyclicExpansion,
  DefaultSatisfaction,
  FailureOutcome,
  FeatureGeometry,
  HorizonCategory,
  InterpretabilityLink,
  InterventionModel,
  LocalityModel,
  MultiGoalResolution,
  MultipleConstraints,
  PersonLicensing,
  ProbeGranularity,
  ProbeModel,
  SearchOrder,
  SpecifierOpacity,
  ThirdPersonRep,
  UpwardTrigger,
  ValuationMechanism,
} from '../core/agree';
import {
  activeTree,
  agreeOwner,
  appearanceScope,
  canvasAgreeSettings,
  effectiveAgreeSettings,
  lastAgreeReport,
  setAgreeOptions,
  trees,
} from '../state';

interface RefItem {
  label: string;
  url?: string;
}

const REF = {
  chomsky2000: { label: 'Chomsky 2000' },
  chomsky2001: { label: 'Chomsky 2001', url: 'https://doi.org/10.7551/mitpress/4056.003.0004' },
  chomsky2013: { label: 'Chomsky 2013', url: 'https://doi.org/10.1016/j.lingua.2012.12.003' },
  huang1982: { label: 'Huang 1982', url: 'http://hdl.handle.net/1721.1/15215' },
  rizzi1990: { label: 'Rizzi 1990', url: 'https://mitpress.mit.edu/9780262680615/relativized-minimality/' },
  marantz1991: { label: 'Marantz 1991' },
  hiraiwa2001: { label: 'Hiraiwa 2001', url: 'https://alum.mit.edu/www/hiraiwa/pdf/humit2000.pdf' },
  harleyRitter2002: { label: 'Harley & Ritter 2002', url: 'https://doi.org/10.1353/lan.2002.0158' },
  bejar2003: { label: 'Béjar 2003' },
  bejarRezac2003: { label: 'Béjar & Rezac 2003', url: 'https://doi.org/10.1075/cilt.244.07bej' },
  holmbergHroarsdottir2004: { label: 'Holmberg & Hróarsdóttir 2004', url: 'https://doi.org/10.1016/j.lingua.2004.01.002' },
  pesetskyTorrego2007: { label: 'Pesetsky & Torrego 2007', url: 'https://doi.org/10.1075/la.101.14pes' },
  nevins2007: { label: 'Nevins 2007', url: 'https://doi.org/10.1007/s11049-006-9017-2' },
  baker2008: { label: 'Baker 2008', url: 'https://doi.org/10.1017/CBO9780511619830' },
  bobaljik2008: { label: 'Bobaljik 2008', url: 'https://doi.org/10.1093/oso/9780199213764.003.0010' },
  bejarRezac2009: { label: 'Béjar & Rezac 2009', url: 'https://doi.org/10.1162/ling.2009.40.1.35' },
  nevins2011: { label: 'Nevins 2011', url: 'https://doi.org/10.1007/s11049-011-9150-4' },
  arregiNevins2012: { label: 'Arregi & Nevins 2012', url: 'https://doi.org/10.1007/978-94-007-3889-8' },
  wurmbrand2012: { label: 'Wurmbrand 2012', url: 'https://doi.org/10.5117/TET2012.1.WURM' },
  zeijlstra2012: { label: 'Zeijlstra 2012', url: 'https://doi.org/10.1515/tlr-2012-0017' },
  bhattWalkow2013: { label: 'Bhatt & Walkow 2013', url: 'https://doi.org/10.1007/s11049-013-9203-y' },
  preminger2014: { label: 'Preminger 2014', url: 'https://doi.org/10.7551/mitpress/9780262027403.001.0001' },
  wurmbrand2014: { label: 'Wurmbrand 2014', url: 'https://doi.org/10.1075/lfab.11.06wur' },
  assmann2015: { label: 'Assmann et al. 2015', url: 'https://doi.org/10.1111/synt.12034' },
  marusic2015: { label: 'Marušič et al. 2015', url: 'https://doi.org/10.1111/synt.12025' },
  georgi2017: { label: 'Georgi 2017', url: 'https://doi.org/10.1162/LING_a_00255' },
  bjorkmanZeijlstra2019: { label: 'Bjorkman & Zeijlstra 2019', url: 'https://doi.org/10.1162/ling_a_00319' },
  keine2020: { label: 'Keine 2020', url: 'https://doi.org/10.7551/mitpress/12003.001.0001' },
  coonKeine2021: { label: 'Coon & Keine 2021', url: 'https://doi.org/10.1162/ling_a_00386' },
  barany2022: { label: 'Bárány & van der Wal 2022', url: 'https://doi.org/10.1162/ling_a_00418' },
  clem2023: { label: 'Clem 2023', url: 'https://doi.org/10.1162/ling_a_00432' },
  deal2024: { label: 'Deal 2024', url: 'https://doi.org/10.1162/ling_a_00455' },
  oxford2024: { label: 'Oxford 2024', url: 'https://doi.org/10.1162/ling_a_00478' },
  deal2025: { label: 'Deal 2025', url: 'https://doi.org/10.5070/BF2.48662' },
  brananErlewine2026: { label: 'Branan & Erlewine 2026', url: 'https://doi.org/10.1017/9781108864152' },
} satisfies Record<string, RefItem>;

function Source({ url, children }: { url: string; children: string }) {
  return (
    <a class="agree-src" href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function ParamRef({ refs }: { refs?: RefItem[] }) {
  if (!refs || !refs.length) return null;
  return (
    <p class="hint agree-refs">
      {refs.map((r, i) => (
        <span key={r.label}>
          {i > 0 && ' · '}
          {r.url ? <Source url={r.url}>{r.label}</Source> : r.label}
        </span>
      ))}
    </p>
  );
}

function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  testId,
  hint,
  refs,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  testId?: string;
  hint?: string;
  refs?: RefItem[];
}) {
  return (
    <label class="insp-field">
      <span>{label}</span>
      <select
        aria-label={label}
        data-testid={testId}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value as T)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && <p class="hint agree-subhint">{hint}</p>}
      <ParamRef refs={refs} />
    </label>
  );
}

export function AgreePanel() {
  const scope = appearanceScope;
  const active = activeTree.value;
  const owner = agreeOwner(active);
  const s = scope.value === 'canvas' ? canvasAgreeSettings.value : effectiveAgreeSettings(owner);
  const vis = visibleAgreeControls(s);
  const own = !!owner.agree && Object.keys(owner.agree).length > 0;
  const isDefault = isDefaultAgreeSettings(s);
  const update = (patch: Partial<AgreeSettings>) => void applyAgreeRules(scope.value, patch, owner.id);
  const report = lastAgreeReport.value;
  const sourceEntry = active.agreeFrom
    ? trees.value.find((t) => t.id === active.agreeFrom!.sourceId)
    : undefined;

  return (
    <div class="agree-panel" data-testid="agree-panel">
      <div class="scope ns-settings-scope" data-testid="agree-scope">
        <div class="seg small" role="group" aria-label="Agree settings scope">
          <button class={scope.value === 'tree' ? 'on' : ''} onClick={() => (scope.value = 'tree')}>
            This tree
          </button>
          <button class={scope.value === 'canvas' ? 'on' : ''} onClick={() => (scope.value = 'canvas')}>
            Whole canvas
          </button>
        </div>
        {own && (
          <button
            class="btn small"
            data-testid="agree-use-canvas"
            onClick={() => setAgreeOptions('tree', undefined, owner.id)}
          >
            Use canvas settings for this tree
          </button>
        )}
        {scope.value === 'canvas' && own && (
          <p class="hint">
            This tree has its own Agree settings. Canvas changes use Customize’s Ask / Replace / Keep policy.
          </p>
        )}
      </div>

      <section class="agree-actions">
        <div class="agree-run-row">
          <button
            class="btn primary grow"
            data-testid="run-agree"
            onClick={() => runAgreeOnTree()}
            title="Create a full copy of this tree with Agree arrows and valued features"
          >
            Run Agree (copy tree)
          </button>
          {sourceEntry && (
            <button
              class="btn small"
              data-testid="run-agree-source"
              onClick={() => runAgreeOnTree(sourceEntry.id)}
              title={`Re-run Agree with current settings on “${sourceEntry.name}”`}
            >
              On source
            </button>
          )}
        </div>
        <div class="row tight agree-reset-row">
          <span class="hint grow">
            {isDefault
              ? 'Default parameters active.'
              : scope.value === 'canvas'
                ? 'Canvas Agree settings differ from defaults.'
                : 'This tree differs from default Agree parameters.'}
          </span>
          {!isDefault && (
            <button
              class="btn small ghost"
              data-testid="agree-reset-defaults"
              onClick={() => void resetAgreeDefaults(scope.value, owner.id)}
            >
              Reset defaults
            </button>
          )}
        </div>
      </section>

      {report && (
        <section class={`agree-report agree-status-${report.status}`} data-testid="agree-report">
          <div class="agree-report-head">
            <span class={`agree-badge ${report.status}`}>
              {report.status === 'convergent'
                ? '✓ Convergent'
                : report.status === 'defaulted'
                  ? '≈ Default inserted'
                  : '✗ Crashed'}
            </span>
            <span class="agree-counts">
              {report.agreedCount} agreed · {report.failedCount} failed
            </span>
          </div>
          {report.error && <p class="pop-error">{report.error}</p>}
          {report.steps.length > 0 && (
            <ul class="agree-steps">
              {report.steps.map((st, idx) => (
                <li key={idx} class={`agree-step agree-step-${st.outcome}`}>
                  <strong>{st.probe}</strong> [{st.feature}]
                  {st.goal ? <> → <strong>{st.goal}</strong></> : null}
                  <span>: {st.detail}</span>
                </li>
              ))}
            </ul>
          )}
          {report.warnings.map((w, idx) => (
            <p class="hint warn" key={idx}>{w}</p>
          ))}
        </section>
      )}

      {/* Group 1 — Modular locus */}
      <details class="agree-group" open>
        <summary>
          <span>1. Modular locus</span>
          <span class="agree-sum">{s.locus}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<AgreeLocus>
            label="Where Agree applies"
            testId="agree-locus"
            value={s.locus}
            onChange={(locus) => update({ locus })}
            refs={
              s.locus === 'syntactic'
                ? [REF.chomsky2001]
                : s.locus === 'two-step'
                  ? [REF.arregiNevins2012, REF.bhattWalkow2013]
                  : [REF.bobaljik2008]
            }
            options={[
              { value: 'syntactic', label: 'Narrow syntax (single step)' },
              { value: 'two-step', label: 'Two-step: Agree-Link (syn) → Agree-Copy (PF)' },
              { value: 'postsyntactic', label: 'Post-syntactic (PF only)' },
            ]}
          />
        </div>
      </details>

      {/* Group 2 — Directionality */}
      <details class="agree-group" open>
        <summary>
          <span>2. Directionality</span>
          <span class="agree-sum">{s.direction}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<AgreeDirection>
            label="Search direction"
            testId="agree-direction"
            value={s.direction}
            onChange={(direction) => update({ direction })}
            refs={
              s.direction === 'downward'
                ? [REF.chomsky2001]
                : s.direction === 'cyclic'
                  ? [REF.bejarRezac2009]
                  : s.direction === 'bidirectional'
                    ? [REF.baker2008]
                    : undefined
            }
            options={[
              { value: 'downward', label: 'Downward (probe c-commands goal)' },
              { value: 'upward', label: 'Upward (goal c-commands probe)' },
              { value: 'cyclic', label: 'Cyclic (downward, then upward)' },
              { value: 'bidirectional', label: 'Bidirectional (both domains)' },
            ]}
          />
          {vis.upwardTrigger && (
            <SelectField<UpwardTrigger>
              label="Upward Agree trigger"
              testId="agree-upward-trigger"
              value={s.upwardTrigger}
              onChange={(upwardTrigger) => update({ upwardTrigger })}
              refs={
                s.upwardTrigger === 'interpretability'
                  ? [REF.zeijlstra2012]
                  : s.upwardTrigger === 'valuation-reverse'
                    ? [REF.wurmbrand2012, REF.wurmbrand2014]
                    : [REF.bjorkmanZeijlstra2019]
              }
              options={[
                { value: 'interpretability', label: 'Interpretability: [iF] > [uF] (Zeijlstra 2012)' },
                { value: 'valuation-reverse', label: 'Reverse valuation: [val] > [_] (Wurmbrand 2014)' },
                { value: 'accessibility', label: 'Upward Checking → downward val (B&Z 2019)' },
              ]}
            />
          )}
          {vis.cyclicExpansion && (
            <SelectField<CyclicExpansion>
              label="Cyclic expansion domain"
              testId="agree-cyclic-expansion"
              value={s.cyclicExpansion}
              onChange={(cyclicExpansion) => update({ cyclicExpansion })}
              refs={s.cyclicExpansion === 'head-projection' ? [REF.bejarRezac2009] : [REF.clem2023]}
              options={[
                { value: 'head-projection', label: 'Head projection → Spec,HP (Béjar & Rezac 2009)' },
                { value: 'xp-projection', label: 'XP projection → HP’s sister (Clem 2023)' },
              ]}
            />
          )}
          {vis.bidirectionalPriority && (
            <SelectField<BidirectionalPriority>
              label="Bidirectional priority"
              testId="agree-bidir-priority"
              value={s.bidirectionalPriority}
              onChange={(bidirectionalPriority) => update({ bidirectionalPriority })}
              refs={
                s.bidirectionalPriority === 'down-first'
                  ? [REF.baker2008]
                  : s.bidirectionalPriority === 'up-first'
                    ? [REF.assmann2015]
                    : [REF.barany2022]
              }
              options={[
                { value: 'down-first', label: 'Downward first, then upward' },
                { value: 'up-first', label: 'Upward first, then downward' },
                { value: 'simultaneous', label: 'Simultaneous domain' },
              ]}
            />
          )}
        </div>
      </details>

      {/* Group 3 — Feature system */}
      <details class="agree-group">
        <summary>
          <span>3. Feature system</span>
          <span class="agree-sum">{s.featureGeometry}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<InterpretabilityLink>
            label="Interpretability & valuation"
            value={s.interpretabilityLink}
            onChange={(interpretabilityLink) => update({ interpretabilityLink })}
            refs={s.interpretabilityLink === 'biconditional' ? [REF.chomsky2001] : [REF.pesetskyTorrego2007]}
            options={[
              { value: 'biconditional', label: 'Biconditional: uF ⇔ unvalued (Chomsky)' },
              { value: 'dissociated', label: 'Dissociated: iF:_ & uF:val allowed (P&T 2007)' },
            ]}
          />
          <SelectField<FeatureGeometry>
            label="Feature ontology / geometry"
            testId="agree-feature-geometry"
            value={s.featureGeometry}
            onChange={(featureGeometry) => update({ featureGeometry })}
            refs={
              s.featureGeometry === 'privative-geometry'
                ? [REF.harleyRitter2002, REF.bejar2003]
                : s.featureGeometry === 'binary'
                  ? [REF.nevins2007]
                  : s.featureGeometry === 'hybrid-nevins2011'
                    ? [REF.nevins2011]
                    : undefined
            }
            options={[
              { value: 'flat', label: 'Flat attribute–value pairs' },
              { value: 'privative-geometry', label: 'Privative geometry [φ[PART[SPKR]]]' },
              { value: 'binary', label: 'Full binary [±PART, ±AUTH, ±PL]' },
              { value: 'hybrid-nevins2011', label: 'Hybrid: binary Person + privative Number' },
            ]}
          />
          {vis.thirdPersonRep && (
            <SelectField<ThirdPersonRep>
              label="3rd person representation"
              testId="agree-third-person"
              value={s.thirdPersonRep}
              onChange={(thirdPersonRep) => update({ thirdPersonRep })}
              refs={s.thirdPersonRep === 'phi-node' ? [REF.bejarRezac2009] : [REF.preminger2014]}
              options={[
                { value: 'phi-node', label: 'Bare [φ] node (Béjar & Rezac 2009)' },
                { value: 'absent', label: 'Absent (no person feature)' },
              ]}
            />
          )}
          <SelectField<ProbeGranularity>
            label="Probe granularity"
            value={s.probeGranularity}
            onChange={(probeGranularity) => update({ probeGranularity })}
            refs={s.probeGranularity === 'bundled' ? [REF.chomsky2001] : [REF.bejar2003, REF.preminger2014]}
            options={[
              { value: 'bundled', label: 'Bundled φ-probe' },
              { value: 'split', label: 'Split probes (Person / Number / Gender)' },
            ]}
          />
        </div>
      </details>

      {/* Group 4 — Probe & multi-goal behavior */}
      <details class="agree-group">
        <summary>
          <span>4. Probe & multi-goal</span>
          <span class="agree-sum">{s.probeModel}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<ProbeModel>
            label="Probe architecture"
            testId="agree-probe-model"
            value={s.probeModel}
            onChange={(probeModel) => update({ probeModel })}
            refs={
              s.probeModel === 'single'
                ? [REF.chomsky2001]
                : s.probeModel === 'multiple'
                  ? [REF.hiraiwa2001]
                  : s.probeModel === 'interaction-satisfaction'
                    ? [REF.deal2024, REF.deal2025]
                    : [REF.bejarRezac2009, REF.coonKeine2021]
            }
            options={[
              { value: 'single', label: 'Single goal (stop after first match)' },
              { value: 'multiple', label: 'Multiple Agree (all eligible goals)' },
              { value: 'interaction-satisfaction', label: 'Interaction & Satisfaction (INT / SAT)' },
              { value: 'articulated', label: 'Articulated relativized probe' },
            ]}
          />
          {vis.multipleConstraints && (
            <SelectField<MultipleConstraints>
              label="Multiple Agree constraint"
              testId="agree-multiple-constraints"
              value={s.multipleConstraints}
              onChange={(multipleConstraints) => update({ multipleConstraints })}
              refs={s.multipleConstraints === 'unrestricted' ? [REF.hiraiwa2001] : [REF.nevins2007, REF.nevins2011]}
              options={[
                { value: 'unrestricted', label: 'Unrestricted (Hiraiwa 2001)' },
                { value: 'contiguous-matched', label: 'Contiguous Agree + Matched Values (Nevins)' },
              ]}
            />
          )}
          {vis.defaultSatisfaction && (
            <SelectField<DefaultSatisfaction>
              label="Default satisfaction (SAT)"
              testId="agree-default-sat"
              value={s.defaultSatisfaction}
              onChange={(defaultSatisfaction) => update({ defaultSatisfaction })}
              refs={[REF.deal2024, REF.oxford2024]}
              options={[
                { value: 'participant', label: 'SAT: [PART] (1st / 2nd person)' },
                { value: 'speaker', label: 'SAT: [SPKR] (1st person only)' },
                { value: 'plural', label: 'SAT: [PL] (plural)' },
                { value: 'insatiable', label: 'Insatiable (never halts)' },
              ]}
            />
          )}
          {vis.multiGoalResolution && (
            <SelectField<MultiGoalResolution>
              label="Multi-goal resolution"
              testId="agree-multi-resolution"
              value={s.multiGoalResolution}
              onChange={(multiGoalResolution) => update({ multiGoalResolution })}
              refs={
                s.multiGoalResolution === 'marked-wins'
                  ? [REF.bejarRezac2009]
                  : s.multiGoalResolution === 'gluttony-crash'
                    ? [REF.coonKeine2021]
                    : undefined
              }
              options={[
                { value: 'cumulative', label: 'Cumulative (e.g. omnivorous plural)' },
                { value: 'marked-wins', label: 'Most marked feature wins' },
                { value: 'gluttony-crash', label: 'Feature Gluttony (*conflict on mismatch)' },
              ]}
            />
          )}
        </div>
      </details>

      {/* Group 5 — Valuation & feature effects */}
      <details class="agree-group">
        <summary>
          <span>5. Valuation & side effects</span>
          <span class="agree-sum">{s.valuationMechanism}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<ValuationMechanism>
            label="Valuation mechanism"
            value={s.valuationMechanism}
            onChange={(valuationMechanism) => update({ valuationMechanism })}
            refs={s.valuationMechanism === 'copy' ? [REF.chomsky2001] : [REF.pesetskyTorrego2007]}
            options={[
              { value: 'copy', label: 'Feature copying (Chomsky)' },
              { value: 'sharing', label: 'Feature sharing / co-indexing (P&T 2007)' },
            ]}
          />
          {vis.caseAssignment && (
            <SelectField<CaseAssignment>
              label="Case assignment"
              testId="agree-case-assignment"
              value={s.caseAssignment}
              onChange={(caseAssignment) => update({ caseAssignment })}
              refs={s.caseAssignment === 'agree-reflex' ? [REF.chomsky2001] : [REF.marantz1991, REF.bobaljik2008]}
              options={[
                { value: 'agree-reflex', label: 'Reflex of Agree (T→NOM, v→ACC)' },
                { value: 'independent', label: 'Independent of Agree' },
              ]}
            />
          )}
          <SelectField<CheckedMarking>
            label="Checked feature marking"
            value={s.checkedMarking}
            onChange={(checkedMarking) => update({ checkedMarking })}
            refs={s.checkedMarking === 'strike-uninterpretable' ? [REF.chomsky2001] : undefined}
            options={[
              { value: 'strike-uninterpretable', label: 'Strike through valued [uF] (~~uF: val~~)' },
              { value: 'keep-plain', label: 'Keep valued [uF] unmarked' },
            ]}
          />
        </div>
      </details>

      {/* Group 6 — Minimal search & locality */}
      <details class="agree-group">
        <summary>
          <span>6. Minimal search & locality</span>
          <span class="agree-sum">{s.locality}</span>
        </summary>
        <div class="agree-group-body">
          {vis.searchOrder && (
            <SelectField<SearchOrder>
              label="Search order"
              testId="agree-search-order"
              value={s.searchOrder}
              onChange={(searchOrder) => update({ searchOrder })}
              refs={s.searchOrder === 'bfs' ? [REF.chomsky2013, REF.brananErlewine2026] : undefined}
              options={[
                { value: 'bfs', label: 'Breadth-first (Minimal Search / BFS)' },
                { value: 'dfs', label: 'Depth-first (DFS)' },
                { value: 'equidistant-specs', label: 'Equidistant specifiers first' },
              ]}
            />
          )}
          <SelectField<LocalityModel>
            label="Locality barriers"
            testId="agree-locality"
            value={s.locality}
            onChange={(locality) => update({ locality })}
            refs={
              s.locality === 'pic1'
                ? [REF.chomsky2000]
                : s.locality === 'pic2'
                  ? [REF.chomsky2001]
                  : s.locality === 'horizons'
                    ? [REF.keine2020]
                    : undefined
            }
            options={[
              { value: 'pic1', label: 'Phases: PIC1 (immediate spellout)' },
              { value: 'pic2', label: 'Phases: PIC2 (next higher phase head)' },
              { value: 'horizons', label: 'Horizons (π ⊣ X blocks whole XP)' },
              { value: 'none', label: 'No opacity barriers' },
            ]}
          />
          {vis.phaseHeads && (() => {
            const activePhases = parsePhaseHeads(s.phaseHeads);
            const hint =
              activePhases.length === 0
                ? 'No phase heads selected — PIC has no active barriers.'
                : activePhases.length === 1 && activePhases[0] === 'C'
                  ? 'Only C (CP) acts as a phase boundary.'
                  : undefined;
            const phaseRefs = s.phaseHeads === 'C,v' ? [REF.chomsky2000, REF.chomsky2001] : undefined;
            return (
              <div class="insp-field" data-testid="agree-phase-heads">
                <span>Phase heads</span>
                <div class="agree-check-row" role="group" aria-label="Phase heads">
                  {ALL_PHASE_HEADS.map((h) => {
                    const checked = activePhases.includes(h);
                    return (
                      <label key={h} class={`agree-check-pill ${checked ? 'on' : ''}`}>
                        <input
                          type="checkbox"
                          data-testid={`phase-head-${h}`}
                          checked={checked}
                          onChange={() => update({ phaseHeads: togglePhaseHead(s.phaseHeads, h) })}
                        />
                        <span>{h}</span>
                      </label>
                    );
                  })}
                </div>
                {hint && <p class="hint agree-subhint">{hint}</p>}
                <ParamRef refs={phaseRefs} />
              </div>
            );
          })()}
          {vis.horizonCategory && (
            <SelectField<HorizonCategory>
              label="Default horizon category"
              testId="agree-horizon-cat"
              value={s.horizonCategory}
              onChange={(horizonCategory) => update({ horizonCategory })}
              refs={[REF.keine2020]}
              options={[
                { value: 'CP', label: 'CP (blocks embedded clauses)' },
                { value: 'TP', label: 'TP' },
                { value: 'vP', label: 'vP' },
                { value: 'PP', label: 'PP' },
              ]}
            />
          )}
          {vis.specifierOpacity && (
            <SelectField<SpecifierOpacity>
              label="Specifier interiors (CED)"
              testId="agree-spec-opacity"
              value={s.specifierOpacity}
              onChange={(specifierOpacity) => update({ specifierOpacity })}
              refs={s.specifierOpacity === 'opaque-interior' ? [REF.huang1982] : undefined}
              options={[
                { value: 'opaque-interior', label: 'Opaque interior (edge visible)' },
                { value: 'transparent', label: 'Transparent' },
              ]}
            />
          )}
        </div>
      </details>

      {/* Group 7 — Goal eligibility & intervention */}
      <details class="agree-group">
        <summary>
          <span>7. Eligibility & intervention</span>
          <span class="agree-sum">{s.intervention}</span>
        </summary>
        <div class="agree-group-body">
          {vis.activityCondition && (
            <SelectField<ActivityCondition>
              label="Activity condition"
              testId="agree-activity"
              value={s.activityCondition}
              onChange={(activityCondition) => update({ activityCondition })}
              refs={s.activityCondition === 'active-only' ? [REF.chomsky2001] : [REF.baker2008, REF.preminger2014]}
              options={[
                { value: 'active-only', label: 'Active goals only (unvalued Case)' },
                { value: 'inactive-ok', label: 'Inactive goals permitted' },
              ]}
            />
          )}
          <SelectField<CaseDiscrimination>
            label="Case discrimination"
            value={s.caseDiscrimination}
            onChange={(caseDiscrimination) => update({ caseDiscrimination })}
            refs={s.caseDiscrimination !== 'none' ? [REF.bobaljik2008] : undefined}
            options={[
              { value: 'none', label: 'None (all cases eligible)' },
              { value: 'unmarked-only', label: 'Unmarked only (NOM / ABS)' },
              { value: 'unmarked-dependent', label: 'Unmarked + dependent (no DAT/OBL)' },
            ]}
          />
          <SelectField<InterventionModel>
            label="Ineligible intervener"
            value={s.intervention}
            onChange={(intervention) => update({ intervention })}
            refs={
              s.intervention === 'defective'
                ? [REF.chomsky2000, REF.holmbergHroarsdottir2004]
                : s.intervention === 'skip'
                  ? [REF.bobaljik2008, REF.preminger2014]
                  : [REF.rizzi1990]
            }
            options={[
              { value: 'defective', label: 'Defective Intervention (halts search)' },
              { value: 'skip', label: 'Skip / look past (transparent)' },
              { value: 'relativized', label: 'Relativized (blocks only matching feature)' },
            ]}
          />
        </div>
      </details>

      {/* Group 8 — Failure, defaults & licensing */}
      <details class="agree-group">
        <summary>
          <span>8. Failure & licensing</span>
          <span class="agree-sum">{s.failureOutcome}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<FailureOutcome>
            label="When Agree fails"
            testId="agree-failure-outcome"
            value={s.failureOutcome}
            onChange={(failureOutcome) => update({ failureOutcome })}
            refs={
              s.failureOutcome === 'crash'
                ? [REF.chomsky2001]
                : s.failureOutcome === 'default'
                  ? [REF.preminger2014]
                  : [REF.georgi2017]
            }
            options={[
              { value: 'crash', label: 'Crash (*ungrammatical)' },
              { value: 'default', label: 'Insert default value (Preminger 2014)' },
              { value: 'delete', label: 'Delete probe silently' },
            ]}
          />
          {vis.defaultValue && (
            <label class="insp-field">
              <span>Default φ-value</span>
              <input
                type="text"
                aria-label="Default φ-value"
                data-testid="agree-default-value"
                value={s.defaultValue}
                placeholder={defaultAgreeSettings.defaultValue}
                onInput={(e) => update({ defaultValue: (e.currentTarget as HTMLInputElement).value })}
                onKeyDown={(e) => e.stopPropagation()}
              />
            </label>
          )}
          <SelectField<PersonLicensing>
            label="Licensing check"
            value={s.personLicensing}
            onChange={(personLicensing) => update({ personLicensing })}
            refs={s.personLicensing === 'plc-participant' ? [REF.bejarRezac2003] : undefined}
            options={[
              { value: 'off', label: 'Off' },
              { value: 'plc-participant', label: 'PLC: 1st/2nd person must agree (*PLC)' },
              { value: 'case-filter', label: 'Case Filter: DPs need Case (*Case)' },
            ]}
          />
        </div>
      </details>

      {/* Group 9 — Conjunctions (&P) & Agree–Move timing */}
      <details class="agree-group">
        <summary>
          <span>9. &amp;P & Move timing</span>
          <span class="agree-sum">{s.conjunctionAgree}</span>
        </summary>
        <div class="agree-group-body">
          <SelectField<ConjunctionAgree>
            label="Conjunction (&P) agreement"
            testId="agree-conjunction"
            value={s.conjunctionAgree}
            onChange={(conjunctionAgree) => update({ conjunctionAgree })}
            hint={!vis.conjunctionClosest ? 'Linear Closest-Conjunct Agreement requires Two-step or Post-syntactic locus.' : undefined}
            refs={[REF.bhattWalkow2013, REF.marusic2015]}
            options={[
              { value: 'resolved-only', label: 'No-Peeking (&P resolved + default Gen)' },
              { value: 'highest', label: 'Highest-Conjunct (HCA)' },
              {
                value: 'closest',
                label: 'Closest-Conjunct (CCA, post-linearization)',
                disabled: !vis.conjunctionClosest,
              },
            ]}
          />
          {vis.conjunctionConsistency && (
            <div class="insp-field">
              <label class="toggle" title="Partial gender agreement with conjunct CX requires Num(CX) = Num(&P)">
                <input
                  type="checkbox"
                  checked={s.conjunctionConsistency}
                  onChange={(e) => update({ conjunctionConsistency: (e.currentTarget as HTMLInputElement).checked })}
                />
                <span class="track" aria-hidden="true"><span class="thumb" /></span>
                <span>Consistency Principle</span>
              </label>
              <ParamRef refs={[REF.marusic2015]} />
            </div>
          )}
          {vis.agreeMoveTiming && (
            <SelectField<AgreeMoveTiming>
              label="Agree vs. Move timing"
              testId="agree-move-timing"
              value={s.agreeMoveTiming}
              onChange={(agreeMoveTiming) => update({ agreeMoveTiming })}
              refs={
                s.agreeMoveTiming === 'agree-before-move'
                  ? [REF.chomsky2001]
                  : s.agreeMoveTiming === 'all-copies'
                    ? undefined
                    : [REF.georgi2017]
              }
              options={[
                { value: 'agree-before-move', label: 'Agree ≺ Move (base copy visible)' },
                { value: 'move-before-agree', label: 'Move ≺ Agree (highest copy visible)' },
                { value: 'georgi-pii', label: 'Georgi PII: [•F•] ≺ Agree ≺ [•EF•]' },
                { value: 'georgi-piii', label: 'Georgi PIII: [•EF•] ≺ Agree ≺ [•F•]' },
                { value: 'all-copies', label: 'All chain copies visible' },
              ]}
            />
          )}
        </div>
      </details>
    </div>
  );
}
