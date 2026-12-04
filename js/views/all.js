export const inAllCases = (row, logic) => logic.viewMembership(row).includes("All");
export const selectAllCases = (rows, logic) => rows.filter((row) => inAllCases(row, logic));
