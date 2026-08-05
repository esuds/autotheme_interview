# Spike 1 Scoring — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Derives from:** [`docs/spikes/spike-1-scoring.md`](../spikes/spike-1-scoring.md) Tasks 1.1 and 1.2.
**Companion to:** [`docs/plans/plan-1-scoring.md`](./plan-1-scoring.md) — that document is the
milestone/decision framing and its Milestone A (trace instrumentation) is already landing in the
reference repo. **This document is the executable task breakdown for Milestones B and C.** Where
the two disagree, the new evidence in *Baseline* below wins; the disagreement is called out
explicitly in Task 11.

**Goal:** Replace the reference scorer's flat 60/40 additive rubric with a two-tier rubric that
grades the four colour pairs the storefront actually renders, and prove — with hermetic
fixture-ordering tests — that the result ranks themes the way a human would.

**Architecture:** `score()` becomes a thin composition over four new modules — `contrast.ts`
(pure WCAG math + the fg/bg pairs `App.tsx` composes), `rubric.ts` (weights, severities, and the
one-line rationale per check), `checks.ts` (deterministic checks with an injectable `fetch`), and
`judge.ts` (the LLM-as-judge behind an injectable `Judge` interface). Injection is what makes
`npm test` hermetic: no API key, no network. Aggregation moves from *additive* to *gated* —
checks classed `gating` map to the meeting notes' P0s and zero the soft component when they fail;
checks classed `weighted` map to P1 and lose only their own points.

**Tech Stack:** TypeScript 5.6 (ESM, `noEmit`), `tsx`, `vitest` 2, React 18 SSR. No new dependencies.

## Global Constraints

- **Target repo is `../autotheme_implemented/`, not this one.** `src/score.ts` and
  `src/orchestrator.ts` in the candidate repo must stay stubbed — they are the deliverable the
  exercise assesses (PRD §2). The only changes that come back to this repo are documentation
  (Task 11).
- **`ScoreReport.total: number` and `ScoreReport.feedback: string[]` must not change shape.**
  `orchestrator.ts` reads `total`; `rewritePrompt` reads `feedback`. New fields are additive only.
- **`npm test` must stay key-free *and* network-free.** PRD §11 relies on it running during a
  Gemini outage. Every check that does I/O takes an injected implementation with a real default.
- **ESM with `.js` import specifiers that resolve to `.ts` files.** `import { contrastRatio } from
  "./scoring/contrast.js"`. Keep the `.js` extension on every new relative import.
- **No new runtime dependencies.** No headless browser (that is option (c), ruled out in Task 10).
- The `Theme` response schema is fixed and enforced by the model in `generateTheme` — do not change
  the response shape.
- **Another job is editing `../autotheme_implemented/src/orchestrator.ts` right now** (Milestone A).
  Rebase onto its result before starting Task 1; do not revert its `Trial`/`RunSummary` work.

---

## Baseline — measured, not assumed

Everything below is reproducible from `../autotheme_implemented/out/` with no API key.

**1. PRD §6's calibration table is correct; the reference README is wrong.**
Traces show 76→86 (Clash), 80→90 (Among Us), 80→90 (Hay Day). No run reaches 96. The README's
*"~78 → 96+"* claim is unsupported.

**2. The `css2` endpoint check never passes.** `grep -c 'css2?family=' out/*.html` returns 0 for all
three games. Every shipped theme emits the **v1** endpoint (`/css?family=…`), which returns
HTTP 200 (verified with curl, `User-Agent: Mozilla/5.0`). So the reachability check passes while
the endpoint-shape check fails, permanently capping `hardPoints` at 50/60.

**3. The judge contributed no discriminating signal.** `softPoints` is a multiple of 4,
`hardPoints` a multiple of 10, and the css2 check always fails — so the iteration-2 totals
decompose uniquely: `86 = 50 + 36` (fit 9) and `90 = 50 + 40` (fit 10). The judge sat at 9–10 from
the start. Every recorded "improvement" was one 10-point deterministic check flipping.

**4. ⚠️ New — every winning theme is unreadable, and the scorer cannot see it.**
`App.tsx` composes **four** foreground/background pairs; the scorer checks **one**
(`text` on `background`). Computed from the committed `out/*.html` inline CSS variables:

| Theme | body text / bg | header / primary | card text / secondary | button label / accent |
| --- | --- | --- | --- | --- |
| Clash of Clans | 15.04 ✅ | 11.39 ✅ | **2.39 ❌** | 6.04 ✅ |
| Among Us! | 14.19 ✅ | **3.85 ❌** | **1.76 ❌** | **1.10 ❌** |
| Hay Day | 10.66 ✅ | **1.98 ❌** | **1.10 ❌** | **2.27 ❌** |

Among Us ships a button whose label is at **1.10:1** against its background — effectively
invisible — and scored **90/100**. This is the spike's *"valid hex codes, unreadable page"*
reward hack, demonstrated on committed artifacts.

**This resolves Spike Task 1.2.** The gap between what we grade and what we ship does **not**
require a screenshot to close. It requires checking the pairs the template actually composes:
pure arithmetic, zero latency, zero dependencies, key-free. Option (c) is unnecessary for this
class of defect; option (b) is measured in Task 10 for what remains.

**5. Option (b) is far cheaper than the spike assumed.** `renderStorefront(theme)` is **2,999
chars ≈ 750 tokens**. Judging the HTML *replaces* the theme JSON in the same `generateText` call —
no extra call, no extra round trip. The spike's cost objection to (b) does not survive measurement.

---

## File Structure

All paths relative to `../autotheme_implemented/`.

| File | Responsibility |
| --- | --- |
| `src/scoring/contrast.ts` | **new** — WCAG luminance/ratio math; the four `App.tsx` pairs; `checkRenderedContrast`. Pure. |
| `src/scoring/rubric.ts` | **new** — `CheckId` union, weights, `gating`/`weighted` severity, one-line rationale per check, `makeRubric(hardTotal)`. Pure, no imports beyond types. |
| `src/scoring/checks.ts` | **new** — deterministic checks. Pure ones synchronous; font reachability takes an injected `FetchLike`. |
| `src/scoring/judge.ts` | **new** — `Judge` interface, `parseVerdict`, `themeJudge` (option a), `htmlJudge` (option b). Only this file touches `gemini.ts`. |
| `src/score.ts` | **rewrite** — thin composition + aggregation. Re-exports `contrastRatio` so the existing test keeps compiling. |
| `tests/fixtures/themes.ts` | **new** — 8 fixtures + the declared tier ranking. |
| `tests/scoring/contrast.test.ts` | **new** — WCAG math + the Among Us regression guard. |
| `tests/scoring/rubric.test.ts` | **new** — weight normalisation, severity classification. |
| `tests/scoring/checks.test.ts` | **new** — per-check behaviour with a stub fetch. |
| `tests/scoring/ordering.test.ts` | **new** — the tier property, aggregation sensitivity, feedback quality. |
| `scripts/compare-judges.ts` | **new** — one batched API run: 3 games × 2 judge modes. |
| `tests/score.test.ts` | keep — already covers `contrastRatio` via `../src/score.js`. Do not delete. |

---

## Task 1: Contrast module and the four rendered pairs

**Files:**
- Create: `../autotheme_implemented/src/scoring/contrast.ts`
- Test: `../autotheme_implemented/tests/scoring/contrast.test.ts`
- Modify: `../autotheme_implemented/src/score.ts` (delete the local contrast math, re-export)

**Interfaces:**
- Consumes: `Theme` from `../types.js`
- Produces: `contrastRatio(fg: string, bg: string): number`; `AA_MIN = 4.5`;
  `RENDERED_PAIRS: RenderedPair[]`;
  `checkRenderedContrast(theme: Theme, min?: number): PairResult[]` where
  `PairResult = { id: "body"|"header"|"card"|"button"; label: string; fg: string; bg: string; ratio: number; passed: boolean }`

- [ ] **Step 1: Write the failing test**

Create `tests/scoring/contrast.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { contrastRatio, checkRenderedContrast, RENDERED_PAIRS } from "../../src/scoring/contrast.js";
import type { Theme } from "../../src/types.js";

/** The theme actually shipped to out/among-us.html — scored 90/100. */
const shippedAmongUs: Theme = {
  name: "Among Us!",
  colors: {
    primary: "#E4001B",
    secondary: "#1A3F6D",
    background: "#121212",
    text: "#E0E0E0",
    accent: "#FFD200",
  },
  fonts: {
    heading: "https://fonts.googleapis.com/css?family=Bebas+Neue",
    body: "https://fonts.googleapis.com/css?family=Roboto",
  },
  hero: { tagline: "Trust no one.", imageUrl: "https://example.com/icon.png" },
};

describe("contrastRatio (WCAG)", () => {
  it("returns 21 for black on white", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it("returns 1 for identical colors", () => {
    expect(contrastRatio("#888888", "#888888")).toBeCloseTo(1, 1);
  });

  it("is symmetric", () => {
    expect(contrastRatio("#ff0000", "#000000")).toBeCloseTo(contrastRatio("#000000", "#ff0000"), 5);
  });

  it("treats an unparseable value as black rather than throwing", () => {
    expect(contrastRatio("cornflowerblue", "#ffffff")).toBeCloseTo(21, 0);
  });
});

describe("checkRenderedContrast", () => {
  it("covers exactly the four pairs App.tsx composes", () => {
    expect(RENDERED_PAIRS.map((p) => p.id)).toEqual(["body", "header", "card", "button"]);
    expect(checkRenderedContrast(shippedAmongUs)).toHaveLength(4);
  });

  // Regression guard for the reward hack in Baseline §4.
  it("catches the unreadable regions of the shipped Among Us theme", () => {
    const results = checkRenderedContrast(shippedAmongUs);
    expect(results.filter((r) => !r.passed).map((r) => r.id)).toEqual(["header", "card", "button"]);
    expect(results.find((r) => r.id === "button")!.ratio).toBeLessThan(1.2);
  });

  it("...which the body-only check the reference scorer used would have passed", () => {
    const body = checkRenderedContrast(shippedAmongUs).find((r) => r.id === "body")!;
    expect(body.passed).toBe(true);
    expect(body.ratio).toBeGreaterThan(4.5);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/contrast.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/scoring/contrast.js"`.

