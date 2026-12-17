import "server-only";
import { prisma } from "@/lib/db";
import { accessState } from "@/lib/access";
import { addDays, todayUTC } from "@/lib/dates";
import { baseUrl } from "@/lib/url";
import { readTranslations } from "@/lib/content-i18n";
import { guestLang, LOCALES, type Lang } from "@/lib/guest/i18n";
import { emailConfig, sendMail } from "./resend";
import { DEFAULT_WELCOME, PLACEHOLDERS, WELCOME_UI } from "./welcome-text";

// E-mail d'accueil : envoyé au client le jour où son lien d'accès s'ouvre (tâche planifiée
// /api/cron/emails, une fois par réservation), ou à la main depuis la fiche réservation.
// Jamais pour une réservation annulée ou une occupation propriétaire.

type Property = {
  name: string;
  checkInTime: string;
  checkOutTime: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  emailSubject: string;
  emailBody: string;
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

/** Objet et texte du modèle dans une langue : texte personnalisé (et sa traduction), sinon texte par défaut. */
export function welcomeTemplate(p: Pick<Property, "emailSubject" | "emailBody" | "translations">, lang: Lang) {
  const t = readTranslations(p.translations);
  const pick = (field: "emailSubject" | "emailBody") => {
    const fr = p[field].trim();
    if (!fr) return DEFAULT_WELCOME[lang][field];
    if (lang === "fr") return fr;
    return t[lang]?.[field]?.trim() || DEFAULT_WELCOME[lang][field];
  };
  return { subject: pick("emailSubject"), body: pick("emailBody") };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Construit l'e-mail (objet, HTML, texte) d'une réservation. */
export function renderWelcome(r: Resa, link: string, lang: Lang) {
  const p = r.property;
  const day = new Intl.DateTimeFormat(LOCALES[lang], { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const contact = [p.contactName, p.contactPhone, p.contactEmail].filter(Boolean).join(" · ");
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
  };
  const fill = (s: string) => s.replace(/\{([a-z_]+)\}/g, (m, k: string) => (k in values ? values[k as keyof typeof values] : m));
  const tpl = welcomeTemplate(p, lang);
  const subject = fill(tpl.subject).replace(/\s+/g, " ").trim().slice(0, 250);
  const body = fill(tpl.body).replace(/\r\n/g, "\n").trim();
  const ui = WELCOME_UI[lang];

  const text = [body, "", `${ui.button} : ${link}`, contact ? `\n${contact}` : ""].join("\n").trim() + "\n";

  const paragraphs = body
    .split(/\n{2,}/)
    .map((para) => `<p style="margin:0 0 16px">${esc(para).replace(/\n/g, "<br>").replace(esc(link), `<a href="${esc(link)}" style="color:#0f766e">${esc(link)}</a>`)}</p>`)
    .join("");
  const html = `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;background:#f5f5f4;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1c1917">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#ffffff;border-radius:12px;padding:28px 24px;border:1px solid #e7e5e4">
<p style="margin:0 0 20px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#0f766e">${esc(p.name)}</p>
<div style="font-size:15px;line-height:1.55">${paragraphs}</div>
<p style="margin:24px 0 8px;text-align:center"><a href="${esc(link)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">${esc(ui.button)}</a></p>
<p style="margin:16px 0 0;font-size:12px;color:#78716c;text-align:center">${esc(ui.fallback)}<br><a href="${esc(link)}" style="color:#0f766e;word-break:break-all">${esc(link)}</a></p>
</div>
${contact ? `<p style="margin:16px 0 0;font-size:12px;color:#78716c;text-align:center">${esc(contact)}</p>` : ""}
</div></body></html>`;
  return { subject, html, text };
}

/** Pourquoi cette réservation ne peut pas recevoir l'e-mail (null = possible). */
export function welcomeBlocker(r: { status: string; ownerStay: boolean; client: { email: string } }): string | null {
  if (r.status === "annulee") return "Réservation annulée : pas d'e-mail.";
  if (r.ownerStay) return "Occupation propriétaire : pas d'e-mail.";
  if (!r.client.email.trim()) return "Pas d'adresse e-mail dans la fiche client.";
  return null;
}

export type WelcomeResult = { ok: true; to: string } | { ok: false; error: string };

/**
 * Envoie l'e-mail d'accueil d'une réservation et garde une trace (EmailLog).
 * auto = tâche planifiée : une seule fois par réservation (Reservation.welcomeEmailAt).
 */
export async function sendWelcome(reservationId: number, { auto }: { auto: boolean }): Promise<WelcomeResult> {
  const r = await prisma.reservation.findUnique({ where: { id: reservationId }, include: { client: true, property: true } });
  if (!r) return { ok: false, error: "Réservation introuvable." };
  const blocked = welcomeBlocker(r);
  if (blocked) return { ok: false, error: blocked };

  const sentAt = new Date();
  if (auto) {
    // Réserve l'envoi : si une autre exécution l'a déjà pris, on ne renvoie pas.
    const claimed = await prisma.reservation.updateMany({ where: { id: r.id, welcomeEmailAt: null }, data: { welcomeEmailAt: sentAt } });
    if (claimed.count === 0) return { ok: false, error: "Déjà envoyé." };
  }

  const lang = guestLang(null, r.property.guestLanguage, r.client.language);
  const link = `${await appUrl()}/s/${r.accessToken}`;
  const mail = renderWelcome(r, link, lang);
  const to = r.client.email.trim();
  const res = await sendMail({
    to,
    ...mail,
    replyTo: r.property.contactEmail || undefined,
    idempotencyKey: auto ? `bienvenue-${r.id}-${r.accessToken.slice(0, 8)}` : undefined,
  });

  await prisma.emailLog.create({
    data: {
      reservationId: r.id,
      to,
      lang,
      subject: mail.subject,
      auto,
      status: res.ok ? "envoye" : "erreur",
      error: res.ok ? "" : res.error.slice(0, 500),
      providerId: res.ok ? res.id : "",
    },
  });
  if (!res.ok) {
    if (auto) await prisma.reservation.updateMany({ where: { id: r.id, welcomeEmailAt: sentAt }, data: { welcomeEmailAt: null } });
    return { ok: false, error: res.error };
  }
  if (!auto) await prisma.reservation.updateMany({ where: { id: r.id, welcomeEmailAt: null }, data: { welcomeEmailAt: sentAt } });
  return { ok: true, to };
}

/**
 * Tâche planifiée (chaque matin) : e-mail aux clients dont le lien est ouvert et qui ne l'ont
 * pas encore reçu, jusqu'au jour d'arrivée inclus. Réservations confirmées seulement.
 */
export async function runWelcomeEmails() {
  const cfg = await emailConfig();
  if (!cfg.auto || !cfg.key) return { skipped: cfg.auto ? "pas de clé Resend" : "envoi automatique désactivé", sent: 0, errors: 0 };
  const today = todayUTC();
  const candidates = await prisma.reservation.findMany({
    where: {
      status: "confirmee",
      ownerStay: false,
      welcomeEmailAt: null,
      checkIn: { gte: today, lte: addDays(today, 31) },
      client: { email: { not: "" } },
    },
    include: { property: { select: { guestDaysBefore: true, guestDaysAfter: true } } },
    orderBy: { checkIn: "asc" },
    take: 100,
  });
  let sent = 0;
  let errors = 0;
  for (const r of candidates) {
    if (accessState(r) !== "ouvert") continue;
    const res = await sendWelcome(r.id, { auto: true });
    if (res.ok) sent++;
    else errors++;
  }
  return { sent, errors };
}
