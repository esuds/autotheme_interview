# PRD — `autotheme`

**Status:** ACTIVE
**Owner:** Erik Suddath
**Last updated:** 2026-08-05
**Subject:** the `autotheme` prompt-evolution loop — requirements for `src/score.ts` and `src/orchestrator.ts`

---

## 1. What this is

`autotheme` generates a themed webshop from an App Store game by evolving the prompt that
produces the theme. One iteration: generate a theme → score it → rewrite the prompt from the
scorer's feedback → keep the rewrite only if the score improved, else discard and try again.

```
prompt ─► Gemini ─► theme ─► render ─► score
                                          │
                                 if score > best: keep
                                 else: discard, try again
                                          │
                             prompt ← rewritePrompt(prompt, feedback)
```

The loop is a greedy hill-climber. Its output quality is bounded by three things, in this order:
what the objective measures, whether score deltas are signal or noise, and what the prompt
mutator can see. The requirements below are organised against those three.

## 2. Scope

**To be built:**

| File | Responsibility |
| --- | --- |
| `src/score.ts` | `score(theme, game) → ScoreReport` — the objective function. Returns `{ total: 0–100, feedback: string[] }`. |
| `src/orchestrator.ts` | The evolution loop in `main()` — best-tracking, keep/discard, cutoff, output. |

**Provided, not to be modified:**

| File | Role |
| --- | --- |
| `src/scrape.ts` | `(url) → Game`. Reads `mock-games.json` keyed by App ID. Deterministic. |
| `src/gemini.ts` | `generateTheme(prompt, game) → Theme` (multimodal + JSON mode, `gemini-2.5-flash`); `generateText(prompt) → string`. |
| `src/prompt.ts` | `buildThemePrompt(game)` — starter prompt; `rewritePrompt(prompt, feedback)` — LLM mutator. |
| `src/render.ts` + `src/App.tsx` | React SSR → full HTML document, themed entirely via CSS variables. |
| `src/catalog.ts`, `src/types.ts` | Fixed 6-item catalog; `Game` / `Theme` / `Product`. |

`renderStorefront` is importable from inside `score.ts`. Scoring the rendered artifact requires
no change to any provided file.

**Inputs:** `games.json` lists three bundled games — Clash of Clans (`529479190`), Among Us!
(`1351168404`), Hay Day (`506627515`). A run themes one game.

---

## 3. Requirements

### 3.1 Scoring — what "good" measures (resolves Q1, Q3)

**R1 — The objective scores the rendered storefront, not the Theme JSON.**
The artifact users see is the HTML. A theme can be well-formed JSON and render an unusable page.
The scorer must derive its checks from what `App.tsx` actually does with the five colour
variables, which is four distinct foreground/background pairs:

| Element | Foreground | Background |
| --- | --- | --- |
| `body`, `footer` | `--text` | `--background` |
| `header`, `.tagline` | `--background` | `--primary` |
| `.card h2`, `.card p` | `--background` | `--secondary` |
| `.card button` | `--text` | `--accent` |

All four are scored. Checking only `text`/`background` passes themes whose product cards and buy
buttons are unreadable — that pair is the easiest of the four to satisfy and clears comfortably
while the other three fail.

**R2 — Hard checks validate against the renderer's real contract, not an assumed one.**
Font URLs are consumed two ways in `App.tsx`: as a `<link rel="stylesheet" href>` and by
`familyOf()`, which parses the family name with `/family=([^&:]+)/`. Both the `css?family=` and
`css2?family=` Google Fonts endpoints satisfy that regex and both return HTTP 200, so both
render correctly. A check that requires `css2` specifically penalises a theme that works. Score
what breaks the page:

- font URL resolves through `familyOf()` to a real family name (not the `system-ui` fallback)
- font URL returns HTTP 200
- `hero.imageUrl` matches `game.iconUrl` — a hallucinated URL renders a broken `<img>`
- all five colours parse as colours the CSS variable will accept
- tagline is present and bounded in length — it renders at `1.125rem` directly under the `2.5rem`
  heading and wraps freely, so an overlong one visually swamps the header

