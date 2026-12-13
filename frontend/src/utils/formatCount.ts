/**
 * Formats an integer count with a French singular or plural unit label
 * (e.g., `0 module`, `1 module`, `3 modules`).
 */
export function formatCountLabel(
  count: number,
  singular: string,
  plural?: string,
): string {
  const label = Math.abs(count) <= 1 ? singular : (plural ?? `${singular}s`);
  return `${count} ${label}`;
}
