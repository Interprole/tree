# Параметрический движок Agree — полная документация

Документация описывает архитектуру, синтаксис признаков, все **31 параметр** (`AgreeSettings` в [`src/core/agree.ts`](../src/core/agree.ts)), разделённых на **10 групп**, условный гейтинг (`visibleAgreeControls`), миграции (`normalizeAgreeSettings`) и 7 встроенных примеров.

---

## 1. Обзор и работа в интерфейсе

- **Аккордеон в панели Agree:** по умолчанию все 10 групп **свёрнуты**; открытые пользователем группы сохраняются при переключении на вкладки **Edit / Customize** и обратно.
- **Сброс каждого параметра (`↺`):** рядом с каждым изменённым параметром появляется круглая стрелочка `↺` (`ResetBtn`), возвращающая конкретную настройку к значению по умолчанию.
- **Запуск:** откройте вкладку **Agree** и нажмите **Run Agree (copy tree)**. Создаётся независимая копия дерева с проведёнными стрелками (`agree` / `agree fail` / ремердж `plain`), означенными признаками, примечаниями (`*crash`, `*PCC`, `*NCC`, `*Gluttony`, `*FI`, `*PLC`, `*Case`), инкорпорацией дефективных целей (`φ+v`) и подъёмом по `EPP`.
- **Отчёт привязан к конкретному дереву (`agreeReport`):** при клике на согласованное дерево показывается только его отчёт; на входном дереве отчёт скрыт.
- **Область настроек:** переключатель **This tree | Whole canvas** с политикой `Ask / Replace / Keep`.

### Синтаксис признаков (`{...}`) и вкладка `Edit → Features`

Вкладка **Edit → Features** содержит единую кнопку **`+ Feature`**, постоянный набор чипов **Agree helpers** (не зависит от снятой глобальной вкладки `featureGeometry`), подробную справку и адаптивные инлайн-контролы:

| Запись | Тип | Что означает |
| --- | --- | --- |
| `uφ: _`, `uPers: _`, `uNum: _`, `uGen: _`, `uT[]` | Неозначенный (зонд) | Отрисовывается как линия `___` (или `[ ]`). При `Interpretability & valuation = Biconditional` (Chomsky) переключатель `Int (i) / Unint (u)` скрыт и префикс синхронизирован с означиванием; при `Dissociated` (Pesetsky & Torrego) доступен переключатель **`Int (i) | Unint (u)`**, дописывающий `i`/`u` прямо в код дерева. |
| `iφ: 3SG`, `Case: DAT`, `uT: PST` | Означенный | Пара «атрибут: значение». Распознаются лицо (`1/2/3`), число (`SG/DU/PL`), род (`M/F/N`), падеж. |
| `φ`, `PART`, `SPKR`, `ADDR`, `PL`, `DU`, `SG` | Привативный узел | Автоматически распознаются как означенные интерпретируемые признаки без отдельной глобальной настройки геометрии. |
| `+PART`, `-PART`, `+AUTH`, `-AUTH`, `+PL`, `-PL` | Бинарный знак | Бинарные признаки с кнопкой переключения `+/−`. |
| `PART↑`, `SPKR↑`, `PL↑`, `iφ: 1SG↑`, `+PART↑` | Динамическая интеракция (`↑`) | Маркер **Deal (2024/2025)** на признаке мишени. Кнопка `↑` **всегда доступна** в `Edit → Features` в режиме `Interaction & Satisfaction`. |
| `uφ: _ INT:φ SAT:PART` / `INT:PART+PL` | I&S-зонд | Свободные текстовые поля `INT` и `SAT` (через запятую; при сериализации сохраняются через `+`). **Пустое поле `SAT` означает `insatiable`**. |
| `uφ∧PART: _`, `uPART∨PL: _` | Составной артикулированный зонд | **Hammerly (2024)**: в режиме `Articulated` под неозначенным признаком появляются кнопки **`+ ∧`** и **`+ ∨`** (также принимается ASCII `&` и `\|`). Глобальный переключатель `Probe connective` убран, так как связка — свойство конкретного зонда. |
| `DEACT:some` / `DEACT:all` | Деактивация зонда | Индивидуальное перекрытие `articulatedDeactivation` на конкретном зонде. |
| `RES:separate` / `RES:cumulative` / `RES:marked` | Реализация нескольких целей | Индивидуальное перекрытие на конкретном зонде (по умолчанию — `separate`; глобальный `Default multi-goal realization` убран). |
| `uφ⊣CP: _`, `uφ⊣vP: _` | Горизонт (`⊣XP`) | Локальный горизонт **Keine (2020)**. |
| `CL` / `def` | Дефективная цель | Явная пометка для инкорпорации/клитизации (**Roberts 2010; van der Wal 2022; den Dikken & Dékány 2021**). |
| `EPP`, `•F•`, `•WH•`, `•EF•` | Триггер передвижения | Поднимает согласованную XP-цель в `Spec,HP` (стрелка Agree остаётся на нижней копии `#id/2`). |
| `~~uφ: 3PL~~` | Отмеченный / удалённый | Зачёркнутый признак. |

