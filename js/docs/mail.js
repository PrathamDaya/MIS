export function formatMailDates(caseRow, dateFromISO) {
  const dates = ["m1", "r1", "r2"]
    .map((key) => (caseRow.ml && caseRow.ml.d && caseRow.ml.d[key]) || (caseRow.md && caseRow.md[key]) || "")
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort()
    .map((value) => dateFromISO(value).toLocaleDateString("en-US", {
      month: "long",
      day: "2-digit",
      year: "numeric",
    }));
  if (!dates.length) return "–";
  if (dates.length === 1) return dates[0];
  if (dates.length === 2) return dates[0] + " and " + dates[1];
  return dates.slice(0, -1).join(", ") + ", and " + dates[dates.length - 1];
}
