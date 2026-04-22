import assert from "node:assert/strict";
import test from "node:test";

import { calculateTotalCost } from "../src/shopstr/cost";
import { parseTags } from "../src/shopstr/product-parser";
import type { NostrEvent } from "../src/shopstr/types";

const baseEvent: NostrEvent = {
  id: "test-id",
  pubkey: "0".repeat(64),
  created_at: 1672531200,
  kind: 30402,
  tags: [],
  content: "",
  sig: "f".repeat(128),
};

test("parseTags parses core product fields", () => {
  const event: NostrEvent = {
    ...baseEvent,
    tags: [
      ["d", "listing-d-tag"],
      ["title", "My Product"],
      ["summary", "A great product"],
      ["image", "https://example.com/1.png"],
      ["t", "electronics"],
      ["location", "Online"],
      ["price", "19.99", "USD"],
    ],
  };

  const result = parseTags(event);
  assert.ok(result);
  assert.equal(result.title, "My Product");
  assert.equal(result.summary, "A great product");
  assert.deepEqual(result.images, ["https://example.com/1.png"]);
  assert.deepEqual(result.categories, ["electronics"]);
  assert.equal(result.location, "Online");
  assert.equal(result.price, 19.99);
  assert.equal(result.currency, "USD");
  assert.equal(result.d, "listing-d-tag");
});

test("parseTags parses modern shipping tags and total cost", () => {
  const event: NostrEvent = {
    ...baseEvent,
    tags: [
      ["price", "50", "USD"],
      ["shipping", "Added Cost", "10", "USD"],
    ],
  };

  const result = parseTags(event);
  assert.ok(result);
  assert.equal(result.shippingType, "Added Cost");
  assert.equal(result.shippingCost, 10);
  assert.equal(result.totalCost, 60);
});

test("parseTags ignores malformed and legacy shipping tags", () => {
  const legacyEvent: NostrEvent = {
    ...baseEvent,
    tags: [
      ["price", "50", "USD"],
      ["shipping", "5", "USD"],
    ],
  };
  const malformedEvent: NostrEvent = {
    ...baseEvent,
    tags: [
      ["price", "50", "USD"],
      ["shipping", "Added Cost", "-1", "USD"],
    ],
  };

  const legacyResult = parseTags(legacyEvent);
  const malformedResult = parseTags(malformedEvent);

  assert.ok(legacyResult);
  assert.ok(malformedResult);
  assert.equal(legacyResult.shippingType, undefined);
  assert.equal(legacyResult.shippingCost, undefined);
  assert.equal(legacyResult.totalCost, 50);
  assert.equal(malformedResult.shippingType, undefined);
  assert.equal(malformedResult.shippingCost, undefined);
  assert.equal(malformedResult.totalCost, 50);
});

test("calculateTotalCost adds shipping when present", () => {
  assert.equal(calculateTotalCost({ price: 10 }), 10);
  assert.equal(calculateTotalCost({ price: 10, shippingCost: 5 }), 15);
});