- [ ] **Step 3: Write the implementation**

Create `src/scoring/contrast.ts`:

```ts
import type { Theme } from "../types.js";

/** WCAG 2.x AA minimum for body text. */
export const AA_MIN = 4.5;

export function contrastRatio(fg: string, bg: string): number {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const [a, b] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (a + 0.05) / (b + 0.05);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Unparseable values fall back to black — the same degradation the browser shows. */
function hexToRgb(hex: string): [number, number, number] {
  const m = hex.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return [0, 0, 0];
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

export type RenderedPair = {
  id: "body" | "header" | "card" | "button";
  label: string;
  fg: (c: Theme["colors"]) => string;
  bg: (c: Theme["colors"]) => string;
};

/**
 * The four foreground/background pairs src/App.tsx actually composes.
 *
 * Derived from App.tsx's `baseCss`:
 *   body    — `color: var(--text)`        on `background: var(--background)`
 *   header  — `color: var(--background)`  on `background: var(--primary)`
 *   card    — `color: var(--background)`  on `background: var(--secondary)`
 *   button  — `color: var(--text)`        on `background: var(--accent)`
 *
 * Keep in sync if App.tsx changes. The reference scorer checked only `body`,
 * which is why three unreadable themes scored 86–90 (see docs Baseline §4).
 */
export const RENDERED_PAIRS: RenderedPair[] = [
  { id: "body",   label: "body text on background",   fg: (c) => c.text,       bg: (c) => c.background },
  { id: "header", label: "header text on primary",    fg: (c) => c.background, bg: (c) => c.primary },
  { id: "card",   label: "card text on secondary",    fg: (c) => c.background, bg: (c) => c.secondary },
  { id: "button", label: "button label on accent",    fg: (c) => c.text,       bg: (c) => c.accent },
];

export type PairResult = {
  id: RenderedPair["id"];
  label: string;
  fg: string;
  bg: string;
  ratio: number;
  passed: boolean;
};

export function checkRenderedContrast(theme: Theme, min: number = AA_MIN): PairResult[] {
  return RENDERED_PAIRS.map((p) => {
    const fg = p.fg(theme.colors);
    const bg = p.bg(theme.colors);
    const ratio = contrastRatio(fg, bg);
    return { id: p.id, label: p.label, fg, bg, ratio, passed: ratio >= min };
  });
}
```

- [ ] **Step 4: Delete the duplicated math from `src/score.ts` and re-export**

In `src/score.ts`, remove the `contrastRatio`, `luminance`, and `hexToRgb` definitions
(the `// ---- contrast math (WCAG 2.x) ----` block) and replace with a re-export so the
existing `tests/score.test.ts`, which imports `contrastRatio` from `../src/score.js`, keeps
compiling:

```ts
export { contrastRatio } from "./scoring/contrast.js";
```

Update the call site inside `runHardChecks` to import from the new module:

```ts
import { contrastRatio } from "./scoring/contrast.js";
```

- [ ] **Step 5: Run tests and confirm they pass**

Run: `cd ../autotheme_implemented && npx vitest run && npx tsc --noEmit`
Expected: PASS — both `tests/scoring/contrast.test.ts` and the pre-existing
`tests/score.test.ts` green; `tsc` exits 0.

- [ ] **Step 6: Commit**

```bash
cd ../autotheme_implemented
git add src/scoring/contrast.ts tests/scoring/contrast.test.ts src/score.ts
git commit -m "feat(score): extract WCAG math and check all four rendered colour pairs"
```

---

## Task 2: Rubric module — weights, severities, rationale

**Files:**
- Create: `../autotheme_implemented/src/scoring/rubric.ts`
- Test: `../autotheme_implemented/tests/scoring/rubric.test.ts`

**Interfaces:**
- Consumes: nothing (pure data module)
- Produces: `CheckId` (union of 7 string literals); `Severity = "gating" | "weighted"`;
  `CheckSpec = { id: CheckId; severity: Severity; weight: number; rationale: string }`;
  `SPECS: CheckSpec[]`; `Rubric = { hardTotal: number; softTotal: number; specs: CheckSpec[] }`;
  `makeRubric(hardTotal: number, specs?: CheckSpec[]): Rubric`; `RUBRIC: Rubric` (= `makeRubric(60)`);
  `pointsFor(rubric: Rubric, id: CheckId): number`; `isGating(rubric: Rubric, id: CheckId): boolean`

- [ ] **Step 1: Write the failing test**

Create `tests/scoring/rubric.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { SPECS, RUBRIC, makeRubric, pointsFor, isGating } from "../../src/scoring/rubric.js";

describe("rubric", () => {
  it("has a one-line rationale for every check", () => {
    for (const s of SPECS) {
      expect(s.rationale.length, `${s.id} needs a rationale`).toBeGreaterThan(20);
    }
  });

  it("classes exactly the P0 'page must work' checks as gating", () => {
    const gating = SPECS.filter((s) => s.severity === "gating").map((s) => s.id).sort();
    expect(gating).toEqual(["colors-hex", "contrast-body", "contrast-rendered", "hero-image"]);
  });

  it("normalises weights to hardTotal", () => {
    const sum = SPECS.reduce((n, s) => n + pointsFor(RUBRIC, s.id), 0);
    expect(sum).toBeCloseTo(60, 6);
  });

  it("gives contrast-rendered double weight — 15 of 60", () => {
    expect(pointsFor(RUBRIC, "contrast-rendered")).toBeCloseTo(15, 6);
    expect(pointsFor(RUBRIC, "colors-hex")).toBeCloseTo(7.5, 6);
  });

  it("derives softTotal from hardTotal so the pair always sums to 100", () => {
    expect(makeRubric(80).softTotal).toBe(20);
    expect(makeRubric(40).softTotal).toBe(60);
    expect(makeRubric(60).softTotal).toBe(40);
  });

  it("keeps weights and severities invariant when the ratio changes", () => {
    const r80 = makeRubric(80);
    expect(pointsFor(r80, "contrast-rendered")).toBeCloseTo(20, 6);
    expect(isGating(r80, "contrast-rendered")).toBe(true);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/rubric.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/scoring/rubric.js"`.

- [ ] **Step 3: Write the implementation**

Create `src/scoring/rubric.ts`:

```ts
export type CheckId =
  | "colors-hex"
  | "hero-image"
  | "contrast-body"
  | "contrast-rendered"
  | "fonts-endpoint"
  | "fonts-reachable"
  | "tagline-length";

/**
 * `gating`   — the page does not work. Maps to the P0s in docs/prds/erik-meeting-notes:
 *              "complete and working html webshop", "functioning webshop",
 *              "valid json should render a valid working page". A gating failure
 *              forfeits the entire soft component: no amount of judged vibe promotes
 *              a broken page.
 * `weighted` — the page works but is worse. Maps to P1 "should look nice".
 *              Costs only its own points.
 */
export type Severity = "gating" | "weighted";

export type CheckSpec = {
  id: CheckId;
  severity: Severity;
  /** Relative weight, normalised across all specs to the rubric's hardTotal. */
  weight: number;
  rationale: string;
};

export const SPECS: CheckSpec[] = [
  {
    id: "colors-hex",
    severity: "gating",
    weight: 1,
    rationale:
      "A non-hex value lands in a CSS custom property verbatim; the declaration is dropped and the storefront renders unstyled.",
  },
  {
    id: "hero-image",
    severity: "gating",
    weight: 1,
    rationale:
      "An empty src renders a broken-image placeholder in the header — the first thing on the page.",
  },
  {
    id: "contrast-body",
    severity: "gating",
    weight: 1,
    rationale:
      "Body copy below WCAG AA makes the whole storefront unreadable; this is the single pair the reference scorer checked.",
  },
  {
    id: "contrast-rendered",
    severity: "gating",
    weight: 2,
    rationale:
      "App.tsx composes four fg/bg pairs, not one; graded by fraction passing so gated themes still rank against each other, and weighted double because it is the only check that grades the page we ship.",
  },
  {
    id: "fonts-endpoint",
    severity: "weighted",
    weight: 1,
    rationale:
      "A Google Fonts stylesheet URL of a known shape; accepts both css and css2 because both serve and the model reliably emits v1 (zero css2 URLs across all committed output).",
  },
  {
    id: "fonts-reachable",
    severity: "weighted",
    weight: 1,
    rationale:
      "A 404 stylesheet silently falls back to system-ui — the theme loses its typography but the page still works, so this degrades rather than breaks.",
  },
  {
    id: "tagline-length",
    severity: "weighted",
    weight: 1,
    rationale:
      "An empty tagline leaves a blank hero line and an overlong one wraps past the header; cosmetic only.",
  },
];

export type Rubric = {
  /** Points available across all deterministic checks. */
  hardTotal: number;
  /** Points available to the LLM judge. Always 100 - hardTotal. */
  softTotal: number;
  specs: CheckSpec[];
};

export function makeRubric(hardTotal: number, specs: CheckSpec[] = SPECS): Rubric {
  return { hardTotal, softTotal: 100 - hardTotal, specs };
}

/** The default rubric: 60 deterministic / 40 judged, matching the reference's headline split. */
export const RUBRIC: Rubric = makeRubric(60);

export function pointsFor(rubric: Rubric, id: CheckId): number {
  const sum = rubric.specs.reduce((n, s) => n + s.weight, 0);
  const spec = rubric.specs.find((s) => s.id === id);
  return spec ? (spec.weight / sum) * rubric.hardTotal : 0;
}

export function isGating(rubric: Rubric, id: CheckId): boolean {
  return rubric.specs.find((s) => s.id === id)?.severity === "gating";
}
```