**R3 — Checks are continuous where the underlying property is continuous.**
Binary pass/fail checks saturate. Once the feedback names them, one rewrite locks them in and
they never move again — the loop's gradient dies and every later iteration is climbing the noise
in the soft score. Contrast is the clear case: score it as a ramp toward a target (e.g. 4.5 → 7.0)
rather than a cliff at 4.5, so a theme that improves from 2.1 to 4.2 registers as improvement.

**R4 — Soft judgment is multi-axis, not a single vibe rating.**
One 1–10 rating scaled to a large point block gives the loop one coarse, quantised axis to move
along, and LLM judges are generous on it. Rate several criteria independently — palette fidelity
to the icon, genre-appropriate typography, tagline voice — so the soft signal can move in more
than one direction. `generateText` is text-only, so the judge sees the theme and/or the HTML
string; it cannot see the rendered pixels. Treat soft scores as a proxy and weight them
accordingly.

**R5 — `feedback` is a wire protocol to another model, not a log line.**
`feedback: string[]` is the only channel into `rewritePrompt`. Strings must be imperative and
specific enough to act on: "`fonts.heading` must be a Google Fonts stylesheet URL, e.g.
`https://fonts.googleapis.com/css2?family=Bangers&display=swap`" is actionable; "font URL check
failed" is not. Every failed check emits feedback naming the field and the required value.

**R6 — The scorer is null-safe.**
`generateTheme` sets `responseMimeType: "application/json"` but no `responseSchema`; the shape is
requested as prose in the system instruction and `parseThemeJson` casts the result to `Theme`
without validating it. Structurally valid JSON of the wrong shape reaches `score()`. The scorer
is the only gate — it must not throw on missing or malformed fields, it must score them low and
say so in feedback.

### 3.2 Loop — iteration limits and cutoff (resolves Q2)

**R7 — Yes, there is a hard iteration cap.** `MAX_ITERATIONS` bounds the run. Each iteration
costs at minimum one multimodal `generateTheme` call (which refetches and base64-encodes the icon
plus three screenshots every time — uncached, and the dominant wall-clock cost), one judge call,
and one mutator call. The cap is what keeps a run bounded in time and API spend.

**R8 — The cap is not the only stopping condition. Stop on lack of progress, not just on a
score.** A fixed acceptance threshold alone halts the loop while actionable feedback is still
unresolved: the score clears the bar, the run ends, and the failing check stays failing. Required
stopping conditions, whichever fires first:

1. `MAX_ITERATIONS` reached.
2. Patience: N consecutive iterations with no improvement over the best (relative stopping —
   this is the condition that reflects "the loop has stopped learning").
3. Acceptance threshold reached **and** no hard check is failing. A threshold that can be cleared
   with an outstanding hard-check failure is a mask; gate it.

The threshold must sit above what the starter prompt scores unaided, or the loop never fires.

**R9 — Compare candidate prompts on more than one sample.**
`generateTheme` has no temperature or seed set, so the same prompt yields different themes on
each call. Comparing one sample against one sample means a share of "kept" rewrites are lucky
draws and genuinely better prompts get discarded on bad ones. Generate n ≥ 2 themes per candidate
prompt and compare on the median. This is the difference between hill-climbing and coin-flipping,
and it is the cheapest accuracy win available.

**R10 — A failed generation does not abort the run.**
`generateTheme` can throw on a parse failure. Catch it, record the iteration as score 0 /
discarded, and continue.

**R11 — Preserve prompt invariants across rewrites.**
`rewritePrompt` is licensed to "restructure freely" and is memoryless — on a discard it is called
again with the identical `(bestPrompt, bestFeedback)` pair and cannot know what it already tried.
Two consequences to handle in the loop: instructions the renderer depends on (notably the
`hero.imageUrl` passthrough) can be silently dropped by a rewrite, and rejected directions can be
proposed repeatedly. Carry rejection history into the mutator's input, and verify surviving
prompts still carry the invariants.

