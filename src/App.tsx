import type { CSSProperties } from "react";
import type { Theme } from "./types.js";
import { catalog } from "./catalog.js";

type AppProps = { theme: Theme };

/**
 * The mock storefront. One component, themed entirely via CSS variables that
 * are set from the Theme prop. The product catalog is hardcoded and reused
 * across all games.
 */
export default function App({ theme }: AppProps) {
  const cssVars = {
    "--primary": theme.colors.primary,
    "--secondary": theme.colors.secondary,
    "--background": theme.colors.background,
    "--text": theme.colors.text,
    "--accent": theme.colors.accent,
    "--heading-font": `"${familyOf(theme.fonts.heading)}"`,
    "--body-font": `"${familyOf(theme.fonts.body)}"`,
  } as CSSProperties;

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <title>{`${theme.name} Shop`}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href={theme.fonts.heading} />
        <link rel="stylesheet" href={theme.fonts.body} />
        <style>{baseCss}</style>
      </head>
      <body style={cssVars}>
        <header>
          <img src={theme.hero.imageUrl} alt={theme.name} className="logo" />
          <h1>{theme.name} Shop</h1>
          <p className="tagline">{theme.hero.tagline}</p>
        </header>
        <main>
          {catalog.map((p) => (
            <article key={p.id} className="card">
              <div className="art">{p.emoji}</div>
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              <button>${p.price.toFixed(2)}</button>
            </article>
          ))}
        </main>
        <footer>Powered by autotheme</footer>
      </body>
    </html>
  );
}

function familyOf(googleFontsUrl: string): string {
  const m = googleFontsUrl.match(/family=([^&:]+)/);
  return m ? decodeURIComponent(m[1]).replace(/\+/g, " ") : "system-ui";
}

const baseCss = `
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--background); color: var(--text); font-family: var(--body-font), system-ui, sans-serif; }
header { background: var(--primary); color: var(--background); padding: 2.5rem 1rem; text-align: center; }
header h1 { font-family: var(--heading-font), serif; margin: 0.75rem 0 0.25rem; font-size: 2.5rem; letter-spacing: 0.02em; }
.logo { width: 96px; height: 96px; border-radius: 1rem; box-shadow: 0 4px 16px rgba(0,0,0,0.25); }
.tagline { margin: 0; opacity: 0.95; font-size: 1.125rem; }
main { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1.25rem; padding: 2rem; max-width: 1200px; margin: 0 auto; }
.card { background: var(--secondary); padding: 1.25rem 1rem; border-radius: 1rem; text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
.card .art { font-size: 3.5rem; line-height: 1; margin-bottom: 0.5rem; }
.card h2 { font-family: var(--heading-font), serif; margin: 0.5rem 0; font-size: 1.25rem; color: var(--background); }
.card p { margin: 0 0 1rem; color: var(--background); opacity: 0.92; font-size: 0.95rem; }
.card button { background: var(--accent); color: var(--text); border: 0; padding: 0.75rem 1rem; font-weight: 700; border-radius: 0.5rem; cursor: pointer; font-family: var(--body-font), system-ui; width: 100%; font-size: 1rem; }
footer { text-align: center; padding: 2rem; color: var(--text); opacity: 0.6; font-size: 0.875rem; }
`;
