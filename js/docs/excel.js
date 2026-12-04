export function parseWorkbookDate(value, logic) {
  return logic.toISO(value) || logic.parseImportDate(value);
}
