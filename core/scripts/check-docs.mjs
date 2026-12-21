// Code ↔ docs traceability (docs/14): rule, requirement and decision codes cited in code must exist in the registers;
// every active business rule must have a test containing its code.
//   node scripts/check-docs.mjs
// Recognized codes: BR-<3+ digits> (docs/14), REQ-<3+ digits> (docs/10), ADR-<4 digits> (file docs/decisions/<n>-*.md).
// Scans code files only (skips docs/ and *.md: docs contain example codes). Tests are recognized via stack.json → tests.
// Feature map (docs/15 section 2): every `features/<x>/` folder has a README.md and a row in the feature table of
// docs/design/README.md, so an agent reading the map knows where to edit instead of searching the whole repo.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { featureOf, listProjectFiles, readStack, ROOT } from "./lib/stack.mjs";

const RULES_FILE = "docs/14-business-rules.md";
const REQUESTS_FILE = "docs/10-requirements-log.md";
const DECISIONS_DIR = "docs/decisions";
const ACTIVE_STATUS = "active";
const REFERENCE = /\b(BR-\d{3,}|REQ-\d{3,}|ADR-\d{4})\b/g;
const SKIPPED = (file) => file.startsWith("docs/") || file.endsWith(".md");
const FEATURE_MAP = "docs/design/README.md";

const readText = (file) => {
  const full = path.join(ROOT, file);
  return existsSync(full) ? readFileSync(full, "utf8") : "";
};

/** Feature map errors: feature folder missing README.md or missing from the table in docs/design/README.md. */
function featureMapErrors(files) {
  const features = [...new Set(files.map(featureOf).filter(Boolean))];
  const map = readText(FEATURE_MAP);
  return features.flatMap((feature) => [
    ...(files.includes(`${feature}/README.md`)
      ? []
      : [`${feature}/: missing README.md (description, applicable BRs, diagram; docs/15)`]),
    ...(!map || map.includes(feature) ? [] : [`${FEATURE_MAP}: feature table has no row for \`${feature}\``]),
  ]);
}

/** Reads a code file; binary files (containing a 0 byte) return empty. */
function readCode(file) {
  const buffer = readFileSync(path.join(ROOT, file));
  return buffer.includes(0) ? "" : buffer.toString("utf8");
}

/** Markdown table rows starting with a code: returns Map code → last cell (status). */
function tableIds(text, prefix) {
  const rows = text.split("\n").filter((line) => line.startsWith(`| ${prefix}-`));
  return new Map(
    rows.map((line) => {
      const cells = line
        .split("|")
        .map((cell) => cell.trim())
        .filter(Boolean);
      return [cells[0], cells.at(-1) ?? ""];
    }),
  );
}

function decisionIds() {
  const dir = path.join(ROOT, DECISIONS_DIR);
  if (!existsSync(dir)) return new Set();
  return new Set(readdirSync(dir).flatMap((name) => (/^\d{4}-/.test(name) ? [`ADR-${name.slice(0, 4)}`] : [])));
}

function isTestFile({ file, text, tests }) {
  if (tests?.files && new RegExp(tests.files).test(file)) return true;
  return Boolean(tests?.markers) && new RegExp(tests.markers).test(text);
}

function main() {
  const rules = tableIds(readText(RULES_FILE), "BR");
  const known = new Set([...rules.keys(), ...tableIds(readText(REQUESTS_FILE), "REQ").keys(), ...decisionIds()]);
  const stack = readStack();
  // Team mode (docs/17): REQ codes are GitHub issue numbers, not in docs/10; offline we can only check the format.
  const isKnown = (id) => known.has(id) || (Boolean(stack?.team) && id.startsWith("REQ-"));
  const tests = stack?.tests;
  const files = listProjectFiles();
  const errors = featureMapErrors(files);
  const testedRules = new Set();

  for (const file of files.filter((item) => !SKIPPED(item))) {
    const text = readCode(file);
    const testFile = isTestFile({ file, text, tests });
    text.split("\n").forEach((line, index) => {
      for (const [id] of line.matchAll(REFERENCE)) {
        if (!isKnown(id))
          errors.push(`${file}:${index + 1}: ${id} not found in registers (docs/14, docs/10, docs/decisions)`);
        if (testFile) testedRules.add(id);
      }
    });
  }
  for (const [id, status] of rules) {
    if (status.startsWith(ACTIVE_STATUS) && !testedRules.has(id))
      errors.push(`${RULES_FILE}: ${id} is active but no test contains this code (test name or comment)`);
  }

  if (errors.length) {
    console.error(`✗ Code ↔ docs traceability: ${errors.length} errors\n  ${errors.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`✓ Code ↔ docs traceability: ${rules.size} BR rules, all codes cited in code exist in the registers.`);
}

main();
