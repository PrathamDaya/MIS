import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function readStyles(root) {
  const entry = readFileSync(resolve(root, "css/style.css"), "utf8");
  const imports = [...entry.matchAll(/@import\s+url\("([^"?]+)(?:\?v=[^\"]*)?"\)\s+layer\(mis\);/g)];
  return imports.map(([, url]) => readFileSync(resolve(root, "css", url), "utf8")).join("\n");
}
