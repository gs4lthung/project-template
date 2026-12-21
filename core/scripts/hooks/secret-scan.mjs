// Scans staged changes for secrets (git pre-commit), so secrets are blocked locally instead of only being caught by CI
// after they reach the remote (by then the key must be rotated, docs/13 section 11). Agents also commit through this
// hook (`--no-verify` is denied in .claude/settings.json). Why: an agent has committed a key to a public repo on its
// own (the Together AI incident, 11/2026).
// Two layers:
// 1. Always runs: high-confidence key patterns + blocks env/private key files. Nothing to install.
// 2. If gitleaks is on PATH, also runs `gitleaks git --pre-commit --staged` (same rules as CI).
// False positive: add `gitleaks:allow` at the end of that line (both layers skip lines with this marker).
import { spawnSync } from "node:child_process";
import { ROOT } from "../lib/stack.mjs";

const SECRET_PATTERNS = [
  {
    name: "private key",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/,
  },
  { name: "AWS access key", regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub token", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { name: "Slack token", regex: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Stripe live key", regex: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { name: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Anthropic/OpenAI API key", regex: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{40,}/ },
];
// Files that must never be committed, even if .gitignore is edited or `git add -f` is used.
const FORBIDDEN_FILES =
  /(?:^|\/)(?:\.env(?:\.[^/]+)?|\.dev\.vars(?:\.[^/]+)?|[^/]+\.pem|[^/]+\.p12|id_(?:rsa|ed25519|ecdsa))$/;
const ALLOWED_TEMPLATE_FILES = /\.(?:example|sample|template)$/;
const ALLOW_MARKER = "gitleaks:allow";

function git(args) {
  return spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).stdout ?? "";
}

function findForbiddenFiles() {
  return git(["diff", "--cached", "--name-only", "--diff-filter=ACR"])
    .split("\n")
    .filter((file) => file && FORBIDDEN_FILES.test(file) && !ALLOWED_TEMPLATE_FILES.test(file))
    .map((file) => `${file}: env or private key files must not be committed (add to .gitignore, use a .example file)`);
}

function findSecretLines() {
  const findings = [];
  let file = "";
  for (const line of git(["diff", "--cached", "-U0", "--diff-filter=ACMR", "--no-color"]).split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(line.startsWith("+++ b/") ? 6 : 4);
    if (!line.startsWith("+") || line.startsWith("+++") || line.includes(ALLOW_MARKER)) continue;
    const hit = SECRET_PATTERNS.find((pattern) => pattern.regex.test(line));
    if (hit) findings.push(`${file}: appears to contain a ${hit.name}`);
  }
  return findings;
}

/** @returns {number | undefined} gitleaks exit code, undefined when it is not installed. */
function runGitleaks() {
  const result = spawnSync("gitleaks", ["git", "--pre-commit", "--staged", "--redact", "--no-banner", "."], {
    cwd: ROOT,
    stdio: "inherit",
  });
  return result.error ? undefined : (result.status ?? 1);
}

export function scanStagedSecrets() {
  const findings = [...findForbiddenFiles(), ...findSecretLines()];
  const gitleaksStatus = runGitleaks();
  if (findings.length === 0 && (gitleaksStatus === undefined || gitleaksStatus === 0)) return true;
  if (findings.length) console.error(findings.map((finding) => `✗ ${finding}`).join("\n"));
  console.error(
    "✗ Commit blocked because it may contain a secret. Remove the secret from the file (move it to a secret store, docs/13 section 8), " +
      "`git add` again and commit. False positive: add `gitleaks:allow` at the end of the line.",
  );
  return false;
}
