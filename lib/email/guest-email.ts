import "server-only";
import { prisma } from "@/lib/db";
import { accessState } from "@/lib/access";
import { addDays, todayUTC } from "@/lib/dates";
import { baseUrl } from "@/lib/url";
import { readTranslations } from "@/lib/content-i18n";
import { guestLang, LOCALES, type Lang } from "@/lib/guest/i18n";
import { emailConfig, sendMail, type EmailConfig } from "./send";
import { PLACEHOLDERS } from "./welcome-text";
import { buttonUi, EMAIL_KINDS, KINDS, type EmailKind } from "./kinds";

// E-mails au client (voir lib/email/kinds.ts) : accueil le jour où son lien s'ouvre, rappel la
// veille de l'arrivée, mot le jour du départ, demande d'avis le lendemain du départ.
// Envoyés par la tâche planifiée /api/cron/emails (une fois par réservation et par type), ou à
// la main depuis la fiche réservation. Jamais pour une réservation annulée ou une occupation
// propriétaire.

type Property = {
  name: string;
  checkInTime: string;
  checkOutTime: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  emailSubject: string;
  emailBody: string;
  reminderSubject: string;
  reminderBody: string;
  departureSubject: string;
  departureBody: string;
  reviewSubject: string;
  reviewBody: string;
  reviewUrl: string;
  guestLanguage: string;
  translations: unknown;
};
type Client = { firstName: string; lastName: string; email: string; language: string };
type Resa = { checkIn: Date; checkOut: Date; accessToken: string; client: Client; property: Property };

/** Lien public de l'application (aussi depuis la tâche planifiée). */
export async function appUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return baseUrl();
}

