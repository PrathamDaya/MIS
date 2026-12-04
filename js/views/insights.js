export const inInsights = (row, logic) => logic.viewMembership(row).includes("Insights");
export const selectInsightCases = (rows, logic) => rows.filter((row) => inInsights(row, logic));
