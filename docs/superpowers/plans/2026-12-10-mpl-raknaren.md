# Mpl-räknaren Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An offline-capable phone web app that takes a product's numbers and recommends the Mpl that never causes overstock.

**Architecture:** Plain static site, no build step. All math lives in a pure ES module (`src/calc.js`) tested with Node's built-in test runner; number/text formatting in `src/format.js`; DOM wiring in `src/app.js`. A web manifest plus a cache-first service worker make it installable and offline.

**Tech Stack:** HTML, CSS, vanilla JS (ES modules), `node --test` (Node 22), Playwright (pre-installed, `require('playwright')`) for browser tests. No npm dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-mpl-calculator-design.md`

## Global Constraints

- All UI text in Swedish; field labels use the Parameterkontroll words: Snitt/dag, Täckdagar, Förp.St, Hyllstorlek, Faces.
- App name: "Mpl-räknaren".
- No store logos, names or colours (no ICA red etc.).
- No npm dependencies, no build step; the folder is deployable as-is to static hosting.
- Works offline after first load; follows the phone's light/dark mode (`prefers-color-scheme`).
- Number keypad on every field (`inputmode="decimal"` for Snitt/dag and Täckdagar, `inputmode="numeric"` for the rest).
- Order quantity is **rounded up** to whole packs. Overstock rule always wins.
- Decimal comma in all displayed numbers (`4,6`).

## Review Focus

1. **Half-filled form**: while typing, some fields are empty. The card shows the empty-state text, never `NaN`, `undefined` or `Infinity`.
2. **Decimal comma and point**: `1,8`, `1.8`, ` 1,8 ` all mean 1.8; letters or negatives are rejected without crashing.
3. **Float edge at exact fit**: `0.1 × 3` style sums must not turn an exact fit (after = Hyllstorlek) into "overstock". Compare with a 1e-9 tolerance.
4. **Shelf smaller than one pack** (Hyllstorlek 6, Förp.St 8): no Mpl works. The app says so and shows a fix instead of recommending something.
5. **Zero sales** (Snitt/dag 0): valid input. Recommendation still follows the rules (nothing sold while waiting).

Each item has a test in the owning task (marked **RF1–RF5**).

## Copy (exact strings)

| Key | Text |
|---|---|
| empty | Fyll i siffrorna ovan så räknar jag ut bästa Mpl. |
| heading | Rekommenderad Mpl |
| packs | Beställer {n} förp ({n×Förp.St} st) |
| before | Kvar före leverans: {x} |
| after | Efter leverans: {y} av {H} |
| range | Fungerar: Mpl {ranges} |
| low | Hyllan kan bli nästan tom innan leveransen kommer. |
| impossible | Ingen Mpl undviker överlager med de här siffrorna. |
| fixShelf | Det skulle fungera med hyllstorlek {H'}. |
| fixPack | Det skulle fungera med förp.st {P'}. |
| cmpOk | Nuvarande Mpl {m} fungerar. |
| cmpOver | Nuvarande Mpl {m} → {x} st hamnar ovanför hyllan. |
| cmpEmpty | Nuvarande Mpl {m} → hyllan tar slut innan leveransen. |
| cmpLow | Nuvarande Mpl {m} → hyllan nästan tom före leverans. |
| cmpInvalid | Mpl måste vara mindre än hyllstorlek. |

---

### Task 1: Project setup and the Mpl math

**Files:**
- Create: `package.json`, `.gitignore`, `src/calc.js`, `tests/calc.test.js`

**Interfaces:**
- Produces (all exported from `src/calc.js`):
  - `parseNumber(text: string): number | null`
  - `validateInputs(raw: {snittPerDag, tackdagar, forpSt, hyllstorlek, faces}: strings) → {ok: true, inputs: Inputs} | {ok: false, missing: string[], errors: string[]}`
  - `Inputs = {snittPerDag: number, tackdagar: number, forpSt: number, hyllstorlek: number, faces: number}`
  - `evaluateMpl(inputs: Inputs, mpl: number) → Evaluation`, where `Evaluation = {mpl, packs, sold, before, after, fits: boolean, onePerFace: boolean}`
  - `recommend(inputs: Inputs) → {status: 'ok', recommended: Evaluation, working: number[]} | {status: 'low', recommended: Evaluation, working: []} | {status: 'impossible', fix: {hyllstorlek: number | null, forpSt: number | null}}`
  - `compareCurrent(inputs: Inputs, currentMpl: number) → {verdict: 'ok'|'over'|'empty'|'low'|'invalid', evaluation: Evaluation | null, overBy: number}`
  - `EPS = 1e-9`

- [ ] **Step 1: Set up the repo**

`git init` in `mpl-raknaren/`. `package.json`: `{"name":"mpl-raknaren","private":true,"type":"module","scripts":{"test":"node --test tests/"}}`. `.gitignore`: `node_modules/`, `*.log`, `screenshots/`. Commit the docs folder and these files.

- [ ] **Step 2: Write the failing tests** in `tests/calc.test.js`

```js
const nuggets = { snittPerDag: 1.8, tackdagar: 3, forpSt: 8, hyllstorlek: 18, faces: 3 };