- [ ] **Step 4: Run the test and confirm it passes**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/rubric.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
cd ../autotheme_implemented
git add src/scoring/rubric.ts tests/scoring/rubric.test.ts
git commit -m "feat(score): add rubric with gating/weighted severities and per-check rationale"
```

---

## Task 3: Checks module with injectable fetch

**Files:**
- Create: `../autotheme_implemented/src/scoring/checks.ts`
- Test: `../autotheme_implemented/tests/scoring/checks.test.ts`

**Interfaces:**
- Consumes: `Theme`; `checkRenderedContrast`, `AA_MIN` from `./contrast.js`; `CheckId` from `./rubric.js`
- Produces: `CheckResult = { id: CheckId; fraction: number; passed: boolean; note?: string }`
  (`fraction` is 0–1; binary checks return 0 or 1, `contrast-rendered` returns the fraction of
  pairs passing); `FetchLike = (url: string, init?: { headers?: Record<string, string> }) => Promise<{ ok: boolean }>`;
  `runPureChecks(theme: Theme): CheckResult[]` (6 results);
  `runFontReachability(theme: Theme, fetchImpl: FetchLike): Promise<CheckResult>`;
  `runHardChecks(theme: Theme, fetchImpl?: FetchLike): Promise<CheckResult[]>` (7 results)

- [ ] **Step 1: Write the failing test**

Create `tests/scoring/checks.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { runPureChecks, runHardChecks, type FetchLike } from "../../src/scoring/checks.js";
import type { Theme } from "../../src/types.js";

const good: Theme = {
  name: "Fixture Game",
  colors: {
    primary: "#1b3a5c",
    secondary: "#123049",
    background: "#ffffff",
    text: "#101820",
    accent: "#ffd200",
  },
  fonts: {
    heading: "https://fonts.googleapis.com/css2?family=Bangers&display=swap",
    body: "https://fonts.googleapis.com/css?family=Inter&display=swap",
  },
  hero: { tagline: "Build. Raid. Repeat.", imageUrl: "https://example.com/icon.png" },
};

const allReachable: FetchLike = async () => ({ ok: true });
const noneReachable: FetchLike = async () => ({ ok: false });
const throws: FetchLike = async () => {
  throw new Error("network down");
};

const byId = (rs: { id: string }[], id: string) => rs.find((r) => r.id === id)!;

describe("runPureChecks", () => {
  it("passes every pure check for a well-formed theme", () => {
    const results = runPureChecks(good);
    expect(results).toHaveLength(6);
    expect(results.every((r) => r.passed)).toBe(true);
  });

  it("accepts both the css and css2 Google Fonts endpoints", () => {
    expect(byId(runPureChecks(good), "fonts-endpoint").passed).toBe(true);
  });

  it("rejects a non-Google-Fonts stylesheet URL", () => {
    const t = { ...good, fonts: { ...good.fonts, body: "https://example.com/font.css" } };
    expect(byId(runPureChecks(t), "fonts-endpoint").passed).toBe(false);
  });

  it("names the offending colour keys when hex is invalid", () => {
    const t = { ...good, colors: { ...good.colors, primary: "cornflowerblue", secondary: "#fff" } };
    const c = byId(runPureChecks(t), "colors-hex");
    expect(c.passed).toBe(false);
    expect(c.note).toContain("primary");
    expect(c.note).toContain("secondary");
    expect(c.note).toContain("#rrggbb");
  });

  it("grades contrast-rendered by the fraction of pairs passing", () => {
    // Among Us as shipped: body passes, header/card/button fail.
    const t = {
      ...good,
      colors: {
        primary: "#E4001B",
        secondary: "#1A3F6D",
        background: "#121212",
        text: "#E0E0E0",
        accent: "#FFD200",
      },
    };
    const results = runPureChecks(t);
    expect(byId(results, "contrast-body").passed).toBe(true);
    const rendered = byId(results, "contrast-rendered");
    expect(rendered.passed).toBe(false);
    expect(rendered.fraction).toBeCloseTo(0.25, 6);
    expect(rendered.note).toContain("button label on accent");
    expect(rendered.note).toContain("1.10:1");
  });

  it("reports tagline length in the note", () => {
    const t = { ...good, hero: { ...good.hero, tagline: "" } };
    const c = byId(runPureChecks(t), "tagline-length");
    expect(c.passed).toBe(false);
    expect(c.note).toContain("0 chars");
  });

  it("flags a missing hero image", () => {
    const t = { ...good, hero: { ...good.hero, imageUrl: "" } };
    expect(byId(runPureChecks(t), "hero-image").passed).toBe(false);
  });
});

describe("runFontReachability", () => {
  it("passes when both stylesheets return ok", async () => {
    expect(byId(await runHardChecks(good, allReachable), "fonts-reachable").passed).toBe(true);
  });

  it("fails and names the dead URL when a stylesheet 404s", async () => {
    const c = byId(await runHardChecks(good, noneReachable), "fonts-reachable");
    expect(c.passed).toBe(false);
    expect(c.note).toContain("Bangers");
  });

  it("treats a thrown network error as unreachable rather than propagating", async () => {
    const c = byId(await runHardChecks(good, throws), "fonts-reachable");
    expect(c.passed).toBe(false);
  });
});

