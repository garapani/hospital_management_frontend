/**
 * Returns the Indian business date (`Asia/Kolkata`) as `YYYY-MM-DD`.
 *
 * GST effective dates and report bounds are date-only strings interpreted in India by the
 * backend (`todayInIndia()`), so defaulting a form with the browser's local date can drift by a
 * day for users outside IST. Mirrors the backend's date-only convention.
 */
export function todayInIndia(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}
