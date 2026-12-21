// Quy chuẩn được chặn tự động (docs/stack/typescript-standards.md, docs/stack/frontend-standards.md).
// Thêm quy tắc mới thì ghi lý do bằng comment; không tắt quy tắc để cho qua (AGENTS.md).
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

const BOUNDARY_PATTERNS = [
  { group: ["@app/*/src/*"], message: "Chỉ import phần được export của package (@app/db, @app/core)." },
];

const TAILWIND_PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const COLOR_UTILITIES =
  "bg|text|border|ring|fill|stroke|from|to|via|divide|outline|shadow|accent|placeholder|decoration|caret";

/** Chặn màu thô ở cả chuỗi thường lẫn template literal (cva, cn(`…`)): chỉ dùng token của bộ nhận diện. */
function rawColorRules(open, close) {
  return [
    {
      selector: `${open}/(^|[\\s:])(${COLOR_UTILITIES})-((${TAILWIND_PALETTE})-\\d{2,3}|white|black)\\b/${close}`,
      message: "Dùng token của bộ nhận diện (bg-brand, text-ink-muted…), không dùng màu mặc định của Tailwind.",
    },
    {
      selector: `${open}/\\[[^\\]]*(#[0-9a-fA-F]{3,8}|rgba?\\(|hsla?\\()/${close}`,
      message: "Không viết mã màu trực tiếp trong class. Thêm token vào packages/theme/tokens.css nếu thiếu.",
    },
  ];
}

// Chữ hiển thị nằm trong content/vi.ts (docs/stack/frontend-standards.md). Dải À-ỹ phủ chữ tiếng Việt có dấu.
const HARDCODED_TEXT_RULES = [
  {
    selector: "JSXText[value=/[A-Za-zÀ-ỹ]/]",
    message: "Không viết chữ thẳng trong JSX. Thêm vào content/vi.ts rồi dùng TEXT.<nhóm>.<khóa>.",
  },
  {
    selector:
      "JSXAttribute[name.name=/^(placeholder|title|alt|aria-label|label|description)$/] > Literal[value=/[A-Za-zÀ-ỹ]/]",
    message: "Không viết chữ thẳng trong thuộc tính hiển thị. Thêm vào content/vi.ts rồi dùng TEXT.<nhóm>.<khóa>.",
  },
];

/** Chặn chèn HTML thô: một chỗ quên escape là XSS (docs/stack/security.md). */
const NO_DANGEROUS_HTML = {
  selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
  message:
    "Không dùng dangerouslySetInnerHTML. Cần JSON-LD thì làm một component riêng đã escape và miễn riêng file đó.",
};

const APP_SYNTAX_RULES = [
  ...rawColorRules("Literal[value=", "]"),
  ...rawColorRules("TemplateElement[value.raw=", "]"),
  ...HARDCODED_TEXT_RULES,
  NO_DANGEROUS_HTML,
];

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.vinext/**",
      "**/.next/**",
      "**/.cloudflare/**",
      "**/drizzle/**",
      "**/next-env.d.ts",
      "docs/**",
      ".screenshots/**",
      "**/.stryker-tmp/**",
      "**/reports/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
      globals: { ...globals.node, ...globals.browser },
    },
    rules: {
      eqeqeq: ["error", "always"],
      "no-console": ["warn", { allow: ["warn", "error"] }],
      "max-params": ["error", 3],
      "max-depth": ["warn", 3],
      "no-restricted-imports": ["error", { patterns: BOUNDARY_PATTERNS }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // packages/core thuần: không I/O, không framework, không phụ thuộc package khác của dự án.
    files: ["packages/core/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            { group: ["@app/*"], message: "packages/core không được phụ thuộc package khác của dự án." },
            {
              group: ["cloudflare:*", "react", "react-dom", "drizzle-orm*", "postgres"],
              message: "packages/core phải thuần: không I/O, không framework.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["packages/db/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            {
              group: ["react", "react-dom", "cloudflare:*"],
              message: "packages/db không phụ thuộc app hay framework.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules },
  },
  {
    // components/ui là code của shadcn nên được miễn; content/ là nơi duy nhất chứa chữ hiển thị.
    files: ["apps/**/*.{ts,tsx}"],
    ignores: ["apps/**/components/ui/**", "apps/**/content/**"],
    rules: {
      "max-lines": ["warn", { max: 250, skipBlankLines: true, skipComments: true }],
      "no-restricted-syntax": ["error", ...APP_SYNTAX_RULES],
    },
  },
  {
    // Phân tầng: components/ui → components → features → app. Tầng dưới không import tầng trên.
    files: ["apps/*/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            { group: ["@/features/*", "@/app/*"], message: "components/ không import features/ hay app/." },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/*/components/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            ...BOUNDARY_PATTERNS,
            {
              group: ["@/features/*", "@/app/*", "@/components/*", "!@/components/ui"],
              message: "components/ui chỉ import lẫn nhau và lib/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/*/features/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [...BOUNDARY_PATTERNS, { group: ["@/app/*"], message: "features/ không import app/." }] },
      ],
    },
  },
  {
    files: ["**/scripts/**", "**/*.config.{ts,js,mjs}"],
    rules: { "no-console": "off" },
  },
  {
    files: ["**/*.test.ts"],
    rules: { "max-params": "off", "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    files: ["**/*.js", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
  prettier,
);
