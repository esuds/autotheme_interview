import type { Game } from "./types.js";

const APP_ID_RE = /id(\d+)/;

/**
 * Fetch app metadata + screenshots from the iTunes lookup API.
 * Accepts any standard App Store URL (e.g. https://apps.apple.com/us/app/clash-of-clans/id529479190).
 */
export async function scrape(appStoreUrl: string): Promise<Game> {
  const match = appStoreUrl.match(APP_ID_RE);
  if (!match) {
    throw new Error(`Could not parse App Store ID from URL: ${appStoreUrl}`);
  }
  const appId = match[1];

  const res = await fetch(`https://itunes.apple.com/lookup?id=${appId}`);
  if (!res.ok) {
    throw new Error(`iTunes API returned ${res.status} for app ${appId}`);
  }
  const data = (await res.json()) as { resultCount: number; results: ITunesResult[] };
  const result = data.results?.[0];
  if (!result) {
    throw new Error(`No app found for ID ${appId}`);
  }

  return {
    trackId: result.trackId,
    name: result.trackName,
    description: result.description ?? "",
    genre: result.primaryGenreName ?? "Games",
    iconUrl: result.artworkUrl512 ?? result.artworkUrl100,
    screenshotUrls: (result.screenshotUrls ?? []).slice(0, 3),
  };
}

type ITunesResult = {
  trackId: number;
  trackName: string;
  description?: string;
  primaryGenreName?: string;
  artworkUrl100: string;
  artworkUrl512?: string;
  screenshotUrls?: string[];
};
