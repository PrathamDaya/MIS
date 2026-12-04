import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";

export function assertAssetVersionHashes(root) {
  const html = readFileSync(resolve(root, "index.html"), "utf8");
  const stylesheet = readFileSync(resolve(root, "css/style.css"), "utf8");
  const references = [
    ...html.matchAll(/(?:href|src)="([^"]+)\?v=([^"]+)"/g),
    ...[...stylesheet.matchAll(/@import\s+url\("([^"?]+)\?v=([^"\s]+)"\)\s+layer\(mis\);/g)].map((match) => [match[0], "css/" + match[1], match[2]]),
  ];
  assert.ok(references.length > 0, "index.html should have versioned local assets");

  for (const [, url, version] of references) {
    assert.match(version, /^[\da-f]{8}$/, url + " should use an 8-character SHA-256 hash");
    assert.doesNotMatch(url, /^(?:[a-z][a-z\d+.-]*:)?\/\//i, "the asset should be local");
    const file = resolve(root, ...url.split("/"));
    assert.ok(file === root || file.startsWith(root + sep), url + " must stay inside the repository");
    const actual = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
    assert.equal(version, actual, url + " cache version must match its file hash");
  }
}
