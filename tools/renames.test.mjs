// Test renames.mjs và bước chuyển tên trong update.mjs. Chạy: node --test tools/*.test.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { renamePath, renameProjectText, renameTemplateText } from "../renames.mjs";
import { migrateNames } from "../update.mjs";

// Tên cũ ghép từ hai nửa: chính bảng đổi tên không được đổi dữ liệu test của nó khi chạy trên repo.
const OLD = {
  log: "docs/10-nhat-ky-" + "yeu-cau.md",
  rules: "docs/14-quy-tac-" + "nghiep-vu.md",
  specDir: "docs/dac-" + "ta/",
  skill: ".claude/skills/dac-" + "ta/SKILL.md",
  security: "docs/stack/bao-" + "mat.md",
  req: "Y" + "C-",
  rule: "N" + "V-",
};

test("renamePath: file, thư mục (kể cả file người dùng bên trong) và mã trong tên file", () => {
  assert.equal(renamePath(OLD.log), "docs/10-requirements-log.md");
  assert.equal(renamePath(OLD.skill), ".claude/skills/spec/SKILL.md");
  assert.equal(renamePath(`${OLD.specDir}${OLD.req}007-dang-nhap.md`), "docs/specs/REQ-007-dang-nhap.md");
  assert.equal(renamePath(OLD.security), "docs/stack/security.md");
  assert.equal(renamePath("src/main.rs"), "src/main.rs");
});

test("renameTemplateText: thư mục đặc tả thành specs, skill cùng tên thành spec", () => {
  const text = `Dùng skill \`dac-${""}ta\`, ghi vào ${OLD.specDir}${OLD.req}<số>-x.md, quy tắc ${OLD.rule}001.`;
  assert.equal(renameTemplateText(text), "Dùng skill `spec`, ghi vào docs/specs/REQ-<số>-x.md, quy tắc BR-001.");
});

test("renameTemplateText: tên dài đổi trước tên ngắn nằm trong nó", () => {
  assert.equal(renameTemplateText("skill thiet-ke-" + "test"), "skill test-design");
  assert.equal(renameTemplateText("09-loi-thuong-" + "gap.md"), "09-known-issues.md");
});

test("renameProjectText: file của dự án chỉ đổi đường dẫn đầy đủ và mã có số", () => {
  const code = `// ${OLD.rule}012: xem ${OLD.rules}\nconst route = "/bao-${""}mat"; // N${""}V đứng riêng giữ nguyên`;
  assert.equal(
    renameProjectText(code),
    `// BR-012: xem docs/14-business-rules.md\nconst route = "/bao-${""}mat"; // N${""}V đứng riêng giữ nguyên`,
  );
});

test("migrateNames: đổi tên ở dự án (git mv) và bản template cũ; bản template đã dùng tên mới thì không làm gì", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "renames-"));
  const write = (root, file, text) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text);
  };
  try {
    const baseOut = path.join(dir, "base");
    const project = path.join(dir, "project");
    write(baseOut, OLD.log, `| ${OLD.req}001 |\n`);
    write(project, OLD.log, `| ${OLD.req}001 |\n`);
    write(project, "src/a.rs", `// ${OLD.rule}003\n`);
    const git = (...args) => execFileSync("git", args, { cwd: project, encoding: "utf8", stdio: "pipe" });
    git("init", "--quiet");
    git("add", ".");
    const meta = { ownFiles: [OLD.rules] };

    const result = migrateNames({ project, baseOut, meta });

    assert.deepEqual(result.moved, [`${OLD.log} → docs/10-requirements-log.md`]);
    assert.equal(readFileSync(path.join(project, "docs/10-requirements-log.md"), "utf8"), "| REQ-001 |\n");
    assert.equal(readFileSync(path.join(baseOut, "docs/10-requirements-log.md"), "utf8"), "| REQ-001 |\n");
    assert.equal(readFileSync(path.join(project, "src/a.rs"), "utf8"), "// BR-003\n");
    assert.deepEqual(meta.ownFiles, ["docs/14-business-rules.md"]);
    assert.deepEqual(migrateNames({ project, baseOut, meta: {} }), { moved: [], edited: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
