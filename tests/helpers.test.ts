import { describe, it, expect } from "vitest";
import { scrape } from "../src/scrape.js";
import { renderStorefront } from "../src/render.js";
import { buildThemePrompt } from "../src/prompt.js";
import { parseThemeJson } from "../src/gemini.js";
import type { Theme, Game } from "../src/types.js";

const fakeTheme: Theme = {
  name: "Test Game",
  colors: {
    primary: "#ff8800",
    secondary: "#222244",
    background: "#fffaf0",
    text: "#1a1a1a",
    accent: "#ffcc00",
  },
  fonts: {
    heading: "https://fonts.googleapis.com/css2?family=Bangers&display=swap",
    body: "https://fonts.googleapis.com/css2?family=Inter&display=swap",
  },
  hero: { tagline: "Be the best!", imageUrl: "https://example.com/icon.png" },
};

describe("scrape", () => {
  it("returns metadata + screenshots for Clash of Clans (from mock-games.json)", async () => {
    const game = await scrape("https://apps.apple.com/us/app/clash-of-clans/id529479190");
    expect(game.name).toContain("Clash");
    expect(game.iconUrl).toMatch(/^https?:\/\//);
    expect(game.screenshotUrls.length).toBe(3);
    expect(game.description.length).toBeGreaterThan(100);
    expect(game.genre).toBeTruthy();
  });

  it("rejects URLs without an id", async () => {
    await expect(scrape("https://example.com/not-an-app-store-url")).rejects.toThrow();
  });

  it("rejects unknown app IDs with a helpful message listing known ones", async () => {
    await expect(scrape("https://apps.apple.com/us/app/foo/id999999999")).rejects.toThrow(/Known IDs/);
  });
});

describe("renderStorefront", () => {
  it("emits an HTML document containing the theme name, colors, and fonts", () => {
    const html = renderStorefront(fakeTheme);
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain("Test Game");
    expect(html).toContain("#ff8800");
    expect(html).toContain("Bangers");
    expect(html).toContain("Inter");
  });

  it("renders every catalog item", () => {
    const html = renderStorefront(fakeTheme);
    expect(html).toMatch(/Pouch of Gems/);
    expect(html).toMatch(/Mythic Weapon/);
  });
});

describe("prompt helpers", () => {
  const game: Game = {
    trackId: 123,
    name: "Test Game",
    description: "A test game description",
    genre: "Strategy",
    iconUrl: "https://example.com/icon.png",
    screenshotUrls: [],
  };

  it("includes game metadata in the prompt", () => {
    const prompt = buildThemePrompt(game);
    expect(prompt).toContain("Test Game");
    expect(prompt).toContain("Strategy");
    expect(prompt).toContain("A test game description");
  });

  it("parses a clean JSON theme", () => {
    const theme = parseThemeJson(JSON.stringify(fakeTheme));
    expect(theme.name).toBe("Test Game");
    expect(theme.colors.primary).toBe("#ff8800");
  });

  it("strips markdown fences before parsing", () => {
    const wrapped = "```json\n" + JSON.stringify(fakeTheme) + "\n```";
    const theme = parseThemeJson(wrapped);
    expect(theme.name).toBe("Test Game");
  });
});
