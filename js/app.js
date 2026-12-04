const $ = (s) => document.querySelector(s),
  esc = window.MISUI.escapeHTML;
const UI_ICONS = {
  external:
    '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  history:
    '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  warning:
    '<path d="M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alarm:
    '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M5 3 2 6m17-3 3 3M8 3l1.5 2M16 3l-1.5 2"/>',
};
const uiIcon = (name) =>
  `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${UI_ICONS[name] || ""}</svg>`;
function askConfirm(message, options = {}) {
  const dlg = $("#confirm-dialog"),
    title = $("#confirm-title"),
    copy = $("#confirm-message"),
    groupsHost = $("#conflict-groups"),
    cancel = $("#confirm-cancel"),
    accept = $("#confirm-accept");
  if (!dlg || dlg.open) return Promise.resolve(false);
  title.textContent = options.title || "Confirm action";
  copy.textContent = message || "";
  groupsHost.replaceChildren();
  cancel.textContent = options.cancelLabel || "Cancel";
  accept.textContent = options.acceptLabel || "Continue";
  if (options.conflicts) {
    copy.hidden = true;
    const grouped = new Map();
    options.conflicts.forEach((item) => {
      const id = item.id == null ? "__settings" : String(item.id),
        entry = grouped.get(id) || { id, name: id === "__settings" ? "MIS settings" : item.name, fields: [] };
      entry.fields.push(item.field);
      grouped.set(id, entry);
    });
    grouped.forEach((entry, index) => {
      const section = document.createElement("section"),
        heading = document.createElement("h3"),
        fields = document.createElement("p"),
        choices = document.createElement("fieldset"),
        legend = document.createElement("legend"),
        groupName = `conflict-${index}`;
      section.className = "conflict-group";
      choices.dataset.groupId = entry.id;
      heading.textContent = entry.name;
      fields.textContent = `Changed fields: ${[...new Set(entry.fields)].join(", ")}`;
      legend.textContent = "Choose which version to keep";
      choices.append(legend);
      [["local", "Keep mine"], ["remote", "Use database version"]].forEach(([value, label], i) => {
        const control = document.createElement("input"),
          text = document.createElement("span"),
          line = document.createElement("label");
        control.type = "radio";
        control.name = groupName;
        control.value = value;
        control.checked = i === 0;
        text.textContent = label;
        line.append(control, text);
        choices.append(line);
      });
      section.append(heading, fields, choices);
      groupsHost.append(section);
    });
    accept.textContent = options.acceptLabel || "Merge changes";
  } else copy.hidden = false;
  return new Promise((resolve) => {
    const finish = (value) => {
      dlg.removeEventListener("close", onClose);
      cancel.removeEventListener("click", onCancel);
      accept.removeEventListener("click", onAccept);
      copy.hidden = false;
      resolve(value);
    };
    const onClose = () =>
      finish(options.conflicts ? dlg._confirmResult || false : dlg.returnValue === "accept");
    const onCancel = () => dlg.close("cancel");
    const onAccept = () => {
      dlg._confirmResult = options.conflicts
        ? Object.fromEntries(
            [...groupsHost.querySelectorAll("fieldset")].map((fieldset) => [
              fieldset.dataset.groupId,
              fieldset.querySelector('input[type="radio"]:checked')?.value || "local",
            ]),
          )
        : true;
      dlg.close("accept");
    };
    dlg.addEventListener("close", onClose, { once: true });
    cancel.addEventListener("click", onCancel, { once: true });
    accept.addEventListener("click", onAccept, { once: true });
    dlg._confirmResult = null;
    dlg.returnValue = "";
    dlg.showModal();
    (options.conflicts ? cancel : accept).focus();
  });
}
const M = window.MISLogic;
const templateRefs = () => ({
  documents: S.docTemplates || null,
  html: (S.mail && S.mail.html) || "",
  signature: (S.mail && S.mail.signature) || "",
  attachment: (S.mail && S.mail.att) || null,
});
const sameTemplateRefs = (left, right) =>
  !!left &&
  !!right &&
  left.documents === right.documents &&
  left.html === right.html &&
  left.signature === right.signature &&
  left.attachment === right.attachment;
