// Bật bảo vệ main và staging phía GitHub (ruleset), lớp chặn mà hook pre-push ở máy không thay được: hook có thể bị bỏ
// qua (máy chưa cài, agent chạy trên cloud, `--no-verify`), ruleset thì không (docs/11 mục 6).
//   node scripts/protect-branches.mjs              tạo hoặc cập nhật ruleset "protect-main-staging"
//   node scripts/protect-branches.mjs --checks "check,traceability"   bắt buộc thêm các job CI này xanh trước khi gộp
//   node scripts/protect-branches.mjs --code-owners   PR đụng vùng trong .github/CODEOWNERS phải được người phụ trách duyệt.
//     Chỉ bật khi nhóm có từ 2 người: GitHub không cho tác giả tự duyệt, làm một mình thì không gộp được PR nào.
// Cần GitHub CLI (gh) đã đăng nhập, quyền admin repo. Repo private trên GitHub Free không có ruleset (API trả 403):
// khi đó script báo rõ và hook pre-push vẫn là lớp chặn duy nhất.
import { spawnSync } from "node:child_process";
import { ROOT } from "./lib/stack.mjs";

const RULESET_NAME = "protect-main-staging";
/**
 * Tên ruleset ở bản template cũ: tìm thấy thì cập nhật (và đổi tên) thay vì tạo ruleset thứ hai. Viết tách chuỗi để
 * bảng đổi tên của template (renames.mjs) không đổi luôn tên cũ này khi chuyển dự án.
 */
const LEGACY_NAMES = ["bao-ve-" + "main-staging"];

function gh(args, input) {
  const result = spawnSync("gh", args, { cwd: ROOT, encoding: "utf8", input });
  if (result.error) {
    console.error("✗ Cần GitHub CLI (gh): https://cli.github.com, rồi `gh auth login`.");
    process.exit(1);
  }
  return result;
}

function requiredChecks() {
  const index = process.argv.indexOf("--checks");
  if (index === -1) return [];
  return (process.argv[index + 1] ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
}

function buildRuleset({ checks, codeOwners }) {
  const rules = [
    { type: "deletion" },
    { type: "non_fast_forward" },
    {
      type: "pull_request",
      parameters: {
        required_approving_review_count: codeOwners ? 1 : 0,
        dismiss_stale_reviews_on_push: true,
        require_code_owner_review: codeOwners,
        require_last_push_approval: false,
        required_review_thread_resolution: false,
      },
    },
  ];
  if (checks.length) {
    rules.push({
      type: "required_status_checks",
      parameters: {
        strict_required_status_checks_policy: false,
        required_status_checks: checks.map((context) => ({ context })),
      },
    });
  }
  return {
    name: RULESET_NAME,
    target: "branch",
    enforcement: "active",
    // Không ai được vượt rào, kể cả admin và bot: agent chạy bằng token của người dùng cũng bị chặn.
    bypass_actors: [],
    conditions: { ref_name: { include: ["refs/heads/main", "refs/heads/staging"], exclude: [] } },
    rules,
  };
}

function main() {
  const repo = gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).stdout.trim();
  if (!repo) {
    console.error("✗ Không xác định được repo GitHub (đã `git remote add origin` và `gh auth login` chưa?).");
    process.exit(1);
  }
  const names = JSON.stringify([RULESET_NAME, ...LEGACY_NAMES]);
  const list = gh([
    "api",
    `repos/${repo}/rulesets`,
    "--jq",
    `[.[] | select(.name as $name | ${names} | index($name))] | .[0].id // empty`,
  ]);
  if (list.status !== 0) {
    const plan = /Upgrade to GitHub Pro|403/.test(list.stderr);
    console.error(
      plan
        ? "✗ Gói GitHub hiện tại không có ruleset cho repo private (cần GitHub Pro/Team hoặc repo public).\n" +
            "  Lớp chặn còn lại: hook pre-push ở máy và deny rule trong .claude/settings.json (docs/11 mục 5)."
        : `✗ Không đọc được ruleset: ${list.stderr.trim()}`,
    );
    process.exit(1);
  }
  const existingId = list.stdout.trim();
  const codeOwners = process.argv.includes("--code-owners");
  const body = JSON.stringify(buildRuleset({ checks: requiredChecks(), codeOwners }));
  const args = existingId
    ? ["api", "-X", "PUT", `repos/${repo}/rulesets/${existingId}`, "--input", "-"]
    : ["api", "-X", "POST", `repos/${repo}/rulesets`, "--input", "-"];
  const result = gh(args, body);
  if (result.status !== 0) {
    console.error(`✗ Không ghi được ruleset: ${result.stderr.trim()}`);
    process.exit(1);
  }
  console.log(`✓ ${existingId ? "Đã cập nhật" : "Đã tạo"} ruleset "${RULESET_NAME}" cho main và staging của ${repo}.`);
  if (codeOwners) console.log("✓ PR đụng vùng trong .github/CODEOWNERS cần người phụ trách duyệt.");
}

main();
