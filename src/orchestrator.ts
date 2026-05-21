import "dotenv/config";
import { readFileSync } from "node:fs";
import { scrape } from "./scrape.js";
import { buildThemePrompt, rewritePrompt } from "./prompt.js";
import { generateTheme, generateText } from "./gemini.js";
import { renderStorefront } from "./render.js";
import { score } from "./score.js";
import type { Theme } from "./types.js";

/**
 * Your assignment: build a prompt-evolution loop.
 * Full details in the README. The skeleton below shows what one iteration
 * looks like; extend it into the loop.
 */

const games: string[] = JSON.parse(
  readFileSync(new URL("../games.json", import.meta.url), "utf-8")
);

async function main() {
  const game = await scrape(games[0]);
  console.log(`→ ${game.name}`);

  // What one iteration of the loop looks like (use these helpers):
  //
  //   const theme  = await generateTheme(currentPrompt, game);
  //   const report = await score(theme, game);
  //   const next   = await rewritePrompt(currentPrompt, report.feedback);
  //
  // TODO: build the evolution loop:
  //   - track the best (prompt, theme, score) so far
  //   - keep the candidate prompt if its score beats the best, else discard
  //   - stop at an acceptance threshold or after N iterations
  //   - write the best theme's HTML to out/<slug>.html when done
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
