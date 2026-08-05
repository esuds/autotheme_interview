# Spike 2 — Loop control: when does the evolution loop stop?

**Requirement item:** `src/orchestrator.ts` — the second of the two deliberately stubbed
files (PRD §2).
**Priority:** P1 — one of the three questions in `docs/prds/erik-meeting-notes` lands here.
**Timebox:** half a day.
**Status:** OPEN
**Answers meeting-notes question:** Q2 (*"Is there a limit on iterations for the loop — do
we want to implement a cutoff at some point?"*)
**Feeds:** PRD §9 rows Q1 and Q2, currently `_pending_`.

---

## The question

The orchestrator stub tells the candidate to *"stop at an acceptance threshold or after N
iterations"* and leaves both numbers blank. The reference implementation picks
`MAX_ITERATIONS = 5` and `ACCEPTANCE = 85`, and PRD §6.3 justifies 85 as sitting in the gap
between iteration-1 scores (76–80) and iteration-2 scores (86–90) across all three bundled
games.

That justification is honest but narrow: 85 is calibrated against *the reference scorer*.
A candidate writes their own scorer, so their score scale is their own — an absolute
threshold tuned to someone else's fitness function doesn't transfer. Two things need
deciding:

1. **Is the cutoff absolute or relative?** A fixed threshold, a fixed iteration cap, or a
   convergence rule ("stop when two consecutive rewrites fail to improve")?
2. **What happens when an iteration fails outright?** The reference catches `generateTheme`
   parse failures, records them as score 0, discards, and continues. Aborting is also
   defensible. We have not decided which one we're listening for.

## Why it matters

- Every iteration is a multimodal Gemini call plus (usually) a judge call. The cap is the
  cost control and the reason a 25-minute exercise terminates at all.
- The stopping condition is one of the things PRD §10 explicitly says we listen for:
  *"chose a stopping condition and can defend the number."* If we haven't decided what a
  defensible answer sounds like, we can't score the answer consistently across candidates.
- Greedy hill-climbing has a known failure mode — local optima — and the stopping rule is
  what makes that failure visible or invisible in the trace.

---

## Task 2.1 — Decide the cutoff policy: absolute threshold vs. convergence rule

**Do:**
- Enumerate the candidate policies and what each one costs in the worst case:
  - **Fixed cap only** (`N` iterations, take the best). Predictable cost, no early exit;
    always burns the full budget.
  - **Fixed cap + absolute acceptance** (reference: 5 / 85). Cheap when it works, but 85 is
    scorer-specific and meaningless against a scorer we didn't write.
  - **Fixed cap + convergence** ("stop after K consecutive non-improving rewrites").
    Scorer-agnostic, which is the property that actually matters here. Needs a defensible K.
  - **Cap + budget ceiling** (stop at N iterations *or* M API calls). Directly bounds the
    thing we care about — cost and wall-clock — instead of proxying it.
- Re-read the §6 calibration table with the transfer problem in mind: convergence at 2
  iterations is a property of the reference scorer's scale, not a law. Note what the number
  would have to be if a candidate's scorer maxes at 70 or routinely hits 95.
- Pick a default for the reference implementation, and separately decide what range of
  candidate answers counts as "defensible" in the walkthrough — the two are not the same
  decision.

**Acceptance criteria:**
- A recorded policy for the reference implementation with the number and its rationale.
- A one-paragraph interviewer note: what a good stopping-condition answer sounds like, and
  which answers are *also* fine (so the bar doesn't drift between interviewers).
- PRD §9 *Acceptance threshold* resolved from OPEN to a decision.

## Task 2.2 — Define failure semantics and what the trace must record

**Do:**
- Decide the contract for a failed iteration. `generateTheme` can throw on a parse failure
  (PRD §5.6); the reference scores it 0, discards, and continues. Write down whether
  score-0-and-continue is the behavior we expect, whether aborting is equally acceptable,
  and what we'd say to a candidate who does neither and lets the loop crash.
- Decide whether a failed iteration consumes budget. Under a fixed cap it currently does —
  a run can burn its whole allowance on parse failures and emit nothing useful. Decide if
  retries are in scope or explicitly out.
- Specify the minimum trace. The reference always writes `out/<slug>.html` **and**
  `out/<slug>.trace.json`. Pin down the fields that make the back-half conversation
  concrete: per-iteration score, kept-or-discarded, the feedback that drove each rewrite,
  and the prompt diff. PRD §3 says the interviewer *"wants the trace output to make the
  conversation concrete"* — that's a requirement on the trace, not a nice-to-have.
- Confirm the loop is resilient to the risk in PRD §11 (Gemini outage mid-interview): what
  does the candidate see, and is there anything to salvage from a partial run?

**Acceptance criteria:**
- Failure semantics written down, including whether abort is an acceptable candidate choice.
- A minimum trace schema, with a note on which fields exist for the interviewer versus for
  the loop itself.
- PRD §9 *Failure semantics* resolved from OPEN to a decision.

---

## Out of scope for this spike

- What the score *means* — that's [Spike 1](./spike-1-scoring.md). This spike treats
  `total` as an opaque number that goes up or doesn't.
- Population-based search, restarts, and temperature. PRD §9 flags these as possible scope
  creep; note whether they earn credit, but don't design them here.
- Multi-game orchestration. PRD §8 lists it as a non-goal; `games.json` lists three games
  but the assignment says theme the first.

## Decision to record

Once closed, write the outcomes into PRD §9 (rows for *Acceptance threshold* and *Failure
semantics*) and update the `orchestrator.ts` stub comment if the guidance to candidates
changes.
