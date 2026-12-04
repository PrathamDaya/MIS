import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import MISLogic from "../js/logic.js";
import { compactSource } from "./helpers/source-text.cjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const app = compactSource(readFileSync(resolve(root, "js/app.js"), "utf8"));
const guide = readFileSync(resolve(root, "docs/OUTLOOK_DRAFTS.md"), "utf8");

test("Word preflight joins split runs and blocks templates with unmapped placeholders", () => {
  assert.match(app, /function missingTemplatePlaceholders\(b64\)/);
  assert.match(app, /getElementsByTagName\("w:t"\)\]\[?[^;]*\.join\(""/);
  assert.match(app, /Template placeholders need fields/);
  assert.match(app, /Could not validate the Word template/);
  assert.ok(app.indexOf("const unmatched=selected.flatMap") < app.indexOf("const z=new window.PizZip();let count=0"));
});

test("EML drafts are the default and reminders carry reply-thread headers", () => {
  assert.match(app, /Download \.eml draft/);
  assert.match(app, /value="z">Download \.eml ZIP/);
  assert.match(app, /X-Unsent: 1/);
  assert.match(app, /Message-ID: \$\{messageId\}/);
  assert.match(app, /In-Reply-To: /);
  assert.match(app, /References: /);
  assert.match(app, /firstMessageId=rootId/);
});

test("a Cc header is parsed into the editable EML template CC field", () => {
  const message = [
    "From: sender@example.com",
    "Cc: reviewer@example.org",
    "Subject: Checklist",
    "Content-Type: text/plain; charset=UTF-8",
    "",
    "Checklist body"
  ].join("\r\n");
  assert.equal(MISLogic.parseEml(message).cc, "reviewer@example.org");
  assert.match(app, /\$\("#mx_cc"\)\.value=t\.cc\|\|""/);
  assert.match(app, /S\.mail=\{cc:\$\("#mx_cc"\)\.value\.trim\(\)/);
});

test("Microsoft Graph sending is honestly documented as unavailable", () => {
  assert.match(guide, /Graph is not implemented in this static GitHub Pages build/);
  assert.match(guide, /default mail flow creates editable \.eml drafts/);
  assert.doesNotMatch(guide, /POST \/me\/messages|createReply|Mail\.Send/);
});
