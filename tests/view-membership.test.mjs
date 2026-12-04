import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { inAllCases } from "../js/views/all.js";
import { inInsights } from "../js/views/insights.js";
import { inNcdCases } from "../js/views/ncd.js";
import { inDeadlines } from "../js/views/deadlines.js";
import { inCommittee } from "../js/views/committee.js";

const require = createRequire(import.meta.url);
const logic = require("../js/logic.js");

test("transferred cases remain tracked without leaking into deadlines", () => {
  const transferred = { tr: true, lp: "2026-10-01", ncd: true };
  assert.equal(inAllCases(transferred, logic), true);
  assert.equal(inInsights(transferred, logic), true);
  assert.equal(inNcdCases(transferred, logic), true);
  assert.equal(inDeadlines(transferred, logic, "2026-12-04"), false);
});

test("view selectors retain committee membership and hide Excel rows without a committee date", () => {
  const scheduled = { inCommittee: true, cd: "2026-12-01" };
  const unscheduled = { lp: "2026-12-01" };
  assert.equal(inCommittee(scheduled, logic), true);
  assert.equal(logic.committeeDateForDisplay(unscheduled), "");
  assert.equal(logic.viewMembership(unscheduled).includes("Deadlines"), false);
});