---

## 2. Все 31 параметр по 10 группам

### 1. Modular locus
1. **`locus`** (`'syntactic'` default | `'two-step'` | `'postsyntactic'`) — Chomsky 2001; Arregi & Nevins 2012; Bhatt & Walkow 2013; Bobaljik 2008.

### 2. Directionality
2. **`direction`** (`'cyclic'` default | `'downward'` | `'upward'` | `'bidirectional'`).
3. **`upwardTrigger`** (`'interpretability'` default | `'valuation-reverse'` | `'accessibility'`) — при `direction === 'upward'`.
4. **`cyclicExpansion`** (`'head-projection'` default | `'xp-projection'`) — при `direction === 'cyclic'`.
5. **`bidirectionalPriority`** (`'down-first'` default | `'up-first'` | `'simultaneous'`) — при `direction === 'bidirectional'`.

### 3. Feature system *(скрыта при `form-copy`)*
6. **`interpretabilityLink`** (`'dissociated'` default | `'biconditional'`) — Pesetsky & Torrego 2007 vs. Chomsky 2001. *(Глобальные `featureGeometry`, `thirdPersonRep` и `probeGranularity` убраны: онтология определяется самим видом признаков на вершинах в `Edit → Features`.)*

### 4. Probe & multi-goal
7. **`probeModel`** (`'single'` default | `'multiple'` | `'interaction-satisfaction'` | `'articulated'` | `'probe-activation'`).
   - `'probe-activation'` (Sichel & Toosarvandani 2025): после первого Agree с целью `G1` зонд активируется набором её признаков (с учётом вложенной геометрии расширенного лица `[δ] ⊂ [π] ⊂ [ANIM] ⊂ [HUM] ⊂ [ELD]` и `[π] ⊂ [PART] ⊂ [SPKR]`). Последующая цель `G′` согласуется только если `G′ ⊆ P`; иначе стрелка помечается как заблокированная (`⊈P`). Сочетается с `featureGluttony`, `plc-participant` и **Dependent Case as Agree** (вторая цель получает зависимый падеж, только если прошла проверку `G′ ⊆ P`).
8. **`multiProbeBehavior`** (`'independent'` default | `'composite'` | `'ordered-stop'` | `'ordered-pmc'`) — поведение головы с несколькими неозначенными (раздельными) зондами (`uPers`, `uNum`, `uGen`):
   - `'independent'` (Béjar 2003; Preminger 2014): каждый зонд ищет цель независимо;
   - `'composite'` (Coon & Bale 2014; Scott 2021; Deal 2024): объединённый поиск **одной общей цели** (`comp`);
   - `'ordered-stop'` (Béjar 2003; Müller 2009): строгий порядок; провал первого зонда прерывает остальные на той же голове;
   - `'ordered-pmc'` (Kalin & van Urk 2015; Poole 2024): строгий порядок; уже согласованные цели пропускаются последующими зондами той же головы.
9. **`articulatedDeactivation`** (`'some-is-enough'` default | `'all-or-nothing'`) — при `articulated`.
10. **`multipleConstraints`** (`'unrestricted'` default | `'contiguous-matched'`) — при `multiple`.
11. **`dynamicInteraction`** (`''` default; встроенные `part`, `spkr`, `pl` + **произвольные пользовательские признаки** через поле `+`) — при `interaction-satisfaction`. Маркеры `↑` на целях всегда активны в I&S.
12. **`featureGluttony`** (`false` default) — при `probeModel !== 'single'` (Coon & Keine 2021).

### 5. Valuation & side effects
13. **`valuationMechanism`** (`'copy'` default | `'sharing'` | `'form-copy'`):
    - `'copy'` — однократное копирование (Chomsky 2001);
    - `'sharing'` — коиндексация `[1]` с **транзитивным распространением значения** (Pesetsky & Torrego 2007);
    - `'form-copy'` — Agree as Merge / Form Copy (Roberts 2024; Collins 2026): сплошная стрелка ремерджа без `FC`, нижняя полная DP не зачёркивается.
