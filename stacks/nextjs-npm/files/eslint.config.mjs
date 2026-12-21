// Quy chuẩn được chặn tự động (docs/stack/typescript-standards.md, docs/stack/frontend-standards.md).
// Thêm quy tắc mới thì ghi lý do bằng comment; không tắt quy tắc để cho qua (AGENTS.md).
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import tseslint from "typescript-eslint";

/** Chặn chèn HTML thô: một chỗ quên escape là XSS (docs/stack/security.md). Chỉ JSON_LD_COMPONENT được miễn. */
const JSON_LD_COMPONENT = "components/ui/JsonLd.tsx";
const NO_DANGEROUS_HTML = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message: "Không dùng dangerouslySetInnerHTML. Cần JSON-LD thì dùng <JsonLd> (components/ui/JsonLd.tsx).",
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "max-params": ["error", 3],
      "max-depth": ["warn", 3],
      "no-restricted-syntax": ["error", NO_DANGEROUS_HTML],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // Phân tầng: components/ui → components/<khu> → app. Tầng dưới không import tầng trên.
    files: ["components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/app/*", "@/components/*", "!@/components/ui"],
              message: "components/ui chỉ import lẫn nhau, lib/, types/, content/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["components/**/*.{ts,tsx}", "content/**/*.ts", "types/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ group: ["@/app/*"], message: "Chỉ app/ được import app/." }] }],
    },
  },
  {
    // Logic thuần ở lib/ không phụ thuộc giao diện. Hook React (lib/use-*.ts) thì được.
    files: ["lib/**/*.ts"],
    ignores: ["lib/use-*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["@/app/*", "@/components/*"], message: "lib/ không import app/ hay components/." }] },
      ],
    },
  },
  {
    // Chỗ duy nhất được chèn HTML thô: JSON-LD đã escape "<" (docs/stack/security.md).
    files: [JSON_LD_COMPONENT],
    rules: { "no-restricted-syntax": "off" },
  },
  {
    files: ["**/*.test.ts", "e2e/**/*.ts"],
    rules: { "max-params": "off", "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["**/*.js", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    // Công cụ dòng lệnh (git-flow, hook): in ra terminal là việc chính của chúng.
    files: ["scripts/**/*.mjs"],
    rules: { "no-console": "off" },
  },
  // Cuối cùng: tắt các quy tắc định dạng trùng với Prettier.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/**",
    ".screenshots/**",
    ".playwright-mcp/**",
    ".stryker-tmp/**",
    "reports/**",
  ]),
]);
