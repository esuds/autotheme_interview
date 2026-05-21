import type { Theme, Game } from "./types.js";

/**
 * The shape your scoring function returns.
 *
 * The orchestrator uses `total` for the keep/discard decision.
 * `rewritePrompt` consumes `feedback` to rewrite the prompt.
 */
export type ScoreReport = {
  total: number;        // 0–100, higher is better
  feedback: string[];   // human-readable notes the prompt rewriter will read
};

/**
 * Your scoring function.
 *
 * A balanced scorer typically mixes two kinds of signal:
 *   - hard checks  (deterministic — pass/fail validation of the theme JSON)
 *   - soft judgment (LLM-as-judge — use generateText() to ask for a rating)
 *
 * The mix, the weights, and what to actually check are up to you.
 *
 * Return the combined score (0–100) and a feedback list for the prompt rewriter.
 */
export async function score(theme: Theme, game: Game): Promise<ScoreReport> {
  // TODO: implement
  throw new Error("score function not implemented yet");
}
