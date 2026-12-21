// Warns when a PR is too large: many changed code lines, or touches many features at once. Warns only, does not block.
//   node scripts/check-pr-size.mjs <base-branch>      e.g. node scripts/check-pr-size.mjs origin/staging
// Why: large PRs are where bugs slip through most, for both the writing agent and the reviewer; split by slice (spec skill).
// Thresholds: stack.json → prSize ({ "lines": 400, "features": 3 }). Excludes dependency lock files, docs (.md) and
// generated folders (stack.json → ignoreSegments).
import { execFileSync } from "node:child_process";
import { featureOf, readStack, ROOT } from "./lib/stack.mjs";

const LOCK_FILES = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|bun\.lockb?)$/;

/** @returns {{ file: string, lines: number }[] | undefined} undefined when it cannot compare with the base branch. */
function changedFiles(base) {
  let output;
  try {
    output = execFileSync("git", ["diff", "--numstat", `${base}...HEAD`], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return undefined;
  }
  return output
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [added, deleted, file] = line.split("\t");
      // Binary file: numstat writes "-".
      return { file, lines: (Number(added) || 0) + (Number(deleted) || 0) };
    });
}

function main() {
  const base = process.argv[2];
  if (!base) {
    console.error("Usage: node scripts/check-pr-size.mjs <base-branch>");
    process.exit(1);
  }
  const changed = changedFiles(base);
  if (!changed) {
    // Only a warning: if it cannot compare (base branch not fetched, shallow history), report and move on; do not fail CI.
    console.log(`! PR size: cannot compare with ${base}, skipping.`);
    return;
  }
  const stack = readStack();
  const maxLines = stack?.prSize?.lines ?? 400;
  const maxFeatures = stack?.prSize?.features ?? 3;
  const ignored = stack?.ignoreSegments ?? [];
  const counted = changed.filter(
    ({ file }) =>
      !LOCK_FILES.test(file) && !file.endsWith(".md") && !file.split("/").some((part) => ignored.includes(part)),
  );
  const lines = counted.reduce((sum, item) => sum + item.lines, 0);
  const features = [...new Set(counted.map(({ file }) => featureOf(file)).filter(Boolean))];

  const warnings = [];
  if (lines > maxLines) warnings.push(`${lines} code lines changed (threshold ${maxLines})`);
  if (features.length > maxFeatures)
    warnings.push(`touches ${features.length} features (threshold ${maxFeatures}): ${features.join(", ")}`);
  if (!warnings.length) {
    console.log(`✓ PR size: ${lines} code lines, ${features.length} features.`);
    return;
  }
  const message = `Large PR: ${warnings.join("; ")}. Split by slice or by feature so it can be reviewed carefully (docs/11 section 2).`;
  // On GitHub Actions: shows as a warning on the PR page.
  console.log(process.env.GITHUB_ACTIONS ? `::warning title=Large PR::${message}` : `! ${message}`);
}

main();
