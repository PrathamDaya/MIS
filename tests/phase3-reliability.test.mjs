import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compactSource } from "./helpers/source-text.cjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const read = (name) => {
  const content = readFileSync(join(root, name), "utf8");
  return /\.(?:js|css)$/.test(name) ? compactSource(content) : content;
};

test("MIS search uses a precomputed index and responds after 120 ms", () => {
  const app = read("js/app.js");
  assert.match(app, /function rebuildSearchIndex\(\)/);
  assert.match(app, /searchIndex\.get\(c\.id\)/);
  assert.match(app, /\}\,120\)/);
});

test("MIS keeps keyed case rows and caps large result windows at 300", () => {
  const app = read("js/app.js");
  const table = read("js/ui/table.js");
  assert.match(table, /function nodeKey\(/);
  assert.match(table, /function morphChildren\(/);
  assert.match(table, /function updateView\(/);
  assert.match(app, /import\{updateView\}from"\.\/ui\/table\.js"/);
  assert.match(app, /L\.length>300\?L\.slice\(F\.start/);
  assert.match(app, /\(?F\.start\)?\+300/);
  assert.match(app, /id="window-next"/);
});

test("sync retry, user-scoped cache, and live updates have polling fallbacks", () => {
  const app = read("js/app.js");
  assert.match(app, /indexedDB\.open\("mis-cache-v1"/);
  assert.match(app, /cacheRead\(DB\.uid\)/);
  assert.match(app, /function retrySync\(\)/);
  assert.match(app, /failedSnapshot=dbState\(\)/);
  assert.match(app, /new WebSocket\(url\)/);
  assert.match(app, /setInterval\(\(\)=>\{if\(XH&&XH\.db&&!document\.hidden\)xPull\(\);?\},30000\)/);
  assert.match(read("supabase/SECURITY_CHECKLIST.md"), /Enable live updates/);
});