test('parseNumber', () => {
  assert.equal(parseNumber('1,8'), 1.8);       // RF2
  assert.equal(parseNumber(' 1.8 '), 1.8);     // RF2
  assert.equal(parseNumber('16'), 16);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('abc'), null);      // RF2
  assert.equal(parseNumber('-2'), null);       // RF2
});
test('validateInputs reports missing and bad fields', () => {
  const r = validateInputs({ snittPerDag: '1,8', tackdagar: '', forpSt: '8,5', hyllstorlek: '18', faces: '3' });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missing, ['tackdagar']);
  assert.deepEqual(r.errors, ['forpSt']);      // Förp.St, Hyllstorlek, Faces must be whole numbers ≥ 1
});
test('evaluateMpl nuggets Mpl 6', () => {
  const e = evaluateMpl(nuggets, 6);
  assert.equal(e.packs, 2);
  assert.ok(Math.abs(e.before - 0.6) < 1e-9);
  assert.ok(Math.abs(e.after - 16.6) < 1e-9);
  assert.equal(e.fits, true);
  assert.equal(e.onePerFace, false);
});
test('evaluateMpl nuggets Mpl 9 overstocks', () => {
  assert.equal(evaluateMpl(nuggets, 9).fits, false);   // after 19,6
});
test('recommend nuggets → 10, working 10..15', () => {
  const r = recommend(nuggets);
  assert.equal(r.status, 'ok');
  assert.equal(r.recommended.mpl, 10);
  assert.deepEqual(r.working, [10, 11, 12, 13, 14, 15]);
});
test('exact fit is not overstock (float tolerance)', () => {   // RF3
  // after = 12 − (2 − 1e-12) + 8 = 18 + 1e-12 → must still count as fitting a shelf of 18
  const e = evaluateMpl({ snittPerDag: 2 - 1e-12, tackdagar: 1, forpSt: 8, hyllstorlek: 18, faces: 1 }, 12);
  assert.equal(e.fits, true);
  assert.equal(evaluateMpl({ snittPerDag: 0, tackdagar: 3, forpSt: 8, hyllstorlek: 18, faces: 1 }, 10).fits, true); // after exactly 18
});
```

Additional tests (inputs written as `{snittPerDag, tackdagar, forpSt, hyllstorlek, faces}`):
- Zero sales (RF5): `{0, 3, 8, 18, 3}` → status `'ok'`, recommended.mpl `10`, working `[10]`.
- Shelf smaller than pack (RF4): `{0, 2, 8, 6, 1}` → status `'impossible'`, `fix` deep-equals `{hyllstorlek: 9, forpSt: 5}`.
- Low: `{3, 3, 8, 18, 10}` → status `'low'` (nothing can leave 10 before delivery); recommended.mpl `17` (the **highest** Mpl that fits).
- `compareCurrent(nuggets, 6)` → verdict `'low'`; `compareCurrent(nuggets, 9)` → `'over'`, overBy ≈ 1.6; `compareCurrent(nuggets, 3)` → `'empty'` (before ≤ 0); `compareCurrent(nuggets, 12)` → `'ok'`; `compareCurrent(nuggets, 18)` → `'invalid'`.

- [ ] **Step 3: Run tests, verify they fail**

Run: `npm test` → FAIL (module not found).

- [ ] **Step 4: Implement `src/calc.js`**

Rules (from the spec):
- `sold = snittPerDag × tackdagar`; for whole `m` in `0 … hyllstorlek − 1`: `packs = ceil((H − m) / P)`, `before = m − sold`, `after = before + packs × P`.
- `fits = after ≤ H + EPS`; `onePerFace = before ≥ faces − EPS`.
- `recommend`: `working` = every m with fits && onePerFace. If non-empty, status `'ok'`, recommended = lowest. Else, if any m fits, status `'low'`, recommended = highest m that fits. Else status `'impossible'`, with fix: `hyllstorlek` = smallest H' in `H+1 … H+2P` for which `recommend` returns `'ok'` (else null); `forpSt` = largest P' in `P−1 … 1` for which it returns `'ok'` (else null).
- `compareCurrent` order: invalid (m not a whole number, or m ≥ H) → over (!fits; overBy = after − H) → empty (before ≤ EPS) → low (!onePerFace) → ok.
- `parseNumber`: trim, swap `,` for `.`, must match `^\d+(\.\d+)?$`.
- `validateInputs`: empty → `missing`; unparsable, or non-integer/< 1 for forpSt/hyllstorlek/faces → `errors`. Report keys in field order: snittPerDag, tackdagar, forpSt, hyllstorlek, faces.

- [ ] **Step 5: Run tests, verify they pass**

Run: `npm test` → all pass.

- [ ] **Step 6: Commit** `feat: Mpl calculation with tests`

---

### Task 2: Number and range formatting

**Files:**
- Create: `src/format.js`, `tests/format.test.js`

**Interfaces:**
- Produces: `formatNumber(n: number): string`, `formatRanges(nums: number[]): string`, `fill(template: string, values: object): string`

- [ ] **Step 1: Write the failing tests**

```js
assert.equal(formatNumber(4.6), '4,6');
assert.equal(formatNumber(16), '16');
assert.equal(formatNumber(0.6000000001), '0,6');
assert.equal(formatNumber(16.6), '16,6');
assert.equal(formatNumber(-0.4), '0');            // below zero shows as 0 (shelf empty)
assert.equal(formatRanges([10, 11, 12, 13, 14, 15]), '10–15');
assert.equal(formatRanges([2, 3, 4, 7]), '2–4, 7');
assert.equal(formatRanges([]), '');
assert.equal(fill('Efter leverans: {y} av {H}', { y: '12,6', H: 18 }), 'Efter leverans: 12,6 av 18');
```

- [ ] **Step 2: Run, verify fail.** `npm test` → FAIL.
- [ ] **Step 3: Implement.** `formatNumber`: clamp below 0 to 0, round to 1 decimal, drop `,0`, decimal comma. Ranges use an en dash `–`.
- [ ] **Step 4: Run, verify pass.** `npm test` → all pass.
- [ ] **Step 5: Commit** `feat: Swedish number and range formatting`

---

### Task 3: The screen

Use the **frontend-design** skill for the look. Constraints: the spec's "Look" section and Global Constraints. One screen, inputs on top, result card below that updates on every `input` event, a small horizontal shelf bar in the card (filled to `after / H`, with a marker at `before / H`), 48 px+ touch targets, readable at arm's length.

**Files:**
- Create: `index.html`, `styles.css`, `src/app.js`, `tools/serve.mjs`, `tests/ui.test.js`

**Interfaces:**
- Consumes: everything from Task 1 and Task 2.
- Produces: element ids the tests and Task 4 rely on: inputs `#snittPerDag`, `#tackdagar`, `#forpSt`, `#hyllstorlek`, `#faces`, `#djup`, `#nuvarandeMpl`; toggle `#useFacesDepth` (checkbox; when on, `#hyllstorlek` becomes read-only and shows faces × djup); result card `#result` with `#recMpl` (the big number), `#recLines`, `#recRange`, `#recWarning`, `#recCompare`.
- `tools/serve.mjs`: zero-dependency static server: `node tools/serve.mjs [port]` (default 4173), serves the project root with correct MIME types for `.html .js .css .webmanifest .svg .png`.

