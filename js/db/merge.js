(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MISMerge = factory();
})(typeof globalThis === "undefined" ? this : globalThis, function () {
  "use strict";

  const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

  function findConflicts(base = { co: [] }, local, remote) {
    const conflicts = [],
      add = (name, field, id) => conflicts.push({ name, field, id });
    new Set([
      ...Object.keys(local),
      ...Object.keys(remote),
      ...Object.keys(base),
    ]).forEach((key) => {
      if (key === "co" || key === "xd") return;
      if (
        !same(local[key], base[key]) &&
        !same(remote[key], base[key]) &&
        !same(local[key], remote[key])
      )
        add("MIS settings", key);
    });
    const baseCases = new Map((base.co || []).map((row) => [row.id, row])),
      localCases = new Map((local.co || []).map((row) => [row.id, row])),
      remoteCases = new Map((remote.co || []).map((row) => [row.id, row]));
    new Set([...localCases.keys(), ...remoteCases.keys()]).forEach((id) => {
      const previous = baseCases.get(id),
        mine = localCases.get(id),
        theirs = remoteCases.get(id);
      if (!mine || !theirs) return;
      new Set([
        ...Object.keys(mine),
        ...Object.keys(theirs),
        ...Object.keys(previous || {}),
      ]).forEach((field) => {
        if (
          !same(mine[field], previous && previous[field]) &&
          !same(theirs[field], previous && previous[field]) &&
          !same(mine[field], theirs[field])
        )
          add(mine.n || theirs.n || String(id), field, id);
      });
    });
    return conflicts;
  }

  function merge3(base = { co: [] }, local, remote, choice = "local") {
    const choiceFor = (id) =>
        choice && typeof choice === "object" ? choice[String(id)] || "local" : choice,
      output = { ...remote };
    new Set([
      ...Object.keys(local),
      ...Object.keys(remote),
      ...Object.keys(base),
    ]).forEach((key) => {
      if (key === "co" || key === "xd") return;
      const localChanged = !same(local[key], base[key]),
        remoteChanged = !same(remote[key], base[key]),
        conflict = localChanged && remoteChanged && !same(local[key], remote[key]);
      if (localChanged && !(choiceFor("__settings") === "remote" && conflict)) {
        if (local[key] === undefined) delete output[key];
        else output[key] = local[key];
      }
    });
    const baseCases = new Map((base.co || []).map((row) => [row.id, row])),
      localCases = new Map((local.co || []).map((row) => [row.id, row])),
      remoteCases = new Map((remote.co || []).map((row) => [row.id, row])),
      cases = [];
    new Set([...localCases.keys(), ...remoteCases.keys()]).forEach((id) => {
      const previous = baseCases.get(id),
        mine = localCases.get(id),
        theirs = remoteCases.get(id);
      if (mine && theirs) {
        const merged = { ...theirs };
        new Set([
          ...Object.keys(mine),
          ...Object.keys(theirs),
          ...Object.keys(previous || {}),
        ]).forEach((field) => {
          const localChanged = !same(mine[field], previous && previous[field]),
            remoteChanged = !same(theirs[field], previous && previous[field]),
            conflict = localChanged && remoteChanged && !same(mine[field], theirs[field]);
          if (localChanged && !(choiceFor(id) === "remote" && conflict)) {
            if (mine[field] === undefined) delete merged[field];
            else merged[field] = mine[field];
          }
        });
        cases.push(merged);
      } else if (mine) {
        if (!previous || !same(mine, previous)) cases.push(mine);
      } else if (theirs && (!previous || !same(theirs, previous))) cases.push(theirs);
    });
    output.co = cases;
    return output;
  }

  return { findConflicts, merge3, same };
});
