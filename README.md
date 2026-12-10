# Mpl-räknaren

*Hitta en Mpl som aldrig ger överlager.* A small phone web app for setting the Mpl so auto-order deliveries always fit on the shelf.

## Svenska

**Mpl = minimum presentation lager.** Systemet beställer i tid, så leveransen kommer medan Mpl fortfarande står på hyllan. Det beställer mellanskillnaden, Hyllstorlek − Mpl, **avrundat uppåt** till hela förpackningar.

**Vad den gör:** du skriver in Förp.St, Hyllstorlek (eller faces × djup), Faces och Snitt/dag från Parameterkontroll. Appen räknar ut vilken Mpl du ska skriva in.

**Så väljs Mpl:**

1. Mpl + leveransen måste **få plats på hyllan**. Det fungerar exakt när mellanskillnaden är hela förpackningar.
2. Mpl måste vara **minst en per face**, så alla faces alltid har varor.
3. Mpl måste **räcka minst en dags försäljning**: minst Snitt/dag, avrundat uppåt. Säljer ni 3,5 per dag måste Mpl vara minst 4.
4. Av de som fungerar väljs **den lägsta**. Alla som fungerar visas också, och hur många dagar Mpl räcker.

Om ingen Mpl fungerar säger appen varför och vilken hyllstorlek eller förp.st som skulle fungera.

Skriv in Mpl i Parameterkontroll och tryck UPPD TD, så räknar systemet ut täckdagarna.

Lägg till appen på hemskärmen: öppna länken i Chrome, välj ⋮, sedan **Lägg till på startskärmen**. Den fungerar sedan utan internet.

## English

**What it does:** Mpl is the minimum presentation stock; the store system orders in time so the delivery arrives while the Mpl is still on the shelf, and it orders the gap up to the shelf size, rounded up to whole packs. You type pack size, shelf size, facings and average daily sales; the app recommends the lowest Mpl where the delivery fills the shelf exactly and the Mpl is at least one item per facing and at least one day's sales (rounded up). It lists every Mpl that works and how many days the Mpl lasts. When none works, it says why and which shelf size or pack size would.

## Development

No dependencies, no build step. Node 22+.

```bash
npm test                  # math, formatting, browser and offline tests (Playwright)
node tools/serve.mjs      # http://localhost:4173/
node tools/make-icons.mjs # re-render PNG icons from icons/*.svg
```

- `src/calc.js`: the Mpl math (pure functions)
- `src/format.js`: Swedish number formatting
- `src/app.js`: the screen
- `sw.js`: offline cache. **Bump `CACHE` (e.g. `mpl-v2` → `mpl-v3`) on every release**, or installed phones keep the old version.

**Hosting:** copy the folder to any static host (GitHub Pages, Netlify, …). All paths are relative, so a sub-path works. It needs HTTPS for install and offline.

Fonts: Barlow and Barlow Condensed, SIL Open Font License (`fonts/OFL-LICENSE.txt`).
