import type { ProductData } from "./product-parser";
import { parseTags } from "./product-parser";
import { NostrManager } from "./nostr-manager";
import type { NostrEvent, NostrFilter } from "./types";

export const DEFAULT_RELAYS = ["wss://relay.damus.io", "wss://nos.lol"];

export type ListingFetchOptions = {
  relays?: string[];
  limit?: number;
  timeoutMs?: number;
};

export type ListingFetchResult = {
  relays: string[];
  rawEventCount: number;
  dedupedEventCount: number;
  parsedProducts: ProductData[];
  dedupedEvents: NostrEvent[];
};

export function dedupeListings(events: NostrEvent[]): NostrEvent[] {
  const newestByListing = new Map<string, NostrEvent>();

  for (const event of events) {
    const dTag = event.tags.find((tag: string[]) => tag[0] === "d")?.[1];
    const key = dTag ? `${event.pubkey}:${dTag}` : event.id;
    const existing = newestByListing.get(key);
    if (!existing || event.created_at > existing.created_at) {
      newestByListing.set(key, event);
    }
  }

  return [...newestByListing.values()].sort(
    (left, right) => right.created_at - left.created_at
  );
}

export async function fetchProducts(
  options: ListingFetchOptions = {}
): Promise<ListingFetchResult> {
  const relays = options.relays && options.relays.length > 0
    ? options.relays
    : DEFAULT_RELAYS;
  const limit = options.limit ?? 25;
  const timeoutMs = options.timeoutMs ?? 30000;
  const filterLimit = Math.max(limit * 4, limit);

  const manager = new NostrManager(relays, {
    connectionTimeout: timeoutMs,
    fetchTimeout: timeoutMs,
  });

  try {
    const filters: NostrFilter[] = [
      {
        kinds: [30402],
        limit: filterLimit,
      },
    ];

    const rawEvents = await manager.fetch(filters, {}, relays, timeoutMs);
    const dedupedEvents = dedupeListings(rawEvents);
    const parsedProducts = dedupedEvents
      .map((event) => parseTags(event))
      .filter((product): product is ProductData => product !== undefined)
      .slice(0, limit);

    return {
      relays,
      rawEventCount: rawEvents.length,
      dedupedEventCount: dedupedEvents.length,
      parsedProducts,
      dedupedEvents,
    };
  } finally {
    await manager.close();
  }
}
