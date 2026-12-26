# The Deck Dudes

Daytime 3D site and live deck builder for The Deck Dudes in Bismarck, Mandan, and Lincoln.

Source lives at [https://github.com/tylerhadx-github/DeckDudes](https://github.com/tylerhadx-github/DeckDudes).

The Vue app is a static Azure Static Web App. Address lookup and GIS footprints run in managed Functions so map keys stay off the browser. The preview site is [https://mango-moss-0b4dc8210.5.azurestaticapps.net](https://mango-moss-0b4dc8210.5.azurestaticapps.net). Blob Storage, photo-to-house classification, materials lists, and permit drawings are a later phase.

## Local run

```bash
npm install
copy api\local.settings.json.example api\local.settings.json
npm start
```

Open [http://localhost:4280](http://localhost:4280). The SWA CLI serves the Vite app and the Functions together.

## Content manager

Journal posts, project photos, pricing packages, page headings, estimate copy, and contact details live in `src/content`. Editors use [http://localhost:4280/admin/](http://localhost:4280/admin/) locally, or [https://mango-moss-0b4dc8210.5.azurestaticapps.net/admin/](https://mango-moss-0b4dc8210.5.azurestaticapps.net/admin/) on the preview site. The live editor reads those files from GitHub, so the latest content has to be on `master` before Journal, Pricing, Estimate, and Projects show up there.

Local editing:

```bash
npm start
npm run cms
```

Then open `/admin/` and click Login. That local login writes files on this computer.

Production login uses GitHub. An editor needs write access on `tylerhadx-github/DeckDudes`, and the Static Web App needs `OAUTH_CLIENT_ID` and `OAUTH_CLIENT_SECRET` from a GitHub OAuth app whose callback is `/api/callback`. After Save, the site has to rebuild from GitHub before the new post or photo is public.

Vite alone (`npm run dev`) also serves `/api/geocode` and `/api/footprint` for local work. If `AZURE_MAPS_KEY` is empty, lookup falls back to the Census geocoder, Bismarck address points, then Nominatim.

Footprints prefer City of Bismarck GIS, then Burleigh County, then a public North Dakota building outline when those miss, which covers Mandan and Lincoln.

## What to try

1. Scroll or play the five homepage chapters.
2. Open the builder.
3. Enter a Bismarck address, or pick a walkout ranch.
4. Place trees, change decking color, railing, stairs, and the patio door.
5. Toggle vegetation, export a PNG, and send the design to the estimate page.

## Later phase

- Blob Storage for backyard photos and exported previews
- Functions for quote email and photo classification
- Application Insights for addresses, house types, and options people try
