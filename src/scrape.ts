import { readFileSync } from "node:fs";
import type { Game } from "./types.js";

const APP_ID_RE = /id(\d+)/;

const MOCK: Record<string, Game> = JSON.parse(
  readFileSync(new URL("../mock-games.json", import.meta.url), "utf-8")
);

/**
 * Return Game metadata + screenshots for the given App Store URL.
 *
 * Data is bundled in `mock-games.json` so the interview doesn't depend on
 * the iTunes API mood. Same shape as a real lookup; iTunes CDN URLs are
 * still used for the images themselves.
 */
export async function scrape(appStoreUrl: string): Promise<Game> {
  const match = appStoreUrl.match(APP_ID_RE);
  if (!match) {
    throw new Error(`Could not parse App Store ID from URL: ${appStoreUrl}`);
  }
  const id = match[1];
  const game = MOCK[id];
  if (!game) {
    throw new Error(
      `No mock data for app ID ${id}. Known IDs: ${Object.keys(MOCK).join(", ")}`
    );
  }
  return game;
}
