# autotheme

A spiritual port of [karpathy/autoresearch](https://github.com/karpathy/autoresearch), applied to Unity Webshop theming.

In `autoresearch`, the researcher hands the agent a research objective. The agent rewrites `train.py`, the system trains a small model, scores it, and **keeps the rewrite if the metric improved or throws it away if it didn't**. After many cycles, `train.py` evolves toward better training code.

**`autotheme`** runs the same loop. The thing being evolved is the **prompt**:

```
game (icon + screenshots + metadata)
       │
       ▼
┌──────────────────────────────────────────────┐
│   prompt_t  ─►  Gemini  ─►  theme  ─►  score │
│                                              │
│                  if score > best:            │
│                     keep prompt_t            │
│                  else:                       │
│                     discard, try again       │
│                                              │
│   prompt_{t+1} = mutate(prompt_best, feedback)│
└──────────────────────────────────────────────┘
```

The repo ships the **helpers** (scrape, render, Gemini SDK wrappers, a starter prompt). Your job is to write the **prompt-evolution loop**.

## Setup

```bash
npm install
cp .env.example .env       # paste the GEMINI_API_KEY Erik sent you
npm test                   # sanity-checks the helpers
npm start                  # runs your orchestrator (currently a stub)
```

## What's already here

The helper surface you'll actually use:

| Helper | Signature | Notes |
| --- | --- | --- |
| `scrape` | `(url) → Game` | iTunes lookup; capped at icon + 3 screenshots so you don't think about it |
| `buildThemePrompt` | `(game) → string` | The bare starter prompt — game name/genre/description only. Your loop evolves it. |
| `generateTheme` | `(prompt, game) → Theme` | One Gemini Flash call — multimodal, JSON-mode, schema enforced internally. Returns a parsed `Theme`. |
| `generateText` | `(prompt) → string` | Plain text Gemini call. Use it for LLM-as-judge in your scorer. |
| `mutatePrompt` | `(currentPrompt, feedback: string[]) → string` | LLM rewrites the current prompt given your scorer's feedback. Sensible default; swap if you like. |
| `renderStorefront` | `(theme) → string` | React SSR — returns a full HTML document. |

Types: `Game`, `Theme`, `ScoreReport` (in `src/types.ts` and `src/score.ts`).

Everything else is internal (the catalog, the mock store JSX, the JSON parsing, the system instructions to Gemini, the response schema). You don't need to touch any of it.

## Where you write code

- **`src/score.ts`** — implement the `score(theme, game) → ScoreReport` function (stub with TODO is there). This is half the exercise.
- **`src/orchestrator.ts`** — implement the evolution loop in `main()`.

You can add files if you want, but those two are where the design decisions live.

The starter `buildThemePrompt` is **deliberately bare** — no constraints, just game info. Your loop will improve it.

## Your assignment

Scrape the single game in `games.json`, then run a prompt-evolution loop:

1. **Generate** a theme with the current prompt (start with `buildThemePrompt(game)`)
2. **Render + score** it. The scoring function is yours to design.
3. **Mutate** the prompt — ask an LLM to rewrite it given the scorer's feedback
4. **Test** the mutated prompt — generate a new theme, render, score
5. **Keep or discard**:
   - if the new theme scored higher than the previous best, **keep** the mutated prompt as your new "current best"
   - if not, **discard** it and try another mutation from the previous best
6. Repeat until you hit an acceptance threshold or run out of iterations
7. Write the best theme's HTML to `out/<game-slug>.html`
8. Print the trace — at each iteration: which prompt was tried, what it scored, kept or discarded

You decide:
- **The scoring function.** Mix hard validation (valid hex? Google Fonts URL? contrast? tagline length?) and soft judgment (use `geminiText` to ask "does this theme fit the game?"). The mix is the design.
- **The acceptance criteria.** When do you stop?
- **(Optional) the mutator.** A sensible default is already provided as `mutatePrompt(currentPrompt, feedback)`. Swap it out only if you have something better in mind.

**Time budget:** ~25 min of code. We'll spend the back half walking through what you built, what surprised you, and what you'd change.

What we're listening for: how you structure the loop, how you define "good", what you choose not to build, and what you notice about the evolution behavior. There's no correct answer.