- [ ] **Step 1: Write the failing browser tests** in `tests/ui.test.js` (start `serve.mjs` on a free port in `before`, Playwright Chromium at 390×844):
  - empty page → `#result` contains the **empty** copy; no text matching `/NaN|undefined|Infinity/` (RF1).
  - type only `1,8` in Snitt/dag → still the empty copy (RF1).
  - nuggets `1,8 / 3 / 8 / 18 / 3` → `#recMpl` text `10`; `#recLines` contains `Beställer 1 förp (8 st)`, `Kvar före leverans: 4,6`, `Efter leverans: 12,6 av 18`; `#recRange` contains `Fungerar: Mpl 10–15`.
  - plus `#nuvarandeMpl` = `6` → `#recCompare` contains `Nuvarande Mpl 6 → hyllan nästan tom före leverans.`
  - toggle `#useFacesDepth`, faces `3`, djup `6` → `#hyllstorlek` value `18` and the same `10` result.
  - `1 / 2 / 8 / 6 / 1` → `#result` contains the **impossible** copy and a fix line (RF4).
- [ ] **Step 2: Run, verify fail.** `npm test` → UI tests FAIL.
- [ ] **Step 3: Build `index.html`, `styles.css`, `src/app.js`, `tools/serve.mjs`.** `app.js` reads all fields on `input`, calls `validateInputs` → `recommend` (+ `compareCurrent` when Nuvarande Mpl parses), and renders with the Copy table via `fill`. Light and dark palettes via CSS custom properties and `prefers-color-scheme`.
- [ ] **Step 4: Run, verify pass.** `npm test` → all pass.
- [ ] **Step 5: Screenshot check.** Take 390×844 screenshots (light and dark, nuggets filled in) into `screenshots/` and look at them; fix anything cramped, misaligned or low-contrast.
- [ ] **Step 6: Commit** `feat: calculator screen`

