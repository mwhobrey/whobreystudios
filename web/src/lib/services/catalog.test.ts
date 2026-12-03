import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { SERVICE_CATALOG, SERVICE_PRICING_DISCLAIMER } from "./catalog";

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, "../../..");
const repoRoot = path.resolve(webRoot, "..");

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
  if (amounts.length === 0 || !/vectorization/i.test(text)) return false;
  const mentionsStandard = /standard/i.test(text);
  const mentionsComplex = /complex/i.test(text);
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
    assert.equal(
      isOfficialVectorizationPrice(
        "Projects starting at $95 (Standard) / Projects starting at $175 (Complex)",
      ),
      false,
    );
    assert.equal(isOfficialVectorizationPrice("Vectorization Standard from $50"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization Complex from $95"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization from $95"), false);
    assert.equal(isOfficialVectorizationPrice("Vectorization Standard $95"), false);
  });

  it("publishes Standard at $95 and Complex at $175 on the digital Vectorization service", () => {
    const vectorization = SERVICE_CATALOG.find((service) => service.id === "vectorization");
    assert.ok(vectorization);
    assert.equal(vectorization.title, "Vectorization");
    assert.equal(vectorization.intakeCategory, "digital");
    assert.equal(
      vectorization.startingAt,
      "Projects starting at $95 (Standard) / Projects starting at $175 (Complex)",
    );
    assert.deepEqual(dollarAmounts(vectorization.startingAt), ["95", "175"]);
    assert.equal(/\$\d+\.\d+/.test(vectorization.startingAt), false);

    const otherPrices = Object.fromEntries(
      SERVICE_CATALOG.filter((service) => service.id !== "vectorization").map((service) => [
        service.id,
        service.startingAt,
      ]),
    );
    assert.deepEqual(otherPrices, {
      "logo-brand-systems": "Projects starting at $450",
      "digital-media": "Projects starting at $65",
      "app-icons": "Projects starting at $350",
      "vinyl-decals": "Minimum physical order: $15",
      "3d-printing": "Projects starting at $20",
    });

    const catalogCopy = [
      SERVICE_PRICING_DISCLAIMER,
      ...SERVICE_CATALOG.flatMap((service) => [service.summary, service.details]),
    ].join("\n");
    // Vinyl decals quote an AI Artwork Conversion fee in the card body. Every other
    // catalog summary, detail, and disclaimer stays free of dollar amounts.
    const copyWithoutQuotedAiFee = catalogCopy.replace(
      "AI Artwork Conversion is Simple $35, Standard $75, or Complex $150+, quoted before work begins.",
      "",
    );
    assert.equal(/\$\d/.test(copyWithoutQuotedAiFee), false);

    const hits = vectorizationPriceHits();
    const violations = hits.filter((hit) => !isOfficialVectorizationPrice(hit.text));
    assert.deepEqual(
      violations.map((hit) => `${path.relative(repoRoot, hit.file)}:${hit.line} ${hit.text}`),
      [],
    );
    assert.ok(hits.length >= 1);
  });
});
