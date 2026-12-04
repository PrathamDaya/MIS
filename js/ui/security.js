(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MISUI = Object.assign(root.MISUI || {}, factory());
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  "use strict";

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  return { escapeHTML };
});
