import {
  SimplePool,
  verifyEvent,
  type Event as NostrToolsEvent,
  type Filter as NostrToolsFilter,
} from "nostr-tools";
import type { SubCloser, SubscribeManyParams } from "nostr-tools/abstract-pool";

import { newPromiseWithTimeout } from "./timeout";

export type NostrRelay = {
  url: string;
  disconnect: () => Promise<void>;
  connect: () => Promise<void>;
  activeSubs: Array<NostrSub>;
  sleeping: boolean;
  lastActive: number;
};

export type NostrSub = {
  _sub: SubCloser;
  close: () => Promise<void>;
};

export type NostrFilter = NostrToolsFilter;
export type NostrEvent = NostrToolsEvent;

export type NostrManagerParams = {
  connectionTimeout?: number;
  keepAliveTime?: number;
  gcInterval?: number;
  readable?: boolean;
  fetchTimeout?: number;
};

export class NostrManager {
  private readonly pool: SimplePool;
  private readonly params: Required<NostrManagerParams>;
  private readonly relays: Array<NostrRelay> = [];
  private gcTimeout: NodeJS.Timeout | undefined;

  constructor(relays: Array<string> = [], params: NostrManagerParams = {}) {
    this.pool = new SimplePool();
    this.params = {
      keepAliveTime: params.keepAliveTime ?? 1000 * 60 * 5,
      gcInterval: params.gcInterval ?? 1000 * 60 * 5,
      connectionTimeout: params.connectionTimeout ?? 30000,
      readable: params.readable ?? true,
      fetchTimeout: params.fetchTimeout ?? 30000,
    };

    for (const relay of relays) {
      this.addRelay(relay, { connectionTimeout: this.params.connectionTimeout });
    }

    void this.gc();
  }

  private async wakeRelays(relays: NostrRelay[]) {
    await Promise.allSettled(
      relays.map(async (relay) => {
        if (relay.sleeping) {
          await relay.connect();
          relay.sleeping = false;
        }

        relay.lastActive = Date.now();
      })
    );
  }

  private async gc() {
    try {
      for (const relay of this.relays) {
        if (
          !relay.sleeping &&
          relay.activeSubs.length === 0 &&
          Date.now() - relay.lastActive > this.params.keepAliveTime
        ) {
          try {
            await relay.disconnect();
          } catch (error) {
            console.error(`Failed to disconnect relay ${relay.url}:`, error);
          }
          relay.sleeping = true;
        }
      }
    } catch (error) {
      console.error("NostrManager garbage-collection failed:", error);
    }

    this.gcTimeout = setTimeout(() => {
      void this.gc();
    }, this.params.gcInterval);
  }

  public addRelay(
    relayUrl: string,
    params?: {
      connectionTimeout?: number;
    }
  ): void {
    if (this.relays.find((relay) => relay.url === relayUrl)) {
      return;
    }

    const ensuredRelay = this.pool.ensureRelay(relayUrl, params);
    const relay: NostrRelay = {
      url: relayUrl,
      connect: async () => {
        this.pool.ensureRelay(relayUrl, params);
        await (await ensuredRelay).connect();
      },
      disconnect: async () => {
        (await ensuredRelay).close();
      },
      activeSubs: [],
      sleeping: true,
      lastActive: Date.now(),
    };

    this.relays.push(relay);
  }

  public async subscribe(
    filters: NostrFilter[],
    params: SubscribeManyParams = {},
    relayUrls?: string[]
  ): Promise<NostrSub> {
    if (!this.params.readable) {
      throw new Error("NostrManager is not readable");
    }

    if (relayUrls) {
      for (const relayUrl of relayUrls) {
        this.addRelay(relayUrl, {
          connectionTimeout: this.params.connectionTimeout,
        });
      }
    }

    const relays = relayUrls
      ? this.relays.filter((relay) => relayUrls.includes(relay.url))
      : this.relays;

    if (params.onevent) {
      const originalOnEvent = params.onevent;
      params.onevent = (event: NostrEvent) => {
        if (verifyEvent(event)) {
          originalOnEvent(event);
        }
      };
    }

    await this.wakeRelays(relays);

    const requests = relays.flatMap((relay) =>
      filters.map((filter) => ({ url: relay.url, filter }))
    );

    const sub: NostrSub = {
      _sub: this.pool.subscribeMap(requests, params),
      close: async () => {
        sub._sub.close();
        for (const relay of relays) {
          const subIndex = relay.activeSubs.indexOf(sub);
          if (subIndex !== -1) {
            relay.activeSubs.splice(subIndex, 1);
          }
        }
      },
    };

    for (const relay of relays) {
      relay.activeSubs.push(sub);
    }

    return sub;
  }

  public async fetch(
    filters: NostrFilter[],
    params: SubscribeManyParams = {},
    relayUrls?: string[],
    timeout: number = this.params.fetchTimeout
  ): Promise<NostrEvent[]> {
    return await newPromiseWithTimeout<NostrEvent[]>(async (resolve, reject) => {
      const fetchedEvents: NostrEvent[] = [];
      const originalOnEvent = params.onevent;
      const originalOnEose = params.oneose;
      let sub: NostrSub | undefined;
      let settled = false;

      const finish = (events: NostrEvent[]) => {
        if (settled) return;
        settled = true;
        resolve(events);
      };

      try {
        params.onevent = (event: NostrEvent) => {
          fetchedEvents.push(event);
          originalOnEvent?.(event);
        };

        params.oneose = () => {
          void sub?.close();
          finish(fetchedEvents);
          originalOnEose?.();
        };

        sub = await this.subscribe(filters, params, relayUrls);
      } catch (error) {
        if (!settled) {
          settled = true;
          reject(
            error instanceof Error ? error : new Error(String(error))
          );
        }
      }
    }, { timeout });
  }

  public async close(): Promise<void> {
    if (this.gcTimeout) {
      clearTimeout(this.gcTimeout);
    }

    const relays = [...this.relays];
    this.relays.length = 0;

    const bestEffort = async (task: Promise<unknown>, timeoutMs = 250) => {
      await Promise.race([
        task.catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, timeoutMs)),
      ]);
    };

    await Promise.allSettled(
      relays.flatMap((relay) => [
        ...relay.activeSubs.map((sub) => bestEffort(sub.close())),
        bestEffort(relay.disconnect()),
      ])
    );
  }
}
