# Spike 1 — Scoring: how do we define and measure "good"?

**Requirement item:** `src/score.ts` — one of the two deliberately stubbed files
(PRD §2: *"the exercise is deliberately under-specified in exactly two places"*).
**Priority:** P0 — two of the three questions in `docs/prds/erik-meeting-notes` land here.
**Timebox:** half a day.
**Status:** OPEN
**Answers meeting-notes questions:** Q1 (*"What's the best way to measure success for the
scoring?"*) and Q3 (*"What's the best way to measure the outcome of the generated HTML?"*)
**Feeds:** PRD §9 rows Q1 and Q2, currently `_pending_`.

---

## The question

`score(theme, game) → { total, feedback }` is the evaluator the whole loop hill-climbs
against. Two things are undecided, and they are different questions that keep getting
merged:

1. **What does the scorer measure, and how do we know the scorer itself is any good?**
   The reference implementation splits 60 pts deterministic / 40 pts LLM-judge (PRD §5).
   Nobody has validated that split against anything — it is an assertion, not a result.
2. **What object is actually being scored?** Today `score()` receives the `Theme` JSON and
   never sees the rendered storefront. `renderStorefront(theme) → string` exists and the
   PRD notes the HTML *"can be written to disk **or** fed to an LLM judge"* (§4), but the
   reference scorer never calls it. So the thing we ship to a user (the page) is not the
   thing we grade.

## Why it matters

- The scorer is the fitness function. If it doesn't discriminate, the keep/discard rule is
  a coin flip and the loop is theatre — the exact failure mode PRD §6.1 says the bare
  starter prompt was chosen to avoid.
- Feedback is the *only* channel into `rewritePrompt` (PRD §5). A scorer that produces a
  correct number but vague strings will stall: the score plateaus because the rewriter has
  nothing to act on. That's PRD §6.2's "candidate whose loop needs 5+ iterations."
- Reward hacking is live: a theme can pass all six hard checks and still look terrible,
  because none of the hard checks look at the page.

---

## Task 1.1 — Define the rubric and validate the hard/soft split

Decide what `score()` measures and prove the resulting scorer ranks themes the way a human
would.

**Do:**
- Write down the rubric explicitly: which checks are deterministic, which are LLM judgment,
  what each is worth, and *why* that weight. Start from the reference's 60/40 (hex validity,
  Google Fonts URL shape, font URL HTTP 200, WCAG AA contrast ≥ 4.5, tagline 1–60 chars,
  hero image set) but treat it as a hypothesis, not a baseline to preserve.
- Build a fixture set of ~6 themes spanning obviously-good → obviously-broken (bad contrast,
  fake font URL, empty tagline, on-brand-but-bland, off-brand-but-valid). Hard checks are
  pure, so these run in `vitest` with no API key.
- Assert the scorer *orders* the fixtures correctly. Ordering is the property that matters;
  the absolute number is not meaningful on its own.
- Sanity-check the 60/40 ratio by re-scoring the fixtures at 80/20 and 40/60 and seeing
  whether the ordering survives. If ordering is stable across ratios, the ratio isn't
  load-bearing and we should stop treating it as a number to look for.
- Check feedback quality separately from the score: for each failing fixture, does the
  emitted `feedback[]` name the defect specifically enough that a rewriter could fix it
  without seeing the theme?

**Acceptance criteria:**
- A written rubric with a one-line rationale per check.
- Fixture-based tests that pass key-free and fail loudly if the ordering breaks.
- A recorded answer to "is 60/40 the right split, or is the ratio a candidate decision we
  probe rather than a number we grade?" (PRD §9, *Scorer composition*).

## Task 1.2 — Decide what gets evaluated: theme JSON, rendered HTML, or a screenshot

Close the gap between what we grade and what we ship.

**Do:**
- Enumerate the three options honestly, with cost and latency per iteration:
  - **(a) Theme JSON only** — status quo. Cheap, deterministic, fast. Blind to layout,
    contrast-in-context, and whether the palette actually holds together on a page.
  - **(b) Render then judge the HTML string** — `renderStorefront(theme)` → `generateText()`
    as LLM-as-judge. One extra text call, no new dependency. The judge sees real markup and
    inlined CSS vars, but is reading code, not looking at a page.
  - **(c) Screenshot then judge multimodally** — closest to the truth, and the only option
    that catches "valid hex codes, unreadable page." Needs a headless browser, which is a
    new dependency and real wall-clock time inside a 25-minute exercise.
- Prototype (b) against the three bundled games and compare its scores to (a). If (b)
  doesn't change the *ranking* of themes, it isn't paying for itself.
- Decide, and write down whether this is a candidate-facing expectation or interviewer
  background. If the answer is (c), it likely belongs in PRD §8 non-goals for the exercise
  and in a separate track for the shipping Theme Designer feature.

**Acceptance criteria:**
- A decision recorded with the cost/benefit that drove it, not just the verdict.
- If the answer is anything other than (a): a note on where the time budget comes from,
  since the exercise is 25 minutes and PRD §11 already flags candidates over-spending on
  the scorer.
- The README/PRD hint text in `score.ts` updated if the expected input to `score()` changes.

---

## Out of scope for this spike

- Rewriting `rewritePrompt`. Mutator ownership is its own open question (PRD §9).
- The `node-vibrant` palette-extraction work in `_autotheme-worktree-backup-2026-08-05/`.
  It would become a *harder hard-check* and is worth its own spike — flag it, don't fold
  it in here.
- Anything about when the loop stops — that's [Spike 2](./spike-2-loop-control.md).

## Decision to record

Once closed, write the outcome into PRD §9 as Q1/Q2 with a status and proposed answer, and
correct the §6 calibration discrepancy at the same time (the reference README claims
"~78 → 96+"; committed traces show 76→86 and 80→90 — no run reaches 96).
