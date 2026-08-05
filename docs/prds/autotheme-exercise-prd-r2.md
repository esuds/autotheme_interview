# PRD — `autotheme` interview exercise (r2)

**Status:** DRAFT
**Document revision:** **r2** — supersedes `autotheme-exercise-prd.md` (r1, 2026-08-05).
Revision numbers here track the *document*; §4 "Current state" tracks the *repo* generation,
which is separately on v2. They are not the same counter.
**Owner:** Erik Suddath
**Last updated:** 2026-08-05
**Subject:** the exercise itself as a product (not the shipping Theme Designer feature)

---

## 0. What changed in r2

r1 was a scaffold written from the repo. r2 folds in the first end-to-end test runs. One
finding dominates and everything else in this revision follows from it:

> **The loop overfits.** Left alone, `rewritePrompt` converts the prompt from *"how to derive
> a theme from a game"* into *"here is the answer for Clash of Clans"* — hardcoded hex values,
> named characters, named mechanics. The score goes up. The prompt stops generalizing. The
> loop is climbing the hill we built, and the hill rewards memorization.

| § | Change |
| --- | --- |
| **§6.5 (new)** | The overfitting finding: evidence, mechanism, and the **transfer delta** metric that makes it measurable. |
| §6 | Amended. "Convergence is fast" is no longer read as unambiguously good — fast convergence is also what memorization looks like. |
| §7 | Two new design decisions proposed (policy/instance prompt split; anti-specificity instruction in the mutator) with the alternatives that were rejected. |
| §9 | The "Multi-game generalization" candidate area is **promoted from open question to confirmed finding** (Q1, ANSWERED). Three new open questions replace the `_pending_` placeholders. |
| §10 | New walkthrough signal: does the candidate notice their own prompt memorizing? |
| §11 | New risk: interviewer reads a game-trivia-stuffed prompt as a *good* outcome. |
| **§13 (new)** | Proposed changes for repo v3, with a recommended set and a rejected set. |
| §5 | Feedback description corrected (the judge's critique is forwarded every iteration in the current default, not only below `fitScore < 8`), plus a note on the judge rubric. |
| §8 | Clarified — the transfer check sits on the interviewer's side of the multi-game non-goal, not the candidate's. |
| §12 | Added the `FEEDBACK_MODE=names` invocation used by Q5. |

Substantively unchanged from r1: §1, §2, §3, §4.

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

## 4. Current state (repo v2)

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
- **Feedback** = every failed hard check's name+note, plus the judge's reasoning. This is the
  only channel into `rewritePrompt`.

> **r2 note.** The judge's rubric is literally *"1 = generic e-commerce, no game personality.
> 10 = unmistakably this game"* (`score.ts:238`). That is the correct target for the
> **theme** and the wrong pressure on the **prompt**. See §6.5.

## 6. Calibration data (empirical)

From the reference implementation's committed traces:

| Game | Iter 1 | Iter 2 | Iterations to clear 85 |
| --- | --- | --- | --- |
| Clash of Clans | 76 | 86 ✓ | 2 |
| Among Us! | 80 | 90 ✓ | 2 |
| Hay Day | 80 | 90 ✓ | 2 |

Three properties this confirms:

1. **The bare starter prompt is a design decision, not laziness.** The reference README records
   that a constraint-rich starter scored 96–100 on iteration 1 across all three games — *"the
   loop became theatre."* The bare starter lands at 76–80 so the loop has real work to do.
2. **Convergence is fast** — greedy hill-climbing clears the threshold in 2 iterations. A
   candidate whose loop needs 5+ probably has a scorer whose feedback doesn't carry actionable
   signal.
   > **⚠️ Amended in r2.** Read this in *both* directions now. Two iterations is also what
   > memorization looks like: the fastest way to raise the score is to paste the answer into
   > the prompt, and §6.5 shows that is what the mutator does. Fast convergence is evidence of
   > a high-bandwidth feedback channel; it is **not** evidence that the loop learned a better
   > theming policy. Distinguishing the two needs the transfer delta (§6.5).
3. **`ACCEPTANCE = 85` sits in the gap.** Above iter-1 (76–80), below iter-2 (86–90). Tuned so
   the loop must fire at least once and stops before it burns API budget.

> ⚠️ **Discrepancy still open:** the reference README claims *"~78 → 96+ within 2–3
> iterations."* The committed traces show 76→86 and 80→90 — no run reaches 96. Either the
> README predates the current scorer or it describes an unrecorded run. Fix before this doc is
> used to calibrate anyone.

## 6.5 The overfitting finding *(new in r2)*

### What was observed

In the end-to-end runs on 2026-08-05, the evolved prompt drifted from a *theming instruction*
to a *Clash of Clans answer sheet*: named characters and mechanics, genre-specific set
dressing, and concrete palette values written into the prompt body. The score rose exactly as
designed. The prompt stopped being about theming.

> **Evidence gap — fix this first.** This is Erik's observation from live runs; the traces are
> not on disk (`out/` is gitignored and currently empty). Before r2 is used to justify a repo
> change, commit one full run's `out/<slug>.trace.json` — the `bestPrompt` field already
> captures the evolved prompt verbatim (`orchestrator.ts:197`). One artifact turns this from a
> recollection into a citation. Tracked as **W1** in §13.

### The distinction that matters

A theme for Clash of Clans *should* look like Clash of Clans. Game-specific **output** is the
goal. The defect is that the **prompt** — the artifact the loop exists to evolve — became
game-specific. We want the loop to learn *how to look at a game and derive a theme*. It
learned *this game's answer*.

Framed in the ML terms the exercise borrows from autoresearch: the prompt is the model, and a
single game is a training set of size one. Of course it memorizes. There is no validation set,
so nothing in the system can tell the difference.

### Mechanism — five contributing causes, all citable

1. **No policy/instance separation.** `buildThemePrompt` interpolates game name, genre, and
   description straight into the prompt string (`prompt.ts:8-16`). The evolving artifact is
   game-bound from iteration 1, so there is no invariant half for the mutator to improve
   *without* touching game specifics.
2. **The mutator is unconstrained.** *"You may add constraints, examples, emphasis, or
   restructure freely"* (`prompt.ts:38`). Nothing tells it that naming the game is off-limits,
   and naming the game is the single highest-yield edit available to it.
3. **The judge rewards specificity by construction.** *"10 = unmistakably this game"*
   (`score.ts:238`). The fitness function is pointed directly at the behavior we don't
   want in the prompt. The judge's *prose reasoning* is then forwarded verbatim into feedback,
   which is the transmission path: judge writes "the palette misses the medieval-warfare
   feel," mutator writes that into the prompt.
4. **We widened that path on purpose.** `alwaysCritique` defaults on in `diagnostic` mode, so
   the judge's critique enters feedback on *every* iteration, not only when `fitScore < 8`
   (`score.ts:85-91`). That change was made because an empty feedback list is a dead loop — it
   is the right call for score velocity, and it is also the change that maximizes overfitting
   pressure. **The fix that made the loop converge is the fix that made it memorize.** Worth
   saying out loud rather than discovering twice.
5. **Greedy accumulation is a ratchet.** Each iteration rewrites the *current best* prompt from
   the *best report's* feedback (`orchestrator.ts:124`). The mutator's job is to *add*
   constraints that satisfy feedback; nothing ever prunes. Specificity accretes monotonically
   and is never paid for.

Note the loop this closes with §6.1: the bare starter was chosen because a constraint-rich
starter made the loop theatre. The loop now **manufactures** a constraint-rich, game-locked
starter by iteration 2–3 on its own. The bare starter buys two iterations, then we are back
where we started — except the constraints are auto-written and no longer transferable.

### Making it measurable — the transfer delta

The definition of the defect and the test for it are the same thing: an evolved prompt that
memorized game A will not help on game B.

> **transfer delta (A→B)** = `score(theme from evolved-prompt-A applied to game B, B).total`
> − `score(theme from buildThemePrompt(B), B).total`

- **Positive** — the loop learned a theming policy that generalizes. This is the outcome we want.
- **≈ Zero** — the loop learned nothing transferable; the gain was instance-specific.
- **Negative** — active harm: game A's specifics are now dragging game B's theme off-brand.
  This is the diagnostic signature of memorization, and it is the result r2 predicts.

Applying evolved-prompt-A verbatim to B requires the game block to be substitutable, which
today it is not (cause 1). That is a second, independent argument for the policy/instance split
in §13 — without it, transfer is not even measurable.

Three bundled games gives six ordered A→B pairs. That is enough to be indicative, nowhere near
enough to be statistically meaningful; report it as a direction, not a number to defend.

### Why this matters, at two levels

- **For the exercise (this doc's subject).** If the prompt degenerates into a lookup table, the
  evolution is a slow, expensive way to hand-write a theme, and the artifact the candidate
  walks us through is not the artifact we claim it is. The exercise's premise is that the
  *prompt* is the interesting object.
- **For the shipping Theme Designer** (out of scope here, in scope for the team). Webshops
  needs one prompt that themes *any* title. A prompt that has memorized Clash of Clans has
  negative value there. This finding is the exercise's most direct connection to the real
  product, which also makes it the best thing in the whole exercise to talk about in the
  back half.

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

### Proposed in r2 — pending decision

| Decision | Rationale | Status |
| --- | --- | --- |
| **Split the prompt into policy + instance** — `buildThemePrompt` composes an invariant theming *policy* with a per-game *data block*; `rewritePrompt` may only rewrite the policy half, and the instance block is re-templated fresh per game. | Removes cause 1 at the root, and is a precondition for measuring transfer delta at all. The evolving artifact becomes reusable by construction rather than by good behavior. | **Recommended** — §13 P1 |
| **Anti-specificity instruction in `rewritePrompt`** — tell the mutator not to name the game, its characters or mechanics, and not to hardcode hex values; ask for instructions that would work for any title. | Removes cause 2, one paragraph of prompt text, no structural change. Weak on its own (a model can smuggle specificity in as "medieval fantasy strategy") — pairs with P1 rather than replacing it. | **Recommended** — §13 P2 |

## 8. Non-goals

- Not testing React, CSS, or visual design taste — `App.tsx` is fixed and shared across games.
- Not testing prompt-engineering craft in isolation — the *loop* is the artifact, the prompt is
  the thing it evolves.
- Not testing multi-game orchestration, concurrency, or cost optimization.
- Not a take-home. The 25-minute budget is deliberate; the back-half conversation carries equal
  weight.

> **r2 clarification.** The third bullet still holds *for the candidate*. §13 P3 puts the
> transfer check on the **interviewer's** side of the line — instrumentation we run to
> calibrate the exercise, not work we expect inside 25 minutes. Overfitting stays a thing we
> hope candidates **notice** (§10), not a thing we require them to **fix**.

## 9. Open questions

r1 left this section empty pending the interview notes. r2 fills it from
`docs/prds/erik-meeting-notes` and the test-run findings.

| # | Question | Raised by | Status | Proposed answer |
| --- | --- | --- | --- | --- |
| Q1 | Is the overfit-to-one-game risk something we want candidates to *notice*? | r1 §9 (as a candidate area) | **ANSWERED — promoted to finding** | It is not a hypothetical risk; it is the observed default behavior (§6.5). Yes, noticing it is a strong positive signal (§10). No, fixing it is not in the 25-minute scope (§8). |
| Q2 | Do we ship the anti-overfitting guard in provided infrastructure, or leave the loop to degenerate so candidates can discover it? | r2 | **OPEN** | Ship P1 (structural, invisible, makes the artifact honest); ship P2 (cheap). Do **not** ship P3 into the candidate path. Rationale: a degenerate loop teaches the wrong lesson to every candidate who *doesn't* notice, and we cannot distinguish "didn't notice" from "noticed and deprioritized." |
| Q3 | Is 60/40 hard/soft the right split, or is the ratio itself a candidate decision we probe rather than a number we look for? | meeting notes Q1 | OPEN | Owned by [Spike 1](../spikes/spike-1-scoring.md) Task 1.1 — the ratio sweep is already scaffolded in `score.ts` via `ScoreOptions.softWeight`. |
| Q4 | Is a fixed `ACCEPTANCE = 85` right, or should stopping be relative (e.g. two consecutive non-improving rewrites)? | meeting notes 2 | OPEN | Owned by [Spike 2](../spikes/spike-2-loop-control.md). §6.5 adds an argument for relative stopping: a fixed threshold rewards whatever raises the number fastest, and memorization is the fastest thing available. |
| Q5 | Is the soft/judge channel the *sole* vector for overfitting, or do the hard checks contribute? | r2 | **OPEN — testable now** | Hypothesis: it is almost entirely the judge. Hard-check notes are structural (e.g. *must start with `https://fonts.googleapis.com/css2?family=`*) and generalize across games unchanged; only the judge emits game-specific prose. If true, the mitigation surface is small and well-localized. Testable key-free-ish by comparing evolved prompts under `FEEDBACK_MODE=names` (judge gated at `<8`) vs `diagnostic` (always forwarded). |
| Q6 | Should the judge be asked to phrase its reasoning as a *general principle* rather than a game observation? | r2 | **OPEN** | E.g. *"the palette is too washed out for a high-energy combat game"* → *"raise saturation for high-energy genres."* Caps the vector at the source and arguably yields a **better** policy statement. Risk: abstraction strips actionable signal and the loop stalls — the §6.2 plateau failure mode. Cheap to try; test before adopting. |

### Candidate areas the exercise still leaves genuinely undecided

- **Mutator ownership.** README invites swapping `rewritePrompt`. Do we *want* candidates
  spending budget there, or is it a trap that eats the 25 minutes? (§6.5 raises the stakes: the
  mutator is where the overfitting lives.)
- **Greedy-only search.** The loop always rewrites from the current best. Should candidates get
  credit for restarts, temperature, or population-based search — or is that scope creep?
- **Failure semantics.** The reference scores a parse failure as 0-and-continue. Is that the
  behavior we're listening for, or is aborting equally defensible?
- **The v2 palette-extraction spike.** `_autotheme-worktree-backup-2026-08-05/` contains
  `src/color.ts` (12KB), `src/palette.ts`, `tests/color.test.ts`, and a `node-vibrant`
  dependency — deterministic palette extraction from the game icon. Is this a future direction
  (a harder hard-check), or abandoned? *r2 note:* it is also a partial answer to §6.5 — a
  palette derived from the icon is game-specific **output** obtained without game-specific
  **prompt** text, which is precisely the shape we want.

## 10. What "good" sounds like in the walkthrough

Signal to listen for in the back half:

- Names the keep/discard rule as hill-climbing and knows its failure mode (local optima).
- Can say *why* their feedback strings are shaped the way they are — i.e. understands that
  feedback is a **channel to another model**, not a log line for a human.
- Noticed that the mutator can't see the images, and has an opinion about it.
- Chose a stopping condition and can defend the number.
- Says out loud what they chose *not* to build.
- Noticed something surprising about the evolution behavior (score plateaus, reward hacking on
  the hard checks, the judge being generous).
- **New in r2 — read their evolved prompt with them.** The strongest available signal is a
  candidate who looks at their own final prompt, sees it stuffed with the game's characters and
  hex codes, and says *"that's memorization, not learning — this prompt won't work on another
  game."* Follow-ups that separate depth of understanding:
  - *"Your score went from 76 to 90. What exactly improved — the theme, or the prompt?"*
  - *"If I hand this prompt to Hay Day, what happens?"* (The right answer is "it gets worse,"
    and knowing that without running it is the signal.)
  - *"Your scorer's judge asks whether the theme is unmistakably this game. What does that
    reward the mutator to do?"*
  A candidate who reaches this unprompted is well above bar. One who gets there with the first
  follow-up is fine. One who reads a game-trivia-stuffed prompt as *success* has missed what
  the loop is optimizing.

## 11. Risks

| Risk | Mitigation |
| --- | --- |
| Gemini API outage mid-interview | `npm test` runs key-free; `scrape` is already mocked. No mitigation for `generateTheme` — accept and convert to a whiteboard discussion. |
| Candidate burns the budget on scorer detail and never writes the loop | Orchestrator stub already scaffolds one iteration (`97e43d8`). Interviewer should time-box aloud. |
| Reward hacking — candidate optimizes hard checks only and the theme looks awful | Feature, not bug. It's the most interesting thing to surface in the walkthrough. |
| README calibration claim is wrong (§6) | Fix the README before it's used to set expectations. |
| **New — interviewer misreads overfitting as success.** A prompt dense with game lore looks like a candidate who "really got the theming." | Interviewer brief must state §6.5 explicitly, with the §10 follow-ups. This is the highest-value mitigation in r2: the failure is ours, not the candidate's, and it silently inflates scores. |
| **New — the guard makes the loop look flat.** If P1+P2 land, iteration-2 gains may shrink, because the easiest win is now closed off. `ACCEPTANCE = 85` was tuned against the *unguarded* curve (§6.3). | Re-run calibration after P1/P2 and retune the threshold. Do not ship the guard and the old threshold together. Tracked as **W3** in §13. |

## 12. Appendix — commands

```bash
npm install
cp .env.example .env   # paste GEMINI_API_KEY
npm test               # vitest, no API key needed
npm start              # tsx src/orchestrator.ts, needs the key
FEEDBACK_MODE=names npm start   # the pre-diagnostic feedback arm (Q5)
```

Conventions that bite: ESM with `.js` import specifiers resolving to `.ts` files; `out/` is
gitignored and must be created before writing.

## 13. Proposed changes for repo v3 *(new in r2)*

### Recommended

| # | Change | Where | Cost | Why |
| --- | --- | --- | --- | --- |
| **P1** | **Policy/instance prompt split.** `buildThemePrompt(game)` composes an invariant policy block with a per-game data block; `rewritePrompt` receives and returns only the policy. | `src/prompt.ts` (provided infra) | Small, contained | Removes the root cause (§6.5 cause 1) and is a precondition for measuring transfer at all. Structural — candidates get the benefit without spending time on it. |
| **P2** | **Anti-specificity instruction in the mutator.** Forbid naming the game/characters/mechanics and hardcoding hex values; ask for guidance that holds for any title. | `src/prompt.ts` | One paragraph | Removes cause 2. Weak alone, good with P1. |
| **P3** | **Transfer check — interviewer-side instrumentation.** After the loop converges on game A, apply the winning policy to games B and C without further rewriting and report transfer delta. | Reference impl / a script, **not** the candidate path | ~4 extra API calls per run | Turns §6.5 from an anecdote into a number, and gives the interviewer brief something concrete to quote. Kept off the candidate path to respect §8. |
| **W1** | **Commit one full trace as evidence.** `out/<slug>.trace.json` already carries `bestPrompt`. | repo | Zero | Closes the evidence gap in §6.5. **Do this before acting on P1/P2.** |
| **W2** | **Spike 3 — prompt generalization.** Owns Q2, Q5, Q6 and the P1/P2 before-and-after. | `docs/spikes/spike-3-generalization.md` | Half a day | Same shape as Spikes 1 and 2. |
| **W3** | **Retune `ACCEPTANCE` after P1/P2 land.** | `src/score.ts`, README, §6 | One calibration run × 3 games | The threshold is calibrated against the unguarded curve; shipping the guard without retuning breaks §6.3. |

Sequence: **W1 → W2 (spike) → P1 + P2 → W3 (recalibrate) → P3**. W1 first because everything
downstream is justified by a finding currently held only in someone's memory.

### Considered and rejected

| # | Change | Why not |
| --- | --- | --- |
| **P4** | Penalize specificity inside `score()` — hard-check the prompt text for the game's proper nouns or literal hex values. | Two problems. (a) Contract: `score(theme, game)` deliberately grades **output**; feeding it the prompt muddies what the scorer is for and forces a signature change in a file the candidate is meant to own. (b) It invites exactly the evasion it's meant to stop — the mutator drops "Clash of Clans" and writes "medieval clan-warfare strategy," passing the check while overfitting just as hard. Turning a norm into a fitness term against an LLM optimizer is how you get a smarter cheat, not a better prompt. |
| **P5** | Evolve against all three games at once, hill-climbing on mean score. | The genuinely correct fix — training set of size 3 beats size 1 — and the right shape for the **shipping Theme Designer**. Wrong for the exercise: 3× cost and latency per iteration inside a 25-minute budget, and it makes multi-game orchestration the candidate's problem, which §8 explicitly rules out. Record it as the production answer; keep it out of the interview. |
| **P6** | Change the judge rubric away from *"unmistakably this game."* | The rubric is right — that **is** what a good theme should be. The defect is in the transmission path (judge prose → mutator → prompt), not the target. Q6 addresses the path; the target stays. |