### 3.3 Output and observability

**R12 — Every run writes the best theme's HTML to `out/<slug>.html`.** `out/` is gitignored and
must be created before writing.

**R13 — Every run writes a machine-readable trace** — per iteration: the prompt, the score with
its component breakdown, kept vs discarded, and the reason. The trace is how scorer behaviour
gets diagnosed after the fact; a printed summary alone is not sufficient.

**R14 — The console prints the per-iteration trace as the run proceeds** — iteration, score,
kept/discarded — so a run in progress is legible.

---

## 4. Non-goals

- Multi-game orchestration, concurrency, or cost optimisation across games.
- Changing the `Theme` schema or the response shape enforced in `generateTheme`.
- Visual/pixel evaluation of the rendered page — no screenshot or headless-browser step. The
  available judge is text-only.
- React, CSS, or visual design work. `App.tsx` is fixed and shared across all games.
- Live iTunes API integration. `scrape` reads `mock-games.json` by design; image URLs still point
  at the iTunes CDN.

## 5. Known constraints in the provided infrastructure

These are properties of the given code that the requirements above are written around. None
require a fix; all four shape the design.

| Constraint | Where | Consequence |
| --- | --- | --- |
| No `responseSchema` on the Gemini call — JSON mode only, shape requested in prose | `gemini.ts:58-65` | The scorer is the only structural gate on the theme (R6). |
| Icon + 3 screenshots refetched and base64-encoded on every `generateTheme` call, uncached | `gemini.ts:47-56` | Dominant per-iteration wall-clock cost; caps iterations per run (R7). |
| `rewritePrompt` is image-blind and memoryless; only channel in is `feedback: string[]` | `prompt.ts:25-42` | Feedback quality is the whole optimisation signal (R5); rejection history needs carrying (R11). |
| `buildThemePrompt` truncates the game description to 800 chars | `prompt.ts:13` | Longer descriptions (Hay Day is 3.7k chars) reach the model heavily abridged. |

## 6. Acceptance criteria

A complete implementation:

1. Scores the rendered storefront, covering all four contrast pairs in R1.
2. Mixes deterministic checks with LLM judgment, with at least one continuous check (R3) and a
   multi-criterion judge (R4).
3. Emits feedback strings that name the field and the required value (R5).
4. Never throws on a malformed theme (R6) or a failed generation (R10).
5. Terminates on all three conditions in R8, with the acceptance threshold gated on zero failing
   hard checks.
6. Compares candidate prompts on n ≥ 2 samples (R9).
7. Writes `out/<slug>.html` and a per-iteration trace file, and prints the trace (R12–R14).

## 7. Open questions

| # | Question | Status | Resolution |
| --- | --- | --- | --- |
| Q1 | What's the best way to measure success for the scoring? | RESOLVED | §3.1 — score the rendered artifact against the renderer's real contract; continuous checks plus a multi-axis judge; feedback written for the mutator to act on. |
| Q2 | Is there a limit on iterations for the loop — do we want a cutoff? | RESOLVED | §3.2 — yes, a hard cap (R7), plus patience-based stopping and a hard-check-gated acceptance threshold (R8). |
| Q3 | What's the best way to measure the outcome of the generated HTML? | RESOLVED | §3.1 R1/R2 — derive checks from `App.tsx`'s actual CSS-variable usage and font handling. No pixel-level evaluation is available; the judge is text-only (§4). |

## 8. Appendix — commands

```bash
npm install
cp .env.example .env   # paste GEMINI_API_KEY
npm test               # vitest, no API key needed
npm start              # tsx src/orchestrator.ts, needs the key
```

Conventions that bite: ESM with `.js` import specifiers resolving to `.ts` files; `out/` is
gitignored and must be created before writing.
