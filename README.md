# autotheme

Build a prompt-evolution loop that themes a webshop from an App Store game.

```
prompt ─► Gemini ─► theme ─► score
                                │
                                ▼
                       if score > best: keep
                       else: discard, try again
                                │
                                ▼
                   prompt ← rewritePrompt(prompt, feedback)
```

## Setup

```bash
npm install
cp .env.example .env       # paste the GEMINI_API_KEY Erik sent you
npm test                   # sanity-checks the helpers
npm start                  # runs your orchestrator (currently a stub)
```

## Where you write code

- **`src/score.ts`** — implement `score(theme, game) → ScoreReport`. Half the exercise.
- **`src/orchestrator.ts`** — implement the evolution loop in `main()`.

Both files have a stub with TODOs. You can add more files if you want — those two are where the design decisions live.

## Helpers you have

| Helper | Signature | Notes |
| --- | --- | --- |
| `scrape` | `(url) → Game` | Returns Game metadata for the URLs in `mock-games.json` (3 games bundled). Mock so the interview doesn't depend on the iTunes API being cooperative. |
| `buildThemePrompt` | `(game) → string` | The bare starter prompt — game info only. Your loop evolves it. |
| `generateTheme` | `(prompt, game) → Theme` | One Gemini Flash call — multimodal + JSON internally. Returns a parsed `Theme`. |
| `generateText` | `(prompt) → string` | Plain text Gemini call. Use it for an LLM-as-judge inside your scorer. |
| `rewritePrompt` | `(currentPrompt, feedback: string[]) → string` | LLM rewrites the current prompt given your scorer's feedback. Sensible default; swap if you have a better idea. |
| `renderStorefront` | `(theme) → string` | React SSR — returns a full HTML document. |

Types: `Game`, `Theme`, `ScoreReport`.

Everything else is internal (catalog, mock store JSX, JSON parsing, system instructions, response schema). You don't need to touch it.

## Bundled games

`mock-games.json` ships data for these. `games.json` lists them as inputs — start with the first (or any of them).

| App ID | Game | URL |
|---|---|---|
| 529479190 | Clash of Clans | https://apps.apple.com/us/app/clash-of-clans/id529479190 |
| 1351168404 | Among Us! | https://apps.apple.com/us/app/among-us/id1351168404 |
| 506627515 | Hay Day | https://apps.apple.com/us/app/hay-day/id506627515 |

## Your assignment

For the single game in `games.json`:

1. Generate a theme with `buildThemePrompt(game)` as the starting prompt.
2. Score it. The scoring function is yours to design.
3. Rewrite the prompt with `rewritePrompt(currentPrompt, feedback)`.
4. Test the new prompt: generate a new theme, score it.
5. **Keep or discard:**
   - if the new theme scored higher than the previous best, keep the rewritten prompt as your new "best"
   - if not, discard it and try another rewrite from the previous best
6. Repeat until an acceptance threshold or N iterations.
7. Write the best theme's HTML to `out/<slug>.html`.
8. Print the trace — per iteration: prompt, score, kept vs discarded.

**You design:**
- The scoring function (mix hard checks and soft judgment as you see fit)
- The acceptance threshold
- (Optional) a better `rewritePrompt` — the provided one is a sensible default

**Time budget:** ~25 min of code. We'll spend the back half walking through what you built, what surprised you, and what you'd change.

What we're listening for: how you structure the loop, how you define "good", what you choose not to build, what you notice about the evolution behavior. There's no correct answer.

---

## Background (optional reading)

This is a spiritual port of [karpathy/autoresearch](https://github.com/karpathy/autoresearch). In autoresearch, an agent rewrites `train.py`, the system trains a model, scores it, and **keeps the rewrite if the metric improved or throws it away if it didn't**. Over many cycles, `train.py` evolves toward better training code.

In `autotheme` the thing being evolved is the **prompt**, the evaluator is your scorer, and the artifact is a themed webshop. Same shape of loop.
