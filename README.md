# Shopstr Competency Test

This standalone workspace completes the Shopstr MCP Server competency test by extracting the minimum listing read path from the main Shopstr repository into a small TypeScript + Node.js project.

## What this contains

- `src/fetch-products.ts`
  - a minimal standalone Node.js script that fetches public Shopstr listings from relays and prints parsed `ProductData[]`
- `src/analyze-field-population.ts`
  - a small helper script that measures how often each `ProductData` field is populated on live listings
- `src/shopstr/`
  - the extracted read-only helper code needed for the competency test
- `docs/field-observations.md`
  - the live field-population notes generated from sampled listings

## Setup

```bash
npm install
```

## Run

Fetch parsed listings from public relays:

```bash
npm run fetch -- --relay wss://nos.lol --limit 10
```

Machine-readable JSON only:

```bash
npm run fetch -- --relay wss://nos.lol --limit 10 --json
```

Analyze field population on a larger sample:

```bash
npm run analyze -- --relay wss://nos.lol --limit 100
```

Run smoke tests:

```bash
npm test
```

Type-check:

```bash
npm run typecheck
```

## Shopstr NIP-99 Read Path

Shopstr listings are public Nostr events, primarily `kind 30402`. The core listing read path in the main repository is:

1. A relay transport layer fetches events from public relays.
2. The canonical listing parser converts raw event tags into a normalized `ProductData` object.
3. Higher-level app flows combine listings with profiles and reviews for full marketplace rendering.

For the competency test, I extracted only the listing read path:

- raw relay fetch
- parsed `ProductData`
- no signing
- no publishing
- no wallets
- no checkout
- no DB-backed caching

The canonical helpers in the main Shopstr repo are:

- listing parser: `/Users/vagarth/Documents/GitHub/shopstr/utils/parsers/product-parser-functions.ts`
- relay manager: `/Users/vagarth/Documents/GitHub/shopstr/utils/nostr/nostr-manager.ts`
- broader read orchestration: `/Users/vagarth/Documents/GitHub/shopstr/utils/nostr/fetch-service.ts`
- core types: `/Users/vagarth/Documents/GitHub/shopstr/utils/types/types.ts`
- shared constants: `/Users/vagarth/Documents/GitHub/shopstr/utils/STATIC-VARIABLES.ts`

## Observed ProductData Coverage On Live Listings

Live sample used for this repo:

- date: `2026-04-22T07:27:22.860Z`
- relay: `wss://nos.lol`
- raw events fetched: `400`
- deduped listings: `400`
- parsed listings analyzed: `100`

The detailed live-sample notes live in [docs/field-observations.md](./docs/field-observations.md), and a sample fetch artifact lives in [artifacts/sample-products.json](./artifacts/sample-products.json).

Observed field coverage from that live run:

- consistently populated core fields:
  - `id` `100%`
  - `pubkey` `100%`
  - `createdAt` `100%`
  - `title` `98%`
  - `categories` `97%`
  - `price` `97%`
  - `currency` `93%`
  - `totalCost` `97%`
  - `d` `98%`
- mixed/common but not universal:
  - `summary` `89%`
  - `publishedAt` `43%`
  - `images` `49%`
  - `location` `40%`
  - `status` `32%`
- often absent or specialized:
  - `shippingType` / `shippingCost` `19%`
  - `condition` `11%`
  - `restrictions` `10%`
  - `required` `8%`
  - `quantity` `3%`
  - `sizes` / `sizeQuantities` `1%`
  - `bulkPrices` `1%`
  - `contentWarning`, `volumes`, `volumePrices`, `weights`, `weightPrices`, `pickupLocations`, and `expiration` `0%`

One important takeaway is that a public relay sample of `kind 30402` events is broader than Shopstr-only traffic. The live results included Shopstr-style marketplace listings alongside other NIP-99-compatible listing/event formats, which is why fields like shipping, images, and location were less consistent than the canonical Shopstr parser shape alone might suggest.
