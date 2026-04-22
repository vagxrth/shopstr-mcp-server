import assert from "node:assert/strict";
import test from "node:test";

import { NostrManager } from "../src/shopstr/nostr-manager";
import { newPromiseWithTimeout } from "../src/shopstr/timeout";

test("NostrManager close does not throw with no relays", async () => {
  const manager = new NostrManager();
  await assert.doesNotReject(async () => {
    await manager.close();
  });
});

test("newPromiseWithTimeout rejects cleanly on timeout", async () => {
  await assert.rejects(
    async () => {
      await newPromiseWithTimeout<void>(() => undefined, { timeout: 20 });
    },
    /Timeout/
  );
});
