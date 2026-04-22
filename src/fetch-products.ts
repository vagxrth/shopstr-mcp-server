import { fetchProducts } from "./shopstr/listing-fetch";

type CliOptions = {
  relays: string[];
  limit: number;
  timeoutMs: number;
  jsonOnly: boolean;
};

function parseArgs(argv: string[]): CliOptions {
  const relays: string[] = [];
  let limit = 25;
  let timeoutMs = 30000;
  let jsonOnly = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case "--relay":
        if (!argv[i + 1]) throw new Error("--relay requires a value");
        relays.push(argv[i + 1]!);
        i += 1;
        break;
      case "--limit":
        if (!argv[i + 1]) throw new Error("--limit requires a value");
        limit = Number(argv[i + 1]);
        if (!Number.isInteger(limit) || limit <= 0) {
          throw new Error("--limit must be a positive integer");
        }
        i += 1;
        break;
      case "--timeout":
        if (!argv[i + 1]) throw new Error("--timeout requires a value");
        timeoutMs = Number(argv[i + 1]);
        if (!Number.isInteger(timeoutMs) || timeoutMs <= 0) {
          throw new Error("--timeout must be a positive integer");
        }
        i += 1;
        break;
      case "--json":
        jsonOnly = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return {
    relays,
    limit,
    timeoutMs,
    jsonOnly,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = await fetchProducts({
    relays: options.relays,
    limit: options.limit,
    timeoutMs: options.timeoutMs,
  });

  if (!options.jsonOnly) {
    console.error(
      `Fetched ${result.rawEventCount} raw events from ${result.relays.join(", ")}`
    );
    console.error(
      `After dedupe: ${result.dedupedEventCount} listings; after parse + limit: ${result.parsedProducts.length} products`
    );
  }

  console.log(JSON.stringify(result.parsedProducts, null, 2));
}

main().catch((error) => {
  console.error("Failed to fetch products:", error);
  process.exitCode = 1;
});
