export const inNcdCases = (row, logic) => logic.viewMembership(row).includes("NCD");
export const selectNcdCases = (rows, logic) => rows.filter((row) => inNcdCases(row, logic));
