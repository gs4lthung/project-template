// Đọc quy tắc của chủ dự án từ docs/16-so-thich.md, để hook đầu phiên đưa vào ngữ cảnh của agent.
// Vì sao: CLAUDE.md và AGENTS.md luôn được nạp, còn docs/16 thì không; quy tắc chủ dự án đã nói chỉ nằm ở đó (hay
// trong trí nhớ riêng của agent trên một máy) nên hay bị quên, nhất là sau khi hội thoại bị nén.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./stack.mjs";

export const OWNER_RULES_FILE = path.join(ROOT, "docs", "16-so-thich.md");

/** Các dòng quy tắc theo nhóm (`## Giao diện` …), bỏ mục "Cách dùng" và dòng ví dụ còn để trống (`<ví dụ: …>`). */
export function ownerRules(text) {
  const rules = [];
  let section;
  for (const line of text.split("\n")) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) {
      section = heading[1].trim();
      continue;
    }
    if (!section || section === "Cách dùng" || !line.startsWith("- ") || line.startsWith("- <")) continue;
    rules.push(`[${section}] ${line.slice(2).trim()}`);
  }
  return rules;
}

export function readOwnerRules() {
  return existsSync(OWNER_RULES_FILE) ? ownerRules(readFileSync(OWNER_RULES_FILE, "utf8")) : [];
}
