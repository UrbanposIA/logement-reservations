// Les dates de séjour sont stockées à minuit UTC du jour concerné.
// On manipule donc des chaînes "YYYY-MM-DD" et on affiche toujours en UTC.

export const DAY_MS = 24 * 60 * 60 * 1000;

export function parseDay(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || toDayString(d) !== s ? null : d;
}

export function toDayString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY_MS);
}

export function todayUTC(): Date {
  // "Aujourd'hui" côté propriétaire (Belgique).
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(new Date());
  return parseDay(s)!;
}

export function nights(checkIn: Date, checkOut: Date): number {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / DAY_MS);
}

const fmtLong = new Intl.DateTimeFormat("fr-BE", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtShort = new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtMonth = new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric", timeZone: "UTC" });

export const formatDayLong = (d: Date) => fmtLong.format(d);
const fmtShortYear = new Intl.DateTimeFormat("fr-BE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "12 août", ou "12 août 2027" si ce n'est pas l'année en cours. */
export const formatDayShort = (d: Date) =>
  d.getUTCFullYear() === new Date().getUTCFullYear() ? fmtShort.format(d) : fmtShortYear.format(d);
export const formatMonth = (d: Date) => fmtMonth.format(d);

export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Brussels" }).format(d);
}
