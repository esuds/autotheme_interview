import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import App from "./App.js";
import type { Theme } from "./types.js";

/**
 * Render the mock storefront for the given theme.
 * Returns a full HTML document string you can write to disk or feed to an LLM judge.
 */
export function renderStorefront(theme: Theme): string {
  const markup = renderToStaticMarkup(createElement(App, { theme }));
  return `<!DOCTYPE html>${markup}`;
}
