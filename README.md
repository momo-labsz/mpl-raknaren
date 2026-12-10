# Mpl-räknaren

*Hitta en Mpl som aldrig ger överlager.* A small phone web app for setting the Mpl so auto-order deliveries always fit on the shelf.

## Svenska

**Vad den gör:** du skriver in Snitt/dag, Leveransdagar (dagar tills leveransen står på hyllan, normalt 2), Förp.St, Hyllstorlek (eller faces × djup) och Faces från Parameterkontroll. Appen räknar ut vilken Mpl som gör att leveransen alltid får plats på hyllan, utan att hyllan blir tom innan leveransen kommer.

**Så väljs Mpl:**

1. När saldot når Mpl beställs (Hyllstorlek − Mpl) ÷ Förp.St, **avrundat uppåt** till hela förpackningar.
2. Medan man väntar säljs ungefär Snitt/dag × Leveransdagar.
3. En Mpl godkänns bara om en hel leverans **får plats på hyllan även om inget säljs** medan man väntar, och det finns **minst en per face** kvar innan dess.
4. Av de som godkänns väljs **den lägsta**, eftersom den tål långsamma dagar bäst. Alla som fungerar visas också.

Lägg till appen på hemskärmen: öppna länken i Chrome, välj ⋮, sedan **Lägg till på startskärmen**. Den fungerar sedan utan internet.

## English

**What it does:** you type in the numbers from the store's Parameterkontroll screen, and it recommends the Mpl where every delivery fits on the shelf, while still leaving at least one item per face before the delivery arrives. Of the Mpls that work it picks the lowest, the safest on slow days, and lists the whole range.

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
- `sw.js`: offline cache. **Bump `CACHE` (`mpl-v1` → `mpl-v2`) on every release**, or installed phones keep the old version.

**Hosting:** copy the folder to any static host (GitHub Pages, Netlify, …). All paths are relative, so a sub-path works. It needs HTTPS for install and offline.

Fonts: Barlow and Barlow Condensed, SIL Open Font License (`fonts/OFL-LICENSE.txt`).
