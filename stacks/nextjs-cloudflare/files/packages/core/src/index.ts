// Logic nghiệp vụ THUẦN (Functional Core): không DB, không mạng, không env, không new Date() bên trong.
// Mỗi module một nhóm quy tắc, có test cạnh bên. App và packages/db gọi vào đây; core không gọi ra ngoài.
export * from "./brand.ts";
export * from "./money.ts";
