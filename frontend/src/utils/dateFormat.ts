/**
 * Formats a date string into `DD/MM/YYYY` for display, returning `"—"` for empty values
 * or the trimmed input unchanged if it cannot be parsed.
 */
export function formatDateDDMMYYYY(value: string | null | undefined): string {
  if (value == null) {
    return "—";
  }

  const trimmed = value.trim();
  if (trimmed === "") {
    return "—";
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(trimmed);
  if (isoMatch !== null) {
    const [, yearStr, monthStr, dayStr] = isoMatch;
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const utc = new Date(Date.UTC(year, month - 1, day));

    if (
      utc.getUTCFullYear() === year &&
      utc.getUTCMonth() === month - 1 &&
      utc.getUTCDate() === day
    ) {
      return `${dayStr}/${monthStr}/${yearStr}`;
    }

    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, "0");
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const yyyy = String(parsed.getFullYear()).padStart(4, "0");
    return `${dd}/${mm}/${yyyy}`;
  }

  return trimmed;
}