function markTemplateAssetsDirty() {
  if (
    DB.templatesReady &&
    DB.templateRefs &&
    !sameTemplateRefs(DB.templateRefs, templateRefs())
  )
    DB.templatesDirty = true;
}
let zipLoadPromise = null;
function loadPizZip() {
  if (window.PizZip) return Promise.resolve(window.PizZip);
  if (!zipLoadPromise)
    zipLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = new URL("js/vendor/pizzip.min.js", document.baseURI).href;
      script.async = true;
      script.onload = () =>
        window.PizZip
          ? resolve(window.PizZip)
          : reject(new Error("Document support did not load"));
      script.onerror = () => reject(new Error("Document support did not load"));
      document.head.appendChild(script);
    }).catch((error) => {
      zipLoadPromise = null;
      throw error;
    });
  return zipLoadPromise;
}
async function preparePizZip(button) {
  if (window.PizZip) return window.PizZip;
  const label = button && button.textContent,
    status = $("#zip-status");
  if (button) {
    button.disabled = true;
    button.textContent = "Preparing…";
  }
  if (status) status.textContent = "Preparing…";
  try {
    return await loadPizZip();
  } catch (error) {
    toast("Could not prepare document support. Retry after reloading the page.");
    throw error;
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = label;
    }
    if (status) status.textContent = "";
  }
}
const searchText = (v) =>
  String(v ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const LTS = [
    "A+",
    "A",
    "A-",
    "BBB+",
    "BBB",
    "BBB-",
    "BB+",
    "BB",
    "BB-",
    "B+",
    "B",
    "B-",
    "C+",
    "C",
    "C-",
    "D",
  ],
  STS = ["A1+", "A1", "A2+", "A2", "A3+", "A3", "A4+", "A4", "D"];
const DEF = {
  lt: {
    "A-": "",
    "BB+": "B+",
    BB: "B+",
    "BB-": "B+",
    "B+": "B",
    B: "B-",
    "B-": "C+",
    "C+": "C",
    C: "C-",
    "C-": "C-",
    D: "D",
  },
  st: { "A4+": "A4", A4: "A4", D: "D" },
};
let S = { co: [], bk: [], map: DEF, inc: true },
  V = "mis",
  routeCaseId = null,
  F = {
    q: "",
    an: [],
    gh: "",
    lpFrom: "",
    lpTo: "",
    f: "all",
    rs: "live",
    tr: false,
    srt: "due",
    n: 120,
    start: 0,
    cols: {},
    mobileFilters: false,
    moreTotals: false,
  };
const ROUTE_VIEW = {
    all: "mis",
    ncd: "ncd",
    insights: "ins",
    deadlines: "dl",
    committee: "cmt",
  },
  VIEW_ROUTE = {
    mis: "all",
    ncd: "ncd",
    ins: "insights",
    dl: "deadlines",
    cmt: "committee",
  };
let viewRenderPending = Promise.resolve();
function transitionView() {
  const update = () => render(true),
    reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduced && document.startViewTransition) {
    try {
      const transition = document.startViewTransition(update);
      viewRenderPending = Promise.resolve(transition.updateCallbackDone).catch(
        () => {},
      );
      return viewRenderPending;
    } catch (e) {}
  }
  update();
  viewRenderPending = Promise.resolve();
  return viewRenderPending;
}
function goView(view) {
  const route = VIEW_ROUTE[view] || "all",
    hash = "#/" + route;
  if (location.hash === hash) {
    V = view;
    transitionView();
  } else location.hash = hash;
}
function applyRoute() {
  const raw = location.hash.replace(/^#\/?/, ""),
    match = raw.match(/^case\/(\d+)$/),
    view = ROUTE_VIEW[raw] || "mis",
    dlg = $("#dlg");
  routeCaseId = match ? +match[1] : null;
  if (location.hash === "")
    history.replaceState(
      null,
      "",
      location.pathname + location.search + "#/all",
    );
  if (!routeCaseId && dlg.open) {
    dlg.dataset.caseId = "";
    dlg.close();
  }
  V = match ? ROUTE_VIEW[F.returnViewRoute] || V : view;
  if (match) render(true);
  else transitionView();
  if (routeCaseId && DB.ready) {
    const c = co(routeCaseId);
    if (c && dlg.dataset.caseId !== String(c.id)) form(c);
  }
}
let caseDataVersion = 0,
  searchIndexVersion = -1,
  searchIndex = new Map(),
  lastRenderView = "";
const resetList = () => {
  F.n = 120;
  F.start = 0;
};
/* Case data is loaded only after Supabase Auth verifies the saved session. */

let cacheDbPromise, cacheDatabase;
function openMISCache() {
  if (!window.indexedDB) return Promise.resolve(null);
  if (!cacheDbPromise)
    cacheDbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("mis-cache-v1", 1);
      req.onupgradeneeded = () =>
        req.result.createObjectStore("snapshots", { keyPath: "uid" });
      req.onsuccess = () => {
        cacheDatabase = req.result;
        resolve(cacheDatabase);
      };
      req.onerror = () => reject(req.error);
    });
  return cacheDbPromise;
}
async function cacheWrite() {
  try {
    if (!DB.uid) return;
    const db = await openMISCache();
    if (!db) return;
    await new Promise((resolve, reject) => {
      const tx = db.transaction("snapshots", "readwrite");
      tx.objectStore("snapshots").put({
        uid: DB.uid,
        data: MISDBTemplates.stripPayload(DB.base || dbState()),
        templates: {
          docTemplates: S.docTemplates || {},
          mail: { html: (S.mail && S.mail.html) || "", signature: (S.mail && S.mail.signature) || "", att: (S.mail && S.mail.att) || null },
        },
        templatesDirty: !!DB.templatesDirty,
        version: DB.ver,
        savedAt: Date.now(),
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {}
}
async function cacheRead(uid) {
  try {
    const db = await openMISCache();
    if (!db) return null;
    return await new Promise((resolve, reject) => {
      const req = db.transaction("snapshots").objectStore("snapshots").get(uid);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return null;
  }
}
async function cacheDeleteUser(uid) {
  try {
    const db = await openMISCache();
    if (!db || !uid) return;
    await new Promise((resolve) => {
      const tx = db.transaction("snapshots", "readwrite");
      tx.objectStore("snapshots").delete(uid);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch (e) {}
}
function deleteMISCache() {
  try {
    if (cacheDatabase) cacheDatabase.close();
    cacheDatabase = null;
    cacheDbPromise = null;
    if (window.indexedDB) indexedDB.deleteDatabase("mis-cache-v1");
  } catch (e) {}
}
const save = () => {
  markTemplateAssetsDirty();
  caseDataVersion++;
  xPushSoon();
};
function rebuildSearchIndex() {
  if (searchIndexVersion === caseDataVersion) return;
  searchIndex = new Map(
    S.co.map((c) => [
      c.id,
      searchText(c.n + " " + c.an + " " + c.gh + " " + c.lt),
    ]),
  );
  searchIndexVersion = caseDataVersion;
}
const toast = (m, undo) => {
  const t = $("#toast"),
    isError =
      /(?:could(?:n't| not)|couldn’t|unable|failed|error|unavailable|blocked|invalid|not found|can't|cannot|missing|denied)/i.test(
        String(m),
      );
  t.replaceChildren(document.createTextNode(String(m)));
  if (undo) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "toast-undo";
    b.textContent = "Undo";
    b.addEventListener(
      "click",
      () => {
        clearTimeout(toast.t);
        undo();
      },
      { once: true },
    );
    t.appendChild(b);
  }
  t.dataset.state = isError ? "error" : "success";
  t.setAttribute("role", isError ? "alert" : "status");
  t.setAttribute("aria-live", isError ? "assertive" : "polite");
  t.setAttribute("aria-atomic", "true");
  t.classList.add("on");
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove("on"), 5000);
};
const cloneState = () => JSON.parse(JSON.stringify(S));
const toastUndo = (message, before) =>
  toast(message, () => {
    S = before;
    save();
    render();
    toast("Action undone");
  });
/* ---------- rating logic (mirrors check.xlsm Sheet1 / Sheet2) ---------- */
const gp = (s) => {
  const m = String(s || "").match(/IVR\s*([ABCD]+[+\-]?\d*\+?)/i);
  return m
    ? { g: m[1].toUpperCase(), ce: /\(CE\)/i.test(s), neg: /negative/i.test(s) }
    : null;
};
const isST = (g) =>
  (/\d|^D$/.test(g) && !LTS.includes(g)) || (g === "D" && false);
const norm = (s, kind) => {
  const p = gp(s);
  if (!p) return "";
  const inc = /INC|ISSUER/i.test(s);
  return `IVR ${p.g}${p.ce ? "(CE)" : ""}${kind === "lt" && p.g !== "D" && p.neg ? " /Negative" : ""}${inc ? "; ISSUER NOT COOPERATING" : ""}`;
};
const fmt = (g, kind, ce) =>
  g
    ? `IVR ${g}${ce ? "(CE)" : ""}${kind === "lt" && g !== "D" ? " /Negative" : ""}${S.inc ? "; ISSUER NOT COOPERATING" : ""}`
    : "";
const auto = (prev, kind) => {
  const p = gp(prev);
  if (!p) return "";
  const m = S.map[kind][p.g];
  return m ? fmt(m, kind, p.ce) : "";
};
const rank = (g, kind) => (kind === "lt" ? LTS : STS).indexOf(g);
const action = (prev, cur, kind) => {
  const a = gp(prev),
    b = gp(cur);
  if (!a || !b) return "";
  if (a.g === b.g) return "Reaffirmed";
  const x = rank(a.g, kind),
    y = rank(b.g, kind);
  return x >= 0 && y >= 0 && y < x ? "Upgraded" : "Downgraded";
};
const D0 = (d) => M.dateFromISO(d),
  iso = (d) => M.toISO(d);
const TODAY = D0(M.todayInTimezone());
$("#today").textContent = TODAY.toLocaleDateString("en-IN", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const due = (c) => (c.lp ? D0(M.addCalendarYears(c.lp, 1)) : null);
const over = (c) => {
  const d = due(c);
  return d ? Math.round((TODAY - d) / 864e5) : null;
};
const fd = (s) => M.formatDate(s);
const words = (n) => {
  const o = [
      "Zero",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ],
    t = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];
  const two = (n) =>
      n < 20 ? o[n] : t[(n / 10) | 0] + (n % 10 ? " " + o[n % 10] : ""),
    w = (n) => {
      if (!n) return "";
      let r = "";
      for (const [v, l] of [
        [1e7, "Crore"],
        [1e5, "Lakh"],
        [1e3, "Thousand"],
      ])
        if (n >= v) {
          r += w((n / v) | 0) + " " + l + " ";
          n %= v;
        }
      if (n >= 100) {
        r += o[(n / 100) | 0] + " Hundred ";
        n %= 100;
      }
      if (n) r += two(n);
      return r.trim();
    };
  return w(n) || "Zero";
};
const amtWords = (a) => {
  if (a === "" || a == null || !Number.isFinite(Number(a))) return "";
  const units = Math.round(Number(a) * 100);
  if (units < 0) return "";
  const crore = Math.floor(units / 100),
    lakhs = units % 100,
    parts = [];
  if (crore) parts.push(words(crore) + " Crore");
  if (lakhs) parts.push(words(lakhs) + (lakhs === 1 ? " Lakh" : " Lakhs"));
  return "Rupees " + (parts.join(" and ") || "Zero") + " only";
};
/* ---------- views ---------- */
const stat = (c) => {
  const o = over(c);
  return c.w
    ? ["Withdrawn", "nu"]
    : c.tr
      ? ["Transferred", "nu"]
      : o == null
        ? ["No PR date", "nu"]
        : o > 0
          ? [o + "d overdue", "bad"]
          : o >= -30
            ? ["Due in " + -o + "d", "warn"]
            : ["Due in " + -o + "d", "ok"];
};
const prDone = (c) => M.isPrDone(c),
  prPending = (c) => M.isPrPending(c);
function list() {
  rebuildSearchIndex();
  let r = S.co.filter((c) => {
    if (V === "ncd" && !M.viewMembership(c).includes("NCD")) return false;
    if ((F.rs === "live" && c.tr) || (F.rs === "tr" && !c.tr)) return false;
    if (F.an.length && !F.an.includes(c.an)) return false;
    if (F.gh && c.gh !== F.gh) return false;
    if (F.lpFrom && F.lpTo && F.lpFrom > F.lpTo) return false;
    const lastPr = M.toISO(c.lp) || M.parseImportDate(c.lp);
    if (
      (F.lpFrom && (!lastPr || lastPr < F.lpFrom)) ||
      (F.lpTo && (!lastPr || lastPr > F.lpTo))
    )
      return false;
    const o = over(c);
    if (F.f === "over" && !(o > 0)) return false;
    if (F.f === "soon" && !(o != null && o <= 0 && o >= -30)) return false;
    if (F.f === "open" && !prPending(c)) return false;
    if ((F.rs === "live" && c.w) || (F.rs === "w" && !c.w)) return false;
    if (F.f === "done" && !prDone(c)) return false;
    if (F.f === "mail" && !dueM(c).length) return false;
    if (F.f === "fu" && !(c.fu && c.fu <= iso(TODAY))) return false;
    if (F.f === "bk" && !S.bk.find((b) => b.id === c.id)) return false;
    if (F.cdf && M.committeeDateForDisplay(c) !== F.cdf) return false;
    const cf = F.cols || {},
      cm = (k, v) => !cf[k] || searchText(v).includes(searchText(cf[k])),
      status = stat(c)[0];
    if (
      !cm("company", c.n) ||
      !cm("amount", c.a) ||
      !cm("lastpr", c.lp) ||
      !cm("status", status) ||
      !cm("lt", c.lt) ||
      !cm("st", c.st)
    )
      return false;
    const q = searchText(F.q);
    return !q || (searchIndex.get(c.id) || "").includes(q);
  });
  const k = {
    due: (c) => -(over(c) ?? -1e9),
    name: (c) => c.n.toLowerCase(),
    amt: (c) => -(c.a || 0),
    cd: (c) => c.cd || "9",
  }[F.srt];
  r.sort((a, b) => (k(a) > k(b) ? 1 : k(a) < k(b) ? -1 : 0));
  return r;
}
function mis() {
  const sc0 = S.co.filter((c) =>
      M.viewMembership(c).includes(V === "ncd" ? "NCD" : "All"),
    ),
    act = sc0.filter((c) => !c.tr && !c.w),
    ov = act.filter((c) => over(c) > 0).length,
    so = act.filter((c) => {
      const o = over(c);
      return o != null && o <= 0 && o >= -30;
    }).length;
  const an = [...new Set(sc0.map((c) => c.an).filter(Boolean))].sort(),
    gh = [...new Set(sc0.map((c) => c.gh).filter(Boolean))].sort(),
    L = list(),
    bs = new Set(S.bk.map((b) => b.id)),
    nt = sc0.filter((c) => c.tr && !c.w).length,
    nw = sc0.filter((c) => c.w).length,
    fa =
      F.q ||
      F.cdf ||
      F.an.length ||
      F.gh ||
      F.lpFrom ||
      F.lpTo ||
      Object.values(F.cols || {}).some(Boolean) ||
      F.f !== "all" ||
      F.rs !== "live",
    invalidPrRange = F.lpFrom && F.lpTo && F.lpFrom > F.lpTo,
    hid =
      (invalidPrRange
        ? "<span>Last PR start date must be on or before its end date. </span>"
        : "") +
      (F.rs === "live" && (nt || nw)
        ? `<span>${nt} transferred and ${nw} withdrawn case(s) are hidden by Status. </span>`
        : "") +
      (fa
        ? '<button class="btn" id="clrf" style="padding:2px 10px">Clear filters</button> '
        : "");
  const advancedFilterCount = F.an.length + (F.lpFrom || F.lpTo ? 1 : 0),
    advancedFilters =
      '<details id="advanced-case-filters" class="advanced-case-filters"><summary class="btn">' +
      (advancedFilterCount
        ? "Analysts + Last PR (" + advancedFilterCount + ")"
        : "Analysts + Last PR") +
      '</summary><div class="case-advanced-filter-panel"><div><b>Analysts</b><div class="analyst-checks" role="group" aria-label="Filter by analyst">' +
      an
        .map(
          (x) =>
            '<label><input type="checkbox" data-an-filter value="' +
            esc(x) +
            '" ' +
            (F.an.includes(x) ? "checked" : "") +
            "> " +
            esc(x) +
            "</label>",
        )
        .join("") +
      '</div></div><div class="date-range-filter"><label>Last PR from<input type="date" id="lp-from" value="' +
      esc(F.lpFrom) +
      '"></label><label>Last PR to<input type="date" id="lp-to" value="' +
      esc(F.lpTo) +
      '"></label></div><div class="advanced-filter-actions"><button class="btn" type="button" id="advanced-filter-clear">Clear these filters</button></div></div></details>';
  if (L.length > 300 && F.start >= L.length)
    F.start = Math.max(0, Math.floor((L.length - 1) / 300) * 300);
  const visible =
    L.length > 300 ? L.slice(F.start, F.start + 300) : L.slice(0, F.n);
  let cardOrder = 0;
  const sc = (k, n, l) =>
    `<div class="st ${F.f === k ? "on" : ""}" data-f="${k}" style="--motion-index:${Math.min(cardOrder++, 7)}"><b>${n}</b><span>${l}</span></div>`;
  return `${bn()}<div class="stats primary-stats">${sc("all", act.length, "Active cases")}${sc("over", ov, "Overdue for PR")}${sc("soon", so, "Due in 30 days")}${sc("open", act.filter(prPending).length, "PR pending")}</div>
 <details class="secondary-stats" ${F.moreTotals || window.matchMedia("(min-width:761px)").matches ? "open" : ""}><summary>More totals</summary><div class="stats">${sc("done", act.filter(prDone).length, "PR done")}${sc("mail", act.filter((c) => dueM(c).length).length, "Mails due")}${sc("bk", S.bk.length, "In committee basket")}${sc("fu", sc0.filter((c) => c.fu && c.fu <= iso(TODAY) && !c.tr).length, "Follow-ups due")}</div></details>
 <div class="bar case-toolbar ${F.mobileFilters ? "mobile-filters-open" : ""}"><input type="search" id="q" placeholder="Search company, analyst, rating…" value="${esc(F.q)}"><button class="btn mobile-filter-toggle" id="toggleFilters" type="button" aria-expanded="${F.mobileFilters ? "true" : "false"}" aria-controls="case-filters">${F.mobileFilters ? "Hide filters" : "Filters"}</button>


 ${advancedFilters}
 <select id="gh"><option value="">All group heads</option>${gh.map((x) => `<option ${F.gh === x ? "selected" : ""}>${esc(x)}</option>`)}</select>
 <select id="rs" aria-label="Status"><option value="live">Status: live</option><option value="tr" ${F.rs === "tr" ? "selected" : ""}>Status: transferred</option><option value="w" ${F.rs === "w" ? "selected" : ""}>Status: withdrawn</option><option value="all" ${F.rs === "all" ? "selected" : ""}>Status: all</option></select><select id="srt"><option value="due">Sort: most overdue</option><option value="name" ${F.srt === "name" ? "selected" : ""}>Sort: name</option><option value="amt" ${F.srt === "amt" ? "selected" : ""}>Sort: amount</option><option value="cd" ${F.srt === "cd" ? "selected" : ""}>Sort: committee date</option></select>
 <button class="btn" id="paste">Paste list…</button><button class="btn p" id="bulk-transfer" title="Mark selected filtered cases as Transferred in this dashboard">Bulk transfer</button>${F.f === "mail" ? '<button class="btn p" id="zdue">Download due drafts (.zip)</button>' : ""}</div><div class="mut case-hint">${hid}Tap a company to edit it. Select cases for committee actions or bulk transfer.</div>
 <div class="tw ${F.mobileFilters ? "mobile-filters-open" : ""}" id="case-filters"><table class="mis-table"><colgroup><col><col><col><col><col><col><col><col><col><col></colgroup><thead><tr><th><input type="checkbox" id="sa" ${L.length && L.every((c) => bs.has(c.id)) ? "checked" : ""} title="Select / deselect everything shown"></th><th>Company<input class="col-filter" type="search" data-col-filter="company" value="${esc((F.cols || {}).company || "")}" placeholder="Filter" title="Filter company"></th><th class="num">₹ Cr<input class="col-filter" type="search" data-col-filter="amount" value="${esc((F.cols || {}).amount || "")}" placeholder="Filter" title="Filter amount"></th><th>Analyst</th><th>Last PR</th><th>PR status<input class="col-filter" type="search" data-col-filter="status" value="${esc((F.cols || {}).status || "")}" placeholder="Filter" title="Filter PR status"></th><th>LT<input class="col-filter" type="search" data-col-filter="lt" value="${esc((F.cols || {}).lt || "")}" placeholder="Filter" title="Filter LT rating"></th><th>ST<input class="col-filter" type="search" data-col-filter="st" value="${esc((F.cols || {}).st || "")}" placeholder="Filter" title="Filter ST rating"></th><th>Committee<input class="col-filter" type="date" id="cdf" value="${esc(F.cdf || "")}" aria-label="Filter by committee date"></th><th>Mail</th></tr></thead><tbody>
 ${
   visible
     .map((c) => {
       const [t, k] = stat(c),
         inb = S.bk.some((b) => b.id === c.id);
       return `<tr class="r" data-id="${esc(c.id)}"><td><input type="checkbox" data-b="${esc(c.id)}" ${inb ? "checked" : ""} title="Add to committee basket" aria-label="Add ${esc(c.n)} to committee basket"></td><td data-e="${esc(c.id)}">${esc(c.n)} <a href="${ilink(c.n)}" target="_blank" rel="noopener" class="tag ac" style="text-decoration:none" aria-label="Open ${esc(c.n)} on Infomerics website">${uiIcon("external")}</a> <button class="btn case-history" data-history="${esc(c.id)}" type="button" title="Open case history">${uiIcon("history")}<span>History</span></button>${c.ncd ? ' <span class="tag ac">NCD</span>' : ""}${c.nt ? ` <span class="case-note" title="${esc(c.nt)}" aria-label="Has notes">${uiIcon("note")}</span>` : ""}<div class="mut" style="font-weight:400;font-size:12px">${esc(c.gh)}</div></td><td class="num">${esc(c.a ?? "–")}</td><td>${esc(c.an)}</td><td>${fd(c.lp)}</td><td><span class="tag ${k}">${t}</span></td><td class="rt">${esc(c.lt.replace("; ISSUER NOT COOPERATING", "") || "–")}</td><td class="rt">${esc(c.st.replace("; ISSUER NOT COOPERATING", "") || "–")}</td><td>${fd(M.committeeDateForDisplay(c))}</td><td style="white-space:nowrap"><button class="btn" data-mail="${esc(c.id)}" style="padding:3px 8px" aria-label="Open checklist / reminder mail for ${esc(c.n)}" title="Checklist / reminder mail">${uiIcon("mail")}</button> ${mst(c)}</td></tr>`;
     })
     .join("") ||
   `<tr><td colspan="11" class="empty">No cases match these filters.</td></tr>`
 }</tbody></table></div>
 <div class="mobile-list">${
   visible
     .map((c) => {
       const [t, k] = stat(c),
         inb = S.bk.some((b) => b.id === c.id),
         lt = c.lt.replace("; ISSUER NOT COOPERATING", "") || "–",
         st = c.st.replace("; ISSUER NOT COOPERATING", "") || "–";
       return `<article class="mobile-case" data-id="${esc(c.id)}"><div class="mobile-case-flags"><label><input type="checkbox" data-b="${esc(c.id)}" ${inb ? "checked" : ""} aria-label="Add ${esc(c.n)} to committee basket"> Committee</label></div><div class="mobile-company-row"><button type="button" class="mobile-company-name" data-e="${esc(c.id)}">${esc(c.n)}</button><a href="${ilink(c.n)}" target="_blank" rel="noopener noreferrer" class="mobile-company-link" aria-label="Open ${esc(c.n)} on Infomerics">${uiIcon("external")}</a> <button class="btn case-history" data-history="${esc(c.id)}" type="button" title="Open case history">${uiIcon("history")}<span>History</span></button>${c.ncd ? '<span class="tag ac">NCD</span>' : ""}${c.nt ? `<span class="case-note" title="${esc(c.nt)}" aria-label="Has notes">${uiIcon("note")}</span>` : ""}</div><div class="mobile-case-subtitle">${esc(c.gh || "")}</div><div class="mobile-case-summary"><div><span>Analyst</span><b>${esc(c.an || "–")}</b></div><div><span>Exposure</span><b>${c.a == null ? "–" : esc(c.a) + " Cr"}</b></div><div><span>Last PR</span><b>${fd(c.lp) || "–"}</b></div></div><div class="mobile-rating-row"><span class="tag ${k}">${esc(t)}</span><span class="tag nu">LT ${esc(lt)}</span><span class="tag nu">ST ${esc(st)}</span>${mst(c)}</div><details class="mobile-case-details"><summary>More case details</summary><dl><div><dt>Committee</dt><dd>${fd(M.committeeDateForDisplay(c)) || "–"}</dd></div><div><dt>Follow-up</dt><dd>${fd(c.fu) || "–"}</dd></div><div><dt>Group head</dt><dd>${esc(c.gh || "–")}</dd></div></dl></details><div class="mobile-case-actions"><button class="btn case-history" data-history="${esc(c.id)}" type="button">${uiIcon("history")}<span>History</span></button><button class="btn" data-mail="${esc(c.id)}" type="button" aria-label="Open mail checklist for ${esc(c.n)}">${uiIcon("mail")}<span>Mail</span></button></div></article>`;
     })
     .join("") || `<p class="mobile-empty">No cases match these filters.</p>`
 }</div>
 <div class="bar" style="margin-top:12px"><span class="mut">Showing ${L.length > 300 ? `${(F.start || 0) + 1}–${Math.min((F.start || 0) + visible.length, L.length)}` : visible.length} of ${L.length}</span>${L.length > 300 ? `${F.start ? '<button class="btn" id="window-prev">Previous 300</button>' : ""}${F.start + 300 < L.length ? '<button class="btn" id="window-next">Next 300</button>' : ""}` : L.length > F.n ? '<button class="btn" id="more">Show more</button>' : ""}</div>`;
}
const cur = (c, b, k) =>
  b[k] === "-" ? "" : b[k] ? fmt(b[k], k, gp(c[k])?.ce) : auto(c[k], k);
function cmt() {
  const items = S.bk
    .map((b) => ({ b, c: S.co.find((c) => c.id === b.id) }))
    .filter(
      (x) =>
        x.c &&
        M.viewMembership({ ...x.c, inCommittee: true }).includes("Committee"),
    );
  const opt = (arr, v) =>
    `<option value="">Auto (rule)</option><option value="-" ${v === "-" ? "selected" : ""}>None</option>${arr.map((g) => `<option value="${esc(g)}" ${v === g ? "selected" : ""}>${esc(g)}</option>`)}`;
  return `<div class="panel"><h2>Generate documents for ${items.length} selected case${items.length === 1 ? "" : "s"}</h2><div class="gen">
 <button class="btn p" id="genbundle" ${items.length ? "" : "disabled"}>Generate selected documents…</button>
 <button class="btn" id="cp" ${items.length ? "" : "disabled"}>Copy committee brief</button><button class="btn" id="csv" ${items.length ? "" : "disabled"}>Export as check sheet (.csv)</button><button class="btn" id="mdone" ${items.some((x) => !prDone(x.c)) ? "" : "disabled"}>Record PR date…</button><button class="btn" id="rt">Update Word templates…</button><button class="btn" id="prt">Print / save as PDF</button><button class="btn p" id="bmail" ${items.length ? "" : "disabled"}>${uiIcon("mail")}<span>Mails for these cases…</span></button><button class="btn p" id="held" ${items.length ? "" : "disabled"}>Committee held: start timers…</button></div>
 <div class="bar" style="margin:12px 0 0"><label><b>Committee date</b> <input type="date" data-cd value="${esc(M.toISO(S.lcd) || "")}"></label><span class="mut">applies to all ${items.length} case(s) below</span></div><p class="mut" style="margin:10px 0 0;font-size:12px">Select one or more document types above. The ZIP contains Company / INC _ MMMYY, with Rating Note in Rating Pack, Rating Letter and Press Release in Post Rating Process, and an empty Rating Process folder.
 <label style="margin-left:8px"><input type="checkbox" id="inc" ${S.inc ? "checked" : ""}> Add “ISSUER NOT COOPERATING”</label></p></div>
 <div class="cases">${
   items
     .map(({ b, c }) => {
       const cl = cur(c, b, "lt"),
         cs = cur(c, b, "st"),
         al = action(c.lt, cl, "lt"),
         as = action(c.st, cs, "st"),
         kc = (x) =>
           x === "Downgraded" ? "bad" : x === "Upgraded" ? "ok" : "nu";
       return `<div class="case"><div><h3>${esc(c.n)} <a href="${ilink(c.n)}" target="_blank" rel="noopener" class="tag ac" style="text-decoration:none" aria-label="Open ${esc(c.n)} on Infomerics website">${uiIcon("external")}</a></h3><div class="mut">₹ ${esc(c.a ?? "–")} Cr · ${esc(c.an)} · Last PR ${fd(c.lp)} · <b>Committee ${fd(M.committeeDateForDisplay(c))}</b></div></div>
 <div class="pair"><span class="mut">LT</span><span class="rt">${esc(c.lt || "–")} → <b>${esc(cl || "–")}</b> ${al ? `<span class="tag ${kc(al)}">${al}</span>` : ""}</span><span class="mut">ST</span><span class="rt">${esc(c.st || "–")} → <b>${esc(cs || "–")}</b> ${as ? `<span class="tag ${kc(as)}">${as}</span>` : ""}</span></div>
 <div style="display:grid;gap:6px"><select data-o="lt" data-id="${esc(c.id)}" title="Decide current LT">${opt(LTS, b.lt)}</select><select data-o="st" data-id="${esc(c.id)}" title="Decide current ST">${opt(STS, b.st)}</select><button class="btn d" data-rm="${esc(c.id)}">Remove</button></div>
 <div class="say"><b>Say in committee:</b> ${esc(say(c, cl, cs, al, as))}</div></div>`;
     })
     .join("") ||
   `<div class="empty panel">No cases yet. Tick the checkbox in the first column of the MIS table to add cases here.</div>`
 }</div>`;
}
const say = (c, cl, cs, al, as) => {
  const p = [];
  if (c.lt || cl)
    p.push(
      `LT: ${c.lt ? c.lt.split(";")[0] : "new"} → ${cl ? cl.split(";")[0] : "none"} (${al || "n/a"})`,
    );
  if (c.st || cs)
    p.push(
      `ST: ${c.st ? c.st.split(";")[0] : "new"} → ${cs ? cs.split(";")[0] : "none"} (${as || "n/a"})`,
    );
  return `${c.n}, ₹${esc(c.a ?? "–")} Cr. ${p.join("; ")}.`;
};
const co = (id) => S.co.find((c) => c.id === id);
const ttl = () => {
  const A = S.co.filter((c) => !c.tr && !c.w).length,
    T = {
      mis: ["All cases", A + " active · " + S.co.length + " in total"],
      ncd: [
        "NCD cases",
        S.co.filter((c) => c.ncd && !c.tr && !c.w).length + " active NCD cases",
      ],
      ins: ["Insights", "Exposure, ratings and workload at a glance"],
      dl: [
        "Deadlines",
        "Rating Letter, Press Release and website upload after each committee",
      ],
      cmt: ["Committee", S.bk.length + " case(s) selected"],
    }[V] || ["", ""];
  return `<div class="ttl"><h2>${T[0]}</h2><p>${T[1]}</p></div>`;
};
function setB(ids, on, message) {
  ids = [...new Set(ids)];
  if (!ids.length) return;
  const before = cloneState();
  S.bk = S.bk.filter((b) => !ids.includes(b.id));
  if (on) ids.forEach((id) => S.bk.push({ id, lt: "", st: "" }));
  save();
  render();
  if (message || ids.length > 1)
    toastUndo(
      message || "Committee selection updated for " + ids.length + " cases",
      before,
    );
}
function applyCd(v) {
  if (!v) return;
  const targets = S.bk
    .map((b) => co(b.id))
    .filter((c) => c && !prDone(c) && !c.tr && !c.w);
  if (!targets.length)
    return toast("Select pending cases in the committee basket first");
  const before = cloneState();
  S.lcd = v;
  targets.forEach((c) => {
    c.cd = v;
  });
  save();
  render();
  toastUndo(
    "Committee date " +
      fd(v) +
      " set for " +
      targets.length +
      " selected case(s)",
    before,
  );
}
function deadlineBar() {
  const sb = $("#sel"),
    n = (F.ds && F.ds.size) || 0;
  sb.hidden = !n;
  if (sb.hidden) return;
  sb.innerHTML = `<b>${n} case${n === 1 ? "" : "s"} selected</b><label>Date <input type="date" id="bdt" value="${esc(F.bulkDate || iso(NOW()))}"></label><button class="btn" id="deadline-sd">Set client sent date</button><button class="btn p" id="deadline-ud">Set website upload date</button><button class="btn" id="deadline-mail">${uiIcon("mail")}<span>Mail drafts</span></button><button class="btn" id="deadline-clear">Clear selection</button>`;
}
function bar() {
  if (V === "dl") {
    deadlineBar();
    return;
  }
  const sb = $("#sel"),
    n = S.bk.length;
  sb.hidden = !n || V === "cmt" || V === "ins";
  if (sb.hidden) return;
  sb.innerHTML = `<b>${n} selected</b><label>Committee date <input type="date" data-cd value="${esc(M.toISO(S.lcd) || "")}"></label><button class="btn" id="bmail2">${uiIcon("mail")}<span>Mails</span></button><button class="btn p review-button" id="gocm" type="button" aria-label="Review selected cases in Committee"><span class="svg-wrapper-1" aria-hidden="true"><span class="svg-wrapper"><svg viewBox="0 0 24 24"><path fill="none" d="M0 0h24v24H0z"></path><path fill="currentColor" d="M1.946 9.315c-.522-.174-.527-.455.01-.634l19.087-6.362c.529-.176.832.12.684.638l-5.454 19.086c-.15.529-.455.547-.679.045L12 14l6-8-8 6-8.054-2.685z"></path></svg></span></span><span>Review in Committee</span></button><button class="btn" id="clr">Clear</button>`;
}
function pasteDlg() {
  const dlg = $("#dlg");
  dlg.innerHTML = `<div class="dh">Add cases by pasting names</div><div class="db"><label class="f">One company per line (from your agenda or an Excel column)<textarea id="pl" rows="10"></textarea></label></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Add to basket</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const n1 = (x) =>
        x
          .split("\t")[0]
          .toLowerCase()
          .replace(/^\s*(\d+[.)]|[-•*])\s*/, "")
          .replace(/[^a-z0-9& ]/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      ids = [],
      miss = [];
    $("#pl")
      .value.split("\n")
      .map(n1)
      .filter(Boolean)
      .forEach((l) => {
        const c =
          S.co.find((c) => n1(c.n) === l) ||
          (l.length >= 4
            ? S.co.find((c) => {
                const n = n1(c.n);
                return n.includes(l) || l.includes(n);
              })
            : null);
        c ? ids.push(c.id) : miss.push(l);
      });
    const message =
      ids.length +
      " added" +
      (miss.length
        ? ", not found: " +
          miss.slice(0, 3).join(", ") +
          (miss.length > 3 ? "…" : "")
        : "");
    dlg.close();
    setB(ids, true, message);
  };
}
function syncNavIndicator() {
  const nav = $("#primary-nav"),
    indicator = nav && nav.querySelector(".nav-indicator"),
    active = nav && nav.querySelector("button[data-v].on");
  if (!nav || !indicator || !active) return;
  const n = nav.getBoundingClientRect(),
    a = active.getBoundingClientRect();
  if (!n.width || !a.width) return;
  const x = a.left - n.left + nav.scrollLeft,
    y = a.top - n.top + nav.scrollTop,
    w = a.width,
    h = a.height,
    oldX = Number(indicator.dataset.x) || 0,
    oldY = Number(indicator.dataset.y) || 0,
    oldW = parseFloat(indicator.style.width) || w,
    oldH = parseFloat(indicator.style.height) || h,
    from =
      "translate(" +
      oldX +
      "px," +
      oldY +
      "px) scale(" +
      oldW / w +
      "," +
      oldH / h +
      ")",
    to = "translate(" + x + "px," + y + "px)",
    reduced =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  indicator.style.width = w + "px";
  indicator.style.height = h + "px";
  indicator.dataset.x = String(x);
  indicator.dataset.y = String(y);
  if (reduced || !indicator.animate || !indicator.dataset.ready) {
    indicator.style.transform = to;
    indicator.dataset.ready = "true";
    return;
  }
  const animation = indicator.animate(
    [{ transform: from }, { transform: to }],
    { duration: 280, easing: "cubic-bezier(.2,1.25,.4,1)" },
  );
  indicator.style.transform = to;
  animation.onfinish = () => animation.cancel();
}
function syncNavBadges() {
  document.querySelectorAll("#primary-nav button[data-v]").forEach((b) => {
    const badge = b.querySelector(".tag");
    if (!badge) return;
    badge.classList.toggle("badge-dots", b.dataset.v === V);
    badge.setAttribute("aria-label", badge.textContent.trim() + " items");
  });
}
function animateViewEntrance() {
  const view = $("#app .view-enter"),
    m = window.MISMotion;
  if (
    !view ||
    !m ||
    (window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  )
    return;
  const blocks = Array.from(view.children).filter(
      (el) =>
        !el.classList.contains("stats") &&
        !el.classList.contains("secondary-stats"),
    ),
    cards = view.querySelectorAll(".stats .st");
  if (blocks.length)
    m.animate(
      blocks,
      { opacity: [0, 1], y: [7, 0] },
      { duration: 0.2, ease: "easeOut", delay: m.stagger(0.012) },
    );
  if (cards.length)
    m.animate(
      cards,
      { opacity: [0, 1], y: [7, 0], scale: [0.99, 1] },
      { duration: 0.2, ease: "easeOut", delay: m.stagger(0.018) },
    );
}
function nodeKey(n) {
  if (n.nodeType !== 1) return "";
  for (const k of ["id", "data-id", "data-b", "data-v", "data-f", "data-dock"])
    if (n.hasAttribute(k)) return k + ":" + n.getAttribute(k);
  return "";
}
function sameNode(a, b) {
  return (
    a.nodeType === b.nodeType && (a.nodeType !== 1 || a.tagName === b.tagName)
  );
}
function morphChildren(a, b) {
  const old = [...a.childNodes],
    fresh = [...b.childNodes],
    used = new Set(),
    keyed = new Map();
  old.forEach((n) => {
    const k = nodeKey(n);
    if (k) keyed.set(k, n);
  });
  const next = [];
  for (const n of fresh) {
    const k = nodeKey(n);
    let match = k ? keyed.get(k) : null;
    if (match && (!sameNode(match, n) || used.has(match))) match = null;
    if (!match && !k)
      match = old.find((x) => !used.has(x) && !nodeKey(x) && sameNode(x, n));
    if (match) {
      used.add(match);
      next.push(morphNode(match, n));
    } else next.push(n);
  }
  for (const n of old) if (!used.has(n) && n.parentNode === a) n.remove();
  for (let i = 0; i < next.length; i++) {
    const at = a.childNodes[i];
    if (at !== next[i]) a.insertBefore(next[i], at || null);
  }
}
function morphNode(a, b) {
  if (!sameNode(a, b)) return b;
  if (a.nodeType === 3 || a.nodeType === 8) {
    if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue;
    return a;
  }
  const attrs = new Map([...b.attributes].map((x) => [x.name, x.value]));
  for (const x of [...a.attributes])
    if (!attrs.has(x.name)) a.removeAttribute(x.name);
  for (const [k, v] of attrs) if (a.getAttribute(k) !== v) a.setAttribute(k, v);
  morphChildren(a, b);
  if (a instanceof HTMLInputElement) {
    if (a.type === "checkbox" || a.type === "radio") a.checked = b.checked;
    else if (a !== document.activeElement) a.value = b.value;
  }
  if (a instanceof HTMLTextAreaElement && a !== document.activeElement)
    a.value = b.value;
  if (a instanceof HTMLSelectElement) a.value = b.value;
  return a;
}
function updateView(host, html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  morphChildren(host, template.content);
}
document.addEventListener("mis-motion-ready", () => {
  syncNavIndicator();
  animateViewEntrance();
});
function render(animate = false) {
  const host = $("#app");
  updateAuthAction();
  dbadge();
  if (!DB.cfg()) {
    host.innerHTML =
      '<section class="panel auth-required"><h2>Sign in required</h2><p class="mut">Sign in to view your cases. Your account only shows its own case list.</p><button class="btn p" id="login-now" type="button">Sign in to Pratham MIS</button></section>';
    $("#add").disabled = true;
    ["#xs", "#imp", "#bk"].forEach((q) => {
      const b = $(q);
      if (b) b.disabled = true;
    });
    ["#nc", "#dc", "#bc"].forEach((q) => {
      const b = $(q);
      if (b) b.hidden = true;
    });
    return;
  }
  if (!DB.ready) {
    host.innerHTML =
      '<section class="panel auth-required"><h2>' +
      (DB.loadError ? "Could not load cases" : "Loading cases…") +
      '</h2><p class="mut">' +
      (DB.loadError
        ? "Check your connection and retry."
        : "Supabase is checking your signed-in account.") +
      '</p><button class="btn p" id="retry-load" type="button">Retry database connection</button>' +
      (!DB.loadError
        ? '<div class="loading-skeleton" aria-hidden="true"><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div></div>'
        : "") +
      "</section>";
    $("#add").disabled = true;
    ["#xs", "#imp", "#bk"].forEach((q) => {
      const b = $(q);
      if (b) b.disabled = true;
    });
    ["#nc", "#dc", "#bc"].forEach((q) => {
      const b = $(q);
      if (b) b.hidden = true;
    });
    return;
  }
  $("#add").disabled = false;
  ["#xs", "#imp", "#bk"].forEach((q) => {
    const b = $(q);
    if (b) b.disabled = false;
  });
  ["#nc", "#bc"].forEach((q) => {
    const b = $(q);
    if (b) b.hidden = false;
  });
  const oldMore = $("#app .secondary-stats");
  if (oldMore) F.moreTotals = oldMore.open;
  const view =
    ttl() +
    (V === "dl" ? "" : al()) +
    (V === "cmt" ? cmt() : V === "ins" ? ins() : V === "dl" ? dl() : mis());
  if (animate) host.innerHTML = '<div class="view-enter">' + view + "</div>";
  else updateView(host, view);
  if (routeCaseId && DB.ready && !$("#dlg").open) {
    const c = co(routeCaseId);
    if (c && $("#dlg").dataset.caseId !== String(c.id)) form(c);
  }
  $("#bc").textContent = S.bk.length;
  $("#nc").textContent = S.co.filter((c) => c.ncd && !c.tr).length;
  $("#add .button-label").textContent =
    V === "ncd" ? "Add NCD company" : "Add company";
  document.querySelectorAll("#primary-nav button[data-v]").forEach((b) => {
    const active = b.dataset.v === V;
    b.classList.toggle("on", active);
    b.setAttribute("aria-current", active ? "page" : "false");
  });
  syncNavBadges();
  bar();
  dbadge();
  requestAnimationFrame(() => {
    syncNavIndicator();
    if (animate) animateViewEntrance();
  });
}
/* ---------- downloads ---------- */
function out(name, data) {
  const type = name.endsWith(".zip")
    ? "application/zip"
    : name.endsWith(".vbs")
      ? "text/plain;charset=utf-8"
      : "application/octet-stream";
  const blob = data instanceof Blob ? data : new Blob([data], { type }),
    URLApi = window.URL;
  if (!URLApi || typeof URLApi.createObjectURL !== "function")
    throw new Error("This browser does not support file downloads");
  const url = URLApi.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  try {
    a.click();
  } finally {
    setTimeout(() => a.remove(), 1000);
    setTimeout(() => URLApi.revokeObjectURL(url), 60000);
  }
}
const clean = (s) =>
  s
    .replace(/[\\\/:*?"<>|]/g, "_")
    .trim()
    .replace(/[. ]+$/, "");
const PARTS = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/,
  PH = /\{\s*\{\s*([^{}]*?)\s*\}\s*\}/g;
function mailDates(c) {
  const dates = ["m1", "r1", "r2"]
    .map((k) => (c.ml && c.ml.d && c.ml.d[k]) || (c.md && c.md[k]) || "")
    .filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))
    .sort();
  const f = dates.map((x) =>
    D0(x).toLocaleDateString("en-US", {
      month: "long",
      day: "2-digit",
      year: "numeric",
    }),
  );
  if (!f.length) return "–";
  if (f.length === 1) return f[0];
  if (f.length === 2) return f[0] + " and " + f[1];
  return f.slice(0, -1).join(", ") + ", and " + f[f.length - 1];
}
function needsNoOutlook(cl, cs) {
  const ratings = [cl, cs].filter(Boolean);
  return (
    ratings.some((r) => {
      const p = gp(r);
      return (
        p && p.g === "D" && /(?:ISSUER\s+NOT\s+COOPERATING|\bINC\b)/i.test(r)
      );
    }) ||
    (!cl && !!cs)
  );
}
function fill(xml, vals, literals, opts) {
  opts = opts || {};
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length)
    throw new Error("unreadable template XML");
  for (const p of [...doc.getElementsByTagName("w:p")]) {
    const ts = [...p.getElementsByTagName("w:t")].filter((t) => {
      let n = t.parentNode;
      while (n && n.nodeName !== "w:p") n = n.parentNode;
      return n === p;
    });
    if (!ts.length) continue;
    const tx = ts.map((t) => t.textContent),
      full = tx.join("");
    if (
      opts.omitOutlook &&
      /Criteria of assigning rating outlook/i.test(full)
    ) {
      p.parentNode.removeChild(p);
      continue;
    }
    if (opts.notApplicable && /^Outlook:\s*Negative$/i.test(full.trim())) {
      ts[0].textContent = "Outlook: Not Applicable";
      ts.slice(1).forEach((t) => (t.textContent = ""));
      ts.forEach((t) => t.setAttribute("xml:space", "preserve"));
      continue;
    }
    if (
      opts.notApplicable &&
      /^The Outlook remained negative due to information availability risk\.$/i.test(
        full.trim(),
      )
    ) {
      p.parentNode.removeChild(p);
      continue;
    }
    const ln = tx.map((x) => x.length),
      st = [];
    let pos = 0;
    ln.forEach((l) => {
      st.push(pos);
      pos += l;
    });
    const ed = [];
    let m;
    PH.lastIndex = 0;
    while ((m = PH.exec(full))) {
      const k = m[1].replace(/\s+/g, " ").trim().toLowerCase();
      if (k in vals) ed.push([m.index, m.index + m[0].length, vals[k]]);
    }
    Object.entries(literals || {}).forEach(([from, to]) => {
      if (!from) return;
      let at = 0;
      while ((at = full.indexOf(from, at)) >= 0) {
        ed.push([at, at + from.length, String(to)]);
        at += from.length;
      }
    });
    const dateNow = new Date(),
      dateShort = dateNow.toLocaleDateString("en-US", { month: "short" }),
      dateLong = dateNow.toLocaleDateString("en-US", { month: "long" }),
      dateYear = dateNow.getFullYear(),
      datePattern = /\b(Mmmm|Mmm)\s+XX,\s*(?:Y{3,4}|\d{4})\b/gi;
    let dm;
    while ((dm = datePattern.exec(full)))
      ed.push([
        dm.index,
        dm.index + dm[0].length,
        (dm[1].length === 4 ? dateLong : dateShort) + " XX, " + dateYear,
      ]);
    ed.sort((a, b) => b[0] - a[0]);
    for (const [a, b, v] of ed) {
      let first = true;
      ts.forEach((t, i) => {
        const x = st[i],
          y = x + ln[i];
        if (y <= a || x >= b) return;
        const lo = Math.max(a, x) - x,
          hi = Math.min(b, y) - x;
        tx[i] = tx[i].slice(0, lo) + (first ? v : "") + tx[i].slice(hi);
        first = false;
      });
    }
    if (ed.length)
      ts.forEach((t, i) => {
        t.textContent = tx[i];
        t.setAttribute("xml:space", "preserve");
      });
  }
  const o = new XMLSerializer().serializeToString(doc);
  return /^<\?xml/.test(o)
    ? o
    : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + o;
}
const pick = (acc = ".docx") =>
  new Promise((r) => {
    const f = $("#fi");
    f.accept = acc;
    f.value = "";
    f.onchange = () => r(f.files[0]);
    f.click();
  });
const docKinds = [
  ["note", "Rating Note"],
  ["letter", "Rating Letter"],
  ["pr", "Press Release"],
];
function bytesB64(buf) {
  const a = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < a.length; i += 0x8000)
    s += String.fromCharCode.apply(
      null,
      a.subarray(i, Math.min(i + 0x8000, a.length)),
    );
  return btoa(s);
}
function b64Bytes(s) {
  const x = atob(s),
    a = new Uint8Array(x.length);
  for (let i = 0; i < x.length; i++) a[i] = x.charCodeAt(i);
  return a;
}
const TEMPLATE_FIELDS = new Set([
  "company name",
  "amount",
  "amount words",
  "previous rating lt",
  "previous rating st",
  "current rating lt",
  "current rating st",
  "action lt",
  "action st",
  "committee date",
  "rating date",
  "mail dates",
  "last pr date",
  "company short name",
  "company acronym",
  "short name",
  "formerly known as",
  "former name",
  "funding basis",
  "contact person",
  "group head",
  "analyst",
  "phone",
  "email",
]);
function missingTemplatePlaceholders(b64) {
  const z = new window.PizZip(b64Bytes(b64)),
    missing = new Set();
  z.file(PARTS).forEach((f) => {
    const doc = new DOMParser().parseFromString(f.asText(), "application/xml");
    if (doc.getElementsByTagName("parsererror").length)
      throw new Error("unreadable template XML");
    for (const p of doc.getElementsByTagName("w:p")) {
      const full = [...p.getElementsByTagName("w:t")]
        .map((t) => t.textContent)
        .join("");
      let m;
      PH.lastIndex = 0;
      while ((m = PH.exec(full))) {
        const name = m[1].replace(/\s+/g, " ").trim(),
          key = name.toLowerCase();
        if (!TEMPLATE_FIELDS.has(key)) missing.add(name);
      }
    }
  });
  return [...missing].sort((a, b) => a.localeCompare(b));
}
function templateDlg() {
  const dlg = $("#dlg"),
    saved = S.docTemplates || {};
  dlg.innerHTML =
    '<div class="dh">Update Word templates</div><div class="db"><p class="f mut" style="margin:0 0 10px">Choose any template files you want to add or replace. The saved versions are shared with signed-in MIS users through your database.</p>' +
    docKinds
      .map(
        ([k, n]) =>
          '<label class="f">' +
          n +
          " · " +
          (saved[k] ? "Saved" : "Not uploaded") +
          '<input type="file" id="tpl-' +
          k +
          '" accept=".docx"></label>',
      )
      .join("") +
    '<p id="zip-status" class="f mut" role="status"></p><p class="f mut" style="margin:0;font-size:12px">Only Word .docx files are accepted. Choosing no file leaves that template unchanged.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Save selected templates</button></div>';
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const updates = {};
    try {
        await preparePizZip(dlg.querySelector('button[value="ok"]'));
      for (const [k, n] of docKinds) {
        const f = $("#tpl-" + k).files[0];
        if (!f) continue;
        if (f.size > 10 * 1024 * 1024)
          throw new Error(n + " is over the 10 MB limit");
        const buf = await f.arrayBuffer(),
          z = new window.PizZip(buf);
        if (!z.file("word/document.xml"))
          throw new Error(f.name + " is not a readable Word document");
        updates[k] = bytesB64(buf);
      }
      const keys = Object.keys(updates);
      if (!keys.length) return toast("Choose at least one .docx file");
      S.docTemplates = Object.assign({}, S.docTemplates || {}, updates);
      save();
      dlg.close();
      render();
      toast(
        keys.length +
          " template(s) saved" +
          (XH && XH.db
            ? "; syncing to the shared database"
            : " on this device; sign in to share them"),
      );
    } catch (err) {
      toast("Could not save templates: " + err.message);
    }
  };
}
function generateDlg() {
  const dlg = $("#dlg");
  dlg.innerHTML =
    '<div class="dh">Generate documents for ' +
    S.bk.length +
    ' selected case(s)</div><div class="db"><p class="f mut" style="margin:0 0 10px">Choose one or more document types. All selected cases will be combined into one ZIP with a folder for each company and committee month.</p>' +
    docKinds
      .map(
        ([k, n]) =>
          '<label class="f"><span><input type="checkbox" id="gen-' +
          k +
          '" checked> ' +
          n +
          " · " +
          ((S.docTemplates || {})[k] ? "template saved" : "template needed") +
          "</span></label>",
      )
      .join("") +
    '<p id="zip-status" class="f mut" role="status"></p><p class="f mut" style="margin:0;font-size:12px">Short name, former name, and funding-basis placeholders in the Word templates are omitted automatically. The committee date sets the MMMYY folder name.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Generate ZIP</button></div>';
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "templates") return templateDlg();
    const selected = docKinds.filter(([k]) => $("#gen-" + k).checked);
    if (!selected.length) return toast("Select at least one document type");
    const cases = S.bk
      .map((b) => ({ b: b, c: S.co.find((x) => x.id === b.id) }))
      .filter((x) => x.c);
    if (!cases.length) return toast("Select at least one case first");
    try {
      await preparePizZip(dlg.querySelector('button[value="ok"]'));
    } catch (error) {
      return;
    }
    const missing = selected.filter(([k]) => !(S.docTemplates || {})[k]);
    if (missing.length) {
      dlg.close();
      return toast(
        "Upload the " +
          missing.map((x) => x[1]).join(", ") +
          " template(s) with Update Word templates first",
      );
    }
    let unmatched;
    try {
      unmatched = selected.flatMap(([k, label]) =>
        missingTemplatePlaceholders(S.docTemplates[k]).map((name) => ({
          label,
          name,
        })),
      );
    } catch (err) {
      return toast("Could not validate the Word template: " + err.message);
    }
    if (unmatched.length) {
      dlg.innerHTML =
        '<div class="dh">Template placeholders need fields</div><div class="db"><p class="f">Add matching fields to the MIS or remove these placeholders before generating.</p><ul class="f">' +
        unmatched
          .map(
            (x) =>
              "<li><b>" + esc(x.label) + "</b>: {{ " + esc(x.name) + " }}</li>",
          )
          .join("") +
        '</ul><p class="f mut">No documents were generated, so these values will not be left blank.</p></div><div class="df"><button class="btn" value="x">Close</button><button class="btn p" value="templates">Update Word templates…</button></div>';
      return;
    }
    try {
      const z = new window.PizZip();
      let count = 0;
      for (const item of cases) {
        const c = item.c,
          ds = M.committeeDateForDisplay(c) || S.lcd || iso(TODAY),
          dt = D0(ds),
          month =
            dt.toLocaleDateString("en-US", { month: "short" }).toUpperCase() +
            String(dt.getFullYear()).slice(-2);
        const root = clean(c.n) + "/INC _ " + month;
        z.folder(root + "/Post Rating Process");
        z.folder(root + "/Rating Pack");
        z.folder(root + "/Rating Process");
        const dateText = dt.toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "long",
          year: "numeric",
        });
        const cl = cur(c, item.b, "lt"),
          cs = cur(c, item.b, "st");
        const vals = {
          "company name": c.n,
          amount: c.a == null ? "" : (+c.a).toFixed(2),
          "amount words": amtWords(c.a),
          "previous rating lt": c.lt,
          "previous rating st": c.st,
          "current rating lt": cl,
          "current rating st": cs,
          "action lt": action(c.lt, cl, "lt"),
          "action st": action(c.st, cs, "st"),
          "committee date": dateText,
          "rating date": dateText,
          "mail dates": mailDates(c),
          "last pr date": c.lp
            ? D0(c.lp).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })
            : "–",
          "company short name": "",
          "company acronym": "",
          "short name": "",
          "formerly known as": "",
          "former name": "",
          "funding basis": "",
          "contact person": c.p || "",
          "group head": c.gh || "",
          analyst: c.an || "",
          phone: c.ph || "",
          email: c.em || "",
        };
        const literals = {
          "April 07, 2025": dateText,
          "[Fund/Non-Fund based]": "",
          "[Formerly known as ...]": "",
        };
        for (const [k, label] of selected) {
          const docVals = k === "note" ? vals : { ...vals, "amount words": "" };
          const docLiterals = { ...literals };
          if (k === "note") delete docLiterals["April 07, 2025"];
          const template = new window.PizZip(b64Bytes(S.docTemplates[k]));
          const noOutlook = needsNoOutlook(cl, cs),
            opts = {
              omitOutlook: (k === "note" || k === "pr") && noOutlook,
              notApplicable: k === "pr" && noOutlook,
            };
          template
            .file(PARTS)
            .forEach((f) =>
              template.file(
                f.name,
                fill(f.asText(), docVals, docLiterals, opts),
              ),
            );
          const typeFolder =
              k === "note" ? "Rating Pack" : "Post Rating Process",
            title = label === "Press Release" ? "Press Release" : label;
          z.folder(root + "/" + typeFolder).file(
            title + "_" + clean(c.n) + ".docx",
            template.generate({ type: "uint8array", compression: "DEFLATE" }),
          );
          count++;
        }
      }
      await out(
        "MIS_Rating_Bundle_" + iso(TODAY).replace(/-/g, "") + ".zip",
        z.generate({ type: "uint8array", compression: "DEFLATE" }),
      );
      dlg.close();
      toast(count + " document(s) saved in the company/month folder bundle");
    } catch (err) {
      toast("Could not generate documents: " + err.message);
    }
  };
}

/* ---------- dialogs ---------- */
const FLD = [
  ["n", "Company name", "f"],
  ["a", "Amount (₹ Cr)", "", "number"],
  ["an", "Previous analyst"],
  ["gh", "Group head"],
  ["lp", "Last PR date", "", "date"],
  ["cd", "Committee date", "", "date"],
  ["rlDate", "Rating letter date", "", "date"],
  ["fu", "Follow-up date", "", "date"],
  ["p", "Contact person"],
  ["ph", "Number", "", "tel"],
  ["em", "Email", "f", "text"],
];
const mk = (g, kind, ce, neg, inc) =>
  g
    ? `IVR ${g}${ce ? "(CE)" : ""}${kind === "lt" && g !== "D" && neg ? " /Negative" : ""}${inc ? "; ISSUER NOT COOPERATING" : ""}`
    : "";
const gOpt = (arr, v) =>
  `<option value="">— none —</option>${arr
    .concat(v && !arr.includes(v) ? [v] : [])
    .map((x) => `<option value="${esc(x)}" ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("")}`;
function rdd(c) {
  const a = gp(c.lt),
    b = gp(c.st),
    inc = c.lt || c.st ? /INC|ISSUER/i.test((c.lt || "") + (c.st || "")) : true;
  return `<label>Previous LT rating<select name="lg">${gOpt(LTS, a ? a.g : "")}</select></label><label>LT outlook<select name="lo"><option value="1" ${!a || a.neg ? "selected" : ""}>Negative</option><option value="0" ${a && !a.neg ? "selected" : ""}>None</option></select></label>
 <label>Previous ST rating<select name="sg">${gOpt(STS, b ? b.g : "")}</select></label><div class="fl" style="align-self:end;padding-bottom:6px"><label><input type="checkbox" name="lce" ${a && a.ce ? "checked" : ""}> LT (CE)</label><label><input type="checkbox" name="sce" ${b && b.ce ? "checked" : ""}> ST (CE)</label></div>
 <label>Rating status<select name="rs"><option value="0">Live</option><option value="1" ${c.w ? "selected" : ""}>Withdrawn</option></select></label><label class="f">Notes<textarea name="nt" rows="3">${esc(c.nt || "")}</textarea></label><div class="f fl"><label><input type="checkbox" name="inc" ${inc ? "checked" : ""}> Issuer not cooperating</label></div>`;
}
const uniq = (k) =>
  [...new Set(S.co.map((c) => String(c[k] || "").trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b),
  );
function selBox(k, l, cur) {
  cur = String(cur || "").trim();
  const options = [
    ...new Set([
      ...((S.lists && S.lists[k]) || []),
      ...uniq(k),
      ...(cur ? [cur] : []),
    ]),
  ].sort((a, b) => a.localeCompare(b));
  return `<label>${l}<select name="${k}" data-new="${k}"><option value="">— select —</option>${options.map((x) => `<option value="${esc(x)}" ${x === cur ? "selected" : ""}>${esc(x)}</option>`).join("")}<option value="__new">+ Add new…</option></select><input name="${k}2" placeholder="Type new name" hidden></label>`;
}
function settingsDlg() {
  const dlg = $("#dlg"),
    lists = S.lists || { an: [], gh: [] };
  dlg.innerHTML =
    '<div class="dh">Settings - company lists and calendar</div><div class="db"><label class="f">Previous analysts (one per line)<textarea id="settings-an" rows="5">' +
    esc((lists.an || []).join("\n")) +
    '</textarea></label><label class="f">Group heads (one per line)<textarea id="settings-gh" rows="5">' +
    esc((lists.gh || []).join("\n")) +
    '</textarea></label><label class="f">Holidays (one per line: YYYY-MM-DD or DD-MM-YYYY)<textarea id="settings-holidays" rows="5">' +
    esc((S.hol || []).join("\n")) +
    '</textarea></label><label class="f"><span><input type="checkbox" id="settings-saturday" ' +
    (S.sat ? "checked" : "") +
    '> Saturdays are working days</span></label><label class="f"><span><input type="checkbox" id="settings-2nd4th" ' +
    (S.sat24 ? "checked" : "") +
    '> 2nd and 4th Saturdays are off</span></label><p class="f mut">These lists and calendar are shared through Supabase. Sundays are always off. Add your office holidays here; none are prefilled.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Save settings</button></div>';
  dlg.showModal();
  dlg.onclick = (e) => {
    const v = e.target.closest("button")?.value;
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const before = cloneState(),
      parse = (id) =>
        [
          ...new Set(
            $("#settings-" + id)
              .value.split(/[\n,;]+/)
              .map((x) => x.trim())
              .filter(Boolean),
          ),
        ].sort((a, b) => a.localeCompare(b)),
      holidays = parse("holidays")
        .map((x) => {
          const m = x.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
          return m
            ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0")
            : x;
        })
        .filter((x) => /^\d{4}-\d\d-\d\d$/.test(x));
    S.lists = { an: parse("an"), gh: parse("gh") };
    S.hol = [...new Set(holidays)];
    S.sat = $("#settings-saturday").checked;
    S.sat24 = $("#settings-2nd4th").checked;
    save();
    dlg.close();
    render();
    toastUndo("Company lists and working calendar saved", before);
  };
}
$("#dlg").addEventListener("change", (e) => {
  const t = e.target;
  if (t.name === "lg") {
    const o = $("#dlg").querySelector("[name=lo]");
    if (o) o.value = t.value === "D" ? "0" : "1";
  }
  if (t.dataset && t.dataset.pd) {
    const c = co(+$("#dlg").dataset.id);
    if (!c) return;
    const sy = S.bk.some((b) => b.id === c.id) && S.bk.length > 1,
      L2 = sy ? S.bk.map((b) => co(b.id)) : [c],
      before = cloneState();
    L2.forEach((x) => {
      x.ml = x.ml || {};
      x.ml.d = Object.assign({}, x.ml.d, { [t.dataset.pd]: t.value });
    });
    save();
    render();
    if (sy)
      toastUndo(
        "Mail date applied to " + L2.length + " selected committee cases",
        before,
      );
    else toast("Mail date updated");
    return;
  }
  if (t.dataset && t.dataset.new) {
    const i = $("#dlg").querySelector(`[name=${t.dataset.new}2]`);
    i.hidden = t.value !== "__new";
    if (!i.hidden) i.focus();
  }
});
function form(c) {
  const dlg = $("#dlg"),
    n = !c;
  c = c || {
    n: "",
    a: "",
    an: "",
    gh: "",
    lp: "",
    cd: "",
    rlDate: "",
    lt: "",
    st: "",
    p: "",
    ph: "",
    em: "",
    ncd: V === "ncd",
  };
  if (!n) {
    if (!routeCaseId) F.returnViewRoute = VIEW_ROUTE[V] || "all";
    routeCaseId = +c.id;
    dlg.dataset.caseId = String(c.id);
    const hash = "#/case/" + c.id;
    if (location.hash !== hash) location.hash = hash;
  } else {
    routeCaseId = null;
    dlg.dataset.caseId = "";
  }
  dlg.innerHTML = `<div class="dh">${n ? "Add company to MIS" : esc(c.n)}</div><div class="db">${FLD.map(([k, l, f, t]) => (k === "an" || k === "gh" ? selBox(k, l, c[k]) : `<label class="${f}">${l}<input name="${k}" type="${t || "text"}" step="any" value="${esc(c[k] ?? "")}" ${k === "em" ? 'inputmode="email" autocomplete="email" placeholder="name@example.com; team@example.com"' : ""}></label>`)).join("")}<p class="f mut email-hint">Separate multiple client email addresses with semicolons.</p>${rdd(c)}
 <label><span>Withdrawal basis<select name="withdrawType"><option value="" ${!c.withdrawType ? "selected" : ""}>No withdrawal</option><option value="NOC" ${c.withdrawType === "NOC" ? "selected" : ""}>NOC-based</option><option value="NDC" ${c.withdrawType === "NDC" ? "selected" : ""}>NDC-based</option></select></span></label>
 <label><span><input type="checkbox" name="ncd" ${c.ncd ? "checked" : ""}> NCD case</span></label><label class="f"><span><input type="checkbox" name="tr" ${c.tr ? "checked" : ""}> Transferred (hide from active list)</span></label>
 <div class="f"><button type="button" class="btn" id="prhist">View PR history (${(c.prHistory || []).length})</button><span class="mut" style="font-size:12px;margin-left:8px">Each new PR date is saved as a separate history entry.</span></div>${n ? "" : '<div class="f"><button class="btn" value="transfer">Transfer to analyst…</button><span class="mut" style="font-size:12px;margin-left:8px">Save other edits first.</span></div>'}</div>
 <div class="df">${n ? "" : '<button class="btn d" value="del">Delete</button>'}<button class="btn" value="x">Cancel</button><button class="btn p" value="ok">${n ? "Add" : "Save"}</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "transfer") {
      if (
        await askConfirm(
          "Transfer the saved case record? Save any edits in this form first; choose Cancel to return.",
          { title: "Transfer case" },
        )
      ) {
        dlg.close();
        transferDlg(c);
      }
      return;
    }
    if (v === "del") {
      if (await askConfirm("Delete " + c.n + "?", { title: "Delete case", acceptLabel: "Delete" })) {
        (S.dl = S.dl || []).push(key(c.xn || c.n));
        S.co = S.co.filter((x) => x.id !== c.id);
        S.bk = S.bk.filter((b) => b.id !== c.id);
        fin();
      }
      return;
    }
    const g = (k) => dlg.querySelector(`[name=${k}]`),
      sv = (k) =>
        g(k).value === "__new" ? g(k + "2").value.trim() : g(k).value,
      nm = g("n").value.trim();
    if (!nm) {
      toast("Company name is required");
      return;
    }
    if (n && S.co.some((x) => x.n.toLowerCase() === nm.toLowerCase())) {
      toast("That company already exists");
      return;
    }
    if (
      !n &&
      nm.toLowerCase() !== c.n.toLowerCase() &&
      S.co.some((x) => x.id !== c.id && x.n.toLowerCase() === nm.toLowerCase())
    ) {
      toast("Another company already has that name");
      return;
    }
    const oldLp = c.lp || "",
      newLp = g("lp").value,
      oldHistory = Array.isArray(c.prHistory) ? c.prHistory.slice() : [];
    if (newLp && newLp !== oldLp)
      oldHistory.push({
        date: newLp,
        kind: "Last PR date updated",
        at: new Date().toISOString(),
      });
    const o = {
      n: nm,
      a: g("a").value === "" ? null : +g("a").value,
      an: sv("an"),
      gh: sv("gh"),
      lp: newLp,
      cd: g("cd").value,
      rlDate: g("rlDate").value,
      sd: g("rlDate").value,
      prHistory: oldHistory,
      withdrawType: g("withdrawType").value,
      lt: mk(
        g("lg").value,
        "lt",
        g("lce").checked,
        g("lo").value === "1",
        g("inc").checked,
      ),
      st: mk(g("sg").value, "st", g("sce").checked, false, g("inc").checked),
      p: g("p").value.trim(),
      ph: g("ph").value.trim(),
      em: g("em").value.trim(),
      ncd: g("ncd").checked,
      tr: g("tr").checked,
      fu: g("fu").value,
      nt: g("nt").value.trim(),
      w: g("rs").value === "1" || !!g("withdrawType").value,
    };
    if (!n && nm !== c.n)
      o.xn = c.xn && key(c.xn) === key(nm) ? undefined : c.xn || c.n;
    if (o.withdrawType === "NOC") {
      o.w = true;
      o.withdrawStatus = "Withdrawn after rating issued";
    }
    if (o.withdrawType === "NDC") {
      o.w = true;
      o.a = 0;
      o.withdrawStatus = "Withdrawn with amount reduced to ₹0.00 Cr";
    }
    if (o.a != null && (!Number.isFinite(o.a) || o.a < 0)) {
      toast("Amount must be a valid non-negative number");
      return;
    }
    if (o.em && !M.isValidEmailList(o.em)) {
      toast("Enter valid client email address(es), separated by semicolons");
      return;
    }
    if (
      n &&
      S.co.some((x) => canon(x.n) === canon(nm)) &&
      !(await askConfirm(
        "A similar company name already exists. Add “" + nm + "” anyway?",
        { title: "Possible duplicate", acceptLabel: "Add anyway" },
      ))
    )
      return;
    if (n) {
      S.lists = S.lists || { an: [], gh: [] };
      ["an", "gh"].forEach((k) => {
        const value = String(o[k] || "").trim();
        if (value && !uniq(k).includes(value))
          S.lists[k] = [...new Set([...(S.lists[k] || []), value])].sort(
            (a, b) => a.localeCompare(b),
          );
      });
      S.co.unshift({
        id: Date.now() * 1000 + Math.floor(Math.random() * 1000),
        ...o,
      });
    } else Object.assign(c, o);
    fin();
    toast(
      o.withdrawType === "NOC"
        ? "Case marked withdrawn (NOC-based) with rating retained"
        : o.withdrawType === "NDC"
          ? "Case marked withdrawn; amount set to ₹0.00 Cr"
          : n
            ? "Company added"
            : "Saved",
    );
  };
}
function fin() {
  $("#dlg").close();
  save();
  render();
}
function rules() {
  const dlg = $("#dlg"),
    t = (k) =>
      Object.entries(S.map[k])
        .map(([a, b]) => `${a} > ${b}`)
        .join("\n");
  dlg.innerHTML = `<div class="dh">Rating rules (previous → current)</div><div class="db"><label>Long term (one per line: PREVIOUS &gt; CURRENT, blank = decide manually)<textarea id="rl" rows="12">${esc(t("lt"))}</textarea></label><label>Short term<textarea id="rs" rows="12">${esc(t("st"))}</textarea></label><p class="f mut">This replaces the lookup table on Sheet2 of check.xlsm. Cases still use the “decide” dropdowns to override it.</p></div><div class="df"><button class="btn" value="r">Restore defaults</button><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Save</button></div>`;
  dlg.showModal();
  dlg.onclick = (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const par = (s) =>
      Object.fromEntries(
        s
          .split("\n")
          .map((l) => l.split(">").map((x) => x.trim()))
          .filter((a) => a[0]),
      );
    S.map =
      v === "r" ? DEF : { lt: par($("#rl").value), st: par($("#rs").value) };
    fin();
    toast("Rules updated");
  };
}
function backup() {
  const dlg = $("#dlg");
  dlg.innerHTML = `<div class="dh">Backup & restore</div><div class="db"><p class="f mut">Supabase is the source of truth. Download a private copy for safekeeping or to restore an earlier MIS backup.</p><button class="btn f" value="exj">Download backup (.json)</button><button class="btn f" value="exc">Download MIS as spreadsheet (.csv)</button><button class="btn f" value="exx">Download MIS as spreadsheet (.xlsx)</button><button class="btn f" value="exn">Download NCD sheet (.csv)</button><button class="btn f" value="imp">Restore from backup…</button></div><div class="df"><button class="btn" value="x">Close</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const btn = e.target.closest("button"),
      v = btn?.value;
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "exj") {
      await out("mis-backup.json", JSON.stringify(S));
      S.lb = iso(TODAY);
      save();
      return toast("Backup downloaded");
    }
    const H = [
        "Company",
        "Amount",
        "Previous Analyst",
        "Group Head",
        "Last PR date",
        "Next PR due",
        "LT Rating",
        "ST Rating",
        "Committee Date",
        "Done on",
        "Contact",
        "Number",
        "Email",
      ],
      R = (a) =>
        a.map((c) => [
          c.n,
          c.a,
          c.an,
          c.gh,
          c.lp,
          due(c) ? iso(due(c)) : "",
          c.lt,
          c.st,
          c.cd,
          prDone(c) ? c.ud || c.lp : "",
          c.p,
          c.ph,
          c.em,
        ]);
    if (v === "exc") return out("MIS.csv", csv(H, R(S.co)));
    if (v === "exn")
      return out("NCD.csv", csv(H, R(S.co.filter((c) => c.ncd))));
    if (v === "exx") {
      try {
        await preparePizZip(e.target.closest("button"));
        return out("MIS.xlsx", xlsx(H, R(S.co)));
      } catch (error) {
        return toast("Could not prepare the spreadsheet. Retry after reloading the page.");
      }
    }
    if (v === "imp") {
      const f = await pick(".json");
      if (!f) return;
      let x;
      try {
        x = JSON.parse(await f.text());
        if (
          !Array.isArray(x.co) ||
          x.co.some((c) => !c || c.id == null || typeof c.n !== "string")
        )
          throw new Error("invalid");
      } catch (e) {
        return toast("That file is not a valid MIS backup");
      }
      const have = new Map(S.co.map((c) => [key(c.n), c])),
        want = new Map(x.co.map((c) => [key(c.n), c])),
        added = [...want.keys()].filter((k) => !have.has(k)).length,
        removed = [...have.keys()].filter((k) => !want.has(k)).length,
        changed = [...want].filter(
          ([k, c]) => have.has(k) && !same(have.get(k), c),
        ).length;
      dlg.innerHTML = `<div class="dh">Preview restore</div><div class="db"><p class="f">${esc(f.name)}</p><ul><li>${added} new cases</li><li>${changed} changed cases</li><li>${removed} current cases removed</li><li>${Array.isArray(x.bk) ? x.bk.length : 0} committee selections</li></ul><p class="f mut">This will replace the current MIS data with the selected backup. Review the counts, then confirm.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="restore">Apply restore</button></div>`;
      dlg.showModal();
      dlg.onclick = async (e) => {
        const action = e.target.closest("button")?.value;
        if (!action) return;
        e.preventDefault();
        if (action === "x") return dlg.close();
        const previous = S;
        S = Object.assign({ co: [], bk: [], map: DEF, inc: true }, x, {
          co: x.co,
        });
        DB.source = "bulk";
        try {
          await dbEnsure();
          const outcome = await dbPush();
          if (outcome === "skip" || outcome === "cleared")
            throw new Error(
              "The database changed accounts; sign in again and retry",
            );
          S.xd = false;
          await cacheWrite();
          DB.source = "ui";
          dlg.close();
          render();
          toastUndo("Backup restored and saved to Supabase", previous);
        } catch (err) {
          S = previous;
          DB.source = "ui";
          render();
          toast("Restore was not saved: " + err.message);
        }
      };
    }
  };
}
const csv = (h, r) =>
  "\ufeff" +
  [h, ...r]
    .map((a) =>
      a.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","),
    )
    .join("\r\n");
/* ---------- Excel import (reads .xlsx/.xlsm directly, no library needed) ---------- */
const yes = (v) => /^(true|yes|y|1)$/i.test(String(v));
const colIdx = (r) =>
    r
      .replace(/\d/g, "")
      .split("")
      .reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1,
  key = (n) =>
    String(n || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
function readXlsx(buf) {
  const z = new window.PizZip(buf),
    rd = (n) => {
      const f = z.file(n);
      return f ? f.asText() : null;
    },
    P = (s) => new DOMParser().parseFromString(s, "application/xml");
  if (!rd("xl/workbook.xml")) throw new Error("not an Excel workbook");
  const ss = [],
    sx = rd("xl/sharedStrings.xml");
  if (sx)
    [...P(sx).getElementsByTagName("si")].forEach((si) =>
      ss.push(
        [...si.getElementsByTagName("t")].map((t) => t.textContent).join(""),
      ),
    );
  const rel = {};
  [
    ...P(rd("xl/_rels/workbook.xml.rels")).getElementsByTagName("Relationship"),
  ].forEach((r) => (rel[r.getAttribute("Id")] = r.getAttribute("Target")));
  const sheets = [
    ...P(rd("xl/workbook.xml")).getElementsByTagName("sheet"),
  ].map((s) => ({
    name: s.getAttribute("name"),
    path:
      "xl/" + String(rel[s.getAttribute("r:id")]).replace(/^\/?(xl\/)?/, ""),
  }));
  const grid = (p) => {
    const x = rd(p);
    if (!x) return [];
    const rows = [];
    for (const row of P(x).getElementsByTagName("row")) {
      const o = {};
      for (const c of row.getElementsByTagName("c")) {
        const t = c.getAttribute("t"),
          v = c.getElementsByTagName("v")[0],
          is = c.getElementsByTagName("is")[0];
        let val = null;
        if (t === "s" && v) val = ss[+v.textContent];
        else if (t === "inlineStr" && is)
          val = [...is.getElementsByTagName("t")]
            .map((q) => q.textContent)
            .join("");
        else if (v)
          val =
            t === "str"
              ? v.textContent
              : t === "b"
                ? v.textContent === "1"
                : t === "e"
                  ? null
                  : +v.textContent;
        o[colIdx(c.getAttribute("r"))] = val;
      }
      rows[+row.getAttribute("r") - 1] = o;
    }
    return rows;
  };
  const hdr = (g) => {
    for (let i = 0; i < Math.min(g.length, 15); i++) {
      const r = g[i];
      if (!r) continue;
      const m = {};
      Object.entries(r).forEach(([c, v]) => {
        if (typeof v === "string") m[v.trim().toLowerCase()] = +c;
      });
      if (m["name"] !== undefined) return { i, m };
    }
    return null;
  };
  const dt = (v) => M.parseImportDate(v);
  const iss = [],
    tx = (v) =>
      v == null
        ? ""
        : String(v)
            .replace(/\u00a0/g, " ")
            .trim(),
    cl = (v, nm, f) => {
      const q = tx(v);
      if (/\[object Object\]/i.test(q)) {
        iss.push({ n: nm, m: f + ": “[object Object]” removed" });
        return "";
      }
      if (q[0] === "=") {
        iss.push({
          n: nm,
          m: f + ": formula text “" + q.slice(0, 28) + "” removed",
        });
        return "";
      }
      return q;
    };
  let main = null,
    ncd = new Set();
  for (const sh of sheets) {
    const g = grid(sh.path),
      h = hdr(g);
    if (!h) continue;
    if (/ncd/i.test(sh.name)) {
      g.slice(h.i + 1).forEach((r) => {
        if (r && r[h.m["name"]]) ncd.add(key(tx(r[h.m["name"]])));
      });
      continue;
    }
    if (h.m["lt rating"] !== undefined || h.m["amount"] !== undefined) {
      if (!main || /^all$/i.test(sh.name)) main = { g, h };
    }
  }
  if (!main) throw new Error("couldn't find a sheet with a Name column");
  const { g, h } = main,
    m = h.m,
    col = (n) => m[n],
    skipCols = Object.values(m),
    out = [];
  for (const r of g.slice(h.i + 1)) {
    if (!r) continue;
    const name = tx(r[col("name")]);
    if (!name) continue;
    const ltRaw = tx(r[col("lt rating")]),
      stRaw = tx(r[col("st rating")]);
    const wd = /withdrawn/i.test(ltRaw + " " + stRaw);
    const g2 = (n) => (col(n) === undefined ? "" : r[col(n)]),
      dtf = (v, nm, f) => {
        const q = dt(v);
        if (!q && v != null && String(v).trim() !== "" && typeof v !== "number")
          iss.push({
            n: nm,
            m: f + ": date “" + String(v).slice(0, 20) + "” couldn't be read",
          });
        return q;
      },
      sc = splitC(
        cl(g2("contact person"), name, "Contact").replace(/^-$/, ""),
        cl(g2("number"), name, "Number").replace(/^-$/, ""),
      ),
      amt = g2("amount");
    if (/[A-Za-z]/.test(sc[1]) || /\d{6,}/.test(sc[0]))
      iss.push({
        n: name,
        m:
          "Contact looks malformed: “" +
          (sc[0] + " " + sc[1]).trim().slice(0, 40) +
          "”",
      });
    const lastPr = dtf(g2("last pr date"), name, "Last PR date"),
      doneDate = dtf(g2("done on"), name, "Done on date");
    out.push({
      n: name,
      a: typeof amt === "number" ? amt : parseFloat(amt) || null,
      an: tx(g2("previous analyst")),
      gh: tx(g2("group head")),
      lp: doneDate && (!lastPr || doneDate > lastPr) ? doneDate : lastPr,
      ud: doneDate || "",
      lt: norm(ltRaw, "lt"),
      st: norm(stRaw, "st"),
      p: sc[0],
      ph: sc[1],
      em: tx(g2("email")),
      cd: ((x) =>
        clrs().includes(x) || clrc().includes(key(name) + "|" + x) ? "" : x)(
        dt(g2("committee date")),
      ),
      fu: dt(g2("follow-up date")),
      nt: tx(g2("notes")),
      md: {
        m1: dt(g2("checklist mail date")),
        r1: dt(g2("reminder 1 date")),
        r2: dt(g2("reminder 2 date")),
      },
      w: wd || yes(g2("withdrawn")),
      tr:
        yes(g2("transferred")) ||
        /^transfer/i.test(tx(g2("transfer"))) ||
        Object.entries(r).some(
          ([c, v]) =>
            !skipCols.includes(+c) &&
            String(v).trim().toLowerCase() === "transfer",
        ),
      ncd: ncd.has(key(name)) || yes(g2("ncd")),
    });
  }
  {
    const m = {};
    out.forEach((c) => {
      const k = canon(c.n);
      (m[k] = m[k] || []).push(c.n);
    });
    Object.values(m)
      .filter((a) => a.length > 1)
      .forEach((a) =>
        iss.push({
          n: a[0],
          m: "Possible duplicate or variant: " + a.join(" ↔ "),
        }),
      );
  }
  out.issues = iss;
  out.hasTr = col("transfer") !== undefined || col("transferred") !== undefined;
  return out;
}
function mergeIn(list, mode) {
  if (mode === "replace") {
    S.co = list.map((c, i) => ({ id: i + 1, ...c }));
    S.bk = [];
    S.dl = [];
    return;
  }
  const idx = new Map(),
    used = new Map();
  S.co.forEach((c) => {
    new Set([key(c.n), c.xn ? key(c.xn) : null]).forEach((k) => {
      if (k) idx.set(k, (idx.get(k) || []).concat(c));
    });
  });
  let id = Math.max(0, ...S.co.map((x) => x.id));
  const dq = new Map();
  (S.dl || []).forEach((k) => dq.set(k, (dq.get(k) || 0) + 1));
  list.forEach((n) => {
    const k0 = key(n.n),
      u0 = used.get(k0) || 0,
      e = (idx.get(k0) || [])[u0];
    used.set(k0, u0 + 1);
    if (!e) {
      const q = dq.get(k0) || 0;
      if (q > 0) {
        dq.set(k0, q - 1);
        return;
      }
      S.co.push({ id: ++id, ...n });
      return;
    }
    if (e.xn && key(n.n) === key(e.n)) delete e.xn;
    for (const k of ["a", "an", "gh", "lt", "st", "p", "ph", "em"])
      if (n[k] !== null && n[k] !== "" && n[k] !== undefined) e[k] = n[k];
    if (n.lp && (!e.lp || n.lp > e.lp)) e.lp = n.lp;
    if (n.ud) e.ud = n.ud;
    if (n.cd && !e.cd) e.cd = n.cd;
    if (list.hasTr) e.tr = !!n.tr;
    else if (n.tr) e.tr = true;
    if (n.w) e.w = true;
    if (n.ncd) e.ncd = true;
  });
  /* forget a deletion once the row is gone from Excel */ const ec = new Map(),
    tc = new Map();
  list.forEach((n) => {
    const k = key(n.n);
    ec.set(k, (ec.get(k) || 0) + 1);
  });
  S.co.forEach((c) => {
    const k = key(c.n);
    tc.set(k, (tc.get(k) || 0) + 1);
  });
  const keep = new Map(),
    nd = [];
  (S.dl || []).forEach((k) => {
    const m = Math.max(0, (ec.get(k) || 0) - (tc.get(k) || 0)),
      u = keep.get(k) || 0;
    if (u < m) {
      keep.set(k, u + 1);
      nd.push(k);
    }
  });
  S.dl = nd;
}
async function impXlsx() {
  if (!DB.cfg()) return toast("Sign in before importing case data");
  const f = await pick(".xlsx,.xlsm");
  if (!f) return;
  let list;
  try {
    await preparePizZip($("#imp"));
    list = readXlsx(await f.arrayBuffer());
  } catch (e) {
    toast("Couldn’t read that file: " + e.message);
    return;
  }
  if (!list.length) return toast("No companies found in that file");
  const original = S,
    before = JSON.parse(JSON.stringify(S));
  let merged;
  try {
    S = JSON.parse(JSON.stringify(S));
    mergeIn(list, "merge");
    merged = JSON.parse(JSON.stringify(S));
  } catch (e) {
    S = original;
    toast("Couldn’t prepare the import: " + e.message);
    return;
  } finally {
    S = original;
  }
  const beforeById = new Map(before.co.map((c) => [c.id, c])),
    fields = [
      ["a", "Amount"],
      ["an", "Analyst"],
      ["gh", "Group head"],
      ["lp", "Last PR date"],
      ["lt", "LT rating"],
      ["st", "ST rating"],
      ["p", "Contact"],
      ["ph", "Phone"],
      ["em", "Email"],
      ["cd", "Committee date"],
      ["tr", "Transfer"],
      ["w", "Withdrawn"],
      ["ncd", "NCD"],
    ];
  const newRows = [],
    changedRows = [],
    sameRows = [];
  for (const c of merged.co) {
    const old = beforeById.get(c.id);
    if (!old) {
      newRows.push(c);
      continue;
    }
    const diffs = fields
      .filter(
        ([k]) =>
          JSON.stringify(old[k] ?? null) !== JSON.stringify(c[k] ?? null),
      )
      .map(([k, label]) => ({ label, old: old[k], next: c[k] }));
    if (diffs.length) changedRows.push({ case: c, fields: diffs });
    else sameRows.push(c);
  }
  const incoming = new Set(list.map((c) => key(c.n))),
    missing = before.co.filter((c) => !incoming.has(key(c.n))),
    dlg = $("#dlg");
  const value = (x) =>
    x == null || x === ""
      ? "(blank)"
      : typeof x === "boolean"
        ? x
          ? "Yes"
          : "No"
        : String(x);
  const changedHtml = changedRows
    .map(
      ({ case: c, fields: fs }) =>
        `<li><b>${esc(c.n)}</b><ul>${fs.map((d) => `<li>${esc(d.label)}: <del>${esc(value(d.old))}</del> → <ins>${esc(value(d.next))}</ins></li>`).join("")}</ul></li>`,
    )
    .join("");
  dlg.innerHTML = `<div class="dh">Review Portfolio import</div><div class="db import-preview"><p class="f mut">${esc(f.name)} · ${list.length} rows · <b>${newRows.length} new</b> · <b>${changedRows.length} changed</b> · <b>${sameRows.length} unchanged</b></p>${
    list.issues?.length
      ? `<details class="import-issues"><summary>${list.issues.length} import notes</summary><ul>${list.issues
          .slice(0, 30)
          .map((x) => `<li>${esc(x.n)}: ${esc(x.m)}</li>`)
          .join("")}</ul></details>`
      : ""
  }<section><h3>New cases (${newRows.length})</h3><ul>${
    newRows
      .slice(0, 50)
      .map((c) => `<li>${esc(c.n)}</li>`)
      .join("") || "<li>None</li>"
  }</ul></section><section><h3>Changed fields (${changedRows.length} cases)</h3><ul>${changedHtml || "<li>None</li>"}</ul></section><section><h3>Unchanged (${sameRows.length})</h3><p>These cases keep their current values.</p></section><section class="import-delete"><h3>Would be deleted if selected (${missing.length})</h3><label><input type="checkbox" id="import-delete-missing"> Delete cases missing from this workbook</label><ul>${
    missing
      .slice(0, 50)
      .map((c) => `<li>${esc(c.n)}</li>`)
      .join("") || "<li>None</li>"
  }</ul><p>Deletion is off unless you check the box. Review the list before continuing.</p></section></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="apply">Apply import</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const btn = e.target.closest("button"),
      v = btn?.value;
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const drop = $("#import-delete-missing").checked;
    if (
      drop &&
      !(await askConfirm(
        "Delete " +
          missing.length +
          " case(s) that are missing from this workbook? This change will be recorded in History.",
        { title: "Delete missing cases", acceptLabel: "Delete cases" },
      ))
    )
      return;
    const next = JSON.parse(JSON.stringify(merged));
    if (drop) {
      const keep = new Set(list.map((c) => key(c.n)));
      next.co = next.co.filter((c) => keep.has(key(c.n)));
      const ids = new Set(next.co.map((c) => c.id));
      next.bk = next.bk.filter((x) => ids.has(x.id));
    }
    const previous = S;
    S = next;
    S.issues = list.issues || [];
    DB.source = "import";
    clearTimeout(xt);
    try {
      await dbEnsure();
      const outcome = await dbPush();
      if (outcome === "skip" || outcome === "cleared")
        throw new Error(
          "The database changed accounts; sign in again and retry",
        );
      S.xd = false;
      await cacheWrite();
      DB.source = "ui";
      dlg.close();
      resetList();
      render();
      toastUndo(
        "Imported " +
          list.length +
          " cases; changes were saved to Supabase and added to History",
        previous,
      );
    } catch (err) {
      S = previous;
      DB.source = "ui";
      clearTimeout(xt);
      render();
      toast("Import was not saved: " + err.message);
    }
  };
}
const bn = () => {
  const d = S.lb ? Math.round((TODAY - D0(S.lb)) / 864e5) : null;
  return S.co.length && (d === null || d > 7)
    ? `<div class="panel" style="display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 14px"><span>Your data syncs to Supabase. ${d === null ? "You haven't backed it up yet." : "Last backup " + d + " days ago."}</span><button class="btn p" id="bnow">Back up now</button></div>`
    : "";
};
function ins() {
  const act = S.co.filter((c) => !c.tr && !c.w),
    tot = act.reduce((a, c) => a + (c.a || 0), 0),
    n0 = act.length || 1,
    fm = (x) => Math.round(x).toLocaleString("en-IN"),
    ov = act.filter((c) => over(c) > 0).length;
  const by = (f) => {
      const m = {};
      act.forEach((c) => {
        const k = f(c) || "—";
        (m[k] = m[k] || []).push(c);
      });
      return m;
    },
    sum = (a) => a.reduce((x, c) => x + (c.a || 0), 0);
  const br = (r, mx) =>
    r
      .map(
        ([k, v, sub]) =>
          `<div class="br"><span>${esc(k)}</span><div><i style="width:${mx ? Math.max(2, (v / mx) * 100) : 0}%"></i></div><b>${v}</b>${sub ? `<em>${sub}</em>` : ""}</div>`,
      )
      .join("") || '<div class="mut">No data</div>';
  const g = by((c) => (gp(c.lt) || {}).g),
    gr = LTS.filter((x) => g[x]).map((x) => [
      x,
      g[x].length,
      "₹ " + fm(sum(g[x])) + " Cr",
    ]);
  const an = Object.entries(by((c) => String(c.an || "").trim()))
    .map(([k, v]) => [
      k,
      v.length,
      v.filter((c) => over(c) > 0).length +
        " overdue · " +
        v.filter(prDone).length +
        " done",
    ])
    .sort((a, b) => b[1] - a[1]);
  const now = TODAY.getFullYear() * 12 + TODAY.getMonth(),
    mo = [["Overdue", ov]];
  for (let i = 0; i < 7; i++) {
    const m = now + i;
    mo.push([
      new Date(Math.floor(m / 12), m % 12, 1).toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
      }),
      act.filter((c) => {
        const d = due(c);
        return d && over(c) <= 0 && d.getFullYear() * 12 + d.getMonth() === m;
      }).length,
    ]);
  }
  const fu = S.co
    .filter((c) => c.fu && c.fu <= iso(TODAY) && !c.tr)
    .sort((a, b) => (a.fu < b.fu ? -1 : 1));
  const k = (b, l) =>
    `<div class="st" style="cursor:default"><b>${b}</b><span>${l}</span></div>`;
  return `<div class="stats">${k(act.length, "Active cases")}${k("₹ " + fm(tot) + " Cr", "Total exposure")}${k("₹ " + fm(tot / n0) + " Cr", "Average per case")}${k(Math.round((ov / n0) * 100) + "%", "Overdue for PR")}</div>
 <div class="g2"><div class="panel"><h2>PR due by month</h2>${br(mo, Math.max(1, ...mo.map((x) => x[1])))}</div><div class="panel"><h2>Cases by LT rating</h2>${br(gr, Math.max(1, ...gr.map((x) => x[1])))}</div>
 <div class="panel"><h2>Workload by analyst</h2>${br(an, Math.max(1, ...an.map((x) => x[1])))}</div>
 <div class="panel"><h2>Follow-ups due (${fu.length})</h2>${
   fu
     .slice(0, 12)
     .map(
       (c) =>
         `<div class="fu" data-e="${esc(c.id)}"><span><b>${esc(c.n)}</b><div class="mut" style="font-size:12px">${esc(c.nt || "")}</div></span><span class="tag warn">${fd(c.fu)}</span></div>`,
     )
     .join("") ||
   '<div class="mut">Nothing due. Set a follow-up date when you edit a company.</div>'
 }</div></div>`;
}
function xlsx(H, R) {
  const E = (s) =>
      String(s).replace(
        /[&<>]/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c],
      ),
    cl = (i) => String.fromCharCode(65 + i),
    X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const cell = (v, i, r, h) => {
    const f = cl(i) + r;
    if (v == null || v === "") return "";
    if (typeof v === "number") return `<c r="${f}"><v>${v}</v></c>`;
    if (!h && /^\d{4}-\d\d-\d\d$/.test(v))
      return `<c r="${f}" s="1"><v>${Math.round((D0(v) - new Date(1899, 11, 30)) / 864e5)}</v></c>`;
    return `<c r="${f}"${h ? ' s="2"' : ""} t="inlineStr"><is><t xml:space="preserve">${E(v)}</t></is></c>`;
  };
  const rows = [H, ...R]
      .map(
        (r, i) =>
          `<row r="${i + 1}">${r.map((v, j) => cell(v, j, i + 1, i === 0)).join("")}</row>`,
      )
      .join(""),
    z = new window.PizZip();
  z.file(
    "[Content_Types].xml",
    X +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
  );
  z.file(
    "_rels/.rels",
    X +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  z.file(
    "xl/workbook.xml",
    X +
      `<workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="MIS" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  );
  z.file(
    "xl/_rels/workbook.xml.rels",
    X +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
  );
  z.file(
    "xl/styles.xml",
    X +
      `<styleSheet ${NS}><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="15" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  );
  z.file(
    "xl/worksheets/sheet1.xml",
    X +
      `<worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="46" customWidth="1"/><col min="2" max="13" width="18" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`,
  );
  return z.generate({ type: "uint8array", compression: "DEFLATE" });
}
document.addEventListener("keydown", (e) => {
  if (
    /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    $("#dlg").open ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === "n") {
    e.preventDefault();
    form();
  }
});
const ilink = (n) =>
  "https://www.infomerics.com/pressrelease/" +
  String(n)
    .toLowerCase()
    .replace(/^m\/s\.?\s*/, "")
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const KN = { m1: "Information checklist", r1: "Reminder 1", r2: "Reminder 2" },
  SH = { m1: "Checklist", r1: "R1", r2: "R2" };
function safeMailHtml(markup) {
  const d = new DOMParser().parseFromString(String(markup || ""), "text/html");
  d.querySelectorAll(
    "script,iframe,object,embed,form,meta,link,svg,math",
  ).forEach((n) => n.remove());
  d.body.querySelectorAll("*").forEach((el) =>
    [...el.attributes].forEach((a) => {
      if (
        /^on/i.test(a.name) ||
        (/^(href|src|xlink:href)$/i.test(a.name) &&
          /^\s*(?:javascript|vbscript|file):/i.test(a.value)) ||
        (a.name.toLowerCase() === "src" &&
          /^\s*data:image\/svg\+xml/i.test(a.value)) ||
        (a.name === "style" &&
          /(?:expression\s*\(|url\s*\(\s*["']?\s*(?:javascript|data:text\/html))/i.test(
            a.value,
          ))
      )
        el.removeAttribute(a.name);
    }),
  );
  return d.body.innerHTML;
}
function safeMailDocument(markup) {
  const d = new DOMParser().parseFromString(String(markup || ""), "text/html");
  d.querySelectorAll(
    "script,iframe,object,embed,form,meta,link,svg,math",
  ).forEach((n) => n.remove());
  d.documentElement.querySelectorAll("*").forEach((el) =>
    [...el.attributes].forEach((a) => {
      if (
        /^on/i.test(a.name) ||
        (/^(href|src|xlink:href)$/i.test(a.name) &&
          /^\s*(?:javascript|vbscript):/i.test(a.value)) ||
        (a.name === "style" &&
          /(?:expression\s*\(|url\s*\(\s*["']?\s*(?:javascript|data:text\/html))/i.test(
            a.value,
          ))
      )
        el.removeAttribute(a.name);
    }),
  );
  return d.documentElement.outerHTML;
}
function extractMailSignature(markup) {
  const d = new DOMParser().parseFromString(String(markup || ""), "text/html"),
    el = d.querySelector("#Signature,[data-signature-name]");
  return el ? safeMailHtml(el.innerHTML) : "";
}
function stripMailSignature(markup) {
  const d = new DOMParser().parseFromString(String(markup || ""), "text/html");
  d.querySelectorAll("#Signature,[data-signature-name]").forEach(
    (el) => (el.outerHTML = '<div data-mis-signature-slot=""></div>'),
  );
  return safeMailDocument(d.documentElement.outerHTML);
}
function applyMailSignature(markup, signature) {
  if (!signature) return markup;
  return /data-mis-signature-slot/.test(markup)
    ? markup.replace(/<[^>]*data-mis-signature-slot[^>]*><\/[^>]+>/i, signature)
    : markup.replace(/<\/body\s*>/i, signature + "</body>");
}
function plainMailHtml(markup) {
  const d = new DOMParser().parseFromString(String(markup || ""), "text/html"),
    text = d.body.innerHTML
      .replace(/<br\s*\/?\s*>/gi, "\n")
      .replace(/<\/(?:p|div|li|tr|td|table|h[1-6])\s*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
    box = d.createElement("div");
  box.innerHTML = text;
  return box.textContent
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function mailSignatureOwnerMatch(from) {
  const own = (DB.cfg()?.email || "").trim().toLowerCase(),
    sender =
      (String(from || "").match(/<([^>]+)>/) || [])[1] || String(from || "");
  return !!own && sender.trim().toLowerCase() === own;
}
const DEFAULT_TPL = {
  from: "",
  cc: "",
  subj: "Information required for surveillance of {{C}}",
  text: "Dear Sir/Madam,\n\nThis is with regard to the surveillance of the rating of {Company}. Kindly share the information and documents required for surveillance.\n\nRegards,",
  signature: "",
  html: "",
  att: null,
};
let TPL = Object.assign({}, DEFAULT_TPL, S.mail || {});
function loadMailSettings() {
  TPL = Object.assign({}, DEFAULT_TPL, S.mail || {});
  if (TPL.html) {
    const sig = extractMailSignature(TPL.html);
    if (sig) {
      TPL.html = stripMailSignature(TPL.html);
      if (!TPL.signature && mailSignatureOwnerMatch(TPL.from))
        TPL.signature = sig;
    }
  }
}
const ML = () =>
  Object.assign(
    {
      cc: TPL.cc || "",
      r1: "Dear {Contact},\n\nThis is a gentle reminder to our mail below regarding the information required for the surveillance of {Company}. Kindly share the details at the earliest.\n\nRegards,",
      r2: "Dear {Contact},\n\nThis is a second reminder to our mail below. Kindly share the information required for the surveillance of {Company} at the earliest, failing which the rating may be reviewed on the basis of the information available.\n\nRegards,",
    },
    S.mail || {},
  );
const fT = (t, c) =>
  t.replace(
    /\{(\w+)\}/g,
    (m, k) =>
      ({
        Company: c.n,
        Contact: c.p || "Sir/Madam",
        Analyst: c.an,
        Date: fd(iso(TODAY)),
        Amount: c.a ?? "",
      })[k] ?? m,
  );
const dueM = (c) => {
  const m = c.ml || {},
    D = m.d || {},
    X = m.s || {};
  return ["m1", "r1", "r2"].filter((k) => D[k] && !X[k] && D[k] <= iso(TODAY));
};
const mst = (c) => {
  const m = c.ml || {},
    D = m.d || {},
    X = m.s || {},
    k = ["m1", "r1", "r2"].find((k) => D[k] && !X[k]);
  if (k)
    return `<span class="tag ${D[k] <= iso(TODAY) ? "warn" : "nu"}">${SH[k]} ${fd(D[k])}</span>`;
  const l = ["r2", "r1", "m1"].find((k) => X[k]);
  return l ? `<span class="tag ok">${SH[l]} prepared</span>` : "";
};
const enc = (t) => {
    const a = new TextEncoder().encode(t);
    let r = "";
    for (let i = 0; i < a.length; i += 8192)
      r += String.fromCharCode.apply(null, a.subarray(i, i + 8192));
    return btoa(r);
  },
  wr = (b) => b.replace(/.{1,76}/g, "$&\r\n"),
  eh = (t) => (/^[\x20-\x7e]*$/.test(t) ? t : "=?UTF-8?B?" + enc(t) + "?=");
function draft(c, k, to, cc) {
  loadMailSettings();
  const M = ML(),
    toHeader = window.MISLogic.formatEmailHeader(to),
    outlookTo = window.MISLogic.formatOutlookRecipients(to),
    sj = fT(
      String(TPL.subj || DEFAULT_TPL.subj)
        .replace(/Company Name/g, c.n)
        .replace(/\bCompany\b/g, c.n)
        .replace(/\{\{C\}\}/g, c.n),
      c,
    );
  c.ml = c.ml || {};
  const rootId =
    c.ml.firstMessageId ||
    "<mis-" +
      c.id +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2) +
      "@pratham-mis.invalid>";
  c.ml.firstMessageId = rootId;
  const messageId =
    k === "m1"
      ? rootId
      : "<mis-" +
        c.id +
        "-" +
        k +
        "-" +
        Date.now().toString(36) +
        "-" +
        Math.random().toString(36).slice(2) +
        "@pratham-mis.invalid>";
  const personalize = (t) =>
    fT(
      String(t || "")
        .replace(/\{\{C\}\}/g, c.n)
        .replace(/Company Name/g, c.n)
        .replace(/\bCompany\b/g, c.n),
      c,
    );
  const baseText = personalize(TPL.text || DEFAULT_TPL.text);
  const signatureHtml = TPL.signature
    ? '<div class="mis-mail-signature">' +
      safeMailHtml(fT(TPL.signature, c)) +
      "</div>"
    : "";
  const firstBody = TPL.html
    ? personalize(TPL.html)
    : "<html><body>" +
      esc(baseText).replace(/\r?\n/g, "<br>") +
      "</body></html>";
  const first = applyMailSignature(firstBody, signatureHtml);
  const inner = (h) =>
    h.replace(/^[\s\S]*?<body[^>]*>/i, "").replace(/<\/body>[\s\S]*$/i, "");
  const pd = (x) => (c.ml && c.ml.d && c.ml.d[x]) || iso(TODAY);
  const hd = (x) =>
    `<div style="border-top:1px solid #b5c4df;padding:6px 0;font:11pt Calibri,Arial,sans-serif"><b>Sent:</b> ${fd(pd(x))}<br><b>To:</b> ${esc(toHeader)}<br><b>Cc:</b> ${esc(cc)}<br><b>Subject:</b> ${x === "m1" ? "" : "RE: "}${esc(sj)}</div>`;
  const rem = (x) =>
    `<div style="font:12pt 'Aptos Narrow',Aptos,Calibri,sans-serif">${esc(fT(M[x], c)).replace(/\n/g, "<br>")}</div>${signatureHtml}<br>`;
  let html, plain;
  if (k === "m1") {
    html = first;
    plain = TPL.html
      ? plainMailHtml(first)
      : baseText + (TPL.signature ? "\n\n" + plainMailHtml(signatureHtml) : "");
  } else {
    html =
      "<html><body>" +
      rem(k) +
      (k === "r2" ? ["r1", "m1"] : ["m1"])
        .map((x) => hd(x) + (x === "m1" ? inner(first) : rem(x)))
        .join("") +
      "</body></html>";
    plain =
      fT(M[k], c) +
      (TPL.signature ? "\n\n" + plainMailHtml(signatureHtml) : "");
  }
  const B1 = "=_m" + Math.random().toString(36).slice(2),
    B2 = "=_a" + Math.random().toString(36).slice(2),
    part = (t, b) =>
      `--${B2}\r\nContent-Type: ${t}; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n${wr(enc(b))}`;
  let e = `X-Unsent: 1\r\nTo: ${toHeader}\r\nCc: ${cc}\r\nSubject: ${eh((k === "m1" ? "" : "RE: ") + sj)}\r\nMessage-ID: ${messageId}\r\n${k === "m1" ? "" : "In-Reply-To: " + rootId + "\r\nReferences: " + rootId + "\r\n"}MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="${B1}"\r\n\r\n--${B1}\r\nContent-Type: multipart/alternative; boundary="${B2}"\r\n\r\n${part("text/plain", plain)}${part("text/html", html)}--${B2}--\r\n`;
  if (k === "m1" && TPL.att)
    e += `--${B1}\r\nContent-Type: ${TPL.att.type}; name="${TPL.att.name}"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename="${TPL.att.name}"\r\n\r\n${wr(TPL.att.b64)}`;
  return {
    name: `${KN[k]} - ${clean(c.n)}.eml`,
    data: e + `--${B1}--\r\n`,
    to: outlookTo,
    toHeader,
    cc,
    subj: (k === "m1" ? "" : "RE: ") + sj,
    html,
    k,
    dt: (c.ml && c.ml.d && c.ml.d[k]) || "",
    messageId,
    threadId: rootId,
  };
}
function mark(c, k) {
  c.ml = c.ml || {};
  c.ml.s = Object.assign({}, c.ml.s, { [k]: iso(TODAY) });
}
function mailDlg(id) {
  const c = co(id),
    m = c.ml || {},
    D = m.d || {},
    X = m.s || {},
    dlg = $("#dlg"),
    M = ML();
  dlg.dataset.id = id;
  dlg.innerHTML = `<div class="dh">Mails · ${esc(c.n)}</div><div class="db"><label class="f">To (client)<input id="mt" inputmode="email" value="${esc(c.em || "")}" placeholder="name@example.com; team@example.com"></label><label class="f">CC<input id="mc" value="${esc(M.cc)}"></label><p class="f mut email-hint">Use semicolons between client addresses. The checklist draft will include each address.</p>
 ${Object.entries(KN)
   .map(
     ([k, v]) =>
       `<div class="f" style="display:grid;grid-template-columns:1fr 150px auto;gap:8px;align-items:center"><b>${esc(v)}${X[k] ? ` <span class="tag ok">prepared ${fd(X[k])}</span>` : ""}</b><input type="date" data-pd="${k}" value="${esc(M.toISO(D[k]) || "")}"><button class="btn p" data-mk="${k}">Download .eml draft</button></div>`,
   )
   .join("")}
 <p class="f mut" style="margin:0;font-size:12px">Set dates for the checklist and each follow-up. Create the checklist first, then reminders one by one; reminders stay threaded with the checklist. Use Mail wording to load your complete .eml template and its workbook. EML downloads are editable drafts; use the Classic Outlook script to submit messages from Outlook. Future-dated messages stay in the selected sender’s Outbox until 10:00; after Outlook sends them, check that account’s Sent Items. Keep Classic Outlook open and online. The MIS cannot verify mailbox delivery.</p></div><div class="df"><button class="btn" value="t">Mail wording…</button><button class="btn" value="x">Close</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const k = e.target.dataset.mk,
      v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (k) {
      e.preventDefault();
      const to = $("#mt").value.trim(),
        cc = $("#mc").value.trim();
      if (!to) return toast("Add the client email before creating a draft");
      if (!window.MISLogic.isValidEmailList(to))
        return toast(
          "Enter valid client email address(es), separated by semicolons",
        );
      c.em = to;
      try {
        const d = draft(c, k, to, cc);
        await out(d.name, d.data);
      } catch (error) {
        console.error("MIS EML download failed", error);
        return toast(
          "Could not download the .eml file. Allow downloads for this site and try again",
        );
      }
      mark(c, k);
      save();
      render();
      return mailDlg(id);
    }
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "t") return mailSet(id);
  };
}
function mailSet(id, returnToBulk = false, selectedIds = null) {
  loadMailSettings();
  const M = ML(),
    dlg = $("#dlg"),
    K = [
      ["r1", "Reminder 1 wording", 6],
      ["r2", "Reminder 2 wording", 6],
    ];
  dlg.innerHTML =
    '<div class="dh">Mail wording</div><div class="db">' +
    '<label class="f">Default CC<input id="mx_cc" value="' +
    esc(M.cc) +
    '"></label>' +
    '<label class="f">Load complete .eml template (message and attachments)<input type="file" id="mail-eml-template" accept=".eml,message/rfc822"></label>' +
    '<label class="f">Checklist subject<input id="mx_subj" value="' +
    esc(TPL.subj) +
    '"></label>' +
    '<label class="f">Checklist message<textarea id="mx_text" rows="7">' +
    esc(TPL.text) +
    "</textarea></label>" +
    '<label class="f">Load signature from Outlook .eml<input type="file" id="mail-signature-eml" accept=".eml,message/rfc822"></label>' +
    '<label class="f">Add signature images<input type="file" id="mail-signature-images" accept="image/*" multiple></label>' +
    '<div class="f"><span>Personal signature · paste formatted text, tables, and images here</span><div id="mx_signature" contenteditable="true" role="textbox" aria-label="Personal email signature" aria-multiline="true" style="min-height:120px;max-height:260px;overflow:auto;border:1px solid #888;border-radius:8px;padding:10px;background:#fff;color:#111">' +
    safeMailHtml(TPL.signature) +
    "</div></div>" +
    K.map(
      ([k, l, r]) =>
        '<label class="f">' +
        l +
        '<textarea id="mx_' +
        k +
        '" rows="' +
        r +
        '">' +
        esc(M[k]) +
        "</textarea></label>",
    ).join("") +
    '<p class="f mut">The checklist and reminders are saved in this MIS. Placeholders: {Company}, {Contact}, {Analyst}, {Date}, {Amount}; the subject also supports {{C}}. The uploaded .eml supplies the formatted checklist, CC, and attachments. Paste a rich signature or load it from its .eml; the signature is saved with this signed-in analyst account and used in checklists and reminders.</p></div>' +
    '<div class="df"><button class="btn" value="r">Restore defaults</button><button class="btn" value="x">Back</button><button class="btn p" value="ok">Save wording</button></div>';
  dlg.showModal();
  dlg.onchange = async (e) => {
    if (e.target.id === "mail-signature-eml") {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const t = M.parseEml(await f.text()),
          sig = extractMailSignature(t.html);
        if (!sig)
          return toast("No Outlook Signature block found in that .eml file");
        $("#mx_signature").innerHTML = sig;
        toast(
          "Signature loaded with its table and images; choose Save wording",
        );
      } catch (err) {
        toast("Could not read that signature: " + err.message);
      }
      return;
    }
    if (e.target.id === "mail-signature-images") {
      const editor = $("#mx_signature");
      for (const f of [...(e.target.files || [])]) {
        if (
          !/^image\/(?:png|jpe?g|gif|webp|bmp)$/i.test(f.type) ||
          f.size > 1024 * 1024
        )
          return toast("Choose image files smaller than 1 MB");
        const src = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(f);
          }),
          img = document.createElement("img");
        img.src = src;
        img.alt = f.name;
        img.style.maxWidth = "320px";
        editor.appendChild(img);
        editor.appendChild(document.createElement("br"));
      }
      return;
    }
    if (e.target.id !== "mail-eml-template") return;
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const t = M.parseEml(await f.text());
      if (!t.html && !t.text)
        return toast("No readable message body was found in that .eml file");
      const sig = extractMailSignature(t.html);
      TPL.html = sig ? stripMailSignature(t.html) : safeMailDocument(t.html);
      if (sig && !M.signature && mailSignatureOwnerMatch(t.from)) {
        TPL.signature = sig;
        $("#mx_signature").innerHTML = sig;
      }
      $("#mx_cc").value = t.cc || "";
      $("#mx_subj").value = t.subj || TPL.subj;
      $("#mx_text").value = t.text || "";
      TPL.att = t.att;
      toast(
        "Template loaded with its formatted message and attachments; choose Save wording",
      );
    } catch (err) {
      toast("Could not read that .eml template: " + err.message);
    }
  };
  dlg.onclick = (e) => {
    const v = e.target.closest("button")?.value;
    if (!v) return;
    e.preventDefault();
    if (v === "x") return returnToBulk ? bulkMail(selectedIds) : mailDlg(id);
    if (v === "r") {
      S.mail = null;
      TPL = Object.assign({}, DEFAULT_TPL);
      save();
      return mailSet(id, returnToBulk, selectedIds);
    }
    const signature = safeMailHtml($("#mx_signature").innerHTML);
    if (signature.length > 1500000)
      return toast("Signature is too large; keep it under 1.5 MB");
    S.mail = {
      cc: $("#mx_cc").value.trim(),
      subj: $("#mx_subj").value,
      text: $("#mx_text").value,
      html: TPL.html || "",
      signature,
      att: TPL.att || null,
      r1: $("#mx_r1").value,
      r2: $("#mx_r2").value,
    };
    TPL = Object.assign({}, DEFAULT_TPL, S.mail);
    save();
    toast("Mail wording saved");
    return returnToBulk ? bulkMail(selectedIds) : mailDlg(id);
  };
}
function vbs(items) {
  const ymd = (dt) =>
      dt && dt >= iso(TODAY)
        ? [+dt.slice(0, 4), +dt.slice(5, 7), +dt.slice(8, 10)].join(",")
        : "0,0,0",
    ch = (x, v) => {
      const b = enc(v);
      let o = x + '=""\r\n';
      for (let i = 0; i < b.length; i += 200)
        o += `${x}=${x}&"${b.slice(i, i + 200)}"\r\n`;
      return o;
    },
    need = items.some((i) => i.k === "m1" && TPL.att),
    attName = TPL.att
      ? String(TPL.att.name || "attachment").replace(/[^a-zA-Z0-9._ -]/g, "_")
      : "x";
  return `' Pratham MIS Tracker: sends ${items.length} email(s) through Classic Outlook
Option Explicit
Dim T,C,S,H,A,ol,fso,tmp,cnt,failed,xa,na,sa,accounts,candidate,selectedAccount,smtp,senderAddress,firstAddress,accountList,accountCount,answer,ccText,failList
Function D(b)
Dim x,n,s
Set x=CreateObject("MSXML2.DOMDocument")
Set n=x.createElement("b")
n.dataType="bin.base64"
n.text=b
Set s=CreateObject("ADODB.Stream")
s.Type=1
s.Open
s.Write n.nodeTypedValue
s.Position=0
s.Type=2
s.Charset="utf-8"
D=s.ReadText
s.Close
End Function
Sub Mk(withAtt,y,mo,dy)
Dim m,ccText
On Error Resume Next
Err.Clear
Set m=ol.CreateItem(0)
If Err.Number<>0 Then
failed=failed+1
If failed<=5 Then failList=failList&vbCrLf&D(S)&": Outlook could not create the message: "&Err.Description
Err.Clear
On Error GoTo 0
Exit Sub
End If
m.To=D(T)
ccText=Trim(D(C))
If InStr(1,LCase(Replace(ccText," ","")),"opjain@infomerics.com",vbTextCompare)=0 Then
If Len(ccText)>0 Then ccText=ccText&"; "
ccText=ccText&"opjain@infomerics.com"
End If
m.CC=ccText
m.Subject=D(S)
m.HTMLBody=D(H)
If withAtt Then m.Attachments.Add tmp
If y>0 Then m.DeferredDeliveryTime=DateSerial(y,mo,dy)+TimeSerial(10,0,0)
If Err.Number<>0 Then
failed=failed+1
If failed<=5 Then failList=failList&vbCrLf&D(S)&": Outlook could not prepare the message: "&Err.Description
Err.Clear
m.Save
Err.Clear
On Error GoTo 0
Exit Sub
End If
Err.Clear
Set m.SendUsingAccount=selectedAccount
If Err.Number<>0 Then
failed=failed+1
If failed<=5 Then failList=failList&vbCrLf&D(S)&": Outlook could not select the sender account: "&Err.Description
Err.Clear
m.Close 1
On Error GoTo 0
Exit Sub
End If
Err.Clear
m.Send
If Err.Number<>0 Then
failed=failed+1
If failed<=5 Then failList=failList&vbCrLf&D(S)&": Outlook rejected Send: "&Err.Description
Err.Clear
m.Save
Err.Clear
Else
cnt=cnt+1
End If
On Error GoTo 0
End Sub
On Error Resume Next
Set ol=CreateObject("Outlook.Application")
If Err.Number<>0 Then
MsgBox "Could not start classic Outlook. Please open Outlook and run this file again.",16
WScript.Quit
End If
On Error GoTo 0
Set accounts=ol.Session.Accounts
accountCount=0
accountList=""
firstAddress=""
For Each candidate In accounts
smtp=""
On Error Resume Next
smtp=CStr(candidate.SmtpAddress)
If Err.Number=0 Then
smtp=Trim(smtp)
If Len(smtp)>0 Then
accountCount=accountCount+1
If Len(firstAddress)=0 Then firstAddress=smtp
accountList=accountList&vbCrLf&smtp
End If
End If
Err.Clear
On Error GoTo 0
Next
If accountCount=0 Then
MsgBox "No Outlook sending account with an email address was found. Nothing was sent.",16
WScript.Quit
End If
If accountCount=1 Then
senderAddress=firstAddress
Else
senderAddress=Trim(InputBox("Enter the exact sender email address to use:"&vbCrLf&accountList,"Choose Outlook sender"))
End If
If Len(senderAddress)=0 Then
MsgBox "No sender account was selected. Nothing was sent.",64
WScript.Quit
End If
Set selectedAccount=Nothing
For Each candidate In accounts
smtp=""
On Error Resume Next
smtp=CStr(candidate.SmtpAddress)
If Err.Number=0 And LCase(Trim(smtp))=LCase(senderAddress) Then Set selectedAccount=candidate
Err.Clear
On Error GoTo 0
If Not selectedAccount Is Nothing Then Exit For
Next
If selectedAccount Is Nothing Then
MsgBox "That email address is not an Outlook sending account. Nothing was sent."&vbCrLf&accountList,16
WScript.Quit
End If
answer=MsgBox("This will send " & CStr(${items.length}) & " email(s) from " & senderAddress & " and copy O. P. Jain (opjain@infomerics.com)." & vbCrLf & vbCrLf & "Continue? Future-dated emails will stay in Outlook's Outbox until 10:00 on their selected date. After Outlook sends them, check Sent Items for the selected sender. Keep Classic Outlook open and online.",vbYesNo+vbQuestion+vbDefaultButton2,"Confirm Outlook send")
If answer<>vbYes Then
MsgBox "Cancelled. Nothing was sent.",64
WScript.Quit
End If
Set fso=CreateObject("Scripting.FileSystemObject")
tmp=fso.GetSpecialFolder(2)&Chr(92)&"${attName}"
${
  need
    ? ch("A", TPL.att.b64.replace(/^/, "")) +
      `On Error Resume Next
Err.Clear
Set xa=CreateObject("MSXML2.DOMDocument")
Set na=xa.createElement("b")
na.dataType="bin.base64"
na.text=A
Set sa=CreateObject("ADODB.Stream")
sa.Type=1
sa.Open
sa.Write na.nodeTypedValue
sa.SaveToFile tmp,2
If Err.Number<>0 Then
MsgBox "Could not prepare the Excel attachment. Nothing was sent.",16
WScript.Quit
End If
sa.Close
On Error GoTo 0
`
    : ""
}${items.map((i) => ch("T", i.to) + ch("C", i.cc) + ch("S", i.subj) + ch("H", i.html) + "Mk " + (i.k === "m1" && TPL.att ? "True" : "False") + "," + ymd(i.dt) + "\r\n").join("")}On Error Resume Next
If fso.FileExists(tmp) Then fso.DeleteFile tmp
If failed=0 Then
MsgBox "Outlook accepted "&cnt&" email(s) from "&senderAddress&"; this confirms submission, not delivery. Future-dated messages stay in Outbox until 10:00 on their selected date. After Outlook sends them, check this account's Sent Items. Keep Classic Outlook online and connected.",64
Else
MsgBox cnt&" email(s) submitted; "&failed&" could not be sent. Failed messages were saved as Outlook drafts when possible:"&failList&vbCrLf&vbCrLf&"Check Outlook Drafts and Outbox. If a scheduled message remains in Outbox after its due time, verify Outlook is online and run Send/Receive.",48
End If
`.replace(/\r?\n/g, "\r\n");
}
const ymdS = (dt) =>
  dt && dt > iso(TODAY)
    ? [+dt.slice(0, 4), +dt.slice(5, 7), +dt.slice(8, 10)].join(",")
    : "0,0,0";
const payload = (it) => {
  const L = [];
  if (it.some((i) => i.k === "m1") && TPL.att)
    L.push("ATT|" + TPL.att.name + "|" + TPL.att.b64);
  it.forEach((i) =>
    L.push(
      [
        "MAIL",
        i.k,
        enc(i.toHeader || i.to),
        enc(i.cc),
        enc(i.subj),
        enc(i.html),
        ymdS(i.dt),
      ].join("|"),
    ),
  );
  return L.join("\r\n") + "\r\n";
};
function bulkMail(ids) {
  const cs = (ids ? ids.map(co) : S.bk.map((b) => co(b.id))).filter(Boolean),
    dlg = $("#dlg"),
    M = ML(),
    d0 = (cs[0] && cs[0].ml && cs[0].ml.d) || {},
    nm = cs.filter((c) => !c.em).length,
    bad = cs.filter(
      (c) => c.em && !window.MISLogic.isValidEmailList(c.em),
    ).length;
  if (!cs.length)
    return toast(
      ids ? "Select cases first" : "Select cases in the committee basket first",
    );
  dlg.innerHTML =
    '<div class="dh">Mails for ' +
    cs.length +
    ' selected case(s)</div><div class="db"><label class="f">Default CC<input id="bc2" value="' +
    esc(M.cc) +
    '"></label>' +
    Object.entries(KN)
      .map(
        ([k, v]) =>
          '<div class="f" style="display:grid;grid-template-columns:1fr 160px;gap:8px;align-items:center"><b>' +
          v +
          ': date for all selected cases</b><input type="date" id="bd_' +
          k +
          '" value="' +
          ((d0 && d0[k]) || "") +
          '"></div>',
      )
      .join("") +
    '<label class="f">Create now<select id="bk2">' +
    Object.entries(KN)
      .map(([k, v]) => '<option value="' + k + '">' + v + "</option>")
      .join("") +
    '<option value="all" selected>All three mails for each company</option></select></label>' +
    '<p class="f mut" style="margin:0;font-size:12px">' +
    (nm
      ? '<b style="color:var(--bad)">' +
        nm +
        " case(s) have no client email; update them before creating drafts.</b> "
      : "") +
    (bad
      ? '<b style="color:var(--bad)">' +
        bad +
        " case(s) have invalid client email address(es); update them before creating drafts.</b> "
      : "") +
    "Separate multiple client addresses with semicolons; each address is included in the To field. Download .eml ZIP creates editable drafts and does not send. The classic Outlook script selects a sender account once, copies O. P. Jain, and submits after one confirmation. Future-dated messages remain in that account’s Outbox until 10:00; after delivery, check that account’s Sent Items. Keep Classic Outlook open and online. The MIS cannot read Outlook delivery status. When you create all three mails, blank or same-day reminders are automatically queued 7 and 14 days after the checklist. Later reminder dates you enter are kept.</p></div>" +
    '<div class="df"><button class="btn" value="t">Mail wording…</button><button class="btn" value="s">Save dates</button><button class="btn" value="v">Classic Outlook script · send after confirmation</button><button class="btn p" value="z">Download .eml ZIP</button><button class="btn" value="x">Close</button></div>';
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "t")
      return mailSet(
        cs[0].id,
        true,
        cs.map((c) => c.id),
      );
    if (v !== "s" && nm)
      return toast(
        "Update the missing client email addresses before creating drafts",
      );
    if (v !== "s" && bad)
      return toast(
        "Fix invalid client email address(es) before creating drafts",
      );
    const before = cloneState(),
      dt = {};
    Object.keys(KN).forEach((k) => {
      const x = $("#bd_" + k).value;
      if (x) dt[k] = x;
    });
    cs.forEach((c) => {
      c.ml = c.ml || {};
      c.ml.d = Object.assign({}, c.ml.d, dt);
    });
    if (v === "s") {
      save();
      dlg.close();
      render();
      return toastUndo(
        "Mail dates set for all " + cs.length + " selected cases",
        before,
      );
    }
    const k = $("#bk2").value,
      ks = k === "all" ? ["m1", "r1", "r2"] : [k];
    if (k === "all")
      cs.forEach((c) => {
        c.ml = c.ml || {};
        c.ml.d = M.staggerMailDates(c.ml.d || {}, iso(TODAY));
      });
    const cc = $("#bc2").value.trim(),
      dr = cs.flatMap((c) => ks.map((x) => draft(c, x, c.em || "", cc)));
    try {
      if (v === "z") {
        await preparePizZip(e.target.closest("button"));
        const z = new window.PizZip();
        dr.forEach((d) => z.file(d.name, d.data));
        await out("Mail drafts.zip", z.generate({ type: "uint8array" }));
      } else if (v === "v")
        await out(
          "MIS-Outlook-Send-" +
            iso(TODAY).replace(/-/g, "") +
            "-" +
            Date.now() +
            ".vbs",
          vbs(dr),
        );
    } catch (error) {
      console.error("MIS mail-file download failed", error);
      S = before;
      dlg.close();
      render();
      return toast(
        "Could not download the mail file. Allow downloads for this site and try again",
      );
    }
    cs.forEach((c) => ks.forEach((x) => mark(c, x)));
    save();
    dlg.close();
    render();
    toastUndo(
      v === "z"
        ? dr.length + " .eml files downloaded"
        : "Created a Classic Outlook send script for " +
            dr.length +
            " emails. Run it and confirm once to send.",
      before,
    );
  };
}
async function zipDue() {
  const invalid = list().filter(
    (c) => dueM(c).length && c.em && !window.MISLogic.isValidEmailList(c.em),
  ).length;
  if (invalid)
    return toast(
      "Fix invalid client email address(es) for due cases before creating drafts",
    );
  let z;
  try {
    await preparePizZip($("#zdue"));
    z = new window.PizZip();
  } catch (error) {
    return toast("Could not prepare the mail archive. Retry after reloading the page.");
  }
  const before = cloneState();
  let n = 0,
    nm = 0;
  for (const c of list()) {
    for (const k of dueM(c)) {
      if (!c.em) nm++;
      const d = draft(c, k, c.em || "", ML().cc);
      z.file(d.name, d.data);
      mark(c, k);
      n++;
    }
  }
  if (!n) return toast("No mails are due");
  try {
    await out("Due mail drafts.zip", z.generate({ type: "uint8array" }));
  } catch (error) {
    console.error("MIS due-mail download failed", error);
    S = before;
    render();
    return toast(
      "Could not download the .eml ZIP. Allow downloads for this site and try again",
    );
  }
  save();
  render();
  toastUndo(
    n + " drafts created" + (nm ? " (" + nm + " without a client email)" : ""),
    before,
  );
}
/* ---------- Supabase sync ---------- */
let XH = null,
  XB = false,
  xt,
  XQueued = false,
  failedSnapshot = null;
const xst = (t, c) => {
  const e = $("#sync-status"),
    b = $("#sync-retry"),
    state = c === "o" ? "synced" : c === "w" ? "failed" : c || "saving";
  if (e) {
    e.textContent = t;
    e.dataset.state = state;
  }
  if (b) b.hidden = !DB.cfg() || (state !== "failed" && state !== "offline");
};
const xnow = () =>
  new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
async function xPull(first) {
  if (!DB.cfg()) return;
  XH = XH || { db: true };
  return dbPull(first);
}
function xPushSoon() {
  if (!DB.cfg()) return;
  XQueued = true;
  xst("Saving…", "saving");
  clearTimeout(xt);
  xt = setTimeout(() => xPushDb(), 650);
}
async function xPush() {
  if (!DB.cfg()) return false;
  return xPushDb();
}
async function retrySync() {
  if (failedSnapshot) {
    const retry = failedSnapshot;
    failedSnapshot = null;
    dbApply(merge3(DB.base, dbState(), retry, "local"));
    S.xd = true;
    render();
    return xPushDb();
  }
  return xPull(true);
}
function patchXlsx(buf, cos) {
  const z = new window.PizZip(buf),
    P = (t) => new DOMParser().parseFromString(t, "application/xml"),
    M = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const rel = {};
  [
    ...P(z.file("xl/_rels/workbook.xml.rels").asText()).getElementsByTagName(
      "Relationship",
    ),
  ].forEach((r) => (rel[r.getAttribute("Id")] = r.getAttribute("Target")));
  const sh = [
    ...P(z.file("xl/workbook.xml").asText()).getElementsByTagName("sheet"),
  ].find((q) => q.getAttribute("name") === "ALL");
  if (!sh) throw new Error("no ALL sheet");
  const path = "xl/" + rel[sh.getAttribute("r:id")].replace(/^\/?(xl\/)?/, "");
  const ss = [],
    sx = z.file("xl/sharedStrings.xml");
  if (sx)
    [...P(sx.asText()).getElementsByTagName("si")].forEach((si) =>
      ss.push(
        [...si.getElementsByTagName("t")].map((t) => t.textContent).join(""),
      ),
    );
  const doc = P(z.file(path).asText()),
    sd = doc.getElementsByTagName("sheetData")[0],
    rows = [...sd.getElementsByTagName("row")],
    ci = (x) =>
      x
        .replace(/\d/g, "")
        .split("")
        .reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
  const cv = (c) => {
    if (!c) return null;
    const t = c.getAttribute("t"),
      v = c.getElementsByTagName("v")[0],
      is = c.getElementsByTagName("is")[0];
    if (t === "inlineStr" && is)
      return [...is.getElementsByTagName("t")]
        .map((q) => q.textContent)
        .join("");
    if (!v) return null;
    return t === "s"
      ? ss[+v.textContent]
      : t === "b"
        ? v.textContent === "1"
        : t === "str"
          ? v.textContent
          : +v.textContent;
  };
  const cell = (row, col) =>
      [...row.getElementsByTagName("c")].find(
        (c) => c.getAttribute("r") === col + row.getAttribute("r"),
      ),
    cvs = (row, col) => cv(cell(row, col));
  const hd = {};
  [...rows[0].getElementsByTagName("c")].forEach((c) => {
    const v = cv(c);
    if (typeof v === "string")
      hd[v.trim().toLowerCase()] = c.getAttribute("r").replace(/\d/g, "");
  });
  const col = (n) => hd[n];
  ["name", "amount", "last pr date", "lt rating", "st rating", "done"].forEach(
    (n) => {
      if (!col(n)) throw new Error("Column “" + n + "” not found in ALL");
    },
  );
  let tcol = hd["transfer"] || hd["transferred"] || "R";
  if (!(hd["transfer"] || hd["transferred"]))
    rows.forEach((r) =>
      [...r.getElementsByTagName("c")].forEach((c) => {
        if (
          cv(c) === "Transfer" &&
          !Object.values(hd).includes(c.getAttribute("r").replace(/\d/g, ""))
        )
          tcol = c.getAttribute("r").replace(/\d/g, "");
      }),
    );
  const mk = (c, x) => {
    const e = doc.createElementNS(M, "v");
    e.textContent = x;
    c.appendChild(e);
  };
  const setC = (row, cl, val) => {
    const r = row.getAttribute("r");
    let c = cell(row, cl);
    if (!c) {
      c = doc.createElementNS(M, "c");
      c.setAttribute("r", cl + r);
      const nx = [...row.getElementsByTagName("c")].find(
        (e) => ci(e.getAttribute("r")) > ci(cl + r),
      );
      nx ? row.insertBefore(c, nx) : row.appendChild(c);
    }
    while (c.firstChild) c.removeChild(c.firstChild);
    c.removeAttribute("t");
    if (val === null || val === "") return;
    if (typeof val === "boolean") {
      c.setAttribute("t", "b");
      mk(c, val ? "1" : "0");
    } else if (typeof val === "number") mk(c, String(val));
    else {
      c.setAttribute("t", "inlineStr");
      const is = doc.createElementNS(M, "is"),
        t = doc.createElementNS(M, "t");
      t.setAttribute("xml:space", "preserve");
      t.textContent = val;
      is.appendChild(t);
      c.appendChild(is);
    }
  };
  const ser = (iso) =>
      Math.round(
        (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) -
          Date.UTC(1899, 11, 30)) /
          864e5,
      ),
    nameC = col("name"),
    idx = new Map();
  rows.slice(1).forEach((r) => {
    const n = cvs(r, nameC);
    if (n) {
      const k = key(n);
      idx.set(k, (idx.get(k) || []).concat(r));
    }
  });
  const used = new Map(),
    nz = (x) =>
      String(x ?? "")
        .replace(/\u00a0/g, " ")
        .trim();
  let ch = 0,
    last = rows[rows.length - 1];
  const FD = [
    ["a", "amount", "n"],
    ["an", "previous analyst", "s"],
    ["gh", "group head", "s"],
    ["lp", "last pr date", "d"],
    ["lt", "lt rating", "lt"],
    ["st", "st rating", "st"],
    ["p", "contact person", "s"],
    ["ph", "number", "s"],
    ["em", "email", "s"],
    ["cd", "committee date", "d"],
  ];
  const apply = (row, c) => {
    const set = (cl, v) => {
      setC(row, cl, v);
      ch++;
    };
    for (const [f, h, k] of FD) {
      const cl = col(h);
      if (!cl) continue;
      const d = c[f],
        cur = cvs(row, cl);
      if (
        f === "cd" &&
        !d &&
        typeof cur === "number" &&
        (clrs().some((z) => ser(z) === Math.round(cur)) ||
          clrc().includes(key(c.n) + "|" + M.parseImportDate(cur)))
      ) {
        set(cl, null);
        continue;
      }
      if (d === null || d === "" || d === undefined) continue;
      if (f === "p" && nz(d) === nz(splitC(String(cur ?? ""), "")[0])) continue;
      if (
        f === "ph" &&
        !cur &&
        nz(d) ===
          nz(splitC(String(cvs(row, col("contact person")) ?? ""), "")[1])
      )
        continue;
      if (k === "n") {
        if (cur !== d) set(cl, d);
      } else if (k === "d") {
        if (!(typeof cur === "number" && Math.round(cur) === ser(d)))
          set(cl, ser(d));
      } else if (k === "s") {
        if (nz(cur) !== nz(d)) set(cl, d);
      } else if (norm(String(cur ?? ""), k) !== d)
        set(cl, d.replace("; ISSUER NOT COOPERATING", "; INC"));
    }
    if (c.w) {
      if (!/withdrawn/i.test(String(cvs(row, col("lt rating")) ?? "")))
        set(col("lt rating"), "Withdrawn");
    }
    if (!!cvs(row, col("done")) !== prDone(c)) set(col("done"), prDone(c));
    const tr = cvs(row, tcol) === "Transfer";
    if (c.tr && !tr) set(tcol, "Transfer");
    else if (!c.tr && tr) set(tcol, null);
  };
  let add = 0;
  const tm =
    [...rows].reverse().find((r) => {
      const a = cell(r, "A");
      return a && a.getElementsByTagName("f").length;
    }) || rows[rows.length - 1];
  for (const c of cos) {
    const k0 = key(c.xn && idx.has(key(c.xn)) ? c.xn : c.n),
      u = used.get(k0) || 0,
      row = (idx.get(k0) || [])[u];
    used.set(k0, u + 1);
    if (row) {
      if (c.xn) {
        if (nz(cvs(row, nameC)) !== nz(c.n)) {
          setC(row, nameC, c.n);
          ch++;
        }
        (patchXlsx.ren = patchXlsx.ren || []).push(c);
      }
      apply(row, c);
      continue;
    }
    const n = +last.getAttribute("r") + 1,
      nr = tm.cloneNode(true);
    nr.setAttribute("r", n);
    [...nr.getElementsByTagName("c")].forEach((x) => {
      const cl = x.getAttribute("r").replace(/\d/g, "");
      x.setAttribute("r", cl + n);
      const f = x.getElementsByTagName("f")[0];
      while (x.firstChild) x.removeChild(x.firstChild);
      x.removeAttribute("t");
      if (f) {
        const e = doc.createElementNS(M, "f");
        e.textContent =
          cl === "A"
            ? `IF(OR(${col("lt rating")}${n}="Withdrawn",${tcol}${n}="Transfer"),"",($A$1-${col("last pr date")}${n})-365)`
            : `EDATE(${col("last pr date")}${n},12)`;
        x.appendChild(e);
      }
    });
    sd.appendChild(nr);
    setC(nr, nameC, c.n);
    setC(nr, col("done"), prDone(c));
    apply(nr, c);
    last = nr;
    add++;
  }
  if (!ch && !add) return null;
  if (add) {
    const d = doc.getElementsByTagName("dimension")[0];
    if (d)
      d.setAttribute(
        "ref",
        d.getAttribute("ref").replace(/\d+$/, last.getAttribute("r")),
      );
  }
  z.file(
    path,
    X +
      new XMLSerializer()
        .serializeToString(doc)
        .replace(/^<\?xml[^>]*\?>\s*/, ""),
  );
  let w = z.file("xl/workbook.xml").asText();
  w = /<calcPr/.test(w)
    ? w.replace(
        /<calcPr([^>]*?)\/>/,
        (m, a) =>
          "<calcPr" +
          a.replace(/ fullCalcOnLoad="[^"]*"/, "") +
          ' fullCalcOnLoad="1"/>',
      )
    : w;
  z.file("xl/workbook.xml", w);
  return z.generate({ type: "uint8array", compression: "DEFLATE" });
}

/* ---------- Database sync (Supabase): one shared, login-protected copy for every device ---------- */
const DB_URL = "https://wpkowlgljmcfvusrmsea.supabase.co",
  DB_KEY = "sb_publishable_e6bAV65GDPmgdbUn2Ja-2Q__z2q-5bu";
const DB = {
  ver: 0,
  base: null,
  lock: null,
  uid: null,
  metaUid: null,
  identityUid: null,
  identityMismatch: false,
  deletedRow: false,
  ready: false,
  loadError: null,
  templatesReady: false,
  templatesDirty: false,
  templateRefs: null,
  source: "ui",
  cfg: () => {
    try {
      const c = JSON.parse(localStorage.getItem("mis_db") || "null");
      return c ? { ...c, url: DB_URL, key: DB_KEY } : null;
    } catch (e) {
      return null;
    }
  },
};
const dbSaveCfg = (c) => {
    try {
      localStorage.setItem("mis_db", JSON.stringify(c));
    } catch (e) {}
  },
  dbSaveMeta = () => {
    try {
      localStorage.setItem(
        "mis_db_meta",
        JSON.stringify({ ver: DB.ver, uid: DB.uid }),
      );
    } catch (e) {}
  },
  dbLoadMeta = () => {
    DB.ver = 0;
    DB.base = null;
    try {
      const m = JSON.parse(localStorage.getItem("mis_db_meta") || "null");
      DB.metaUid = (m && m.uid) || null;
    } catch (e) {}
  };
const dbState = () => {
  const o = MISDBTemplates.stripPayload(S);
  delete o.xd;
  delete o.issues;
  o.co.forEach((c) => {
    delete c.dn;
    delete c.dd;
  });
  return o;
};
function updateAuthAction() {
  const on = !!DB.cfg(),
    a = $("#auth-action"),
    s = $("#sync-status"),
    b = $("#dbs"),
    profile = $("#profile-status");
  if (a) {
    a.querySelector(".menu-label").textContent = on ? "Sign out" : "Sign in";
    a.setAttribute(
      "aria-label",
      on ? "Sign out and clear this device" : "Sign in to Pratham MIS",
    );
  }
  if (b)
    b.querySelector(".menu-label").textContent = on
      ? "Account sync status…"
      : "Sign in…";
  if (profile)
    profile.textContent = on
      ? DB.ready
        ? "Cases synced"
        : "Account connected"
      : "Not signed in";
  if (!on && s) {
    s.textContent = "Sign in to view cases";
    s.dataset.state = "offline";
  }
}
function clearMISCache() {
  clearTimeout(xt);
  failedSnapshot = null;
  stopRealtime();
  deleteMISCache();
  try {
    for (const k of ["mis_v1", "mis_db", "mis_db_meta"])
      localStorage.removeItem(k);
  } catch (e) {}
  try {
    if (indexedDB) indexedDB.deleteDatabase("misx");
  } catch (e) {}
}
let idleTimer = null;
const REQUEST_TIMEOUT_MS = 15000;
async function timedFetch(url, options = {}) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal }),
      body = await response.arrayBuffer();
    return new Response(body.byteLength ? body : null, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  } catch (error) {
    if (error.name === "AbortError") {
      const timeout = new Error(
        "The request timed out after 15 seconds. Check your connection and retry.",
      );
      timeout.code = "MIS_TIMEOUT";
      throw timeout;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
function resetIdle() {
  clearTimeout(idleTimer);
  if (DB.cfg()) idleTimer = setTimeout(() => dbSignOut(true), 30 * 60 * 1000);
}
async function dbSignOut(idle = false) {
  const c = DB.cfg();
  if (!c) return dbDlg();
  if (
    !idle &&
    (S.xd || XB) &&
    !(await askConfirm(
      "Some changes may still be waiting to sync. Sign out and clear this device anyway?",
      { title: "Sign out", acceptLabel: "Sign out" },
    ))
  )
    return;
  if (idle && S.xd) await xPushDb().catch(() => false);
  try {
    await timedFetch(c.url + "/auth/v1/logout", {
      method: "POST",
      headers: { apikey: c.key, Authorization: "Bearer " + c.at },
    });
  } catch (e) {}
  clearMISCache();
  clearInterval(DB.poll);
  DB.poll = null;
  DB.ver = 0;
  DB.base = null;
  DB.uid = null;
  DB.metaUid = null;
  DB.identityUid = null;
  DB.templatesReady = false;
  DB.templatesDirty = false;
  DB.templateRefs = null;
  DB.identityMismatch = false;
  DB.deletedRow = false;
  DB.ready = false;
  DB.source = "ui";
  XH = null;
  dbClearLocal();
  updateAuthAction();
  xst("Signed out — sign in to load cases", "offline");
  if (!idle) toast("Signed out; cached case data was cleared");
}
function dbClearLocal() {
  S = { co: [], bk: [], map: DEF, inc: true };
  try {
    localStorage.removeItem("mis_v1");
  } catch (e) {}
  render();
}
function dbSessionLost() {
  clearMISCache();
  DB.ready = false;
  DB.ver = 0;
  DB.base = null;
  DB.uid = null;
  DB.metaUid = null;
  DB.identityUid = null;
  DB.templatesReady = false;
  DB.templatesDirty = false;
  DB.templateRefs = null;
  DB.identityMismatch = false;
  DB.deletedRow = true;
  if (XH && XH.db) XH = null;
  clearInterval(DB.poll);
  DB.poll = null;
  dbClearLocal();
  xst("Sign in again to load your cases", "w");
  updateAuthAction();
  toast("Your session expired. Sign in again to continue.");
}
async function dbWho(c) {
  const r = await timedFetch(c.url + "/auth/v1/user", {
    cache: "no-store",
    headers: { apikey: c.key, Authorization: "Bearer " + c.at },
  });
  if (!r.ok) {
    if (r.status === 401) dbSessionLost();
    throw new Error("Could not verify the signed-in account");
  }
  const j = await r.json();
  if (!j.id) throw new Error("Could not verify the signed-in account");
  c.uid = j.id;
  DB.uid = j.id;
  dbSaveCfg(c);
  return c;
}
async function dbAuth(c, grant, body) {
  const r = await timedFetch(c.url + "/auth/v1/token?grant_type=" + grant, {
    method: "POST",
    headers: { apikey: c.key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    if (grant === "refresh_token") {
      dbSessionLost();
      throw new Error("Your session expired – sign in again to continue");
    }
    throw new Error(
      grant === "password"
        ? "Wrong email or password"
        : "Signed out – please sign in again (Database sync)",
    );
  }
  c.at = j.access_token;
  c.rt = j.refresh_token;
  c.exp = Date.now() + (j.expires_in || 3600) * 1000 - 60000;
  c.uid = (j.user && j.user.id) || c.uid || null;
  DB.uid = c.uid;
  dbSaveCfg(c);
  return c;
}
async function dbTok() {
  let c = DB.cfg();
  if (!c) throw new Error("Not connected");
  if (!c.at || Date.now() > c.exp) {
    if (!DB.lock)
      DB.lock = dbAuth(c, "refresh_token", { refresh_token: c.rt }).finally(
        () => {
          DB.lock = null;
        },
      );
    c = await DB.lock;
  }
  if (!c.uid) c = await dbWho(c);
  DB.uid = c.uid;
  return c;
}
async function dbReq(path, o) {
  const c = await dbTok();
  const r = await timedFetch(c.url + "/rest/v1/" + path, {
    cache: "no-store",
    ...o,
    headers: {
      apikey: c.key,
      Authorization: "Bearer " + c.at,
      "Content-Type": "application/json",
      ...((o && o.headers) || {}),
    },
  });
  if (!r.ok && r.status !== 409) {
    let m = "";
    try {
      const j = await r.json();
      m = j.message || j.hint || j.details || "";
    } catch (e) {}
    const err = new Error("Database " + r.status + (m ? " – " + m : ""));
    err.status = r.status;
    if (r.status === 401) dbSessionLost();
    throw err;
  }
  return r;
}
const templateStorage = window.MISDBTemplates.create({
  getAuth: async () => {
    const c = await dbTok();
    return { url: c.url, key: c.key, accessToken: c.at };
  },
  timeoutMs: REQUEST_TIMEOUT_MS,
});
const currentTemplateAssets = () => ({
  docTemplates: S.docTemplates || {},
  mail: {
    html: (S.mail && S.mail.html) || "",
    signature: (S.mail && S.mail.signature) || "",
    att: (S.mail && S.mail.att) || null,
  },
});
function applyTemplateAssets(assets) {
  S.docTemplates = assets.docTemplates || {};
  S.mail = Object.assign({}, S.mail || {}, {
    html: (assets.mail && assets.mail.html) || "",
    signature: (assets.mail && assets.mail.signature) || "",
    att: (assets.mail && assets.mail.att) || null,
  });
  S.templateRef = assets.generation || S.templateRef || "";
  loadMailSettings();
}
async function syncTemplateAssets() {
  if (!DB.uid) throw new Error("Sign in again to load your templates");
  const previousRef = S.templateRef || "";
  if (!DB.templatesReady) {
    const remote = DB.templatesDirty ? null : await templateStorage.load(DB.uid);
    if (remote) applyTemplateAssets(remote);
    else {
      const manifest = await templateStorage.save(
        DB.uid,
        currentTemplateAssets(),
      );
      S.templateRef = manifest.generation;
    }
    DB.templatesReady = true;
    DB.templatesDirty = false;
    DB.templateRefs = templateRefs();
  } else if (
    DB.templatesDirty ||
    !sameTemplateRefs(DB.templateRefs, templateRefs())
  ) {
    const manifest = await templateStorage.save(
      DB.uid,
      currentTemplateAssets(),
    );
    S.templateRef = manifest.generation;
    DB.templatesDirty = false;
    DB.templateRefs = templateRefs();
  }
  return previousRef !== (S.templateRef || "");
}
async function dbEnsure() {
  let c = await dbTok();
  if (!c.uid) c = await dbWho(c);
  DB.uid = c.uid;
  if (DB.identityUid !== DB.uid) {
    const saved = (() => {
      try {
        return JSON.parse(localStorage.getItem("mis_db_meta") || "null");
      } catch (e) {
        return null;
      }
    })();
    await dbReq("rpc/mis_list_analysts", { method: "POST", body: "{}" });
    DB.identityUid = DB.uid;
    DB.identityMismatch = !saved || saved.uid !== DB.uid;
    if (DB.identityMismatch) {
      DB.ver = 0;
      DB.base = null;
      DB.templatesReady = false;
      DB.templatesDirty = false;
      DB.templateRefs = null;
    }
  }
  return c;
}
const dbFilter = () => "owner_id=eq." + encodeURIComponent(DB.uid);
const dbRow = async (sel) =>
  (
    await (await dbReq("mis_state?" + dbFilter() + "&select=" + sel)).json()
  )[0] || null;
const same = window.MISMerge.same,
  findConflicts = window.MISMerge.findConflicts,
  merge3 = window.MISMerge.merge3;
const dbApply = (d) => {
  const localAssets = currentTemplateAssets(),
    previousRef = S.templateRef || "",
    next = Object.assign({ co: [], bk: [], map: DEF, inc: true }, d, {
      xd: false,
    });
  if (!Object.prototype.hasOwnProperty.call(d, "docTemplates"))
    next.docTemplates = localAssets.docTemplates;
  const mail = Object.assign({}, next.mail || {});
  for (const field of ["html", "signature", "att"])
    if (!d.mail || !Object.prototype.hasOwnProperty.call(d.mail, field))
      mail[field] = localAssets.mail[field];
  if (Object.keys(mail).length) next.mail = mail;
  S = next;
  if (previousRef !== (S.templateRef || "")) {
    DB.templatesReady = false;
    DB.templateRefs = null;
  }
  loadMailSettings();
  caseDataVersion++;
};
async function chooseConflict(conflicts) {
  const result = await askConfirm(
    "This data changed on another device too. Choose a version for each case; edits to different fields will still be merged.",
    { title: "Resolve sync conflicts", conflicts },
  );
  return result === false ? null : result;
}
async function dbPush() {
  xst("Saving…", "saving");
  await dbEnsure();
  if (DB.identityMismatch) return "skip";
  await syncTemplateAssets();
  const ownerFilter = dbFilter();
  for (let t = 0; t < 4; t++) {
    const loc = dbState();
    let ok = false,
      r,
      j;
    if (!DB.ver) {
      const row = { id: DB.uid, owner_id: DB.uid, data: loc, version: 1 };
      r = await dbReq("mis_state", {
        method: "POST",
        headers: {
          Prefer: "return=representation",
          "x-client-info": "pratham-mis;source=" + (DB.source || "ui"),
        },
        body: JSON.stringify(row),
      });
      if (r.ok) {
        j = await r.json();
        DB.ver = j[0].version;
        ok = true;
      }
    } else {
      r = await dbReq("mis_state?" + ownerFilter + "&version=eq." + DB.ver, {
        method: "PATCH",
        headers: {
          Prefer: "return=representation",
          "x-client-info": "pratham-mis;source=" + (DB.source || "ui"),
        },
        body: JSON.stringify({
          data: loc,
          version: DB.ver + 1,
          updated_at: new Date().toISOString(),
        }),
      });
      j = await r.json();
      if (j.length) {
        DB.ver = j[0].version;
        ok = true;
      }
    }
    if (ok) {
      caseDataVersion++;
      DB.base = loc;
      DB.identityMismatch = false;
      DB.deletedRow = false;
      DB.ready = true;
      failedSnapshot = null;
      dbSaveMeta();
      await cacheWrite();
      return;
    }
    const rem = await dbRow("version,data");
    if (!rem) {
      if (DB.ver) {
        dbClearLocal();
        DB.ver = 0;
        DB.base = null;
        DB.deletedRow = true;
        dbSaveMeta();
        return "cleared";
      }
      DB.ver = 0;
      DB.ready = true;
      continue;
    }
    const conflicts = findConflicts(DB.base, loc, rem.data),
      choice = conflicts.length ? await chooseConflict(conflicts) : "local";
    if (choice === null) throw new Error("Sync conflict resolution cancelled");
    dbApply(merge3(DB.base, loc, rem.data, choice));
    DB.identityMismatch = false;
    S.xd = true;
    DB.ver = rem.version;
    DB.base = rem.data;
    dbSaveMeta();
    render();
  }
  throw new Error("busy – will retry");
}
async function xPushDb() {
  if (XB) {
    XQueued = true;
    return false;
  }
  clearTimeout(xt);
  xt = null;
  XB = true;
  XQueued = false;
  let ok = false;
  try {
    const outcome = await dbPush();
    S.xd = false;
    failedSnapshot = null;
    ok = true;
    if (outcome === "skip") xst("Loading this account’s cases…", "o");
    else if (outcome === "cleared") xst("No saved cases for this login", "o");
    else xst("Synced " + xnow(), "o");
  } catch (e) {
    failedSnapshot = dbState();
    if (DB.base) {
      dbApply(DB.base);
      S.xd = true;
      render();
    } else S.xd = true;
    xst("Save failed: " + (e.message || "offline"), "failed");
    toast("Could not sync. Changes were rolled back; use Retry to try again.");
  } finally {
    XB = false;
    await cacheWrite();
    if (XQueued && ok) {
      clearTimeout(xt);
      xt = setTimeout(() => xPush(), 150);
    }
  }
  return ok;
}
async function dbPull(first) {
  if (!first && (xt || XB)) return;
  DB.loadError = null;
  try {
    await dbEnsure();
    if (first && !DB.ready && DB.identityMismatch) dbClearLocal();
    let includeDataOnFirstQuery = false;
    if (first && !DB.ready) {
      const cached = await cacheRead(DB.uid);
      if (cached && cached.data) {
        const cachedData = Object.assign({}, cached.data);
        if (cached.templates) {
          cachedData.docTemplates = cached.templates.docTemplates || {};
          cachedData.mail = Object.assign({}, cachedData.mail || {}, {
            html: (cached.templates.mail && cached.templates.mail.html) || "",
            signature: (cached.templates.mail && cached.templates.mail.signature) || "",
            att: (cached.templates.mail && cached.templates.mail.att) || null,
          });
        }
        dbApply(cachedData);
        DB.templatesDirty = !!cached.templatesDirty;
        DB.ver = cached.version || 0;
        DB.base = cached.data;
        DB.identityMismatch = false;
        DB.ready = true;
        DB.deletedRow = false;
        render();
        xst("Showing saved data while syncing…", "saving");
      }
    }
    if (S.xd && !DB.identityMismatch && !(await xPushDb()))
      return;
    const manifestKnown =
      DB.templatesReady || (await templateStorage.readManifest(DB.uid));
    includeDataOnFirstQuery =
      !manifestKnown || MISDBTemplates.hasPayload(DB.base || {});
    const m = await dbRow(includeDataOnFirstQuery ? "version,data" : "version");
    if (!m) {
      await cacheDeleteUser(DB.uid);
      dbClearLocal();
      DB.ver = 0;
      DB.base = null;
      DB.identityMismatch = false;
      DB.deletedRow = false;
      DB.ready = true;
      DB.loadError = null;
      DB.templatesReady = false;
      DB.templatesDirty = false;
      DB.templateRefs = null;
      dbSaveMeta();
      xst("Database connected – no cases for this login", "o");
      updateAuthAction();
      render();
      startRealtime();
      return;
    }
    if (includeDataOnFirstQuery || m.version !== DB.ver) {
      const r = includeDataOnFirstQuery ? m : await dbRow("version,data");
      const embeddedTemplates = MISDBTemplates.hasPayload(r.data),
        payloadBefore = embeddedTemplates
          ? new TextEncoder().encode(JSON.stringify(r.data)).length
          : 0;
      dbApply(r.data);
      DB.ver = r.version;
      DB.base = r.data;
      DB.identityMismatch = false;
      DB.deletedRow = false;
      dbSaveMeta();
      DB.ready = true;
      const templateRefChanged = await syncTemplateAssets();
      if (embeddedTemplates || templateRefChanged) await dbPush();
      if (embeddedTemplates && DB.ready) {
        const payloadAfter = new TextEncoder().encode(JSON.stringify(dbState())).length,
          size = (bytes) =>
            bytes >= 1024 * 1024
              ? (bytes / (1024 * 1024)).toFixed(2) + " MB"
              : (bytes / 1024).toFixed(1) + " KB";
        toast(`Templates migrated: case payload ${size(payloadBefore)} → ${size(payloadAfter)}`);
      }
      await cacheWrite();
      render();
    } else if (!DB.templatesReady || DB.templatesDirty) {
      const templateRefChanged = await syncTemplateAssets();
      if (templateRefChanged) await dbPush();
    }
    DB.ready = true;
    updateAuthAction();
    resetIdle();
    xst("Synced " + xnow(), "o");
    startRealtime();
  } catch (e) {
    DB.loadError = e.message;
    if (!DB.ready) render();
    xst("Offline: " + (e.message || "database unavailable"), "offline");
  }
}
const dbPoll = () => {
  if (!DB.poll)
    DB.poll = setInterval(() => {
      if (XH && XH.db && !document.hidden) xPull();
    }, 30000);
};
let rtSocket = null,
  rtBeat = null,
  rtReconnect = null,
  rtRef = 1,
  rtToken = "",
  rtConnecting = false;
function stopRealtime() {
  clearInterval(rtBeat);
  clearTimeout(rtReconnect);
  rtBeat = rtReconnect = null;
  rtConnecting = false;
  const ws = rtSocket;
  rtSocket = null;
  rtToken = "";
  try {
    if (ws && ws.readyState < 2) ws.close();
  } catch (e) {}
}
async function startRealtime() {
  if (!DB.cfg() || !DB.uid || !window.WebSocket || rtSocket || rtConnecting)
    return;
  rtConnecting = true;
  try {
    const c = await dbTok();
    if (!DB.cfg() || !DB.uid) return;
    const url =
        c.url.replace(/^https:/, "wss:").replace(/^http:/, "ws:") +
        "/realtime/v1/websocket?apikey=" +
        encodeURIComponent(c.key) +
        "&vsn=1.0.0",
      topic = "realtime:mis-state-" + DB.uid,
      ws = new WebSocket(url);
    rtSocket = ws;
    rtToken = c.at;
    ws.onopen = () => {
      if (rtSocket !== ws) return;
      const filter = "owner_id=eq." + DB.uid;
      ws.send(
        JSON.stringify({
          topic,
          event: "phx_join",
          payload: {
            config: {
              broadcast: { ack: false, self: false },
              presence: { enabled: false },
              postgres_changes: [
                { event: "*", schema: "public", table: "mis_state", filter },
              ],
              private: false,
            },
            access_token: c.at,
          },
          ref: "1",
          join_ref: "1",
        }),
      );
      clearInterval(rtBeat);
      rtBeat = setInterval(async () => {
        if (ws.readyState !== WebSocket.OPEN) return;
        const fresh = await dbTok().catch(() => null);
        if (fresh && fresh.at !== rtToken) {
          rtToken = fresh.at;
          ws.send(
            JSON.stringify({
              topic,
              event: "access_token",
              payload: { access_token: fresh.at },
              ref: String(++rtRef),
              join_ref: "1",
            }),
          );
        }
        ws.send(
          JSON.stringify({
            topic: "phoenix",
            event: "heartbeat",
            payload: {},
            ref: String(++rtRef),
          }),
        );
      }, 20000);
    };
    ws.onmessage = (e) => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch (err) {
        return;
      }
      if (msg.event === "postgres_changes") xPull();
      if (msg.event === "phx_reply" && msg.payload?.status === "error")
        xst("Live updates unavailable; polling every 30 seconds", "offline");
    };
    ws.onerror = () => {};
    ws.onclose = () => {
      clearInterval(rtBeat);
      rtBeat = null;
      if (rtSocket === ws) {
        rtSocket = null;
        if (DB.cfg() && DB.uid)
          rtReconnect = setTimeout(() => startRealtime(), 30000);
      }
    };
  } catch (e) {
    if (DB.cfg() && DB.uid)
      rtReconnect = setTimeout(() => startRealtime(), 30000);
  } finally {
    rtConnecting = false;
  }
}

async function historyDlg(id) {
  const c = co(id);
  if (!c) return;
  const dlg = $("#dlg");
  try {
    await dbEnsure();
    const rows = await (
      await dbReq(
        "audit_log?owner_id=eq." +
          encodeURIComponent(DB.uid) +
          "&case_id=eq." +
          encodeURIComponent(id) +
          "&select=field,old_value,new_value,changed_at,source&order=changed_at.desc&limit=100",
      )
    ).json();
    const val = (x) =>
      x == null
        ? "(blank)"
        : typeof x === "object"
          ? JSON.stringify(x)
          : String(x);
    const items = rows
      .map(
        (r) =>
          `<li><time>${esc(new Date(r.changed_at).toLocaleString("en-IN"))}</time><b>${esc(r.field)}</b><span><del>${esc(val(r.old_value))}</del> → <ins>${esc(val(r.new_value))}</ins></span><small>${esc(r.source)}</small></li>`,
      )
      .join("");
    dlg.innerHTML = `<div class="dh">History · ${esc(c.n)}</div><div class="db case-history-list">${items ? `<ol>${items}</ol>` : '<p class="mut">No changes are recorded yet.</p>'}</div><div class="df"><button class="btn" value="x">Close</button></div>`;
    dlg.showModal();
  } catch (e) {
    toast(
      "Could not load case history. " +
        e.message,
    );
  }
}
async function bulkTransfer() {
  const selected = new Set(S.bk.map((b) => b.id)),
    cs = list().filter((c) => selected.has(c.id)),
    cases = cs.filter((c) => !c.tr && !c.w),
    skipped = cs.length - cases.length;
  if (!cases.length)
    return toast("No selected live cases in the current filtered results");
  const note = skipped
    ? "\n\n" +
      skipped +
      " withdrawn or already transferred case(s) will be skipped."
    : "";
  if (
    !(await askConfirm(
      "Mark " +
        cases.length +
        " selected case(s) from the current filtered results as Transferred? They will disappear from Status: live and remain available under Status: transferred." +
        note,
      { title: "Mark cases transferred", acceptLabel: "Mark transferred" },
    ))
  )
    return;
  const before = cloneState(),
    ids = new Set(cases.map((c) => c.id));
  cases.forEach((c) => {
    c.tr = true;
  });
  S.bk = S.bk.filter((b) => !ids.has(b.id));
  F.rs = "live";
  resetList();
  save();
  render();
  toastUndo(
    "Marked " +
      cases.length +
      " case(s) as Transferred" +
      (skipped ? " (" + skipped + " skipped)" : ""),
    before,
  );
}
async function transferDlg(c) {
  if (!DB.cfg())
    return toast("Connect the database before transferring a case");
  try {
    await dbEnsure();
    const people = await (
      await dbReq("rpc/mis_list_analysts", { method: "POST", body: "{}" })
    ).json();
    if (!people.length)
      return toast("No other Supabase analyst accounts were found");
    const dlg = $("#dlg"),
      opts = people
        .map(
          (p) =>
            '<option value="' +
            esc(p.user_id) +
            '">' +
            esc(p.display_name) +
            "</option>",
        )
        .join("");
    dlg.innerHTML =
      '<div class="dh">Transfer case · ' +
      esc(c.n) +
      '</div><div class="db"><p class="f mut" style="margin:0">Choose the analyst who should own this case. It will be removed from your MIS and added to theirs.</p><label class="f">Transfer to<select id="transfer-user"><option value="">Choose an analyst…</option>' +
      opts +
      '</select></label></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" id="transfer-confirm" value="ok">Transfer case</button></div>';
    dlg.showModal();
    dlg.onclick = async (e) => {
      const v = e.target.tagName === "BUTTON" ? e.target.value : "";
      if (!v) return;
      e.preventDefault();
      if (v === "x") return dlg.close();
      const recipient = $("#transfer-user").value,
        person = people.find((p) => p.user_id === recipient);
      if (!person) return toast("Choose an analyst first");
      if (
        !(await askConfirm(
          "Transfer " +
            c.n +
            " to " +
            person.display_name +
            "? It will be removed from your cases and appear in theirs.",
          { title: "Transfer case", acceptLabel: "Transfer" },
        ))
      )
        return;
      const btn = $("#transfer-confirm");
      if (btn) btn.disabled = true;
      try {
        await dbReq("rpc/mis_transfer_case", {
          method: "POST",
          body: JSON.stringify({ p_case_id: c.id, p_recipient: recipient }),
        });
        dlg.close();
        await dbPull(true);
        toast("Transferred " + c.n + " to " + person.display_name);
      } catch (err) {
        if (btn) btn.disabled = false;
        toast("Transfer failed: " + err.message);
      }
    };
  } catch (e) {
    toast("Could not load transfer options: " + e.message);
  }
}
function dbDlg() {
  const c = DB.cfg() || {},
    dlg = $("#dlg");
  dlg.innerHTML =
    '<div class="dh db-login-title">Sign in to Pratham MIS</div><div class="db db-login-fields"><p class="f mut" style="margin:0;font-size:13px">Sign in to sync your cases across devices. Each account can access only its own cases. This browser keeps your sign-in session until you sign out.</p><label class="f">Email<input id="dbe" type="email" value="' +
    esc(c.email || "") +
    '" autocomplete="username"></label><label class="f">Password<input id="dbp" type="password" autocomplete="current-password"></label></div><div class="df db-login-actions">' +
    '<button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Connect &amp; sync</button></div>';
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (v === "off") return dbSignOut(false);
    const cfg = { url: DB_URL, key: DB_KEY, email: $("#dbe").value.trim() },
      pw = $("#dbp").value;
    if (!cfg.email || !pw) return toast("Enter your email and password");
    const oldCfg = localStorage.getItem("mis_db"),
      oldMeta = localStorage.getItem("mis_db_meta"),
      prev = oldCfg ? JSON.parse(oldCfg) : null;
    try {
      await dbAuth(cfg, "password", { email: cfg.email, password: pw });
      DB.identityUid = null;
      DB.identityMismatch = false;
      DB.ver = 0;
      DB.base = null;
      DB.ready = false;
      DB.loadError = null;
      if (S.co.length) {
        await dbEnsure();
        const m = await dbRow("version");
        if (
          m &&
          S.co.length &&
          !DB.base &&
          !DB.identityMismatch &&
          !(await askConfirm(
            "The database already has data. Replace the " +
              S.co.length +
              " case(s) on this device with the database version?",
            { title: "Use saved cases", acceptLabel: "Use database version" },
          ))
        )
          throw new Error("Cancelled");
      }
      dlg.close();
      XH = { db: true };
      dbPoll();
      resetIdle();
      updateAuthAction();
      xst("Connecting…", "saving");
      render();
      await xPull(true);
      if (!DB.loadError) toast("Database sync is on for this device");
    } catch (err) {
      if (oldCfg) localStorage.setItem("mis_db", oldCfg);
      else localStorage.removeItem("mis_db");
      if (oldMeta) localStorage.setItem("mis_db_meta", oldMeta);
      DB.identityUid = null;
      DB.uid = (prev && prev.uid) || null;
      updateAuthAction();
      toast("Couldn’t connect: " + err.message);
    }
  };
}
$("#xs").onclick = exportPortfolio;
$("#dbs").onclick = () => dbDlg();
$("#auth-action").onclick = () => (DB.cfg() ? dbSignOut(false) : dbDlg());
$("#sync-retry").onclick = () => retrySync();
window.addEventListener("focus", () => {
  xPull();
});
window.addEventListener("online", () => {
  if (DB.cfg()) xPull(true);
});
window.addEventListener("offline", () => {
  if (DB.cfg()) xst("Offline — changes will retry when connected", "offline");
});
if (DB.cfg()) {
  XH = { db: true };
  resetIdle();
  xst("Connecting…");
  dbPoll();
  xPull(true);
} else {
  xst("Sign in to view cases", "w");
  updateAuthAction();
}
/* ---------- post-committee deadlines (working days) ---------- */
const NOW = () => D0(M.todayInTimezone()),
  DK = [
    ["sd", 1],
    ["ud", 7],
  ];
const workingCalendar = () => ({
  holidays: S.hol || [],
  saturdayWorking: !!S.sat,
  secondFourthSaturdayOff: !!S.sat24,
});
const deadlinesFor = (c) => M.deadlines(c, workingCalendar());
const isWD = (d) => M.isWorkingDay(iso(d), workingCalendar());
const addWD = (i, n) => M.addWorkingDays(i, n, workingCalendar());
const wdd = (a, b) => M.workingDaysBetween(a, b, workingCalendar());
const rem = (t, d) => (d < t ? -Math.max(1, wdd(d, t)) : wdd(t, d)),
  clrs = () => [].concat(S.clrd || []),
  clrc = () => [].concat(S.clrc || []);
const pend = (c) => M.isDeadlinePending(c, iso(NOW()));
function setI(c, f, d) {
  if (d) {
    c[f] = d;
    if (f === "ud") {
      if (!("lp0" in c)) c.lp0 = c.lp;
      c.lp = d;
      c.prHistory = Array.isArray(c.prHistory) ? c.prHistory : [];
      c.prHistory.push({
        date: d,
        kind: "PR uploaded",
        at: new Date().toISOString(),
      });
    }
  } else {
    delete c[f];
    if (f === "ud" && "lp0" in c) {
      c.lp = c.lp0;
      delete c.lp0;
    }
  }
}
function syncSet(f, id, d) {
  const c = co(id);
  if (!c) return;
  const targets =
      F.ds && F.ds.has(id)
        ? S.co.filter((x) => F.ds.has(x.id) && pend(x))
        : [c],
    before = cloneState();
  targets.forEach((x) => setI(x, f, d));
  save();
  render();
  if (targets.length > 1)
    toastUndo("Date applied to " + targets.length + " selected cases", before);
  else toast("Date updated");
}
function applyDeadlineBulk(f) {
  const ids = [...(F.ds || [])],
    d = $("#bdt")?.value;
  if (!ids.length) return toast("Select cases first");
  if (!d) return toast("Choose a date first");
  const targets = ids.map(co).filter((c) => c && pend(c));
  if (!targets.length) return toast("No selected pending cases");
  const before = cloneState();
  F.bulkDate = d;
  targets.forEach((c) => setI(c, f, d));
  save();
  render();
  toastUndo(
    (f === "sd" ? "Client sent date" : "Website upload date") +
      " applied to " +
      targets.length +
      " selected case(s)",
    before,
  );
}
function doneDlg(ids) {
  const dlg = $("#dlg"),
    cs = ids.map((i) => co(i)).filter((c) => c && !prDone(c) && !c.tr && !c.w);
  if (!cs.length) return toast("Select pending committee cases first");
  dlg.innerHTML = `<div class="dh">Record PR / website upload date for ${cs.length} selected case${cs.length === 1 ? "" : "s"}</div><div class="db"><label class="f">Date uploaded<input type="date" id="dd" value="${esc(M.toISO(S.ld || cs[0].cd || iso(TODAY)) || "")}"></label><p class="f mut">This date applies to all ${cs.length} selected cases, updates their Last PR date and removes them from Deadlines.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Record date</button></div>`;
  dlg.showModal();
  dlg.onclick = (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const d = $("#dd").value;
    if (!d) return toast("Pick a date");
    const before = cloneState();
    cs.forEach((c) => setI(c, "ud", d));
    S.ld = d;
    dlg.close();
    save();
    render();
    toastUndo(
      "PR date recorded for " + cs.length + " selected case(s)",
      before,
    );
  };
}
function dItems() {
  const t = iso(NOW()),
    r = [];
  S.co.forEach((c) => {
    if (!pend(c)) return;
    const ds = deadlinesFor(c);
    DK.forEach(([f]) => {
      if (c[f]) return;
      const d = f === "sd" ? ds.ratingLetterToClient : ds.websiteUpload;
      r.push({ c, f, d, x: rem(t, d) });
    });
  });
  return r;
}
function cleanCd() {
  return 0; /* committee dates are never mass-cleared automatically */
}
/* Committee dates and contact fields are never inferred or rewritten on load. */
const canon = (n) =>
  String(n || "")
    .toLowerCase()
    .replace(/\u00a0/g, " ")
    .replace(/\bm\/?s\.?\s/g, "")
    .replace(/&/g, "and")
    .replace(/\blimited\b/g, "ltd")
    .replace(/\bprivate\b/g, "pvt")
    .replace(/[^a-z0-9]/g, "");
const splitC = (p, ph) => {
  p = String(p || "").trim();
  ph = String(ph || "").trim();
  if (p && !ph) {
    const m = p.match(/^(.*?)[\s\-–—:,]*(\+?\d[\d\s\-]{7,}\d)\s*$/);
    if (m && m[1].trim()) return [m[1].trim(), m[2].replace(/[\s\-]+/g, "")];
  }
  return [p, ph];
};
function dupScan() {
  const m = {};
  S.co.forEach((c) => {
    const k = canon(c.n);
    (m[k] = m[k] || []).push(c);
  });
  return Object.values(m).filter((a) => a.length > 1);
}
const alerts = () => {
  const r = dItems().filter((i) => i.x <= 0);
  return {
    n: r.length,
    od: r.filter((i) => i.x < 0).length,
    td: r.filter((i) => i.x === 0).length,
  };
};
const dchip = (x, d, c, f) => {
  const status = M.deadlineStatus({ due: d, done: c && c[f] }, iso(NOW()));
  return status === "Overdue"
    ? `<span class="tag bad">${uiIcon("warning")}Overdue ${-x} working day${x === -1 ? "" : "s"}</span>`
    : status === "Due today"
      ? `<span class="tag warn">${uiIcon("clock")}Due today</span>`
      : `<span class="tag ${x <= 1 ? "warn" : "ok"}">${uiIcon("clock")}In ${x} working day${x === 1 ? "" : "s"}</span>`;
};
const al = () => {
  const a = alerts();
  return a.n
    ? `<div class="panel" style="border-left:4px solid var(--${a.od ? "bad" : "warn"});display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:10px 14px"><span>${uiIcon("alarm")} <b>${a.od}</b> overdue · <b>${a.td}</b> due today: sending RL & PR to clients or uploading PR on the website</span><button class="btn p" data-v2="dl">View deadlines</button></div>`
    : "";
};
function dbadge() {
  const a = alerts(),
    e = $("#dc");
  if (e) {
    e.textContent = a.n;
    e.hidden = !a.n;
    e.setAttribute("aria-label", a.n + " items");
  }
  const page = {
      mis: [
        "All cases",
        "Review rating cases, analysts, PR dates and current status.",
      ],
      ncd: [
        "NCD cases",
        "Review non-convertible debenture ratings and related PR dates.",
      ],
      ins: [
        "Insights",
        "View rating portfolio exposure, case status and analyst workload.",
      ],
      dl: [
        "Deadlines",
        "Track client rating letters, press releases and website publication dates.",
      ],
      cmt: [
        "Committee",
        "Review selected cases and generate rating committee documents.",
      ],
    }[V] || [
      "All cases",
      "Internal management information system for rating case workflows.",
    ],
    caseRow = routeCaseId && co(routeCaseId);
  document.title =
    (a.n ? "(" + a.n + ") " : "") +
    (caseRow ? caseRow.n : page[0]) +
    " | Pratham MIS Tracker";
  const description = document.querySelector('meta[name="description"]');
  if (description)
    description.content = caseRow ? "Case details for " + caseRow.n : page[1];
}
function notify() {
  dbadge();
  if (
    typeof Notification === "undefined" ||
    Notification.permission !== "granted"
  )
    return;
  const items = dItems().filter((i) => i.x <= 0);
  if (!items.length) {
    if (S.ln) {
      S.ln = "";
      save();
    }
    return;
  }
  const key =
    iso(NOW()) +
    ":" +
    items
      .map((i) => i.c.id + ":" + i.f + ":" + i.d)
      .sort()
      .join("|");
  if (S.ln === key) return;
  const od = items.filter((i) => i.x < 0).length,
    td = items.filter((i) => i.x === 0).length;
  try {
    const n = new Notification("MIS deadlines", {
      body: od + " overdue · " + td + " due today. Open Deadlines to review.",
      tag: "mis-deadlines",
    });
    n.onclick = () => {
      window.focus();
      goView("dl");
      n.close();
    };
    S.ln = key;
    save();
  } catch (e) {
    /* The in-app badge remains visible if the browser blocks a desktop alert. */
  }
}
function dl() {
  if (F.ds)
    F.ds = new Set(
      [...F.ds].filter((id) => S.co.some((c) => c.id === id && pend(c))),
    );
  const t = iso(NOW()),
    mn = (c) => {
      const dd = deadlinesFor(c);
      return Math.min(
        99,
        ...DK.filter(([f]) => !c[f]).map(([f]) =>
          rem(t, f === "sd" ? dd.ratingLetterToClient : dd.websiteUpload),
        ),
      );
    },
    dq = searchText(F.dq),
    rows = S.co
      .filter(
        (c) =>
          (pend(c) || (F.dc && (c.cd || c.cdp) && !c.tr && !c.w && c.ud)) &&
          (!dq || searchText(c.n).includes(dq)) &&
          (!F.cdf || M.committeeDateForDisplay(c) === F.cdf),
      )
      .sort((a, b) => mn(a) - mn(b));
  F.visibleDeadlines = rows.map((c) => c.id);
  const cf = (c, f, n) => {
      const d =
          deadlinesFor(c)[
            f === "sd" ? "ratingLetterToClient" : "websiteUpload"
          ],
        status = M.deadlineStatus({ due: d, done: c[f] }, t),
        chip =
          status === "Done"
            ? `<span class="tag ${c[f] > d ? "warn" : "ok"}">${c[f] > d ? `${uiIcon("warning")}Done late ` : `${uiIcon("check")}Done `}${fd(c[f])}</span>`
            : dchip(rem(t, d), d, c, f),
        sent = f === "sd";
      return `<td data-label="${sent ? "Client delivery due" : "Website upload due"}">${fd(d)}<div>${chip}</div></td><td data-label="${sent ? "Sent on" : "Uploaded on"}" style="white-space:nowrap"><input type="date" aria-label="${sent ? "Client sent date" : "Website upload date"} for ${esc(c.n)}" data-dk="${f}" data-id="${esc(c.id)}" value="${esc(M.toISO(c[f]) || "")}"><button class="btn" data-dn="${f}" data-id="${esc(c.id)}" style="padding:3px 8px" aria-label="Set ${sent ? "client sent date" : "website upload date"} for ${esc(c.n)} to today">${uiIcon("check")}Today</button></td>`;
    },
    perm = window.Notification ? Notification.permission : "";
  return `<div class="panel"><h2>Post-committee deadlines</h2><p class="mut" style="margin:0 0 10px;font-size:13px">Rating Letter and Press Release to the client: <b>1 working day</b> after the committee. PR on the Infomerics website: <b>7 working days</b> after. Weekends${S.sat ? " (except Saturdays)" : ""} and the holidays you add are skipped. A case remains pending until the website PR is uploaded. Entering the Rating Letter / client PR date only marks that step done; it does <b>not</b> complete the website PR deadline. Marking website upload records a new PR-history row, updates Last PR date in the MIS, and removes the case from this list.</p><div class="bar" style="margin:0"><button class="btn" id="hol">Holidays & working days…</button><button class="btn" id="cdd">Committee dates…</button>${perm === "default" ? '<button class="btn p" id="ntf">Enable desktop alerts</button>' : perm === "granted" ? '<span class="tag ok" aria-live="polite">Desktop alerts on</span>' : perm === "denied" ? '<span class="tag warn">Desktop alerts blocked in browser settings</span>' : '<span class="mut" style="font-size:12px">Desktop alerts unavailable in this browser</span>'}<label class="mut"><input type="checkbox" id="dcm" ${F.dc ? "checked" : ""}> show completed</label></div><div class="bar" style="margin:10px 0 0"><button class="btn" id="dall-select">Select all pending</button><span class="mut">Select cases below, then use the date and actions in the sticky bar. Desktop alerts check every minute while this tracker is open.</span></div></div>
 ${S.hol && S.hol.length ? "" : '<aside class="holiday-empty" role="note"><span><strong>No office holidays added.</strong> Deadlines currently skip Sundays and your Saturday settings only.</span><button class="btn" type="button" id="hol-empty">Add holidays</button></aside>'}<div class="deadline-filters"><input type="search" id="dq" placeholder="Search company…" value="${esc(F.dq || "")}"><label class="date-filter"><span>Committee date</span><input type="date" id="cdf" value="${esc(F.cdf || "")}" aria-label="Filter by committee date"></label><button class="btn" id="dclrf" style="padding:6px 10px">Clear filters</button></div><p class="mut deadline-hint">Record each client and website date as the work is completed.</p><div class="tw deadline-wrap"><table class="deadline-table"><thead><tr><th><input type="checkbox" id="dsa" aria-label="Select all visible pending cases" ${rows.length && rows.every((c) => F.ds && F.ds.has(c.id)) ? "checked" : ""}></th><th>Company</th><th>Committee</th><th>Last PR</th><th>RL & PR to client due</th><th>Sent on</th><th>PR on website due</th><th>Uploaded on</th></tr></thead><tbody>${rows.map((c) => `<tr class="r"><td data-label="Select"><input type="checkbox" data-ds="${esc(c.id)}" ${F.ds && F.ds.has(c.id) ? "checked" : ""} aria-label="Select ${esc(c.n)}"></td><td data-label="Company"><button type="button" class="deadline-company" data-e="${esc(c.id)}" aria-label="Open case for ${esc(c.n)}">${esc(c.n)}</button></td><td data-label="Committee">${fd(M.committeeDateForDisplay(c))}</td><td data-label="Last PR">${fd(c.lp)}</td>${cf(c, "sd", 1)}${cf(c, "ud", 7)}</tr>`).join("") || '<tr><td colspan="8" class="empty">Nothing pending. A case appears here on or after its committee date when PR is pending or timers are running, until website upload is recorded.</td></tr>'}</tbody></table></div>`;
}
function heldDlg() {
  const cs = S.bk
      .map((b) => co(b.id))
      .filter((c) => c && !M.toISO(c.ud) && !c.tr && !c.w),
    dlg = $("#dlg");
  dlg.innerHTML = `<div class="dh">Committee held · ${cs.length} case(s)</div><div class="db"><label class="f">Committee date<input type="date" id="hd" value="${esc(M.toISO(S.lcd || iso(NOW())) || "")}"></label><p class="f mut" style="margin:0;font-size:12px">${cs.length ? "Starts two timers for each selected case: Rating Letter & Press Release to the client (1 working day) and PR on the website (7 working days). Enter the actual held date; future dates cannot start timers. Cases with a website upload already recorded are skipped. After the date arrives, active timers appear in Deadlines until upload is recorded." : "No eligible cases selected. Select active Committee cases that do not already have a website upload."}</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok" ${cs.length ? "" : "disabled"}>Start timers</button></div>`;
  dlg.showModal();
  dlg.onclick = async (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    if (!cs.length)
      return toast("Select active cases without a website upload");
    const d = $("#hd").value;
    if (!d) return toast("Pick the committee date");
    if (d > iso(NOW()))
      return toast(
        "Committee has not been held yet; start timers on or after its date",
      );
    const before = cloneState();
    cs.forEach((c) => {
      c.cm = d;
      c.cd = d;
      delete c.sd;
    });
    const doneIds = new Set(cs.map((c) => c.id));
    S.bk = S.bk.filter((b) => !doneIds.has(b.id));
    S.lcd = d;
    F.dq = "";
    F.cdf = "";
    F.ds = new Set();
    dlg.close();
    save();
    if (DB.cfg()) {
      for (let i = 0; i < 25 && XB; i++)
        await new Promise((resolve) => setTimeout(resolve, 100));
      if (XB)
        return toast(
          "The timer update is still syncing. Wait for the database status, then check Deadlines.",
        );
      if (!(await xPush())) return;
    }
    goView("dl");
    toastUndo(
      "Timers started for " + cs.length + " case(s); visible in Deadlines",
      before,
    );
  };
}
function cdDlg() {
  const m = {};
  S.co.forEach((c) => {
    if (c.cd) m[c.cd] = (m[c.cd] || 0) + 1;
  });
  const dlg = $("#dlg"),
    E = Object.entries(m).sort();
  dlg.innerHTML = `<div class="dh">Committee dates</div><div class="db"><p class="f mut" style="margin:0;font-size:12px">Only cases that were actually presented should have a committee date. Tick the dates that are wrong and clear them: those cases drop off the deadlines list, and the date is cleared in Supabase.</p>${E.map(([d, n]) => `<label class="f" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input type="checkbox" value="${esc(M.toISO(d) || "")}"> ${esc(fd(d))} · ${n} case${n > 1 ? "s" : ""}</label>`).join("") || '<p class="f mut" style="margin:0">No committee dates are set.</p>'}</div><div class="df"><button class="btn" value="x">Close</button><button class="btn p" value="ok">Clear selected dates</button></div>`;
  dlg.showModal();
  dlg.onclick = (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    const sel = [...dlg.querySelectorAll("input:checked")].map((x) => x.value);
    if (!sel.length) return toast("Tick the dates to clear");
    const before = cloneState();
    S.co.forEach((c) => {
      if (sel.includes(c.cd)) delete c.cd;
    });
    S.clrd = [...new Set([...clrs(), ...sel])];
    dlg.close();
    save();
    render();
    toastUndo("Cleared " + sel.length + " committee date(s)", before);
  };
}
function holDlg() {
  const dlg = $("#dlg");
  dlg.innerHTML = `<div class="dh">Holidays & working days</div><div class="db"><label class="f">Holidays (one date per line, as 2026-11-09 or 09-11-2026)<textarea id="hl" rows="9">${esc((S.hol || []).join("\n"))}</textarea></label><label class="f"><span><input type="checkbox" id="st6" ${S.sat ? "checked" : ""}> Saturdays are working days</span></label><label class="f"><span><input type="checkbox" id="st24" ${S.sat24 ? "checked" : ""}> 2nd and 4th Saturdays are off</span></label><p class="f mut" style="margin:0;font-size:12px">Sundays are always skipped. I don't know your office holiday list, so add the dates here.</p></div><div class="df"><button class="btn" value="x">Cancel</button><button class="btn p" value="ok">Save</button></div>`;
  dlg.showModal();
  dlg.onclick = (e) => {
    const v = e.target.tagName === "BUTTON" ? e.target.value : "";
    if (!v) return;
    e.preventDefault();
    if (v === "x") return dlg.close();
    S.hol = [
      ...new Set(
        $("#hl")
          .value.split(/[\n,;]+/)
          .map((x) => x.trim())
          .map((x) => {
            const m = x.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);
            return m
              ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
              : x;
          })
          .filter((x) => /^\d{4}-\d\d-\d\d$/.test(x)),
      ),
    ].sort();
    S.sat = $("#st6").checked;
    S.sat24 = $("#st24").checked;
    dlg.close();
    save();
    render();
    toast("Saved");
  };
}
async function exportPortfolio() {
  if (!DB.cfg()) return toast("Sign in before exporting case data");
  const f = await pick(".xlsx,.xlsm");
  if (!f) return;
  try {
    await preparePizZip($("#xs"));
    const b = await f.arrayBuffer(),
      o = patchXlsx(b, S.co);
    const ext = /\.xlsm$/i.test(f.name) ? ".xlsm" : ".xlsx";
    await out(
      f.name.replace(/\.(xlsx|xlsm)$/i, " (MIS export)" + ext),
      o || new Uint8Array(b),
    );
    toast("Formatted Portfolio copy downloaded; your template was not changed");
  } catch (e) {
    toast("Couldn’t export that workbook: " + e.message);
  }
}
/* ---------- events ---------- */
const app = $("#app");
window.addEventListener("keydown", (e) => {
  F.shiftHeld = e.shiftKey;
  if (
    (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) ||
    ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")
  ) {
    const tag = document.activeElement && document.activeElement.tagName;
    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      tag === "SELECT" ||
      $("#dlg").open
    )
      return;
    e.preventDefault();
    if (location.hash !== "#/all") goView("mis");
    requestAnimationFrame(() => $("#q")?.focus());
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === "Shift") F.shiftHeld = false;
});
["pointerdown", "keydown", "touchstart"].forEach((type) =>
  window.addEventListener(type, resetIdle, { passive: true }),
);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) resetIdle();
});
app.addEventListener("click", (e) => {
  const t = e.target,
    g = (k) => t.closest(`[${k}]`)?.getAttribute(k);
  if (t.closest("a[href]")) return;
  if (t.id === "login-now") {
    dbDlg();
    return;
  }
  if (t.id === "retry-load") {
    xPull(true);
    return;
  }
  if (t.id === "window-prev") {
    F.start = Math.max(0, F.start - 300);
    render();
    return;
  }
  if (t.id === "window-next") {
    F.start += 300;
    render();
    return;
  }
  if (t.dataset.history) {
    historyDlg(+t.dataset.history);
    return;
  }
  if (t.id === "toggleFilters") {
    F.mobileFilters = !F.mobileFilters;
    render();
    return;
  }
  if (t.id === "clrf") {
    F.q = "";
    F.dq = "";
    F.cdf = "";
    F.an = [];
    F.gh = "";
    F.lpFrom = "";
    F.lpTo = "";
    F.cols = {};
    F.f = "all";
    F.rs = "all";
    resetList();
    render();
    return;
  }
  if (t.id === "dclrf") {
    F.dq = "";
    F.cdf = "";
    render();
    return;
  }
  if (t.dataset.v2) {
    goView(t.dataset.v2);
    resetList();
    return;
  }
  if (t.id === "held") return heldDlg();
  if (t.id === "hol" || t.id === "hol-empty") return settingsDlg();
  if (t.id === "cdd") return cdDlg();
  if (t.id === "ntf") {
    if (typeof Notification === "undefined")
      return toast("Desktop alerts are unavailable in this browser");
    Notification.requestPermission()
      .then((p) => {
        render();
        toast(
          p === "granted"
            ? "Desktop due alerts enabled"
            : "Allow notifications in browser settings",
        );
      })
      .catch(() => toast("Could not enable desktop alerts"));
    return;
  }
  if (t.id === "dall-select") {
    F.ds = new Set(S.co.filter(pend).map((c) => c.id));
    render();
    return;
  }
  if (t.id === "deadline-sd") {
    applyDeadlineBulk("sd");
    return;
  }
  if (t.id === "deadline-ud") {
    applyDeadlineBulk("ud");
    return;
  }
  if (t.id === "deadline-mail") {
    bulkMail([...(F.ds || [])]);
    return;
  }
  if (t.id === "deadline-clear") {
    F.ds = new Set();
    render();
    return;
  }
  if (t.dataset.dn) {
    syncSet(t.dataset.dn, +t.dataset.id, iso(NOW()));
    return;
  }
  if (t.dataset.mail) {
    mailDlg(+t.dataset.mail);
    return;
  }
  if (t.dataset.b) {
    const id = +t.dataset.b,
      L = list();
    let ids = [id];
    if (e.shiftKey && F.last != null) {
      const a = L.findIndex((c) => c.id === F.last),
        b = L.findIndex((c) => c.id === id);
      if (a >= 0 && b >= 0)
        ids = L.slice(Math.min(a, b), Math.max(a, b) + 1).map((c) => c.id);
    }
    F.last = id;
    setB(ids, t.checked);
    return;
  }
  if (t.id === "advanced-filter-clear") {
    F.an = [];
    F.lpFrom = "";
    F.lpTo = "";
    $("#advanced-case-filters").open = false;
    resetList();
    render();
    return;
  }
  if (t.id === "paste") return pasteDlg();
  if (t.id === "bulk-transfer") return bulkTransfer();
  if (t.id === "zdue") return zipDue();
  if (g("data-f")) {
    F.f = g("data-f");
    F.start = 0;
    render();
  } else if (g("data-e")) {
    form(S.co.find((c) => c.id == g("data-e")));
  } else if (t.id === "more") {
    F.n = Math.min(300, F.n + 150);
    render();
  } else if (t.id === "genbundle") generateDlg();
  else if (g("data-rm")) {
    S.bk = S.bk.filter((b) => b.id != g("data-rm"));
    save();
    render();
  } else if (t.id === "bnow") {
    out("mis-backup.json", JSON.stringify(S));
    S.lb = iso(TODAY);
    save();
    render();
    toast("Backup downloaded");
  } else if (t.id === "bmail") bulkMail();
  else if (t.id === "prt") window.print();
  else if (t.id === "mdone")
    doneDlg(
      S.bk
        .map((b) => b.id)
        .filter((id) => {
          const c = co(id);
          return c && !prDone(c);
        }),
    );
  else if (t.id === "rt") templateDlg();
  else if (t.id === "cp") {
    const s = S.bk
      .map((b) => {
        const c = S.co.find((x) => x.id === b.id),
          cl = cur(c, b, "lt"),
          cs = cur(c, b, "st");
        return (
          "• " + say(c, cl, cs, action(c.lt, cl, "lt"), action(c.st, cs, "st"))
        );
      })
      .join("\n");
    navigator.clipboard?.writeText(s).then(
      () => toast("Brief copied"),
      () => toast("Copy blocked by browser"),
    );
  } else if (t.id === "csv") {
    out(
      "check.csv",
      csv(
        [
          "Company Name",
          "Amount",
          "Previous Rating LT",
          "Previous Rating ST",
          "Current Rating LT",
          "Current Rating ST",
          "Action LT",
          "Action ST",
        ],
        S.bk.map((b) => {
          const c = S.co.find((x) => x.id === b.id),
            cl = cur(c, b, "lt"),
            cs = cur(c, b, "st");
          return [
            c.n,
            c.a,
            c.lt,
            c.st,
            cl,
            cs,
            action(c.lt, cl, "lt"),
            action(c.st, cs, "st"),
          ];
        }),
      ),
    );
  }
});
app.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "sa")
    setB(
      list().map((c) => c.id),
      t.checked,
    );
  else if (t.hasAttribute("data-cd")) applyCd(t.value);
  else if (t.dataset.dk) {
    syncSet(t.dataset.dk, +t.dataset.id, t.value);
  } else if (t.dataset.ds) {
    F.ds = F.ds || new Set();
    const id = +t.dataset.ds,
      ids = F.visibleDeadlines || [],
      a = ids.indexOf(F.lastDs),
      b = ids.indexOf(id),
      on = t.checked;
    if (F.shiftHeld && a >= 0 && b >= 0)
      ids
        .slice(Math.min(a, b), Math.max(a, b) + 1)
        .forEach((x) => (on ? F.ds.add(x) : F.ds.delete(x)));
    else on ? F.ds.add(id) : F.ds.delete(id);
    F.lastDs = id;
    render();
  } else if (t.id === "dsa") {
    const ids = (F.visibleDeadlines || []).filter((id) => {
      const c = co(id);
      return c && pend(c);
    });
    F.ds = F.ds || new Set();
    ids.forEach((id) => (t.checked ? F.ds.add(id) : F.ds.delete(id)));
    render();
  } else if (t.id === "bdt") {
    F.bulkDate = t.value;
  } else if (t.id === "dcm") {
    F.dc = t.checked;
    render();
  } else if (t.id === "cdf") {
    F.cdf = t.value;
    resetList();
    render();
  } else if (t.dataset.o) {
    S.bk.find((b) => b.id == t.dataset.id)[t.dataset.o] = t.value;
    save();
    render();
  } else if (t.id === "inc") {
    S.inc = t.checked;
    save();
    render();
  } else if (t.id === "lp-from" || t.id === "lp-to") {
    const id = t.id,
      wasOpen = $("#advanced-case-filters").open;
    F[id === "lp-from" ? "lpFrom" : "lpTo"] = t.value;
    resetList();
    render();
    const panel = $("#advanced-case-filters");
    if (panel && wasOpen) {
      panel.open = true;
      $("#" + id)?.focus();
    }
  } else if (t.matches("[data-an-filter]")) {
    const value = t.value,
      wasOpen = $("#advanced-case-filters").open;
    F.an = [
      ...$("#advanced-case-filters").querySelectorAll(
        "[data-an-filter]:checked",
      ),
    ].map((x) => x.value);
    resetList();
    render();
    const panel = $("#advanced-case-filters");
    if (panel && wasOpen) {
      panel.open = true;
      [...panel.querySelectorAll("[data-an-filter]")]
        .find((x) => x.value === value)
        ?.focus();
    }
  } else if (t.id === "gh" || t.id === "srt" || t.id === "rs") {
    F[t.id] = t.value;
    resetList();
    render();
  } else if (t.id === "tr") {
    F.tr = t.checked;
    render();
  }
});
let qt, cqt;
app.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.colFilter) {
    clearTimeout(cqt);
    const k = t.dataset.colFilter,
      v = t.value;
    cqt = setTimeout(() => {
      F.cols = F.cols || {};
      F.cols[k] = v.trim().toLowerCase();
      if (k === "status" && F.cols[k]) F.rs = "all";
      resetList();
      const p = t.type === "search" ? t.selectionStart : null;
      render();
      const q = app.querySelector(`[data-col-filter="${k}"]`);
      if (q) {
        q.focus();
        if (p !== null) q.setSelectionRange(p, p);
      }
    }, 180);
    return;
  }
  const id = t.id;
  if (id !== "q" && id !== "dq") return;
  clearTimeout(qt);
  const v = t.value;
  qt = setTimeout(() => {
    F[id === "dq" ? "dq" : "q"] = v.trim().toLowerCase();
    resetList();
    const p = t.selectionStart;
    render();
    const q = $("#" + id);
    if (q) {
      q.focus();
      q.setSelectionRange(p, p);
    }
  }, 120);
});
const headerEl = document.querySelector("header"),
  navToggle = $("#nav-toggle");