/** Objet et texte d'un modèle dans une langue : texte personnalisé (et sa traduction), sinon texte par défaut. */
export function emailTemplate(kind: EmailKind, p: Pick<Property, "translations"> & Partial<Property>, lang: Lang) {
  const def = KINDS[kind];
  const t = readTranslations(p.translations);
  const pick = (field: string, fallback: string) => {
    const fr = String((p as Record<string, unknown>)[field] ?? "").trim();
    if (!fr) return fallback;
    if (lang === "fr") return fr;
    return t[lang]?.[field]?.trim() || fallback;
  };
  return { subject: pick(def.subjectField, def.defaults[lang].subject), body: pick(def.bodyField, def.defaults[lang].body) };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isHttp = (u: string) => /^https?:\/\/\S+$/i.test(u);

/** Construit un e-mail (objet, HTML, texte) pour une réservation. */
export function renderGuestEmail(kind: EmailKind, r: Resa, link: string, lang: Lang) {
  const p = r.property;
  const day = new Intl.DateTimeFormat(LOCALES[lang], { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const contact = [p.contactName, p.contactPhone, p.contactEmail].filter(Boolean).join(" · ");
  const reviewUrl = isHttp(p.reviewUrl.trim()) ? p.reviewUrl.trim() : "";
  const values: Record<(typeof PLACEHOLDERS)[number]["key"], string> = {
    prenom: r.client.firstName || r.client.lastName,
    nom: [r.client.firstName, r.client.lastName].filter(Boolean).join(" "),
    logement: p.name,
    arrivee: day.format(r.checkIn),
    depart: day.format(r.checkOut),
    heure_arrivee: p.checkInTime,
    heure_depart: p.checkOutTime,
    lien: link,
    contact: p.contactName || p.name,
    lien_avis: reviewUrl,
  };
  const fill = (s: string) => s.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in values ? values[k as keyof typeof values] : m));
  const tpl = emailTemplate(kind, p, lang);
  const subject = fill(tpl.subject).replace(/\s+/g, " ").trim().slice(0, 250);
  const body = fill(tpl.body).replace(/\r\n/g, "\n").trim();
  const ui = buttonUi(kind, lang);
  // Bouton : lien du séjour, ou lien d'avis (pas de bouton si le logement n'en a pas).
  const target = KINDS[kind].button === "avis" ? reviewUrl : link;

  const text = [body, "", target ? `${ui.button} : ${target}` : "", contact ? `\n${contact}` : ""].join("\n").trim() + "\n";

  const linkify = (h: string) =>
    [link, reviewUrl].filter(Boolean).reduce((acc, u) => acc.split(esc(u)).join(`<a href="${esc(u)}" style="color:#0f766e">${esc(u)}</a>`), h);
  const paragraphs = body
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 16px">${linkify(esc(para).replace(/\n/g, "<br>"))}</p>`)
    .join("");
  const buttonHtml = target
    ? `<p style="margin:24px 0 8px;text-align:center"><a href="${esc(target)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">${esc(ui.button)}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#78716c;text-align:center">${esc(ui.fallback)}<br><a href="${esc(target)}" style="color:#0f766e;word-break:break-all">${esc(target)}</a></p>`
    : "";
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f5f5f4;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1c1917">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:12px;padding:28px 24px;border:1px solid #e7e5e4">
<p style="margin:0 0 20px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#0f766e">${esc(p.name)}</p>
<div style="font-size:15px;line-height:1.55">${paragraphs}</div>
${buttonHtml}
</div>
${contact ? `<p style="margin:16px 0 0;font-size:12px;color:#78716c;text-align:center">${esc(contact)}</p>` : ""}
</div></body></html>`;
  return { subject, html, text };
}

/** Séjour fictif pour l'aperçu et l'e-mail d'essai de Paramètres. */
export function sampleStay(property: Property & { guestDaysBefore: number }, kind: EmailKind, to: string, lang: Lang) {
  const today = todayUTC();
  const checkIn =
    kind === "bienvenue" ? addDays(today, property.guestDaysBefore) : kind === "veille" ? addDays(today, 1) : kind === "depart" ? addDays(today, -3) : addDays(today, -4);
  return { checkIn, checkOut: addDays(checkIn, 3), accessToken: "exemple", client: { firstName: "Camille", lastName: "Exemple", email: to, language: lang }, property };
}

/** Pourquoi cette réservation ne peut pas recevoir d'e-mail (null = possible). */
export function emailBlocker(r: { status: string; ownerStay: boolean; client: { email: string } }): string | null {
  if (r.status === "annulee") return "Réservation annulée : pas d'e-mail.";
  if (r.ownerStay) return "Occupation propriétaire : pas d'e-mail.";
  if (!r.client.email.trim()) return "Pas d'adresse e-mail dans la fiche client.";
  return null;
}

export type GuestEmailResult = { ok: true; to: string } | { ok: false; error: string };

/**
 * Envoie un e-mail au client d'une réservation et garde une trace (EmailLog).
 * auto = tâche planifiée : une seule fois par réservation et par type (date sur la réservation).
 */
export async function sendGuestEmail(reservationId: number, kind: EmailKind, { auto }: { auto: boolean }): Promise<GuestEmailResult> {
  const r = await prisma.reservation.findUnique({ where: { id: reservationId }, include: { client: true, property: true } });
  if (!r) return { ok: false, error: "Réservation introuvable." };
  const blocked = emailBlocker(r);
  if (blocked) return { ok: false, error: blocked };
  const sentField = KINDS[kind].sentField;

  const sentAt = new Date();
  if (auto) {
    // Réserve l'envoi : si une autre exécution l'a déjà pris, on ne renvoie pas.
    const claimed = await prisma.reservation.updateMany({ where: { id: r.id, [sentField]: null }, data: { [sentField]: sentAt } });
    if (claimed.count === 0) return { ok: false, error: "Déjà envoyé." };
  }

  const lang = guestLang(null, r.property.guestLanguage, r.client.language);
  const link = `${await appUrl()}/s/${r.accessToken}`;
  const mail = renderGuestEmail(kind, r, link, lang);
  const to = r.client.email.trim();
  const res = await sendMail({
    to,
    ...mail,
    replyTo: r.property.contactEmail || undefined,
    idempotencyKey: auto ? `${kind}-${r.id}-${r.accessToken.slice(0, 8)}` : undefined,
  });

  await prisma.emailLog.create({
    data: {
      reservationId: r.id,
      kind,
      to,
      lang,
      subject: mail.subject,
      auto,
      status: res.ok ? "envoye" : "erreur",
      error: res.ok ? "" : res.error.slice(0, 500),
      providerId: res.ok ? res.id.slice(0, 300) : "",
    },
  });
  if (!res.ok) {
    if (auto) await prisma.reservation.updateMany({ where: { id: r.id, [sentField]: sentAt }, data: { [sentField]: null } });
    return { ok: false, error: res.error };
  }
  if (!auto) await prisma.reservation.updateMany({ where: { id: r.id, [sentField]: null }, data: { [sentField]: sentAt } });
  return { ok: true, to };
}

const enabled = (cfg: EmailConfig, kind: EmailKind) =>
  kind === "bienvenue" ? cfg.auto : kind === "veille" ? cfg.reminder : kind === "depart" ? cfg.departure : cfg.review;

/** Réservations à qui envoyer ce type d'e-mail aujourd'hui (confirmées, avec e-mail, pas encore envoyé). */
async function dueReservations(kind: EmailKind) {
  const today = todayUTC();
  const dates =
    kind === "bienvenue"
      ? { checkIn: { gte: today, lte: addDays(today, 31) } }
      : kind === "veille"
        ? { checkIn: addDays(today, 1) }
        : kind === "depart"
          ? { checkOut: today }
          : // Lendemain du départ ; rattrape jusqu'à 3 jours si une exécution a été manquée.
            { checkOut: { gte: addDays(today, -3), lte: addDays(today, -1) } };
  const rows = await prisma.reservation.findMany({
    where: { status: "confirmee", ownerStay: false, [KINDS[kind].sentField]: null, client: { email: { not: "" } }, ...dates },
    include: { property: { select: { guestDaysBefore: true, guestDaysAfter: true } } },
    orderBy: { checkIn: "asc" },
    take: 100,
  });
  if (kind === "bienvenue") return rows.filter((r) => accessState(r) === "ouvert");
  // Rappel de la veille : pas si l'e-mail d'accueil vient de partir (même matin).
  if (kind === "veille") return rows.filter((r) => !r.welcomeEmailAt || Date.now() - r.welcomeEmailAt.getTime() > 20 * 3600_000);
  return rows;
}

/** Tâche planifiée (chaque matin) : tous les e-mails programmés du jour. */
export async function runScheduledEmails() {
  const cfg = await emailConfig();
  if (!cfg.ready) return { skipped: "envoi d'e-mails non configuré" };
  const out: Record<string, { sent: number; errors: number } | "coupé"> = {};
  for (const kind of EMAIL_KINDS) {
    if (!enabled(cfg, kind)) {
      out[kind] = "coupé";
      continue;
    }
    let sent = 0;
    let errors = 0;
    for (const r of await dueReservations(kind)) {
      const res = await sendGuestEmail(r.id, kind, { auto: true });
      if (res.ok) sent++;
      else errors++;
    }
    out[kind] = { sent, errors };
  }
  return out;
}

export { enabled as kindEnabled };
