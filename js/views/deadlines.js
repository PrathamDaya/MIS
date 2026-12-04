export const inDeadlines = (row, logic, today) => logic.viewMembership(row, today).includes("Deadlines");
export const selectDeadlineCases = (rows, logic, today) => rows.filter((row) => inDeadlines(row, logic, today));
