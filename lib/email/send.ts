import "server-only";
import { prisma } from "@/lib/db";
import nodemailer from "nodemailer";
import { open } from "@/lib/secret-box";

// Envoi d'e-mails au client, par l'un de deux fournisseurs réglés dans Paramètres (pas en
// variables d'environnement : chaque propriétaire utilise sa propre adresse) :
//  - SMTP : la boîte mail de l'hébergeur (ex. o2switch), mot de passe chiffré ;
//  - Resend (resend.com) : clé API chiffrée, domaine vérifié chez Resend.

export type Provider = "smtp" | "resend";
export type EmailConfig = {
  provider: Provider;
  /** Fournisseur choisi complètement réglé (sinon aucun e-mail ne part). */
  ready: boolean;
  key: string | null;
  smtp: { host: string; port: number; user: string; pass: string | null };
  from: string;
  auto: boolean;
  reminder: boolean;
  departure: boolean;
  review: boolean;
  /** Secret enregistré mais illisible (SETTINGS_SECRET changé) : à ressaisir. */
  unreadable: boolean;
};

export async function emailConfig(): Promise<EmailConfig> {
  const row = await prisma.appSettings.findUnique({ where: { id: 1 } });
  const key = open(row?.resendKey);
  const pass = open(row?.smtpPass);
  const provider: Provider = row?.emailProvider === "smtp" ? "smtp" : "resend";
  const smtp = { host: row?.smtpHost ?? "", port: row?.smtpPort ?? 465, user: row?.smtpUser ?? "", pass };
  const ready = provider === "smtp" ? Boolean(smtp.host && smtp.user && pass) : Boolean(key);
  return {
    provider,
    ready,
    key,
    smtp,
    // Sans expéditeur saisi, en SMTP : l'adresse de la boîte elle-même.
    from: row?.emailFrom || (provider === "smtp" && /@/.test(smtp.user) ? smtp.user : ""),
    auto: row?.emailAuto ?? false,
    reminder: row?.emailReminder ?? false,
    departure: row?.emailDeparture ?? false,
    review: row?.emailReview ?? false,
    unreadable: provider === "smtp" ? Boolean(row?.smtpPass && !pass) : Boolean(row?.resendKey && !key),
  };
}

/** « Nom <adresse@domaine> » ou « adresse@domaine ». */
export const FROM_RE = /^(?:[^<>@\r\n]{1,100}<[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>|[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+)$/;
export const EMAIL_RE = /^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/;

export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string; idempotencyKey?: string };
export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export async function sendMail(mail: Mail): Promise<SendResult> {
  const cfg = await emailConfig();
  if (!cfg.ready) {
    return { ok: false, error: cfg.provider === "smtp" ? "Envoi d'e-mails non configuré : complétez le serveur SMTP dans Paramètres." : "Envoi d'e-mails non configuré : ajoutez la clé Resend dans Paramètres." };
  }
  if (!FROM_RE.test(cfg.from)) return { ok: false, error: "Adresse d'expédition manquante ou invalide (Paramètres)." };
  if (!EMAIL_RE.test(mail.to)) return { ok: false, error: `Adresse du client invalide : « ${mail.to} ».` };
  if (cfg.provider === "smtp") return sendSmtp(cfg.smtp as SmtpConfig, cfg.from, mail);
  return sendResend(cfg.key!, cfg.from, mail);
}

type SmtpConfig = { host: string; port: number; user: string; pass: string };

/** Envoi par le serveur SMTP de l'hébergeur (465 = SSL/TLS, 587 = STARTTLS). */
async function sendSmtp(smtp: SmtpConfig, from: string, mail: Mail): Promise<SendResult> {
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.port !== 465,
    auth: { user: smtp.user, pass: smtp.pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  try {
    const info = await transport.sendMail({
      from,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo && EMAIL_RE.test(mail.replyTo) ? { replyTo: mail.replyTo } : {}),
    });
    if (info.rejected?.length) return { ok: false, error: `Le serveur SMTP a refusé l'adresse ${mail.to}.` };
    return { ok: true, id: info.messageId ?? "" };
  } catch (e) {
    return { ok: false, error: smtpError(e, smtp) };
  } finally {
    transport.close();
  }
}

function smtpError(e: unknown, smtp: SmtpConfig): string {
  const err = e as { code?: string; responseCode?: number; response?: string; message?: string };
  const detail = (err.response || err.message || "").replace(/\s+/g, " ").slice(0, 200);
  switch (err.code) {
    case "EAUTH":
      return `Identifiant ou mot de passe SMTP refusé par ${smtp.host} (${detail}).`;
    case "EDNS":
      return `Serveur SMTP « ${smtp.host} » introuvable : vérifiez le nom du serveur.`;
    case "ETIMEDOUT":
    case "ECONNECTION":
    case "ESOCKET":
      return `Serveur SMTP ${smtp.host}:${smtp.port} injoignable (${detail}). Vérifiez le serveur et le port (465 ou 587).`;
    case "EENVELOPE":
      return `Adresse refusée par le serveur SMTP (${detail}).`;
    default:
      return `Le serveur SMTP a refusé l'envoi${err.responseCode ? ` (erreur ${err.responseCode})` : ""}${detail ? ` : ${detail}` : ""}.`;
  }
}

/** Envoi par l'API Resend. */
async function sendResend(key: string, from: string, mail: Mail): Promise<SendResult> {

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(mail.idempotencyKey ? { "Idempotency-Key": mail.idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from,
      to: [mail.to],
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo && EMAIL_RE.test(mail.replyTo) ? { reply_to: mail.replyTo } : {}),
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { ok: false, error: "Resend est injoignable pour le moment." };
  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (res.ok && data.id) return { ok: true, id: data.id };
  if (res.status === 401 || res.status === 403) {
    const msg = data.message ?? "";
    if (/domain/i.test(msg)) return { ok: false, error: `Domaine d'envoi pas encore vérifié chez Resend (${msg}).` };
    return { ok: false, error: `Clé Resend refusée${msg ? ` (${msg})` : ""}.` };
  }
  if (res.status === 429) return { ok: false, error: "Limite d'envoi Resend atteinte, réessayez plus tard." };
  return { ok: false, error: `Resend a refusé l'envoi (erreur ${res.status}${data.message ? ` : ${data.message}` : ""}).` };
}
