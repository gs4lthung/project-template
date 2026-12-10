// Giữ phiên bản trong khung của các stack luôn mới. Dependabot không làm được việc này: nó chỉ quét
// .github/workflows ở gốc repo (không quét stacks/*/files/.github), và Cargo.toml của khung có token {{SLUG}}.
//
//   node tools/update-versions.mjs           nâng action (SHA + chú thích) và gói npm lên bản mới nhất CÙNG MAJOR
//   node tools/update-versions.mjs --check   chỉ liệt kê, thoát mã 1 nếu có gì cũ (CI hằng tuần)
//
// Bản major mới chỉ được liệt kê để xem tay (có thể phá vỡ). Sau khi nâng: chạy node tools/test-stack.mjs <stack>.
// Cần gh (GitHub CLI) đã đăng nhập, hoặc GH_TOKEN trong CI, và npm.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CHECK_ONLY = process.argv.includes("--check");
const SKIPPED_DIRS = new Set([".git", "node_modules", "target", ".next"]);
/** `uses: owner/repo@<sha40> # <tham chiếu>`: tham chiếu là thẻ phiên bản (v1.2.3) hoặc nhánh (stable). */
const PINNED_ACTION = /uses: ([\w.-]+\/[\w.-]+)@([0-9a-f]{40}) # (\S+)/g;
/** Phiên bản npm có thể nâng: "1.2.3", "^1.2.3", "~1.2.3". Bỏ qua "workspace:*", "latest", dải phức tạp. */
const NPM_RANGE = /^([~^]?)(\d+)\.(\d+)\.(\d+)$/;
const DEPENDENCY_SECTIONS = ["dependencies", "devDependencies"];

const gh = (endpoint) => JSON.parse(execFileSync("gh", ["api", endpoint], { encoding: "utf8" }));
const STABLE_VERSION = /^\d+\.\d+\.\d+$/;

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (SKIPPED_DIRS.has(name)) return [];
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

const majorOf = (version) => Number(version.replace(/^v/, "").split(".")[0]);
const isVersionTag = (ref) => /^v?\d+(\.\d+)*$/.test(ref);

/** Thẻ mới nhất cùng major với `current` và thẻ mới nhất nói chung, theo danh sách release của repo. */
function latestTags(repo, current) {
  const tags = gh(`repos/${repo}/releases?per_page=50`)
    .filter((release) => !release.prerelease && !release.draft && isVersionTag(release.tag_name))
    .map((release) => release.tag_name);
  return { sameMajor: tags.find((tag) => majorOf(tag) === majorOf(current)) ?? current, newest: tags[0] ?? current };
}

/** Cache theo repo@ref: cùng một action xuất hiện ở nhiều workflow. */
const actionCache = new Map();
function resolveAction(repo, ref) {
  const key = `${repo}@${ref}`;
  if (!actionCache.has(key)) {
    const { sameMajor, newest } = isVersionTag(ref) ? latestTags(repo, ref) : { sameMajor: ref, newest: ref };
    const sha = gh(`repos/${repo}/commits/${sameMajor}`).sha;
    actionCache.set(key, { ref: sameMajor, sha, newest });
  }
  return actionCache.get(key);
}

function updateWorkflow(file, report) {
  const text = readFileSync(file, "utf8");
  const updated = text.replace(PINNED_ACTION, (line, repo, sha, ref) => {
    const latest = resolveAction(repo, ref);
    if (latest.newest !== latest.ref) report.major.push(`${repo}: ${latest.ref} → ${latest.newest} (major mới)`);
    if (latest.sha === sha) return line;
    report.updates.push(`${path.relative(ROOT, file)}: ${repo} ${ref} → ${latest.ref}`);
    return `uses: ${repo}@${latest.sha} # ${latest.ref}`;
  });
  if (!CHECK_ONLY && updated !== text) writeFileSync(file, updated);
}

/** Tài liệu gói từ npm registry (đọc qua HTTP: không phụ thuộc npm CLI hay shell của Windows). */
const packageCache = new Map();
async function fetchPackage(name) {
  if (!packageCache.has(name)) {
    const response = await fetch(`https://registry.npmjs.org/${name.replace("/", "%2F")}`);
    if (!response.ok) throw new Error(`npm registry ${response.status} cho ${name}`);
    packageCache.set(name, await response.json());
  }
  return packageCache.get(name);
}

const compareVersions = (a, b) => {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};

/**
 * Bản mới nhất được phép nâng tới: "~x.y.z" chỉ nâng bản vá (ghim cố ý, ví dụ TypeScript theo typescript-eslint),
 * "^x.y.z" và bản ghim cứng "x.y.z" nâng trong cùng major. Giữ nguyên tiền tố.
 */
async function resolveNpm(name, range) {
  const [, prefix, major, minor] = NPM_RANGE.exec(range) ?? [];
  const document = await fetchPackage(name);
  const allowed = Object.keys(document.versions)
    .filter((version) => STABLE_VERSION.test(version))
    .filter((version) => {
      const [vMajor, vMinor] = version.split(".");
      return vMajor === major && (prefix !== "~" || vMinor === minor);
    })
    .sort(compareVersions);
  return { wanted: `${prefix}${allowed.at(-1) ?? range.replace(/^[~^]/, "")}`, newest: document["dist-tags"].latest };
}

/** Nâng mọi mục dependencies/devDependencies trong một object (package.json hoặc packageJson của stack.json). */
async function updateDependencies(holder, label, report) {
  for (const section of DEPENDENCY_SECTIONS) {
    for (const [name, range] of Object.entries(holder[section] ?? {})) {
      if (!NPM_RANGE.test(range)) continue;
      const { wanted, newest } = await resolveNpm(name, range);
      if (majorOf(newest) > majorOf(range.replace(/^[~^]/, ""))) {
        report.major.push(`${label}: ${name} ${range} → ${newest} (major mới)`);
      }
      if (wanted === range) continue;
      report.updates.push(`${label}: ${name} ${range} → ${wanted}`);
      holder[section][name] = wanted;
    }
  }
}

async function updateJson(file, report) {
  const data = JSON.parse(readFileSync(file, "utf8"));
  const label = path.relative(ROOT, file);
  const holders = path.basename(file) === "stack.json" ? [data.packageJson, data.packageJsonRequired] : [data];
  const before = report.updates.length;
  for (const holder of holders.filter(Boolean)) await updateDependencies(holder, label, report);
  if (!CHECK_ONLY && report.updates.length > before) writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
}

const report = { updates: [], major: [] };
for (const file of listFiles(ROOT)) {
  const relative = path.relative(ROOT, file).replaceAll("\\", "/");
  if (/\.ya?ml$/.test(file) && relative.includes(".github/workflows/")) updateWorkflow(file, report);
  else if (path.basename(file) === "package.json" || path.basename(file) === "stack.json")
    await updateJson(file, report);
}

const unique = (lines) => [...new Set(lines)];
console.log(
  report.updates.length
    ? `${CHECK_ONLY ? "Cũ" : "Đã nâng"} (cùng major):\n  ${report.updates.join("\n  ")}`
    : "✓ Mọi phiên bản trong cùng major đều mới nhất.",
);
if (report.major.length) console.log(`Có major mới (xem tay, có thể phá vỡ):\n  ${unique(report.major).join("\n  ")}`);
if (!CHECK_ONLY && report.updates.length)
  console.log("Tiếp theo: format, rồi node tools/test-stack.mjs <stack> cho mọi stack bị đổi.");
if (CHECK_ONLY && report.updates.length) process.exit(1);
