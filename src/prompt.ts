import type { Game } from "./types.js";
import { generateText } from "./gemini.js";

/**
 * The starter user prompt — bare-bones, game info only. Your evolution
 * loop will rewrite this over time.
 */
export function buildThemePrompt(game: Game): string {
  return `Generate a webshop theme for this game.

Game Name: ${game.name}
Genre: ${game.genre}
Description: ${game.description.slice(0, 800)}

Pass through the icon URL as hero.imageUrl: ${game.iconUrl}`;
}

/**
 * Ask an LLM to rewrite the current prompt to address scorer feedback.
 * The mutator is image-blind on purpose — multimodal grounding stays
 * inside `generateTheme`.
 *
 * This is a sensible default. Swap it out if you have something better.
 */
export async function rewritePrompt(currentPrompt: string, feedback: string[]): Promise<string> {
  const request = `You are optimizing a prompt for an image-conditioned theme generator.

The generator takes this prompt (plus a game icon and screenshots) and returns a JSON theme. The theme is then validated by a scorer.

Current prompt:
"""
${currentPrompt}
"""

The scorer flagged these issues with the current prompt's theme:
${feedback.map((f) => `- ${f}`).join("\n")}

Rewrite the prompt to make the next theme score higher. You may add constraints, examples, emphasis, or restructure freely. Do NOT change the response schema (the generator already knows the JSON shape).

Return ONLY the rewritten prompt — no commentary, no quotes, no markdown fences.`;
  return (await generateText(request)).trim();
}
