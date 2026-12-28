import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { applyAgreeRules, resetAgreeDefaults, runAgreeOnTree } from '../agree';
import {
  addDynamicInteraction,
  ALL_PHASE_HEADS,
  BUILTIN_DYNAMIC_INTERACTION_OPTIONS,
  defaultAgreeSettings,
  getCaseConfig,
  isDefaultAgreeSettings,
  parseDynamicInteraction,
  parsePhaseHeads,
  setCaseConfig,
  toggleDynamicInteraction,
  togglePhaseHead,
  visibleAgreeControls,
} from '../core/agree';
import type {
  AccCaseMode,
  ActivityCondition,
  AgreeDirection,
  AgreeLocus,
  AgreeMoveTiming,
  AgreeSettings,
  ArticulatedDeactivation,
  BidirectionalPriority,
  BuiltinDynamicInteractionOption,
  CaseDiscrimination,
  CheckedMarking,
  ConjunctionAgree,
  CyclicExpansion,
  DatCaseMode,
  DefectiveGoalsMode,
  EquidistantSpecs,
  ErgCaseMode,
  FailureOutcome,
  HorizonCategory,
  InterpretabilityLink,
  InterventionModel,
  LocalityModel,
  MultiProbeBehavior,
  MultipleConstraints,
  NomCaseMode,
  PersonLicensing,
  ProbeModel,
  SearchOrder,
  SpecifierOpacity,
  UpwardTrigger,
  ValuationMechanism,
} from '../core/agree';
import { ResetBtn } from './controls';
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
  bakerVinokurova2010: { label: 'Baker & Vinokurova 2010', url: 'https://doi.org/10.1007/s11049-010-9105-1' },
  baker2015: { label: 'Baker 2015' },
  bobaljik2008: { label: 'Bobaljik 2008', url: 'https://doi.org/10.1093/oso/9780199213764.003.0010' },
  bejarRezac2009: { label: 'Béjar & Rezac 2009', url: 'https://doi.org/10.1162/ling.2009.40.1.35' },
  roberts2010: { label: 'Roberts 2010' },
  nevins2011: { label: 'Nevins 2011', url: 'https://doi.org/10.1007/s11049-011-9150-4' },
  arregiNevins2012: { label: 'Arregi & Nevins 2012', url: 'https://doi.org/10.1007/978-94-007-3889-8' },
  wurmbrand2012: { label: 'Wurmbrand 2012', url: 'https://doi.org/10.5117/TET2012.1.WURM' },
  zeijlstra2012: { label: 'Zeijlstra 2012', url: 'https://doi.org/10.1515/tlr-2012-0017' },
  bhattWalkow2013: { label: 'Bhatt & Walkow 2013', url: 'https://doi.org/10.1007/s11049-013-9203-y' },
  preminger2014: { label: 'Preminger 2014', url: 'https://doi.org/10.7551/mitpress/9780262027403.001.0001' },
  wurmbrand2014: { label: 'Wurmbrand 2014', url: 'https://doi.org/10.1075/lfab.11.06wur' },
  assmann2015: { label: 'Assmann et al. 2015', url: 'https://doi.org/10.1111/synt.12034' },
  deal2015: { label: 'Deal 2015' },
  marusic2015: { label: 'Marušič et al. 2015', url: 'https://doi.org/10.1111/synt.12025' },
  georgi2017: { label: 'Georgi 2017', url: 'https://doi.org/10.1162/LING_a_00255' },
  bjorkmanZeijlstra2019: { label: 'Bjorkman & Zeijlstra 2019', url: 'https://doi.org/10.1162/ling_a_00319' },
  coonBale2014: { label: 'Coon & Bale 2014' },
  kalinVanUrk2015: { label: 'Kalin & van Urk 2015' },
  muller2009: { label: 'Müller 2009' },
  scott2021: { label: 'Scott 2021' },
  keine2020: { label: 'Keine 2020', url: 'https://doi.org/10.7551/mitpress/12003.001.0001' },
  coonKeine2021: { label: 'Coon & Keine 2021', url: 'https://doi.org/10.1162/ling_a_00386' },
  denDikkenDekany2021: { label: 'den Dikken & Dékány 2021', url: 'https://doi.org/10.5281/zenodo.4680264' },
  barany2022: { label: 'Bárány & van der Wal 2022', url: 'https://doi.org/10.1162/ling_a_00418' },
  vanDerWal2022: { label: 'van der Wal 2022', url: 'https://doi.org/10.1093/oso/9780198844280.001.0001' },
  clem2023: { label: 'Clem 2023', url: 'https://doi.org/10.1162/ling_a_00432' },
  clemDeal2024: { label: 'Clem & Deal 2024', url: 'https://doi.org/10.1162/ling_a_00529' },
  deal2024: { label: 'Deal 2024', url: 'https://doi.org/10.1162/ling_a_00455' },
  hammerly2024: { label: 'Hammerly 2024' },
  oxford2024: { label: 'Oxford 2024', url: 'https://doi.org/10.1162/ling_a_00478' },
  poole2024: { label: 'Poole 2024', url: 'https://doi.org/10.16995/glossa.9894' },
  roberts2024: { label: 'Roberts 2024', url: 'https://doi.org/10.1515/probus-2024-2003' },
  sichelToosarvandani2025: { label: 'Sichel & Toosarvandani 2025', url: 'https://doi.org/10.1162/ling_a_00517' },
  deal2025: { label: 'Deal 2025', url: 'https://doi.org/10.5070/BF2.48662' },
  brananErlewine2026: { label: 'Branan & Erlewine 2026', url: 'https://doi.org/10.1017/9781108864152' },
  collins2026: { label: 'Collins 2026' },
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

