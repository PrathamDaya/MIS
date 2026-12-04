import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertAssetVersionHashes } from "./helpers/asset-versions.mjs";
import { readStyles } from "./helpers/css-source.mjs";
import { compactCss, compactSource } from "./helpers/source-text.cjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const app = compactSource(readFileSync(resolve(root, "js/app.js"), "utf8"));
const css = compactCss(readStyles(root));
const html = readFileSync(resolve(root, "index.html"), "utf8");

test("settings live in one hub while account actions stay in the profile menu", () => {
  for (const id of ["th", "rules", "dbs", "settings", "company-lists", "holidays"])
    assert.equal((html.match(new RegExp(`id="${id}"`, "g")) || []).length, 1);
  assert.doesNotMatch(html, /quick-dock|data-dock=/);
  assert.match(html, /id="settings-dialog"[\s\S]*id="imp"[\s\S]*id="company-lists"[\s\S]*id="rules"[\s\S]*id="holidays"[\s\S]*id="dbs"/);
  assert.match(html, /id="mobile-actions"[\s\S]*id="auth-action"[\s\S]*id="th"/);
});

test("navigation toggle collapses the sidebar and mobile keeps five bottom tabs", () => {
  const handler = app.slice(app.indexOf('navToggle?.addEventListener("click"'), app.indexOf('window.addEventListener("resize",syncNavIndicator'));
  assert.match(html, /id="nav-toggle"[^>]*aria-controls="sidebar"/);
  assert.match(handler, /shell\.classList\.toggle\("sidebar-collapsed"\)/);
  assert.match(html, /class="app-shell"/);
  assert.doesNotMatch(handler, /mobileActions\.open/);
  assert.match(css, /@media\(max-width:760px\)[\s\S]*#primary-nav\{display:grid;grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css, /header \.more>\.menu\{[^}]*bottom:calc\(76px \+ env\(safe-area-inset-bottom,0px\)\)/);
  assert.match(css, /@media\(max-width:380px\)[\s\S]*\.topbar-title strong\{max-width:84px/);
  assert.match(css, /@media\(max-width:760px\)[\s\S]*\.tw th\{top:62px\}/);
  assert.match(css, /\.deadline-table tbody \.deadline-group th\{position:static;display:flex/);
});

test("dark totals, consistent type, and long committee action labels remain readable", () => {
  assert.match(css, /body,body \*:not\(svg\):not\(path\)\{font-family:inherit!important\}/);
  assert.match(css, /:root\[data-theme=dark\] \.ttl p\{color:#d1d1d6;opacity:1\}/);
  assert.match(css, /\.gen\{grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,220px\),1fr\)\)\}/);
  assert.match(css, /\.gen>\.btn\{[^}]*white-space:normal;[^}]*overflow-wrap:anywhere/);
  assert.match(app, /id="bmail"[\s\S]*?Mails for these cases/);
});

test("visual updates use the refreshed asset version without changing data code", () => {
  assertAssetVersionHashes(root);



});
