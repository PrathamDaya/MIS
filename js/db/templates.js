(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MISDBTemplates = factory();
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  "use strict";

  const BUCKET = "mis-templates";

  function stripPayload(state) {
    const copy = JSON.parse(JSON.stringify(state || {}));
    delete copy.docTemplates;
    if (copy.mail && typeof copy.mail === "object") {
      delete copy.mail.html;
      delete copy.mail.signature;
      delete copy.mail.att;
    }
    return copy;
  }

  function hasPayload(state) {
    const mail = state && state.mail;
    return Boolean(
      (state && state.docTemplates && Object.keys(state.docTemplates).some((key) => state.docTemplates[key])) ||
        (mail && (mail.html || mail.signature || mail.att)),
    );
  }

  function toBytes(base64) {
    const raw = atob(String(base64 || "").replace(/\s/g, ""));
    return Uint8Array.from(raw, (character) => character.charCodeAt(0));
  }

  function toBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let raw = "";
    for (let start = 0; start < bytes.length; start += 0x8000)
      raw += String.fromCharCode.apply(null, bytes.subarray(start, start + 0x8000));
    return btoa(raw);
  }

  function create(options) {
    const getAuth = options.getAuth;
    const fetchImpl = options.fetchImpl || fetch;
    const timeoutMs = options.timeoutMs || 15000;
    const bucket = options.bucket || BUCKET;

    function userPath(uid, path) {
      if (!/^[0-9a-f-]{36}$/i.test(String(uid || "")))
        throw new Error("Could not identify the signed-in template owner");
      return `${uid}/${path}`;
    }

    function encoded(path) {
      return path.split("/").map(encodeURIComponent).join("/");
    }

    async function request(method, path, body, contentType, allowMissing = false) {
      const auth = await getAuth();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const headers = {
        apikey: auth.key,
        Authorization: `Bearer ${auth.accessToken}`,
      };
      if (contentType) headers["Content-Type"] = contentType;
      if (method === "PUT") headers["x-upsert"] = "true";
      try {
        const response = await fetchImpl(
          `${auth.url}/storage/v1/object/${path}`,
          { method, headers, body, cache: "no-store", signal: controller.signal },
        );
        const bytes = await response.arrayBuffer();
        const buffered = new Response(bytes.byteLength ? bytes : null, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
        if (allowMissing && buffered.status === 404) return null;
        if (!buffered.ok) {
          const detail = await buffered.text().catch(() => "");
          const error = new Error(
            `Template storage ${buffered.status}${detail ? ` – ${detail}` : ""}`,
          );
          error.status = buffered.status;
          throw error;
        }
        return buffered;
      } catch (error) {
        if (error.name === "AbortError") {
          const timeout = new Error(`Request timed out after ${timeoutMs / 1000} seconds`);
          timeout.code = "MIS_TIMEOUT";
          throw timeout;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }

    async function readManifest(uid) {
      const path = userPath(uid, "manifest.json");
      const response = await request(
        "GET",
        `authenticated/${bucket}/${encoded(path)}`,
        undefined,
        undefined,
        true,
      );
      if (!response) return null;
      const manifest = await response.json();
      if (!manifest || manifest.version !== 1 || !manifest.generation)
        throw new Error("Template storage manifest is invalid");
      return manifest;
    }

    function assetPath(uid, path) {
      if (
        typeof path !== "string" ||
        !path.startsWith(`${uid}/`) ||
        path.split("/").some((part) => !part || part === "." || part === "..")
      )
        throw new Error("Template storage manifest contains an invalid file path");
      return path;
    }

    async function download(uid, path) {
      const response = await request(
        "GET",
        `authenticated/${bucket}/${encoded(assetPath(uid, path))}`,
      );
      return toBase64(await response.arrayBuffer());
    }

    async function remove(uid, generation) {
      if (!/^[\w-]+$/.test(String(generation || ""))) return;
      await request(
        "DELETE",
        bucket,
        JSON.stringify({ prefixes: [userPath(uid, generation)] }),
        "application/json",
      );
    }

    async function load(uid) {
      const manifest = await readManifest(uid);
      if (!manifest) return null;
      const docTemplates = {};
      for (const [key, path] of Object.entries(manifest.documents || {})) {
        if (!/^[a-z0-9_-]+$/i.test(key))
          throw new Error("Template storage manifest contains an invalid template key");
        docTemplates[key] = await download(uid, path);
      }
      let att = null;
      if (manifest.mail && manifest.mail.attachment) {
        const item = manifest.mail.attachment;
        att = {
          name: String(item.name || "attachment"),
          type: String(item.type || "application/octet-stream"),
          b64: await download(uid, item.path),
        };
      }
      return {
        docTemplates,
        mail: {
          html: String((manifest.mail && manifest.mail.html) || ""),
          signature: String((manifest.mail && manifest.mail.signature) || ""),
          att,
        },
        generation: manifest.generation,
      };
    }

    async function save(uid, assets) {
      const previous = await readManifest(uid);
      const generation =
        (globalThis.crypto && globalThis.crypto.randomUUID && globalThis.crypto.randomUUID()) ||
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      const prefix = userPath(uid, generation);
      const documents = {};
      const mail = (assets && assets.mail) || {};
      try {
        for (const [key, base64] of Object.entries((assets && assets.docTemplates) || {})) {
          if (!base64) continue;
          if (!/^[a-z0-9_-]+$/i.test(key))
            throw new Error("Invalid Word template type");
          const path = `${prefix}/documents/${key}.docx`;
          await request(
            "PUT",
            `${bucket}/${encoded(path)}`,
            toBytes(base64),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          );
          documents[key] = path;
        }
        let attachment = null;
        if (mail.att && mail.att.b64) {
          const path = `${prefix}/mail/attachment.bin`;
          const type = /^[\w.+-]+\/[\w.+-]+$/.test(mail.att.type || "")
            ? mail.att.type
            : "application/octet-stream";
          await request("PUT", `${bucket}/${encoded(path)}`, toBytes(mail.att.b64), type);
          attachment = {
            path,
            name: String(mail.att.name || "attachment"),
            type,
          };
        }
        const manifest = {
          version: 1,
          generation,
          documents,
          mail: {
            html: String(mail.html || ""),
            signature: String(mail.signature || ""),
            attachment,
          },
        };
        await request(
          "PUT",
          `${bucket}/${encoded(userPath(uid, "manifest.json"))}`,
          JSON.stringify(manifest),
          "application/json",
        );
        if (previous && previous.generation !== generation)
          await remove(uid, previous.generation).catch(() => {});
        return manifest;
      } catch (error) {
        await remove(uid, generation).catch(() => {});
        throw error;
      }
    }

    return { load, readManifest, save };
  }

  return { BUCKET, create, hasPayload, stripPayload };
});
