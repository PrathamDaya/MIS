export function matchesDateRange(value, from, to, parseDate) {
  if (from && to && from > to) return false;
  const date = parseDate(value);
  return !((from && (!date || date < from)) || (to && (!date || date > to)));
}
