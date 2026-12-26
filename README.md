# The Deck Dudes

Daytime 3D site and live deck builder for The Deck Dudes in Bismarck, Mandan, and Lincoln.

Source lives at [https://github.com/tylerhadx-github/DeckDudes](https://github.com/tylerhadx-github/DeckDudes).

The Vue app is a static Azure Static Web App. Address lookup and GIS footprints run in managed Functions so map keys stay off the browser. Cloud Azure deploy, Blob Storage, photo-to-house classification, materials lists, and permit drawings are a later phase.

## Local run

```bash
npm install
copy api\local.settings.json.example api\local.settings.json
npm start
```

Open [http://localhost:4280](http://localhost:4280). The SWA CLI serves the Vite app and the Functions together.

Vite alone (`npm run dev`) also serves `/api/geocode` and `/api/footprint` for local work. If `AZURE_MAPS_KEY` is empty, lookup falls back to the Census geocoder, Bismarck address points, then Nominatim.

Footprints prefer City of Bismarck GIS, then Burleigh County, then a public North Dakota building outline when those miss, which covers Mandan and Lincoln.

## What to try

1. Scroll or play the five homepage chapters.
2. Open the builder.
3. Enter a Bismarck address, or pick a walkout ranch.
4. Place trees, change decking color, railing, stairs, and the patio door.
5. Toggle vegetation, export a PNG, and send the design to the estimate page.

## Later phase

- Create the Azure Static Web App and GitHub Actions deploy
- Blob Storage for backyard photos and exported previews
- Functions for quote email and photo classification
- Application Insights for addresses, house types, and options people try
