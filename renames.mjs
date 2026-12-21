// Bảng đổi tên tiếng Việt → tiếng Anh (file, thư mục, skill, lệnh, nhãn, mã). Một nguồn cho hai việc:
//   - đổi tên trong chính repo template (một lần);
//   - update.mjs chuyển dự án đã dựng từ bản cũ sang tên mới (đổi tên file, sửa chỗ nhắc tới tên cũ).
// Đường dẫn ở đây là đường dẫn trong DỰ ÁN (sau init), không phải trong template.

/** [cũ, mới]. Kết thúc bằng "/" là thư mục: mọi file bên trong đổi theo. File cụ thể đứng trước thư mục chứa nó. */
export const PATH_RENAMES = [
  ["docs/06-quy-chuan-code.md", "docs/06-coding-standards.md"],
  ["docs/09-loi-thuong-gap.md", "docs/09-known-issues.md"],
  ["docs/10-nhat-ky-yeu-cau.md", "docs/10-requirements-log.md"],
  ["docs/11-quy-trinh-git.md", "docs/11-git-workflow.md"],
  ["docs/12-quy-chuan-kiem-thu.md", "docs/12-testing-standards.md"],
  ["docs/13-quy-chuan-bao-mat.md", "docs/13-security-standards.md"],
  ["docs/14-quy-tac-nghiep-vu.md", "docs/14-business-rules.md"],
  ["docs/15-so-do-thiet-ke.md", "docs/15-design-diagrams.md"],
  ["docs/16-so-thich.md", "docs/16-preferences.md"],
  ["docs/17-lam-viec-nhom.md", "docs/17-teamwork.md"],
  ["docs/quyet-dinh/0000-mau.md", "docs/decisions/0000-template.md"],
  ["docs/dac-ta/", "docs/specs/"],
  ["docs/quyet-dinh/", "docs/decisions/"],
  ["docs/thiet-ke/trinh-bay/", "docs/design/presentation/"],
  ["docs/thiet-ke/", "docs/design/"],
  ["docs/stack/bao-mat.md", "docs/stack/security.md"],
  ["docs/stack/kiem-thu.md", "docs/stack/testing.md"],
  ["docs/stack/kien-truc.md", "docs/stack/architecture.md"],
  ["docs/stack/loi-thuong-gap.md", "docs/stack/known-issues.md"],
  ["docs/stack/trien-khai.md", "docs/stack/deployment.md"],
  ["docs/stack/quy-chuan-api.md", "docs/stack/api-standards.md"],
  ["docs/stack/quy-chuan-csharp.md", "docs/stack/csharp-standards.md"],
  ["docs/stack/quy-chuan-database.md", "docs/stack/database-standards.md"],
  ["docs/stack/quy-chuan-frontend.md", "docs/stack/frontend-standards.md"],
  ["docs/stack/quy-chuan-hieu-nang.md", "docs/stack/performance-standards.md"],
  ["docs/stack/quy-chuan-rust.md", "docs/stack/rust-standards.md"],
  ["docs/stack/quy-chuan-seo.md", "docs/stack/seo-standards.md"],
  ["docs/stack/quy-chuan-typescript.md", "docs/stack/typescript-standards.md"],
  [".claude/rules/kiem-thu.md", ".claude/rules/testing.md"],
  [".claude/rules/giao-dien.md", ".claude/rules/ui.md"],
  [".claude/skills/dac-ta/", ".claude/skills/spec/"],
  [".claude/skills/hoan-tat/", ".claude/skills/finish/"],
  [".claude/skills/so-do/", ".claude/skills/diagram/"],
  [".claude/skills/thiet-ke-test/", ".claude/skills/test-design/"],
  ["scripts/bao-ve-nhanh.mjs", "scripts/protect-branches.mjs"],
  ["scripts/phat-hien-nhom.mjs", "scripts/detect-team.mjs"],
  [".github/workflows/nhom.yml", ".github/workflows/team.yml"],
];

/** Mã trong code và tài liệu: YC-012 → REQ-012 (yêu cầu), NV-012 → BR-012 (quy tắc nghiệp vụ). ADR giữ nguyên. */
const CODE_RENAMES = [
  [/\bYC-/g, "REQ-"],
  [/\bNV-/g, "BR-"],
  [/\bYC\b/g, "REQ"],
  [/\bNV\b/g, "BR"],
];

/** Mã có số, an toàn với file của dự án (không đụng chữ "NV" đứng riêng trong code người dùng). */
const CODE_WITH_NUMBER = [
  [/\bYC-(\d{3,})/g, "REQ-$1"],
  [/\bNV-(\d{3,})/g, "BR-$1"],
];

/** Tên ngắn (skill, lệnh, cờ, nhãn, khóa cấu hình…) đổi trong nội dung file do template cung cấp. */
const NAME_RENAMES = [
  ["thiet-ke-test", "test-design"],
  ["bao-ve-main-staging", "protect-main-staging"],
  ["bao-ve-nhanh", "protect-branches"],
  ["phat-hien-nhom", "detect-team"],
  ["nhom.yml", "team.yml"],
  ["ai-dang-lam", "who"],
  ["nhan-lai", "take-over"],
  ["--xem", "--dry-run"],
  ["lamNhom", "team"],
  ["che-do-nhom", "team-mode"],
  ["cho-duyet", "pending-approval"],
  ["da-duyet", "approved"],
  ["bao-loi.yml", "bug-report.yml"],
  ["de-xuat.yml", "feature-request.yml"],
  ["{{TEN_DU_AN}}", "{{PROJECT_NAME}}"],
  ["{{CHU_SO_HUU}}", "{{OWNER}}"],
];

