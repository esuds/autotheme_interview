# PRD — `autotheme` interview exercise

**Status:** DRAFT / starting point
**Owner:** Erik Suddath
**Last updated:** 2026-08-05
**Subject:** the exercise itself as a product (not the shipping Theme Designer feature)

> **⚠️ This is a scaffold.** §9 (Open Questions) is the section this document exists to
> answer, and it is currently **empty pending input** — `docs/prds/interview-notes` was
> created 2026-08-05 13:30 but never written to (0 bytes), so the questions raised in
> today's interviews are not on disk. Everything else below is derived from the repo and
> is citable; §9 is not.

---

## 1. What this is

`autotheme` is a ~25-minute live-coding exercise for Sr SWE (Webshops) candidates. The
candidate builds a **prompt-evolution loop**: generate a webshop theme from an App Store
game → score it → rewrite the prompt from the scorer's feedback → keep the rewrite only if
the score improved, else discard and try again.

It is a spiritual port of [karpathy/autoresearch](https://github.com/karpathy/autoresearch).
In autoresearch the agent rewrites `train.py` and keeps the rewrite if the metric improved.
Here the thing being evolved is the **prompt**, the evaluator is the candidate's **scorer**,
and the artifact is a **themed webshop**.

```
prompt ─► Gemini ─► theme ─► score
                                │
                       if score > best: keep
                       else: discard, try again
                                │
                   prompt ← rewritePrompt(prompt, feedback)
```

## 2. Why it exists — the hiring signal

The exercise is deliberately **under-specified in exactly two places**, and those two places
are the entire assessment surface:

| Stubbed file | What it reveals about the candidate |
| --- | --- |
| `src/score.ts` | **How they define "good."** Do they mix deterministic checks with LLM judgment? Do they weight them? Does the feedback they emit actually carry enough signal for a rewriter to act on? |
| `src/orchestrator.ts` | **How they structure a search loop.** Best-tracking, keep/discard, stopping conditions, failure handling, observability of the trace. |

Everything else ships working. A candidate who spends time in `gemini.ts` or `App.tsx` has
misread the exercise — itself a signal.

Stated in the README as: *"how you structure the loop, how you define 'good', what you choose
not to build, what you notice about the evolution behavior. There's no correct answer."*

## 3. Users

- **Candidate** — Sr SWE Webshops. Gets the repo + a `GEMINI_API_KEY`. Has ~25 min of coding,
  then a walkthrough conversation for the back half.
- **Interviewer** — needs to read the candidate's loop quickly, probe the design choices, and
  land a scorecard. Wants the trace output to make the conversation concrete.

## 4. Current state (v2)

Shipped and validated. Repo tip `ace6f7d`, tagged predecessor `v1-connie`.

**Provided infrastructure** (candidate should not need to touch):

| File | Role |
| --- | --- |
| `src/scrape.ts` | `(url) → Game`. Reads `mock-games.json` keyed by App ID. |
| `src/gemini.ts` | `generateTheme(prompt, game) → Theme` (multimodal + JSON mode, `gemini-2.5-flash`); `generateText(prompt) → string`. |
| `src/prompt.ts` | `buildThemePrompt(game)` — bare starter; `rewritePrompt(prompt, feedback)` — LLM mutator. |
| `src/render.ts` + `src/App.tsx` | React SSR → full HTML doc, themed entirely via CSS vars. |
| `src/catalog.ts`, `src/types.ts` | Hardcoded 6-item catalog; `Game` / `Theme` / `Product`. |

**Stubbed** (the deliverable): `src/score.ts`, `src/orchestrator.ts`.

**Bundled games:** Clash of Clans (`529479190`), Among Us! (`1351168404`), Hay Day (`506627515`).
`games.json` lists all three; the assignment says theme the first.

## 5. Intended outcome — the reference implementation as spec

The answer key lives in the sibling repo `../autotheme_implemented/` (README self-describes as
*"used to validate the design before handing the candidate stub to Connie"*). It is not a
required shape — it is the existence proof that the exercise is solvable in the time budget.

**Loop** (`orchestrator.ts`, single game, `MAX_ITERATIONS = 5`):
1. Iter 1 tests `buildThemePrompt(game)` as-is.
2. Iters 2..N rewrite the *current best* prompt from the *best report's* feedback.
3. Keep if `report.total > best.total`, else discard.
4. Break early once best ≥ `ACCEPTANCE` (85).
5. Always write `out/<slug>.html` **and** `out/<slug>.trace.json`.
6. `generateTheme` parse failures are caught, recorded as score 0 / discarded, and the loop
   continues — it does not abort the run.

**Scorer** (`score.ts`, 100 pts):
- **Hard checks — 60 pts, 10 each, deterministic:** all 5 colors valid 6-digit hex; both font
  URLs match the Google Fonts `css2?family=` endpoint; both font URLs return HTTP 200;
  text/background contrast ≥ 4.5 (WCAG AA, real luminance math); tagline 1–60 chars; hero
  image set.
- **Soft judgment — 40 pts:** `generateText` LLM-as-judge rates 1–10 on *"does this theme
  capture the game's vibe?"*, scaled to 40. Non-JSON response → `fitScore: 0` with the raw
  text as reasoning (fails soft, not loud).
- **Feedback** = every failed hard check's name+note, plus the judge's reasoning when
  `fitScore < 8`. This is the only channel into `rewritePrompt`.

## 6. Calibration data (empirical)

From the reference implementation's committed traces:

| Game | Iter 1 | Iter 2 | Iterations to clear 85 |
| --- | --- | --- | --- |
| Clash of Clans | 76 | 86 ✓ | 2 |
| Among Us! | 80 | 90 ✓ | 2 |
| Hay Day | 80 | 90 ✓ | 2 |

Three properties this confirms, and they are load-bearing for the exercise:

1. **The bare starter prompt is a design decision, not laziness.** The reference README records
   that a constraint-rich starter scored 96–100 on iteration 1 across all three games — *"the
   loop became theatre."* The bare starter lands at 76–80 so the loop has real work to do.
2. **Convergence is fast.** Greedy hill-climbing clears the threshold in 2 iterations. A
   candidate whose loop needs 5+ probably has a scorer whose feedback doesn't carry actionable
   signal — a good thing to probe in the walkthrough.
3. **`ACCEPTANCE = 85` sits in the gap.** Above iter-1 (76–80), below iter-2 (86–90). Tuned so
   the loop must fire at least once and stops before it burns API budget.

> ⚠️ **Discrepancy to resolve:** the reference README claims *"~78 → 96+ within 2–3
> iterations."* The committed traces show 76→86 and 80→90 — no run reaches 96. Either the
> README predates the current scorer or it describes an unrecorded run. Worth correcting before
> this doc is used to calibrate anyone.

## 7. Design decisions already made (and why)

| Decision | Rationale | Evidence |
| --- | --- | --- |
| `scrape()` reads `mock-games.json`, not iTunes | iTunes Lookup was intermittently dropping screenshot URLs; the interview cannot depend on its mood. Image URLs still hit the iTunes CDN (stable). | commit `8a16463` |
| The prompt mutator is **image-blind** | Multimodal grounding stays inside `generateTheme`. The mutator sees only the prompt + feedback list — keeps the optimization signal narrow and stops it hallucinating image content. | `prompt.ts` doc comment; reference README |
| Starter prompt is deliberately bare | See §6.1 — a rich starter makes the loop theatre. | reference README |
| Single game, not all three | Keeps the candidate on loop mechanics, not multi-game orchestration. | reference README; README assignment |
| JSON mode + `systemInstruction` in `generateTheme` | Without them Gemini Flash sometimes wraps JSON in markdown fences. Mirrors a real fix from `webshop-config-service/internal/theme/llm/client.go`. | reference README |
| `mutatePrompt` → `rewritePrompt` | *"mutate is GA jargon; rewrite is plain English."* | commit `97e43d8` (post-Connie) |
| `score.ts` hints trimmed to "hard checks" / "soft judgment" only | Let the candidate design what to check rather than filling in blanks. | commit `97e43d8` |
| One iteration scaffolded in the orchestrator stub | Post-Connie: candidates were spending setup time on helper wiring instead of loop design. | commit `97e43d8` |

## 8. Non-goals

- Not testing React, CSS, or visual design taste — `App.tsx` is fixed and shared across games.
- Not testing prompt-engineering craft in isolation — the *loop* is the artifact, the prompt is
  the thing it evolves.
- Not testing multi-game orchestration, concurrency, or cost optimization.
- Not a take-home. The 25-minute budget is deliberate; the back-half conversation carries equal
  weight.

## 9. Open questions

> **AWAITING INPUT — `docs/prds/interview-notes` is empty (0 bytes).** Paste the questions
> from today's interviews and this section gets written against them. Do not treat the
> placeholders below as the real list.

| # | Question | Raised by | Status | Proposed answer |
| --- | --- | --- | --- | --- |
| Q1 | _pending_ | | OPEN | |
| Q2 | _pending_ | | OPEN | |

### Candidate areas the exercise leaves genuinely undecided

Listed as *prompts for §9*, not as answers to it — these are the seams where a question is
likely to have landed:

- **Scorer composition.** Is 60/40 hard/soft the right split, or should the ratio itself be a
  candidate decision we probe rather than a number we look for?
- **Acceptance threshold.** Is a fixed 85 right, or should it be relative (e.g. "stop when two
  consecutive rewrites fail to improve")?
- **Mutator ownership.** README invites swapping `rewritePrompt`. Do we *want* candidates
  spending budget there, or is it a trap that eats the 25 minutes?
- **Greedy-only search.** The loop always rewrites from the current best. Should candidates get
  credit for restarts, temperature, or population-based search — or is that scope creep?
- **Failure semantics.** The reference scores a parse failure as 0-and-continue. Is that the
  behavior we're listening for, or is aborting equally defensible?
- **Multi-game generalization.** `games.json` lists all three but the assignment says use the
  first. Is the overfit-to-one-game risk something we want candidates to *notice*?
- **The v2 palette-extraction spike.** `_autotheme-worktree-backup-2026-08-05/` contains
  `src/color.ts` (12KB), `src/palette.ts`, `tests/color.test.ts`, and a `node-vibrant`
  dependency — deterministic palette extraction from the game icon. Is this a future direction
  for the exercise (a harder hard-check), or abandoned?

## 10. What "good" sounds like in the walkthrough

Signal to listen for in the back half, derived from the design intent above:

- Names the keep/discard rule as hill-climbing and knows its failure mode (local optima).
- Can say *why* their feedback strings are shaped the way they are — i.e. understands that
  feedback is a **channel to another model**, not a log line for a human.
- Noticed that the mutator can't see the images, and has an opinion about it.
- Chose a stopping condition and can defend the number.
- Says out loud what they chose *not* to build.
- Noticed something surprising about the evolution behavior (score plateaus, reward hacking on
  the hard checks, the judge being generous).

## 11. Risks

| Risk | Mitigation |
| --- | --- |
| Gemini API outage mid-interview | `npm test` runs key-free; `scrape` is already mocked. No mitigation for `generateTheme` — accept and convert to a whiteboard discussion. |
| Candidate burns the budget on scorer detail and never writes the loop | Orchestrator stub already scaffolds one iteration (`97e43d8`). Interviewer should time-box aloud. |
| Reward hacking — candidate optimizes hard checks only and the theme looks awful | Feature, not bug. It's the most interesting thing to surface in the walkthrough. |
| README calibration claim is wrong (§6) | Fix the README before it's used to set expectations. |

## 12. Appendix — commands

```bash
npm install
cp .env.example .env   # paste GEMINI_API_KEY
npm test               # vitest, no API key needed
npm start              # tsx src/orchestrator.ts, needs the key
```

Conventions that bite: ESM with `.js` import specifiers resolving to `.ts` files; `out/` is
gitignored and must be created before writing.
