"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { BUCKET, create, hasPayload, stripPayload } = require("../js/db/templates.js");

function memoryStorage() {
  const files = new Map();
  const requests = [];
  const fetchImpl = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    const parsed = new URL(url);
    let key = decodeURIComponent(parsed.pathname.split("/storage/v1/object/")[1]);
    if (key.startsWith("authenticated/")) key = key.slice("authenticated/".length);
    if (options.method === "PUT") {
      const body = options.body;
      files.set(key, typeof body === "string" ? body : new Uint8Array(body));
      return new Response("{}", { status: 200 });
    }
    if (options.method === "DELETE") {
      const bucket = key.split("/")[0];
      const { prefixes } = JSON.parse(options.body);
      for (const prefix of prefixes)
        for (const path of files.keys())
          if (path.startsWith(`${bucket}/${prefix}/`)) files.delete(path);
      return new Response("{}", { status: 200 });
    }
    const stored = files.get(key);
    if (stored === undefined) return new Response("missing", { status: 404 });
    if (typeof stored === "string")
      return new Response(stored, { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(stored, { status: 200 });
  };
  return { files, requests, fetchImpl };
}

test("synced state strips binary templates without changing backup data", () => {
  const state = {
    co: [{ id: 1, n: "Example Ltd" }],
    docTemplates: { note: "A".repeat(256 * 1024) },
    mail: { cc: "team@example.com", signature: "<table>mine</table>", html: "<table>mail</table>", att: { b64: "B".repeat(64 * 1024) } },
  };
  const synced = stripPayload(state);
  assert.equal(hasPayload(state), true);
  assert.equal(synced.docTemplates, undefined);
  assert.equal(synced.mail.html, undefined);
  assert.equal(synced.mail.att, undefined);
  assert.equal(synced.mail.signature, undefined);
  assert.deepEqual(state.co, [{ id: 1, n: "Example Ltd" }]);
  assert.ok(Buffer.byteLength(JSON.stringify(synced)) < Buffer.byteLength(JSON.stringify(state)));
  assert.equal(hasPayload(synced), false);
});

test("private storage round-trips user templates and keeps paths owner-scoped", async () => {
  const uid = "12345678-1234-4234-8234-123456789abc";
  const { files, requests, fetchImpl } = memoryStorage();
  const store = create({
    getAuth: async () => ({ url: "https://project.supabase.co", key: "publishable", accessToken: "user-jwt" }),
    fetchImpl,
    timeoutMs: 1000,
  });
  const assets = {
    docTemplates: { note: Buffer.from("fake docx").toString("base64") },
    mail: {
      html: "<table><tbody><tr><td>Checklist</td></tr></tbody></table>",
      signature: '<table><tbody><tr><td><img src="cid:logo">Pratham</td></tr></tbody></table>',
      att: { name: "Checklist.xlsx", type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", b64: Buffer.from("fake workbook").toString("base64") },
    },
  };

  const manifest = await store.save(uid, assets);
  const loaded = await store.load(uid);
  assert.equal(manifest.version, 1);
  assert.equal(loaded.docTemplates.note, assets.docTemplates.note);
  assert.equal(loaded.mail.html, assets.mail.html);
  assert.equal(loaded.mail.signature, assets.mail.signature);
  assert.deepEqual(loaded.mail.att, assets.mail.att);
  assert.ok([...files.keys()].every((path) => path.includes(`${BUCKET}/${uid}/`)));
  assert.ok(requests.every(({ options }) => options.headers.apikey === "publishable"));
  assert.ok(requests.every(({ options }) => options.headers.Authorization === "Bearer user-jwt"));
  assert.equal(await store.load("87654321-4321-4321-8321-cba987654321"), null);
  const anotherUser = "87654321-4321-4321-8321-cba987654321";
  await store.save(anotherUser, {
    docTemplates: {},
    mail: { signature: "<p>Other analyst</p>" },
  });
  assert.equal((await store.load(anotherUser)).mail.signature, "<p>Other analyst</p>");
  assert.equal((await store.load(uid)).mail.signature, assets.mail.signature);

  const previousPaths = [...files.keys()].filter((path) => path.includes(`/${uid}/${manifest.generation}/`));
  const next = await store.save(uid, { docTemplates: {}, mail: { html: "new" } });
  assert.notEqual(next.generation, manifest.generation);
  assert.ok(previousPaths.every((path) => !files.has(path)));
  assert.equal((await store.load(uid)).mail.html, "new");
});

test("Storage fetches abort at the configured timeout", async () => {
  const store = create({
    getAuth: async () => ({ url: "https://project.supabase.co", key: "publishable", accessToken: "user-jwt" }),
    fetchImpl: (_url, options) =>
      new Promise((_resolve, reject) => {
        options.signal.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        });
      }),
    timeoutMs: 5,
  });
  await assert.rejects(
    () => store.load("12345678-1234-4234-8234-123456789abc"),
    (error) => error.code === "MIS_TIMEOUT",
  );
});

