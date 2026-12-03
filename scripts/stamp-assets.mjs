import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const indexPath = resolve(root, "index.html");
const html = readFileSync(indexPath, "utf8");
let stampedCount = 0;

const stamped = html.replace(/((?:href|src)=")([^"]+)\?v=[^"]*(")/g, (full, prefix, url, suffix) => {
  if (/^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(url)) return full;
  const file = resolve(root, ...url.split("/"));
  if (file !== root && !file.startsWith(root + sep)) throw new Error("Asset path leaves the repository: " + url);
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
  stampedCount++;
  return prefix + url + "?v=" + hash + suffix;
});

if (!stampedCount) throw new Error("No versioned assets were found in index.html.");
if (stamped !== html) writeFileSync(indexPath, stamped, "utf8");
console.log("Stamped " + stampedCount + " local assets.");