14. **`defectiveGoals`** (`'off'` default | `'incorporate'`) — Roberts 2010; den Dikken & Dékány 2021; van der Wal 2022; Roberts 2024.
15. **`caseAssignment`** (`''` default; независимые слоты для четырёх падежей, все головные опции — структурное согласование):
    - **Unmarked (`NOM`/`ABS`)**: `'nom-agree'` (Agree с `T → NOM/ABS`, Chomsky 2001) | `'nom-default'` (default на оставшийся неозначенный `uCase`, Marantz 1991; Baker 2015; Preminger 2014). При активном `ERG` без `ACC` автоматически маркируется как `ABS`.
    - **Accusative (`ACC`)**: `'acc-v'` (Agree с `v → ACC` на дополнение; несовместим с `'erg-v'`) | `'acc-dep'` (Dependent Case as Agree — **2-я мишень `T`**).
    - **Ergative (`ERG`)**: `'erg-v'` (Agree с `v → ERG` на `Spec,vP`; несовместим с `'acc-v'`) | `'erg-dep'` (Dependent Case as Agree — **2-я мишень `v`**).
    - **Dative (`DAT`)**: `'dat-appl'` (Agree с `Appl → DAT`) | `'dat-dep'` (Dependent Case as Agree — **2-я мишень `V / Appl`**, например якутский в Poole 2024 §5).
    - **Механизм получения 2-й мишени** задаётся только в **группе 4**: один multi-goal зонд (Clem & Deal 2024) либо `multiProbeBehavior: 'ordered-pmc'` (Poole 2024, без дублирования в группе 5).
16. **`checkedMarking`** (`'keep-plain'` default | `'strike-uninterpretable'`).

### 6. Minimal search & locality
17. **`searchOrder`** (`'bfs'` default | `'dfs'`).
18. **`equidistantSpecs`** (`'strict'` default | `'equidistant'` | `'best-match'`).
19. **`locality`** (`'pic1'` default | `'pic2'` | `'horizons'` | `'none'`).
20. **`phaseHeads`** (`'C,v'` default; подмножество `C, v, D, P`).
21. **`horizonCategory`** (`'CP'` default | `'TP'` | `'vP'` | `'PP'`).
22. **`specifierOpacity`** (`'opaque-interior'` default | `'transparent'`).

### 7. Eligibility & intervention
23. **`activityCondition`** (`'inactive-ok'` default | `'active-only'`).
24. **`caseDiscrimination`** (`'unmarked-only'` default | `'none'` | `'unmarked-dependent'`).
25. **`intervention`** (`'skip'` default | `'defective'` | `'relativized'`) — скрывается, если одновременно выбраны `inactive-ok` (или `postsyntactic`/`form-copy`) и `caseDiscrimination: 'none'`.

### 8. Failure & licensing
26. **`failureOutcome`** (`'default'` default | `'crash'` | `'delete'`).
27. **`defaultValue`** (`'3SG'` default).
28. **`personLicensing`** (`'off'` default | `'plc-participant'` | `'case-filter'`).

### 9. Conjunction (&P) agreement
29. **`conjunctionAgree`** (`'resolved-only'` default | `'highest'` | `'closest'`).
30. **`conjunctionConsistency`** (`true` default).

### 10. Agree vs. Move timing *(скрыта при `postsyntactic`)*
31. **`agreeMoveTiming`** (`'agree-before-move'` default | `'move-before-agree'` | `'georgi-pii'` | `'georgi-piii'` | `'all-copies'`).

---

## 3. Встроенные примеры

1. **Agree: English T–DP, Case & EPP (Chomsky 2001)** — 1 группа.
2. **Agree: Icelandic Dative Intervention (Chomsky vs. Preminger vs. Bobaljik)** — 3 группы.
3. **Agree: PCC — Deal (2024), Béjar & Rezac, Nevins, Coon & Keine** — 5 групп.
4. **Agree: Weak PCC — Deal (2024) Dynamic I&S vs. Hammerly (2024)** — 4 группы (2×2; Deal использует `uφ: _ INT:φ` с пустым `SAT` = insatiable).
5. **Agree: Dependent Case as Agree (Clem & Deal 2024 vs. Poole 2024)** — 3 группы.
6. **Agree: Downward vs. Upward Agree (Chomsky vs. Zeijlstra)** — 2 группы.
7. **Agree: Agree as Merge & Defective Goals** — 2 группы: (1) ремердж неозначенного `T[uφ: _]` с полной DP (`form-copy`, сплошная стрелка без `FC`), (2) клитизация дефективной цели `les` на `v` (`copy` + `incorporate`, Roberts 2010; van der Wal 2022; den Dikken & Dékány 2021).
8. **Agree: Probe Activation & Zapotec Blocking (Sichel & Toosarvandani 2025)** — 4 группы (2×2): LDB (`*DP[δ] > Pron[δ, π]`), GCC (`3.HU > 3.AN` vs. `*3.AN > 3.HU`) и сочетание с Dependent Case as Agree (`2nd goal of T → ACC`).
