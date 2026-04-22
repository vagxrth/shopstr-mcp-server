import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { fetchProducts } from "./shopstr/listing-fetch";
import type { ProductData } from "./shopstr/product-parser";

type CliOptions = {
  relays: string[];
  limit: number;
  timeoutMs: number;
  jsonOnly: boolean;
};

type FieldStats = {
  name: string;
  present: number;
  total: number;
  percentage: number;
};

const FIELD_PRESENCE_CHECKS: Array<{
  name: string;
  isPresent: (product: ProductData) => boolean;
}> = [
  { name: "id", isPresent: (product) => Boolean(product.id) },
  { name: "pubkey", isPresent: (product) => Boolean(product.pubkey) },
  { name: "createdAt", isPresent: (product) => Number.isFinite(product.createdAt) },
  { name: "title", isPresent: (product) => Boolean(product.title) },
  { name: "summary", isPresent: (product) => Boolean(product.summary) },
  {
    name: "publishedAt",
    isPresent: (product) => Boolean(product.publishedAt),
  },
  { name: "images", isPresent: (product) => product.images.length > 0 },
  {
    name: "categories",
    isPresent: (product) => product.categories.length > 0,
  },
  { name: "location", isPresent: (product) => Boolean(product.location) },
  { name: "price", isPresent: (product) => Number.isFinite(product.price) },
  { name: "currency", isPresent: (product) => Boolean(product.currency) },
  {
    name: "shippingType",
    isPresent: (product) => Boolean(product.shippingType),
  },
  {
    name: "shippingCost",
    isPresent: (product) =>
      typeof product.shippingCost === "number" &&
      Number.isFinite(product.shippingCost),
  },
  { name: "totalCost", isPresent: (product) => Number.isFinite(product.totalCost) },
  { name: "d", isPresent: (product) => Boolean(product.d) },
  {
    name: "contentWarning",
    isPresent: (product) => product.contentWarning === true,
  },
  {
    name: "quantity",
    isPresent: (product) =>
      typeof product.quantity === "number" && Number.isFinite(product.quantity),
  },
  { name: "sizes", isPresent: (product) => Boolean(product.sizes?.length) },
  {
    name: "sizeQuantities",
    isPresent: (product) => Boolean(product.sizeQuantities?.size),
  },
  { name: "volumes", isPresent: (product) => Boolean(product.volumes?.length) },
  {
    name: "volumePrices",
    isPresent: (product) => Boolean(product.volumePrices?.size),
  },
  { name: "weights", isPresent: (product) => Boolean(product.weights?.length) },
  {
    name: "weightPrices",
    isPresent: (product) => Boolean(product.weightPrices?.size),
  },
  { name: "condition", isPresent: (product) => Boolean(product.condition) },
  { name: "status", isPresent: (product) => Boolean(product.status) },
  {
    name: "bulkPrices",
    isPresent: (product) => Boolean(product.bulkPrices?.size),
  },
  { name: "required", isPresent: (product) => Boolean(product.required) },
  {
    name: "restrictions",
    isPresent: (product) => Boolean(product.restrictions),
  },
  {
    name: "pickupLocations",
    isPresent: (product) => Boolean(product.pickupLocations?.length),
  },
  {
    name: "expiration",
    isPresent: (product) =>
      typeof product.expiration === "number" &&
      Number.isFinite(product.expiration),
  },
];

function parseArgs(argv: string[]): CliOptions {
  const relays: string[] = [];
  let limit = 100;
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

function collectFieldStats(products: ProductData[]): FieldStats[] {
  return FIELD_PRESENCE_CHECKS.map(({ name, isPresent }) => {
    const present = products.filter(isPresent).length;
    return {
      name,
      present,
      total: products.length,
      percentage: products.length === 0 ? 0 : (present / products.length) * 100,
    };
  });
}

function groupFields(stats: FieldStats[]) {
  return {
    consistentlyPopulated: stats.filter((field) => field.percentage >= 90),
    mixedPopulation: stats.filter(
      (field) => field.percentage >= 20 && field.percentage < 90
    ),
    oftenAbsentOrSpecialized: stats.filter((field) => field.percentage < 20),
  };
}

function renderMarkdown(
  relays: string[],
  rawEventCount: number,
  dedupedEventCount: number,
  parsedCount: number,
  stats: FieldStats[],
  generatedAtIso: string
) {
  const groups = groupFields(stats);
  const renderFieldList = (fields: FieldStats[]) =>
    fields
      .map(
        (field) =>
          `- \`${field.name}\`: ${field.present}/${field.total} (${field.percentage.toFixed(1)}%)`
      )
      .join("\n");

  return `# Shopstr ProductData Field Observations

- Observation date: ${generatedAtIso}
- Relays: ${relays.join(", ")}
- Raw event count: ${rawEventCount}
- Deduped listing count: ${dedupedEventCount}
- Parsed listing count: ${parsedCount}

## Consistently populated

${renderFieldList(groups.consistentlyPopulated)}

## Mixed/common but not universal

${renderFieldList(groups.mixedPopulation)}

## Often absent or specialized

${renderFieldList(groups.oftenAbsentOrSpecialized)}
`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const result = await fetchProducts({
    relays: options.relays,
    limit: options.limit,
    timeoutMs: options.timeoutMs,
  });

  const stats = collectFieldStats(result.parsedProducts);
  const generatedAtIso = new Date().toISOString();
  const payload = {
    generatedAt: generatedAtIso,
    relays: result.relays,
    rawEventCount: result.rawEventCount,
    dedupedEventCount: result.dedupedEventCount,
    parsedCount: result.parsedProducts.length,
    stats,
    grouped: groupFields(stats),
  };

  const markdown = renderMarkdown(
    result.relays,
    result.rawEventCount,
    result.dedupedEventCount,
    result.parsedProducts.length,
    stats,
    generatedAtIso
  );

  const docsDir = path.resolve(process.cwd(), "docs");
  const artifactsDir = path.resolve(process.cwd(), "artifacts");
  await mkdir(docsDir, { recursive: true });
  await mkdir(artifactsDir, { recursive: true });
  await writeFile(path.join(docsDir, "field-observations.md"), markdown);
  await writeFile(
    path.join(artifactsDir, "field-population-summary.json"),
    JSON.stringify(payload, null, 2)
  );

  if (options.jsonOnly) {
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  console.log(markdown);
}

main().catch((error) => {
  console.error("Failed to analyze field population:", error);
  process.exitCode = 1;
});
