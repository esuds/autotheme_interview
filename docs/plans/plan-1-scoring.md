# Implementation Plan 1 — Scoring

**Derives from:** [`docs/spikes/spike-1-scoring.md`](../spikes/spike-1-scoring.md) (Tasks 1.1 and 1.2)
**Feeds:** PRD §9 (Q1/Q2), PRD §6 (calibration table + the README discrepancy)
**Target repo:** `../autotheme_implemented/` — **not this one.**
**Timebox:** half a day, sequenced so Milestone A alone is worth shipping.
**Status:** READY

> **Hard constraint.** `src/score.ts` in the candidate repo must stay a stub. It is the
> deliverable the exercise assesses (PRD §2). Every code change in this plan lands in the
> reference repo `../autotheme_implemented/`. The only things that come back to this repo
> are documentation edits: PRD §9, PRD §6, and the spike's decision log.

---

## Baseline — what I verified before planning

I ran the reference repo's committed artifacts rather than trusting the PRD's summary.
Everything below is reproducible from `../autotheme_implemented/out/`.

**1. The calibration table in PRD §6 is exactly right, and the README is wrong.**

| Game | Iter 1 | Iter 2 | Kept |
| --- | --- | --- | --- |
| Clash of Clans | 76 | 86 | both |
| Among Us! | 80 | 90 | both |
| Hay Day | 80 | 90 | both |

No run reaches 96. The reference README's *"~78 → 96+"* claim is not supported by any
committed trace — resolve it as part of this plan, since it's a one-line fix and it's
currently being used to calibrate expectations.

**2. Every winning theme fails the `css2` hard check — in all three games.**

The check is `/^https:\/\/fonts\.googleapis\.com\/css2\?family=/`. All three final themes
emit the **v1** endpoint instead:

```
among-us.html        https://fonts.googleapis.com/css?family=Bebas+Neue
clash-of-clans.html  https://fonts.googleapis.com/css?family=Lato&display=swap
hay-day.html         https://fonts.googleapis.com/css?family=Lilita+One&display=swap
```

`css2?family=` appears in zero output files. Those v1 URLs return **HTTP 200** (verified
with curl), so the *reachability* check passes while the *endpoint-shape* check fails. All
colors are valid 6-digit hex, so that check passes too.

**3. Therefore the 40-point LLM judge contributed no discriminating signal in any recorded run.**

`softPoints = round(fitScore / 10 * 40)`, so it can only be a multiple of 4; `hardPoints`
is a multiple of 10. Given the css2 check always fails, `hardPoints = 50` at best, and the
decomposition of the iteration-2 totals is unique:

- `86 = 50 hard + 36 soft` → `fitScore 9`
- `90 = 50 hard + 40 soft` → `fitScore 10`

Iteration-1 totals then decompose as `40 hard + 36/40 soft` — same fit score, one fewer
hard check. **The entire measured improvement in every run is a single 10-point
deterministic check flipping. The judge sat at 9–10 from iteration 1 and never moved.**

> Confidence: the iteration-2 decomposition is arithmetically unique. The iteration-1
> decomposition has a second solution (`60 hard + fit 4/5`) that would require the css2
> check to pass at iter 1 and fail at iter 2 while the run still kept iter 2 — implausible,
> but Milestone A settles it with recorded data instead of inference.

**What this means for the spike.** Spike 1 asks "is 60/40 the right split?" The evidence
says the nominal split isn't the real one: the soft component behaves as a near-constant
+36–40 offset, and the fitness function the loop actually hill-climbs is the hard checks
alone. That reframes Task 1.1 from *tune the ratio* to *make the soft signal discriminate,
or stop paying for it.*

**Blocker.** The trace records only `{iter, prompt, score, kept, reason}` — no per-check
results, no feedback, no theme. None of the above can be confirmed from traces directly;
I had to infer it from rendered HTML. Fixing instrumentation is a prerequisite, not a
nice-to-have, which is why it is Milestone A.

---

## Milestone A — Instrument the scorer so the questions are answerable

**Goal:** never infer from HTML again. One run should produce the data that answers
"which check drove this delta, and did the judge move?"

