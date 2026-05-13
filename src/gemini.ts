import { GoogleGenAI } from "@google/genai";
import "dotenv/config";
import type { Game, Theme } from "./types.js";

const MODEL = "gemini-2.5-flash";

const THEME_SCHEMA = `Return a JSON object with this exact shape:

{
  "name":       "<game name>",
  "colors": {
    "primary":    "<a color>",
    "secondary":  "<a color>",
    "background": "<a color>",
    "text":       "<a color>",
    "accent":     "<a color>"
  },
  "fonts": {
    "heading": "<a font>",
    "body":    "<a font>"
  },
  "hero": {
    "tagline":  "<a short tagline>",
    "imageUrl": "<the game icon URL, passed through>"
  }
}`;

let client: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set — copy .env.example to .env and paste the key.");
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return client;
}

/**
 * Propose a theme for a game, given a user prompt.
 *
 * Internally: fetches the game's icon + screenshots, sends them with the
 * user prompt to Gemini Flash, asks for JSON output, and parses it into
 * a Theme. The response schema is enforced by the model.
 */
export async function generateTheme(userPrompt: string, game: Game): Promise<Theme> {
  const imageUrls = [game.iconUrl, ...game.screenshotUrls];
  const imageParts = await Promise.all(
    imageUrls.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to fetch image ${url}: ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const mimeType = res.headers.get("content-type") ?? "image/jpeg";
      return { inlineData: { mimeType, data: buf.toString("base64") } };
    })
  );

  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: [{ role: "user", parts: [{ text: userPrompt }, ...imageParts] }],
    config: {
      systemInstruction: `You are a brand designer creating a webshop theme for a mobile game.\n\n${THEME_SCHEMA}`,
      responseMimeType: "application/json",
    },
  });
  return parseThemeJson(response.text ?? "");
}

/** Plain text-in, text-out — useful for the LLM-as-judge step and the prompt mutator. */
export async function generateText(prompt: string): Promise<string> {
  const response = await getClient().models.generateContent({
    model: MODEL,
    contents: prompt,
  });
  return response.text ?? "";
}

/**
 * Parse the model's response into a Theme. Robust against stray prose
 * and markdown fences (useful as a safety net even with JSON mode on).
 * Exported so tests can hit it; you don't need to call it directly.
 */
export function parseThemeJson(raw: string): Theme {
  return JSON.parse(extractJson(raw)) as Theme;
}

function extractJson(s: string): string {
  const jsonFence = s.match(/```json\s*([\s\S]*?)\s*```/);
  if (jsonFence) return jsonFence[1].trim();

  const anyFence = s.match(/```\s*([\s\S]*?)\s*```/);
  if (anyFence) return anyFence[1].trim();

  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first >= 0 && last > first) return s.slice(first, last + 1);

  return s.trim();
}
