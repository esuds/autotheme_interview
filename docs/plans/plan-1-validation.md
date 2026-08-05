# Validation — Implementation Plan 1 (Scoring)

Hand-test, happy path only. All steps run in `../autotheme_implemented/`. No API key needed;
nothing here calls Gemini.

```bash
cd ../autotheme_implemented
```

## 1. Suite is green and offline

```bash
npm test
```

Expect: `Test Files 2 passed`, `Tests 35 passed`. No network, no key.

## 2. Each fixture trips exactly its own check — B2/B3

```bash
npx vitest run -t "trips exactly its intended check"
```

Expect: 7 passed. `good` passes all six checks; `lowContrast`, `badHex`, `deadFont`,
`v1FontEndpoint`, `emptyTagline`, `noHeroImage` each fail only their named check.

## 3. The 60/40 split is not load-bearing — B4

```bash
npx vitest run -t "ratio sensitivity"
```

Expect: 3 passed. Fixture ordering is identical at 60/40, 80/20 and 40/60.

## 4. Feedback names the defect — B5

```bash
npx vitest run -t "feedback quality"
```

Expect: 10 passed. Includes the case asserting the css2 note names the required
`https://fonts.googleapis.com/css2?family=` prefix.

## 5. Trace answers "which check moved" — A1/A2

```bash
for g in clash-of-clans among-us hay-day; do
  printf "%-16s " "$g"
  node -e "const t=require('./out/$g.trace.json');console.log(JSON.stringify(t.summary.totalByIteration),'fitMoved='+t.summary.fitScoreMoved,JSON.stringify(t.summary.flippedChecks));"
done
```

Expect:

```
clash-of-clans   [76,100] fitMoved=true  ["font URLs use the Google Fonts css2 endpoint","font URLs return HTTP 200"]
among-us         [80,100] fitMoved=false ["font URLs use the Google Fonts css2 endpoint","font URLs return HTTP 200"]
hay-day          [76,100] fitMoved=true  ["font URLs use the Google Fonts css2 endpoint","font URLs return HTTP 200"]
```

Named checks, not inference from HTML — that was the Milestone A goal.

## 6. Spot-check a trial record

```bash
node -e "const t=require('./out/clash-of-clans.trace.json');const x=t.trials[0];console.log(Object.keys(x));"
```

Expect: `[ 'iter', 'prompt', 'score', 'kept', 'reason', 'report', 'theme' ]` — `report` and
`theme` are the fields A1 added.

## 7. Page still renders

```bash
open out/clash-of-clans.html
```

Expect: themed storefront, no broken layout.

---

Two things this run surfaces, both out of scope for Plan 1:

- All three games now finish at **100**, so `ACCEPTANCE = 85` no longer gates anything — Spike 2's call.
- `docs/plans/plan-1-scoring.md` is still `READY` and `docs/spikes/spike-1-scoring.md` still `OPEN`;
  the PRD §9 / §6 write-ups in this repo are not done.