**A1. Widen the trace record.** In `../autotheme_implemented/src/orchestrator.ts`, extend
each trial from `{iter, prompt, score, kept, reason}` to include the full `ScoreReport`
(it already has `hardChecks`, `hardPoints`, `softPoints`, `soft`, `feedback`) plus the
`theme` itself. `score.ts` already returns all of it — the orchestrator is discarding it
before write.

**A2. Add a per-check delta summary.** At end of run, emit a small table into the trace:
per hard check, which iterations passed, and the `fitScore` per iteration. This is the
artifact that answers Task 1.1 directly.

**A3. Re-run all three games** and commit the new traces alongside the old ones. Three runs
× ~2 iterations is a bounded API spend.

**Acceptance:** for each game, the trace names the check that flipped between iter 1 and
iter 2, and records whether `fitScore` changed. The inference in Baseline §3 is confirmed
or corrected in writing.

---

## Milestone B — Task 1.1: rubric, fixtures, and whether the split is real

**B1. Resolve the `css2` check.** It is currently unreachable in practice — the model
reliably emits v1 and both endpoints work. Three options, pick one and write down why:

- **Broaden** to `/^https:\/\/fonts\.googleapis\.com\/css2?\?family=/` (accept v1 and v2).
  Makes the check pass, raises the effective ceiling to 100, and probably breaks the
  `ACCEPTANCE = 85` calibration — which is Spike 2's problem, so coordinate.
- **Keep it strict** and treat it as deliberate difficulty. If so, say so in the rubric,
  because right now it reads as a bug rather than a choice.
- **Drop it** and fold endpoint-shape into the reachability check.

This single decision moves the ceiling from 90 to 100 and is the highest-leverage change
in the plan. Do it before the fixtures, since fixtures encode the rubric.

**B2. Build the fixture set.** New file `tests/fixtures/themes.ts` in the reference repo,
following the existing `fakeTheme` literal style in `tests/helpers.test.ts`:

| Fixture | Intended defect | Should fail |
| --- | --- | --- |
| `good` | none | nothing |
| `lowContrast` | `#cccccc` text on `#dddddd` bg | contrast |
| `badHex` | `"cornflowerblue"`, `"#fff"` | hex validity |
| `deadFont` | plausible-looking but 404 URL | reachability |
| `emptyTagline` | `""` | tagline length |
| `blandButValid` | passes every hard check, generic grey palette, no game personality | **nothing hard — only the judge should catch it** |

`blandButValid` is the important one: it is the fixture that detects whether the soft
component earns its 40 points. If the judge scores it 9–10, the judge is not
discriminating and B4 is mandatory.