const mobileActions = $("#mobile-actions");
const closeNav = () => {
  headerEl.classList.remove("nav-open");
  if (mobileActions) mobileActions.open = false;
  navToggle?.setAttribute("aria-expanded", "false");
  navToggle?.setAttribute("aria-label", "Open navigation and actions");
  if (navToggle) {
    navToggle.querySelector(".nav-toggle-label").textContent = "Menu";
    navToggle.querySelector(".ui-icon").innerHTML =
      '<path d="M4 7h16M4 12h16M4 17h16"/>';
  }
};
navToggle?.addEventListener("click", () => {
  const open = headerEl.classList.toggle("nav-open");
  navToggle.setAttribute("aria-expanded", String(open));
  navToggle.setAttribute(
    "aria-label",
    open ? "Close navigation" : "Open navigation",
  );
  navToggle.querySelector(".nav-toggle-label").textContent = open
    ? "Close"
    : "Menu";
  navToggle.querySelector(".ui-icon").innerHTML = open
    ? '<path d="M6 6l12 12M18 6 6 18"/>'
    : '<path d="M4 7h16M4 12h16M4 17h16"/>';
  requestAnimationFrame(syncNavIndicator);
});
window.addEventListener("resize", syncNavIndicator, { passive: true });
document.querySelectorAll("#primary-nav button[data-v]").forEach(
  (b) =>
    (b.onclick = () => {
      F.f = "all";
      resetList();
      closeNav();
      goView(b.dataset.v);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }),
);
const home = () => {
  F.f = "all";
  resetList();
  closeNav();
  goView("mis");
  window.scrollTo({ top: 0, behavior: "smooth" });
};
document.querySelectorAll(".brand-link,.footer-home").forEach((link) =>
  link.addEventListener("click", (e) => {
    e.preventDefault();
    home();
  }),
);
const copyrightYear = $("#copyright-year");
if (copyrightYear) copyrightYear.textContent = String(new Date().getFullYear());
$("#sel").addEventListener("change", (e) => {
  if (e.target.hasAttribute("data-cd")) applyCd(e.target.value);
});
$("#sel").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "bmail2") bulkMail();
  if (b.id === "deadline-sd") applyDeadlineBulk("sd");
  if (b.id === "deadline-ud") applyDeadlineBulk("ud");
  if (b.id === "deadline-mail") bulkMail([...(F.ds || [])]);
  if (b.id === "deadline-clear") {
    F.ds = new Set();
    render();
  }
  if (b.id === "gocm") {
    goView("cmt");
    scrollTo(0, 0);
  }
  if (b.id === "clr") {
    const before = cloneState();
    S.bk = [];
    save();
    render();
    toastUndo("Committee selection cleared", before);
  }
});
$("#imp").onclick = impXlsx;
$(".menu").addEventListener("click", () => {
  if (mobileActions) mobileActions.open = false;
  closeNav();
});
$("#add").onclick = () => form();
$("#settings").onclick = settingsDlg;
$("#rules").onclick = rules;
$("#bk").onclick = backup;
$("#quick-dock")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-dock]");
  if (!b) return;
  const a = b.dataset.dock;
  if (a === "search") {
    F.f = "all";
    resetList();
    closeNav();
    const focus = () =>
      requestAnimationFrame(() => {
        const q = $("#q");
        if (q) {
          q.focus({ preventScroll: true });
          q.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    if (location.hash === "#/all" && !routeCaseId) {
      if (V === "mis") focus();
      else transitionView().then(focus);
      return;
    }
    window.addEventListener(
      "hashchange",
      () => Promise.resolve(viewRenderPending).then(focus),
      { once: true },
    );
    goView("mis");
  } else if (a === "add") $("#add").click();
});
const themeNow = () =>
  document.documentElement.dataset.theme ||
  (window.matchMedia &&
  window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light");
const themeLabel = () => {
  const dark = themeNow() === "dark",
    label = "Switch to " + (dark ? "light" : "dark") + " mode",
    t = $("#th");
  t.dataset.themeState = dark ? "dark" : "light";
  t.setAttribute("aria-pressed", String(dark));
  t.setAttribute("aria-label", label);
  t.innerHTML =
    '<span class="theme-switch-track" aria-hidden="true"><span class="theme-switch-knob"></span></span><span class="theme-toggle-label">' +
    label +
    "</span>";
};
try {
  const savedTheme = localStorage.getItem("mis_theme");
  if (savedTheme === "light" || savedTheme === "dark")
    document.documentElement.dataset.theme = savedTheme;
} catch (e) {}
themeLabel();
$("#th").onclick = () => {
  document.documentElement.dataset.theme =
    themeNow() === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("mis_theme", document.documentElement.dataset.theme);
  } catch (e) {}
  themeLabel();
};
/* Stored values remain as entered; no load-time normalization writes to case records. */ window.addEventListener(
  "hashchange",
  applyRoute,
);
window.addEventListener("popstate", applyRoute);
$("#dlg").addEventListener("close", () => {
  const dlg = $("#dlg");
  if (!dlg.dataset.caseId) return;
  dlg.dataset.caseId = "";
  routeCaseId = null;
  const path =
    location.pathname + location.search + "#/" + (F.returnViewRoute || "all");
  history.replaceState(null, "", path);
});
applyRoute();
render();
notify();
setInterval(notify, 60000);
