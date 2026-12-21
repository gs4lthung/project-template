// Boundaries between features (docs/06 "Split by feature"): a file in `features/<a>/` may only import the public API
// of `features/<b>/`, not its internal files.
//   node scripts/check-boundaries.mjs
// Why: in a large project, agents (and people) only read part of the code. Importing straight into another feature's
// internals creates hidden dependencies: a change here breaks something there and nobody sees it. A note in AGENTS.md
// is not enough, so the machine blocks it.
// Public API: files directly in the feature folder whose names are in stack.json → boundaries.public (default
// ["index"]), or importing the folder itself (meaning index). To use anything else, export it through the public API, or
// move it to a shared place (lib/, components/, packages/). Scans imports of JS/TS files (relative and aliases like
// `@/features/...`).
// Rust does not need this script: declare `mod` private in features/<x>/mod.rs and `pub use` only the public API; the
// compiler enforces it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { featureOf, listProjectFiles, readStack, ROOT } from "./lib/stack.mjs";

const CODE_FILE = /\.(m|c)?(j|t)sx?$/;
const IMPORT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g;
const EXTENSION = /\.(m|c)?(j|t)sx?$/;

/** Path (from the repo root) the import points to; undefined for an external package without `features/`. */
function importTarget(file, spec) {
  if (spec.startsWith(".")) return path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
  const index = spec.indexOf("features/");
  if (index === -1) return undefined;
  // Alias (`@/features/x`, `~/features/x`): assume the same root as the importing file's features folder.
  const ownRoot = file.slice(0, file.indexOf("features/"));
  return ownRoot + spec.slice(index);
}

function violation({ file, spec, publicNames }) {
  const own = featureOf(file);
  const target = importTarget(file, spec);
  if (!own || !target) return undefined;
  const targetFeature = featureOf(`${target}/`);
  if (!targetFeature || targetFeature === own) return undefined;
  const inner = target.slice(targetFeature.length + 1).replace(EXTENSION, "");
  if (inner === "" || publicNames.includes(inner)) return undefined;
  return `import "${spec}" into the internals of ${targetFeature} (public: ${publicNames.join(", ")})`;
}

function main() {
  const publicNames = readStack()?.boundaries?.public ?? ["index"];
  const errors = [];
  for (const file of listProjectFiles()) {
    if (!CODE_FILE.test(file) || !featureOf(file)) continue;
    const lines = readFileSync(path.join(ROOT, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      for (const [, spec] of line.matchAll(IMPORT)) {
        const problem = violation({ file, spec, publicNames });
        if (problem) errors.push(`${file}:${index + 1}: ${problem}`);
      }
    });
  }
  if (errors.length) {
    console.error(
      `✗ Feature boundaries: ${errors.length} errors. Export what you need through the other feature's public API, or move it to a shared place (docs/06).\n  ${errors.join("\n  ")}`,
    );
    process.exit(1);
  }
  console.log("✓ Feature boundaries: no imports into another feature's internals.");
}

main();
