import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../js/state.js";

test("store updates values through getState and update", () => {
  const store = createStore({ cases: { count: 1 } });
  store.update((state) => { state.cases.count += 1; });
  assert.equal(store.getState().cases.count, 2);
});

test("store refs track nested writes and replacement", async () => {
  const store = createStore({ cases: { rows: [{ id: 1, status: "open" }] }, filters: { selected: new Set() } });
  const cases = store.ref("cases"),
    filters = store.ref("filters"),
    changes = [];
  store.subscribe((change) => changes.push(change));
  cases.rows[0].status = "done";
  filters.selected.add(1);
  store.replace("cases", { rows: [{ id: 2, status: "open" }] });
  await new Promise((resolve) => queueMicrotask(resolve));
  assert.equal(cases.rows[0].id, 2);
  assert.deepEqual([...filters.selected], [1]);
  assert.ok(changes.length >= 1);
  assert.ok(changes.some((change) => change.paths.some((path) => path[0] === "cases")));
});