const openAgreeGroups = signal<Record<string, boolean>>({});
const dynCustomDraft = signal('');

function AgreeGroup({
  id,
  title,
  summary,
  children,
}: {
  id: string;
  title: string;
  summary: string;
  children: ComponentChildren;
}) {
  const isOpen = !!openAgreeGroups.value[id];
  return (
    <details
      class="agree-group"
      open={isOpen}
      onToggle={(e) => {
        const nextOpen = (e.currentTarget as HTMLDetailsElement).open;
        if (!!openAgreeGroups.peek()[id] !== nextOpen) {
          openAgreeGroups.value = { ...openAgreeGroups.peek(), [id]: nextOpen };
        }
      }}
    >
      <summary>
        <span>{title}</span>
        <span class="agree-sum">{summary}</span>
      </summary>
      <div class="agree-group-body">{children}</div>
    </details>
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
  reset,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  testId?: string;
  hint?: string;
  refs?: RefItem[];
  reset?: () => void;
}) {
  return (
    <label class="insp-field">
      <span class="lbl agree-label-row">
        <span>{label}</span>
        <ResetBtn reset={reset} />
      </span>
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
  const resetParam = <K extends keyof AgreeSettings>(k: K) =>
    s[k] === defaultAgreeSettings[k] ? undefined : () => update({ [k]: defaultAgreeSettings[k] } as Partial<AgreeSettings>);
  const report = active.agreeReport ?? (lastAgreeReport.value && !lastAgreeReport.value.ok ? lastAgreeReport.value : null);
  const sourceEntry = active.agreeFrom?.sourceId
    ? trees.value.find((t) => t.id === active.agreeFrom!.sourceId)
    : undefined;
  const inputSource = !sourceEntry ? active.agreeFrom?.inputSource : undefined;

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
              onClick={() =>
                runAgreeOnTree(
                  sourceEntry.id,
                  undefined,
                  active.agree && Object.keys(active.agree).length > 0 ? effectiveAgreeSettings(active) : undefined,
                )
              }
              title={`Re-run Agree with current settings on “${sourceEntry.name}”`}
            >
              On source
            </button>
          )}
          {inputSource && (
            <button
              class="btn small"
              data-testid="run-agree-input"
              onClick={() => runAgreeOnTree(active.id, inputSource)}
              title="Re-run Agree with current settings on this tree's original input"
            >
              Re-run from input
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
      <AgreeGroup id="g1" title="1. Modular locus" summary={s.locus}>
        <SelectField<AgreeLocus>
          label="Where Agree applies"
          testId="agree-locus"
          value={s.locus}
          onChange={(locus) => update({ locus })}
          reset={resetParam('locus')}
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
      </AgreeGroup>

      {/* Group 2 — Directionality */}
      <AgreeGroup id="g2" title="2. Directionality" summary={s.direction}>
        <SelectField<AgreeDirection>
          label="Search direction"
          testId="agree-direction"
          value={s.direction}
          onChange={(direction) => update({ direction })}
          reset={resetParam('direction')}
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
            reset={resetParam('upwardTrigger')}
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
            reset={resetParam('cyclicExpansion')}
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
            reset={resetParam('bidirectionalPriority')}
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
      </AgreeGroup>

      {/* Group 3 — Feature system */}
      {vis.interpretabilityLink && (
        <AgreeGroup id="g3" title="3. Feature system" summary={s.interpretabilityLink}>
          <SelectField<InterpretabilityLink>
            label="Interpretability & valuation"
            testId="agree-interpretability"
            value={s.interpretabilityLink}
            onChange={(interpretabilityLink) => update({ interpretabilityLink })}
            reset={resetParam('interpretabilityLink')}
            refs={s.interpretabilityLink === 'biconditional' ? [REF.chomsky2001] : [REF.pesetskyTorrego2007]}
            options={[
              { value: 'biconditional', label: 'Biconditional: uF ⇔ unvalued (Chomsky)' },
              { value: 'dissociated', label: 'Dissociated: iF:_ & uF:val allowed (P&T 2007)' },
            ]}
          />
        </AgreeGroup>
      )}

      {/* Group 4 — Probe & multi-goal behavior */}
      <AgreeGroup id="g4" title="4. Probe & multi-goal" summary={s.probeModel}>
        <SelectField<ProbeModel>
          label="Probe architecture"
          testId="agree-probe-model"
          value={s.probeModel}
          onChange={(probeModel) => update({ probeModel })}
          reset={resetParam('probeModel')}
          refs={
            s.probeModel === 'single'
              ? [REF.chomsky2001]
              : s.probeModel === 'multiple'
                ? [REF.hiraiwa2001]
                : s.probeModel === 'interaction-satisfaction'
                  ? [REF.deal2024, REF.deal2025]
                  : s.probeModel === 'probe-activation'
                    ? [REF.sichelToosarvandani2025]
                    : [REF.bejarRezac2009, REF.coonKeine2021, REF.hammerly2024]
          }
          options={[
            { value: 'single', label: 'Single goal (stop after first match)' },
            { value: 'multiple', label: 'Multiple Agree (all eligible goals)' },
            { value: 'interaction-satisfaction', label: 'Interaction & Satisfaction (INT / SAT)' },
            { value: 'articulated', label: 'Articulated relativized probe' },
            { value: 'probe-activation', label: 'Probe Activation (G′ ⊆ P, Sichel & Toosarvandani)' },
          ]}
        />
        <SelectField<MultiProbeBehavior>
          label="Multi-probe head (split probes)"
          testId="agree-multi-probe"
          value={s.multiProbeBehavior}
          onChange={(multiProbeBehavior) => update({ multiProbeBehavior })}
          reset={resetParam('multiProbeBehavior')}
          refs={
            s.multiProbeBehavior === 'independent'
              ? [REF.bejar2003, REF.preminger2014]
              : s.multiProbeBehavior === 'composite'
                ? [REF.coonBale2014, REF.scott2021, REF.deal2024]
                : s.multiProbeBehavior === 'ordered-stop'
                  ? [REF.bejar2003, REF.muller2009]
                  : [REF.kalinVanUrk2015, REF.poole2024]
          }
          options={[
            { value: 'independent', label: 'Independent (each probe searches freely)' },
            { value: 'composite', label: 'Composite (joint search for one shared goal)' },
            { value: 'ordered-stop', label: 'Ordered — stop if earlier probe fails' },
            { value: 'ordered-pmc', label: 'Ordered + PMC (skip earlier agreed goals)' },
          ]}
        />
        {vis.articulatedDeactivation && (
          <SelectField<ArticulatedDeactivation>
            label="Default probe deactivation"
            testId="agree-articulated-deactivation"
            value={s.articulatedDeactivation}
            onChange={(articulatedDeactivation) => update({ articulatedDeactivation })}
            reset={resetParam('articulatedDeactivation')}
            hint="Override per probe (DEACT:some / DEACT:all) in Edit → Features."
            refs={
              s.articulatedDeactivation === 'some-is-enough'
                ? [REF.bejarRezac2009, REF.coonKeine2021, REF.hammerly2024]
                : [REF.hammerly2024]
            }
            options={[
              { value: 'some-is-enough', label: 'Some-is-enough (partial deactivation)' },
              { value: 'all-or-nothing', label: 'All-or-nothing (full match only)' },
            ]}
          />
        )}
        {vis.multipleConstraints && (
          <SelectField<MultipleConstraints>
            label="Multiple Agree constraint"
            testId="agree-multiple-constraints"
            value={s.multipleConstraints}
            onChange={(multipleConstraints) => update({ multipleConstraints })}
            reset={resetParam('multipleConstraints')}
            refs={s.multipleConstraints === 'unrestricted' ? [REF.hiraiwa2001] : [REF.nevins2007, REF.nevins2011]}
            options={[
              { value: 'unrestricted', label: 'Unrestricted (Hiraiwa 2001)' },
              { value: 'contiguous-matched', label: 'Contiguous Agree + Matched Values (Nevins)' },
            ]}
          />
        )}
        {vis.dynamicInteraction && (() => {
          const activeDyn = parseDynamicInteraction(s.dynamicInteraction);
          const customDyn = activeDyn.filter((t) => !(BUILTIN_DYNAMIC_INTERACTION_OPTIONS as readonly string[]).includes(t));
          const dynLabels: Record<BuiltinDynamicInteractionOption, string> = {
            part: 'PART',
            spkr: 'SPKR',
            pl: 'PL',
          };
          const commitCustom = () => {
            const tok = dynCustomDraft.value.trim();
            if (!tok) return;
            update({ dynamicInteraction: addDynamicInteraction(s.dynamicInteraction, tok) });
            dynCustomDraft.value = '';
          };
          return (
            <div class="insp-field" data-testid="agree-dynamic-interaction">
              <span class="lbl agree-label-row">
                <span>Dynamic interaction</span>
                <ResetBtn reset={resetParam('dynamicInteraction')} />
              </span>
              <div class="agree-check-row" role="group" aria-label="Dynamic interaction">
                {BUILTIN_DYNAMIC_INTERACTION_OPTIONS.map((opt) => {
                  const checked = activeDyn.includes(opt);
                  return (
                    <label key={opt} class={`agree-check-pill ${checked ? 'on' : ''}`}>
                      <input
                        type="checkbox"
                        data-testid={`dynamic-int-${opt}`}
                        checked={checked}
                        onChange={() => update({ dynamicInteraction: toggleDynamicInteraction(s.dynamicInteraction, opt) })}
                      />
                      <span>{dynLabels[opt]}</span>
                    </label>
                  );
                })}
                {customDyn.map((tok) => (
                  <span key={tok} class="agree-check-pill on">
                    <span>{tok.toUpperCase()}</span>
                    <button
                      type="button"
                      class="agree-pill-x"
                      title={`Remove ${tok.toUpperCase()}`}
                      aria-label={`Remove dynamic interaction ${tok}`}
                      onClick={() => update({ dynamicInteraction: toggleDynamicInteraction(s.dynamicInteraction, tok) })}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <div class="agree-dyn-add">
                <input
                  type="text"
                  data-testid="dynamic-int-custom-input"
                  aria-label="Add custom dynamic interaction feature"
                  placeholder="Custom feature (e.g. ANIM)"
                  value={dynCustomDraft.value}
                  onInput={(e) => (dynCustomDraft.value = (e.currentTarget as HTMLInputElement).value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitCustom();
                    }
                  }}
                />
                <button
                  type="button"
                  class="btn small"
                  data-testid="dynamic-int-add-btn"
                  title="Add custom dynamic interaction feature"
                  onClick={commitCustom}
                >
                  +
                </button>
              </div>
              <p class="hint agree-subhint">
                Mark individual goal features with ↑ in Edit → Features (always active in I&amp;S mode).
              </p>
              <ParamRef refs={[REF.deal2024, REF.clemDeal2024, REF.deal2025]} />
            </div>
          );
        })()}
        {vis.featureGluttony && (
          <div class="insp-field">
            <label class="toggle" title="Multiple incompatible φ-values on one probe crash with *Gluttony (Coon & Keine 2021)">
              <input
                type="checkbox"
                data-testid="agree-feature-gluttony"
                checked={s.featureGluttony}
                onChange={(e) => update({ featureGluttony: (e.currentTarget as HTMLInputElement).checked })}
              />
              <span class="track" aria-hidden="true"><span class="thumb" /></span>
              <span>Feature Gluttony (*conflict on mismatch)</span>
              <ResetBtn reset={resetParam('featureGluttony')} />
            </label>
            <ParamRef refs={[REF.coonKeine2021]} />
          </div>
        )}
      </AgreeGroup>

      {/* Group 5 — Valuation & feature effects */}
      <AgreeGroup id="g5" title="5. Valuation & side effects" summary={s.valuationMechanism}>
        <SelectField<ValuationMechanism>
          label="Valuation mechanism"
          testId="agree-valuation-mechanism"
          value={s.valuationMechanism}
          onChange={(valuationMechanism) => update({ valuationMechanism })}
          reset={resetParam('valuationMechanism')}
          refs={
            s.valuationMechanism === 'copy'
              ? [REF.chomsky2001]
              : s.valuationMechanism === 'sharing'
                ? [REF.pesetskyTorrego2007]
                : [REF.roberts2024, REF.collins2026]
          }
          options={[
            { value: 'copy', label: 'Feature copying (Chomsky)' },
            { value: 'sharing', label: 'Feature sharing / co-indexing (P&T 2007)' },
            { value: 'form-copy', label: 'Agree as Merge / Form Copy (Roberts 2024; Collins 2026)' },
          ]}
        />
        {vis.defectiveGoals && (
          <SelectField<DefectiveGoalsMode>
            label="Defective goals (clitics / inc.)"
            testId="agree-defective-goals"
            value={s.defectiveGoals}
            onChange={(defectiveGoals) => update({ defectiveGoals })}
            reset={resetParam('defectiveGoals')}
            refs={s.defectiveGoals === 'incorporate' ? [REF.roberts2010, REF.denDikkenDekany2021, REF.vanDerWal2022, REF.roberts2024] : undefined}
            options={[
              { value: 'off', label: 'Off (phrasal goals only)' },
              { value: 'incorporate', label: 'Incorporate clitics / bare nominals (φ+v)' },
            ]}
          />
        )}
        {vis.caseAssignment && (() => {
          const cfg = getCaseConfig(s.caseAssignment);
          const anyActive = cfg.nom !== 'off' || cfg.acc !== 'off' || cfg.erg !== 'off' || cfg.dat !== 'off';
          const caseRefs: RefItem[] = [];
          const pushRef = (ref: RefItem) => {
            if (!caseRefs.includes(ref)) caseRefs.push(ref);
          };
          const hasHeadAgree =
            cfg.nom === 'nom-agree' || cfg.acc === 'acc-v' || cfg.erg === 'erg-v' || cfg.dat === 'dat-appl';
          if (!anyActive) {
            pushRef(REF.marantz1991);
            pushRef(REF.bobaljik2008);
          } else {
            if (hasHeadAgree) pushRef(REF.chomsky2001);
            if (cfg.nom === 'nom-default') {
              pushRef(REF.marantz1991);
              pushRef(REF.preminger2014);
            }
            if (cfg.dat === 'dat-dep') pushRef(REF.bakerVinokurova2010);
            if (cfg.hasAnyDep) {
              if (s.multiProbeBehavior === 'ordered-pmc') pushRef(REF.poole2024);
              if (s.probeModel === 'probe-activation') pushRef(REF.sichelToosarvandani2025);
              else if (s.probeModel !== 'single') pushRef(REF.clemDeal2024);
              if (s.multiProbeBehavior !== 'ordered-pmc' && s.probeModel === 'single') {
                pushRef(REF.clemDeal2024);
                pushRef(REF.poole2024);
              }
            }
            if ((hasHeadAgree && cfg.hasAnyDep) || (cfg.acc === 'acc-dep' && cfg.erg === 'erg-dep')) {
              pushRef(REF.baker2015);
            }
          }
          return (
            <div class="insp-field" data-testid="agree-case-assignment">
              <SelectField<NomCaseMode>
                label="Unmarked case (NOM / ABS)"
                testId="case-assign-nom"
                value={cfg.nom}
                onChange={(nom) => update({ caseAssignment: setCaseConfig(s.caseAssignment, { nom }) })}
                reset={cfg.nom !== 'off' ? () => update({ caseAssignment: setCaseConfig(s.caseAssignment, { nom: 'off' }) }) : undefined}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'nom-agree', label: 'Agree with T (T → NOM/ABS)' },
                  { value: 'nom-default', label: 'Default (unvalued uCase)' },
                ]}
              />
              <SelectField<AccCaseMode>
                label="Accusative (ACC)"
                testId="case-assign-acc"
                value={cfg.acc}
                onChange={(acc) => update({ caseAssignment: setCaseConfig(s.caseAssignment, { acc }) })}
                reset={cfg.acc !== 'off' ? () => update({ caseAssignment: setCaseConfig(s.caseAssignment, { acc: 'off' }) }) : undefined}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'acc-v', label: 'Agree with v (v → ACC)', disabled: cfg.erg === 'erg-v' },
                  { value: 'acc-dep', label: 'Dependent Case as Agree (2nd goal of T)' },
                ]}
              />
              <SelectField<ErgCaseMode>
                label="Ergative (ERG)"
                testId="case-assign-erg"
                value={cfg.erg}
                onChange={(erg) => update({ caseAssignment: setCaseConfig(s.caseAssignment, { erg }) })}
                reset={cfg.erg !== 'off' ? () => update({ caseAssignment: setCaseConfig(s.caseAssignment, { erg: 'off' }) }) : undefined}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'erg-v', label: 'Agree with v (v → ERG)', disabled: cfg.acc === 'acc-v' },
                  { value: 'erg-dep', label: 'Dependent Case as Agree (2nd goal of v)' },
                ]}
              />
              <SelectField<DatCaseMode>
                label="Dative (DAT)"
                testId="case-assign-dat"
                value={cfg.dat}
                onChange={(dat) => update({ caseAssignment: setCaseConfig(s.caseAssignment, { dat }) })}
                reset={cfg.dat !== 'off' ? () => update({ caseAssignment: setCaseConfig(s.caseAssignment, { dat: 'off' }) }) : undefined}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'dat-appl', label: 'Agree with Appl (Appl → DAT)' },
                  { value: 'dat-dep', label: 'Dependent Case as Agree (2nd goal of V / Appl)' },
                ]}
              />
              {(cfg.acc === 'acc-v' || cfg.erg === 'erg-v') && (
                <p class="hint agree-subhint">v can assign structural Agree case to either ACC or ERG, not both.</p>
              )}
              {cfg.hasAnyDep && (
                <p class="hint agree-subhint">
                  {s.multiProbeBehavior === 'ordered-pmc'
                    ? '2nd goal reached via Group 4: Ordered + PMC (Poole 2024).'
                    : s.probeModel === 'probe-activation'
                      ? '2nd goal reached via Group 4: Probe Activation (Sichel & Toosarvandani 2025) when G′ ⊆ P.'
                      : s.probeModel !== 'single'
                        ? '2nd goal reached via Group 4: multi-goal probe (Clem & Deal 2024).'
                        : 'Needs a 2nd goal: enable a multi-goal probe (Clem & Deal 2024), Probe Activation (Sichel & Toosarvandani 2025), or Ordered + PMC (Poole 2024) in Group 4.'}
                </p>
              )}
              {!anyActive && (
                <p class="hint agree-subhint">All off — Independent / Configurational Case.</p>
              )}
              <ParamRef refs={caseRefs} />
            </div>
          );
        })()}
        <SelectField<CheckedMarking>
          label="Checked feature marking"
          value={s.checkedMarking}
          onChange={(checkedMarking) => update({ checkedMarking })}
          reset={resetParam('checkedMarking')}
          refs={s.checkedMarking === 'strike-uninterpretable' ? [REF.chomsky2001] : undefined}
          options={[
            { value: 'strike-uninterpretable', label: 'Strike through valued [uF] (~~uF: val~~)' },
            { value: 'keep-plain', label: 'Keep valued [uF] unmarked' },
          ]}
        />
      </AgreeGroup>

      {/* Group 6 — Minimal search & locality */}
      <AgreeGroup id="g6" title="6. Minimal search & locality" summary={s.locality}>
        {vis.searchOrder && (
          <SelectField<SearchOrder>
            label="Search order"
            testId="agree-search-order"
            value={s.searchOrder}
            onChange={(searchOrder) => update({ searchOrder })}
            reset={resetParam('searchOrder')}
            refs={s.searchOrder === 'bfs' ? [REF.chomsky2013, REF.brananErlewine2026] : undefined}
            options={[
              { value: 'bfs', label: 'Breadth-first (Minimal Search / BFS)' },
              { value: 'dfs', label: 'Depth-first (DFS)' },
            ]}
          />
        )}
        {vis.equidistantSpecs && (
          <SelectField<EquidistantSpecs>
            label="Equidistant specifiers"
            testId="agree-equidistant-specs"
            value={s.equidistantSpecs}
            onChange={(equidistantSpecs) => update({ equidistantSpecs })}
            reset={resetParam('equidistantSpecs')}
            refs={s.equidistantSpecs === 'best-match' ? [REF.hammerly2024] : undefined}
            options={[
              { value: 'strict', label: 'Strict outer-over-inner' },
              { value: 'equidistant', label: 'Equidistant (skip ineligible outer spec)' },
              { value: 'best-match', label: 'Equidistant + Best Match (Hammerly 2024)' },
            ]}
          />
        )}
        <SelectField<LocalityModel>
          label="Locality barriers"
          testId="agree-locality"
          value={s.locality}
          onChange={(locality) => update({ locality })}
          reset={resetParam('locality')}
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
              <span class="lbl agree-label-row">
                <span>Phase heads</span>
                <ResetBtn reset={resetParam('phaseHeads')} />
              </span>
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
            reset={resetParam('horizonCategory')}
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
            reset={resetParam('specifierOpacity')}
            refs={s.specifierOpacity === 'opaque-interior' ? [REF.huang1982] : undefined}
            options={[
              { value: 'opaque-interior', label: 'Opaque interior (edge visible)' },
              { value: 'transparent', label: 'Transparent' },
            ]}
          />
        )}
      </AgreeGroup>

      {/* Group 7 — Goal eligibility & intervention */}
      <AgreeGroup id="g7" title="7. Eligibility & intervention" summary={vis.intervention ? s.intervention : 'all eligible'}>
        {vis.activityCondition && (
          <SelectField<ActivityCondition>
            label="Activity condition"
            testId="agree-activity"
            value={s.activityCondition}
            onChange={(activityCondition) => update({ activityCondition })}
            reset={resetParam('activityCondition')}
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
          reset={resetParam('caseDiscrimination')}
          refs={s.caseDiscrimination !== 'none' ? [REF.bobaljik2008] : undefined}
          options={[
            { value: 'none', label: 'None (all cases eligible)' },
            { value: 'unmarked-only', label: 'Unmarked only (NOM / ABS)' },
            { value: 'unmarked-dependent', label: 'Unmarked + dependent (no DAT/OBL)' },
          ]}
        />
        {vis.intervention && (
          <SelectField<InterventionModel>
            label="Ineligible intervener"
            testId="agree-intervention"
            value={s.intervention}
            onChange={(intervention) => update({ intervention })}
            reset={resetParam('intervention')}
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
        )}
      </AgreeGroup>

      {/* Group 8 — Failure, defaults & licensing */}
      <AgreeGroup id="g8" title="8. Failure & licensing" summary={s.failureOutcome}>
        <SelectField<FailureOutcome>
          label="When Agree fails"
          testId="agree-failure-outcome"
          value={s.failureOutcome}
          onChange={(failureOutcome) => update({ failureOutcome })}
          reset={resetParam('failureOutcome')}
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
            <span class="lbl agree-label-row">
              <span>Default φ-value</span>
              <ResetBtn reset={resetParam('defaultValue')} />
            </span>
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
          reset={resetParam('personLicensing')}
          refs={s.personLicensing === 'plc-participant' ? [REF.bejarRezac2003] : undefined}
          options={[
            { value: 'off', label: 'Off' },
            { value: 'plc-participant', label: 'PLC: 1st/2nd person must agree (*PLC)' },
            { value: 'case-filter', label: 'Case Filter: DPs need Case (*Case)' },
          ]}
        />
      </AgreeGroup>

      {/* Group 9 — Conjunctions (&P) agreement */}
      <AgreeGroup id="g9" title="9. Conjunction (&P) agreement" summary={s.conjunctionAgree}>
        <SelectField<ConjunctionAgree>
          label="Conjunction (&P) agreement"
          testId="agree-conjunction"
          value={s.conjunctionAgree}
          onChange={(conjunctionAgree) => update({ conjunctionAgree })}
          reset={resetParam('conjunctionAgree')}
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
              <ResetBtn reset={resetParam('conjunctionConsistency')} />
            </label>
            <ParamRef refs={[REF.marusic2015]} />
          </div>
        )}
      </AgreeGroup>

      {/* Group 10 — Agree vs. Move timing */}
      {vis.agreeMoveTiming && (
        <AgreeGroup id="g10" title="10. Agree vs. Move timing" summary={s.agreeMoveTiming}>
          <SelectField<AgreeMoveTiming>
            label="Agree vs. Move timing"
            testId="agree-move-timing"
            value={s.agreeMoveTiming}
            onChange={(agreeMoveTiming) => update({ agreeMoveTiming })}
            reset={resetParam('agreeMoveTiming')}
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
        </AgreeGroup>
      )}
    </div>
  );
}
