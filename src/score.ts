import type { Theme, Game } from "./types.js";

/**
 * The shape your scoring function returns.
 *
 * The orchestrator uses `total` for the keep/discard decision.
 * `mutatePrompt` consumes `feedback` to rewrite the prompt.
 * Add more fields if you want them in your trace logs.
 */
export type ScoreReport = {
  total: number;        // 0–100, higher is better
  feedback: string[];   // human-readable notes the prompt mutator will read
};

/**
 * Your scoring function.
 *
 * Mix hard validation + soft judgment as you see fit.
 *
 *   Hard checks (deterministic) could include:
 *     - colors are valid 6-digit hex
 *     - font URLs are real Google Fonts URLs that return 200
 *     - text/background contrast meets WCAG AA
 *     - tagline length is reasonable
 *     - hero image is set
 *
 *   Soft judgment (LLM-as-judge):
 *     - call generateText() with the theme + game description and ask
 *       "does this theme fit the game's vibe? rate 1-10 with one sentence"
 *
 * Return the combined score (0–100) and a feedback list for the prompt mutator.
 */
export async function score(theme: Theme, game: Game): Promise<ScoreReport> {
  // TODO: implement
  throw new Error("score function not implemented yet");
}