---

### Task 4: Install to home screen and offline

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon.svg`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-maskable-512.png`, `tools/make-icons.mjs`
- Modify: `index.html` (manifest link, `theme-color` meta for light and dark, apple-touch-icon), `src/app.js` (register `sw.js`)
- Test: `tests/pwa.test.js`

**Interfaces:**
- Consumes: `tools/serve.mjs` and element ids from Task 3.
- Produces: `sw.js` with `const CACHE = 'mpl-v1'` and a precache list of every app file; cache-first fetch, old caches deleted on `activate`.

- [ ] **Step 1: Write the failing tests:** `GET /manifest.webmanifest` parses as JSON with `name: "Mpl-räknaren"`, `display: "standalone"`, `start_url: "./"`, and icons 192 and 512 (one with `purpose: "maskable"`). In Playwright: the service worker reaches `activated`; then `context.setOffline(true)`, reload, enter the nuggets numbers → `#recMpl` is `10`.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement.** Icon: simple shelf-and-number motif in the app's accent colour, drawn in `icon.svg`; `tools/make-icons.mjs` renders the PNGs with Playwright (maskable version with a 20% safe-zone padding). All paths relative (`./`) so it works from any hosting sub-path.
- [ ] **Step 4: Run, verify pass.** `npm test` → all pass.
- [ ] **Step 5: Commit** `feat: installable and offline`

---

### Task 5: Preview for the owner

- [ ] **Step 1:** Run the full suite (`npm test`) and confirm everything passes.
- [ ] **Step 2:** Take phone-size screenshots (390×844, deviceScaleFactor 2): empty state, the nuggets result with Nuvarande Mpl 6, the impossible case, plus dark mode. Send them to the owner; they can't open files from the project folder on their phone, so send images, not paths.
- [ ] **Step 3:** Write a short `README.md` (Swedish + English): what it does, how the Mpl is chosen, how to run the tests, how to host it on any static host.

Hosting (getting it online so the phone can install it) is set up with the owner after the preview; not part of this plan.