/**
 * Tên file cũ (không thư mục) cũng đổi: tài liệu hay dẫn link tương đối như ./10-nhat-ky-yeu-cau.md. Tên thư mục thì
 * khai riêng: `dac-ta` là thư mục đặc tả (specs) ở docs/ nhưng là skill (spec) ở .claude/skills/.
 */
function pathTextRenames() {
  const pairs = [];
  for (const [from, to] of PATH_RENAMES) {
    pairs.push([from, to]);
    if (from.endsWith("/")) continue;
    const fromName = from.split("/").at(-1);
    const toName = to.split("/").at(-1);
    if (fromName !== toName) pairs.push([fromName, toName]);
  }
  pairs.push(
    ["skills/dac-ta", "skills/spec"],
    ["skills/hoan-tat", "skills/finish"],
    ["skills/so-do", "skills/diagram"],
    ["dac-ta/", "specs/"],
    ["quyet-dinh/", "decisions/"],
    ["trinh-bay/", "presentation/"],
    ["thiet-ke/", "design/"],
    // Còn lại đứng riêng: tên skill (`dac-ta`) hoặc tên thư mục không có "/".
    ["dac-ta", "spec"],
    ["hoan-tat", "finish"],
    ["so-do", "diagram"],
    ["quyet-dinh", "decisions"],
    ["trinh-bay", "presentation"],
    ["thiet-ke", "design"],
  );
  return pairs;
}

/** Cặp dài trước: "09-loi-thuong-gap" phải đổi trước "loi-thuong-gap", "thiet-ke-test" trước "thiet-ke". */
const byLength = (pairs) => [...pairs].sort((first, second) => second[0].length - first[0].length);

const FULL_TEXT = byLength([...pathTextRenames(), ...NAME_RENAMES]);
/** Với file riêng của dự án chỉ đổi đường dẫn đầy đủ (có "/"): tên ngắn như "bao-mat" có thể là route của app. */
const SAFE_TEXT = byLength(PATH_RENAMES.filter(([from]) => from.includes("/")));

function replaceAll(text, pairs, patterns) {
  let result = text;
  for (const [from, to] of pairs) result = result.split(from).join(to);
  for (const [pattern, to] of patterns) result = result.replace(pattern, to);
  return result;
}

/** Nội dung file do template cung cấp: đổi mọi tên cũ và mã. */
export function renameTemplateText(text) {
  return replaceAll(text, FULL_TEXT, CODE_RENAMES);
}

/** Nội dung file riêng của dự án: chỉ đổi đường dẫn đầy đủ và mã có số. */
export function renameProjectText(text) {
  return replaceAll(text, SAFE_TEXT, CODE_WITH_NUMBER);
}

/**
 * Trạng thái trong bảng của dự án (script đọc chúng: check-docs, hook sau khi nén, detect-team). Chỉ đổi ô trạng thái:
 * ô cuối của dòng trong docs/10 và docs/14, ô bất kỳ trong bảng ADR (từ đủ riêng để không trùng chữ khác).
 */
const STATUS_TABLES = {
  "docs/10-requirements-log.md": {
    lastCell: true,
    pairs: [
      ["đang làm", "in progress"],
      ["xong", "done"],
      ["hoãn", "deferred"],
      ["hủy", "cancelled"],
    ],
  },
  "docs/14-business-rules.md": {
    lastCell: true,
    pairs: [
      ["hiệu lực", "active"],
      ["thay bởi", "replaced by"],
      ["bỏ", "dropped"],
    ],
  },
  "docs/decisions/README.md": {
    lastCell: false,
    pairs: [
      ["đề xuất", "proposed"],
      ["chấp nhận", "accepted"],
      ["bị thay bởi", "superseded by"],
    ],
  },
};

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Đổi trạng thái tiếng Việt trong bảng của `file` (đường dẫn trong dự án, tên mới). File khác giữ nguyên. */
export function renameStatuses(file, text) {
  const table = STATUS_TABLES[file];
  if (!table) return text;
  const words = byLength(table.pairs);
  const alternatives = words.map(([from]) => escapeRegExp(from)).join("|");
  const english = new Map(words);
  // Ô bắt đầu bằng trạng thái, theo sau là hết ô, khoảng trắng, "(" hoặc mã (thay bởi BR-…).
  if (table.lastCell) {
    const lastCell = new RegExp(`(\\|\\s*)(${alternatives})(?=[\\s(|]|$)([^|\\n]*\\|\\s*)$`, "gm");
    return text.replace(lastCell, (match, before, status, rest) => `${before}${english.get(status)}${rest}`);
  }
  const anyCell = new RegExp(`(\\|\\s*)(${alternatives})(?=\\s|\\||$)`, "gm");
  return text.replace(anyCell, (match, before, status) => `${before}${english.get(status)}`);
}

/** Đường dẫn mới của một file trong dự án; giữ nguyên nếu không thuộc bảng. Mã trong tên file cũng đổi (YC-001-x.md). */
export function renamePath(file) {
  let result = file;
  for (const [from, to] of PATH_RENAMES) {
    if (from.endsWith("/") ? result.startsWith(from) : result === from) {
      result = to + result.slice(from.length);
    }
  }
  return replaceAll(result, [], CODE_WITH_NUMBER);
}
