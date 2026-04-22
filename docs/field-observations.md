# Shopstr ProductData Field Observations

- Observation date: 2026-04-22T07:27:22.860Z
- Relays: wss://nos.lol
- Raw event count: 400
- Deduped listing count: 400
- Parsed listing count: 100

This sample was taken from a public relay, so it includes a mix of Shopstr-style listings and other `kind 30402` / NIP-99-compatible events. That broader ecosystem mix is important context when interpreting field coverage.

## Consistently populated

- `id`: 100/100 (100.0%)
- `pubkey`: 100/100 (100.0%)
- `createdAt`: 100/100 (100.0%)
- `title`: 98/100 (98.0%)
- `categories`: 97/100 (97.0%)
- `price`: 97/100 (97.0%)
- `currency`: 93/100 (93.0%)
- `totalCost`: 97/100 (97.0%)
- `d`: 98/100 (98.0%)

## Mixed/common but not universal

- `summary`: 89/100 (89.0%)
- `publishedAt`: 43/100 (43.0%)
- `images`: 49/100 (49.0%)
- `location`: 40/100 (40.0%)
- `status`: 32/100 (32.0%)

## Often absent or specialized

- `shippingType`: 19/100 (19.0%)
- `shippingCost`: 19/100 (19.0%)
- `contentWarning`: 0/100 (0.0%)
- `quantity`: 3/100 (3.0%)
- `sizes`: 1/100 (1.0%)
- `sizeQuantities`: 1/100 (1.0%)
- `volumes`: 0/100 (0.0%)
- `volumePrices`: 0/100 (0.0%)
- `weights`: 0/100 (0.0%)
- `weightPrices`: 0/100 (0.0%)
- `condition`: 11/100 (11.0%)
- `bulkPrices`: 1/100 (1.0%)
- `required`: 8/100 (8.0%)
- `restrictions`: 10/100 (10.0%)
- `pickupLocations`: 0/100 (0.0%)
- `expiration`: 0/100 (0.0%)
