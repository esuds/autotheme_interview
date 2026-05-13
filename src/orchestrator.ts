import "dotenv/config";
import { readFileSync } from "node:fs";
import { scrape } from "./scrape.js";
import { buildThemePrompt, mutatePrompt } from "./prompt.js";
import { generateTheme, generateText } from "./gemini.js";
import { renderStorefront } from "./render.js";
import { score } from "./score.js";
import type { Theme } from "./types.js";

/**
 * Your assignment: evolve the prompt, Karpathy-style.
 *
 *   1. Generate a theme with the current prompt (start with buildThemePrompt)
 *   2. Score it (your scoring function)
 *   3. Mutate the prompt — call mutatePrompt(currentPrompt, feedback) for a candidate
 *   4. Test the candidate — generate a new theme, score it
 *   5. If the new theme scored higher: KEEP the candidate as current best
 *      Else: DISCARD and try another mutation from the previous best
 *   6. Stop at an acceptance threshold or after N iterations
 *   7. Write the best theme's HTML to out/<game-slug>.html
 *
 * You design:
 *   - The scoring function (hard validation + LLM-as-judge — your call)
 *   - The acceptance criteria
 *   - (Optional) a better mutator — the provided one is a sensible default
 *
 * Helpers:
 *   scrape(url)                              → Game
 *   buildThemePrompt(game)                   → string  (bare starter; evolution will improve it)
 *   generateTheme(userPrompt, game)          → Theme   (multimodal + JSON, all internal)
 *   generateText(prompt)                     → string  (text only — perfect for LLM-as-judge)
 *   mutatePrompt(currentPrompt, feedback)    → string  (LLM rewrites the prompt given feedback)
 *   renderStorefront(theme)                  → htmlString
 *   score(theme, game)                       → ScoreReport  (YOU implement this in src/score.ts)
 */

const games: string[] = JSON.parse(
  readFileSync(new URL("../games.json", import.meta.url), "utf-8")
);

async function main() {
  console.log(`autotheme: ${games.length} game(s) queued, nothing implemented yet.`);
  // TODO: your prompt-evolution loop
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
