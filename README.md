# Mise (web)

A private ingredient index of your own cookbooks. Type what's in the fridge, get back which book to open.
An installable web app (PWA): add it to the iPhone Home Screen and it runs full-screen and offline.

## What it does

- **Pantry**: add ingredients, get recipes ranked by how many of them they use (the match dial), plus what else each one needs. Toggle "using all" / "using any".
- **Pairings**: Flavor Bible entries by tier, aroma-compound overlap, "two steps away" bridges, "behaves like" substitutes, affinities, and how many of *your* recipes already pair each partner.
- **Browse** recipes, books, or ingredients. **Books** lists the shelf.
- Recipe pages list ingredients only. Open the book for the method.

## Data and privacy

**No cookbook data is in this repo or on the hosted site.** The app ships empty. You load `mise-data.json` on each device
(Settings → Load new mise-data.json, or the first-run screen), and it's stored in IndexedDB on that device only. There's no backend.

The data comes from the local ingest pipeline in `~/Mise` (not in this repo):

```sh
~/Mise/update.sh   # re-index ~/Desktop/Cookbooks → iCloud Drive/Mise/mise-data.json
```

Then on the phone: Settings → Load new mise-data.json → iCloud Drive › Mise.

## Development

```sh
npm install
npm run dev        # local dev server
npm run check      # type-check + lint + unit tests
npm run build      # production build in dist/
npm run preview    # serve the production build
npm run icons      # regenerate PNG icons from public/favicon.svg
```

`npm test` also runs a parity check against `~/Mise/data/*.json` when those files exist (skipped in CI).

| Path | Purpose |
| --- | --- |
| `src/lib/shelf.ts` | Ingredient index, whole-word matching, pantry search, autocomplete (ported from `Search.swift`) |
| `src/lib/flavor.ts` | Flavor Bible graph: lookup, tiers, bridges (ported from `Flavor.swift`) |
| `src/lib/importer.ts` | Validates bundle / library.json / pairings.json |
| `src/lib/db.ts` | Dexie (IndexedDB) storage |
| `src/lib/router.ts` | Hash routes: `#/<tab>/<kind>/<arg>…` so Back and swipe-back work |
| `src/screens/*` | Pantry, Pairings, Browse/Books/Recipe, Settings |

## Deploying

Pushes to `main` run `npm run check`, build with `BASE=/<repo>/`, and deploy to GitHub Pages
(`.github/workflows/deploy.yml`).