**B3. Ordering tests.** New `tests/score.test.ts` cases (the file already exists and covers
`contrastRatio` — extend, don't replace). Test the *ordering*, not absolute numbers:
`good` > every defective fixture; each defective fixture fails exactly its intended check
and no others. Hard checks are pure, so these run key-free — except reachability, which
hits the network. Inject a `fetch`-like dependency into `runHardChecks` or stub it with
`vi.stubGlobal` so `npm test` stays hermetic and offline-safe.

**B4. Ratio sensitivity.** Re-score the fixtures at 60/40, 80/20, and 40/60 and check
whether the *ordering* changes. If ordering is stable across all three, the ratio is not
load-bearing and the answer to PRD §9 *Scorer composition* is "the ratio is a candidate
decision we probe, not a number we grade." Given Baseline §3, this is the expected result —
but measure it rather than asserting it.

**B5. Feedback quality.** For each failing fixture, assert `feedback[]` names the specific
defect. The existing format (`"<check name> — <note>"`) is already reasonable; the gap is
that a passing-but-bland theme produces feedback only when `fitScore < 8`, which per
Baseline §3 never fires. If B2 confirms the judge over-scores, tighten that threshold or
make the judge return a concrete critique regardless of score — feedback is the only
channel into `rewritePrompt` (PRD §5), and an empty feedback list is a dead loop.

**Acceptance:** written rubric with a rationale per check; key-free hermetic fixture tests
that fail loudly if ordering breaks; a recorded answer on the 60/40 question backed by B4's
numbers; a decision on `css2`.

---

## Milestone C — Task 1.2: decide what actually gets evaluated

`score(theme, game)` never calls `renderStorefront`, so the page we ship is not the object
we grade. Evaluate the three options from the spike, cheapest first, and stop as soon as
one fails to earn its cost.

**C1. Establish the baseline.** Option (a), theme-JSON-only, is what Milestone A/B measure.
That is the control.

**C2. Prototype option (b) — judge the rendered HTML.** `renderStorefront(theme)` →
`generateText()`. One extra text call per iteration, no new dependency. Run it against the
three games and the `blandButValid` fixture. The question is not "does it produce a
number" but **does it reorder anything the JSON judge got wrong** — specifically, does it
catch `blandButValid` when the JSON judge does not. If the ranking is identical, option (b)
is pure cost; record that and stop.

**C3. Cost out option (c) — screenshot + multimodal judge — without building it.** It needs
a headless browser: a new dependency, install weight, and seconds of wall clock per
iteration inside a 25-minute exercise. Write the recommendation. My expectation is that it
belongs in PRD §8 non-goals for *the exercise* and on a separate track for the shipping
Theme Designer feature, but the C2 result decides it: if HTML-judging demonstrably catches
what JSON-judging misses, that strengthens the case that pixels catch more still.

**Acceptance:** a decision with the cost/benefit that drove it; if the answer is anything
other than (a), a note on where the time budget comes from; the `score.ts` hint comment and
README updated if the expected input to `score()` changes.

---

## Sequencing

```
A (instrument, re-run)  ──►  B1 (css2 decision)  ──►  B2/B3 (fixtures, ordering)
                                                             │
                                                             ├─►  B4 (ratio sensitivity)
                                                             ├─►  B5 (feedback quality)
                                                             └─►  C1/C2 (HTML judge)  ──► C3 (write-up)
```

A is a hard prerequisite — B4 and B5 are unanswerable without recorded per-check data.
B1 gates the fixtures because fixtures encode the rubric. B4, B5, and C are independent
once B3 lands.

## Files touched

| File | Repo | Change |
| --- | --- | --- |
| `src/orchestrator.ts` | reference | A1/A2 — widen trace record, per-check delta summary |
| `src/score.ts` | reference | B1 `css2` regex decision; B5 feedback threshold; C2 optional HTML judge |
| `tests/fixtures/themes.ts` | reference | **new** — B2 fixture set |
| `tests/score.test.ts` | reference | extend — B3 ordering, B4 ratio sensitivity, B5 feedback assertions |
| `out/*.trace.json` | reference | A3 — regenerated |
| `README.md` | reference | fix the "96+" claim |
| `docs/prds/autotheme-exercise-prd.md` | **this repo** | §9 Q1/Q2 answered; §6 discrepancy closed |
| `docs/spikes/spike-1-scoring.md` | **this repo** | status OPEN → CLOSED + decisions |

`src/score.ts` and `src/orchestrator.ts` **in this repo stay stubbed.**

## Risks

| Risk | Mitigation |
| --- | --- |
| B1 raises the ceiling to 100 and invalidates `ACCEPTANCE = 85` | Expected. It's Spike 2's decision — sequence B1 before Spike 2's cutoff work, or land them together. |
| Re-running burns API budget for a result already inferred | Bounded: 3 games × ~2 iterations. Cheaper than shipping a wrong answer into PRD §9. |
| Reachability check makes `npm test` network-dependent | Stub `fetch` in tests (B3). PRD §11 relies on `npm test` running key-free; keep it offline-safe too. |
| Judge non-determinism makes ordering tests flaky | Ordering assertions cover hard checks only; judge behavior is characterized in B2/C2 as recorded observations, not CI assertions. |
| Scope creep into `rewritePrompt` | Out of scope — mutator ownership is a separate PRD §9 question. |

## Decisions this plan must produce

1. `css2` check — broaden, keep, or drop, with rationale.
2. Is 60/40 real, or is the ratio a candidate decision we probe rather than grade?
3. Does the LLM judge earn its 40 points as currently prompted — and if not, retune or reweight?
4. What object gets scored: theme JSON, rendered HTML, or a screenshot.
5. The README "96+" correction.

Items 1–4 land in PRD §9 as Q1/Q2. Item 5 closes the §6 discrepancy note.
