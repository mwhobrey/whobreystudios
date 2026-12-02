import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { SERVICE_CATALOG, SERVICE_PRICING_DISCLAIMER } from "./catalog";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../../..");
const repoRoot = path.resolve(webRoot, "..");

/** Official Zoho starting prices. Wording may be "from" or "starting at". */
const OFFICIAL_VECTORIZATION_PRICES = [
  /vectorization standard/i,
  /vectorization complex/i,
] as const;

function walk(dir: string, acc: string[]) {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "generated") continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, acc);
      continue;
    }
    if (!/\.(tsx?|md|json)$/.test(entry) || /\.test\.ts$/.test(entry)) continue;
    acc.push(full);
  }
  return acc;
}

function siteCopyFiles(): string[] {
  const files = walk(path.join(webRoot, "src"), []);
  walk(path.join(webRoot, "content"), files);
  for (const name of ["WS_Services_page_content.md", "WS_Services_page_disclaimer.md"]) {
    files.push(path.join(repoRoot, name));
  }
  return files;
}

type PriceHit = { file: string; line: number; text: string };

function dollarAmounts(text: string): string[] {
  return [...text.matchAll(/\$\s?(\d+(?:,\d{3})*)(?:\.\d{2})?/g)].map((match) =>
    match[1].replace(/,/g, ""),
  );
}

function vectorizationPriceHits(): PriceHit[] {
  const hits: PriceHit[] = [];
  for (const file of siteCopyFiles()) {
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      if (!/vectorization/i.test(line)) return;
      const window = lines.slice(index, Math.min(lines.length, index + 6)).join(" ");
      if (dollarAmounts(window).length === 0) return;
      hits.push({ file, line: index + 1, text: window.replace(/\s+/g, " ").trim() });
    });
  }
  return hits;
}

/** A priced mention must name Standard and/or Complex and use only $95 / $175 with from or starting at. */
function isOfficialVectorizationPrice(text: string): boolean {
  const amounts = dollarAmounts(text);
  if (amounts.length === 0) return false;
  const mentionsStandard = OFFICIAL_VECTORIZATION_PRICES[0].test(text);
  const mentionsComplex = OFFICIAL_VECTORIZATION_PRICES[1].test(text);
  if (!mentionsStandard && !mentionsComplex) return false;
  if (!/(?:from|starting at)\s+\$/i.test(text)) return false;
  const allowed = new Set<string>();
  if (mentionsStandard) allowed.add("95");
  if (mentionsComplex) allowed.add("175");
  return amounts.every((amount) => allowed.has(amount));
}

describe("services catalog", () => {
  it("keeps intake shortcuts on categories the picker still offers", () => {
    const offered = new Set(["digital", "3d-printing", "vinyl", "other"]);
    for (const service of SERVICE_CATALOG) {
      assert.equal(offered.has(service.intakeCategory), true, service.id);
      assert.equal(/photograph|aerial|drone/i.test(service.title), false, service.id);
    }
  });
});

describe("vectorization pricing", () => {
  it("accepts only the official Zoho starting prices", () => {
    assert.equal(isOfficialVectorizationPrice("Vectorization Standard from $95"), true);
    assert.equal(isOfficialVectorizationPrice("Vectorization Complex starting at $175"), true);
    assert.equal(
      isOfficialVectorizationPrice(
        "Vectorization Standard from $95. Vectorization Complex from $175",
      ),
      true,
    );
    assert.equal(isOfficialVectorizationPrice("Vectorization Standard from $50"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization Complex from $95"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization from $95"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization Standard $95"), false);
  });

  it("is not published in the services catalog, disclaimer, or other site copy", () => {
    const catalogCopy = [
      SERVICE_PRICING_DISCLAIMER,
      ...SERVICE_CATALOG.flatMap((service) => [
        service.title,
        service.startingAt,
        service.summary,
        service.details,
      ]),
    ].join("\n");
    assert.equal(/vectorization/i.test(catalogCopy), false);

    const hits = vectorizationPriceHits();
    const violations = hits.filter((hit) => !isOfficialVectorizationPrice(hit.text));
    assert.deepEqual(
      violations.map((hit) => `${path.relative(repoRoot, hit.file)}:${hit.line} ${hit.text}`),
      [],
    );
    assert.equal(
      hits.length,
      0,
      "Vectorization prices are not shown. If a price is added, use Vectorization Standard from $95 and Vectorization Complex from $175.",
    );
  });
});
