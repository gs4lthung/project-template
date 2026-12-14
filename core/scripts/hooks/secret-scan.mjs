// Quét secret trong phần sắp commit (git pre-commit), để secret bị chặn trên máy thay vì chỉ bị CI phát hiện sau khi đã
// lên remote (lúc đó phải thay khóa, docs/13 mục 11). Agent cũng commit qua hook này (deny `--no-verify` trong
// .claude/settings.json). Lý do: đã có agent tự commit khóa lên repo công khai (vụ Together AI, 11/2026).
// Hai lớp:
// 1. Luôn chạy: mẫu khóa có độ tin cậy cao + chặn file env/khóa riêng. Không cần cài gì.
// 2. Có gitleaks trong PATH thì chạy thêm `gitleaks git --pre-commit --staged` (cùng bộ luật với CI).
// Dương tính giả: thêm `gitleaks:allow` vào cuối dòng đó (cả hai lớp đều bỏ qua dòng có chú thích này).
import { spawnSync } from "node:child_process";
import { ROOT } from "../lib/stack.mjs";

const SECRET_PATTERNS = [
  {
    name: "khóa riêng (private key)",
    regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/,
  },
  { name: "AWS access key", regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub token", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/ },
  { name: "Slack token", regex: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Stripe live key", regex: /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/ },
  { name: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "khóa API Anthropic/OpenAI", regex: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{40,}/ },
];
// File không bao giờ được commit, kể cả khi .gitignore bị sửa hoặc bị `git add -f`.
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
    .map((file) => `${file}: file env hoặc khóa riêng không được commit (đưa vào .gitignore, dùng file .example)`);
}

function findSecretLines() {
  const findings = [];
  let file = "";
  for (const line of git(["diff", "--cached", "-U0", "--diff-filter=ACMR", "--no-color"]).split("\n")) {
    if (line.startsWith("+++ ")) file = line.slice(line.startsWith("+++ b/") ? 6 : 4);
    if (!line.startsWith("+") || line.startsWith("+++") || line.includes(ALLOW_MARKER)) continue;
    const hit = SECRET_PATTERNS.find((pattern) => pattern.regex.test(line));
    if (hit) findings.push(`${file}: có vẻ chứa ${hit.name}`);
  }
  return findings;
}

/** @returns {number | undefined} mã thoát của gitleaks, undefined khi máy chưa cài. */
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
    "✗ Commit bị chặn vì có thể chứa secret. Gỡ secret khỏi file (đưa vào nơi lưu secret, docs/13 mục 8), " +
      "`git add` lại rồi commit. Dương tính giả: thêm `gitleaks:allow` vào cuối dòng.",
  );
  return false;
}
