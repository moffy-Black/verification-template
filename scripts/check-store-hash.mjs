import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const hash = createHash("sha256").update(readFileSync("src/framework/store.ts")).digest("hex");
const skill = readFileSync(".cursor/skills/verify-memo-store/SKILL.md", "utf8");

if (!skill.includes(hash)) {
  console.error(`store.ts の sha256 がスキルにない: ${hash}`);
  process.exit(1);
}

console.log("store sha256 ok");
