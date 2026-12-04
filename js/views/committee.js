export const inCommittee = (row, logic) => logic.viewMembership(row).includes("Committee");
export const selectCommitteeCases = (rows, logic) => rows.filter((row) => inCommittee(row, logic));