describe("runHardChecks", () => {
  it("returns all seven checks", async () => {
    const results = await runHardChecks(good, allReachable);
    expect(results.map((r) => r.id).sort()).toEqual([
      "colors-hex",
      "contrast-body",
      "contrast-rendered",
      "fonts-endpoint",
      "fonts-reachable",
      "hero-image",
      "tagline-length",
    ]);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/checks.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/scoring/checks.js"`.

- [ ] **Step 3: Write the implementation**

Create `src/scoring/checks.ts`:

```ts
import type { Theme } from "../types.js";
import { checkRenderedContrast, AA_MIN } from "./contrast.js";
import type { CheckId } from "./rubric.js";

export type CheckResult = {
  id: CheckId;
  /** 0–1. Binary checks return 0 or 1; contrast-rendered returns the fraction of pairs passing. */
  fraction: number;
  passed: boolean;
  /**
   * Written for `rewritePrompt`, not for a human log. Names the defect and the
   * corrective direction, because feedback is the only channel into the mutator.
   */
  note?: string;
};

/** Injected so `npm test` never touches the network (PRD §11). */
export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string> }
) => Promise<{ ok: boolean }>;

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Accepts both the v1 (`css`) and v2 (`css2`) endpoints — see rubric rationale. */
const GFONTS = /^https:\/\/fonts\.googleapis\.com\/css2?\?family=/;

export function runPureChecks(theme: Theme): CheckResult[] {
  const results: CheckResult[] = [];

  const badColors = Object.entries(theme.colors).filter(([, v]) => !HEX.test(v));
  results.push({
    id: "colors-hex",
    fraction: badColors.length === 0 ? 1 : 0,
    passed: badColors.length === 0,
    note: badColors.length
      ? `not 6-digit hex: ${badColors.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ")} — every colour must be #rrggbb`
      : undefined,
  });

  const heroSet = Boolean(theme.hero?.imageUrl);
  results.push({
    id: "hero-image",
    fraction: heroSet ? 1 : 0,
    passed: heroSet,
    note: heroSet ? undefined : "hero.imageUrl is empty — pass the game icon URL through unchanged",
  });

  const pairs = checkRenderedContrast(theme);
  const body = pairs.find((p) => p.id === "body")!;
  results.push({
    id: "contrast-body",
    fraction: body.passed ? 1 : 0,
    passed: body.passed,
    note: body.passed
      ? undefined
      : `body text ${body.fg} on background ${body.bg} is ${body.ratio.toFixed(2)}:1, below WCAG AA ${AA_MIN}:1 — darken the text or lighten the background`,
  });

  const failing = pairs.filter((p) => !p.passed);
  results.push({
    id: "contrast-rendered",
    fraction: (pairs.length - failing.length) / pairs.length,
    passed: failing.length === 0,
    note: failing.length
      ? `${failing.length} of ${pairs.length} rendered colour pairs fail WCAG AA — ` +
        failing.map((p) => `${p.label}: ${p.fg} on ${p.bg} is ${p.ratio.toFixed(2)}:1`).join("; ") +
        `. The storefront paints text in --background over --primary and --secondary, and in --text over --accent, so those pairs must contrast too.`
      : undefined,
  });

  const endpointOk = GFONTS.test(theme.fonts.heading) && GFONTS.test(theme.fonts.body);
  results.push({
    id: "fonts-endpoint",
    fraction: endpointOk ? 1 : 0,
    passed: endpointOk,
    note: endpointOk
      ? undefined
      : "fonts.heading and fonts.body must be https://fonts.googleapis.com/css?family=… or /css2?family=… stylesheet URLs",
  });

  const len = theme.hero?.tagline?.length ?? 0;
  const taglineOk = len >= 1 && len <= 60;
  results.push({
    id: "tagline-length",
    fraction: taglineOk ? 1 : 0,
    passed: taglineOk,
    note: taglineOk ? undefined : `tagline is ${len} chars — write one of 1–60 characters`,
  });

  return results;
}

export async function runFontReachability(
  theme: Theme,
  fetchImpl: FetchLike
): Promise<CheckResult> {
  const urls = [theme.fonts.heading, theme.fonts.body];
  const ok = await Promise.all(
    urls.map(async (url) => {
      try {
        const res = await fetchImpl(url, { headers: { "User-Agent": "Mozilla/5.0" } });
        return res.ok;
      } catch {
        return false;
      }
    })
  );
  const dead = urls.filter((_, i) => !ok[i]);
  return {
    id: "fonts-reachable",
    fraction: dead.length === 0 ? 1 : 0,
    passed: dead.length === 0,
    note: dead.length
      ? `font stylesheet did not return HTTP 200: ${dead.join(", ")} — pick a family that exists on Google Fonts`
      : undefined,
  };
}

export async function runHardChecks(
  theme: Theme,
  fetchImpl: FetchLike = globalThis.fetch as unknown as FetchLike
): Promise<CheckResult[]> {
  return [...runPureChecks(theme), await runFontReachability(theme, fetchImpl)];
}
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/checks.test.ts`
Expected: PASS — 11 tests.

- [ ] **Step 5: Commit**

```bash
cd ../autotheme_implemented
git add src/scoring/checks.ts tests/scoring/checks.test.ts
git commit -m "feat(score): deterministic checks with injectable fetch and rewriter-facing notes"
```

---

## Task 4: Judge module behind an injectable interface

**Files:**
- Create: `../autotheme_implemented/src/scoring/judge.ts`
- Test: `../autotheme_implemented/tests/scoring/judge.test.ts`

**Interfaces:**
- Consumes: `generateText` from `../gemini.js`; `renderStorefront` from `../render.js`; `Theme`, `Game`
- Produces: `Verdict = { fitScore: number; reasoning: string }`;
  `Judge = (theme: Theme, game: Game) => Promise<Verdict>`;
  `parseVerdict(raw: string): Verdict`;
  `themeJudge: Judge` (option a — judges the Theme JSON);
  `htmlJudge: Judge` (option b — judges `renderStorefront(theme)`);
  `stubJudge(fitScore: number, reasoning?: string): Judge` (test helper, exported from src so
  `scripts/` can use it too)

- [ ] **Step 1: Write the failing test**

Create `tests/scoring/judge.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { parseVerdict, stubJudge } from "../../src/scoring/judge.js";

describe("parseVerdict", () => {
  it("parses a clean JSON verdict", () => {
    expect(parseVerdict('{"fitScore": 7, "reasoning": "warm palette fits"}')).toEqual({
      fitScore: 7,
      reasoning: "warm palette fits",
    });
  });

  it("strips markdown fences", () => {
    const v = parseVerdict('```json\n{"fitScore": 9, "reasoning": "on brand"}\n```');
    expect(v.fitScore).toBe(9);
  });

  it("clamps out-of-range scores into 0–10", () => {
    expect(parseVerdict('{"fitScore": 42, "reasoning": "x"}').fitScore).toBe(10);
    expect(parseVerdict('{"fitScore": -3, "reasoning": "x"}').fitScore).toBe(0);
  });

  it("fails soft on non-JSON, preserving the raw text as reasoning", () => {
    const v = parseVerdict("I think this theme is quite nice actually");
    expect(v.fitScore).toBe(0);
    expect(v.reasoning).toContain("quite nice");
  });

  it("fails soft when fitScore is missing", () => {
    expect(parseVerdict('{"reasoning": "no score"}').fitScore).toBe(0);
  });
});

describe("stubJudge", () => {
  it("returns the configured score without touching the network", async () => {
    const v = await stubJudge(6, "bland")({} as never, {} as never);
    expect(v).toEqual({ fitScore: 6, reasoning: "bland" });
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/judge.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/scoring/judge.js"`.

- [ ] **Step 3: Write the implementation**

Create `src/scoring/judge.ts`:

```ts
import { generateText } from "../gemini.js";
import { renderStorefront } from "../render.js";
import type { Game, Theme } from "../types.js";

export type Verdict = { fitScore: number; reasoning: string };

/** Injected so ordering tests are deterministic and key-free. */
export type Judge = (theme: Theme, game: Game) => Promise<Verdict>;

export function parseVerdict(raw: string): Verdict {
  const cleaned = raw.replace(/```json\s*|\s*```/g, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as Partial<Verdict>;
    if (typeof parsed.fitScore !== "number" || Number.isNaN(parsed.fitScore)) {
      return { fitScore: 0, reasoning: `judge omitted fitScore: ${raw.slice(0, 120)}` };
    }
    return {
      fitScore: Math.max(0, Math.min(10, Math.round(parsed.fitScore))),
      reasoning: parsed.reasoning ?? "",
    };
  } catch {
    return { fitScore: 0, reasoning: `judge returned non-JSON: ${raw.slice(0, 120)}` };
  }
}

function rubricText(game: Game): string {
  return `Game: ${game.name}
Genre: ${game.genre}
Description: ${game.description.slice(0, 500)}`;
}

const TAIL = `Rate 1–10 on how well the palette, typography, and tagline capture the game's vibe.
1 = generic e-commerce, no game personality. 10 = unmistakably this game.

Return ONLY this JSON, no prose, no markdown:
{"fitScore": <integer 1-10>, "reasoning": "<one sentence naming the single biggest miss>"}`;

/** Option (a) — judge the Theme JSON. The reference behaviour; the control. */
export const themeJudge: Judge = async (theme, game) => {
  const prompt = `You are evaluating whether a webshop theme captures the visual identity of a mobile game.

${rubricText(game)}

Proposed theme:
${JSON.stringify(theme, null, 2)}

${TAIL}`;
  return parseVerdict(await generateText(prompt));
};

/**
 * Option (b) — judge the rendered storefront.
 *
 * Costs no extra API call: the HTML replaces the theme JSON in the same generateText
 * request. Measured at ~3,000 chars / ~750 tokens for the current App.tsx.
 */
export const htmlJudge: Judge = async (theme, game) => {
  const prompt = `You are evaluating a rendered webshop storefront for a mobile game.

${rubricText(game)}

Rendered storefront (full HTML document, themed via CSS custom properties):
${renderStorefront(theme)}

${TAIL}`;
  return parseVerdict(await generateText(prompt));
};

/** Deterministic judge for tests and ratio sweeps. Never calls the API. */
export function stubJudge(fitScore: number, reasoning = "stub"): Judge {
  return async () => ({ fitScore, reasoning });
}
```

- [ ] **Step 4: Run the tests and confirm they pass**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/judge.test.ts`
Expected: PASS — 6 tests, no API key required.

- [ ] **Step 5: Commit**

```bash
cd ../autotheme_implemented
git add src/scoring/judge.ts tests/scoring/judge.test.ts
git commit -m "feat(score): extract LLM judge behind an injectable interface, add htmlJudge"
```

---

## Task 5: Rewire `score()` onto rubric + checks + judge, with the gate

**Files:**
- Modify: `../autotheme_implemented/src/score.ts` (full rewrite of the body)
- Test: `../autotheme_implemented/tests/scoring/score.aggregation.test.ts` (create)

**Interfaces:**
- Consumes: `runHardChecks`, `CheckResult`, `FetchLike` from `./scoring/checks.js`;
  `RUBRIC`, `Rubric`, `pointsFor`, `isGating` from `./scoring/rubric.js`;
  `themeJudge`, `Judge` from `./scoring/judge.js`
- Produces: `ScoreOptions = { rubric?: Rubric; judge?: Judge; fetchImpl?: FetchLike }`;
  `ScoreReport = { total: number; feedback: string[]; hardPoints: number; softPoints: number;
  gated: boolean; checks: CheckResult[]; soft: Verdict }`;
  `score(theme: Theme, game: Game, opts?: ScoreOptions): Promise<ScoreReport>`;
  `ACCEPTANCE` (unchanged, re-exported)

**Aggregation rule (the decision this task encodes):**

```
hardPoints = Σ over checks of  pointsFor(rubric, id) × fraction
gated      = any check with severity "gating" has passed === false
softPoints = gated ? 0 : round(fitScore / 10 × rubric.softTotal)
total      = round(hardPoints + softPoints)
```

A gating failure forfeits the whole soft component rather than costing a fixed penalty. That is
what makes the ordering in Task 7 hold: under the reference's purely additive rule, a broken but
charming theme outscores a working but bland one, which is Baseline §4 in one sentence.

- [ ] **Step 1: Write the failing test**

Create `tests/scoring/score.aggregation.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { score } from "../../src/score.js";
import { makeRubric } from "../../src/scoring/rubric.js";
import { stubJudge } from "../../src/scoring/judge.js";
import type { FetchLike } from "../../src/scoring/checks.js";
import type { Game, Theme } from "../../src/types.js";

const reachable: FetchLike = async () => ({ ok: true });

const game: Game = {
  trackId: 1,
  name: "Fixture Game",
  description: "A fixture game description long enough to matter.",
  genre: "Strategy",
  iconUrl: "https://example.com/icon.png",
  screenshotUrls: [],
};

const good: Theme = {
  name: "Fixture Game",
  colors: {
    primary: "#1b3a5c",
    secondary: "#123049",
    background: "#ffffff",
    text: "#101820",
    accent: "#ffd200",
  },
  fonts: {
    heading: "https://fonts.googleapis.com/css2?family=Bangers&display=swap",
    body: "https://fonts.googleapis.com/css?family=Inter&display=swap",
  },
  hero: { tagline: "Build. Raid. Repeat.", imageUrl: "https://example.com/icon.png" },
};

const opts = (fit: number) => ({ judge: stubJudge(fit), fetchImpl: reachable });

describe("score aggregation", () => {
  it("awards the full 100 for a flawless theme with a perfect judge", async () => {
    const r = await score(good, game, opts(10));
    expect(r.hardPoints).toBeCloseTo(60, 6);
    expect(r.softPoints).toBe(40);
    expect(r.total).toBe(100);
    expect(r.gated).toBe(false);
  });

  it("costs a weighted failure only its own points", async () => {
    const t = { ...good, hero: { ...good.hero, tagline: "" } };
    const r = await score(t, game, opts(10));
    expect(r.gated).toBe(false);
    expect(r.hardPoints).toBeCloseTo(52.5, 6);
    expect(r.total).toBe(93); // 52.5 + 40
  });

  it("forfeits the entire soft component on a gating failure", async () => {
    const t = { ...good, hero: { ...good.hero, imageUrl: "" } };
    const r = await score(t, game, opts(10));
    expect(r.gated).toBe(true);
    expect(r.softPoints).toBe(0);
    expect(r.total).toBe(53); // round(52.5)
  });

  it("grades contrast-rendered proportionally so gated themes still rank", async () => {
    const worse = {
      ...good,
      colors: { ...good.colors, primary: "#fefefe", secondary: "#fdfdfd", accent: "#0a0a0a" },
    };
    const r = await score(worse, game, opts(10));
    expect(r.gated).toBe(true);
    // body passes; header, card and button all fail -> 1/4 of 15 points
    expect(r.hardPoints).toBeCloseTo(48.75, 6);
  });

  it("keeps the ScoreReport contract the orchestrator depends on", async () => {
    const r = await score(good, game, opts(5));
    expect(typeof r.total).toBe("number");
    expect(Array.isArray(r.feedback)).toBe(true);
    expect(r.feedback.every((f) => typeof f === "string")).toBe(true);
  });

  it("respects a different hard/soft ratio without changing severities", async () => {
    const r = await score(good, game, { ...opts(10), rubric: makeRubric(80) });
    expect(r.hardPoints).toBeCloseTo(80, 6);
    expect(r.softPoints).toBe(20);
    expect(r.total).toBe(100);
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/score.aggregation.test.ts`
Expected: FAIL — `score()` does not accept a third argument and `r.gated` is undefined.

- [ ] **Step 3: Write the implementation**

Replace the body of `src/score.ts` (keep the file path — `orchestrator.ts` imports from it):

```ts
import { runHardChecks, type CheckResult, type FetchLike } from "./scoring/checks.js";
import { RUBRIC, pointsFor, isGating, type Rubric } from "./scoring/rubric.js";
import { themeJudge, type Judge, type Verdict } from "./scoring/judge.js";
import type { Theme, Game } from "./types.js";

export { contrastRatio } from "./scoring/contrast.js";

const ACCEPTANCE = 85;
export { ACCEPTANCE };

export type ScoreOptions = {
  rubric?: Rubric;
  judge?: Judge;
  fetchImpl?: FetchLike;
};

export type ScoreReport = {
  /** 0–100. The orchestrator's keep/discard signal. */
  total: number;
  /** The only channel into rewritePrompt. */
  feedback: string[];
  hardPoints: number;
  softPoints: number;
  /** True when at least one gating check failed — the page does not work. */
  gated: boolean;
  checks: CheckResult[];
  soft: Verdict;
};

/**
 * Two-tier score.
 *
 * Gating checks (P0 — "the page works") forfeit the entire soft component when they
 * fail, so no amount of judged vibe promotes a broken storefront. Weighted checks
 * (P1 — "it looks nice") cost only their own points. See src/scoring/rubric.ts for
 * the per-check rationale.
 */
export async function score(
  theme: Theme,
  game: Game,
  opts: ScoreOptions = {}
): Promise<ScoreReport> {
  const rubric = opts.rubric ?? RUBRIC;
  const judge = opts.judge ?? themeJudge;

  const checks = await runHardChecks(theme, opts.fetchImpl);
  const hardPoints = checks.reduce((sum, c) => sum + pointsFor(rubric, c.id) * c.fraction, 0);
  const gated = checks.some((c) => isGating(rubric, c.id) && !c.passed);

  const soft = await judge(theme, game);
  const softPoints = gated ? 0 : Math.round((soft.fitScore / 10) * rubric.softTotal);

  const feedback: string[] = [];
  for (const c of checks) {
    if (c.passed) continue;
    const severity = isGating(rubric, c.id) ? "BLOCKER" : "improve";
    feedback.push(`${severity} — ${c.note ?? c.id}`);
  }
  if (gated) {
    feedback.push(
      "The storefront does not render correctly, so theme fidelity was not scored at all. Fix every BLOCKER first."
    );
  } else if (soft.fitScore < 8) {
    feedback.push(`theme fidelity only ${soft.fitScore}/10 — ${soft.reasoning}`);
  }

  return {
    total: Math.round(hardPoints + softPoints),
    feedback,
    hardPoints,
    softPoints,
    gated,
    checks,
    soft,
  };
}
```

- [ ] **Step 4: Update the orchestrator's field names**

`orchestrator.ts` reads `report.hardChecks` (each with `.name` and `.weight`) in `summarize()`.
The field is now `report.checks`, each with `.id` and no `.weight`. In
`../autotheme_implemented/src/orchestrator.ts`, change every `t.report!.hardChecks` to
`t.report!.checks`, every `c.name` to `c.id`, and replace the weight lookup with the rubric:

```ts
import { RUBRIC, pointsFor, type CheckId } from "./scoring/rubric.js";

// inside the checks.map(...) in summarize():
weight: pointsFor(RUBRIC, name as CheckId),
```

Also print the gate in the per-iteration log line:

```ts
console.log(
  `   iter ${iter}: ${report.total}/100 ${isImprovement ? "✓ kept" : "✗ discarded"}` +
  `  (hard ${report.hardPoints.toFixed(1)}/${RUBRIC.hardTotal}, soft ${report.softPoints}/${RUBRIC.softTotal}` +
  `${report.gated ? ", GATED — page does not render correctly" : ""})`
);
```

- [ ] **Step 5: Run the full suite and type-check**

Run: `cd ../autotheme_implemented && npx vitest run && npx tsc --noEmit`
Expected: PASS on all suites; `tsc` exits 0.

- [ ] **Step 6: Commit**

```bash
cd ../autotheme_implemented
git add src/score.ts src/orchestrator.ts tests/scoring/score.aggregation.test.ts
git commit -m "feat(score): two-tier aggregation — gating failures forfeit the soft component"
```

---

## Task 6: Fixture set

**Files:**
- Create: `../autotheme_implemented/tests/fixtures/themes.ts`

**Interfaces:**
- Consumes: `Theme` from `../../src/types.js`
- Produces: `FIXTURES: Record<FixtureName, Theme>`; `FixtureName` union;
  `TIERS: FixtureName[][]` (best tier first, ties within a tier);
  `STUB_FITS: Record<FixtureName, number>`; `FIXTURE_GAME: Game`

All fixture palettes below were verified against the four rendered pairs before this plan was
written — the ✅/❌ columns are computed values, not intentions.

| Fixture | Defect | body | header | card | button |
| --- | --- | --- | --- | --- | --- |
| `good` | none | 17.89 ✅ | 11.63 ✅ | 13.59 ✅ | 12.33 ✅ |
| `blandButValid` | passes every hard check, zero personality | 17.40 ✅ | 8.86 ✅ | 10.86 ✅ | 13.18 ✅ |
| `emptyTagline` | `tagline: ""` | 17.89 ✅ | 11.63 ✅ | 13.59 ✅ | 12.33 ✅ |
| `deadFont` | well-formed URL, 404s | 17.89 ✅ | 11.63 ✅ | 13.59 ✅ | 12.33 ✅ |
| `noHero` | `imageUrl: ""` | 17.89 ✅ | 11.63 ✅ | 13.59 ✅ | 12.33 ✅ |
| `badHex` | `"cornflowerblue"`, `"#fff"` | 17.89 ✅ | 21.00 ✅ | 21.00 ✅ | 12.33 ✅ |
| `weakPairs` | the shipped Among Us palette | 14.19 ✅ | 3.85 ❌ | 1.76 ❌ | 1.10 ❌ |
| `lowContrastBody` | `#cccccc` on `#dddddd` | 1.18 ❌ | 13.90 ✅ | 13.90 ✅ | 11.76 ✅ |

`blandButValid` is the fixture that tests whether the soft component earns its 40 points; if the
judge scores it 9–10, the judge is not discriminating. `weakPairs` is the reward-hack guard: it
is a real theme that shipped at 90/100.

- [ ] **Step 1: Create the fixture file**

```ts
import type { Game, Theme } from "../../src/types.js";

export const FIXTURE_GAME: Game = {
  trackId: 1,
  name: "Fixture Game",
  description: "A fixture game description long enough to be representative of a real one.",
  genre: "Strategy",
  iconUrl: "https://example.com/icon.png",
  screenshotUrls: [],
};

const goodFonts = {
  heading: "https://fonts.googleapis.com/css2?family=Bangers&display=swap",
  body: "https://fonts.googleapis.com/css?family=Inter&display=swap",
};

const good: Theme = {
  name: "Fixture Game",
  colors: {
    primary: "#1b3a5c",
    secondary: "#123049",
    background: "#ffffff",
    text: "#101820",
    accent: "#ffd200",
  },
  fonts: goodFonts,
  hero: { tagline: "Build. Raid. Repeat.", imageUrl: "https://example.com/icon.png" },
};

export const FIXTURES = {
  good,

  blandButValid: {
    ...good,
    colors: {
      primary: "#4a4a4a",
      secondary: "#3d3d3d",
      background: "#ffffff",
      text: "#1a1a1a",
      accent: "#e0e0e0",
    },
    hero: { ...good.hero, tagline: "Shop our products today" },
  },

  emptyTagline: { ...good, hero: { ...good.hero, tagline: "" } },

  /** Well-formed Google Fonts URL for a family that does not exist. */
  deadFont: {
    ...good,
    fonts: { ...goodFonts, heading: "https://fonts.googleapis.com/css2?family=Notafont+Xyzzy" },
  },

  noHero: { ...good, hero: { ...good.hero, imageUrl: "" } },

  badHex: { ...good, colors: { ...good.colors, primary: "cornflowerblue", secondary: "#fff" } },

  /** The palette actually shipped to out/among-us.html, which scored 90/100. */
  weakPairs: {
    ...good,
    colors: {
      primary: "#E4001B",
      secondary: "#1A3F6D",
      background: "#121212",
      text: "#E0E0E0",
      accent: "#FFD200",
    },
  },

  lowContrastBody: {
    ...good,
    colors: {
      primary: "#111111",
      secondary: "#111111",
      background: "#dddddd",
      text: "#cccccc",
      accent: "#111111",
    },
  },
} satisfies Record<string, Theme>;

export type FixtureName = keyof typeof FIXTURES;

/**
 * The ranking we are committing to, best tier first. Ties within a tier are allowed
 * and expected — the scorer is not asked to distinguish a missing tagline from a
 * dead font, only to put both below a bland-but-perfect theme and above a broken one.
 *
 * Rationale for the one ordering that is genuinely arguable: `blandButValid` sits
 * *below* `emptyTagline`/`deadFont` because the exercise grades theme fidelity. A
 * generic grey storefront fails the assignment more completely than an on-brand one
 * missing a tagline.
 */
export const TIERS: FixtureName[][] = [
  ["good"],
  ["emptyTagline", "deadFont"],
  ["blandButValid"],
  ["noHero", "badHex"],
  ["weakPairs", "lowContrastBody"],
];

/**
 * What a competent judge would say about each fixture, held fixed so ordering tests
 * are deterministic. Note that `weakPairs` gets a *high* fit score — it is a genuinely
 * on-brand palette. That is precisely why the gate, not the judge, has to catch it.
 */
export const STUB_FITS: Record<FixtureName, number> = {
  good: 9,
  blandButValid: 3,
  emptyTagline: 7,
  deadFont: 7,
  noHero: 7,
  badHex: 2,
  weakPairs: 9,
  lowContrastBody: 7,
};
```

- [ ] **Step 2: Type-check**

Run: `cd ../autotheme_implemented && npx tsc --noEmit`
Expected: exits 0.

- [ ] **Step 3: Commit**

```bash
cd ../autotheme_implemented
git add tests/fixtures/themes.ts
git commit -m "test(score): add fixture set spanning good to broken, with declared tier ranking"
```

---

## Task 7: The ordering property

**Files:**
- Create: `../autotheme_implemented/tests/scoring/ordering.test.ts`

**Interfaces:**
- Consumes: `FIXTURES`, `TIERS`, `STUB_FITS`, `FIXTURE_GAME` from `../fixtures/themes.js`;
  `score` from `../../src/score.js`; `stubJudge` from `../../src/scoring/judge.js`
- Produces: nothing — this is the acceptance test for Spike Task 1.1

Expected totals under `makeRubric(60)` with `STUB_FITS` (hand-computed; the test asserts the
*ordering*, and these are recorded so a future change tells you what moved):

| Fixture | hard | gated | soft | total |
| --- | --- | --- | --- | --- |
| `good` | 60 | no | 36 | **96** |
| `emptyTagline` | 52.5 | no | 28 | **81** |
| `deadFont` | 52.5 | no | 28 | **81** |
| `blandButValid` | 60 | no | 12 | **72** |
| `noHero` | 52.5 | yes | 0 | **53** |
| `badHex` | 52.5 | yes | 0 | **53** |
| `weakPairs` | 48.75 | yes | 0 | **49** |
| `lowContrastBody` | 48.75 | yes | 0 | **49** |

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { score } from "../../src/score.js";
import { stubJudge } from "../../src/scoring/judge.js";
import { makeRubric } from "../../src/scoring/rubric.js";
import type { FetchLike } from "../../src/scoring/checks.js";
import { FIXTURES, TIERS, STUB_FITS, FIXTURE_GAME, type FixtureName } from "../fixtures/themes.js";

/** deadFont is the only fixture whose stylesheet should 404. */
const stubFetch: FetchLike = async (url) => ({ ok: !url.includes("Notafont") });

async function scoreAll(hardTotal = 60): Promise<Record<FixtureName, number>> {
  const out = {} as Record<FixtureName, number>;
  for (const name of Object.keys(FIXTURES) as FixtureName[]) {
    const r = await score(FIXTURES[name], FIXTURE_GAME, {
      rubric: makeRubric(hardTotal),
      judge: stubJudge(STUB_FITS[name]),
      fetchImpl: stubFetch,
    });
    out[name] = r.total;
  }
  return out;
}

describe("fixture ordering (Spike 1, Task 1.1)", () => {
  it("ranks every tier strictly above the tier below it", async () => {
    const totals = await scoreAll();
    for (let i = 0; i < TIERS.length - 1; i++) {
      const worstAbove = Math.min(...TIERS[i].map((n) => totals[n]));
      const bestBelow = Math.max(...TIERS[i + 1].map((n) => totals[n]));
      expect(
        worstAbove,
        `tier ${i} (${TIERS[i].join(", ")}) = ${worstAbove} must beat ` +
          `tier ${i + 1} (${TIERS[i + 1].join(", ")}) = ${bestBelow}`
      ).toBeGreaterThan(bestBelow);
    }
  });

  it("gates every fixture whose page does not render correctly", async () => {
    for (const name of ["noHero", "badHex", "weakPairs", "lowContrastBody"] as FixtureName[]) {
      const r = await score(FIXTURES[name], FIXTURE_GAME, {
        judge: stubJudge(STUB_FITS[name]),
        fetchImpl: stubFetch,
      });
      expect(r.gated, `${name} should be gated`).toBe(true);
      expect(r.softPoints).toBe(0);
    }
  });

  // The reward hack, asserted directly.
  it("no longer lets a high-fidelity but unreadable theme outrank a working one", async () => {
    const totals = await scoreAll();
    expect(totals.weakPairs).toBeLessThan(totals.blandButValid);
    expect(totals.weakPairs).toBeLessThan(totals.emptyTagline);
  });

  it("records the expected totals so a rubric change shows up as a diff", async () => {
    expect(await scoreAll()).toEqual({
      good: 96,
      emptyTagline: 81,
      deadFont: 81,
      blandButValid: 72,
      noHero: 53,
      badHex: 53,
      weakPairs: 49,
      lowContrastBody: 49,
    });
  });
});

describe("ratio sensitivity (Spike 1, Task 1.1 acceptance)", () => {
  const tiersHold = (totals: Record<FixtureName, number>) =>
    TIERS.every((_, i) => {
      if (i === TIERS.length - 1) return true;
      const worstAbove = Math.min(...TIERS[i].map((n) => totals[n]));
      const bestBelow = Math.max(...TIERS[i + 1].map((n) => totals[n]));
      return worstAbove > bestBelow;
    });

  // Measured before this plan was written: stable from 40/60 up to 76/24.
  it("preserves the tier ordering across the whole 40/60 – 76/24 band", async () => {
    for (const hardTotal of [40, 60, 70, 76]) {
      expect(tiersHold(await scoreAll(hardTotal)), `ratio ${hardTotal}/${100 - hardTotal}`).toBe(
        true
      );
    }
  });

  /**
   * The boundary, asserted rather than left implicit. At >= 77/23 the deterministic
   * checks dominate hard enough that `blandButValid` — which passes every hard check
   * and has no personality — outranks `emptyTagline`, which is on-brand with a
   * cosmetic hole. That is a real failure of the fitness function, and it is what
   * the upper bound on the ratio is protecting against.
   */
  it("breaks above 76/24, with blandButValid overtaking the tier above it", async () => {
    expect(tiersHold(await scoreAll(77))).toBe(false);
    const totals = await scoreAll(80);
    expect(tiersHold(totals)).toBe(false);
    expect(totals.blandButValid).toBeGreaterThan(totals.emptyTagline);
  });
});

describe("feedback quality (Spike 1, Task 1.1 acceptance)", () => {
  it("names the specific defect for every failing fixture", async () => {
    const expectations: Partial<Record<FixtureName, RegExp>> = {
      emptyTagline: /tagline is 0 chars/,
      deadFont: /Notafont/,
      noHero: /hero\.imageUrl is empty/,
      badHex: /primary=.*cornflowerblue/,
      weakPairs: /button label on accent/,
      lowContrastBody: /below WCAG AA/,
    };
    for (const [name, pattern] of Object.entries(expectations) as [FixtureName, RegExp][]) {
      const r = await score(FIXTURES[name], FIXTURE_GAME, {
        judge: stubJudge(STUB_FITS[name]),
        fetchImpl: stubFetch,
      });
      expect(r.feedback.join("\n"), `${name} feedback`).toMatch(pattern);
    }
  });

  it("marks gating failures as BLOCKER so the rewriter fixes them first", async () => {
    const r = await score(FIXTURES.weakPairs, FIXTURE_GAME, {
      judge: stubJudge(9),
      fetchImpl: stubFetch,
    });
    expect(r.feedback[0]).toContain("BLOCKER");
    expect(r.feedback.join("\n")).toContain("theme fidelity was not scored");
  });

  it("never returns an empty feedback list for an imperfect theme", async () => {
    const r = await score(FIXTURES.blandButValid, FIXTURE_GAME, {
      judge: stubJudge(3),
      fetchImpl: stubFetch,
    });
    expect(r.feedback.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the tests**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/ordering.test.ts`
Expected: PASS. If the recorded-totals test fails, the aggregation changed — read the diff before
adjusting the expectation. The 77/23 and 80/20 breakage is an asserted expectation, not a bug: if
that test starts passing, the rubric's severity weighting moved and Task 11's PRD §9 answer needs
rewriting.

- [ ] **Step 3: Confirm the whole suite is hermetic**

Run: `cd ../autotheme_implemented && GEMINI_API_KEY= npx vitest run`
Expected: PASS with no API key set and no outbound requests.

- [ ] **Step 4: Commit**

```bash
cd ../autotheme_implemented
git add tests/scoring/ordering.test.ts
git commit -m "test(score): assert fixture tier ordering, ratio insensitivity and feedback quality"
```

---

## Task 8: Re-score the shipped themes as a regression record

**Files:**
- Create: `../autotheme_implemented/tests/scoring/shipped.test.ts`

**Interfaces:**
- Consumes: `score`, `stubJudge`, the shipped palettes from `out/*.html`
- Produces: nothing — this is the evidence artifact for PRD §6 and §9

- [ ] **Step 1: Write the test**

```ts
import { describe, it, expect } from "vitest";
import { score } from "../../src/score.js";
import { stubJudge } from "../../src/scoring/judge.js";
import type { FetchLike } from "../../src/scoring/checks.js";
import { FIXTURE_GAME } from "../fixtures/themes.js";
import type { Theme } from "../../src/types.js";

const reachable: FetchLike = async () => ({ ok: true });

/** Palettes and fonts read from the committed out/*.html inline CSS variables. */
const shipped: Record<string, { theme: Theme; oldTotal: number }> = {
  "clash-of-clans": {
    oldTotal: 86,
    theme: {
      name: "Clash of Clans",
      colors: { primary: "#FFD700", secondary: "#B22222", background: "#301934", text: "#F8F8F8", accent: "#9300DC" },
      fonts: {
        heading: "https://fonts.googleapis.com/css?family=Bebas+Neue&display=swap",
        body: "https://fonts.googleapis.com/css?family=Lato&display=swap",
      },
      hero: { tagline: "Lead your clan to victory.", imageUrl: "https://example.com/icon.png" },
    },
  },
  "among-us": {
    oldTotal: 90,
    theme: {
      name: "Among Us!",
      colors: { primary: "#E4001B", secondary: "#1A3F6D", background: "#121212", text: "#E0E0E0", accent: "#FFD200" },
      fonts: {
        heading: "https://fonts.googleapis.com/css?family=Bebas+Neue",
        body: "https://fonts.googleapis.com/css?family=Roboto",
      },
      hero: { tagline: "Trust no one.", imageUrl: "https://example.com/icon.png" },
    },
  },
  "hay-day": {
    oldTotal: 90,
    theme: {
      name: "Hay Day",
      colors: { primary: "#8BC34A", secondary: "#FFECB3", background: "#FFF8E1", text: "#4E342E", accent: "#D32F2F" },
      fonts: {
        heading: "https://fonts.googleapis.com/css?family=Lilita+One&display=swap",
        body: "https://fonts.googleapis.com/css?family=Open+Sans:400,700&display=swap",
      },
      hero: { tagline: "Farm, decorate, trade.", imageUrl: "https://example.com/icon.png" },
    },
  },
};

describe("the themes the reference implementation shipped", () => {
  it("gates all three — every one renders unreadable regions", async () => {
    for (const [name, { theme, oldTotal }] of Object.entries(shipped)) {
      const r = await score(theme, FIXTURE_GAME, { judge: stubJudge(10), fetchImpl: reachable });
      expect(r.gated, `${name} should be gated`).toBe(true);
      expect(r.total, `${name}: was ${oldTotal} under the additive rubric`).toBeLessThan(oldTotal);
      expect(r.total).toBeLessThan(85); // ACCEPTANCE
    }
  });

  it("records the new totals", async () => {
    const totals: Record<string, number> = {};
    for (const [name, { theme }] of Object.entries(shipped)) {
      totals[name] = (await score(theme, FIXTURE_GAME, { judge: stubJudge(10), fetchImpl: reachable })).total;
    }
    // Clash fails 1 of 4 pairs; Among Us and Hay Day fail 3 of 4.
    expect(totals).toEqual({ "clash-of-clans": 56, "among-us": 49, "hay-day": 49 });
  });
});
```

- [ ] **Step 2: Run it**

Run: `cd ../autotheme_implemented && npx vitest run tests/scoring/shipped.test.ts`
Expected: PASS — 2 tests.

- [ ] **Step 3: Commit**

```bash
cd ../autotheme_implemented
git add tests/scoring/shipped.test.ts
git commit -m "test(score): record that all three shipped themes fail the rendered-contrast gate"
```

---

## Task 9: Judge-mode comparison script

**Files:**
- Create: `../autotheme_implemented/scripts/compare-judges.ts`

**Interfaces:**
- Consumes: `scrape`, `generateTheme`, `buildThemePrompt`, `score`, `themeJudge`, `htmlJudge`
- Produces: `out/judge-comparison.json` — one theme per game, scored under both judges

This is the only task that spends API budget. It runs **once** and answers Spike Task 1.2's
remaining question: given that the rendered-contrast check already catches the unreadable-page
class of defect deterministically, does judging the HTML reorder anything the JSON judge got wrong?

- [ ] **Step 1: Write the script**

```ts
import "dotenv/config";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { scrape } from "../src/scrape.js";
import { buildThemePrompt } from "../src/prompt.js";
import { generateTheme } from "../src/gemini.js";
import { score } from "../src/score.js";
import { themeJudge, htmlJudge } from "../src/scoring/judge.js";
import { FIXTURES, type FixtureName } from "../tests/fixtures/themes.js";
import type { Theme } from "../src/types.js";

const games: string[] = JSON.parse(readFileSync(new URL("../games.json", import.meta.url), "utf-8"));

/** Judge the same theme twice so the only variable is what the judge was shown. */
async function bothWays(theme: Theme, game: Awaited<ReturnType<typeof scrape>>) {
  const [a, b] = await Promise.all([
    score(theme, game, { judge: themeJudge }),
    score(theme, game, { judge: htmlJudge }),
  ]);
  return {
    themeJudge: { total: a.total, fit: a.soft.fitScore, reasoning: a.soft.reasoning, gated: a.gated },
    htmlJudge: { total: b.total, fit: b.soft.fitScore, reasoning: b.soft.reasoning, gated: b.gated },
    delta: b.soft.fitScore - a.soft.fitScore,
  };
}

async function main() {
  mkdirSync("out", { recursive: true });
  const rows: unknown[] = [];

  for (const url of games) {
    const game = await scrape(url);
    const theme = await generateTheme(buildThemePrompt(game), game);
    rows.push({ subject: game.name, ...(await bothWays(theme, game)) });
    console.log(`✓ ${game.name}`);
  }

  // The fixture that matters most: does either judge notice a theme with no personality?
  const game = await scrape(games[0]);
  for (const name of ["blandButValid", "good", "weakPairs"] as FixtureName[]) {
    rows.push({ subject: `fixture:${name}`, ...(await bothWays(FIXTURES[name], game)) });
    console.log(`✓ fixture:${name}`);
  }

  writeFileSync("out/judge-comparison.json", JSON.stringify(rows, null, 2), "utf-8");
  console.table(rows);
  console.log("\nwrote out/judge-comparison.json");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
```

- [ ] **Step 2: Add the npm script**

In `../autotheme_implemented/package.json`, add to `"scripts"`:

```json
"compare-judges": "tsx scripts/compare-judges.ts"
```

- [ ] **Step 3: Run it once**

Run: `cd ../autotheme_implemented && npm run compare-judges`
Expected: 6 rows (3 games + 3 fixtures), `out/judge-comparison.json` written. Budget: 3
`generateTheme` calls + 12 `generateText` calls.

- [ ] **Step 4: Read the result and decide**

The decision rule, fixed in advance so the result is not rationalised after the fact:

- **`htmlJudge` scores `blandButValid` at least 3 points below `themeJudge`** → option (b) sees
  something (a) does not. Adopt it; it costs no extra call.
- **The two judges agree within ±1 on every row** → option (b) is pure cost. Keep option (a) and
  record that the deterministic rendered-contrast check, not a second judge, was what closed the
  grade-what-we-ship gap.
- **Either judge scores `blandButValid` ≥ 8** → the judge is not discriminating at all, and the
  40 soft points are a constant offset. Record that as the answer to PRD §9 *Scorer composition*.

- [ ] **Step 5: Commit**

```bash
cd ../autotheme_implemented
git add scripts/compare-judges.ts package.json out/judge-comparison.json
git commit -m "chore(score): compare theme-JSON and rendered-HTML judges on games and fixtures"
```

---

## Task 10: Regenerate the traces

**Files:**
- Modify: `../autotheme_implemented/out/*.trace.json`, `../autotheme_implemented/out/*.html`

- [ ] **Step 1: Run the loop end to end**

Run: `cd ../autotheme_implemented && npm start`
Expected: three games run. Under the new rubric the starting prompt should now be **gated** (all
three baseline themes fail rendered contrast), so iteration 1 will score in the 45–60 band and the
loop has to fix a real defect to clear `ACCEPTANCE = 85`.

- [ ] **Step 2: Record what happened**

Capture, per game: iteration-1 total, iterations to clear 85 (or `MAX_ITERATIONS` exhausted), which
checks flipped (`summary.flippedChecks`), and whether `summary.fitScoreMoved` is true.

- [ ] **Step 3: If no game clears 85 within 5 iterations, do not retune the rubric here**

That is a stopping-condition question and belongs to
[Spike 2](../spikes/spike-2-loop-control.md). Record the numbers and hand them over — the
`ACCEPTANCE = 85` threshold was calibrated against the old additive rubric and is expected to need
revisiting.

- [ ] **Step 4: Commit**

```bash
cd ../autotheme_implemented
git add out
git commit -m "chore: regenerate traces under the two-tier rubric"
```

---

## Task 11: Record the decisions

**Files:**
- Modify: `docs/spikes/spike-1-scoring.md` (this repo) — Status OPEN → CLOSED
- Modify: `docs/prds/autotheme-exercise-prd.md` (this repo) — §9 Q1/Q2, §6 discrepancy
- Modify: `docs/plans/plan-1-scoring.md` (this repo) — note where this plan superseded it
- Modify: `../autotheme_implemented/README.md` — the "96+" claim
- Modify: `src/score.ts` (this repo) — **doc comment only**

- [ ] **Step 1: Fix the reference README**

Replace the *"~78 → 96+ within 2–3 iterations"* claim with the measured figures from Task 10.
The pre-change traces show 76→86 and 80→90; no run reached 96.

- [ ] **Step 2: Write PRD §9**

Replace the `_pending_` rows:

| # | Question | Raised by | Status | Proposed answer |
| --- | --- | --- | --- | --- |
| Q1 | What's the best way to measure success for the scoring? | Erik, interview notes | ANSWERED | Two tiers, not one ratio. Gating checks (P0 — the page renders and is readable) forfeit the soft component entirely; weighted checks (P1 — it looks nice) cost only their own points. The severity classification is what carries the signal; the ratio is second-order but not free. Measured: fixture ordering is stable from **40/60 through 76/24** and **breaks at 77/23 and above**, where a bland-but-flawless theme starts outranking an on-brand one with a cosmetic defect (`tests/scoring/ordering.test.ts`). So the ratio is a candidate decision to probe rather than a number to grade — with the caveat that a candidate who weights hard checks above ~75% has built a scorer that rewards validity over fidelity, which is worth surfacing in the walkthrough. |
| Q2 | What's the best way to measure the outcome of the generated HTML? | Erik, interview notes | ANSWERED | Grade the colour pairs `App.tsx` actually composes — four, not one — deterministically. This catches the unreadable-page failure with zero latency, zero dependencies and no API key. A screenshot judge (option c) is a non-goal for the exercise. Whether an LLM judge should read the rendered HTML instead of the theme JSON is settled by `out/judge-comparison.json` (Task 9); the HTML is only ~750 tokens and replaces the JSON in the same call, so cost is not the deciding factor. |

- [ ] **Step 3: Add the evidence to PRD §6 and close the discrepancy**

Add the contrast table from *Baseline §4* of this plan and note that all three published themes
failed 1–3 of the four rendered pairs while scoring 86–90 — the calibration numbers in §6 measured
a scorer that could not see the page. Delete the ⚠️ discrepancy block once the README is fixed.

- [ ] **Step 4: Close the spike**

In `docs/spikes/spike-1-scoring.md`, set `**Status:** CLOSED`, and under *Decision to record* write
the four decisions with their evidence: the rubric's severity classes, the ratio being
non-load-bearing, the endpoint regex broadened to accept `css` and `css2`, and the option
(a)/(b)/(c) verdict.

- [ ] **Step 5: Note the supersession in `plan-1-scoring.md`**

Its Milestone B1 frames the `css2` check as the highest-leverage change. That was correct given
what was known then, but Baseline §4 outranks it: broadening the regex moves the ceiling by 10
points, while the contrast gate changes which themes win. Add a line pointing at this plan so the
two documents do not drift.

- [ ] **Step 6: Update the candidate-facing hint (doc comment only)**

`score()`'s signature does not change, so `src/score.ts` in this repo stays stubbed. Only widen the
hint so a candidate is not steered away from the render:

```ts
/**
 * A balanced scorer typically mixes two kinds of signal:
 *   - hard checks  (deterministic — pass/fail validation of the theme JSON)
 *   - soft judgment (LLM-as-judge — use generateText() to ask for a rating)
 *
 * You have renderStorefront(theme) available too — the thing a user actually
 * sees is the page, not the JSON.
 *
 * The mix, the weights, and what to actually check are up to you.
 */
```

- [ ] **Step 7: Commit the documentation**

```bash
git add docs src/score.ts
git commit -m "docs: close Spike 1 — two-tier rubric, four rendered contrast pairs, PRD Q1/Q2"
```

---

## Self-review

**Spike coverage.** Task 1.1's three acceptance criteria map to Task 2 (written rubric, one-line
rationale per check), Tasks 6–7 (fixtures, key-free ordering tests that fail loudly), and Task 7's
ratio-sensitivity block plus Task 11 §2 (the recorded 60/40 answer). Task 1.2's criteria map to
Baseline §4–5 and Task 9 (decision with the cost/benefit that drove it, and the fixed-in-advance
decision rule), Task 8 (what the change does to the shipped themes), and Task 11 §6 (the hint text).
The spike's own out-of-scope list is respected: `rewritePrompt` is untouched, `node-vibrant`
palette extraction is not folded in, and stopping conditions are handed to Spike 2 in Task 10 §3.

**Known gaps, stated rather than hidden.**
- `contrast-body` is also one of the four pairs in `contrast-rendered`, so a body-contrast failure
  costs points twice (7.5 + 3.75). This is deliberate — body copy is the pair that matters most —
  but it is a double-count and Task 2's rationale should say so.
- `STUB_FITS` encodes what we *believe* a judge would say. Task 9 is what checks that belief
  against a real judge; until it runs, the ordering tests prove the rubric is internally
  consistent, not that the judge cooperates.
- The tier ranking in Task 6 is a committed opinion, not a measured fact. Its one genuinely
  arguable call (`blandButValid` below `emptyTagline`) is flagged in the fixture file's doc comment
  so a reviewer can disagree with it explicitly. It is also the pair that the ratio boundary turns
  on — at ≥77/23 the scorer flips it — so if a reviewer rejects the ranking, the 76/24 upper bound
  goes with it.
- Every number in Tasks 6–8 (the tier totals, the shipped-theme totals, the 76/24 boundary) was
  produced by simulating this exact aggregation rule before the plan was written, not estimated.
  The implementation should reproduce them; if it does not, the discrepancy is a real bug in one of
  the two and is worth chasing rather than papering over.
