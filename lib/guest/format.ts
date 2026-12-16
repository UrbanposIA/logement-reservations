// Fuseau et langue d'affichage. HOUSE_TZ peut être défini dans l'environnement.
export const HOUSE_TZ = process.env.HOUSE_TZ || "Europe/Brussels";

export function formatDay(d: Date) {
  return new Intl.DateTimeFormat("fr-BE", {
    weekday: "long", day: "numeric", month: "long", timeZone: HOUSE_TZ,
  }).format(d);
}

export function formatDateTime(d: Date) {
  return new Intl.DateTimeFormat("fr-BE", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: HOUSE_TZ,
  }).format(d);
}

export const STATUS_LABELS: Record<string, string> = {
  ok: "OK",
  manquant: "Manquant",
  abime: "Abîmé",
};

export const CHECK_STATUSES = ["ok", "manquant", "abime"] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];

export function isFuture(d: Date) {
  return d.getTime() > Date.now();
}

/** Date longue dans la langue de la page client. */
export function formatDayIn(d: Date, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: HOUSE_TZ }).format(d);
}

export function formatDateTimeIn(d: Date, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: HOUSE_TZ,
  }).format(d);
}
