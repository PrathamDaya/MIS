"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { escapeHTML } = require("../js/ui/security.js");
const { findConflicts, merge3 } = require("../js/db/merge.js");

const read = (path) => fs.readFileSync(require.resolve(`../${path}`), "utf8");

test("untrusted values are encoded before entering HTML attributes and text", () => {
  const attack = '"><img src=x onerror=alert(1)>'; 
  const escaped = escapeHTML(attack);
  assert.equal(escaped.includes("<img"), false);
  assert.equal(escaped.includes('"'), false);
  assert.match(escaped, /&lt;img/);
  assert.match(escaped, /&quot;&gt;/);

  const app = read("js/app.js");
  assert.match(app, /value="\$\{esc\(M\.toISO\(D\[k\]\) \|\| ""\)\}"/);
  assert.match(app, /value="\$\{esc\(M\.toISO\(c\[f\]\) \|\| ""\)\}"/);
  assert.match(app, /<textarea id="hl" rows="9">\$\{esc\(\(S\.hol \|\| \[\]\)\.join/);
  assert.match(app, /<option value="\$\{esc\(x\)\}".*>\$\{esc\(x\)\}<\/option>/);
});

test("sync conflicts support a separate choice for each case", () => {
  const base = {
      co: [
        { id: 1, n: "Alpha", an: "Previous A", gh: "Head" },
        { id: 2, n: "Beta", an: "Previous B", gh: "Head" },
      ],
    },
    local = {
      co: [
        { id: 1, n: "Alpha", an: "Mine A", gh: "Head" },
        { id: 2, n: "Beta", an: "Mine B", gh: "Head" },
      ],
    },
    remote = {
      co: [
        { id: 1, n: "Alpha", an: "Remote A", gh: "Head", lp: "2026-01-01" },
        { id: 2, n: "Beta", an: "Remote B", gh: "Head" },
      ],
    };
  assert.deepEqual(
    findConflicts(base, local, remote).map(({ id }) => id),
    [1, 2],
  );
  const merged = merge3(base, local, remote, { 1: "local", 2: "remote" });
  assert.equal(merged.co.find((row) => row.id === 1).an, "Mine A");
  assert.equal(merged.co.find((row) => row.id === 2).an, "Remote B");
  assert.equal(merged.co.find((row) => row.id === 1).lp, "2026-01-01");
});

test("owner-only Storage policies cover all operations and legacy sync paths are gone", () => {
  const sql = read("supabase/mis-templates-storage.sql");
  for (const operation of ["select", "insert", "update", "delete"])
    assert.match(sql, new RegExp(`for ${operation} to authenticated`, "i"));
  assert.match(sql, /bucket_id = 'mis-templates'/i);
  assert.match(sql, /storage\.foldername\(name\)\)\[1\].*auth\.uid\(\)::text/i);
  assert.match(sql, /public\.allowed_users/i);

  const app = read("js/app.js");
  assert.doesNotMatch(app, /id=eq\.main|ownerMode|ownerChecked|\bconfirm\s*\(/);
  assert.match(read("js/db/sync.js"), /owner_id=eq\."\s*\+\s*encodeURIComponent\(ownerId\)/);
  assert.match(read("index.html"), /id="confirm-dialog"/);
});
